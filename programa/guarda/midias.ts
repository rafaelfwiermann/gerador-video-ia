/** Entrada de arquivos no vídeo: confere o tipo pelo conteúdo, calcula a impressão e guarda com nome próprio. */
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, open, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { ErroDoPedido } from '../erros.ts';
import type { Midia } from '../modelo/esquema.ts';
import { novoId } from './guarda.ts';

const LIMITE = 2 * 1024 ** 3;

const texto = (b: Buffer, de: number, ate: number) => b.toString('latin1', de, ate);
const TIPOS: { extensao: string; tipo: Midia['tipo']; confere: (b: Buffer) => boolean }[] = [
  { extensao: 'jpg', tipo: 'imagem', confere: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { extensao: 'png', tipo: 'imagem', confere: (b) => texto(b, 1, 4) === 'PNG' },
  { extensao: 'webp', tipo: 'imagem', confere: (b) => texto(b, 0, 4) === 'RIFF' && texto(b, 8, 12) === 'WEBP' },
  { extensao: 'mp4', tipo: 'video', confere: (b) => texto(b, 4, 8) === 'ftyp' && !texto(b, 8, 12).startsWith('M4A') },
  { extensao: 'webm', tipo: 'video', confere: (b) => b.readUInt32BE(0) === 0x1a45dfa3 },
  { extensao: 'm4a', tipo: 'som', confere: (b) => texto(b, 4, 11) === 'ftypM4A' },
  { extensao: 'wav', tipo: 'som', confere: (b) => texto(b, 0, 4) === 'RIFF' && texto(b, 8, 12) === 'WAVE' },
  { extensao: 'ogg', tipo: 'som', confere: (b) => texto(b, 0, 4) === 'OggS' },
  { extensao: 'flac', tipo: 'som', confere: (b) => texto(b, 0, 4) === 'fLaC' },
  { extensao: 'mp3', tipo: 'som', confere: (b) => texto(b, 0, 3) === 'ID3' || (b[0] === 0xff && ((b[1] ?? 0) & 0xe6) === 0xe2) },
];

export async function impressaoDoArquivo(caminho: string): Promise<string> {
  const soma = createHash('sha256');
  for await (const pedaco of createReadStream(caminho)) soma.update(pedaco as Buffer);
  return soma.digest('hex');
}

export async function copiarParaMidia(
  pastaDoVideo: string,
  origem: string,
  grupo: 'arquivos' | 'vozes' | 'blocos' = 'arquivos',
): Promise<{ arquivo: string; sha256: string; tipo: Midia['tipo'] }> {
  const recusar = (motivo: string) =>
    new ErroDoPedido('invalido', motivo, 'Use imagem JPG, PNG ou WebP; vídeo MP4 ou WebM; som WAV, MP3, M4A, OGG ou FLAC.');
  const info = await stat(origem).catch(() => null);
  if (!info?.isFile()) {
    throw new ErroDoPedido('nao_encontrado', 'O arquivo não foi encontrado.', 'Confira o nome dentro da pasta entrada/ do vídeo.');
  }
  if (info.size > LIMITE) throw recusar('O arquivo passa de 2 GB.');
  const comeco = Buffer.alloc(16);
  const aberto = await open(origem, 'r');
  await aberto.read(comeco, 0, 16, 0).finally(() => aberto.close());
  const achado = TIPOS.find((t) => t.confere(comeco));
  if (!achado) throw recusar('Este tipo de arquivo não serve para o vídeo.');

  const pasta = join(pastaDoVideo, 'midia', grupo);
  await mkdir(pasta, { recursive: true });
  // A impressão é da cópia: o original pode mudar enquanto é lido.
  const provisorio = join(pasta, `${novoId('chegando')}.tmp`);
  await copyFile(origem, provisorio);
  const sha256 = await impressaoDoArquivo(provisorio);
  const nome = `${sha256.slice(0, 24)}.${achado.extensao}`;
  await rename(provisorio, join(pasta, nome));
  return { arquivo: `midia/${grupo}/${nome}`, sha256, tipo: achado.tipo };
}
