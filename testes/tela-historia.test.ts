import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import type { CenaAnimada } from '../programa/modelo/esquema.ts';
import { encaixesDeTeste } from './apoio.ts';
import { abrirTela, ate, clicar, clicarEm, digitar } from './tela-apoio.ts';

/** Abre "O sino da padaria", com vozes. O motor de desenho espera o teste mandar, e pode falhar. */
async function abrirSino(t: TestContext) {
  const motor = { falha: null as string | null, pedidos: 0, demora: 30 };
  const base = encaixesDeTeste();
  const animar: typeof base.motor3d.animar = async (pedido, ctx) => {
    motor.pedidos++;
    await new Promise((ok) => setTimeout(ok, motor.demora));
    if (motor.falha) throw new Error(motor.falha);
    return base.motor3d.animar(pedido, ctx);
  };
  const x = await abrirTela(t, { encaixes: { ...base, motor3d: { ...base.motor3d, animar } } });
  const { video } = (await x.ia('criar_exemplo', { qual: 'sino_da_padaria' })).dados as { video: string };
  await x.gerar(video, 'vozes');
  await x.pagina.evaluate(`location.hash = '#/video/${video}'`);
  await ate(x.pagina, "document.querySelector('.caixa-palco hyperframes-player:not(.atras)') && document.querySelector('.acao')", 'abrir');
  const ler = () => x.guarda.ler(video);
  const cena = async (n: number) => (await ler()).cenas[n] as CenaAnimada;
  const salvo = async (oQue: string, vale: () => Promise<boolean>, ms = 9000) => {
    for (const fim = Date.now() + ms; Date.now() < fim; ) {
      if (await vale()) return;
      await new Promise((ok) => setTimeout(ok, 40));
    }
    assert.fail(`não salvou: ${oQue}`);
  };
  /** Troca o valor de uma lista pelo nome que a pessoa lê ao lado dela. */
  const escolher = async (nome: string, valor: string) => {
    await ate(x.pagina, `[...document.querySelectorAll('#lado .escolha')].some((e) => e.firstChild.textContent === ${JSON.stringify(nome)} && e.querySelector('select'))`, nome);
    await x.pagina.evaluate(`(() => {
      const s = [...document.querySelectorAll('#lado .escolha')].find((e) => e.firstChild.textContent === ${JSON.stringify(nome)} && e.querySelector('select')).querySelector('select');
      s.value = ${JSON.stringify(valor)}; s.dispatchEvent(new Event('change'));
    })()`);
  };
  return { ...x, video, motor, ler, cena, salvo, escolher };
}

test('na cena: ação, expressão, palavra que dispara, câmera e lugar', async (t) => {
  const { pagina, erros, cena, salvo, escolher } = await abrirSino(t);
  await clicarEm(pagina, '.acao .acao-n');
  await digitar(pagina, '#lado input[aria-label="Ação"]', 'acena com o chapéu');
  await pagina.keyboard.press('Enter');
  await salvo('ação', async () => (await cena(0)).animacao.acoes[0]?.acao === 'acena com o chapéu');
  await clicar(pagina, 'surpreso');
  await salvo('expressão', async () => (await cena(0)).animacao.acoes[0]?.expressao === 'surpreso');

  await clicarEm(pagina, '.acao .acao-p');
  await clicar(pagina, 'acorda', '.pop');
  await salvo('palavra', async () => {
    const entra = (await cena(0)).animacao.acoes[0]?.entra;
    return entra?.em === 'palavra' && entra.palavra === 'acorda';
  });
  await pagina.keyboard.press('Escape');

  await clicar(pagina, 'Abertaaproxima, padaria');
  await escolher('Câmera', 'de_baixo');
  await salvo('câmera', async () => (await cena(0)).animacao.camera[0]?.plano === 'de_baixo');
  await escolher('Hora', 'noite');
  await salvo('hora', async () => (await cena(0)).animacao.hora === 'noite' && (await cena(1)).animacao.hora === null);

  await clicar(pagina, 'Visual');
  await ate(pagina, "document.querySelector('#lado h3')?.textContent === 'Onde e quando, em todas as cenas'", 'a aba Visual');
  await escolher('Clima', 'neve');
  await salvo('clima em todas', async () => (await Promise.all([0, 1, 2].map(cena))).every((c) => c.animacao.clima === 'neve'));
  assert.deepEqual(erros, []);
});

