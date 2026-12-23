/** O que falta, o que está sendo feito, o que falhou e quanto demora. E voltar no tempo, regravar e ouvir uma voz. */
import { readFile } from 'node:fs/promises';
import * as z from 'zod';
import { ErroDoPedido } from '../erros.ts';
import type { Video } from '../modelo/esquema.ts';
import { impressao, pedidoDeVoz } from '../modelo/impressao.ts';
import { semFoto } from '../modelo/percorrer.ts';
import { pedidoDeAnimacao } from '../modelo/producao.ts';
import { linhaDoTempo } from '../modelo/tempo.ts';
import { duracaoDoWav } from '../som.ts';
import { DoVideo, ParaMudar, proximoPasso, respostaDoVideo } from './comum.ts';
import { operacao, type Contexto } from './tipos.ts';
import { cenasQueFaltam, regravarFala, vozesQueFaltam } from './trabalhos.ts';

type Estado = 'falta' | 'na_fila' | 'fazendo' | 'falhou';
interface Peca {
  tipo: 'voz' | 'foto' | 'desenho';
  cena: string;
  fala: string | null;
  estado: Estado;
  /** A versão anterior continua tocando enquanto esta não fica pronta. */
  temAntiga: boolean;
  erro: string | null;
  faltaSegundos: number | null;
}

const FAZ: Record<Peca['tipo'], string[]> = { voz: ['vozes', 'produzir'], foto: ['produzir'], desenho: ['animacoes', 'produzir'] };

function pecas(ctx: Contexto, video: Video): Peca[] {
  const { fila } = ctx;
  const trabalhos = fila.listar(video.id);
  const linha = linhaDoTempo(video);
  const agora = Date.now();
  const montar = (tipo: Peca['tipo'], cena: string, fala: string | null, pedido: string, duracao: number, temAntiga: boolean): Peca => {
    const obra = fila.pecas.get(pedido);
    const tem = (estado: string) => trabalhos.some((t) => t.estado === estado && FAZ[tipo].includes(t.tipo));
    // Quem falhou e foi pedido de novo está na fila, não falhado.
    const falhou = obra?.estado === 'falhou' && !tem('esperando');
    const estado: Estado = obra?.estado === 'fazendo' ? 'fazendo' : falhou ? 'falhou' : tem('esperando') || tem('fazendo') ? 'na_fila' : 'falta';
    const total = tipo === 'foto' ? null : duracao * fila.ritmo[tipo];
    const passou = obra?.estado === 'fazendo' ? (agora - obra.comecou) / 1000 : 0;
    return { tipo, cena, fala, estado, temAntiga, erro: falhou ? obra.erro : null, faltaSegundos: total === null ? null : Math.max(1, Math.round(total - passou)) };
  };
  const tempoDaFala = new Map(linha.cenas.flatMap((c) => c.falas.map((f) => [f.id, f.fim - f.inicio])));
  const tempoDaCena = new Map(linha.cenas.map((c) => [c.id, c.duracao]));
  return [
    ...vozesQueFaltam(ctx, video).map(({ cena, fala }) => montar('voz', cena.id, fala.id, impressao(pedidoDeVoz(video, fala)), tempoDaFala.get(fala.id) ?? 0, fala.gravacao !== null)),
    ...semFoto(video).map((c) => montar('foto', c.id, null, '', 0, false)),
    ...cenasQueFaltam(ctx, video).map((c) => montar('desenho', c.id, null, impressao(pedidoDeAnimacao(video, c)), tempoDaCena.get(c.id) ?? 0, c.animacao.bloco !== null)),
  ];
}

