import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { abrirTela, ate, clicar, clicarEm } from './tela-apoio.ts';

/** Abre "O sino da padaria", com vozes gravadas, já na linha do tempo. */
async function abrirSino(t: TestContext, vezes = 0) {
  const x = await abrirTela(t);
  const { video } = (await x.ia('criar_exemplo', { qual: 'sino_da_padaria' })).dados as { video: string };
  for (let i = 0; i < vezes; i++) {
    const v = await x.guarda.ler(video);
    await x.ia('duplicar_cena', { video, versaoLida: v.versao, cena: v.cenas[i % 3]?.id });
  }
  await x.gerar(video, 'vozes');
  await x.pagina.evaluate(`location.hash = '#/video/${video}'`);
  await clicar(x.pagina, 'Linha do tempo');
  await ate(x.pagina, "document.querySelector('.l-cena') && document.querySelector('.caixa-palco hyperframes-player:not(.atras)')", 'abrir a linha do tempo');
  const ler = () => x.guarda.ler(video);
  const salvo = async (oQue: string, vale: () => Promise<boolean>) => {
    for (let i = 0; i < 200; i++) {
      if (await vale()) return;
      await new Promise((ok) => setTimeout(ok, 40));
    }
    assert.fail(`não salvou: ${oQue}`);
  };
  const meio = (seletor: string) =>
    x.pagina.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(seletor)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`) as Promise<[number, number]>;
  const arrastar = async (seletor: string, dx: number) => {
    const [a, b] = await meio(seletor);
    await x.pagina.mouse.move(a, b);
    await x.pagina.mouse.down();
    await x.pagina.mouse.move(a + dx, b, { steps: 8 });
    await x.pagina.mouse.up();
  };
  const pps = 90;
  return { ...x, video, ler, salvo, arrastar, pps };
}

test('mostra palavras e uma trilha por voz; arrastar o pino troca a palavra', async (t) => {
  const { pagina, erros, ler, salvo, arrastar, pps } = await abrirSino(t);
  const trilhas = await pagina.evaluate("[...document.querySelectorAll('.l-nomes b')].map((b) => b.textContent)");
  assert.deepEqual(trilhas, ['Cenas', 'Narração', 'João', 'Efeitos', 'Música', 'Legenda']);
  assert.ok(((await pagina.evaluate("document.querySelectorAll('.pals span').length")) as number) >= 20, 'as palavras aparecem');
  await ate(pagina, "document.querySelectorAll('canvas[data-pronta]').length >= 4", 'as ondas serem desenhadas');

  // "Padaria do João" entra em "padaria"; leva o pino até "acorda".
  const { dados } = await (async () => ({ dados: (await ler()).cenas[0]?.falas[0]?.gravacao?.palavras ?? [] }))();
  const [de, para] = ['padaria', 'acorda'].map((p) => dados.find((w) => w.texto.startsWith(p))?.inicio ?? assert.fail(p)) as [number, number];
  await arrastar('.pino[data-peca=lugar]', (para - de) * pps);
  await salvo('o pino', async () => {
    const entra = (await ler()).cenas[0]?.elementos[0]?.entra;
    return entra?.em === 'palavra' && entra.palavra === 'acorda';
  });
  assert.deepEqual(erros, []);
});

test('sons: mover gruda na palavra, aparar, dividir e apagar', async (t) => {
  const { pagina, erros, ler, salvo, arrastar } = await abrirSino(t);
  const sons = async () => (await ler()).cenas[1]?.sons ?? [];
  await clicarEm(pagina, '.l-cena[data-id=silencio]');
  await arrastar('.clipe[data-id=sopro]', 70);
  await salvo('mover', async () => (await sons())[0]?.entra.em === 'palavra');

  const inteiro = (await ler()).midias.find((m) => m.id === 'vento')?.duracao ?? assert.fail();
  await ate(pagina, "document.querySelector('.clipe[data-id=sopro]') && !document.querySelector('.na-mao')", 'terminar de mover');
  await arrastar('.clipe[data-id=sopro] .apara.d', -45);
  await salvo('aparar', async () => {
    const d = (await sons())[0]?.duracao;
    return d !== null && d !== undefined && Math.abs(d - (inteiro - 0.5)) < 0.06;
  });

  await pagina.evaluate("document.querySelector('.clipe[data-id=sopro]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))");
  await ate(pagina, "document.querySelector('#lado .pa-tit')?.textContent === 'Efeito sonoro'", 'o painel do som');
  // Agulha no meio do som, para dividir ali.
  await pagina.evaluate(`(() => {
    const c = document.querySelector('.clipe[data-id=sopro]').getBoundingClientRect();
    const r = document.querySelector('.l-regua').getBoundingClientRect();
    const e = (tipo) => new PointerEvent(tipo, { bubbles: true, pointerId: 1, clientX: c.x + 60, clientY: r.y + 8 });
    try { document.querySelector('.l-regua').dispatchEvent(e('pointerdown')); } catch {}
    document.querySelector('.l-rola').dispatchEvent(e('pointerup'));
  })()`);
  await pagina.keyboard.press('s');
  await salvo('dividir', async () => (await sons()).length === 2);
  await ate(pagina, "document.querySelectorAll('.c-efeito').length === 4", 'os dois pedaços aparecerem');
  await pagina.keyboard.press('Delete');
  await salvo('apagar', async () => (await sons()).length === 1);
  assert.deepEqual(erros, []);
});

test('com uma fala escolhida, apagar tira só a fala; com a agulha fora do som, dividir explica', async (t) => {
  const { pagina, erros, ler, salvo } = await abrirSino(t);
  const antes = await ler();
  const [cena] = antes.cenas;
  const fala = cena?.falas.at(-1) ?? assert.fail();
  const escolher = (seletor: string) => pagina.evaluate(`document.querySelector(${JSON.stringify(seletor)}).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
  await escolher(`.clipe[data-id="${fala.id}"]`);
  await ate(pagina, `document.querySelector('.clipe.sel')?.dataset.id === ${JSON.stringify(fala.id)}`, 'escolher a fala');
  await pagina.keyboard.press('Delete');
  // Se algo está preso às palavras dela, a tela pergunta antes.
  const pergunta = await pagina.waitForSelector('dialog[open]', { timeout: 2000 }).catch(() => null);
  if (pergunta) await clicar(pagina, 'Tirar a fala', 'dialog');
  await salvo('tirar a fala', async () => !(await ler()).cenas.some((c) => c.falas.some((f) => f.id === fala.id)));
  assert.deepEqual((await ler()).cenas.map((c) => c.id), antes.cenas.map((c) => c.id), 'a cena continua lá');

  await escolher('.clipe[data-id=sopro]');
  await ate(pagina, "document.querySelector('.clipe.sel')?.dataset.id === 'sopro'", 'escolher o som');
  await pagina.keyboard.press('Home');
  await escolher('.clipe[data-id=sopro]');
  await pagina.evaluate("[...document.querySelectorAll('#recados .recado')].forEach((r) => r.remove())");
  await pagina.keyboard.press('s');
  await ate(pagina, "document.querySelector('#recados').textContent.includes('Leve a agulha para dentro do som')", 'explicar em português');
  assert.equal((await ler()).cenas[1]?.sons.length, antes.cenas[1]?.sons.length);
  assert.deepEqual(erros, []);
});

