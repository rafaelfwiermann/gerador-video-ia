import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import type { Encaixes } from '../programa/encaixes/tipos.ts';
import { ErroDoPedido } from '../programa/erros.ts';
import { encaixesDeTeste } from './apoio.ts';
import { abrirTela, ate, clicar, clicarEm, digitar } from './tela-apoio.ts';

async function abrir(t: TestContext, mudar: Partial<Encaixes> = {}) {
  const x = await abrirTela(t, { encaixes: encaixesDeTeste(mudar) });
  await ate(x.pagina, "document.querySelector('#criar') && document.querySelectorAll('.ideia').length === 6", 'a tela Criar');
  const unico = async () => {
    const lista = await x.guarda.listar();
    assert.equal(lista.length, 1);
    return lista[0] ?? assert.fail();
  };
  return { ...x, unico };
}
/** O escritor de teste, no tempo que o teste quiser, e podendo falhar. */
function escritor(estado: { demora: number; falha: string | null; pedidos: string[] }): Encaixes['escritor'] {
  const base = encaixesDeTeste().escritor;
  return {
    ...base,
    async escrever(pedido, ctx) {
      estado.pedidos.push(pedido.mudar ?? '');
      await new Promise((ok) => setTimeout(ok, estado.demora));
      if (estado.falha) throw new Error(estado.falha);
      return base.escrever(pedido, ctx);
    },
  };
}

test('de um tema ao vídeo pronto: lê, corrige e aprova o roteiro, e a tela leva ao editor', async (t) => {
  const estado = { demora: 400, falha: null, pedidos: [] as string[] };
  const { pagina, erros, unico, guarda } = await abrir(t, { escritor: escritor(estado) });
  assert.equal(await pagina.evaluate("document.querySelector('#criar').disabled"), true, 'sem tema não cria');
  await clicarEm(pagina, '.tipo-v:nth-child(2)');
  await clicar(pagina, '30 s');
  await digitar(pagina, '#tema', 'por que o céu é azul');
  await clicar(pagina, 'Criar vídeo');
  await ate(pagina, "document.querySelector('#and-faz')?.textContent.includes('escrevendo o roteiro')", 'ir para o andamento');
  await ate(pagina, "document.querySelectorAll('.q-fala textarea').length > 2", 'o roteiro para ler');
  let v = await unico();
  assert.deepEqual([v.tipo, v.tema, v.duracaoAlvo], ['imagens_reais', 'por que o céu é azul', 30]);
  assert.ok(v.cenas.every((c) => c.falas.every((f) => f.gravacao === null)), 'nada é gravado antes do OK');

  await digitar(pagina, '.q-fala textarea', 'O céu é azul por causa da luz.');
  await clicar(pagina, 'Aprovar e gravar a voz');
  await ate(pagina, `location.hash === '#/video/${v.id}'`, 'abrir no editor quando fica pronto', 25_000);
  v = await guarda.ler(v.id);
  assert.equal(v.cenas[0]?.falas[0]?.texto, 'O céu é azul por causa da luz.');
  assert.ok(v.cenas.every((c) => c.falas.every((f) => f.gravacao !== null) && c.elementos.some((e) => e.tipo === 'foto')), 'voz e foto em todas as cenas');
  assert.deepEqual(erros, []);
});

test('ir para outra tela enquanto Criar ainda carrega: ela não passa por cima', async (t) => {
  const { pagina, erros } = await abrir(t);
  await clicar(pagina, 'Meus vídeos');
  await ate(pagina, "document.querySelector('.meus h1')", 'a lista');
  // Segura uma das respostas que Criar espera e sai dela antes.
  const solta = Promise.withResolvers<void>();
  await pagina.setRequestInterception(true);
  pagina.on('request', (r) => void (r.url().endsWith('/api/ler_configuracoes') ? solta.promise.then(() => r.continue()) : r.continue()));
  await clicar(pagina, 'Criar');
  await clicar(pagina, 'Meus vídeos');
  await ate(pagina, "document.querySelector('.meus h1')", 'voltar para a lista');
  solta.resolve();
  await new Promise((ok) => setTimeout(ok, 700));
  assert.deepEqual(await pagina.evaluate("[document.querySelector('.meus') !== null, document.querySelector('.criar') !== null]"), [true, false]);
  assert.deepEqual(erros, []);
});

