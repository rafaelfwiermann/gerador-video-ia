/// <reference lib="dom" />
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { launch, type Page } from 'puppeteer-core';
import { navegadorDeDesenho } from '../programa/chrome.ts';
import { ligarServidor } from '../programa/servidor/servidor.ts';
import { pastaTemporaria, programaDeTeste } from './apoio.ts';

interface Player extends HTMLElement {
  seek(t: number): void;
  play(): void;
  pause(): void;
  currentTime: number;
}
interface Peca {
  id: string;
  dentroDe: string | null;
  x: number;
  y: number;
  largura: number;
  altura: number;
  aparece: boolean;
  letra: { tamanho: number; cor: string } | null;
}
declare const player: Player;

const PAGINA = `<!doctype html><style>body{margin:0}</style><script src="/motor/player.js"></script><script>
window.abrir = async (video) => {
  const { previa } = await (await fetch('/api')).json();
  const p = document.createElement('hyperframes-player');
  p.style = 'width:640px;height:360px;display:block';
  p.setAttribute('src', previa + video + '/index.html');
  const pronto = new Promise((ok) => p.addEventListener('ready', ok, { once: true }));
  document.body.replaceChildren(p);
  await pronto;
  window.player = p;
};
window.falar = (m) => player.shadowRoot.querySelector('iframe').contentWindow.postMessage({ para: 'previa', ...m }, '*');
window.pecas = () => new Promise((ok) => {
  const numero = Math.random();
  addEventListener('message', function ouvir(e) { if (e.data?.numero === numero) { removeEventListener('message', ouvir); ok(e.data); } });
  falar({ pedido: 'pecas', numero });
});
</script><body></body>`;

