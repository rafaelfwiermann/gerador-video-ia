import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import * as z from 'zod';
import { ErroDoPedido } from '../erros.ts';
import type { ContextoDoTrabalho, ImagemAchada, PedidoDeAnimacao } from '../encaixes/tipos.ts';
import type { Fila, Trabalho } from '../fila.ts';
import { aprovacoes, aprovar, retirarAprovacao } from '../guarda/aprovacao.ts';
import { caminhoSeguro } from '../guarda/caminhos.ts';
import { copiarParaMidia } from '../guarda/midias.ts';
import { acharPronta, guardarPronta } from '../guarda/prontas.ts';
import { Licenca, Midia, type Bloco, type CenaAnimada, type Gravacao, type Video } from '../modelo/esquema.ts';
import { gravacaoVale, impressao, pedidoDeVoz } from '../modelo/impressao.ts';
import { separar } from '../modelo/palavras.ts';
import { falas } from '../modelo/percorrer.ts';
import { blocoVale, pedidoDeAnimacao } from '../modelo/producao.ts';
import { linhaDoTempo } from '../modelo/tempo.ts';
import { prepararMontagem } from '../montagem/pasta.ts';
import { duracaoDoWav } from '../som.ts';
import { arquivosTrocados, problemas } from '../verificacao.ts';
import { DoVideo, ParaMudar, proximoPasso, respostaDoVideo } from './comum.ts';
import { operacao, type Contexto } from './tipos.ts';

type Pedida = { trabalho: Trabalho; jaIndo: boolean };

/** Reaproveita o trabalho em andamento só se ele já vai fazer tudo que foi pedido agora. */
function emUmTrabalho(ctx: Contexto, pedido: Parameters<Fila['adicionar']>[0], fazer: Parameters<Fila['adicionar']>[1]): Pedida {
  const jaIndo = ctx.fila.quemFaz(pedido.video, pedido.tipo, pedido.cobre);
  return { trabalho: jaIndo ?? ctx.fila.adicionar(pedido, fazer), jaIndo: jaIndo !== undefined };
}

/* ---------- voz ---------- */

async function gravarFala(ctx: Contexto, pasta: string, pedido: ReturnType<typeof pedidoDeVoz>, trabalho: ContextoDoTrabalho): Promise<Gravacao> {
  const { voz, palavras } = ctx.encaixes;
  const marca = impressao(pedido);
  const motor = `${voz.nome} + ${palavras.nome}`;
  const pronta = await acharPronta(pasta, 'vozes', marca);
  if (pronta?.motor === motor) return pronta;
  const { arquivo } = await voz.gravar(
    { texto: pedido.texto, jeito: pedido.jeito, voz: pedido.voz?.id ?? '', velocidade: pedido.voz?.velocidade ?? 1 },
    trabalho,
  );
  const duracao = duracaoDoWav(await readFile(arquivo));
  if (!duracao) throw new Error('O motor de voz não devolveu um WAV válido.');
  const soltas = separar(pedido.texto);
  const medidas = await palavras.medir({ arquivo, texto: pedido.texto, palavras: soltas, duracao }, trabalho);
  const emOrdem = medidas.every((p, i) => p.fim >= p.inicio && p.inicio >= (medidas[i - 1]?.inicio ?? 0) && p.fim <= duracao + 0.05);
  if (medidas.length !== soltas.length || !emOrdem) {
    throw new Error(`O medidor devolveu ${medidas.length} palavra(s) para ${soltas.length}, ou fora de ordem.`);
  }
  const copia = await copiarParaMidia(pasta, arquivo, 'vozes');
  const gravacao: Gravacao = {
    arquivo: copia.arquivo,
    sha256: copia.sha256,
    duracao,
    palavras: medidas.map((p, i) => ({ texto: soltas[i] ?? p.texto, inicio: p.inicio, fim: p.fim })),
    pedido: marca,
    motor,
    deMentira: voz.deMentira || palavras.deMentira,
  };
  await guardarPronta(pasta, 'vozes', gravacao);
  return gravacao;
}

