import * as z from 'zod';
import { ErroDoPedido } from '../erros.ts';
import { aprovacoes } from '../guarda/aprovacao.ts';
import type { Cena, Video } from '../modelo/esquema.ts';
import { falas } from '../modelo/percorrer.ts';
import { gravacaoVale } from '../modelo/impressao.ts';
import { blocoVale } from '../modelo/producao.ts';
import { linhaDoTempo } from '../modelo/tempo.ts';
import { problemas } from '../verificacao.ts';
import type { Contexto, Resposta } from './tipos.ts';

export const DoVideo = { video: z.string().min(1).max(60).describe('id do vídeo') };
export const ParaMudar = {
  ...DoVideo,
  versaoLida: z.number().int().min(1).describe('versão que você leu por último. Se alguém mudou o vídeo depois dela, o pedido é recusado; voz ou desenho que ficou pronto não conta'),
};

/** A voz das Configurações, se ela ainda existe; senão, a primeira. */
export const vozDeInicio = (vozes: { id: string }[], padrao: string | null): string =>
  vozes.find((v) => v.id === padrao)?.id ?? vozes[0]?.id ?? 'padrao';

export function acharCena(video: Video, id: string): Cena {
  const cena = video.cenas.find((c) => c.id === id);
  if (cena) return cena;
  throw new ErroDoPedido('nao_encontrado', `Não existe a cena "${id}".`, `Cenas deste vídeo: ${video.cenas.map((c) => c.id).join(', ') || 'nenhuma'}.`);
}

/** Tira o que só o programa usa, para a leitura ficar curta. */
export function cenaParaLer(video: Video, cena: Cena): Record<string, unknown> {
  const estado = (existe: boolean, vale: boolean) => (vale ? 'pronta' : existe ? 'antiga' : 'falta');
  const falas = cena.falas.map((fala) => {
    const { gravacao, ...resto } = fala;
    return { ...resto, gravada: gravacao !== null, voz: estado(gravacao !== null, gravacaoVale(video, fala)) };
  });
  if (cena.tipo !== 'historia_animada') return { ...cena, falas };
  const { bloco, codigo: _, ...animacao } = cena.animacao;
  return { ...cena, falas, animacao: { ...animacao, animada: bloco !== null, desenho: estado(bloco !== null, blocoVale(video, cena)) } };
}

export function resumo(video: Video): Record<string, unknown> {
  const linha = linhaDoTempo(video);
  return {
    video: video.id,
    versao: video.versao,
    titulo: video.titulo,
    tipo: video.tipo,
    formato: video.formato,
    duracao: linha.duracao,
    duracaoMedida: linha.medida,
    cenas: linha.cenas.map(({ id, titulo, tipo, inicio, duracao }) => ({ id, titulo, tipo, inicio, duracao })),
  };
}

/** Sugere o próximo passo na ordem do Rafael: roteiro, voz, aprovação da voz, cenas, rascunho, aprovação, MP4. */
export async function proximoPasso(ctx: Contexto, video: Video): Promise<string> {
  const abertos = problemas(video).filter((p) => p.nivel === 'arrumar');
  const tem = (codigo: string) => abertos.some((p) => p.codigo === codigo);
  const aprovado = await aprovacoes(ctx.guarda, video);
  if (tem('sem_cenas')) return 'Escreva as falas com salvar_roteiro, ou peça o roteiro com reescrever_roteiro. A voz vem antes das cenas.';
  if (tem('sem_voz') && !aprovado.roteiro && !falas(video).some(({ fala }) => fala.gravacao)) {
    return 'Peça à pessoa para ler o roteiro e aprovar na tela; vozes, fotos e desenhos começam sozinhos. Para gravar já, use gerar (oQue "vozes") ou produzir.';
  }
  if (tem('sem_voz')) return 'Grave as vozes com gerar (oQue "vozes"). Os instantes só ficam exatos depois disso.';
  if (tem('palavra_sumiu')) return 'Há elemento preso a palavra que saiu da fala. Veja com verificar e corrija com prender.';
  if (!aprovado.voz) return 'Peça à pessoa para ouvir e aprovar a voz na tela. Enquanto isso, dá para montar as cenas com alterar_cena.';
  if (tem('cena_vazia')) return 'Há cena sem nada na tela. Coloque elementos com alterar_cena.';
  if (tem('sem_animacao')) return 'Faça as animações com gerar (oQue "animacoes").';
  if (abertos.length) return `Ainda há ${abertos.length} ponto(s) para arrumar. Veja com verificar.`;
  if (!aprovado.video) return 'Confira com folha_de_quadros e peça à pessoa para assistir e aprovar o vídeo na tela.';
  return 'A pessoa aprovou. Pode gerar o MP4 com gerar (oQue "mp4").';
}

export async function respostaDoVideo(ctx: Contexto, video: Video, mais: Record<string, unknown> = {}): Promise<Resposta> {
  return { dados: { ...resumo(video), ...mais }, proximo: await proximoPasso(ctx, video) };
}
