import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { cofreDoWindows } from '../programa/ajustes/cofre.ts';
import { imagensReais } from '../programa/encaixes/imagens.ts';
import { encaixesAtuais } from '../programa/encaixes/index.ts';
import { OPERACOES } from '../programa/operacoes/index.ts';
import { ligarServidor } from '../programa/servidor/servidor.ts';
import { ajustesDeTeste, cofreDeTeste, encaixesDeTeste, pastaTemporaria, programaDeTeste, recusa } from './apoio.ts';

const CHAVE = 'cHaVeDeMentiraSoParaTeste00x7Qa';
type Conexao = { id: string; situacao: string; mensagem: string; ligada: boolean; chave: { final?: string } | null };

/** Programa com a busca de imagens real falando com uma internet de mentira. `pexels` responde o que o teste mandar. */
async function comConexoes(t: TestContext) {
  const pasta = await pastaTemporaria(t);
  const rede = { pexels: 200, pedidos: [] as string[] };
  const buscador = async (url: string) => {
    const { hostname } = new URL(url);
    rede.pedidos.push(hostname);
    if (hostname === 'api.pexels.com') return new Response('{"photos":[]}', { status: rede.pexels, headers: { 'retry-after': '3600' } });
    return new Response(hostname === 'api.openverse.org' ? '{"results":[]}' : '{"batchcomplete":true}');
  };
  const ajustes = ajustesDeTeste(join(pasta, 'ajustes'));
  const imagens = imagensReais(join(pasta, 'imagens'), {
    pausa: 0,
    buscador,
    async escolhas() {
      const { preferencias, desligadas } = await ajustes.ler();
      return { chavePexels: await ajustes.chave('pexels'), compartilhaIgual: preferencias.aceitarCompartilhaIgual, desligadas };
    },
    anotar: (id, falha) => ajustes.anotar(id, falha && { mensagem: falha.message, limite: falha.limite }),
  });
  const p = await programaDeTeste(t, encaixesDeTeste({ imagens }));
  Object.assign(p, { ajustes });
  const { executar } = await import('../programa/operacoes/index.ts');
  const como = (autor: 'pessoa' | 'ia') => (nome: string, entrada: Record<string, unknown> = {}) => executar({ ...p, ajustes, autor }, nome, entrada);
  const [pessoa, ia] = [como('pessoa'), como('ia')];
  const ver = async (id: string, quem = pessoa) => ((await quem('ler_configuracoes')).dados['conexoes'] as Conexao[]).find((c) => c.id === id) ?? assert.fail(id);
  return { ...p, ajustes, pasta, rede, pessoa, ia, ver };
}

test('colar, testar, desligar e apagar a chave: a situação acompanha e vale depois de reabrir', async (t) => {
  const p = await comConexoes(t);
  assert.equal((await p.ver('pexels')).situacao, 'sem_chave');
  assert.equal((await p.ver('wikimedia')).situacao, 'sem_teste');
  await assert.rejects(p.pessoa('salvar_chave', { conexao: 'pexels', chave: 'curta' }), recusa('invalido', /não parece uma chave/));
  await assert.rejects(p.pessoa('salvar_chave', { conexao: 'wikimedia', chave: CHAVE }), recusa('invalido', /não usa chave/));

  const { conexao } = (await p.pessoa('salvar_chave', { conexao: 'pexels', chave: `  ${CHAVE}\n` })).dados as { conexao: Conexao };
  assert.deepEqual([conexao.situacao, conexao.chave?.final], ['funcionando', 'x7Qa']);
  const reaberto = ajustesDeTeste(join(p.pasta, 'ajustes'));
  assert.equal(await reaberto.chave('pexels'), CHAVE);

  p.rede.pexels = 401;
  await p.pessoa('testar_conexao', { conexao: 'pexels' });
  assert.deepEqual([(await p.ver('pexels')).situacao, /chave/.test((await p.ver('pexels')).mensagem)], ['com_erro', true]);
  p.rede.pexels = 429;
  await p.pessoa('testar_conexao', { conexao: 'pexels' });
  assert.equal((await p.ver('pexels')).situacao, 'no_limite');

  await p.ia('ligar_conexao', { conexao: 'pexels', ligada: false });
  assert.deepEqual([(await p.ver('pexels')).situacao, (await p.ver('pexels')).chave?.final], ['desligada', 'x7Qa']);
  await p.pessoa('apagar_chave', { conexao: 'pexels' });
  await p.pessoa('ligar_conexao', { conexao: 'pexels', ligada: true });
  assert.equal((await p.ver('pexels')).situacao, 'sem_chave');
  assert.equal(await ajustesDeTeste(join(p.pasta, 'ajustes')).chave('pexels'), null);
});

