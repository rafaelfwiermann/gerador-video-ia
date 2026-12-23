import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ambienteDoEscritor, argumentosDoEscritor } from '../programa/encaixes/escritor-claude.ts';
import { escritorDeMentira } from '../programa/encaixes/mentira.ts';
import type { PedidoDeRoteiro } from '../programa/encaixes/tipos.ts';
import type { Trabalho } from '../programa/fila.ts';
import { linhaDoTempo } from '../programa/modelo/tempo.ts';
import { encaixesDeTeste, programaDeTeste, recusa } from './apoio.ts';

type Teste = Awaited<ReturnType<typeof programaDeTeste>>;
const esperar = async (p: Teste, dados: Record<string, unknown>) => p.fila.esperar((dados['trabalho'] as Trabalho).id, 20_000);
const codigos = async (p: Teste, video: string) => ((await p.ia('verificar', { video })).dados['problemas'] as { codigo: string }[]).map((x) => x.codigo);

test('um clique: tema vira roteiro, a pessoa aprova, e vozes e fotos ficam prontas sozinhas', async (t) => {
  const p = await programaDeTeste(t);
  const { dados } = await p.pessoa('criar_do_tema', { tema: 'De onde vem a chuva', tipo: 'imagens_reais', duracao: 45, narrador: 'animada' });
  const video = dados['video'] as string;
  assert.equal((await esperar(p, dados)).estado, 'pronto');
  let v = await p.guarda.ler(video);
  const { duracao } = linhaDoTempo(v);
  assert.ok(Math.abs(duracao - 45) < 20, `${duracao} s para 45 pedidos`);
  assert.equal(v.titulo, 'Teste: De onde vem a chuva');
  assert.equal(v.personagens[0]?.voz.id, 'animada');
  assert.ok(v.cenas.every((c) => c.falas.every((f) => f.gravacao === null)), 'nada é gravado antes do OK');
  const [texto] = v.cenas[0]?.elementos ?? [];
  assert.ok(texto?.entra.em === 'palavra' && texto.entra.palavra === 'tema', 'o texto entra preso à palavra');

  await assert.rejects(p.ia('aprovar', { video, versaoLida: v.versao, oQue: 'roteiro' }), recusa('nao_permitido'));
  const ok = await p.pessoa('aprovar', { video, versaoLida: v.versao, oQue: 'roteiro' });
  const fim = await esperar(p, ok.dados);
  assert.equal(fim.estado, 'pronto', fim.erro ?? '');
  v = await p.guarda.ler(video);
  assert.ok(v.cenas.every((c) => c.elementos[0]?.tipo === 'foto' && c.falas.every((f) => f.gravacao)));
  assert.equal(new Set(v.midias.map((m) => m.sha256)).size, v.cenas.length, 'uma foto diferente por cena');
  assert.ok(v.midias.every((m) => m.licenca.nome));
  assert.deepEqual((await codigos(p, video)).filter((c) => c !== 'sem_legenda'), []);
  await assert.rejects(p.ia('gerar', { video, oQue: 'mp4' }), recusa('sem_aprovacao'));
  const { aprovado } = (await p.ia('ler_video', { video })).dados as { aprovado: { roteiro: string | null } };
  assert.ok(aprovado.roteiro, 'gravar a voz não derruba o OK do roteiro');
});

test('história animada segue sem parar quando a pessoa pede, com elenco e ações presas às palavras', async (t) => {
  const p = await programaDeTeste(t);
  const { dados } = await p.ia('criar_do_tema', { tema: 'O sino que sumiu', tipo: 'historia_animada', duracao: 20, conferirRoteiro: false });
  const video = dados['video'] as string;
  const roteiro = await esperar(p, dados);
  await p.fila.esperar(String(roteiro.resultado?.['trabalhoSeguinte']), 20_000);
  const v = await p.guarda.ler(video);
  const lia = v.personagens.find((x) => x.nome === 'Lia');
  assert.deepEqual([lia?.roupa, lia?.cor, lia?.papel], ['vestido', '#b5532a', 'personagem']);
  assert.notEqual(lia?.voz.id, v.personagens[0]?.voz.id, 'cada um com a sua voz');
  const [cena] = v.cenas;
  assert.ok(cena?.tipo === 'historia_animada' && cena.animacao.bloco && cena.animacao.lugar === 'vila');
  assert.equal(cena.animacao.acoes[0]?.personagem, lia?.id);
  assert.deepEqual(await codigos(p, video), []);
});

