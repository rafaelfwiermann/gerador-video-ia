/** Mudanças de um clique: personagem, volume, som, cenário e licença. Só o campo enviado muda. */
import * as z from 'zod';
import { ErroDoPedido } from '../erros.ts';
import { novoId } from '../guarda/ids.ts';
import { Animacao, Licenca, Mixagem, Personagem, Som, type Personagem as UmPersonagem, type Video } from '../modelo/esquema.ts';
import { arquivosDoHtml } from '../modelo/html-seguro.ts';
import { temImagem } from '../modelo/percorrer.ts';
import { acharCena, ParaMudar, respostaDoVideo } from './comum.ts';
import { operacao } from './tipos.ts';

const mudanca = { quem: 'todos', so_leitura: false } as const;
const TRILHAS = ['narracao', 'personagens', 'efeitos', 'musica'] as const;

const semVazios = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const exigirAlgo = (o: Record<string, unknown>): string[] => {
  const nomes = Object.keys(semVazios(o));
  if (!nomes.length) throw new ErroDoPedido('invalido', 'O pedido não diz o que mudar.', 'Envie pelo menos um campo para mudar.');
  return nomes;
};

function acharPersonagem(video: Video, id: string): UmPersonagem {
  const achado = video.personagens.find((p) => p.id === id);
  if (achado) return achado;
  throw new ErroDoPedido('nao_encontrado', `Não existe o personagem "${id}".`, `Personagens: ${video.personagens.map((p) => p.id).join(', ')}.`);
}

function acharMidia(video: Video, id: string) {
  const achada = video.midias.find((m) => m.id === id);
  if (achada) return achada;
  throw new ErroDoPedido('nao_encontrado', `Não existe a mídia "${id}".`, 'Use ler_video para ver as mídias.');
}

function acharSom(video: Video, idDaCena: string, id: string) {
  const cena = acharCena(video, idDaCena);
  const som = cena.sons.find((s) => s.id === id);
  if (!som) throw new ErroDoPedido('nao_encontrado', `Não existe o som "${id}" na cena ${idDaCena}.`, `Sons desta cena: ${cena.sons.map((s) => s.id).join(', ') || 'nenhum'}.`);
  return { cena, som, total: acharMidia(video, som.midia).duracao };
}

/** O trecho precisa caber no arquivo; sem a duração do arquivo, só dá para conferir na hora de tocar. */
function conferirTrecho(som: { corte: number; duracao: number | null }, total: number | null): void {
  if (total === null) return;
  if (som.corte + (som.duracao ?? 0.05) > total + 0.01) {
    throw new ErroDoPedido('invalido', `O som tem ${total} s; o trecho pedido passa do fim.`, 'Diminua corte ou duracao.');
  }
}

