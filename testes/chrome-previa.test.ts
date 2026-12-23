/// <reference lib="dom" />
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { launch } from 'puppeteer-core';
import { navegadorDeDesenho } from '../programa/chrome.ts';
import { ligarServidor } from '../programa/servidor/servidor.ts';
import { comUmaCena, pastaTemporaria } from './apoio.ts';

test('prévia no navegador: toca e pula no tempo, presa e sem poder mandar no programa', async (t) => {
  const p = await comUmaCena(t);
  const tela = await pastaTemporaria(t);
  await writeFile(join(tela, 'index.html'), '<!doctype html><script src="/motor/player.js"></script><body></body>');
  const s = await ligarServidor(p, { porta: 0, tela, abrirTela: () => {}, desligar: () => {} });
  t.after(() => s.fechar());
  const perfil = await mkdtemp(join(tmpdir(), 'gerador-perfil-'));
  const navegador = await launch({ executablePath: navegadorDeDesenho(), headless: 'shell', args: ['--no-sandbox', '--mute-audio'], userDataDir: perfil });
  // Fechar antes de apagar o perfil: ao contrário, o navegador fica aberto e segura a pasta.
  t.after(async () => {
    await navegador.close();
    await rm(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  });
  const pagina = await navegador.newPage();
  await pagina.goto(s.linkDaTela());
  assert.equal(new URL(pagina.url()).pathname, '/');

  const lido = await pagina.evaluate(async (video) => {
    const { previa } = (await (await fetch('/api')).json()) as { previa: string };
    const player = Object.assign(document.createElement('hyperframes-player'), { style: 'width:640px;height:360px' }) as unknown as HTMLElement & {
      seek(t: number): void;
      play(): void;
      currentTime: number;
      duration: number;
    };
    player.setAttribute('src', `${previa}${video}/index.html`);
    const pronto = new Promise((ok) => player.addEventListener('ready', ok, { once: true }));
    document.body.append(player);
    await pronto;
    player.seek(1.5);
    const quadro = player.shadowRoot?.querySelector('iframe');
    let espiou = true;
    try {
      espiou = Boolean(quadro?.contentWindow?.document);
    } catch {
      espiou = false;
    }
    /** Espera até acontecer, por no máximo 10 s, e diz quanto demorou. */
    const ate = async (aconteceu: () => boolean) => {
      const inicio = performance.now();
      while (!aconteceu() && performance.now() - inicio < 10_000) await new Promise((ok) => setTimeout(ok, 20));
      return Math.round(performance.now() - inicio);
    };
    const pulo = await ate(() => Math.abs(player.currentTime - 1.5) < 0.05);
    const parado = player.currentTime;
    player.play();
    await ate(() => player.currentTime > parado + 0.5);
    return { duracao: player.duration, pulo, parado, tocando: player.currentTime, espiou };
  }, p.video);
  t.diagnostic(`o pulo levou ${lido.pulo} ms`);
  assert.ok(lido.duracao > 3, JSON.stringify(lido));
  assert.ok(Math.abs(lido.parado - 1.5) < 0.1, JSON.stringify(lido));
  assert.ok(lido.tocando > lido.parado + 0.3, JSON.stringify(lido));
  assert.equal(lido.espiou, false, 'a prévia fica em outra origem');

  // Mesmo com código rodando dentro da prévia, ele não alcança o programa.
  const dentro = pagina.frames().find((f) => f.url().includes('/previa/')) ?? assert.fail();
  const ataque = await dentro.evaluate(async (porta) => {
    const enviar = fetch(`http://127.0.0.1:${porta}/api/listar_videos`, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: '{}' });
    const cookies = (() => {
      try {
        return document.cookie;
      } catch {
        return 'bloqueado';
      }
    })();
    return { resposta: await enviar.then((r) => String(r.status), () => 'bloqueado'), cookies };
  }, s.porta);
  assert.deepEqual(ataque, { resposta: 'bloqueado', cookies: 'bloqueado' });
});
