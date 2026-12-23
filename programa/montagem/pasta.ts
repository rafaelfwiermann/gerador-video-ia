/** Prepara uma pasta com a página e só os arquivos que ela usa. */
import { copyFile, link, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { caminhoSeguro } from '../guarda/caminhos.ts';
import type { Guarda } from '../guarda/guarda.ts';
import type { Video } from '../modelo/esquema.ts';
import { FONTES, montarHtml } from './html.ts';

export const PASTA_DAS_FONTES = fileURLToPath(new URL('./fontes/', import.meta.url));

export async function prepararMontagem(guarda: Guarda, video: Video, destino: string): Promise<void> {
  const { html, arquivos } = montarHtml(video);
  const origem = guarda.pasta(video.id);
  await mkdir(join(destino, 'fontes'), { recursive: true });
  await Promise.all(FONTES.map((f) => copyFile(join(PASTA_DAS_FONTES, f), join(destino, 'fontes', f))));
  for (const arquivo of arquivos) {
    const de = await caminhoSeguro(origem, arquivo);
    const para = join(destino, arquivo);
    await mkdir(dirname(para), { recursive: true });
    // Ligação direta não ocupa espaço nem tempo; em discos diferentes, copia.
    await link(de, para).catch(() => copyFile(de, para));
  }
  await writeFile(join(destino, 'index.html'), html);
}
