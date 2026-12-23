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

export type Aprovavel = 'roteiro' | 'voz' | 'video';
interface Aprovacao {
  oQue: Aprovavel;
  versao: number;
  impressao: string;
  quando: string;
}

const conteudo = (video: Video, oQue: Aprovavel): string => {
  if (oQue === 'roteiro') return impressao(falas(video).map(({ cena, fala }) => [cena.id, fala.id, fala.personagem, fala.texto]));
  if (oQue === 'voz') return impressao(falas(video).map(({ fala }) => [fala.id, fala.texto, fala.pausaAntes, fala.gravacao?.sha256 ?? null]));
  // Aceitar um aviso não muda nada do que se vê ou ouve.
  return impressao({ ...video, versao: 0, avisosAceitos: [] });
};

const arquivo = (guarda: Guarda, video: Video) => join(guarda.pasta(video.id), 'aprovacoes.json');

/** Arquivo ilegível vale como "sem aprovação": trava o MP4, mas nunca impede de abrir ou listar os vídeos. */
async function lerTodas(guarda: Guarda, video: Video): Promise<Aprovacao[]> {
  const lido = await lerJson(arquivo(guarda, video)).catch((erro: unknown) => {
    if (erro instanceof SyntaxError) return null;
    throw erro;
  });
  return Array.isArray(lido) ? (lido as (Aprovacao | null)[]).filter((a) => a !== null) : [];
}

/** Uma de cada vez: duas aprovações no mesmo instante não podem apagar uma à outra. */
const trocar = (guarda: Guarda, video: Video, oQue: Aprovavel, novas: Aprovacao[]): Promise<void> =>
  guarda.naVez(video.id, async () => {
    const outras = (await lerTodas(guarda, video)).filter((a) => a.oQue !== oQue);
    await gravarInteiro(arquivo(guarda, video), `${JSON.stringify([...outras, ...novas], null, 2)}\n`);
  });

export async function aprovar(guarda: Guarda, video: Video, oQue: Aprovavel): Promise<void> {
  const nova = { oQue, versao: video.versao, impressao: conteudo(video, oQue), quando: new Date().toISOString() };
  await trocar(guarda, video, oQue, [nova]);
}

export async function retirarAprovacao(guarda: Guarda, video: Video, oQue: Aprovavel): Promise<void> {
  await trocar(guarda, video, oQue, []);
}

/** Quando foi aprovado, se a aprovação ainda vale para o vídeo de hoje. */
export async function aprovacoes(guarda: Guarda, video: Video): Promise<Record<Aprovavel, string | null>> {
  const todas = await lerTodas(guarda, video);
  const vale = (oQue: Aprovavel) =>
    todas.find((a) => a.oQue === oQue && a.impressao === conteudo(video, oQue))?.quando ?? null;
  return { roteiro: vale('roteiro'), voz: vale('voz'), video: vale('video') };
}