async function abrir(t: TestContext, vezes = 0) {
  const p = await programaDeTeste(t);
  const { video } = (await p.ia('criar_exemplo', { qual: 'de_onde_vem_a_chuva' })).dados as { video: string };
  for (let i = 0; i < vezes; i++) {
    const v = await p.guarda.ler(video);
    await p.ia('duplicar_cena', { video, versaoLida: v.versao, cena: v.cenas[i % 3]?.id });
  }
  const tela = await pastaTemporaria(t);
  await writeFile(join(tela, 'index.html'), PAGINA);
  const s = await ligarServidor(p, { porta: 0, tela, abrirTela: () => {}, desligar: () => {} });
  t.after(() => s.fechar());
  const perfil = await mkdtemp(join(tmpdir(), 'gerador-perfil-'));
  const navegador = await launch({ executablePath: navegadorDeDesenho(), headless: 'shell', args: ['--no-sandbox', '--mute-audio'], userDataDir: perfil });
  t.after(async () => {
    await navegador.close();
    await rm(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  });
  const pagina = await navegador.newPage();
  await pagina.goto(s.linkDaTela());
  const mostrar = () => pagina.evaluate(`abrir(${JSON.stringify(video)})`);
  return { ...p, pagina, video, mostrar };
}
const dentro = (pagina: Page) => pagina.frames().find((f) => f.url().includes('/previa/')) ?? assert.fail('sem prévia');
const irPara = async (pagina: Page, t: number) => {
  await pagina.evaluate((x) => player.seek(x), t);
  // Os recados chegam em ordem: se a prévia respondeu a este, já recebeu o pulo. Tempo fixo falharia com o computador ocupado.
  await pagina.evaluate('pecas()');
  await dentro(pagina).evaluate(async () => {
    const doisQuadros = () => new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
    await doisQuadros();
    // A letra só é buscada quando o texto aparece; sem ela, as medidas são as de outra letra.
    await document.fonts.ready;
    await doisQuadros();
  });
};

test('a prévia diz onde está cada peça e deixa experimentar só a aparência', async (t) => {
  const { pagina, mostrar } = await abrir(t);
  await mostrar();
  await irPara(pagina, 3);
  const pedir = () => pagina.evaluate('pecas()') as Promise<{ cena: string; pecas: Peca[] }>;
  const { cena, pecas } = await pedir();
  assert.equal(cena, 'mar-aberto');
  const titulo = pecas.find((p) => p.id === 'titulo') ?? assert.fail(JSON.stringify(pecas));
  const foto = pecas.find((p) => p.id === 'foto-1') ?? assert.fail();
  assert.deepEqual([foto.x, foto.y, foto.largura, foto.altura], [0, 0, 100, 100]);
  assert.ok(titulo.aparece && Math.abs(titulo.x - 6) < 0.1 && titulo.letra && titulo.letra.tamanho > 3, JSON.stringify(titulo));

  // A mesma posição, medida por fora, dentro da própria prévia.
  const real = await dentro(pagina).evaluate(() => {
    const c = document.getElementById('x-titulo')?.getBoundingClientRect();
    return c ? [(c.left / 1920) * 100, (c.top / 1080) * 100, (c.width / 1920) * 100] : [];
  });
  [titulo.x, titulo.y, titulo.largura].forEach((n, i) => assert.ok(Math.abs(n - (real[i] ?? NaN)) < 0.1, `${n} ${real[i]}`));

  // Antes da palavra o título ainda não entrou: existe, mas não aparece.
  await irPara(pagina, 0.1);
  assert.equal((await pedir()).pecas.find((p) => p.id === 'titulo')?.aparece, false);

  await irPara(pagina, 3);
  await pagina.evaluate(`falar({ pedido: 'experimentar', peca: 'titulo', estilo: { left: '30%', '--tam': '0.5', background: 'red' } })`);
  const mexido = (await pedir()).pecas.find((p) => p.id === 'titulo') ?? assert.fail();
  assert.ok(Math.abs(mexido.x - 30) < 0.1 && (mexido.letra?.tamanho ?? 9) < titulo.letra.tamanho * 0.6, JSON.stringify(mexido));
  assert.equal(await dentro(pagina).evaluate(() => document.getElementById('x-titulo')?.style.background), '', 'só o que está na lista');
});

test('a prévia leve mostra exatamente o mesmo que a normal, indo e voltando no tempo', async (t) => {
  const { pagina, mostrar } = await abrir(t);
  const INSTANTES = [1, 6.2, 4, 10.5, 0.2, 8];
  const fotografar = async () => {
    await mostrar();
    const vistas: string[][] = [];
    for (const instante of INSTANTES) {
      await irPara(pagina, instante);
      vistas.push(
        await dentro(pagina).evaluate(() =>
          [...document.querySelectorAll('.clip:not([data-hf-clip-hidden]), .clip:not([data-hf-clip-hidden]) *')].map((no) => {
            const { opacity, transform, color, visibility } = getComputedStyle(no);
            const curto = transform.replace(/-?\d+\.?\d*(e-?\d+)?/g, (n) => Number(n).toFixed(2));
            return `${no.id || no.className} ${Number(opacity).toFixed(2)} ${curto} ${color} ${visibility}`;
          }),
        ),
      );
    }
    return vistas;
  };
  const leve = await fotografar();
  await pagina.setRequestInterception(true);
  let barrados = 0;
  pagina.on('request', (r) => {
    if (!r.url().endsWith('/leve.js')) return void r.continue();
    barrados++;
    return void r.respond({ status: 200, contentType: 'text/javascript', body: '' });
  });
  const normal = await fotografar();
  assert.equal(barrados, 1);
  assert.ok(leve.every((v) => v.length > 5));
  INSTANTES.forEach((instante, i) => {
    const [a, b] = [leve[i] ?? [], normal[i] ?? []];
    const difere = a.flatMap((linha, n) => (linha === b[n] ? [] : [`${linha}  ×  ${b[n]}`]));
    assert.ok(a.length === b.length && !difere.length, `em ${instante} s, leve × normal (${a.length} e ${b.length} peças): ${difere.slice(0, 4).join(' | ')}`);
  });
});

test('a prévia toca sem travar com 60 cenas', async (t) => {
  const { pagina, mostrar } = await abrir(t, 57);
  await mostrar();
  const medir = () => pagina.evaluate(async () => {
    player.play();
    const c0 = player.currentTime;
    const fim = performance.now() + 3000;
    let quadros = 0;
    await new Promise<void>((ok) => {
      const passo = () => {
        quadros++;
        if (performance.now() < fim) requestAnimationFrame(passo);
        else ok();
      };
      requestAnimationFrame(passo);
    });
    return { quadros, andou: player.currentTime - c0 };
  });
  // Outro programa pode ocupar o computador por uns segundos; uma prévia lenta de verdade falha nas três medidas.
  let { quadros, andou } = await medir();
  for (let vez = 0; vez < 2 && !(quadros / 3 > 6 && andou > 1); vez++) ({ quadros, andou } = await medir());
  t.diagnostic(`${(quadros / 3).toFixed(1)} quadros por segundo, sem placa de vídeo`);
  // Antes do ajuste dava 0,7. O limite é baixo porque a máquina do teste pode estar ocupada.
  assert.ok(quadros / 3 > 6, `só ${quadros} quadros em 3 s`);
  assert.ok(andou > 1, String(andou));
});
