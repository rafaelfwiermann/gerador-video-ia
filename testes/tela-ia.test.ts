import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { abrirTela, ate, clicar, clicarEm, digitar } from './tela-apoio.ts';

async function abrirChuva(t: TestContext) {
  const x = await abrirTela(t);
  const { video } = (await x.ia('criar_exemplo', { qual: 'de_onde_vem_a_chuva' })).dados as { video: string };
  await x.gerar(video, 'vozes');
  await x.pagina.evaluate(`location.hash = '#/video/${video}'`);
  await ate(x.pagina, "document.querySelector('.area[data-id=titulo]')", 'abrir');
  /** A IA muda pela mesma porta que usa de verdade. */
  const iaMuda = async (cena: string, ajuste: Record<string, unknown>) => {
    const { versao } = await x.guarda.ler(video);
    await x.ia('alterar_cena', { video, versaoLida: versao, cena, ajustes: [ajuste] });
  };
  const texto = async (n: number, id: string) => {
    const e = (await x.guarda.ler(video)).cenas[n]?.elementos.find((y) => y.id === id);
    return e?.tipo === 'texto' ? e.texto : null;
  };
  const fala = async (n: number) => (await x.guarda.ler(video)).cenas[n]?.falas[0]?.texto;
  return { ...x, video, iaMuda, texto, fala };
}
const ateSalvo = async (oQue: string, vale: () => Promise<boolean>) => {
  for (let i = 0; i < 200; i++) {
    if (await vale()) return;
    await new Promise((ok) => setTimeout(ok, 40));
  }
  assert.fail(`não salvou: ${oQue}`);
};

test('"A IA mudou": mostra antes e depois, como era, e desfaz sem perder o que a pessoa fez depois', async (t) => {
  const { pagina, erros, iaMuda, texto } = await abrirChuva(t);
  await iaMuda('mar-aberto', { id: 'titulo', texto: 'Título da IA', cor: '#f2c84b' });
  await iaMuda('janela', { id: 'fecho', texto: 'Final da IA' });
  await ate(pagina, "document.querySelector('.m-mud')?.textContent.includes('Final da IA')", 'o cartão');
  const cartao = (await pagina.evaluate("document.querySelector('.m-mud').innerText")) as string;
  assert.match(cartao, /“De onde vem a chuva” → “Título da IA”/);
  assert.match(cartao, /“Ela já pode ter sido onda\.” → “Final da IA”/);
  assert.doesNotMatch(cartao, /mar-aberto|janela|fecho/, 'sem nomes internos');
  assert.equal(await pagina.evaluate("document.querySelectorAll('.t-info em.ia').length"), 2);

  await clicar(pagina, 'Ver como era');
  await ate(pagina, "document.querySelector('.caixa-palco.antes')", 'mostrar o antes');
  const vista = pagina.frames().filter((f) => f.url().includes('/previa/'));
  const textos = await Promise.all(vista.map((f) => f.evaluate("document.getElementById('x-titulo').textContent")));
  assert.deepEqual(textos.toSorted(), ['De onde vem a chuva', 'Título da IA']);
  await clicar(pagina, 'Ver como ficou');

  // A pessoa muda outra coisa, e só depois desfaz o que a IA fez.
  await clicarEm(pagina, '.tc[data-id=caminho]');
  await ate(pagina, "document.querySelector('.area[data-id=assunto]')", 'ir para a cena 2');
  await pagina.focus('.area[data-id=assunto]');
  await pagina.keyboard.press('Enter');
  await ate(pagina, "document.querySelector('#lado textarea[aria-label=\"Texto na tela\"]')", 'o campo do texto');
  await digitar(pagina, '#lado textarea[aria-label="Texto na tela"]', 'Escrito por mim');
  await pagina.keyboard.press('Enter');
  await ateSalvo('o meu texto', async () => (await texto(1, 'assunto')) === 'Escrito por mim');
  await clicar(pagina, 'Desfazer', '.m-mud');
  await ateSalvo('desfazer as duas', async () => (await texto(0, 'titulo')) === 'De onde vem a chuva' && (await texto(2, 'fecho')) === 'Ela já pode ter sido onda.');
  assert.equal(await texto(1, 'assunto'), 'Escrito por mim');
  await ate(pagina, "!document.querySelector('.m-mud') && document.querySelectorAll('hyperframes-player').length === 1", 'fechar o cartão');
  assert.deepEqual(erros, []);
});

test('a IA muda outra coisa enquanto a pessoa digita: nada se perde e ninguém é interrompido', async (t) => {
  const { pagina, erros, iaMuda, texto, fala } = await abrirChuva(t);
  await digitar(pagina, '.b-fala textarea', 'A chuva vem ');
  await iaMuda('janela', { id: 'fecho', texto: 'Final da IA' });
  await ate(pagina, "document.querySelector('.t-info em.ia')", 'a mudança da IA chegar');
  await pagina.keyboard.type('do mar.');
  await clicar(pagina, 'Gravar esta fala');
  await ateSalvo('a fala inteira', async () => (await fala(0)) === 'A chuva vem do mar.');
  assert.equal(await texto(2, 'fecho'), 'Final da IA');
  await ate(pagina, "document.querySelector('.m-mud')", 'o cartão aparecer quando ela termina');
  assert.deepEqual(erros, []);
});

