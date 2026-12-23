/**
 * Dois usos de navegador que nunca se misturam:
 *  - desenhar e testar: só o chrome-headless-shell, um navegador sem janela feito para isso;
 *  - mostrar a tela: o Chrome da pessoa, do jeito que ela usa, só com o endereço.
 * O Chrome completo aberto por um programa, com perfil novo, faz o Windows contar uma senha errada, e com
 * algumas dessas a conta é bloqueada. Por isso o caminho dele não sai deste arquivo.
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ErroDoPedido } from './erros.ts';

/** Onde `npm run navegador` guarda o navegador de desenho. Fica dentro do projeto e fora do Git. */
export const PASTA_DO_NAVEGADOR = fileURLToPath(new URL('../.cache/navegador/', import.meta.url));

const EH_O_DE_DESENHO = /^chrome-headless-shell(\.exe)?$/i;
const COMO_INSTALAR = 'Feche o programa e abra de novo pelo LIGAR.bat, com internet, ou rode "npm run navegador".';

function instalado(pasta: string): string | undefined {
  const base = join(pasta, 'chrome', 'chrome-headless-shell');
  if (!existsSync(base)) return undefined;
  const emOrdem = readdirSync(base).toSorted((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  return emOrdem
    .flatMap((versao) => readdirSync(join(base, versao)).map((p) => join(base, versao, p)))
    .flatMap((p) => ['chrome-headless-shell.exe', 'chrome-headless-shell'].map((nome) => join(p, nome)))
    .find((p) => existsSync(p));
}

/** O navegador de quadros, folhas, medições e testes. Se ele faltar, recusa: nunca usa outro no lugar. */
export function navegadorDeDesenho(ambiente: NodeJS.ProcessEnv = process.env, pasta = PASTA_DO_NAVEGADOR): string {
  const escolhido = ambiente['GERADOR_CHROME'];
  if (!escolhido) {
    const achado = instalado(pasta);
    if (achado) return achado;
    throw new ErroDoPedido('falhou', 'Falta o navegador que desenha os quadros (chrome-headless-shell).', COMO_INSTALAR);
  }
  // win32.basename entende as duas barras, em qualquer sistema.
  if (!EH_O_DE_DESENHO.test(win32.basename(escolhido))) {
    throw new ErroDoPedido(
      'falhou',
      'A variável GERADOR_CHROME aponta para outro navegador. Só vale o chrome-headless-shell: o Chrome completo faz o Windows contar senha errada.',
      'Aponte GERADOR_CHROME para o chrome-headless-shell, ou apague a variável.',
    );
  }
  if (existsSync(escolhido)) return escolhido;
  throw new ErroDoPedido('falhou', 'A variável GERADOR_CHROME aponta para um arquivo que não existe.', 'Corrija o caminho, ou apague a variável.');
}

const abrir = (programa: string, argumentos: string[]): void => {
  spawn(programa, argumentos, { detached: true, stdio: 'ignore' })
    .on('error', (e) => console.error(e.message))
    .unref();
};

/** Mostra a tela no Chrome da pessoa. O único argumento é o endereço, e GERADOR_CHROME não tem efeito aqui. */
export function mostrarParaPessoa(link: string, { ambiente = process.env, existe = existsSync, iniciar = abrir } = {}): void {
  if (!/^http:\/\/127\.0\.0\.1:\d+\//.test(link)) throw new Error('Só a tela do próprio programa é aberta por aqui.');
  const doWindows = ['PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA']
    .flatMap((nome) => ambiente[nome] ?? [])
    .map((p) => join(p, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  const chrome = [...doWindows, '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => existe(p));
  if (!chrome) throw new ErroDoPedido('falhou', 'O Google Chrome não foi encontrado neste computador.', 'Instale o Google Chrome e tente de novo.');
  iniciar(chrome, [link]);
}
