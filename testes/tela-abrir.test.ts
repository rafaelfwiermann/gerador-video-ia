import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { OPERACOES } from '../programa/operacoes/index.ts';
import { abrirTela, ate, clicar } from './tela-apoio.ts';

const PREVIA = "document.querySelector('.caixa-palco hyperframes-player:not(.atras)')";
const TEMPO = "document.querySelector('.tempo b').textContent";
const SEGUNDO = "Number(document.querySelector('.corre').value)";

test('do zero: abre um exemplo, toca, pausa e volta para a lista', async (t) => {
  const { pagina, erros, gerar, guarda } = await abrirTela(t);
  await clicar(pagina, 'Meus vídeos');
  await ate(pagina, "document.querySelector('.vazio h2')?.textContent === 'Você ainda não tem vídeos'", 'lista vazia');
  await clicar(pagina, 'De onde vem a chuva', '.vazio');
  await ate(pagina, PREVIA, 'a prévia abrir');
  const video = (await guarda.listar())[0]?.id ?? assert.fail();
  await gerar(video, 'vozes');
  await ate(pagina, "document.querySelectorAll('.tc').length === 3", 'três cenas na tira');
  await ate(pagina, "document.querySelectorAll('.tc iframe').length >= 3", 'miniaturas');

  await pagina.keyboard.press('Home');
  await pagina.keyboard.press('Space');
  await ate(pagina, `${SEGUNDO} > 60`, 'o vídeo andar');
  assert.equal(await pagina.evaluate("document.querySelector('.bt-play').getAttribute('aria-label')"), 'Pausar');
  await clicar(pagina, 'Pausar');
  const parado = await pagina.evaluate(SEGUNDO);
  await new Promise((ok) => setTimeout(ok, 300));
  assert.equal(await pagina.evaluate(SEGUNDO), parado, 'pausado não anda');

  await clicar(pagina, 'Próxima cena');
  await ate(pagina, "document.querySelector('.tc.vista')?.dataset.id === 'caminho'", 'a tira acompanhar');
  await clicar(pagina, 'Meus vídeos');
  await ate(pagina, "document.querySelector('.fita h2')?.textContent === 'De onde vem a chuva'", 'voltar para a lista');
  assert.deepEqual(erros, []);
});

test('o que a IA muda aparece na hora, sem parar o vídeo nem perder o ponto', async (t) => {
  const { pagina, erros, ia, gerar, guarda } = await abrirTela(t);
  const { video } = (await ia('criar_exemplo', { qual: 'de_onde_vem_a_chuva' })).dados as { video: string };
  await gerar(video, 'vozes');
  await pagina.evaluate(`location.hash = '#/video/${video}'`);
  await ate(pagina, PREVIA, 'a prévia abrir');
  await clicar(pagina, 'Tocar');
  await ate(pagina, `${TEMPO} === '0:04'`, 'chegar nos 4 segundos');
  await pagina.evaluate(`window.velha = ${PREVIA}`);
  const { versao } = await guarda.ler(video);
  await ia('alterar_cena', { video, versaoLida: versao, cena: 'janela', ajustes: [{ id: 'fecho', texto: 'Texto da IA' }] });
  await ate(pagina, `${PREVIA} && ${PREVIA} !== window.velha`, 'a prévia nova entrar');
  await ate(pagina, "document.querySelector('.m-mud')?.textContent.includes('Texto da IA')", 'contar o que mudou');
  const depois = (await pagina.evaluate(SEGUNDO)) as number;
  assert.ok(depois > 200, `voltou para o começo: ${depois}`);
  await ate(pagina, `${SEGUNDO} > ${depois + 20}`, 'continuar tocando');
  await clicar(pagina, 'Fechar aviso de mudança');
  assert.equal(await pagina.evaluate("document.querySelectorAll('hyperframes-player').length"), 1, 'a prévia velha precisa sair');
  assert.deepEqual(erros, []);
});

