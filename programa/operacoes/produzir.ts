import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import * as z from 'zod';
import { ErroDoPedido } from '../erros.ts';
import type { ImagemAchada } from '../encaixes/tipos.ts';
import type { Trabalho } from '../fila.ts';
import { aprovacoes, aprovar, retirarAprovacao, type Aprovavel } from '../guarda/aprovacao.ts';
import { caminhoSeguro } from '../guarda/caminhos.ts';
import { copiarParaMidia } from '../guarda/midias.ts';
import { Licenca, Midia, TAMANHOS, type Video } from '../modelo/esquema.ts';
import { impressao } from '../modelo/impressao.ts';
import { linhaDoTempo } from '../modelo/tempo.ts';
import { montarHtml } from '../montagem/html.ts';
import { prepararMontagem } from '../montagem/pasta.ts';
import { duracaoDoWav } from '../som.ts';
import { arquivosTrocados, problemas, type Problema } from '../verificacao.ts';
import { DoVideo, ParaMudar, proximoPasso, respostaDoVideo } from './comum.ts';
import { operacao, type Contexto } from './tipos.ts';
import { emUmTrabalho, gerarAnimacoes, gerarVozes, produzirTudo, type Pedida } from './trabalhos.ts';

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
    const { html } = montarHtml(hoje);
    const pedido = { montagem, ...TAMANHOS[hoje.formato], quadros: linhaDoTempo(hoje).quadros, temSom: html.includes('<audio ') };
    const { arquivo } = await exportador.exportar(pedido, trabalho);
    trabalho.sinal.throwIfAborted();
    // Gerar leva minutos, e a pessoa pode ter voltado atrás nesse tempo.
    await conferirAprovacao(ctx, hoje);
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

export const proximoDoTrabalho = async (ctx: Contexto, t: Trabalho): Promise<string> => {
  if (t.estado === 'pronto' && t.tipo === 'mp4') {
    return `O MP4 está pronto: ${String(t.resultado?.['arquivo'])}, na pasta do vídeo. Baixe também os créditos (exportar_creditos) para a descrição.`;
  }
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
    titulo: 'Aprovar o roteiro, a voz ou o vídeo',
    descricao:
      'Registra que a pessoa leu o roteiro, ouviu a voz ou assistiu ao vídeo desta versão. Só a tela pode pedir. Aprovar o roteiro já começa as vozes, as fotos e os desenhos.',
    entrada: z.strictObject({ ...ParaMudar, oQue: z.enum(['roteiro', 'voz', 'video']) }),
    async fazer(ctx, { video: id, versaoLida, oQue }) {
      // Uma mudança vazia confere a versão: ninguém aprova o que não viu.
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: '', exata: true }, () => {});
      const barra: Record<Aprovavel, (p: Problema) => boolean> = {
        roteiro: (p) => p.codigo === 'sem_cenas',
        voz: (p) => p.codigo === 'sem_voz' || p.codigo === 'sem_cenas',
        video: (p) => p.nivel === 'arrumar',
      };
      const impedem = problemas(video).filter(barra[oQue]);
      if (impedem.length) {
        throw new ErroDoPedido('invalido', `Ainda não dá para aprovar: ${impedem.map((p) => p.texto).join(' ')}`, 'Resolva estes pontos primeiro.', { problemas: impedem });
      }
      await aprovar(ctx.guarda, video, oQue);
      const trabalho = oQue === 'roteiro' ? produzirTudo(ctx, video) : null;
      return respostaDoVideo(ctx, video, { aprovado: await aprovacoes(ctx.guarda, video), ...(trabalho ? { trabalho } : {}) });
    },
  }),
  operacao({
    ...pessoa,
    nome: 'retirar_aprovacao',
    titulo: 'Retirar a aprovação',
    descricao: 'Volta atrás em uma aprovação.',
    entrada: z.strictObject({ ...DoVideo, oQue: z.enum(['roteiro', 'voz', 'video']) }),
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
      const item = await ctx.guarda.mandarParaLixeira(id);
      return { dados: { video: id, item }, proximo: 'O vídeo está na lixeira. Para trazer de volta, use recuperar_video com este item.' };
    },
  }),
];
