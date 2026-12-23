/**
 * Fecha e abre uma chave com a proteção de dados do Windows (DPAPI) para o usuário atual.
 * É só uma conta de cifra: não cria nem muda conta, senha ou credencial do Windows, e outro usuário não consegue abrir.
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rodar } from '../processo.ts';

export interface Cofre {
  /** Falso quando o computador não tem a proteção; aí nenhuma chave é guardada. */
  disponivel: boolean;
  fechar(texto: string): Promise<string>;
  abrir(fechado: string): Promise<string>;
}

const MARCA = Buffer.from('gerador-de-video').toString('base64');

/** O texto entra e sai pela entrada e saída do processo: na linha de comando, outros programas poderiam ler. */
async function dpapi(acao: 'Protect' | 'Unprotect', base64: string): Promise<string> {
  const comando = [
    "$ErrorActionPreference='Stop'",
    'Add-Type -AssemblyName System.Security',
    '$dados=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim())',
    `$marca=[Convert]::FromBase64String('${MARCA}')`,
    `[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${acao}($dados,$marca,'CurrentUser'))`,
  ].join(';');
  const powershell = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  try {
    const { saida } = await rodar(powershell, ['-NoProfile', '-NonInteractive', '-Command', comando], { pasta: tmpdir(), limiteMs: 30_000, entrada: base64 });
    return saida.trim();
  } catch {
    // O erro original não segue adiante: poderia carregar um pedaço do que entrou ou saiu.
    throw new Error('A proteção do Windows não respondeu.');
  }
}

export const cofreDoWindows: Cofre = {
  disponivel: process.platform === 'win32',
  fechar: (texto) => dpapi('Protect', Buffer.from(texto, 'utf8').toString('base64')),
  abrir: async (fechado) => Buffer.from(await dpapi('Unprotect', fechado), 'base64').toString('utf8'),
};
