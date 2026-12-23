/** Instala o Python do motor 3D dentro do projeto, uma vez só. Uso: npm run motor3d */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { motorInstalado, PASTA_DO_PYTHON, pythonDoMotor } from './encaixes/motor3d.ts';

const PECAS = fileURLToPath(new URL('../motor3d/requirements.txt', import.meta.url));
const rodar = (programa: string, args: string[]) => spawnSync(programa, args, { stdio: 'inherit', windowsHide: true }).status === 0;

/** Pergunta a um programa onde está o Python 3.12. Quem não existe ou não acha fica calado. */
const perguntar = (programa: string, args: string[]) => spawnSync(programa, args, { encoding: 'utf8', windowsHide: true }).stdout?.trim() ?? '';

/** As versões das peças foram testadas no Python 3.12. Nada é instalado fora do projeto: só se usa o que já existe. */
function criar(): boolean {
  const mostrar = 'import sys; print(sys.executable if sys.version_info[:2] == (3, 12) else "")';
  const achado =
    perguntar('py', ['-3.12', '-c', mostrar]) ||
    perguntar('uv', ['python', 'find', '3.12', '--no-python-downloads', '--no-project', '--system']) ||
    perguntar('python3.12', ['-c', mostrar]) ||
    perguntar('python', ['-c', mostrar]);
  return achado !== '' && rodar(achado, ['-m', 'venv', PASTA_DO_PYTHON]);
}

if (!motorInstalado()) {
  console.log('Instalando o motor 3D dentro do projeto (cerca de 450 MB, uma vez só)...');
  if (!criar()) {
    console.error('Não deu para preparar o Python. Instale o Python 3.12 pelo site python.org e tente de novo.');
    process.exit(1);
  }
}
// Só pacotes prontos: nenhum roda comando próprio ao ser instalado.
const pronto = rodar(pythonDoMotor(), ['-m', 'pip', 'install', '--disable-pip-version-check', '--only-binary', ':all:', '-r', PECAS]);
console.log(pronto ? 'Motor 3D pronto. Feche e abra o programa.' : 'Não deu para baixar as peças. Confira a internet e tente de novo.');
process.exitCode = pronto ? 0 : 1;
