/** Acha o Google Chrome deste computador. O programa nunca usa o Edge. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ErroDoPedido } from './erros.ts';

export function acharChrome(): string {
  const { PROGRAMFILES, LOCALAPPDATA, GERADOR_CHROME } = process.env;
  const noWindows = [PROGRAMFILES, process.env['PROGRAMFILES(X86)'], LOCALAPPDATA]
    .filter((p) => p !== undefined)
    .map((p) => join(p, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  const outros = ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  const achado = [...(GERADOR_CHROME ? [GERADOR_CHROME] : []), ...noWindows, ...outros].find((p) => existsSync(p));
  if (achado) return achado;
  throw new ErroDoPedido('falhou', 'O Google Chrome não foi encontrado neste computador.', 'Instale o Google Chrome e tente de novo.');
}
