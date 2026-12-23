/** Instala o Python do motor 3D dentro do projeto, uma vez só. Uso: npm run motor3d */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { motorInstalado, PASTA_DO_PYTHON, pythonDoMotor } from './encaixes/motor3d.ts';

const PECAS = fileURLToPath(new URL('../motor3d/requirements.txt', import.meta.url));
const rodar = (programa: string, args: string[]) => spawnSync(programa, args, { stdio: 'inherit', windowsHide: true }).status === 0;

/** As versões das peças foram testadas no Python 3.12. */
const criar = () => (process.platform === 'win32' ? rodar('py', ['-3.12', '-m', 'venv', PASTA_DO_PYTHON]) : rodar('python3', ['-m', 'venv', PASTA_DO_PYTHON]));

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
