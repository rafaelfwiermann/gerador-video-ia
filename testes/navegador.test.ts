import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { mostrarParaPessoa, navegadorDeDesenho } from '../programa/chrome.ts';
import { pastaTemporaria, recusa } from './apoio.ts';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const LINK = 'http://127.0.0.1:4780/entrar?codigo=x';

test('desenho: sem o chrome-headless-shell, recusa; nunca cai no Chrome completo', async (t) => {
  const vazia = await pastaTemporaria(t);
  // Com os lugares do Chrome completo à vista, ele continua fora.
  assert.throws(() => navegadorDeDesenho({ ...process.env, GERADOR_CHROME: undefined }, vazia), recusa('falhou', /Falta o navegador/));

  const completo = join(vazia, 'google-chrome');
  await writeFile(completo, '');
  assert.throws(() => navegadorDeDesenho({ GERADOR_CHROME: completo }, vazia), recusa('falhou', /outro navegador/));
  assert.throws(() => navegadorDeDesenho({ GERADOR_CHROME: join(vazia, 'chrome-headless-shell') }, vazia), recusa('falhou', /não existe/));
});

test('desenho: usa o escolhido ou o mais novo instalado no projeto', async (t) => {
  const pasta = await pastaTemporaria(t);
  const instalar = async (versao: string) => {
    const arquivo = join(pasta, 'chrome', 'chrome-headless-shell', versao, 'chrome-headless-shell-x', 'chrome-headless-shell');
    await mkdir(dirname(arquivo), { recursive: true });
    await writeFile(arquivo, '');
    return arquivo;
  };
  const velho = await instalar('linux-99.0.1');
  const novo = await instalar('linux-140.0.2');
  assert.equal(navegadorDeDesenho({}, pasta), novo);
  assert.equal(navegadorDeDesenho({ GERADOR_CHROME: velho }, pasta), velho);
});

test('tela: abre o Chrome da pessoa só com o endereço, e GERADOR_CHROME não muda isso', () => {
  const pedidos: [string, string[]][] = [];
  const iniciar = (programa: string, argumentos: string[]) => void pedidos.push([programa, argumentos]);
  const ambiente = { PROGRAMFILES: 'P', GERADOR_CHROME: '/x/chrome-headless-shell' };
  mostrarParaPessoa(LINK, { ambiente, existe: () => true, iniciar });
  const [[programa, argumentos] = assert.fail()] = pedidos;
  assert.doesNotMatch(programa, /headless/);
  assert.match(programa, /Google/);
  assert.deepEqual(argumentos, [LINK], 'sem perfil novo, sem modo automático');

  assert.throws(() => mostrarParaPessoa(LINK, { ambiente, existe: () => false, iniciar }), recusa('falhou', /Google Chrome/));
  assert.throws(() => mostrarParaPessoa('--headless', { ambiente, existe: () => true, iniciar }), /Só a tela/);
  assert.equal(pedidos.length, 1);
});

test('os dois usos não se misturam no código', async () => {
  const arquivos = (await Promise.all(['programa', 'testes', 'scripts'].map(async (p) => (await readdir(join(RAIZ, p), { recursive: true })).map((a) => `${p}/${a.replaceAll('\\', '/')}`))))
    .flat()
    .filter((a) => /\.(ts|mjs)$/.test(a) && a !== 'testes/navegador.test.ts');
  assert.ok(arquivos.length > 40);
  const textos = await Promise.all(arquivos.map(async (a) => ({ a, texto: await readFile(join(RAIZ, a), 'utf8') })));
  const quem = (regra: RegExp) => textos.filter(({ texto }) => regra.test(texto)).map(({ a }) => a).toSorted();

  assert.deepEqual(quem(/mostrarParaPessoa/), ['programa/chrome.ts', 'programa/servidor/ligar.ts'], 'só quem liga o programa mostra a tela');
  assert.deepEqual(quem(/Google(', '|[\\/]+)Chrome|Google Chrome\.app|google-chrome|msedge|chromium/i), ['programa/chrome.ts'], 'o caminho do Chrome completo mora num lugar só');
  // Todo lugar que abre um navegador pega o de desenho.
  for (const { a, texto } of textos) {
    if (/puppeteer|HYPERFRAMES_BROWSER_PATH: \w+\(/.test(texto)) assert.match(texto, /navegadorDeDesenho\(\)/, a);
    assert.doesNotMatch(texto, /channel\s*:/, `${a}: "channel" abre o navegador completo`);
  }
});
