/** Um clique até o vídeo: do tema ao roteiro e, com o OK da pessoa, até tudo pronto para assistir. */
import * as z from 'zod';
import { ErroDoPedido } from '../erros.ts';
import type { ContextoDoTrabalho } from '../encaixes/tipos.ts';
import type { Trabalho } from '../fila.ts';
import { mesmoConteudo } from '../modelo/diferenca.ts';
import { Formato, Personagem, TipoDeVideo, Visual, type Video } from '../modelo/esquema.ts';
import { falas } from '../modelo/percorrer.ts';
import { aplicarRoteiro, contarPalavras, palavrasPara, type Roteiro } from '../modelo/roteiro.ts';
import { linhaDoTempo } from '../modelo/tempo.ts';
import { DoVideo, ParaMudar, vozDeInicio } from './comum.ts';
import { operacao, type Contexto } from './tipos.ts';
import { produzirTudo } from './trabalhos.ts';

const mudanca = { quem: 'todos', so_leitura: false } as const;
const Duracao = z.number().min(15).max(600).describe('segundos');
const PADRAO = 60;

const tituloProvisorio = (tema: string) => tema.trim().replace(/\s+/g, ' ').slice(0, 80);

/** Mais de um terço fora do tamanho pedido vale uma segunda tentativa. */
const foraDoTamanho = (tem: number, pedidas: number) => Math.abs(tem - pedidas) > pedidas / 3;

async function escrever(ctx: Contexto, video: Video, mudar: string | null, trabalho: ContextoDoTrabalho): Promise<Roteiro> {
  const duracao = video.duracaoAlvo ?? PADRAO;
  const palavras = palavrasPara(duracao);
  const nomes = new Map(video.personagens.map((p) => [p.id, p.nome]));
  const pedido = {
    tema: video.tema || video.titulo,
    // O título provisório é o próprio tema; mandá-lo faria o escritor só repetir.
    titulo: video.titulo === tituloProvisorio(video.tema) ? null : video.titulo,
    tipo: video.tipo,
    formato: video.formato,
    duracao,
    palavras,
    personagens: video.personagens.map(({ nome, papel, aparencia, roupa, jeito }) => ({ nome, papel, aparencia, roupa, jeito })),
    anterior: falas(video).map(({ cena, fala }) => `[${cena.id}] ${nomes.get(fala.personagem) ?? ''}: ${fala.texto}`).join('\n') || null,
    mudar,
  };
  const primeiro = await ctx.encaixes.escritor.escrever(pedido, trabalho);
  const tem = contarPalavras(primeiro);
  if (!foraDoTamanho(tem, palavras)) return primeiro;
  trabalho.sinal.throwIfAborted();
  trabalho.progresso(0.5, 'Acertando o tamanho do roteiro');
  const acerto = `${mudar ?? ''} O roteiro anterior ficou com ${tem} palavras faladas; precisa ter cerca de ${palavras}.`.trim();
  const segundo = await ctx.encaixes.escritor.escrever({ ...pedido, mudar: acerto }, trabalho);
  return Math.abs(contarPalavras(segundo) - palavras) < Math.abs(tem - palavras) ? segundo : primeiro;
}

/** `seguir`: continua sozinho até ficar pronto para assistir, sem parar no roteiro. */
function pedirRoteiro(ctx: Contexto, video: Video, mudar: string | null, seguir: boolean): Trabalho {
  if (ctx.fila.quemFaz(video.id, 'roteiro')) {
    throw new ErroDoPedido('invalido', 'O roteiro deste vídeo já está sendo escrito.', 'Espere terminar, ou cancele com cancelar_geracao.');
  }
  return ctx.fila.adicionar({ video: video.id, tipo: 'roteiro', faixa: 'leve' }, async (trabalho) => {
    const roteiro = await escrever(ctx, video, mudar, trabalho);
    trabalho.sinal.throwIfAborted();
    const vozes = (await ctx.encaixes.voz.vozes()).map((v) => v.id);
    const depois = await ctx.guarda.alterarAgora(video.id, { autor: 'ia', descricao: mudar ? `Reescreveu o roteiro: ${mudar.slice(0, 200)}` : 'Escreveu o roteiro' }, (v) => {
      // Alguém editou as cenas enquanto o roteiro era escrito: o trabalho dessa pessoa vale mais.
      // Voz e desenho que ficaram prontos no meio não contam: ninguém editou.
      if (!mesmoConteudo(v.cenas, video.cenas)) {
        throw new ErroDoPedido('conflito', 'As cenas foram mudadas enquanto o roteiro era escrito, e nada foi trocado.', 'Peça de novo com reescrever_roteiro, se ainda quiser.');
      }
      aplicarRoteiro(v, roteiro, vozes);
      if (v.titulo === tituloProvisorio(v.tema)) v.titulo = roteiro.titulo;
    });
    const seguinte = seguir ? produzirTudo(ctx, depois) : null;
    return { versao: depois.versao, cenas: depois.cenas.length, duracao: linhaDoTempo(depois).duracao, ...(seguinte ? { trabalhoSeguinte: seguinte.id } : {}) };
  });
}

