/** Baixa o navegador de desenho para dentro do projeto, uma vez só. Uso: npm run navegador */
import { spawnSync } from 'node:child_process';
import { navegadorDeDesenho, PASTA_DO_NAVEGADOR } from './chrome.ts';
import { ambienteDoMotor, COMANDO_DO_MOTOR } from './encaixes/hyperframes.ts';

const falta = () => {
  try {
    navegadorDeDesenho();
    return null;
  } catch (erro) {
    return erro instanceof Error ? erro.message : String(erro);
  }
};

if (falta() && !process.env['GERADOR_CHROME']) {
  console.log('Baixando o navegador que desenha os quadros (uma vez só)...');
  // Sem caminho escolhido, "ensure" só aceita a versão própria do HyperFrames; não usa o Chrome da pessoa.
  spawnSync(process.execPath, [COMANDO_DO_MOTOR, 'browser', 'ensure'], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...ambienteDoMotor(PASTA_DO_NAVEGADOR), HYPERFRAMES_CACHE_DIR: PASTA_DO_NAVEGADOR },
  });
}
const problema = falta();
console.log(problema ?? 'Navegador de desenho pronto.');
process.exitCode = problema ? 1 : 0;
