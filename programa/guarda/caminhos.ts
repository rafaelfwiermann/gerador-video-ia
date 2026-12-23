/** Nenhum pedido lê ou grava fora da pasta do vídeo, nem por atalho escondido. */
import { realpath } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { ErroDoPedido } from '../erros.ts';

const RESERVADOS = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

const recusar = (pedido: string): never => {
  throw new ErroDoPedido(
    'fora_da_pasta',
    `O caminho "${pedido.slice(0, 120)}" não é permitido: só vale arquivo dentro da pasta deste vídeo.`,
    'Coloque o arquivo na pasta entrada/ do vídeo e use, por exemplo, "entrada/foto.jpg".',
  );
};

const dentro = (pasta: string, alvo: string) => {
  const r = relative(pasta, alvo);
  return r !== '' && r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r);
};

const ruim = (p: string) => p === '' || p === '.' || p === '..' || RESERVADOS.test(p) || /[. ]$/.test(p);

export async function caminhoSeguro(pasta: string, pedido: string): Promise<string> {
  const partes = pedido.split('/');
  // oxlint-disable-next-line no-control-regex
  if (/[\\:\u0000-\u001f<>"|?*]/.test(pedido) || partes.some(ruim)) return recusar(pedido);

  const raiz = await realpath(pasta);
  const alvo = resolve(raiz, ...partes);
  if (!dentro(raiz, alvo)) return recusar(pedido);

  // Confere o destino verdadeiro do trecho que já existe: um atalho pode apontar para fora.
  for (let n = partes.length; n > 0; n--) {
    const real = await realpath(resolve(raiz, ...partes.slice(0, n))).catch(() => null);
    if (real === null) continue;
    return dentro(raiz, real) ? alvo : recusar(pedido);
  }
  return alvo;
}