async function exigirEscritor({ ajustes }: Contexto): Promise<void> {
  if (await ajustes.ligada('claude')) return;
  throw new ErroDoPedido('invalido', 'A IA que escreve está desligada nas Configurações.', 'Ligue o Claude Code nas Configurações (ligar_conexao), ou escreva as falas com salvar_roteiro.');
}
const ACOMPANHE = 'O roteiro está sendo escrito; leva cerca de um minuto. Use acompanhar_geracao com este trabalho.';

export const operacoesDeCriar = [
  operacao({
    ...mudanca,
    nome: 'criar_do_tema',
    titulo: 'Criar um vídeo a partir de um tema',
    descricao:
      'Um pedido só: cria o vídeo e escreve o roteiro com cenas, falas, buscas de fotos ou ações. Depois espera a pessoa aprovar o roteiro na tela e segue sozinho com vozes, fotos e desenhos. Com conferirRoteiro=false, segue sem parar até ficar pronto para assistir. O MP4 sempre espera a aprovação da pessoa.',
    entrada: z.strictObject({
      tema: z.string().trim().min(3).max(2000),
      tipo: TipoDeVideo.optional().describe('se faltar, como nas Configurações; vale também para os campos abaixo'),
      duracao: Duracao.optional(),
      formato: Formato.optional(),
      visual: Visual.optional(),
      titulo: z.string().trim().min(1).max(200).optional().describe('se faltar, sai do roteiro'),
      narrador: z.string().max(80).optional().describe('id de uma voz de opcoes'),
      personagens: z.array(Personagem).max(6).default([]).describe('se faltar, o roteiro cria os dele'),
      conferirRoteiro: z.boolean().optional(),
    }),
    async fazer(ctx, { tema, titulo, narrador, personagens, visual, ...pedidos }) {
      const { padroes, preferencias } = await ctx.ajustes.ler();
      const { tipo, duracao, formato, conferirRoteiro } = { ...padroes, ...pedidos };
      await exigirEscritor(ctx);
      const vozes = await ctx.encaixes.voz.vozes();
      if (narrador !== undefined && !vozes.some((v) => v.id === narrador)) {
        throw new ErroDoPedido('nao_encontrado', `Não existe a voz "${narrador}".`, 'Use opcoes para ver as vozes.');
      }
      const quemNarra = Personagem.parse({ id: 'narrador', nome: 'Narrador', papel: 'narrador', voz: { id: narrador ?? vozDeInicio(vozes, preferencias.vozPadrao) } });
      const elenco = personagens.some((p) => p.papel === 'narrador') ? personagens : [quemNarra, ...personagens];
      const video = await ctx.guarda.criar({ titulo: titulo ?? tituloProvisorio(tema), tema, tipo, formato, visual: visual ?? { estilo: padroes.estilo }, duracaoAlvo: duracao, personagens: elenco }, ctx.autor);
      const trabalho = pedirRoteiro(ctx, video, null, !conferirRoteiro);
      return { dados: { video: video.id, versao: video.versao, trabalho }, proximo: ACOMPANHE };
    },
  }),
  operacao({
    ...mudanca,
    nome: 'reescrever_roteiro',
    titulo: 'Escrever o roteiro de novo',
    descricao: 'Troca todas as cenas por um roteiro novo sobre o mesmo tema. Em "pedido", diga o que mudar ("mais engraçado", "final mais forte"). Dá para voltar com desfazer.',
    entrada: z.strictObject({ ...ParaMudar, pedido: z.string().trim().max(1000).default(''), duracao: Duracao.optional() }),
    async fazer(ctx, { video: id, versaoLida, pedido, duracao }) {
      await exigirEscritor(ctx);
      const video = await ctx.guarda.alterar(id, { versaoLida, autor: ctx.autor, descricao: 'Mudou a duração pedida' }, (v) => {
        if (duracao !== undefined) v.duracaoAlvo = duracao;
      });
      return { dados: { video: id, versao: video.versao, trabalho: pedirRoteiro(ctx, video, pedido || null, false) }, proximo: ACOMPANHE };
    },
  }),
  operacao({
    ...mudanca,
    nome: 'produzir',
    titulo: 'Fazer tudo que falta',
    descricao: 'Grava as vozes que faltam, põe uma foto em cada cena que pediu uma e faz os desenhos que faltam, nesta ordem. O que já está pronto não é refeito. Não gera o MP4.',
    entrada: z.strictObject(DoVideo),
    async fazer(ctx, { video: id }) {
      const video = await ctx.guarda.ler(id);
      if (!video.cenas.length) throw new ErroDoPedido('invalido', 'O vídeo ainda não tem roteiro.', 'Use reescrever_roteiro ou salvar_roteiro.');
      return { dados: { trabalho: produzirTudo(ctx, video) }, proximo: 'Use acompanhar_geracao com este trabalho; ele espera um pouco antes de responder.' };
    },
  }),
];
