/** Como os outros programas deste computador acham o servidor ligado. */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as z from 'zod';
import { gravarInteiro, lerJson } from '../guarda/arquivos.ts';

export const RAIZ_DO_PROGRAMA = fileURLToPath(new URL('../../', import.meta.url));

/** Onde ficam os vídeos. Trocar com a variável GERADOR_PASTA. */
export const pastaDosVideos = (): string => process.env['GERADOR_PASTA'] ?? join(RAIZ_DO_PROGRAMA, 'videos');

const Ligado = z.object({ porta: z.number(), pid: z.number(), chaveDaIa: z.string() });
export type Ligado = z.infer<typeof Ligado>;

const arquivo = (pasta: string) => join(pasta, '_servidor.json');

export const anotarLigado = (pasta: string, dados: Ligado): Promise<void> =>
  gravarInteiro(arquivo(pasta), `${JSON.stringify(dados)}\n`);

export async function anotarDesligado(pasta: string, pid: number): Promise<void> {
  if ((await lerLigado(pasta))?.pid === pid) await rm(arquivo(pasta), { force: true });
}

const lerLigado = async (pasta: string): Promise<Ligado | null> =>
  Ligado.safeParse(await lerJson(arquivo(pasta)).catch(() => null)).data ?? null;

export const pedirComoIa = (ligado: Ligado, caminho: string, corpo: unknown, sinal?: AbortSignal): Promise<Response> =>
  fetch(`http://127.0.0.1:${ligado.porta}${caminho}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${ligado.chaveDaIa}` },
    body: JSON.stringify(corpo ?? {}),
    signal: sinal ?? null,
  });

/** O servidor ligado nesta pasta, se ele responder. */
export async function acharLigado(pasta: string): Promise<Ligado | null> {
  const ligado = await lerLigado(pasta);
  if (!ligado) return null;
  const r = await pedirComoIa(ligado, '/saude', {}, AbortSignal.timeout(3000)).catch(() => null);
  await r?.body?.cancel();
  return r?.ok ? ligado : null;
}