test('se o motor se perde logo depois de uma troca, a imagem volta para o ponto da agulha', async (t) => {
  const { pagina, erros, ia, gerar, guarda } = await abrirTela(t);
  const { video } = (await ia('criar_exemplo', { qual: 'de_onde_vem_a_chuva' })).dados as { video: string };
  await gerar(video, 'vozes');
  await pagina.evaluate(`location.hash = '#/video/${video}'`);
  await ate(pagina, `${PREVIA} && ${SEGUNDO} > 50`, 'a prévia abrir na primeira cena');
  // Assim que a versão nova entra, o motor dela é levado para o começo por fora da tela.
  await pagina.evaluate(`window.velha = ${PREVIA}; window.perdeu = false; (function olhar() {
    const nova = ${PREVIA};
    if (nova && nova !== window.velha) { nova.seek(0); window.perdeu = true; } else requestAnimationFrame(olhar);
  })()`);
  await ia('ajustar_video', { video, versaoLida: (await guarda.ler(video)).versao, tema: 'chuva' });
  await ate(pagina, `window.perdeu && ${PREVIA}.currentTime > 0.5`, 'voltar ao ponto');
  assert.deepEqual(erros, []);
});

test('sair de um vídeo que ainda está abrindo: a outra tela fica, e o outro vídeo abre', async (t) => {
  const { pagina, erros, ia } = await abrirTela(t);
  const { video: um } = (await ia('criar_exemplo', { qual: 'de_onde_vem_a_chuva' })).dados as { video: string };
  const { video: dois } = (await ia('criar_exemplo', { qual: 'sino_da_padaria' })).dados as { video: string };
  // Segura a leitura do primeiro vídeo até a pessoa já estar em outro lugar.
  let solta = Promise.withResolvers<void>();
  await pagina.setRequestInterception(true);
  pagina.on('request', (r) => {
    const segurar = r.url().endsWith('/api/ler_video') && r.postData()?.includes(um);
    void (segurar ? solta.promise.then(() => r.continue()) : r.continue());
  });
  await pagina.evaluate(`location.hash = '#/video/${um}'`);
  await ate(pagina, "document.querySelector('.vazio')?.textContent.includes('Abrindo')", 'começar a abrir');
  await pagina.evaluate("location.hash = '#/meus'");
  await ate(pagina, "document.querySelectorAll('.fita').length === 2", 'a lista');
  solta.resolve();
  await new Promise((ok) => setTimeout(ok, 1500));
  assert.deepEqual(await pagina.evaluate("[document.querySelector('.meus') !== null, document.querySelector('.ed') !== null]"), [true, false]);

  solta = Promise.withResolvers<void>();
  await pagina.evaluate(`location.hash = '#/video/${um}'`);
  await ate(pagina, "document.querySelector('.vazio')?.textContent.includes('Abrindo')", 'começar a abrir de novo');
  await pagina.evaluate(`location.hash = '#/video/${dois}'`);
  solta.resolve();
  await ate(pagina, "document.querySelector('.ed') && document.querySelector('.nome-video').value.includes('sino')", 'o segundo vídeo abrir');
  assert.deepEqual(erros, []);
});

test('lista: procura, muda o nome, manda para a lixeira e mostra o vídeo que não abriu', async (t) => {
  const { pagina, erros, ia, guarda } = await abrirTela(t);
  await clicar(pagina, 'Meus vídeos');
  await ia('criar_video', { titulo: 'Rios que voam', tipo: 'imagens_reais' });
  const { video } = (await ia('criar_video', { titulo: 'O café <b>não</b> dá energia', tipo: 'imagens_reais' })).dados as { video: string };
  const { video: ruim } = (await ia('criar_video', { titulo: 'Estragado', tipo: 'imagens_reais' })).dados as { video: string };
  await writeFile(join(guarda.pasta(ruim), 'video.json'), '{');
  await writeFile(join(guarda.pasta(ruim), 'video.copia.json'), '{');
  await pagina.reload();
  await ate(pagina, "document.querySelectorAll('.fita').length === 2 && document.querySelector('.com-problema')", 'dois vídeos e um aviso');
  const nomes = () => pagina.evaluate("[...document.querySelectorAll('.fita h2')].map((h) => h.textContent)");

  await pagina.type('#m-q', 'cafe');
  assert.deepEqual(await nomes(), ['O café <b>não</b> dá energia'], 'acha sem acento e mostra o texto como foi escrito');

  await clicar(pagina, 'Mais ações para O café <b>não</b> dá energia');
  await clicar(pagina, 'Mudar o nome');
  await pagina.keyboard.type('Café e sono');
  await pagina.keyboard.press('Enter');
  await ate(pagina, "document.querySelector('#recados').textContent.includes('Nome mudado')", 'salvar o nome');
  assert.equal((await guarda.ler(video)).titulo, 'Café e sono');

  await clicar(pagina, 'Mais ações para Café e sono');
  await clicar(pagina, 'Apagar');
  // Quando o programa sabe trazer de volta, a tela não pergunta: apaga e oferece "Desfazer".
  const daParaVoltar = OPERACOES.some((o) => o.nome === 'recuperar_video');
  if (!daParaVoltar) await clicar(pagina, 'Apagar', 'dialog');
  await ate(pagina, "document.querySelectorAll('.fita').length === 0", 'sair da lista');
  assert.deepEqual((await guarda.listar()).map((v) => v.titulo), ['Rios que voam']);
  if (daParaVoltar) {
    await clicar(pagina, 'Desfazer', '#recados');
    await ate(pagina, "document.querySelector('.fita h2')?.textContent === 'Café e sono'", 'voltar da lixeira');
    assert.equal((await guarda.listar()).length, 2);
  }
  assert.deepEqual(erros, []);
});

