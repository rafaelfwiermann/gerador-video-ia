import * as z from 'zod';
import { ErroDoPedido } from '../erros.ts';
import { novoId } from '../guarda/ids.ts';
import {
  Ancora,
  Animacao,
  Cena as CenaInteira,
  CenaAnimada,
  CenaDeImagens,
  Elemento,
  Fala,
  Formato,
  Legenda,
  Mixagem,
  Musica,
  Personagem,
  Som,
  TipoDeVideo,
  Visual,
  type Cena,
  type Video,
} from '../modelo/esquema.ts';
import { posicoes, separar } from '../modelo/palavras.ts';
import { presosDaCena, temImagem } from '../modelo/percorrer.ts';
import { acharCena, ParaMudar, respostaDoVideo, vozDeInicio } from './comum.ts';
import { operacao } from './tipos.ts';

const mudanca = { quem: 'todos', so_leitura: false } as const;

// O que só o programa escreve (gravação e bloco) não entra por aqui, nem código: a cena é só dados.
const FalaNova = Fala.omit({ gravacao: true });
const AnimacaoNova = Animacao.omit({ bloco: true, codigo: true });
const CenaNova = z.discriminatedUnion('tipo', [
  CenaDeImagens.extend({ falas: z.array(FalaNova).max(60).default([]) }),
  CenaAnimada.extend({ falas: z.array(FalaNova).max(60).default([]), animacao: AnimacaoNova.prefault({}) }),
]);

function cenaCompleta(nova: z.output<typeof CenaNova>): Cena {
  const falas = nova.falas.map((f) => ({ ...f, gravacao: null }));
  if (nova.tipo === 'imagens_reais') return { ...nova, falas };
  return { ...nova, falas, animacao: { ...nova.animacao, codigo: null, bloco: null } };
}

/** Junta por id: quem existe é trocado, quem não existe entra no fim. */
function juntar<T extends { id: string }>(lista: T[], novos: T[] | undefined): void {
  for (const novo of novos ?? []) {
    const n = lista.findIndex((x) => x.id === novo.id);
    if (n < 0) lista.push(novo);
    else lista[n] = novo;
  }
}

const listasDaCena = (cena: Cena): { id: string }[][] => [
  cena.falas,
  cena.elementos,
  ...cena.elementos.flatMap((e): { id: string }[][] => ('itens' in e ? [e.itens] : [])),
  cena.sons,
  ...(cena.tipo === 'historia_animada' ? [cena.animacao.acoes, cena.animacao.camera] : []),
];

function acharPeca(cena: Cena, id: string): { id: string } {
  const peca = listasDaCena(cena).flat().find((p) => p.id === id);
  if (peca) return peca;
  const existentes = listasDaCena(cena).flat().map((p) => p.id);
  throw new ErroDoPedido('nao_encontrado', `Não existe a peça "${id}" na cena ${cena.id}.`, `Peças desta cena: ${existentes.join(', ') || 'nenhuma'}.`);
}

const DO_CENARIO = ['cenario', 'lugar', 'hora', 'clima'] as const;
const PROTEGIDOS = new Set(['id', 'tipo', 'gravacao', 'bloco']);

/**
 * A posição da palavra é sempre calculada pelo programa. Quem leu a cena e devolveu a peça com outra palavra
 * mandaria a posição da palavra antiga; aqui ela só vale se a peça continua na mesma palavra.
 */
function recalcularPosicoes(antes: Cena | null, cena: Cena): void {
  if (!CenaInteira.safeParse(cena).success) return; // a conferência da forma explica o erro
  const velhas = new Map(antes ? presosDaCena(antes).map((p) => [`${p.id}/${p.campo}`, p.ancora]) : []);
  for (const p of presosDaCena(cena)) {
    if (p.ancora.em !== 'palavra' || p.ancora.indice === undefined) continue;
    const { indice: _, ...nova } = p.ancora;
    const velha = velhas.get(`${p.id}/${p.campo}`);
    const mesma = velha?.em === 'palavra' && velha.fala === nova.fala && velha.palavra === nova.palavra && velha.vez === nova.vez;
    p.trocar(mesma && velha.indice !== undefined ? { ...nova, indice: velha.indice } : nova);
  }
}