test('fonte desligada não é consultada; todas desligadas viram um aviso claro', async (t) => {
  const p = await comConexoes(t);
  const video = (await p.ia('criar_video', { titulo: 'x' })).dados['video'];
  await p.ia('ligar_conexao', { conexao: 'openverse', ligada: false });
  await p.ia('buscar_imagens', { video, texto: 'rio' });
  assert.deepEqual([...new Set(p.rede.pedidos)], ['commons.wikimedia.org']);
  assert.equal((await p.ver('wikimedia')).situacao, 'funcionando', 'usar também atualiza a situação');
  for (const conexao of ['wikimedia', 'pexels']) await p.ia('ligar_conexao', { conexao, ligada: false });
  await assert.rejects(p.ia('buscar_imagens', { video, texto: 'mar' }), recusa('falhou', /desligadas/));
  await p.ia('ligar_conexao', { conexao: 'claude', ligada: false });
  await assert.rejects(p.ia('criar_do_tema', { tema: 'O mar' }), recusa('invalido', /desligada/));
});

test('chave que não abre desliga só o Pexels: as fontes sem chave continuam e a situação explica', async (t) => {
  const pasta = await pastaTemporaria(t);
  await ajustesDeTeste(join(pasta, 'ajustes')).guardarChave('pexels', CHAVE);
  const ajustes = ajustesDeTeste(join(pasta, 'ajustes'), {}, { ...cofreDeTeste, abrir: () => Promise.reject(new Error('outro computador')) });
  const pedidos: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    pedidos.push(new URL(url).hostname);
    return new Response('{"batchcomplete":true,"results":[]}');
  });
  const { imagens } = encaixesAtuais(join(pasta, '_hyperframes'), ajustes);
  await imagens.buscar({ texto: 'mar', quantos: 2 }, AbortSignal.timeout(20_000));
  assert.ok(pedidos.includes('commons.wikimedia.org') && !pedidos.includes('api.pexels.com'), pedidos.join());
  const { situacoes } = await ajustes.ler();
  assert.deepEqual([situacoes['pexels']?.situacao, /Cole a chave de novo/.test(situacoes['pexels']?.mensagem ?? '')], ['com_erro', true]);
});