test('reescrever: leva o pedido e o roteiro de hoje, troca as cenas e se desfaz; edição no meio vale mais', async (t) => {
  const pedidos: PedidoDeRoteiro[] = [];
  let porta: Promise<void> | null = null;
  const escritor = {
    ...escritorDeMentira,
    async escrever(...[pedido, ctx]: Parameters<typeof escritorDeMentira.escrever>) {
      pedidos.push(pedido);
      await porta;
      return escritorDeMentira.escrever(pedido, ctx);
    },
  };
  const p = await programaDeTeste(t, encaixesDeTeste({ escritor }));
  const { dados } = await p.pessoa('criar_do_tema', { tema: 'O mar', tipo: 'imagens_reais', duracao: 20 });
  const video = dados['video'] as string;
  await esperar(p, dados);
  const antes = await p.guarda.ler(video);
  await esperar(p, (await p.pessoa('reescrever_roteiro', { video, versaoLida: antes.versao, pedido: 'mais curto', duracao: 15 })).dados);
  assert.equal(pedidos[1]?.mudar, 'mais curto');
  assert.match(pedidos[1]?.anterior ?? '', /Narrador: Esta é a cena/);
  const depois = await p.guarda.ler(video);
  assert.ok(depois.cenas.length < antes.cenas.length);
  await p.pessoa('desfazer', { video, versaoLida: depois.versao, mudanca: depois.versao });
  assert.deepEqual((await p.guarda.ler(video)).cenas, antes.cenas);

  // A voz que fica pronta no meio não é edição de ninguém: o roteiro novo entra.
  const comVoz = Promise.withResolvers<void>();
  porta = comVoz.promise;
  const outro = await p.pessoa('reescrever_roteiro', { video, versaoLida: (await p.guarda.ler(video)).versao, pedido: 'com voz no meio' });
  await p.gerar(video, 'vozes');
  comVoz.resolve();
  const entrou = await esperar(p, outro.dados);
  assert.equal(entrou.estado, 'pronto', entrou.erro ?? '');
  await p.pessoa('desfazer', { video, versaoLida: (await p.guarda.ler(video)).versao, mudanca: (await p.guarda.ler(video)).versao });

  t.mock.method(console, 'error', () => {});
  const solta = Promise.withResolvers<void>();
  porta = solta.promise;
  const { versao } = await p.guarda.ler(video);
  const pedido = await p.pessoa('reescrever_roteiro', { video, versaoLida: versao });
  await assert.rejects(p.pessoa('reescrever_roteiro', { video, versaoLida: versao }), recusa('invalido', /já está sendo escrito/));
  await p.pessoa('apagar_cena', { video, versaoLida: versao, cena: antes.cenas[0]?.id });
  solta.resolve();
  const fim = await esperar(p, pedido.dados);
  assert.deepEqual([fim.estado, /foram mudadas/.test(fim.erro ?? '')], ['falhou', true]);
  assert.equal((await p.guarda.ler(video)).cenas.length, antes.cenas.length - 1);
});

test('foto que não se acha não derruba o resto e fica apontada', async (t) => {
  t.mock.method(console, 'error', () => {});
  const base = encaixesDeTeste();
  let buscas = 0;
  const imagens = { ...base.imagens, buscar: (...a: Parameters<typeof base.imagens.buscar>) => (++buscas === 1 ? Promise.reject(new Error('sem internet')) : base.imagens.buscar(...a)) };
  const p = await programaDeTeste(t, { ...base, imagens });
  const { dados } = await p.ia('criar_do_tema', { tema: 'O mar', tipo: 'imagens_reais', duracao: 20, conferirRoteiro: false });
  const video = dados['video'] as string;
  const fim = await p.fila.esperar(String((await esperar(p, dados)).resultado?.['trabalhoSeguinte']), 20_000);
  assert.deepEqual([fim.estado, (fim.resultado?.['semFoto'] as string[] | undefined)?.length], ['pronto', 1]);
  assert.ok((await codigos(p, video)).includes('sem_foto'));
  await esperar(p, (await p.ia('produzir', { video })).dados);
  assert.ok(!(await codigos(p, video)).includes('sem_foto'), 'pedir de novo procura só a que faltou');
});