/** Com o motor real ligado, a voz de teste conta como falta. */
function vozesQueFaltam({ encaixes }: Contexto, video: Video) {
  const deVerdade = !encaixes.voz.deMentira && !encaixes.palavras.deMentira;
  return falas(video).filter(({ fala }) => !gravacaoVale(video, fala) || (deVerdade && fala.gravacao?.deMentira));
}

function gerarVozes(ctx: Contexto, video: Video): Pedida {
  const faltam = vozesQueFaltam(ctx, video);
  if (!faltam.length) throw new ErroDoPedido('invalido', 'Todas as vozes já estão gravadas.', 'Siga para as cenas ou use verificar.');
  const cobre = faltam.map(({ fala }) => impressao(pedidoDeVoz(video, fala)));
  return emUmTrabalho(ctx, { video: video.id, tipo: 'vozes', faixa: 'pesada', cobre }, async (trabalho) => {
    const prontas = new Map<string, Gravacao>();
    // Pode ter esperado na fila: vale o que falta agora, não o que faltava no pedido.
    const agora = vozesQueFaltam(ctx, await ctx.guarda.ler(video.id));
    for (const [n, { fala: { id } }] of agora.entries()) {
      trabalho.sinal.throwIfAborted();
      trabalho.progresso(n / agora.length, `Gravando a fala ${n + 1} de ${agora.length}`);
      const hoje = await ctx.guarda.ler(video.id);
      const fala = falas(hoje).find((f) => f.fala.id === id)?.fala;
      if (fala) prontas.set(id, await gravarFala(ctx, ctx.guarda.pasta(video.id), pedidoDeVoz(hoje, fala), trabalho));
    }
    trabalho.sinal.throwIfAborted();
    let entraram = 0;
    const depois = await ctx.guarda.guardarProducao(video.id, `Gravou ${prontas.size} fala(s)`, (v) => {
      for (const { fala } of falas(v)) {
        const nova = prontas.get(fala.id);
        // Se o texto mudou enquanto gravava, esta gravação não serve mais.
        if (nova && nova.pedido === impressao(pedidoDeVoz(v, fala))) {
          fala.gravacao = nova;
          entraram++;
        }
      }
    });
    return { gravadas: entraram, mudaramNoMeio: prontas.size - entraram, versao: depois.versao, duracao: linhaDoTempo(depois).duracao };
  });
}

/* ---------- animação 3D ---------- */

function cenasQueFaltam({ encaixes }: Contexto, video: Video): CenaAnimada[] {
  return video.cenas
    .filter((c) => c.tipo === 'historia_animada')
    .filter((c) => !blocoVale(video, c) || (!encaixes.motor3d.deMentira && c.animacao.bloco?.deMentira));
}
const temVoz = (video: Video, cena: CenaAnimada) => cena.falas.every((f) => gravacaoVale(video, f));

async function desenharCena(ctx: Contexto, pasta: string, pedido: PedidoDeAnimacao, trabalho: ContextoDoTrabalho): Promise<Bloco> {
  const { motor3d } = ctx.encaixes;
  const marca = impressao(pedido);
  const pronto = await acharPronta(pasta, 'blocos', marca);
  if (pronto?.motor === motor3d.nome) return pronto;
  const feito = await motor3d.animar(pedido, trabalho);
  if (Math.abs(feito.duracao - pedido.duracao) > 1 / pedido.quadrosPorSegundo) {
    throw new Error(`O motor 3D devolveu ${feito.duracao} s; a cena tem ${pedido.duracao} s.`);
  }
  const { arquivo, sha256, tipo } = await copiarParaMidia(pasta, feito.arquivo, 'blocos');
  if (tipo !== 'video') throw new Error('O motor 3D não devolveu um vídeo.');
  const bloco: Bloco = { arquivo, sha256, duracao: feito.duracao, pedido: marca, motor: motor3d.nome, deMentira: motor3d.deMentira };
  await guardarPronta(pasta, 'blocos', bloco);
  return bloco;
}