test('lista: um aviso que chega com o menu aberto não joga fora o nome que a pessoa digita', async (t) => {
  const { pagina, ia, guarda } = await abrirTela(t);
  await clicar(pagina, 'Meus vídeos');
  const { video } = (await ia('criar_video', { titulo: 'Um', tipo: 'imagens_reais' })).dados as { video: string };
  await ate(pagina, "document.querySelector('.fita h2')?.textContent === 'Um'", 'o vídeo aparecer');
  await clicar(pagina, 'Mais ações para Um');
  await ia('ajustar_video', { video, versaoLida: 1, tema: 'rios' });
  // Mais do que a tela espera para ler a lista de novo.
  await new Promise((ok) => setTimeout(ok, 900));
  await clicar(pagina, 'Mudar o nome');
  await ia('ajustar_video', { video, versaoLida: 2, tema: 'mares' });
  await pagina.keyboard.type('Nome novo', { delay: 100 });
  await pagina.keyboard.press('Enter');
  await ate(pagina, "document.querySelector('#recados').textContent.includes('Nome mudado')", 'salvar o nome');
  assert.equal((await guarda.ler(video)).titulo, 'Nome novo');
  // O que chegou no meio aparece depois.
  await ia('criar_video', { titulo: 'Dois', tipo: 'imagens_reais' });
  await ate(pagina, "document.querySelectorAll('.fita').length === 2", 'a lista voltar a acompanhar');
});

test('60 cenas: abre rápido, a tira responde e a prévia toca', async (t) => {
  const { pagina, erros, ia, guarda } = await abrirTela(t);
  const { video } = (await ia('criar_exemplo', { qual: 'de_onde_vem_a_chuva' })).dados as { video: string };
  for (let i = 0; i < 57; i++) {
    const v = await guarda.ler(video);
    await ia('duplicar_cena', { video, versaoLida: v.versao, cena: v.cenas[i % 3]?.id });
  }
  const inicio = Date.now();
  await pagina.evaluate(`location.hash = '#/video/${video}'`);
  await ate(pagina, `${PREVIA} && document.querySelectorAll('.tc').length === 60`, 'abrir com 60 cenas');
  t.diagnostic(`abriu em ${Date.now() - inicio} ms`);
  const desenhadas = (await pagina.evaluate("document.querySelectorAll('.tc iframe').length")) as number;
  assert.ok(desenhadas < 30, `só as cenas perto da vista são desenhadas; foram ${desenhadas}`);
  await pagina.evaluate("document.querySelector('.bt-play').click()");
  const medir = () => pagina.evaluate(`(async () => {
    let n = 0; const fim = performance.now() + 3000;
    await new Promise((ok) => { const f = () => { n++; performance.now() < fim ? requestAnimationFrame(f) : ok(); }; f(); });
    return n / 3;
  })()`) as Promise<number>;
  // Outro programa pode ocupar o computador por uns segundos; uma tela lenta de verdade falha nas três medidas.
  let quadros = await medir();
  for (let vez = 0; vez < 2 && quadros <= 5; vez++) quadros = await medir();
  t.diagnostic(`${quadros.toFixed(1)} quadros por segundo na tela inteira, sem placa de vídeo`);
  assert.ok(quadros > 5, String(quadros));
  assert.deepEqual(erros, []);
});
