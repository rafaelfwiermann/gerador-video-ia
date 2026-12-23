/** Abre a tela de verdade, no servidor de verdade, com o navegador de desenho. */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { launch, type ElementHandle, type Page } from 'puppeteer-core';
import { navegadorDeDesenho } from '../programa/chrome.ts';
import { ligarServidor } from '../programa/servidor/servidor.ts';
import { encaixesDeTeste, programaDeTeste } from './apoio.ts';

const TELA = fileURLToPath(new URL('../tela/', import.meta.url));

export async function abrirTela(t: TestContext, { encaixes = encaixesDeTeste(), largura = 1366, altura = 768 } = {}) {
  const p = await programaDeTeste(t, encaixes);
  const s = await ligarServidor(p, { porta: 0, tela: TELA, abrirTela: () => {}, desligar: () => {} });
  t.after(() => s.fechar());
  const perfil = await mkdtemp(join(tmpdir(), 'gerador-perfil-'));
  const navegador = await launch({ executablePath: navegadorDeDesenho(), headless: 'shell', args: ['--no-sandbox', '--mute-audio'], userDataDir: perfil });
  t.after(async () => {
    await navegador.close();
    await rm(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  });
  const pagina = await navegador.newPage();
  await pagina.setViewport({ width: largura, height: altura });
  /** Tudo o que o console da tela reclamou. No fim precisa estar vazio. */
  const erros: string[] = [];
  pagina.on('pageerror', (e) => erros.push(String(e)));
  pagina.on('console', (m) => {
    // 409 é o programa dizendo "o vídeo mudou, leia de novo": a tela trata, mas o navegador sempre anota.
    if (m.type() === 'error' && !m.text().includes('status of 409')) erros.push(`${m.text()} ${m.location().url ?? ''}`);
  });
  const entrar = () => pagina.goto(s.linkDaTela());
  await entrar();
  return { ...p, s, pagina, erros, entrar };
}

/** Espera uma condição valer na página e explica o que faltou. */
export async function ate(pagina: Page, condicao: string, oQue: string, ms = 15_000): Promise<void> {
  await pagina.waitForFunction(condicao, { timeout: ms, polling: 50 }).catch(() => assert.fail(`não aconteceu: ${oQue}`));
}

/** Troca todo o texto de um campo, digitando. */
export async function digitar(pagina: Page, seletor: string, texto: string): Promise<void> {
  // Achar e focar de uma vez só: a página pode se redesenhar entre um e outro.
  const focar = `(() => { const c = document.querySelector(${JSON.stringify(seletor)}); c?.focus(); return c !== null && document.activeElement === c; })()`;
  await ate(pagina, focar, `focar ${seletor}`);
  await pagina.keyboard.down('Control');
  await pagina.keyboard.press('a');
  await pagina.keyboard.up('Control');
  await pagina.keyboard.type(texto);
}

/** Escolhe um arquivo do computador em um campo de arquivo. */
export async function enviarArquivo(pagina: Page, seletor: string, arquivo: string): Promise<void> {
  const campo = (await pagina.waitForSelector(seletor)) as ElementHandle<HTMLInputElement>;
  await campo.uploadFile(arquivo);
}

/** Clica com o mouse de verdade. Se a página se redesenhou entre achar e clicar, acha de novo, como uma pessoa. */
async function apertar(pagina: Page, achar: string, oQue: string): Promise<void> {
  for (let vez = 0; ; vez++) {
    const achado = await pagina.waitForFunction(achar, { timeout: 8000, polling: 50 }).catch(() => assert.fail(`não achei ${oQue}`));
    try {
      return await (achado as ElementHandle<HTMLElement>).click();
    } catch (erro) {
      if (vez === 5) throw erro;
    }
  }
}
export const clicarEm = (pagina: Page, seletor: string) => apertar(pagina, `document.querySelector(${JSON.stringify(seletor)})`, seletor);

/** Clica pelo nome que a pessoa lê no botão, esperando ele aparecer. */
export async function clicar(pagina: Page, nome: string, dentro = 'body'): Promise<void> {
  const onde = ['button', '[role=button]', '[role=tab]'].map((b) => `${dentro} ${b}`).join(', ');
  const achar = `[...document.querySelectorAll(${JSON.stringify(onde)})].find((b) =>
    b.checkVisibility() && !b.disabled && [b.getAttribute('aria-label'), b.textContent.trim()].includes(${JSON.stringify(nome)}))`;
  await apertar(pagina, achar, `o botão "${nome}"`);
}