export const operacoesDeAndamento = [
  operacao({
    quem: 'todos',
    so_leitura: true,
    nome: 'andamento',
    titulo: 'Ver o que falta e o que está sendo refeito',
    descricao: 'Lista cada voz, foto e desenho que falta ou ficou velho: se está na fila, sendo feito ou falhou (com o motivo), se a versão antiga continua tocando e quantos segundos faltam, aproximados.',
    entrada: z.strictObject(DoVideo),
    async fazer(ctx, { video: id }) {
      const video = await ctx.guarda.ler(id);
      const lista = pecas(ctx, video);
      const vivas = lista.filter((p) => p.estado === 'fazendo' || p.estado === 'na_fila');
      const falharam = lista.filter((p) => p.estado === 'falhou').length;
      const faltaSegundos = vivas.length ? vivas.reduce((s, p) => s + (p.faltaSegundos ?? 0), 0) : null;
      return {
        dados: { versao: video.versao, pecas: lista, faltaSegundos },
        proximo: vivas.length
          ? `Faltam ${vivas.length} peça(s). Enquanto isso, a versão antiga continua tocando e dá para editar.`
          : falharam ? `${falharam} peça(s) falharam. Leia o motivo em "erro" e use produzir: só o que falta é refeito.`
          : lista.length ? 'Nada está sendo feito agora. Use produzir para fazer o que falta.' : await proximoPasso(ctx, video),
      };
    },
  }),
  operacao({
    quem: 'todos',
    so_leitura: false,
    nome: 'voltar_para',
    titulo: 'Voltar a um ponto do histórico',
    descricao: 'Deixa o vídeo inteiro como estava logo depois da mudança escolhida em historico. Tudo que veio depois sai, de todos; para tirar só uma mudança, use desfazer. Dá para voltar atrás com desfazer.',
    entrada: z.strictObject({ ...ParaMudar, mudanca: z.number().int().min(1).describe('número mostrado em historico') }),
    async fazer(ctx, { video: id, versaoLida, mudanca }) {
      return respostaDoVideo(ctx, await ctx.guarda.voltarPara(id, mudanca, { versaoLida, autor: ctx.autor }));
    },
  }),
  operacao({
    quem: 'todos',
    so_leitura: false,
    nome: 'regravar_fala',
    titulo: 'Gravar uma fala de novo',
    descricao: 'Grava outra vez a mesma fala, com o mesmo texto e a mesma voz, quando a gravação não ficou boa. A antiga toca até a nova ficar pronta. Isto não se desfaz.',
    entrada: z.strictObject({ ...DoVideo, fala: z.string() }),
    async fazer(ctx, { video: id, fala }) {
      const trabalho = regravarFala(ctx, await ctx.guarda.ler(id), fala);
      return { dados: { trabalho }, proximo: 'Use acompanhar_geracao com este trabalho.' };
    },
  }),
  operacao({
    quem: 'pessoa',
    so_leitura: true,
    nome: 'ouvir_voz',
    titulo: 'Ouvir uma voz',
    descricao: 'Grava uma frase curta para a pessoa escolher a voz. Não muda nenhum vídeo. Só a tela pode pedir.',
    entrada: z.strictObject({
      voz: z.string().max(80),
      velocidade: z.number().min(0.5).max(2).default(1),
      texto: z.string().trim().min(1).max(200).default('Oi! É com esta voz que eu vou contar a sua história.'),
    }),
    async fazer(ctx, { voz, velocidade, texto }) {
      const { voz: motor } = ctx.encaixes;
      if (!(await motor.vozes()).some((v) => v.id === voz)) throw new ErroDoPedido('nao_encontrado', `Não existe a voz "${voz}".`, 'Use opcoes para ver as vozes.');
      let bytes: Buffer | null = null;
      const t = ctx.fila.adicionar({ video: '', tipo: 'amostra', faixa: 'leve' }, async (trabalho) => {
        bytes = await readFile((await motor.gravar({ texto, jeito: '', voz, velocidade }, trabalho)).arquivo);
        return {};
      });
      const fim = await ctx.fila.esperar(t.id, 60_000);
      const som = bytes as Buffer | null;
      if (fim.estado !== 'pronto' || !som) {
        ctx.fila.cancelar(t.id);
        throw new ErroDoPedido('falhou', `Não deu para gravar a amostra. ${fim.erro ?? 'Demorou demais.'}`, 'Tente de novo.');
      }
      return { dados: { som: som.toString('base64'), tipo: 'audio/wav', duracao: duracaoDoWav(som) }, proximo: 'Toque o som para a pessoa.' };
    },
  }),
];