/** Dá ids novos a todas as peças de uma cena copiada e religa as âncoras. */
function copiarCena(cena: Cena): Cena {
  const copia = structuredClone(cena);
  copia.id = novoId('cena');
  const falas = new Map(copia.falas.map((f) => [f.id, novoId('fala')]));
  for (const p of presosDaCena(copia)) {
    if (p.ancora.em === 'palavra') p.trocar({ ...p.ancora, fala: falas.get(p.ancora.fala) ?? p.ancora.fala });
  }
  for (const f of copia.falas) f.id = falas.get(f.id) ?? f.id;
  for (const peca of listasDaCena(copia).flat()) if (!peca.id.startsWith('fala-')) peca.id = novoId('peca');
  return copia;
}

/** Corta a cena antes de uma palavra. O que estava preso segue a palavra dele. */
function dividir(video: Video, id: string, falaId: string, palavra: string | undefined, vez: number): string {
  const cena = acharCena(video, id);
  const n = cena.falas.findIndex((f) => f.id === falaId);
  const fala = cena.falas[n];
  if (!fala) throw new ErroDoPedido('nao_encontrado', `Não existe a fala "${falaId}" na cena ${id}.`, 'Use ler_cena para ver as falas.');
  const soltas = separar(fala.texto);
  const corte = palavra === undefined ? 0 : posicoes(soltas, palavra)[vez - 1];
  if (corte === undefined) throw new ErroDoPedido('invalido', `A fala não diz "${palavra}" essa vez.`, `Ela diz: ${fala.texto}`);
  if (n === 0 && corte === 0) throw new ErroDoPedido('invalido', 'O corte cairia no começo da cena.', 'Escolha uma palavra mais adiante.');

  const segunda: Cena = { ...structuredClone(cena), id: novoId('cena'), passagem: 'corte', titulo: '' };
  const depois = new Set(cena.falas.slice(corte === 0 ? n : n + 1).map((f) => f.id));
  segunda.falas = segunda.falas.filter((f) => depois.has(f.id));
  cena.falas = cena.falas.filter((f) => !depois.has(f.id));
  const novaFala = novoId('fala');
  if (corte > 0) {
    segunda.falas.unshift({ ...fala, id: novaFala, texto: soltas.slice(corte).join(' '), pausaAntes: 0, gravacao: null });
    Object.assign(fala, { texto: soltas.slice(0, corte).join(' '), gravacao: null });
  }
  // Foto, vídeo e HTML de fundo ficam nas duas metades; o resto vai para a metade da sua palavra.
  const vaiParaSegunda = (a: Ancora) =>
    a.em === 'palavra' ? depois.has(a.fala) || (corte > 0 && a.fala === falaId && (a.indice ?? 0) >= corte) : a.ponto === 'fim';
  const mudarFala = (a: Ancora): Ancora => {
    if (a.em !== 'palavra' || a.fala !== falaId || corte === 0) return a;
    const indice = (a.indice ?? 0) - corte;
    const vezNova = posicoes(soltas.slice(corte), a.palavra).indexOf(indice) + 1;
    return { ...a, fala: novaFala, indice, vez: Math.max(1, vezNova) };
  };
  type Presa = { id: string; entra: Ancora; sai?: Ancora | null };
  const repartir = <T extends Presa>(aqui: T[], la: T[], fundo: (x: T) => boolean): [T[], T[]] => [
    aqui
      .filter((x) => !vaiParaSegunda(x.entra))
      .map((x) => (x.sai && vaiParaSegunda(x.sai) ? { ...x, sai: null } : x)),
    la
      .filter((x) => vaiParaSegunda(x.entra) || fundo(x))
      .map((x) => {
        const veio = vaiParaSegunda(x.entra);
        const sai = x.sai && vaiParaSegunda(x.sai) ? mudarFala(x.sai) : null;
        return {
          ...x,
          id: veio ? x.id : novoId('peca'),
          entra: veio ? mudarFala(x.entra) : ({ em: 'cena', ponto: 'inicio' } as const),
          ...('sai' in x ? { sai } : {}),
        };
      }),
  ];
  const deFundo = (e: Elemento) => ['foto', 'video', 'html'].includes(e.tipo);
  [cena.elementos, segunda.elementos] = repartir(cena.elementos, segunda.elementos, deFundo);
  [cena.sons, segunda.sons] = repartir(cena.sons, segunda.sons, () => false);
  if (cena.tipo === 'historia_animada' && segunda.tipo === 'historia_animada') {
    const [a, b] = [cena.animacao, segunda.animacao];
    [a.acoes, b.acoes] = repartir(a.acoes, b.acoes, () => false);
    [a.camera, b.camera] = repartir(a.camera, b.camera, () => false);
    b.bloco = null;
  }
  // Itens de uma lista seguem a lista: a palavra que ficou do outro lado vira começo da cena.
  for (const metade of [cena, segunda]) {
    const daqui = new Set(metade.falas.map((f) => f.id));
    for (const p of presosDaCena(metade)) {
      if (p.ancora.em !== 'palavra') continue;
      const movida = metade === segunda && vaiParaSegunda(p.ancora) ? mudarFala(p.ancora) : p.ancora;
      const ficou = movida.em === 'palavra' && daqui.has(movida.fala) && !(metade === cena && vaiParaSegunda(p.ancora));
      p.trocar(ficou ? movida : { em: 'cena', ponto: 'inicio' });
    }
  }
  video.cenas.splice(video.cenas.indexOf(cena) + 1, 0, segunda);
  return segunda.id;
}

