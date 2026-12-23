import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { Cena, Elemento } from '../programa/modelo/esquema.ts';
import { pastaTemporaria } from './apoio.ts';
import { abrirTela, ate, clicar, clicarEm, digitar, enviarArquivo } from './tela-apoio.ts';

/** Abre "De onde vem a chuva", com voz gravada, e espera a imagem aceitar cliques. */
async function abrirChuva(t: TestContext) {
  const x = await abrirTela(t);
  const { video } = (await x.ia('criar_exemplo', { qual: 'de_onde_vem_a_chuva' })).dados as { video: string };
  await x.gerar(video, 'vozes');
  await x.pagina.evaluate(`location.hash = '#/video/${video}'`);
  await ate(x.pagina, "document.querySelector('.area[data-id=titulo]')", 'a imagem aceitar cliques');
  const ler = () => x.guarda.ler(video);
  const cena = async (n: number): Promise<Cena> => (await ler()).cenas[n] ?? assert.fail(`sem cena ${n}`);
  const peca = async (n: number, id: string) => (await cena(n)).elementos.find((e) => e.id === id) as Extract<Elemento, { tipo: 'texto' }>;
  /** Espera o vídeo salvo ficar como se quer. */
  const salvo = async (oQue: string, vale: () => Promise<boolean>) => {
    for (let i = 0; i < 200; i++) {
      if (await vale()) return;
      await new Promise((ok) => setTimeout(ok, 40));
    }
    assert.fail(`não salvou: ${oQue}`);
  };
  const caixaDe = (seletor: string) =>
    x.pagina.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(seletor)}).getBoundingClientRect(); return { x: r.x, y: r.y, l: r.width, a: r.height }; })()`) as Promise<{ x: number; y: number; l: number; a: number }>;
  return { ...x, video, ler, cena, peca, salvo, caixaDe };
}

test('na própria imagem: escolhe, edita o texto, arrasta, desfaz e refaz', async (t) => {
  const { pagina, erros, peca, salvo, caixaDe } = await abrirChuva(t);
  const titulo = '.area[data-id=titulo]';
  await clicarEm(pagina, titulo);
  await ate(pagina, "!document.querySelector('#barra-el').hidden", 'a barra de ajustes aparecer');
  await clicarEm(pagina, titulo);
  await ate(pagina, "document.activeElement.matches('.editor-na-imagem')", 'o texto virar editável');
  await pagina.keyboard.type('A chuva nasce no mar');
  await pagina.keyboard.press('Enter');
  await salvo('texto', async () => (await peca(0, 'titulo')).texto === 'A chuva nasce no mar');
  await ate(pagina, "!document.querySelector('.editor-na-imagem') && !document.querySelector('#barra-el').hidden", 'voltar ao normal');

  // O texto novo ocupa outro lugar: mede só depois de a imagem com ele tomar o lugar da antiga.
  await salvo('a imagem com o texto novo', async () => {
    const vistas = pagina.frames().filter((f) => f.url().includes('/previa/'));
    const textos = await Promise.all(vistas.map((f) => f.evaluate("document.getElementById('x-titulo')?.textContent").catch(() => null)));
    return textos.length === 1 && textos[0] === 'A chuva nasce no mar';
  });
  await new Promise((ok) => setTimeout(ok, 300));
  const antes = await caixaDe(titulo);
  await pagina.mouse.move(antes.x + 30, antes.y + 20);
  await pagina.mouse.down();
  await pagina.mouse.move(antes.x + 130, antes.y - 60, { steps: 6 });
  await pagina.mouse.up();
  await salvo('lugar', async () => (await peca(0, 'titulo')).lugar !== null);
  const caixa = await caixaDe('#caixa');
  await ate(pagina, `Math.abs(document.querySelector('${titulo}').getBoundingClientRect().y - ${antes.y - 80}) < 6`, 'o texto ficar onde foi solto');
  const lugar = (await peca(0, 'titulo')).lugar ?? assert.fail();
  assert.ok(Math.abs(lugar.y - ((antes.y - 80 - caixa.y) / caixa.a) * 100) < 1, JSON.stringify(lugar));

  await pagina.keyboard.down('Control');
  await pagina.keyboard.press('z');
  await salvo('desfazer o lugar', async () => (await peca(0, 'titulo')).lugar === null);
  assert.equal((await peca(0, 'titulo')).texto, 'A chuva nasce no mar', 'só a última mudança volta');
  await ate(pagina, "document.querySelector('#recados').textContent.includes('Desfeito: mudou')", 'o recado dizer o que voltou');
  await pagina.keyboard.press('y');
  await pagina.keyboard.up('Control');
  await salvo('refazer', async () => (await peca(0, 'titulo')).lugar !== null);
  assert.deepEqual(erros, []);
});

test('o jeito de entrar mostrado é o que está no vídeo, também nos que a IA escolhe', async (t) => {
  const { pagina, erros, ia, ler, peca, salvo, video } = await abrirChuva(t);
  const jeito = "[...document.querySelectorAll('#lado .escolha')].find((e) => e.textContent.startsWith('Jeito'))?.querySelector('select')";
  await clicarEm(pagina, '.area[data-id=titulo]');
  for (const entrada of ['digita', 'conta']) {
    await ia('alterar_cena', { video, versaoLida: (await ler()).versao, cena: 'mar-aberto', ajustes: [{ id: 'titulo', entrada }] });
    await ate(pagina, `${jeito}?.value === '${entrada}'`, `mostrar ${entrada}`);
  }
  await pagina.evaluate(`(() => { const s = ${jeito}; s.value = 'sobe'; s.dispatchEvent(new Event('change')); })()`);
  await salvo('voltar para sobe', async () => (await peca(0, 'titulo')).entrada === 'sobe');
  assert.deepEqual(erros, []);
});

test('sair do vídeo no meio da digitação não perde o texto, nem a voz dele', async (t) => {
  const { pagina, erros, cena, peca, salvo, video } = await abrirChuva(t);
  // Outra mudança de endereço, sem clicar em nada: é o que o botão "voltar" do navegador faz.
  const sair = async () => {
    await pagina.evaluate("location.hash = '#/meus'");
    await ate(pagina, "document.querySelector('.fita')", 'ir para a lista');
  };
  await digitar(pagina, '.b-fala textarea', 'Este texto fica.');
  await sair();
  await salvo('a fala', async () => (await cena(0)).falas[0]?.texto === 'Este texto fica.');
  await salvo('a voz da fala', async () => (await cena(0)).falas[0]?.gravacao?.palavras.length === 3);

  await pagina.evaluate(`location.hash = '#/video/${video}'`);
  await clicarEm(pagina, '.area[data-id=titulo]');
  await ate(pagina, "!document.querySelector('#barra-el').hidden", 'a barra de ajustes aparecer');
  await clicarEm(pagina, '.area[data-id=titulo]');
  await ate(pagina, "document.activeElement.matches('.editor-na-imagem')", 'o texto virar editável');
  await pagina.keyboard.type('Este também');
  await sair();
  await salvo('o texto da imagem', async () => (await peca(0, 'titulo')).texto === 'Este também');
  assert.deepEqual(erros, []);
});

test('troca a fala, a voz é gravada sozinha e o que estava preso acompanha; prende a outra palavra', async (t) => {
  const { pagina, erros, cena, salvo, peca } = await abrirChuva(t);
  const fala = '.b-fala textarea';
  await digitar(pagina, fala, 'Quase toda a chuva que cai começa no mar.');
  await clicar(pagina, 'Gravar esta fala');
  await salvo('fala e voz nova', async () => (await cena(0)).falas[0]?.gravacao?.palavras.length === 9);
  await ate(pagina, "document.querySelector('.segue')?.textContent.includes('1 elemento acompanhou a nova voz')", 'dizer quem acompanhou');

  // Agora a palavra some: a tela avisa e leva até a peça.
  await digitar(pagina, fala, 'Tudo começa no mar.');
  await pagina.keyboard.down('Control');
  await pagina.keyboard.press('Enter');
  await pagina.keyboard.up('Control');
  await ate(pagina, "document.querySelector('.conferir-bt')?.textContent.includes('a palavra “chuva” saiu da fala')", 'avisar da palavra');
  // A barra da gravação entra e sai no alto do painel e muda os botões de lugar: espera ela terminar para mirar.
  await salvo('a voz da fala nova', async () => (await cena(0)).falas[0]?.gravacao?.palavras.length === 4);
  await ate(pagina, "!document.querySelector('#lado .trabalho') && !document.querySelector('.b-fala .bt-ouvir').disabled", 'o painel sossegar');
  await clicarEm(pagina, '.conferir-bt');
  await clicar(pagina, 'mar.', '#lado');
  await salvo('prender em mar', async () => {
    const { entra } = await peca(0, 'titulo');
    return entra.em === 'palavra' && entra.palavra === 'mar';
  });
  await ate(pagina, "!document.querySelector('.t-info em')", 'o aviso sumir da tira');
  assert.deepEqual(erros, []);
});

test('cenas: nova, duplicar, dividir, mudar a ordem pelo mouse e pelo teclado, apagar', async (t) => {
  const { pagina, erros, ler, salvo, caixaDe } = await abrirChuva(t);
  const ordem = async () => (await ler()).cenas.map((c) => c.id).join(' ');
  const quantas = (n: number) => async () => (await ler()).cenas.length === n;
  await clicar(pagina, 'Nova cena');
  await clicar(pagina, 'Passos');
  await salvo('cena nova', quantas(4));
  const nova = (await ler()).cenas[1] ?? assert.fail();
  assert.deepEqual(nova.elementos.map((e) => e.tipo), ['foto', 'texto', 'passos'], 'entra depois da atual, com a mesma foto');
  await ate(pagina, "document.querySelectorAll('.tc').length === 4 && document.querySelectorAll('.tc')[1].classList.contains('sel')", 'escolher a nova');
  await clicar(pagina, 'Duplicar cena');
  await salvo('duplicar', quantas(5));
  await ate(pagina, "document.querySelectorAll('.tc').length === 5", 'a cópia aparecer');

  await clicarEm(pagina, '.tc[data-id=caminho]');
  await ate(pagina, "document.querySelector('.tc[data-id=caminho].vista.sel')", 'ir para a cena');
  await clicar(pagina, 'Dividir na agulha');
  await salvo('dividir', quantas(6));
  const { cenas } = await ler();
  const i = cenas.findIndex((c) => c.id === 'caminho');
  assert.equal([cenas[i], cenas[i + 1]].map((c) => c?.falas[0]?.texto).join(' '), 'O sol aquece a água, ela vira vapor, o vapor vira nuvem, e a nuvem vira chuva.');
  await salvo('gravar as duas metades', async () => (await ler()).cenas.every((c) => c.falas.every((f) => f.gravacao)));

  const a = await caixaDe('.tc[data-id=mar-aberto]');
  await pagina.mouse.move(a.x + 40, a.y + 30);
  await pagina.mouse.down();
  await pagina.mouse.move(a.x + 40 + 190, a.y + 32, { steps: 8 });
  await pagina.mouse.up();
  await salvo('arrastar', async () => (await ordem()).split(' ')[1] === 'mar-aberto');
  await ate(pagina, "document.querySelectorAll('.tc')[1].dataset.id === 'mar-aberto'", 'a tira seguir');
  await pagina.focus('.tc[data-id=mar-aberto]');
  await pagina.keyboard.down('Alt');
  await pagina.keyboard.press('ArrowLeft');
  await pagina.keyboard.up('Alt');
  await salvo('teclado', async () => (await ordem()).startsWith('mar-aberto'));

  await clicarEm(pagina, '.tc[data-id=janela]');
  await clicar(pagina, 'Apagar cena');
  await salvo('apagar', quantas(5));
  await clicar(pagina, 'Desfazer', '#recados');
  await salvo('trazer de volta', quantas(6));
  assert.deepEqual(erros, []);
});

test('fotos: a busca, a do computador e uma foto em cena que não tinha', async (t) => {
  const { pagina, erros, cena, ler, salvo } = await abrirChuva(t);
  await clicar(pagina, 'Trocar');
  await ate(pagina, "document.querySelectorAll('.fotos-grade .foto-op').length > 3", 'achar imagens');
  await pagina.evaluate("document.querySelector('.fotos-grade .foto-op').click()");
  await salvo('trocar pela achada', async () => (await ler()).midias.length === 5);
  const midiaDaFoto = async () => ((await cena(0)).elementos.find((e) => e.tipo === 'foto') as { midia: string }).midia;
  await salvo('pôr na cena', async () => (await midiaDaFoto()) !== 'entardecer');

  const png = join(await pastaTemporaria(t), 'Minha praia.png');
  await writeFile(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
  await enviarArquivo(pagina, '.sobe input', png);
  await salvo('foto do computador', async () => (await ler()).midias.some((m) => m.nome === 'Minha praia' && m.licenca.uso === 'proprio'));

  await salvo('foto do computador na cena', async () => {
    const minha = (await ler()).midias.find((m) => m.nome === 'Minha praia');
    return minha !== undefined && (await midiaDaFoto()) === minha.id;
  });

  // Cena sem foto: a foto entra atrás do texto, nunca por cima.
  const { versao } = await ler();
  await pagina.evaluate(`fetch('/api/alterar_cena', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ video: ${JSON.stringify((await ler()).id)}, versaoLida: ${versao}, cena: 'janela', tirar: ['foto-3'] }) })`);
  await clicarEm(pagina, '.tc[data-id=janela]');
  await clicar(pagina, 'Colocar uma foto');
  await clicar(pagina, 'Água do mar', '.boas');
  await salvo('foto atrás do texto', async () => (await cena(2)).elementos.map((e) => e.tipo).join() === 'foto,texto');
  assert.deepEqual(erros, []);
});