test('elenco: nome, roupa, cor e voz; personagem novo e tirar', async (t) => {
  const { pagina, erros, ler, salvo } = await abrirSino(t);
  const joao = async () => (await ler()).personagens.find((p) => p.id === 'joao') ?? assert.fail();
  await clicar(pagina, 'Elenco');
  await digitar(pagina, 'input[aria-label="Nome de João"]', 'Seu João');
  await pagina.keyboard.press('Enter');
  await salvo('nome', async () => (await joao()).nome === 'Seu João');
  await digitar(pagina, 'input[aria-label="Roupa de Seu João"]', 'casaco azul');
  await pagina.keyboard.press('Enter');
  await salvo('roupa', async () => (await joao()).roupa === 'casaco azul');
  await clicar(pagina, 'Cor #3a72b0', '[data-personagem=joao]');
  await salvo('cor', async () => (await joao()).cor === '#3a72b0');
  assert.match((await pagina.evaluate("document.querySelector('[data-personagem=joao] .pers-d small').textContent")) as string, /Está em 3 cenas/);

  await clicar(pagina, 'Tirar Seu João');
  await ate(pagina, "document.querySelector('#recados').textContent.includes('ainda fala ou faz algo')", 'explicar por que não sai');
  await clicar(pagina, 'Personagem novo');
  await salvo('personagem novo', async () => (await ler()).personagens.length === 3);
  await clicar(pagina, 'Tirar Personagem novo');
  await salvo('tirar', async () => (await ler()).personagens.length === 2);
  assert.deepEqual(erros, []);
});

test('desenhar, refazer sozinho depois de mexer, mostrar o que falhou e tentar de novo', async (t) => {
  const { pagina, erros, motor, cena, salvo } = await abrirSino(t);
  await ate(pagina, "document.querySelector('.aviso-refaz')?.textContent.includes('ainda não foi desenhada')", 'dizer que falta desenhar');
  await clicar(pagina, 'Desenhar');
  await salvo('as três cenas', async () => (await Promise.all([0, 1, 2].map(cena))).every((c) => c.animacao.bloco !== null));
  await ate(pagina, "!document.querySelector('.aviso-refaz')", 'o aviso sumir');
  assert.equal(motor.pedidos, 3);

  // Mexeu: o antigo fica, e o novo é pedido sozinho quando a pessoa para.
  motor.demora = 1200;
  const antes = (await cena(0)).animacao.bloco?.sha256;
  await clicarEm(pagina, '.acao .acao-n');
  await clicar(pagina, 'bravo');
  await ate(pagina, "document.querySelector('.aviso-refaz')?.textContent.includes('A versão antiga continua')", 'avisar do antigo');
  await ate(pagina, "document.querySelector('.refaz-bt')?.textContent.includes('Desenhando a cena 1')", 'mostrar que está refazendo', 9000);
  await ate(pagina, "document.querySelector('.tc.refazendo')?.dataset.id === 'manha'", 'marcar na tira');
  await salvo('o desenho novo', async () => (await cena(0)).animacao.bloco?.sha256 !== antes);
  assert.equal(motor.pedidos, 4, 'só a cena que mudou');
  await ate(pagina, "document.querySelector('#recados').textContent.includes('Cena 1 refeita.')", 'avisar que a cena ficou pronta');

  motor.demora = 30;
  motor.falha = 'A placa de vídeo está ocupada.';
  await clicar(pagina, 'triste');
  await ate(pagina, "document.querySelector('.refaz-bt.falhou')", 'mostrar a falha', 12_000);
  await clicarEm(pagina, '.refaz-bt');
  await ate(pagina, "document.querySelector('.pop-refaz')?.textContent.includes('A placa de vídeo está ocupada.')", 'dizer o motivo');
  motor.falha = null;
  await clicar(pagina, 'Tentar de novo');
  await ate(pagina, "!document.querySelector('.refaz-bt') && !document.querySelector('.aviso-refaz')", 'ficar tudo pronto');
  assert.deepEqual(erros, []);
});

test('em Andamento: os personagens aparecem, e dá para ouvir a narração enquanto as cenas são desenhadas', async (t) => {
  const { pagina, erros, motor, pessoa, video } = await abrirSino(t);
  motor.demora = 2500;
  await pagina.evaluate(`location.hash = '#/andamento/${video}'`);
  await ate(pagina, "document.querySelector('.and-elenco .elenco-i b')?.textContent === 'João'", 'o elenco');
  await pessoa('produzir', { video });
  await ate(pagina, "document.querySelector('.and h1')", 'a tela');
  await clicar(pagina, 'Ouvir a narração');
  await clicar(pagina, 'Parar de ouvir');
  await ate(pagina, "document.querySelector('#and-ac').textContent.includes('Ouvir a narração')", 'voltar o botão');
  await ate(pagina, `location.hash === '#/video/${video}'`, 'ir para o editor quando fica pronto', 20_000);
  assert.deepEqual(erros, []);
});

test('um vídeo mistura os dois tipos: cena animada em vídeo de fotos', async (t) => {
  const { pagina, erros, ia, guarda, video } = await abrirSino(t);
  await clicar(pagina, 'Nova cena');
  await clicar(pagina, 'Alguém faz algo');
  await ate(pagina, "document.querySelectorAll('.tc').length === 4", 'a cena animada nova');
  await clicar(pagina, 'Nova cena');
  await clicar(pagina, 'Número');
  await ate(pagina, "document.querySelectorAll('.tc').length === 5", 'a cena de fotos');
  const tipos = (await guarda.ler(video)).cenas.map((c) => c.tipo[0]).join('');
  assert.equal([...tipos].filter((c) => c === 'i').length, 1, tipos);
  void ia;
  assert.deepEqual(erros, []);
});