export const operacoesDeAjuste = [
  operacao({
    ...mudanca,
    nome: 'mudar_personagem',
    titulo: 'Mudar um personagem',
    descricao:
      'Muda nome, voz, volume, mudo, roupa, cor ou jeito de um personagem. Envie só o que muda. Trocar a voz pede gravar de novo as falas dele; roupa, cor, jeito e aparência pedem refazer as cenas em que ele aparece.',
    entrada: z.strictObject({
      ...ParaMudar,
      personagem: z.string(),
      nome: Personagem.shape.nome.optional(),
      voz: z.string().min(1).max(80).optional().describe('id de uma voz de opcoes'),
      velocidade: z.number().min(0.5).max(2).optional(),
      volume: Personagem.shape.volume.unwrap().optional(),
      mudo: z.boolean().optional(),
      roupa: Personagem.shape.roupa.unwrap().optional(),
      cor: Personagem.shape.cor.unwrap().optional(),
      jeito: Personagem.shape.jeito.unwrap().optional(),
      aparencia: Personagem.shape.aparencia.unwrap().optional(),
    }),
    async fazer(ctx, { video: id, versaoLida, personagem, voz, velocidade, ...resto }) {
      const mexeu = exigirAlgo({ ...resto, voz, velocidade });
      if (voz !== undefined && !(await ctx.encaixes.voz.vozes()).some((v) => v.id === voz)) {
        throw new ErroDoPedido('nao_encontrado', `Não existe a voz "${voz}".`, 'Use opcoes para ver as vozes.');
      }
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Mudou ${personagem}: ${mexeu.join(', ')}` }, (v) => {
        const p = acharPersonagem(v, personagem);
        Object.assign(p, semVazios(resto));
        Object.assign(p.voz, semVazios({ id: voz, velocidade }));
      });
      return respostaDoVideo(ctx, video, { personagem: acharPersonagem(video, personagem) });
    },
  }),
  operacao({
    ...mudanca,
    nome: 'ajustar_trilha',
    titulo: 'Volume e mudo de uma trilha',
    descricao:
      'Muda o volume ou o mudo de uma trilha: "narracao", "personagens" (todos juntos), "efeitos", "musica" ou "personagem:ID" (só um, por exemplo "personagem:joao"). Vale na hora, sem gravar nada de novo.',
    entrada: z.strictObject({
      ...ParaMudar,
      trilha: z.string().max(70),
      volume: Mixagem.shape.narracao.unwrap().shape.volume.optional().describe('0 a 2; 1 é o normal'),
      mudo: z.boolean().optional(),
    }),
    async fazer(ctx, { video: id, versaoLida, trilha, volume, mudo }) {
      const mexeu = exigirAlgo({ volume, mudo });
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Trilha ${trilha}: ${mexeu.join(', ')}` }, (v) => {
        const geral = TRILHAS.find((t) => t === trilha);
        if (!geral && !trilha.startsWith('personagem:')) {
          throw new ErroDoPedido('nao_encontrado', `Não existe a trilha "${trilha}".`, `Trilhas: ${TRILHAS.join(', ')} ou personagem:ID.`);
        }
        Object.assign(geral ? v.mixagem[geral] : acharPersonagem(v, trilha.slice('personagem:'.length)), semVazios({ volume, mudo }));
      });
      return respostaDoVideo(ctx, video, { mixagem: video.mixagem });
    },
  }),
  operacao({
    ...mudanca,
    nome: 'aparar_som',
    titulo: 'Aparar um som',
    descricao: 'Escolhe o trecho do arquivo que toca: corte é onde começa dentro do arquivo; duracao é quanto toca (null vai até o fim do arquivo). O som continua preso à mesma palavra.',
    entrada: z.strictObject({
      ...ParaMudar,
      cena: z.string(),
      som: z.string(),
      corte: Som.shape.corte.unwrap().optional(),
      duracao: Som.shape.duracao.unwrap().optional(),
    }),
    async fazer(ctx, { video: id, versaoLida, cena, som: idDoSom, corte, duracao }) {
      exigirAlgo({ corte, duracao });
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Aparou o som ${idDoSom}` }, (v) => {
        const { som, total } = acharSom(v, cena, idDoSom);
        Object.assign(som, semVazios({ corte, duracao }));
        conferirTrecho(som, total);
      });
      return respostaDoVideo(ctx, video);
    },
  }),
  operacao({
    ...mudanca,
    nome: 'dividir_som',
    titulo: 'Dividir um som',
    descricao: 'Corta um som em dois no ponto "em", contado em segundos desde o começo do trecho. Tocando, nada muda até alguém mexer em um dos pedaços.',
    entrada: z.strictObject({ ...ParaMudar, cena: z.string(), som: z.string(), em: z.number().min(0.05).max(600) }),
    async fazer(ctx, { video: id, versaoLida, cena: idDaCena, som: idDoSom, em }) {
      const novo = novoId('som');
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Dividiu o som ${idDoSom}` }, (v) => {
        const { cena, som, total } = acharSom(v, idDaCena, idDoSom);
        const dura = som.duracao ?? (total === null ? null : total - som.corte);
        if (dura !== null && em > dura - 0.05) throw new ErroDoPedido('invalido', `Este trecho dura ${Math.round(dura * 100) / 100} s; o corte cairia fora dele.`, 'Escolha um ponto dentro do trecho.');
        const segundo = { ...structuredClone(som), id: novo, corte: som.corte + em, atraso: som.atraso + em, duracao: som.duracao === null ? null : som.duracao - em };
        som.duracao = em;
        cena.sons.splice(cena.sons.indexOf(som) + 1, 0, segundo);
      });
      return respostaDoVideo(ctx, video, { somNovo: novo });
    },
  }),
  operacao({
    ...mudanca,
    nome: 'mudar_cenario',
    titulo: 'Mudar lugar, hora ou clima',
    descricao: 'Muda lugar, hora, clima ou a descrição do cenário das cenas animadas citadas; sem "cenas", muda todas. Envie só o que muda. As cenas citadas precisam ser refeitas.',
    entrada: z.strictObject({
      ...ParaMudar,
      cenas: z.array(z.string()).min(1).max(200).optional(),
      lugar: Animacao.shape.lugar.unwrap().optional(),
      hora: Animacao.shape.hora.unwrap().optional(),
      clima: Animacao.shape.clima.unwrap().optional(),
      cenario: Animacao.shape.cenario.unwrap().optional(),
    }),
    async fazer(ctx, { video: id, versaoLida, cenas, ...novo }) {
      const mexeu = exigirAlgo(novo);
      const onde = cenas ? `cena(s) ${cenas.join(', ')}` : 'todas as cenas animadas';
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Mudou ${mexeu.join(', ')} de ${onde}`.slice(0, 300) }, (v) => {
        const alvo = cenas ? cenas.map((c) => acharCena(v, c)) : v.cenas.filter((c) => c.tipo === 'historia_animada');
        if (!alvo.length) throw new ErroDoPedido('invalido', 'Este vídeo não tem cena animada.', 'Lugar, hora e clima só existem em cena de história animada.');
        for (const c of alvo) {
          if (c.tipo !== 'historia_animada') throw new ErroDoPedido('invalido', `A cena ${c.id} é de imagens reais e não tem cenário.`, 'Cite só cenas de história animada.');
          Object.assign(c.animacao, semVazios(novo));
        }
      });
      return respostaDoVideo(ctx, video);
    },
  }),
  operacao({
    ...mudanca,
    nome: 'corrigir_licenca',
    titulo: 'Corrigir a licença de uma mídia',
    descricao: 'Escreve a licença certa de uma foto, vídeo ou som. Envie só o que muda. Use uso "desconhecido" se não souber: é melhor do que inventar.',
    entrada: z.strictObject({
      ...ParaMudar,
      midia: z.string(),
      licenca: Licenca.extend({ pagina: Licenca.shape.pagina.unwrap(), url: Licenca.shape.url.unwrap() }).partial(),
    }),
    async fazer(ctx, { video: id, versaoLida, midia, licenca }) {
      exigirAlgo(licenca);
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Corrigiu a licença de ${midia}` }, (v) => {
        const m = acharMidia(v, midia);
        m.licenca = { ...m.licenca, ...semVazios(licenca) };
      });
      return respostaDoVideo(ctx, video, { licenca: acharMidia(video, midia).licenca });
    },
  }),
  operacao({
    ...mudanca,
    nome: 'tirar_midia',
    titulo: 'Tirar uma mídia do vídeo',
    descricao: 'Tira uma foto, vídeo ou som de todas as cenas e da música. Dá para trazer de volta com desfazer.',
    entrada: z.strictObject({ ...ParaMudar, midia: z.string() }),
    async fazer(ctx, { video: id, versaoLida, midia }) {
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Tirou a mídia ${midia}` }, (v) => {
        const { arquivo } = acharMidia(v, midia);
        for (const c of v.cenas) {
          const noHtml = c.elementos.find((e) => e.tipo === 'html' && arquivosDoHtml(e.codigo).includes(arquivo));
          if (noHtml) throw new ErroDoPedido('invalido', `A mídia está dentro do código do elemento ${noHtml.id}, na cena ${c.id}.`, 'Mude esse elemento primeiro.');
          const tinha = temImagem(c);
          c.elementos = c.elementos.filter((e) => !('midia' in e) || e.midia !== midia);
          if (c.tipo === 'imagens_reais' && tinha && !temImagem(c)) c.busca = '';
          c.sons = c.sons.filter((s) => s.midia !== midia);
        }
        if (v.musica.midia === midia) v.musica.midia = null;
        v.midias = v.midias.filter((m) => m.id !== midia);
      });
      return respostaDoVideo(ctx, video);
    },
  }),
];