export const operacoesDeMudanca = [
  operacao({
    ...mudanca,
    nome: 'criar_video',
    titulo: 'Criar um vídeo',
    descricao:
      'Cria um vídeo vazio. tipo "imagens_reais" usa fotos, vídeos, textos e gráficos; "historia_animada" usa personagens, cenário, ações e câmera. O tipo é só o padrão: cada cena escolhe o seu.',
    entrada: z.strictObject({
      titulo: z.string().trim().min(1).max(200),
      tema: z.string().max(2000).default(''),
      tipo: TipoDeVideo.optional().describe('se faltar, como nas Configurações; vale também para formato e visual'),
      formato: Formato.optional(),
      visual: Visual.optional(),
      personagens: z.array(Personagem).max(40).optional().describe('se faltar, nasce só um narrador'),
    }),
    async fazer(ctx, dados) {
      const { padroes, preferencias } = await ctx.ajustes.ler();
      const voz = vozDeInicio(await ctx.encaixes.voz.vozes(), preferencias.vozPadrao);
      const narrador = Personagem.parse({
        id: 'narrador',
        nome: 'Narrador',
        papel: 'narrador',
        voz: { id: voz },
      });
      const video = await ctx.guarda.criar({ tipo: padroes.tipo, formato: padroes.formato, visual: { estilo: padroes.estilo }, ...dados, personagens: dados.personagens ?? [narrador] }, ctx.autor);
      return respostaDoVideo(ctx, video, { personagens: video.personagens });
    },
  }),
  operacao({
    ...mudanca,
    nome: 'ajustar_video',
    titulo: 'Ajustar o vídeo',
    descricao: 'Muda título, tema, formato, visual, legenda, música, volumes ou personagens. Envie só o que muda. Personagem com id existente é trocado por inteiro (para mudar só um campo, use mudar_personagem); id novo é criado.',
    entrada: z.strictObject({
      ...ParaMudar,
      titulo: z.string().trim().min(1).max(200).optional(),
      tema: z.string().max(2000).optional(),
      formato: Formato.optional(),
      visual: z.strictObject({ estilo: Visual.shape.estilo.unwrap(), cor: Visual.shape.cor.unwrap() }).partial().optional(),
      legenda: z
        .strictObject({
          ligada: z.boolean(),
          tamanho: Legenda.shape.tamanho.unwrap(),
          posicao: Legenda.shape.posicao.unwrap(),
          destaque: z.boolean(),
        })
        .partial()
        .optional(),
      musica: z.strictObject({ midia: Musica.shape.midia.unwrap(), volume: Musica.shape.volume.unwrap() }).partial().optional(),
      mixagem: z
        .strictObject({
          narracao: Mixagem.shape.narracao.unwrap(),
          personagens: Mixagem.shape.personagens.unwrap(),
          efeitos: Mixagem.shape.efeitos.unwrap(),
          musica: Mixagem.shape.musica.unwrap(),
        })
        .partial()
        .optional(),
      personagens: z.array(Personagem).max(40).optional(),
      tirarPersonagens: z.array(z.string()).max(40).default([]),
    }),
    async fazer(ctx, { video: id, versaoLida, visual, legenda, musica, mixagem, personagens, tirarPersonagens, ...simples }) {
      const nomes = Object.entries({ ...simples, visual, legenda, musica, mixagem, personagens })
        .filter(([, v]) => v !== undefined)
        .map(([k]) => k);
      if (tirarPersonagens.length) nomes.push('personagens tirados');
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Ajustou: ${nomes.join(', ')}` }, (v) => {
        Object.assign(v, Object.fromEntries(Object.entries(simples).filter(([, x]) => x !== undefined)));
        Object.assign(v.visual, visual);
        Object.assign(v.legenda, legenda);
        Object.assign(v.musica, musica);
        Object.assign(v.mixagem, mixagem);
        juntar(v.personagens, personagens);
        v.personagens = v.personagens.filter((p) => !tirarPersonagens.includes(p.id));
      });
      return respostaDoVideo(ctx, video);
    },
  }),
  operacao({
    ...mudanca,
    nome: 'salvar_roteiro',
    titulo: 'Salvar o roteiro',
    descricao:
      'Escreve as falas, cena por cena. Cena com id existente tem as falas trocadas pelas enviadas; id novo cria a cena no fim. Cenas que você não enviar ficam como estão. Mantenha o id da fala que só mudou de texto: assim o que está preso às palavras acompanha.',
    entrada: z.strictObject({
      ...ParaMudar,
      personagens: z.array(Personagem).max(40).optional(),
      cenas: z
        .array(
          z.strictObject({
            id: CenaDeImagens.shape.id,
            tipo: TipoDeVideo.optional().describe('só para cena nova; se faltar, usa o tipo do vídeo'),
            titulo: z.string().max(200).optional(),
            falas: z.array(FalaNova).max(60),
          }),
        )
        .min(1)
        .max(200),
    }),
    async fazer(ctx, { video: id, versaoLida, personagens, cenas }) {
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Salvou o roteiro (${cenas.length} cena(s))` }, (v) => {
        juntar(v.personagens, personagens);
        for (const pedida of cenas) {
          let cena = v.cenas.find((c) => c.id === pedida.id);
          if (cena && pedida.tipo && pedida.tipo !== cena.tipo) {
            throw new ErroDoPedido('invalido', `A cena ${cena.id} já é do tipo ${cena.tipo}.`, 'Crie outra cena com o tipo novo e apague esta.');
          }
          if (!cena) {
            cena = cenaCompleta(CenaNova.parse({ id: pedida.id, tipo: pedida.tipo ?? v.tipo }));
            v.cenas.push(cena);
          }
          if (pedida.titulo !== undefined) cena.titulo = pedida.titulo;
          const antigas = new Map(cena.falas.map((f) => [f.id, f]));
          cena.falas = pedida.falas.map((f) => ({ ...f, gravacao: antigas.get(f.id)?.gravacao ?? null }));
        }
      });
      return respostaDoVideo(ctx, video);
    },
  }),
  operacao({
    ...mudanca,
    nome: 'criar_cena',
    titulo: 'Criar uma cena',
    descricao:
      'Cria uma cena de imagens_reais ou de historia_animada. Elementos, sons, ações e câmera entram no começo da cena ou presos a uma palavra: {"em":"palavra","fala":"f1","palavra":"sino"}. Não existe tempo em segundos. Os ids são escolhidos por você e não se repetem no vídeo.',
    entrada: z.strictObject({
      ...ParaMudar,
      cena: CenaNova,
      depoisDe: z.string().nullable().optional().describe('id da cena anterior; null põe no começo; se faltar, vai para o fim'),
    }),
    async fazer(ctx, { video: id, versaoLida, cena, depoisDe }) {
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Criou a cena ${cena.titulo || cena.id}` }, (v) => {
        const n = depoisDe === undefined ? v.cenas.length : depoisDe === null ? 0 : v.cenas.indexOf(acharCena(v, depoisDe)) + 1;
        const nova = cenaCompleta(cena);
        recalcularPosicoes(null, nova);
        v.cenas.splice(n, 0, nova);
      });
      return respostaDoVideo(ctx, video);
    },
  }),
  operacao({
    ...mudanca,
    nome: 'alterar_cena',
    titulo: 'Alterar uma cena',
    descricao:
      'Muda uma cena dos dois tipos. "ajustes" muda só alguns campos de peças que já existem, inclusive o texto de uma fala: [{"id":"t1","texto":"Novo"}]. "elementos", "sons", "acoes" e "camera" recebem peças inteiras: id existente troca, id novo cria. "tirar" remove peças pelo id.',
    entrada: z.strictObject({
      ...ParaMudar,
      cena: z.string(),
      campos: z
        .strictObject({
          titulo: z.string().max(200),
          passagem: z.enum(['corte', 'escurece', 'desliza']),
          ar: CenaDeImagens.shape.ar.unwrap(),
          respiroAntes: z.number().min(0).max(60),
          respiroDepois: z.number().min(0).max(60),
          duracaoMinima: z.number().min(0).max(600),
          busca: CenaDeImagens.shape.busca.unwrap(),
        })
        .partial()
        .default({}),
      ajustes: z.array(z.looseObject({ id: z.string() })).max(100).default([]),
      elementos: z.array(Elemento).max(60).optional(),
      sons: z.array(Som).max(60).optional(),
      acoes: AnimacaoNova.shape.acoes.unwrap().optional(),
      camera: AnimacaoNova.shape.camera.unwrap().optional(),
      cenario: AnimacaoNova.shape.cenario.unwrap().optional(),
      lugar: AnimacaoNova.shape.lugar.unwrap().optional(),
      hora: AnimacaoNova.shape.hora.unwrap().optional(),
      clima: AnimacaoNova.shape.clima.unwrap().optional(),
      tirar: z.array(z.string()).max(100).default([]),
    }),
    async fazer(ctx, e) {
      const mexeu = [
        ...Object.keys(e.campos),
        ...e.ajustes.map((a) => `${a.id} (${Object.keys(a).filter((k) => k !== 'id').join(', ')})`),
        ...[...(e.elementos ?? []), ...(e.sons ?? []), ...(e.acoes ?? []), ...(e.camera ?? [])].map((x) => x.id),
        ...DO_CENARIO.filter((k) => e[k] !== undefined),
        ...e.tirar.map((x) => `tirou ${x}`),
      ];
      const descricao = `Alterou a cena ${e.cena}: ${mexeu.join('; ') || 'nada'}`.slice(0, 300);
      const video = await ctx.guarda.alterar(e.video, { versaoLida: e.versaoLida, autor: ctx.autor, descricao }, (v) => {
        const cena = acharCena(v, e.cena);
        const antes = structuredClone(cena);
        Object.assign(cena, e.campos);
        for (const ajuste of e.ajustes) {
          const proibido = Object.keys(ajuste).find((k) => k !== 'id' && PROTEGIDOS.has(k));
          if (proibido) {
            throw new ErroDoPedido('invalido', `O campo "${proibido}" não se muda por ajuste.`, 'Para trocar o tipo, envie a peça inteira com o mesmo id.');
          }
          Object.assign(acharPeca(cena, ajuste.id), ajuste);
        }
        juntar(cena.elementos, e.elementos);
        juntar(cena.sons, e.sons);
        if (cena.tipo === 'historia_animada') {
          juntar(cena.animacao.acoes, e.acoes);
          juntar(cena.animacao.camera, e.camera);
          for (const k of DO_CENARIO) if (e[k] !== undefined) Object.assign(cena.animacao, { [k]: e[k] });
        } else if (e.acoes ?? e.camera ?? DO_CENARIO.find((k) => e[k] !== undefined)) {
          throw new ErroDoPedido('invalido', 'Ações, câmera e cenário só existem em cena de história animada.', 'Use elementos, ou crie uma cena historia_animada.');
        }
        for (const id of e.tirar) {
          acharPeca(cena, id);
          for (const lista of listasDaCena(cena)) {
            const n = lista.findIndex((p) => p.id === id);
            if (n >= 0) lista.splice(n, 1);
          }
        }
        recalcularPosicoes(antes, cena);
        // Quem tirou a foto não a quer de volta no próximo "fazer o que falta".
        if (cena.tipo === 'imagens_reais' && e.campos.busca === undefined && temImagem(antes) && !temImagem(cena)) cena.busca = '';
      });
      return respostaDoVideo(ctx, video, { ver: `Use ver_quadro com cena "${e.cena}" para olhar o resultado.` });
    },
  }),
  operacao({
    ...mudanca,
    nome: 'prender',
    titulo: 'Prender a uma palavra',
    descricao:
      'Escolhe em que palavra uma peça entra ou sai (elemento, item, som, ação ou câmera). Quando a voz mudar, a peça acompanha a palavra. Use {"em":"cena","ponto":"inicio"} para soltar.',
    entrada: z.strictObject({
      ...ParaMudar,
      cena: z.string(),
      peca: z.string(),
      campo: z.enum(['entra', 'sai']).default('entra'),
      em: Ancora.nullable().describe('null só vale para "sai": fica até o fim da cena'),
    }),
    async fazer(ctx, { video: id, versaoLida, cena: idDaCena, peca, campo, em }) {
      const onde = em === null ? 'até o fim' : em.em === 'palavra' ? `na palavra "${em.palavra}"` : `no ${em.ponto === 'fim' ? 'fim' : 'começo'} da cena`;
      const descricao = `Prendeu ${peca} (${campo}) ${onde}`;
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao }, (v) => {
        const achada = acharPeca(acharCena(v, idDaCena), peca) as { id: string; entra?: Ancora; sai?: Ancora | null };
        if (!('entra' in achada) || (campo === 'sai' && !('sai' in achada))) {
          throw new ErroDoPedido('invalido', `A peça "${peca}" não tem "${campo}".`, 'Itens, sons e câmera têm só "entra"; falas não se prendem.');
        }
        if (em === null && campo === 'entra') throw new ErroDoPedido('invalido', 'Toda peça precisa entrar em algum ponto.', 'Escolha uma palavra ou o começo da cena.');
        // A posição é sempre calculada aqui, nunca aceita de fora.
        const limpa = em?.em === 'palavra' ? { ...em, indice: undefined } : em;
        Object.assign(achada, { [campo]: limpa });
        // O atraso de um som dividido só valia para o ponto antigo.
        if (campo === 'entra' && 'atraso' in achada) achada.atraso = 0;
      });
      return respostaDoVideo(ctx, video);
    },
  }),
  operacao({
    ...mudanca,
    nome: 'mover_cena',
    titulo: 'Mudar a ordem das cenas',
    descricao: 'Leva uma cena para outro lugar. As falas, os sons e a legenda vão junto. posicao 1 é a primeira.',
    entrada: z.strictObject({ ...ParaMudar, cena: z.string(), posicao: z.number().int().min(1).max(200) }),
    async fazer(ctx, { video: id, versaoLida, cena: idDaCena, posicao }) {
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Moveu a cena ${idDaCena} para a posição ${posicao}` }, (v) => {
        const cena = acharCena(v, idDaCena);
        v.cenas.splice(v.cenas.indexOf(cena), 1);
        v.cenas.splice(posicao - 1, 0, cena);
      });
      return respostaDoVideo(ctx, video);
    },
  }),
  operacao({
    ...mudanca,
    nome: 'dividir_cena',
    titulo: 'Dividir uma cena',
    descricao: 'Corta a cena em duas, antes de uma fala ou de uma palavra dentro dela. Fala cortada no meio precisa ser gravada de novo.',
    entrada: z.strictObject({
      ...ParaMudar,
      cena: z.string(),
      fala: z.string(),
      palavra: z.string().optional(),
      vez: z.number().int().min(1).default(1),
    }),
    async fazer(ctx, { video: id, versaoLida, cena, fala, palavra, vez }) {
      let nova = '';
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Dividiu a cena ${cena}` }, (v) => {
        nova = dividir(v, cena, fala, palavra, vez);
      });
      return respostaDoVideo(ctx, video, { cenaNova: nova });
    },
  }),
  operacao({
    ...mudanca,
    nome: 'duplicar_cena',
    titulo: 'Duplicar uma cena',
    descricao: 'Faz uma cópia da cena logo depois dela, com ids novos.',
    entrada: z.strictObject({ ...ParaMudar, cena: z.string() }),
    async fazer(ctx, { video: id, versaoLida, cena: idDaCena }) {
      let nova = '';
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Duplicou a cena ${idDaCena}` }, (v) => {
        const cena = acharCena(v, idDaCena);
        const copia = copiarCena(cena);
        nova = copia.id;
        v.cenas.splice(v.cenas.indexOf(cena) + 1, 0, copia);
      });
      return respostaDoVideo(ctx, video, { cenaNova: nova });
    },
  }),
  operacao({
    ...mudanca,
    nome: 'apagar_cena',
    titulo: 'Apagar uma cena',
    descricao: 'Tira a cena do vídeo. Dá para trazer de volta com desfazer.',
    entrada: z.strictObject({ ...ParaMudar, cena: z.string() }),
    async fazer(ctx, { video: id, versaoLida, cena: idDaCena }) {
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Apagou a cena ${idDaCena}` }, (v) => {
        v.cenas.splice(v.cenas.indexOf(acharCena(v, idDaCena)), 1);
      });
      return respostaDoVideo(ctx, video);
    },
  }),
  operacao({
    ...mudanca,
    nome: 'desfazer',
    titulo: 'Desfazer uma mudança',
    descricao:
      'Desfaz só a mudança escolhida e mantém todas as posteriores. Se alguém mexeu no mesmo ponto depois, nada é desfeito e o conflito é explicado. Desfazer um "desfazer" refaz a mudança.',
    entrada: z.strictObject({
      ...ParaMudar,
      mudanca: z.number().int().min(1).describe('número mostrado em historico'),
      emConflito: z.enum(['avisar', 'manter_posteriores']).default('avisar').describe('manter_posteriores só depois de mostrar o conflito à pessoa'),
    }),
    async fazer(ctx, { video: id, versaoLida, mudanca, emConflito }) {
      const { video, avisos } = await ctx.guarda.desfazer(id, mudanca, { versaoLida, autor: ctx.autor }, emConflito);
      return respostaDoVideo(ctx, video, { desfeita: mudanca, avisos });
    },
  }),
];
