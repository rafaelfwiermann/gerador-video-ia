/** Liga o programa. Uso: node programa/servidor/ligar.ts [--sem-tela] */
import { spawn } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { acharChrome } from '../chrome.ts';
import { encaixesAtuais } from '../encaixes/index.ts';
import { Fila } from '../fila.ts';
import { Guarda } from '../guarda/guarda.ts';
import { acharLigado, anotarDesligado, anotarLigado, pastaDosVideos, pedirComoIa, RAIZ_DO_PROGRAMA } from './estado.ts';
import { ligarServidor } from './servidor.ts';

const PORTA = 4780;
const semTela = process.argv.includes('--sem-tela');
const pasta = pastaDosVideos();
await mkdir(pasta, { recursive: true });

const abrirTela = (link: string) => {
  try {
    spawn(acharChrome(), [link], { detached: true, stdio: 'ignore' }).on('error', (e) => console.error(e.message)).unref();
  } catch (erro) {
    console.error(erro instanceof Error ? erro.message : erro);
  }
};

const jaLigado = await acharLigado(pasta);
if (jaLigado) {
  console.log('O programa já estava ligado.');
  if (!semTela) await pedirComoIa(jaLigado, '/abrir-tela', {});
} else {
  // Sobras de um desligamento no meio de um trabalho.
  await rm(join(pasta, '_trabalho'), { recursive: true, force: true });
  const programa = {
    guarda: new Guarda(pasta),
    fila: new Fila(join(pasta, '_trabalho')),
    encaixes: encaixesAtuais(join(pasta, '_hyperframes')),
  };
  const servidor = await ligarServidor(programa, { porta: PORTA, tela: join(RAIZ_DO_PROGRAMA, 'tela'), abrirTela });
  await anotarLigado(pasta, { porta: servidor.porta, pid: process.pid, chaveDaIa: servidor.chaveDaIa });
  console.log(`Programa ligado em http://127.0.0.1:${servidor.porta}`);
  console.log('Deixe esta janela aberta. Para desligar, feche a janela.');
  if (!semTela) abrirTela(servidor.linkDaTela());

  let saindo = false;
  const sair = async () => {
    if (saindo) return;
    saindo = true;
    await anotarDesligado(pasta, process.pid);
    await servidor.fechar();
    process.exit(0);
  };
  for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(sinal, () => void sair());
}
