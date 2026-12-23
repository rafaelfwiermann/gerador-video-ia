import { randomBytes } from 'node:crypto';
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';

/** Grava em um arquivo provisório e troca de uma vez: uma queda de luz não deixa o arquivo pela metade. */
export async function gravarInteiro(caminho: string, conteudo: string | Uint8Array): Promise<void> {
  await mkdir(dirname(caminho), { recursive: true });
  const provisorio = `${caminho}.${randomBytes(4).toString('hex')}.tmp`;
  const arquivo = await open(provisorio, 'w');
  try {
    await arquivo.writeFile(conteudo);
    await arquivo.sync();
  } finally {
    await arquivo.close();
  }
  for (let tentativa = 0; ; tentativa++) {
    try {
      await rename(provisorio, caminho);
      return;
    } catch (erro) {
      // No Windows, o antivírus pode segurar o arquivo por um instante.
      const codigo = (erro as NodeJS.ErrnoException).code ?? '';
      if (tentativa >= 8 || !['EPERM', 'EACCES', 'EBUSY'].includes(codigo)) {
        await rm(provisorio, { force: true });
        throw erro;
      }
      await esperar(20 * 2 ** tentativa);
    }
  }
}

export async function lerJson(caminho: string): Promise<unknown> {
  const texto = await readFile(caminho, 'utf8').catch((erro: NodeJS.ErrnoException) => {
    if (erro.code === 'ENOENT') return null;
    throw erro;
  });
  return texto === null ? null : (JSON.parse(texto) as unknown);
}
