/** Liga ou desliga o programa. Uso: node programa/servidor/ligar.ts [--sem-tela | --desligar] */
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Ajustes, pastaDosAjustes } from '../ajustes/ajustes.ts';
import { cofreDoWindows } from '../ajustes/cofre.ts';
import { mostrarParaPessoa } from '../chrome.ts';
import { encaixesAtuais } from '../encaixes/index.ts';
import { Fila } from '../fila.ts';
import { Guarda } from '../guarda/guarda.ts';
import { acharLigado, anotarDesligado, anotarLigado, esperarLigado, pastaDosVideos, pedirComoIa, RAIZ_DO_PROGRAMA, travarPasta } from './estado.ts';
import { ligarServidor } from './servidor.ts';

const PORTA = 4780;
const semTela = process.argv.includes('--sem-tela');
const pasta = pastaDosVideos();

const abrirTela = (link: string) => {
  try {
    mostrarParaPessoa(link);
  } catch (erro) {
    console.error(erro instanceof Error ? erro.message : erro);
  }
};

const desligar = process.argv.includes('--desligar');
if (!desligar) await mkdir(pasta, { recursive: true });
let jaLigado = await acharLigado(pasta);
if (!jaLigado && !desligar && !(await travarPasta(pasta))) {
  // Outro acabou de começar a ligar: usa aquele.
  jaLigado = await esperarLigado(pasta);
  if (!jaLigado) throw new Error('Outro programa está segurando a pasta de vídeos e não responde. Reinicie o computador e tente de novo.');
}
if (desligar) {
  if (jaLigado) await pedirComoIa(jaLigado, '/desligar', {});
  console.log(jaLigado ? 'Programa desligado.' : 'O programa já estava desligado.');
} else if (jaLigado) {
  console.log('O programa já estava ligado.');
  if (!semTela) await pedirComoIa(jaLigado, '/abrir-tela', {});
} else {
  // Sobras de um desligamento no meio de um trabalho.
  await rm(join(pasta, '_trabalho'), { recursive: true, force: true });
  const ajustes = new Ajustes(pastaDosAjustes(), cofreDoWindows);
  await ajustes.trazerAntigas(join(pasta, '_imagens')).catch(() => console.error('Não deu para trazer a chave antiga das imagens. Cole de novo nas Configurações.'));
  const programa = {
    ajustes,
    guarda: new Guarda(pasta),
    fila: new Fila(join(pasta, '_trabalho')),
    encaixes: encaixesAtuais(join(pasta, '_hyperframes'), ajustes),
  };
  let saindo = false;
  const sair = async () => {
    if (saindo) return;
    saindo = true;
    await anotarDesligado(pasta, process.pid);
    await servidor.fechar();
    process.exit(0);
  };
  const servidor = await ligarServidor(programa, {
    porta: PORTA,
    tela: join(RAIZ_DO_PROGRAMA, 'tela'),
    abrirTela,
    desligar: () => setTimeout(() => void sair(), 100),
  });
  await anotarLigado(pasta, { porta: servidor.porta, pid: process.pid, chaveDaIa: servidor.chaveDaIa });
  console.log(`Programa ligado em http://127.0.0.1:${servidor.porta}`);
  console.log('Deixe esta janela aberta. Para desligar, feche a janela.');
  if (!semTela) abrirTela(servidor.linkDaTela());

  for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(sinal, () => void sair());
}
