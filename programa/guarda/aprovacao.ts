/**
 * Aprovação da pessoa. Vale para um conteúdo exato: qualquer mudança no vídeo a derruba sozinha.
 * Fica fora do video.json para nenhum desfazer trazer uma aprovação de volta.
 */
import { join } from 'node:path';
import type { Video } from '../modelo/esquema.ts';
import { impressao } from '../modelo/impressao.ts';
import { falas } from '../modelo/percorrer.ts';
import { gravarInteiro, lerJson } from './arquivos.ts';
import type { Guarda } from './guarda.ts';

export type Aprovavel = 'voz' | 'video';
interface Aprovacao {
  oQue: Aprovavel;
  versao: number;
  impressao: string;
  quando: string;
}

const conteudo = (video: Video, oQue: Aprovavel): string =>
  oQue === 'voz'
    ? impressao(falas(video).map(({ fala }) => [fala.id, fala.texto, fala.pausaAntes, fala.gravacao?.sha256 ?? null]))
    : impressao({ ...video, versao: 0 });

const arquivo = (guarda: Guarda, video: Video) => join(guarda.pasta(video.id), 'aprovacoes.json');

const lerTodas = async (guarda: Guarda, video: Video): Promise<Aprovacao[]> =>
  ((await lerJson(arquivo(guarda, video))) as Aprovacao[] | null) ?? [];

export async function aprovar(guarda: Guarda, video: Video, oQue: Aprovavel): Promise<void> {
  const nova = { oQue, versao: video.versao, impressao: conteudo(video, oQue), quando: new Date().toISOString() };
  const outras = (await lerTodas(guarda, video)).filter((a) => a.oQue !== oQue);
  await gravarInteiro(arquivo(guarda, video), `${JSON.stringify([...outras, nova], null, 2)}\n`);
}

export async function retirarAprovacao(guarda: Guarda, video: Video, oQue: Aprovavel): Promise<void> {
  const outras = (await lerTodas(guarda, video)).filter((a) => a.oQue !== oQue);
  await gravarInteiro(arquivo(guarda, video), `${JSON.stringify(outras, null, 2)}\n`);
}

/** Quando foi aprovado, se a aprovação ainda vale para o vídeo de hoje. */
export async function aprovacoes(guarda: Guarda, video: Video): Promise<Record<Aprovavel, string | null>> {
  const todas = await lerTodas(guarda, video);
  const vale = (oQue: Aprovavel) =>
    todas.find((a) => a.oQue === oQue && a.impressao === conteudo(video, oQue))?.quando ?? null;
  return { voz: vale('voz'), video: vale('video') };
}