function gerarAnimacoes(ctx: Contexto, video: Video): Pedida {
  const faltam = cenasQueFaltam(ctx, video);
  if (!faltam.length) throw new ErroDoPedido('invalido', 'Não há animação para fazer.', 'Use verificar para ver o que falta.');
  const semVoz = faltam.find((c) => !temVoz(video, c));
  if (semVoz) {
    throw new ErroDoPedido('invalido', `A cena ${semVoz.id} ainda não tem a voz gravada, e a animação obedece à voz.`, 'Use gerar com oQue "vozes" primeiro.');
  }
  const cobre = faltam.map((c) => impressao(pedidoDeAnimacao(video, c)));
  return emUmTrabalho(ctx, { video: video.id, tipo: 'animacoes', faixa: 'pesada', cobre }, async (trabalho) => {
    let entraram = 0;
    let mudaramNoMeio = 0;
    const agora = cenasQueFaltam(ctx, await ctx.guarda.ler(video.id));
    for (const [n, { id }] of agora.entries()) {
      trabalho.sinal.throwIfAborted();
      const parte = (f: number, texto: string) => trabalho.progresso((n + f) / agora.length, texto);
      parte(0, `Animando a cena ${n + 1} de ${agora.length}`);
      // Vale o último pedido: a cena pode ter mudado enquanto as outras eram feitas.
      const hoje = await ctx.guarda.ler(video.id);
      const cena = cenasQueFaltam(ctx, hoje).find((c) => c.id === id);
      if (!cena || !temVoz(hoje, cena)) {
        mudaramNoMeio++;
        continue;
      }
      const bloco = await desenharCena(ctx, ctx.guarda.pasta(video.id), pedidoDeAnimacao(hoje, cena), { ...trabalho, progresso: parte });
      trabalho.sinal.throwIfAborted();
      // Salva cena por cena: se parar no meio, o que ficou pronto fica.
      let entrou = false;
      await ctx.guarda.guardarProducao(video.id, `Animou a cena ${cena.titulo || id}`, (v) => {
        const atual = v.cenas.find((c) => c.id === id);
        if (atual?.tipo !== 'historia_animada' || impressao(pedidoDeAnimacao(v, atual)) !== bloco.pedido) return;
        atual.animacao.bloco = bloco;
        entrou = true;
      });
      if (entrou) entraram++;
      else mudaramNoMeio++;
    }
    return { animadas: entraram, mudaramNoMeio };
  });
}

/* ---------- MP4 final ---------- */

async function conferirAprovacao(ctx: Contexto, video: Video): Promise<void> {
  if ((await aprovacoes(ctx.guarda, video)).video) return;
  throw new ErroDoPedido(
    'sem_aprovacao',
    'O MP4 final só sai depois que a pessoa assistir e aprovar esta versão na tela. Não há aprovação válida: ou ela não aprovou, ou o vídeo mudou depois.',
    'Mostre o vídeo à pessoa e peça para ela aprovar na tela. A IA não pode aprovar por ela.',
    { versao: video.versao },
  );
}

/** Aprovado, sem nada por arrumar e com os mesmos arquivos que a pessoa viu e ouviu. */
async function conferirParaMp4(ctx: Contexto, video: Video): Promise<void> {
  await conferirAprovacao(ctx, video);
  const abertos = [...problemas(video), ...(await arquivosTrocados(ctx.guarda, video))].filter((p) => p.nivel === 'arrumar');
  if (abertos.length) {
    throw new ErroDoPedido('invalido', `Falta arrumar ${abertos.length} ponto(s) antes do MP4: ${abertos.map((p) => p.texto).join(' ')}`, 'Use verificar.', { problemas: abertos });
  }
}

