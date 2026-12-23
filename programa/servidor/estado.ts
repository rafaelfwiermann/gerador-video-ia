/** Como os outros programas deste computador acham o servidor ligado. */
import { rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import * as z from 'zod';
import { gravarInteiro, lerJson } from '../guarda/arquivos.ts';
import { impressao } from '../modelo/impressao.ts';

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

/**
 * Garante um servidor só por pasta: dois ao mesmo tempo quebrariam a regra das versões.
 * A trava é do sistema (um canal com nome) e se solta sozinha se o programa cair. Devolve false se já há dono.
 */
export async function travarPasta(pasta: string): Promise<boolean> {
  const nome = `gerador-video-${impressao(resolve(pasta).toLowerCase()).slice(0, 24)}`;
  const canal = process.platform === 'win32' ? `\\\\.\\pipe\\${nome}` : `\0${nome}`;
  const trava = createServer((c) => c.destroy());
  return new Promise((pronto, falhou) => {
    trava.once('error', (erro: NodeJS.ErrnoException) => (erro.code === 'EADDRINUSE' ? pronto(false) : falhou(erro)));
    trava.listen(canal, () => {
      trava.unref();
      pronto(true);
    });
  });
}

/** Espera o servidor de quem tem a trava começar a responder. */
export async function esperarLigado(pasta: string, segundos = 15): Promise<Ligado | null> {
  for (const fim = Date.now() + segundos * 1000; Date.now() < fim; await esperar(150)) {
    const ligado = await acharLigado(pasta);
    if (ligado) return ligado;
  }
  return null;
}

/** O servidor ligado nesta pasta, se ele responder. */
export async function acharLigado(pasta: string): Promise<Ligado | null> {
  const ligado = await lerLigado(pasta);
  if (!ligado) return null;
  const r = await pedirComoIa(ligado, '/saude', {}, AbortSignal.timeout(3000)).catch(() => null);
  await r?.body?.cancel();
  return r?.ok ? ligado : null;
}
