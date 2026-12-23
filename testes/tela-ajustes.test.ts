import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { FalhaDaConexao } from '../programa/ajustes/conexoes.ts';
import { imagensDeMentira } from '../programa/encaixes/mentira.ts';
import { encaixesDeTeste } from './apoio.ts';
import { abrirTela, ate, clicar, clicarEm, digitar } from './tela-apoio.ts';

const CHAVE = 'cHaVeDeMentiraSoParaTeste00x7Qa';
interface Conexao {
  id: string;
  ligada: boolean;
  situacao: string;
  chave: { final?: string } | null;
}

/** As fontes respondem o que o teste mandar, sem internet. */
async function abrir(t: TestContext) {
  const fontes = { falha: null as string | null };
  const imagens = {
    ...imagensDeMentira,
    testar: async () => {
      if (fontes.falha) throw new FalhaDaConexao(fontes.falha);
    },
  };
  const x = await abrirTela(t, { encaixes: encaixesDeTeste({ imagens }) });
  const ler = async () => (await x.pessoa('ler_configuracoes')).dados as { conexoes: Conexao[]; preferencias: Record<string, unknown>; padroes: Record<string, unknown> };
  const pexels = async () => (await ler()).conexoes.find((c) => c.id === 'pexels') ?? assert.fail();
  const situacao = (id: string, texto: string) => ate(x.pagina, `document.querySelector('[data-conexao=${id}] .aj-situacao')?.textContent === ${JSON.stringify(texto)}`, `${id}: ${texto}`);
  return { ...x, fontes, ler, pexels, situacao };
}

test('chave: cola, testa sozinha, continua depois de recarregar, nunca volta inteira, e se apaga', async (t) => {
  const { pagina, erros, fontes, pexels, situacao, entrar } = await abrir(t);
  await clicar(pagina, 'Configurações');
  await situacao('pexels', 'Falta a chave');
  const campo = '[data-conexao=pexels] input[type=password]';

  await digitar(pagina, campo, 'curta');
  await clicar(pagina, 'Salvar chave');
  await ate(pagina, "document.querySelector('#recados').textContent.includes('não parece uma chave')", 'explicar a chave errada');

  /** Tudo o que o programa responde daqui para a frente. */
  const respostas: string[] = [];
  pagina.on('response', (r) => {
    if (r.url().includes('/api/')) void r.text().then((s) => respostas.push(s), () => {});
  });
  await digitar(pagina, campo, CHAVE);
  await pagina.keyboard.press('Enter');
  await situacao('pexels', 'Funcionando');
  await ate(pagina, "document.querySelector('[data-conexao=pexels]').textContent.includes('termina em x7Qa')", 'mostrar só o final');

  await entrar();
  await clicar(pagina, 'Configurações');
  await situacao('pexels', 'Funcionando');
  assert.ok(!((await pagina.content()) as string).includes(CHAVE), 'a chave não fica na página');
  assert.ok(respostas.length > 0 && respostas.every((r) => !r.includes(CHAVE)), 'a chave não volta em resposta');

  fontes.falha = 'O Pexels não aceitou a chave.';
  await clicar(pagina, 'Testar Pexels');
  await situacao('pexels', 'Com problema');
  assert.match((await pagina.evaluate("document.querySelector('[data-conexao=pexels] .aj-mensagem').textContent")) as string, /não aceitou a chave/);

  await clicar(pagina, 'Apagar chave');
  await clicar(pagina, 'Apagar', 'dialog');
  await situacao('pexels', 'Falta a chave');
  assert.equal((await pexels()).chave, null);
  // 422 é a recusa da chave curta, que a tela explicou.
  assert.deepEqual(erros.filter((e) => !e.includes('status of 422')), []);
});

test('preferências e padrões salvam sozinhos; o que a IA muda aparece sem apagar a chave que se está colando', async (t) => {
  const { pagina, erros, ler, ia, situacao } = await abrir(t);
  await clicar(pagina, 'Configurações');
  await situacao('pexels', 'Falta a chave');
  const salvo = async (oQue: string, vale: () => Promise<boolean>) => {
    for (let i = 0; i < 100; i++) {
      if (await vale()) return;
      await new Promise((ok) => setTimeout(ok, 40));
    }
    assert.fail(`não salvou: ${oQue}`);
  };
  await pagina.evaluate(`(() => {
    const lista = [...document.querySelectorAll('.escolha')].find((e) => e.textContent.startsWith('Formato')).querySelector('select');
    lista.value = 'em_pe'; lista.dispatchEvent(new Event('change'));
  })()`);
  await salvo('formato', async () => (await ler()).padroes['formato'] === 'em_pe');
  await clicar(pagina, 'Voz de teste animadasó um apito agudo');
  await salvo('voz', async () => (await ler()).preferencias['vozPadrao'] === 'animada');

  await digitar(pagina, '[data-conexao=pexels] input[type=password]', 'metade-da-chave');
  await ia('ligar_conexao', { conexao: 'openverse', ligada: false });
  await new Promise((ok) => setTimeout(ok, 400));
  assert.equal(await pagina.evaluate("document.querySelector('[data-conexao=pexels] input[type=password]').value"), 'metade-da-chave');

  await clicarEm(pagina, '.aj-programa summary');
  await ate(pagina, "document.querySelector('.aj-programa dl')?.textContent.includes('Pasta dos vídeos')", 'os dados do programa');
  assert.deepEqual(erros, []);
});

test('da troca de foto dá para ir conectar mais fontes e voltar ao vídeo', async (t) => {
  const { pagina, erros, ia, situacao } = await abrir(t);
  const { video } = (await ia('criar_exemplo', { qual: 'de_onde_vem_a_chuva' })).dados as { video: string };
  await pagina.evaluate(`location.hash = '#/video/${video}'`);
  await clicar(pagina, 'Trocar');
  await ate(pagina, "document.querySelector('.fotos-grade .foto-op')", 'as fotos chegarem');
  const acima = `(() => {
    const link = [...document.querySelectorAll('#lado button')].find((b) => b.textContent.includes('Conectar mais fontes'));
    return link.getBoundingClientRect().bottom <= document.querySelector('.fotos-grade').getBoundingClientRect().top;
  })()`;
  assert.equal(await pagina.evaluate(acima), true, 'as fotos que chegam não empurram o link');
  await clicar(pagina, 'Conectar mais fontes de fotos');
  await situacao('wikimedia', 'Ainda não testada');
  await clicar(pagina, 'Voltar');
  await ate(pagina, `location.hash === '#/video/${video}' && document.querySelector('.area')`, 'voltar ao vídeo');
  assert.deepEqual(erros, []);
});