async function gerarMp4(ctx: Contexto, video: Video): Promise<Pedida> {
  await conferirParaMp4(ctx, video);
  if (!ctx.encaixes.exportador) {
    throw new ErroDoPedido('falhou', 'A peça que gera o MP4 ainda não está ligada neste programa.', 'O vídeo continua salvo e aprovado; tente quando a peça for ligada.');
  }
  const { exportador } = ctx.encaixes;
  return emUmTrabalho(ctx, { video: video.id, tipo: 'mp4', faixa: 'pesada', cobre: [impressao(video)] }, async (trabalho) => {
    // Pode ter esperado na fila: confere tudo de novo, inclusive se os arquivos são os que a pessoa viu.
    const hoje = await ctx.guarda.ler(video.id);
    await conferirParaMp4(ctx, hoje);
    const montagem = join(trabalho.pasta, 'montagem');
    await prepararMontagem(ctx.guarda, hoje, montagem);
    const { arquivo } = await exportador.exportar({ montagem }, trabalho);
    trabalho.sinal.throwIfAborted();
    const nome = `exportados/${hoje.id}-v${hoje.versao}.mp4`;
    const destino = join(ctx.guarda.pasta(hoje.id), nome);
    await mkdir(dirname(destino), { recursive: true });
    await copyFile(arquivo, destino);
    return { arquivo: nome, versao: hoje.versao };
  });
}

/* ---------- imagens achadas: lembradas até alguém escolher ---------- */

const achadas = new Map<string, ImagemAchada>();
const lembrar = (video: string, imagem: ImagemAchada): string => {
  const id = `imagem-${impressao([video, imagem.ref]).slice(0, 12)}`;
  achadas.set(id, imagem);
  const primeira = achadas.keys().next().value;
  if (achadas.size > 500 && primeira) achadas.delete(primeira);
  return id;
};

const proximoDoTrabalho = async (ctx: Contexto, t: Trabalho): Promise<string> => {
  if (t.estado === 'pronto') return proximoPasso(ctx, await ctx.guarda.ler(t.video));
  if (t.estado === 'falhou') return 'Leia o erro, corrija e peça de novo. O que já ficou pronto é aproveitado.';
  if (t.estado === 'cancelado') return 'Foi cancelado. Peça de novo quando quiser.';
  return 'Ainda em andamento. Use acompanhar_geracao com este trabalho; ele espera um pouco antes de responder.';
};

const todos = { quem: 'todos', so_leitura: false } as const;
const pessoa = { quem: 'pessoa', so_leitura: false } as const;

