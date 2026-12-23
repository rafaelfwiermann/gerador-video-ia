import { randomBytes } from 'node:crypto';
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { ErroDoPedido } from '../erros.ts';

/** Grava em um arquivo provisório e troca de uma vez: uma queda de luz não deixa o arquivo pela metade. */
export async function gravarInteiro(caminho: string, conteudo: string | Uint8Array): Promise<void> {
  await mkdir(dirname(caminho), { recursive: true });
  const provisorio = `${caminho}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    const arquivo = await open(provisorio, 'w');
    try {
      await arquivo.writeFile(conteudo);
      await arquivo.sync();
    } finally {
      await arquivo.close();
    }
  } catch (erro) {
    // Sem isto, cada tentativa com o disco cheio deixaria mais uma sobra ocupando espaço.
    await rm(provisorio, { force: true }).catch(() => {});
    if ((erro as NodeJS.ErrnoException).code !== 'ENOSPC') throw erro;
    throw new ErroDoPedido('falhou', 'O disco está cheio. Nada foi salvo; a versão anterior continua inteira.', 'Libere espaço no disco e repita o pedido.');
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