test('a chave não aparece em nenhuma resposta, aviso, erro ou arquivo, e a IA não mexe nela', async (t) => {
  const p = await comConexoes(t);
  const ditas: string[] = [];
  for (const nome of ['log', 'warn', 'error'] as const) t.mock.method(console, nome, (...a: unknown[]) => void ditas.push(a.map(String).join(' ')));
  const s = await ligarServidor(p, { porta: 0, tela: p.pasta, abrirTela: () => {}, desligar: () => {} });
  t.after(() => s.fechar());
  const casa = `http://127.0.0.1:${s.porta}`;
  const cookie = (await fetch(s.linkDaTela(), { redirect: 'manual' })).headers.get('set-cookie')?.split(';')[0] ?? '';
  const quem = { pessoa: { cookie }, ia: { authorization: `Bearer ${s.chaveDaIa}` } };
  const eventos = await fetch(`${casa}/eventos`, { headers: quem.pessoa });
  const leitor = (async () => {
    for await (const parte of eventos.body ?? []) ditas.push(Buffer.from(parte).toString());
  })().catch(() => {});
  const pedir = async (autor: 'pessoa' | 'ia', nome: string, corpo: unknown) => {
    const r = await fetch(`${casa}/api/${nome}`, { method: 'POST', headers: { ...quem[autor], 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
    const texto = await r.text();
    ditas.push(texto);
    return { situacao: r.status, texto };
  };

  assert.equal((await pedir('pessoa', 'salvar_chave', { conexao: 'pexels', chave: CHAVE })).situacao, 200);
  const daIa = { ler: await pedir('ia', 'ler_configuracoes', {}) };
  assert.ok(!daIa.ler.texto.includes('x7Qa'), 'nem as últimas letras vão para a IA');
  for (const nome of ['salvar_chave', 'testar_conexao', 'apagar_chave']) {
    assert.equal((await pedir('ia', nome, { conexao: 'pexels', chave: CHAVE })).situacao, 403, nome);
  }
  // Entradas tortas com a chave no meio: o erro explica sem repetir.
  for (const corpo of [{ conexao: CHAVE, chave: CHAVE }, { conexao: 'pexels', chave: `${CHAVE} ${CHAVE}` }, { conexao: 'pexels', chave: [CHAVE] }, { chave: CHAVE }]) {
    await pedir('pessoa', 'salvar_chave', corpo);
  }
  for (const resposta of [401, 429, 500]) {
    p.rede.pexels = resposta;
    await pedir('pessoa', 'testar_conexao', { conexao: 'pexels' });
  }
  const { dados } = JSON.parse((await pedir('ia', 'criar_video', { titulo: 'x' })).texto) as { dados: { video: string } };
  await pedir('ia', 'criar_cena', { video: dados.video, versaoLida: 1, cena: { id: 'a', tipo: 'imagens_reais' } });
  // Toda operação do programa, pelos dois lados. As que apagam ficam de fora desta volta.
  for (const o of OPERACOES.filter((x) => !['apagar_chave', 'apagar_video', 'salvar_chave'].includes(x.nome))) {
    for (const autor of ['pessoa', 'ia'] as const) {
      await pedir(autor, o.nome, { video: dados.video });
      await pedir(autor, o.nome, {});
    }
  }
  await pedir('pessoa', 'buscar_imagens', { video: dados.video, texto: 'rio' });
  await p.fila.encerrar();
  const trabalhos = JSON.stringify(p.fila.listar());

  const formas = ['utf8', 'base64', 'hex', 'utf16le'].map((f) => (f === 'utf8' ? CHAVE : f === 'utf16le' ? Buffer.from(CHAVE, 'utf16le').toString('latin1') : Buffer.from(CHAVE).toString(f as 'hex').replace(/=+$/, '')));
  const semChave = (onde: string, texto: string) => formas.forEach((f) => assert.ok(!texto.includes(f), `a chave apareceu em ${onde}`));
  ditas.forEach((d) => semChave(`resposta: ${d.slice(0, 80)}`, d));
  semChave('trabalhos', trabalhos);
  let olhados = 0;
  for (const raiz of [p.pasta, p.guarda.raiz]) {
    for (const i of await readdir(raiz, { recursive: true, withFileTypes: true })) {
      if (!i.isFile()) continue;
      semChave(i.name, await readFile(join(i.parentPath, i.name), 'latin1'));
      olhados++;
    }
  }
  assert.ok(olhados >= 5 && ditas.some((d) => d.includes('event: configuracoes')), 'o teste olhou mesmo os arquivos e os avisos');
  assert.equal(await p.ajustes.chave('pexels'), CHAVE, 'e a chave continua lá, inteira');
  await s.fechar();
  await leitor;
});

test('traz a chave antiga do arquivo e do ambiente uma vez, e tira a cópia aberta', async (t) => {
  const pasta = await pastaTemporaria(t);
  const imagens = join(pasta, 'imagens');
  await mkdir(imagens);
  await writeFile(join(imagens, 'config.json'), JSON.stringify({ pexelsChave: CHAVE, aceitarCompartilhaIgual: true }));
  const a = ajustesDeTeste(join(pasta, 'a'));
  await a.trazerAntigas(imagens);
  assert.equal(await a.chave('pexels'), CHAVE);
  assert.equal((await a.ler()).preferencias.aceitarCompartilhaIgual, true);
  assert.ok(!(await readFile(join(imagens, 'config.json'), 'utf8')).includes(CHAVE));

  const ambiente = { PEXELS_API_KEY: CHAVE };
  const b = ajustesDeTeste(join(pasta, 'b'), ambiente);
  await b.trazerAntigas(imagens);
  assert.equal(await b.chave('pexels'), CHAVE);
  await b.apagarChave('pexels');
  await b.trazerAntigas(imagens);
  assert.equal(await b.chave('pexels'), null, 'apagada pela pessoa, não volta sozinha');

  // Sem a proteção do Windows, nada é guardado nem tirado do lugar.
  await writeFile(join(imagens, 'config.json'), JSON.stringify({ pexelsChave: CHAVE }));
  const c = ajustesDeTeste(join(pasta, 'c'), ambiente, { ...cofreDoWindows, disponivel: false });
  await c.trazerAntigas(imagens);
  assert.ok((await readFile(join(imagens, 'config.json'), 'utf8')).includes(CHAVE));
  assert.equal(await c.chave('pexels'), CHAVE, 'vale a do ambiente');
});

test('preferências estragadas: vale a cópia, o arquivo ruim é guardado e a pessoa é avisada', async (t) => {
  const p = await comConexoes(t);
  const pasta = join(p.pasta, 'ajustes');
  await p.pessoa('mudar_padroes', { duracao: 90 });
  await p.pessoa('salvar_chave', { conexao: 'pexels', chave: CHAVE });
  await writeFile(join(pasta, 'ajustes.json'), '{"padroes":{"dura');

  const reaberto = ajustesDeTeste(pasta);
  assert.deepEqual(reaberto.avisos, []);
  assert.equal((await reaberto.ler()).padroes.duracao, 90, 'nada se perdeu');
  assert.match(reaberto.avisos.join(), /preferências estava estragado\. Vale a cópia/);
  await reaberto.mudar((g) => (g.padroes.formato = 'em_pe'));
  assert.deepEqual([(await reaberto.ler()).padroes.duracao, (await reaberto.ler()).padroes.formato], [90, 'em_pe']);
  const guardado = (await readdir(pasta)).find((f) => f.startsWith('ajustes.estragado-')) ?? assert.fail('o arquivo ruim sumiu');
  assert.equal(await readFile(join(pasta, guardado), 'utf8'), '{"padroes":{"dura');

  // Sem cópia boa, voltam os padrões, mas com aviso. Na tela, o aviso chega por ler_configuracoes.
  for (const f of ['ajustes.json', 'ajustes.copia.json']) await writeFile(join(pasta, f), 'x');
  const { dados } = await p.pessoa('ler_configuracoes');
  assert.match((dados['avisos'] as string[]).join(), /não havia cópia boa/);

  // Chaves: a cópia também salva, e chave apagada não fica em arquivo nenhum.
  await writeFile(join(pasta, 'chaves.json'), 'x');
  const outro = ajustesDeTeste(pasta);
  assert.equal(await outro.chave('pexels'), CHAVE);
  await outro.apagarChave('pexels');
  for (const f of (await readdir(pasta)).filter((x) => x.startsWith('chaves'))) assert.equal((await readFile(join(pasta, f), 'utf8')).trim(), '{}', f);
});

test('preferências e padrões valem para o vídeo novo; o que é pedido na hora vence', async (t) => {
  const p = await comConexoes(t);
  await p.ia('mudar_padroes', { tipo: 'historia_animada', formato: 'em_pe', duracao: 20, estilo: 'cartaz' });
  await p.ia('mudar_preferencias', { vozPadrao: 'animada' });
  await assert.rejects(p.ia('mudar_preferencias', { vozPadrao: 'nenhuma' }), recusa('nao_encontrado'));
  const criar = async (nome: string, mais: Record<string, unknown>) => p.guarda.ler((await p.ia(nome, mais)).dados['video'] as string);
  const novo = await criar('criar_do_tema', { tema: 'O mar' });
  assert.deepEqual([novo.tipo, novo.formato, novo.duracaoAlvo, novo.visual.estilo, novo.personagens[0]?.voz.id], ['historia_animada', 'em_pe', 20, 'cartaz', 'animada']);
  const outro = await criar('criar_video', { titulo: 'x', formato: 'quadrado' });
  assert.deepEqual([outro.formato, outro.tipo], ['quadrado', 'historia_animada']);
  assert.equal((await p.ia('estado_do_programa')).dados['pasta'], undefined, 'o caminho não vai para a IA');
  assert.equal((await p.pessoa('estado_do_programa')).dados['pasta'], p.guarda.raiz);
});

test('a proteção do Windows fecha e abre a chave de verdade', { skip: process.platform !== 'win32' && 'só no Windows' }, async () => {
  const fechada = await cofreDoWindows.fechar(CHAVE);
  assert.ok(!Buffer.from(fechada, 'base64').toString('latin1').includes(CHAVE));
  assert.equal(await cofreDoWindows.abrir(fechada), CHAVE);
  await assert.rejects(cofreDoWindows.abrir(Buffer.from('outra coisa').toString('base64')), /proteção do Windows não respondeu/);
});