export const operacoesDeProducao = [
  operacao({
    ...todos,
    nome: 'adicionar_midia',
    titulo: 'Adicionar foto, vídeo ou som',
    descricao: 'Põe no vídeo um arquivo que está na pasta entrada/ dele. A licença é obrigatória; se não souber, use uso "desconhecido", e o MP4 fica bloqueado até resolver.',
    entrada: z.strictObject({
      ...ParaMudar,
      arquivo: z.string().max(300).describe('por exemplo entrada/foto.jpg'),
      id: Midia.shape.id,
      nome: z.string().min(1).max(200),
      licenca: Licenca,
      duracao: z.number().positive().optional().describe('para vídeo e som, em segundos, se souber'),
    }),
    async fazer(ctx, { video: id, versaoLida, arquivo, licenca, nome, duracao, id: idDaMidia }) {
      await ctx.guarda.ler(id);
      const pasta = ctx.guarda.pasta(id);
      const origem = await caminhoSeguro(pasta, arquivo);
      if (!arquivo.startsWith('entrada/')) {
        throw new ErroDoPedido('fora_da_pasta', 'Só entram arquivos da pasta entrada/ do vídeo.', 'Copie o arquivo para lá e tente de novo.');
      }
      const copia = await copiarParaMidia(pasta, origem);
      const medida = duracao ?? (copia.arquivo.endsWith('.wav') ? duracaoDoWav(await readFile(await caminhoSeguro(pasta, copia.arquivo))) : null);
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Adicionou ${nome}` }, (v) => {
        v.midias.push({ id: idDaMidia, nome, licenca, duracao: medida, ...copia });
      });
      return respostaDoVideo(ctx, video, { midia: idDaMidia, tipoDaMidia: copia.tipo });
    },
  }),
  operacao({
    ...todos,
    so_leitura: true,
    nome: 'buscar_imagens',
    titulo: 'Buscar imagens reais',
    descricao: 'Procura imagens com licença conhecida. Nada entra no vídeo até usar_imagem.',
    entrada: z.strictObject({ ...DoVideo, texto: z.string().trim().min(2).max(200), quantos: z.number().int().min(1).max(30).default(8) }),
    async fazer(ctx, { video: id, texto, quantos }) {
      await ctx.guarda.ler(id);
      const lista = await ctx.encaixes.imagens.buscar({ texto, quantos }, AbortSignal.timeout(30_000));
      const imagens = lista.map(({ ref: _, ...resto }, i) => ({ imagem: lembrar(id, lista[i] as ImagemAchada), ...resto }));
      return {
        dados: { deTeste: ctx.encaixes.imagens.deMentira, imagens },
        proximo: imagens.length ? 'Escolha uma e use usar_imagem.' : 'Nada encontrado. Tente palavras mais simples ou em inglês.',
      };
    },
  }),
  operacao({
    ...todos,
    nome: 'usar_imagem',
    titulo: 'Usar uma imagem encontrada',
    descricao: 'Baixa uma imagem de buscar_imagens e guarda no vídeo com a licença. Depois, coloque-a em uma cena com alterar_cena.',
    entrada: z.strictObject({ ...ParaMudar, imagem: z.string(), id: Midia.shape.id }),
    async fazer(ctx, { video: id, versaoLida, imagem, id: idDaMidia }) {
      const atual = await ctx.guarda.ler(id);
      const achada = achadas.get(imagem);
      if (!achada) throw new ErroDoPedido('nao_encontrado', 'Esta imagem não está mais na lista.', 'Use buscar_imagens de novo.');
      if (atual.versao !== versaoLida) await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: '' }, () => {});
      const t = ctx.fila.adicionar({ video: id, tipo: 'imagem', faixa: 'leve' }, async (trabalho) => {
        const { arquivo } = await ctx.encaixes.imagens.baixar(achada, trabalho);
        const copia = await copiarParaMidia(ctx.guarda.pasta(id), arquivo);
        if (copia.tipo !== 'imagem') throw new Error('O arquivo baixado não é uma imagem.');
        return copia;
      });
      const fim = await ctx.fila.esperar(t.id, 60_000);
      if (fim.estado !== 'pronto') {
        ctx.fila.cancelar(t.id);
        throw new ErroDoPedido('falhou', `Não deu para baixar a imagem. ${fim.erro ?? 'Demorou demais.'}`, 'Tente de novo ou escolha outra.');
      }
      const copia = fim.resultado as Awaited<ReturnType<typeof copiarParaMidia>>;
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: `Baixou a imagem ${achada.titulo}` }, (v) => {
        v.midias.push({ id: idDaMidia, nome: achada.titulo.slice(0, 200) || idDaMidia, licenca: achada.licenca, duracao: null, ...copia });
      });
      return respostaDoVideo(ctx, video, { midia: idDaMidia });
    },
  }),
  operacao({
    ...todos,
    nome: 'gerar',
    titulo: 'Gerar vozes, animações ou MP4',
    descricao:
      'Começa um trabalho demorado e responde na hora. "vozes" grava só as falas que faltam ou mudaram; "animacoes" faz os blocos 3D que faltam, depois das vozes; "mp4" gera o arquivo final e só funciona se a pessoa já aprovou esta versão na tela.',
    entrada: z.strictObject({ ...DoVideo, oQue: z.enum(['vozes', 'animacoes', 'mp4']) }),
    async fazer(ctx, { video: id, oQue }) {
      const video = await ctx.guarda.ler(id);
      const { trabalho, jaIndo } = oQue === 'vozes' ? gerarVozes(ctx, video) : oQue === 'animacoes' ? gerarAnimacoes(ctx, video) : await gerarMp4(ctx, video);
      return { dados: { jaEstavaIndo: jaIndo, trabalho }, proximo: await proximoDoTrabalho(ctx, trabalho) };
    },
  }),
  operacao({
    ...todos,
    so_leitura: true,
    nome: 'acompanhar_geracao',
    titulo: 'Acompanhar uma geração',
    descricao: 'Mostra como está um trabalho. Espera até "esperar" segundos por novidade, para não precisar perguntar toda hora. Sem trabalho, lista os do vídeo.',
    entrada: z.strictObject({ ...DoVideo, trabalho: z.string().optional(), esperar: z.number().min(0).max(50).default(20) }),
    async fazer(ctx, { video: id, trabalho, esperar }) {
      if (trabalho === undefined) {
        const trabalhos = ctx.fila.listar(id);
        return { dados: { trabalhos }, proximo: trabalhos.length ? 'Informe um destes trabalhos para acompanhar.' : 'Não há nada sendo gerado.' };
      }
      const t = await ctx.fila.esperar(trabalho, esperar * 1000);
      return { dados: { trabalho: t }, proximo: await proximoDoTrabalho(ctx, t) };
    },
  }),
  operacao({
    ...todos,
    nome: 'cancelar_geracao',
    titulo: 'Cancelar uma geração',
    descricao: 'Para um trabalho. O que já ficou pronto é mantido.',
    entrada: z.strictObject({ ...DoVideo, trabalho: z.string() }),
    async fazer(ctx, { trabalho }) {
      ctx.fila.cancelar(trabalho);
      const t = await ctx.fila.esperar(trabalho, 10_000);
      return { dados: { trabalho: t }, proximo: await proximoDoTrabalho(ctx, t) };
    },
  }),
  operacao({
    ...pessoa,
    nome: 'aprovar',
    titulo: 'Aprovar a voz ou o vídeo',
    descricao: 'Registra que a pessoa ouviu a voz ou assistiu ao vídeo desta versão. Só a tela pode pedir.',
    entrada: z.strictObject({ ...ParaMudar, oQue: z.enum(['voz', 'video']) }),
    async fazer(ctx, { video: id, versaoLida, oQue }) {
      // Uma mudança vazia confere a versão: ninguém aprova o que não viu.
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: '', exata: true }, () => {});
      const impedem = problemas(video).filter((p) => p.nivel === 'arrumar' && (oQue === 'video' || p.codigo === 'sem_voz'));
      if (impedem.length) {
        throw new ErroDoPedido('invalido', `Ainda não dá para aprovar: ${impedem.map((p) => p.texto).join(' ')}`, 'Resolva estes pontos primeiro.', { problemas: impedem });
      }
      await aprovar(ctx.guarda, video, oQue);
      return respostaDoVideo(ctx, video, { aprovado: await aprovacoes(ctx.guarda, video) });
    },
  }),
  operacao({
    ...pessoa,
    nome: 'retirar_aprovacao',
    titulo: 'Retirar a aprovação',
    descricao: 'Volta atrás em uma aprovação.',
    entrada: z.strictObject({ ...DoVideo, oQue: z.enum(['voz', 'video']) }),
    async fazer(ctx, { video: id, oQue }) {
      const video = await ctx.guarda.ler(id);
      await retirarAprovacao(ctx.guarda, video, oQue);
      return respostaDoVideo(ctx, video, { aprovado: await aprovacoes(ctx.guarda, video) });
    },
  }),
  operacao({
    ...pessoa,
    nome: 'apagar_video',
    titulo: 'Mandar o vídeo para a lixeira',
    descricao: 'Tira o vídeo da lista. Os arquivos ficam na pasta _lixeira. Só a tela pode pedir.',
    entrada: z.strictObject(DoVideo),
    async fazer(ctx, { video: id }) {
      await Promise.all(
        ctx.fila
          .listar(id)
          .filter((t) => t.estado === 'esperando' || t.estado === 'fazendo')
          .map((t) => {
            ctx.fila.cancelar(t.id);
            return ctx.fila.esperar(t.id, 10_000);
          }),
      );
      await ctx.guarda.mandarParaLixeira(id);
      return { dados: { video: id }, proximo: 'O vídeo está na pasta _lixeira, dentro da pasta de vídeos.' };
    },
  }),
];