test('a IA muda o roteiro no instante do clique: nada é aprovado sem a pessoa ler', async (t) => {
  const { pagina, ia, unico, guarda } = await abrir(t);
  await clicarEm(pagina, '.tipo-v:nth-child(2)');
  await digitar(pagina, '#tema', 'por que o céu é azul');
  await clicar(pagina, 'Criar vídeo');
  await ate(pagina, "document.querySelectorAll('.q-fala textarea').length > 1", 'o roteiro para ler');
  const v = await unico();
  const fala = v.cenas[0]?.falas[0] ?? assert.fail();

  // Segura o pedido de aprovação e, nesse meio-tempo, a IA troca uma fala.
  await pagina.setRequestInterception(true);
  let pedidos = 0;
  pagina.on('request', (r) => {
    if (!r.url().endsWith('/api/aprovar') || ++pedidos > 1) return void r.continue();
    return void ia('alterar_cena', { video: v.id, versaoLida: v.versao, cena: v.cenas[0]?.id, ajustes: [{ id: fala.id, texto: 'A pessoa não leu isto.' }] }).then(() => r.continue());
  });
  await clicar(pagina, 'Aprovar e gravar a voz');
  await ate(pagina, "document.querySelector('#recados').textContent.includes('mudou enquanto você lia')", 'explicar');
  await ate(pagina, "document.querySelector('.q-fala textarea')?.value === 'A pessoa não leu isto.'", 'mostrar o texto novo');
  const hoje = await guarda.ler(v.id);
  assert.equal(pedidos, 1, 'a tela não aprova de novo sozinha');
  assert.ok(hoje.cenas.every((c) => c.falas.every((f) => f.gravacao === null)), 'nenhuma voz começou');

  // Enquanto a pessoa digita em uma fala, a IA muda outra: a tela só mostra depois, e por isso não aprova direto.
  await digitar(pagina, '.q-fala textarea', 'Escrito pela pessoa.');
  const outra = hoje.cenas[1]?.falas[0] ?? assert.fail();
  await ia('alterar_cena', { video: v.id, versaoLida: hoje.versao, cena: hoje.cenas[1]?.id, ajustes: [{ id: outra.id, texto: 'Outra que ela não leu.' }] });
  await new Promise((ok) => setTimeout(ok, 700));
  await clicar(pagina, 'Aprovar e gravar a voz');
  await ate(pagina, "document.querySelector('#recados').textContent.includes('enquanto você escrevia')", 'pedir para ler');
  await ate(pagina, "[...document.querySelectorAll('.q-fala textarea')].map((c) => c.value).slice(0, 2).join('|') === 'Escrito pela pessoa.|Outra que ela não leu.'", 'mostrar as duas');
  assert.equal(pedidos, 1);

  await clicar(pagina, 'Aprovar e gravar a voz');
  await ate(pagina, `location.hash === '#/video/${v.id}'`, 'aprovar depois de ler', 25_000);
});

test('sem parar no roteiro: uma ideia pronta vira história animada com um clique', async (t) => {
  const { pagina, erros, unico, guarda } = await abrir(t);
  await pagina.evaluate("document.querySelector('#parar').click()");
  await clicar(pagina, 'Criar já: Quem toca a sineta na praia?');
  await ate(pagina, "location.hash.startsWith('#/andamento/')", 'ir para o andamento');
  const { id } = await unico();
  await ate(pagina, `location.hash === '#/video/${id}'`, 'chegar ao editor sozinho', 30_000);
  const v = await guarda.ler(id);
  assert.equal(v.tipo, 'historia_animada');
  assert.ok(v.cenas.every((c) => c.tipo === 'historia_animada' && c.animacao.bloco !== null), 'todas desenhadas');
  assert.deepEqual(erros, []);
});

test('pode sair no meio: a pílula mostra o andamento e avisa quando o roteiro fica pronto', async (t) => {
  const estado = { demora: 1500, falha: null, pedidos: [] as string[] };
  const { pagina, erros } = await abrir(t, { escritor: escritor(estado) });
  await clicar(pagina, 'Criar já: O café não dá energia');
  await ate(pagina, "location.hash.startsWith('#/andamento/')", 'ir para o andamento');
  await clicar(pagina, 'Meus vídeos');
  await ate(pagina, "document.querySelector('.pilula')?.textContent.includes('café')", 'a pílula');
  await ate(pagina, "document.querySelector('.situ')?.textContent === 'Sendo feito'", 'a lista dizer que está sendo feito');
  await ate(pagina, "document.querySelector('#recados').textContent.includes('está pronto para você ler')", 'avisar');
  await clicar(pagina, 'Abrir', '#recados');
  await ate(pagina, "document.querySelector('.q-fala textarea')", 'abrir o roteiro');
  assert.deepEqual(erros, []);
});