test('colocar um efeito e ir logo para outra aba: a tela não puxa a pessoa de volta', async (t) => {
  const { pagina, erros, ler, salvo } = await abrirSino(t);
  await clicar(pagina, 'Sons');
  // Segura a resposta do programa até a pessoa já estar em outra aba.
  const solta = Promise.withResolvers<void>();
  await pagina.setRequestInterception(true);
  pagina.on('request', (r) => void (r.url().endsWith('/api/alterar_cena') ? solta.promise.then(() => r.continue()) : r.continue()));
  await clicar(pagina, 'Colocar efeito Sino');
  await clicar(pagina, 'Visual');
  await ate(pagina, "document.querySelector('[data-aba=visual]').getAttribute('aria-selected') === 'true'", 'abrir a aba Visual');
  solta.resolve();
  await salvo('efeito novo', async () => (await ler()).cenas.reduce((n, c) => n + c.sons.length, 0) === 4);
  await ate(pagina, "document.querySelector('#recados').textContent.includes('entrou em')", 'avisar que entrou');
  assert.equal(await pagina.evaluate("document.querySelector('[data-aba=visual]').getAttribute('aria-selected')"), 'true');
  assert.deepEqual(erros, []);
});

test('volume e mudo por personagem, música, legenda, estilo e formato', async (t) => {
  const { pagina, erros, ler, salvo } = await abrirSino(t);
  await clicar(pagina, 'Desligar som: João');
  await salvo('João mudo', async () => (await ler()).personagens.find((p) => p.id === 'joao')?.mudo === true);
  await clicar(pagina, 'Esconder legenda');
  await salvo('legenda', async () => !(await ler()).legenda.ligada);

  await clicar(pagina, 'Sons');
  await clicar(pagina, 'Sem música');
  await salvo('sem música', async () => (await ler()).musica.midia === null);
  await clicar(pagina, 'Colocar efeito Sino');
  await salvo('efeito novo', async () => (await ler()).cenas.reduce((n, c) => n + c.sons.length, 0) === 4);

  await clicar(pagina, 'Visual');
  await clicar(pagina, 'Em pé');
  await salvo('formato', async () => (await ler()).formato === 'em_pe');
  await ate(pagina, "(() => { const c = document.querySelector('.caixa-palco'); return c.clientHeight > c.clientWidth; })()", 'a prévia ficar em pé');
  await clicar(pagina, 'Só as cenas');
  await ate(pagina, "document.querySelectorAll('.tc').length === 3", 'voltar à tira');
  assert.deepEqual(erros, []);
});