test('duas aprovações no mesmo instante valem as duas', async (t) => {
  const p = await programaDeTeste(t);
  const { dados } = await p.pessoa('criar_do_tema', { tema: 'O mar', tipo: 'imagens_reais', duracao: 15, conferirRoteiro: false });
  const video = dados['video'] as string;
  await p.fila.esperar(String((await esperar(p, dados)).resultado?.['trabalhoSeguinte']), 20_000);
  const { versao } = await p.guarda.ler(video);
  await Promise.all(['voz', 'video'].map((oQue) => p.pessoa('aprovar', { video, versaoLida: versao, oQue })));
  const { aprovado } = (await p.ia('ler_video', { video })).dados as { aprovado: Record<string, string | null> };
  assert.ok(aprovado['voz'] && aprovado['video']);
});

test('o Claude é chamado sem ferramentas, sem ajustes da pessoa e sem chave de API', () => {
  const args = argumentosDoEscritor('historia_animada', 'sonnet');
  for (const exige of ['--print', '--tools=', '--disallowedTools=mcp__*', '--strict-mcp-config', '--safe-mode', '--restricted', '--no-session-persistence']) {
    assert.ok(args.includes(exige), exige);
  }
  assert.ok(!args.some((a) => /dangerously|allowed-?tools=.*\w\(|add-dir|--mcp-config/i.test(a) && !a.startsWith('--system-prompt')));
  // O Claude Code 2.1.354 recusa o formato 2020-12; foi visto no teste de verdade.
  assert.ok(args.at(-1)?.startsWith('--json-schema={"$schema":"http://json-schema.org/draft-07/schema#"'));
  const limpo = ambienteDoEscritor({ PATH: 'x', ANTHROPIC_API_KEY: 'a', ANTHROPIC_AUTH_TOKEN: 'b', CLAUDECODE: '1', CLAUDE_CODE_USE_BEDROCK: '1', CLAUDE_CONFIG_DIR: 'casa' });
  assert.deepEqual(limpo, { PATH: 'x', CLAUDE_CONFIG_DIR: 'casa' });
});

test('foto que falta dá um aviso só, e tirar a foto não faz ela voltar', async (t) => {
  const p = await programaDeTeste(t);
  const { dados } = await p.ia('criar_video', { titulo: 'O mar', tipo: 'imagens_reais' });
  const video = dados['video'] as string;
  await p.ia('salvar_roteiro', { video, versaoLida: 1, cenas: [{ id: 'c1', tipo: 'imagens_reais', falas: [{ id: 'f1', personagem: 'narrador', texto: 'O mar é fundo.' }] }] });
  await p.ia('alterar_cena', { video, versaoLida: 2, cena: 'c1', campos: { busca: 'sea' } });
  const daCena = async () => (await codigos(p, video)).filter((c) => c === 'sem_foto' || c === 'cena_vazia');
  assert.deepEqual(await daCena(), ['sem_foto']);

  await p.ia('alterar_cena', { video, versaoLida: 3, cena: 'c1', elementos: [{ id: 'q1', tipo: 'texto', papel: 'frase', texto: 'Mar' }] });
  assert.equal((await esperar(p, (await p.ia('produzir', { video })).dados)).estado, 'pronto');
  const antes = await p.guarda.ler(video);
  const foto = antes.cenas[0]?.elementos.find((e) => e.tipo === 'foto');
  assert.ok(foto, 'a foto entrou');
  await p.ia('alterar_cena', { video, versaoLida: antes.versao, cena: 'c1', tirar: [foto.id] });
  assert.equal((await esperar(p, (await p.ia('produzir', { video })).dados)).estado, 'pronto');
  const depois = (await p.guarda.ler(video)).cenas[0];
  assert.ok(depois?.tipo === 'imagens_reais' && depois.busca === '' && !depois.elementos.some((e) => e.tipo === 'foto'));
  assert.deepEqual(await daCena(), []);
});