test('o roteiro falha: diz o motivo, e escrever de novo funciona; pedir outro leva o pedido à IA', async (t) => {
  const estado = { demora: 50, falha: 'O limite do seu plano acabou por agora.' as string | null, pedidos: [] as string[] };
  const { pagina, erros } = await abrir(t, { escritor: escritor(estado) });
  await digitar(pagina, '#tema', 'um cabrito músico');
  await pagina.keyboard.press('Enter');
  await ate(pagina, "document.querySelector('#and-falha')?.textContent.includes('O limite do seu plano acabou')", 'dizer o motivo');
  estado.falha = null;
  await clicar(pagina, 'Escrever o roteiro');
  await clicar(pagina, 'Escrever de novo');
  await ate(pagina, "document.querySelector('.q-fala textarea')", 'o roteiro chegar');
  await clicar(pagina, 'Pedir outro roteiro');
  await digitar(pagina, 'dialog textarea', 'mais engraçado');
  await clicar(pagina, 'Escrever de novo');
  await ate(pagina, "document.querySelector('.and h1')?.textContent", 'continuar na tela');
  for (let i = 0; i < 100 && !estado.pedidos.some((p) => p.includes('mais engraçado')); i++) await new Promise((ok) => setTimeout(ok, 40));
  assert.ok(estado.pedidos.some((p) => p.includes('mais engraçado')), JSON.stringify(estado.pedidos));
  assert.deepEqual(erros, []);
});

test('a busca de fotos fora do ar: a tela diz quantas faltaram, por quê e o que fazer', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { imagens } = encaixesDeTeste();
  let foraDoAr = true;
  const buscar: typeof imagens.buscar = (...a) => (foraDoAr ? Promise.reject(new ErroDoPedido('falhou', 'Não deu para buscar imagens. Wikimedia Commons está ocupada agora.', '')) : imagens.buscar(...a));
  const { pagina, erros } = await abrir(t, { imagens: { ...imagens, buscar } });
  await clicarEm(pagina, '.tipo-v:nth-child(2)');
  await digitar(pagina, '#tema', 'por que o céu é azul');
  await clicar(pagina, 'Criar vídeo');
  await clicar(pagina, 'Aprovar e gravar a voz');
  await ate(pagina, "/^Falta(m)? \\d+ fotos?/.test(document.querySelector('#and-falha h2')?.textContent)", 'dizer que faltaram fotos');
  assert.match(String(await pagina.evaluate("document.querySelector('#and-falha').textContent")), /Wikimedia Commons está ocupada agora.*Fazer o que falta/);
  foraDoAr = false;
  await clicar(pagina, 'Fazer o que falta');
  await ate(pagina, "location.hash.startsWith('#/video/')", 'ir para o editor com as fotos');
  assert.deepEqual(erros, []);
});

test('"Já tenho o texto": cada parágrafo vira uma cena, sem a IA', async (t) => {
  const { pagina, erros, unico } = await abrir(t);
  await clicarEm(pagina, '.tipo-v:nth-child(2)');
  await clicar(pagina, 'Já tenho o texto');
  await pagina.evaluate("(() => { const c = document.querySelector('dialog textarea'); c.value = 'A lua não tem luz própria.\\n\\nEla reflete o sol.'; c.dispatchEvent(new Event('input')); })()");
  await clicar(pagina, 'Criar com este roteiro');
  await ate(pagina, "document.querySelectorAll('.q-fala textarea').length === 2", 'as duas cenas para conferir');
  const v = await unico();
  assert.deepEqual(v.cenas.map((c) => c.falas[0]?.texto), ['A lua não tem luz própria.', 'Ela reflete o sol.']);
  assert.ok(v.cenas.every((c) => c.tipo === 'imagens_reais' && c.busca.length > 2), 'cada cena sabe que foto procurar');
  assert.deepEqual(erros, []);
});