test('ouvir só uma trilha toca com a imagem andando e devolve o volume no fim', async (t) => {
  const { pagina, erros } = await abrirSino(t);
  await clicar(pagina, 'Sons');
  await clicar(pagina, 'Ouvir só: Narração');
  await ate(pagina, "document.querySelector('.bt-play').getAttribute('aria-label') === 'Pausar'", 'a imagem andar junto');
  const volume = () => pagina.evaluate("document.querySelector('hyperframes-player:not(.atras)').volume");
  assert.equal(await volume(), 0, 'o resto fica calado');
  await clicar(pagina, 'Pausar');
  await ate(pagina, "!document.querySelector('.bt-ouvir.on')", 'o botão voltar');
  assert.equal(await volume(), 1);
  assert.deepEqual(erros, []);
});

test('60 cenas na linha do tempo: toca, muda o zoom e redesenha sem travar', async (t) => {
  const { pagina, erros } = await abrirSino(t, 57);
  await ate(pagina, "document.querySelectorAll('.l-cena').length === 60", 'as 60 cenas');
  const medir = (await pagina.evaluate(`(async () => {
    const t0 = performance.now();
    document.querySelector('[aria-label="Aumentar a linha do tempo"]').click();
    const zoom = performance.now() - t0;
    document.querySelector('.bt-play').click();
    let n = 0; const fim = performance.now() + 3000;
    await new Promise((ok) => { const f = () => { n++; performance.now() < fim ? requestAnimationFrame(f) : ok(); }; f(); });
    document.querySelector('.bt-play').click();
    return { zoom, quadros: n / 3 };
  })()`)) as { zoom: number; quadros: number };
  t.diagnostic(`zoom em ${Math.round(medir.zoom)} ms; ${medir.quadros.toFixed(1)} quadros por segundo tocando`);
  assert.ok(medir.zoom < 1000 && medir.quadros > 5, JSON.stringify(medir));
  assert.deepEqual(erros, []);
});

for (const [nome, depois] of [['direto', null], ['depois de mudar o som', 'som'], ['depois de trocar de cena', 'cena']] as const) {
  test(`com a música escolhida, apagar tira a música e nenhuma cena: ${nome}`, async (t) => {
    const { pagina, erros, ler, salvo } = await abrirSino(t);
    const antes = await ler();
    const cenas = antes.cenas.map((c) => c.id);
    const marcada = "Boolean(document.querySelector('.c-musica.sel'))";
    await pagina.evaluate("document.querySelector('.c-musica').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))");
    await ate(pagina, marcada, 'mostrar a música escolhida');
    if (depois === 'som') {
      await clicar(pagina, 'Desligar som: Música');
      await salvo('o mudo', async () => (await ler()).versao > antes.versao);
      await ate(pagina, "document.querySelector('.l-pista[data-k=musica].muda')", 'redesenhar a linha');
    }
    if (depois === 'cena') {
      const agulha = "document.querySelector('.agulha').getBoundingClientRect().x";
      const onde = (await pagina.evaluate(agulha)) as number;
      await pagina.keyboard.press('End');
      await ate(pagina, `${agulha} > ${onde + 100}`, 'a agulha passar para outra cena');
    }
    assert.equal(await pagina.evaluate(marcada), true, 'a música continua escolhida');

    await pagina.keyboard.press('s');
    await ate(pagina, "document.querySelector('#recados').textContent.includes('não se divide')", 'explicar em vez de dividir a cena');
    await pagina.evaluate("[...document.querySelectorAll('.l-barra button')].find((b) => b.textContent.trim() === 'Apagar').click()");
    await salvo('tirar a música', async () => (await ler()).musica.midia === null);
    assert.deepEqual((await ler()).cenas.map((c) => c.id), cenas);

    await clicar(pagina, 'Desfazer');
    await salvo('a música de volta', async () => (await ler()).musica.midia === antes.musica.midia);
    assert.deepEqual((await ler()).cenas.map((c) => c.id), cenas);
    assert.deepEqual(erros, []);
  });
}