test('a duração de outra cena muda: o que a pessoa escolheu continua escolhido, e a imagem fica nele', async (t) => {
  const { pagina, erros, ia, guarda, video } = await abrirChuva(t);
  await clicarEm(pagina, '.tc[data-id=caminho]');
  await ate(pagina, "document.querySelector('.area[data-id=assunto]')", 'ir para a cena 2');
  await clicarEm(pagina, '.area[data-id=assunto]');
  const escolhido = "document.querySelector('#lado .pa-tit')?.textContent === 'Texto' && document.querySelector('.area.on')?.dataset.id === 'assunto'";
  await ate(pagina, escolhido, 'escolher o texto');
  // A cena 1 cresce: no mesmo segundo de antes agora está ela.
  await ia('alterar_cena', { video, versaoLida: (await guarda.ler(video)).versao, cena: 'mar-aberto', campos: { duracaoMinima: 14 } });
  await ate(pagina, "document.querySelector('.tc[data-id=mar-aberto] .t-info').textContent.includes('14,0')", 'a cena 1 crescer');
  await ate(pagina, "document.querySelectorAll('hyperframes-player.atras').length === 1", 'a prévia trocar');
  await new Promise((ok) => setTimeout(ok, 500));
  assert.equal(await pagina.evaluate(escolhido), true, 'o texto continua escolhido');
  assert.equal(await pagina.evaluate("document.querySelector('.tc.vista').dataset.id"), 'caminho');
  assert.deepEqual(erros, []);
});

test('a IA muda o mesmo texto que a pessoa está escrevendo: ela vê os dois e escolhe', async (t) => {
  const { pagina, erros, iaMuda, fala } = await abrirChuva(t);
  const brigar = async (novo: string, daIa: string) => {
    await digitar(pagina, '.b-fala textarea', novo);
    await iaMuda('mar-aberto', { id: 'f1', texto: daIa });
    await ate(pagina, `document.querySelector('.aviso-ia')?.textContent.includes(${JSON.stringify(daIa)})`, 'avisar no campo');
    assert.equal(await pagina.evaluate("document.querySelector('.b-fala textarea').value"), novo, 'o texto digitado continua lá');
    await clicar(pagina, 'Gravar esta fala');
    await ate(pagina, "document.querySelector('dialog[open]')", 'perguntar');
    const pergunta = (await pagina.evaluate("document.querySelector('dialog[open]').innerText")) as string;
    assert.ok(pergunta.includes(novo) && pergunta.includes(daIa), pergunta);
  };
  await brigar('A chuva é minha.', 'A chuva é da IA.');
  await clicar(pagina, 'Usar o meu');
  await ateSalvo('o meu', async () => (await fala(0)) === 'A chuva é minha.');
  await ate(pagina, "!document.querySelector('.aviso-ia')", 'tirar o aviso');

  await brigar('Outra chuva minha.', 'Outra chuva da IA.');
  await clicar(pagina, 'Ficar com o da IA');
  await ate(pagina, "document.querySelector('.b-fala textarea').value === 'Outra chuva da IA.'", 'mostrar o da IA');
  assert.equal(await fala(0), 'Outra chuva da IA.');
  assert.deepEqual(erros, []);
});

test('histórico em português, e desfazer com conflito pergunta antes', async (t) => {
  const { pagina, erros, iaMuda, texto } = await abrirChuva(t);
  await iaMuda('mar-aberto', { id: 'titulo', texto: 'Primeiro', tamanho: 0.7 });
  await iaMuda('mar-aberto', { id: 'titulo', texto: 'Segundo' });
  await ate(pagina, "document.querySelector('.m-mud')?.textContent.includes('Segundo')", 'as duas mudanças');
  await clicar(pagina, 'O que mudou');
  const linhas = (await pagina.evaluate("[...document.querySelectorAll('.hist')].map((h) => h.children[1].textContent)")) as string[];
  assert.equal(linhas[0], 'Mudou o texto na cena 1');
  assert.equal(linhas[1], 'Mudou o texto e o tamanho na cena 1');
  await pagina.evaluate("document.querySelectorAll('.hist')[1].click()");
  await clicar(pagina, 'Desfazer só esta');
  await clicar(pagina, 'Desfazer o resto');
  await ate(pagina, "document.querySelector('#recados').textContent.includes('Só essa mudança foi desfeita')", 'desfazer');
  assert.equal(await texto(0, 'titulo'), 'Segundo', 'o que veio depois fica');
  assert.deepEqual(erros, []);
});
