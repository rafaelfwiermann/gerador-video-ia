import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import * as z from 'zod';
import { vozDeMentira } from '../programa/encaixes/mentira.ts';
import type { PedidoDeAnimacao } from '../programa/encaixes/tipos.ts';
import { linhaDoTempo } from '../programa/modelo/tempo.ts';
import { operacoesPara, OPERACOES } from '../programa/operacoes/index.ts';
import { encaixesDeTeste, programaDeTeste, recusa } from './apoio.ts';

type Teste = Awaited<ReturnType<typeof programaDeTeste>>;

/** Uma cena de cada tipo, criada só pelas operações que a IA usa. */
async function criarMisturado(p: Teste) {
  const { dados } = await p.ia('criar_video', { titulo: 'O sino da padaria', tipo: 'historia_animada' });
  const video = dados['video'] as string;
  await p.ia('salvar_roteiro', {
    video,
    versaoLida: 1,
    personagens: [{ id: 'joao', nome: 'João', papel: 'personagem', voz: { id: 'animada' }, aparencia: 'padeiro' }],
    cenas: [
      { id: 'vila', falas: [{ id: 'f1', personagem: 'narrador', texto: 'João toca o sino da padaria.' }] },
      { id: 'foto', tipo: 'imagens_reais', falas: [{ id: 'f2', personagem: 'joao', texto: 'O sino responde!' }] },
    ],
  });
  await p.ia('alterar_cena', {
    video,
    versaoLida: 2,
    cena: 'vila',
    cenario: 'vila na neve',
    acoes: [{ id: 'a1', personagem: 'joao', acao: 'toca o sino', entra: { em: 'palavra', fala: 'f1', palavra: 'sino' } }],
    camera: [{ id: 'k1', plano: 'geral' }],
  });
  await p.ia('alterar_cena', {
    video,
    versaoLida: 3,
    cena: 'foto',
    elementos: [{ id: 't1', tipo: 'texto', papel: 'frase', texto: 'O sino', entra: { em: 'palavra', fala: 'f2', palavra: 'sino' } }],
  });
  return video;
}

test('do zero ao vídeo aprovado; o MP4 é recusado sem a pessoa e a IA não aprova por ela', async (t) => {
  const p = await programaDeTeste(t);
  const video = await criarMisturado(p);
  await assert.rejects(p.ia('gerar', { video, oQue: 'animacoes' }), recusa('invalido', /voz/));
  await p.gerar(video, 'vozes');
  await p.gerar(video, 'animacoes');
  await assert.rejects(p.ia('gerar', { video, oQue: 'mp4' }), recusa('sem_aprovacao'));
  await assert.rejects(p.pessoa('gerar', { video, oQue: 'mp4' }), recusa('sem_aprovacao'));

  const versao = (await p.guarda.ler(video)).versao;
  await assert.rejects(p.ia('aprovar', { video, versaoLida: versao, oQue: 'video' }), recusa('nao_permitido'));
  assert.ok(!operacoesPara('ia').some((o) => ['aprovar', 'apagar_video', 'retirar_aprovacao'].includes(o.nome)));
  await assert.rejects(p.pessoa('aprovar', { video, versaoLida: versao - 1, oQue: 'video' }), recusa('versao_velha'));
  await p.pessoa('aprovar', { video, versaoLida: versao, oQue: 'video' });

  const aprovado = async () => ((await p.ia('ler_video', { video })).dados['aprovado'] as { video: string | null }).video !== null;
  assert.ok(await aprovado());
  await p.ia('ajustar_video', { video, versaoLida: versao, titulo: 'Outro título' });
  assert.ok(!(await aprovado()), 'mudou, caiu a aprovação');
  await assert.rejects(p.ia('gerar', { video, oQue: 'mp4' }), recusa('sem_aprovacao'));
  await p.ia('desfazer', { video, versaoLida: versao + 1, mudanca: versao + 1 });
  assert.ok(await aprovado(), 'voltou ao mesmo conteúdo que a pessoa viu');
  await p.pessoa('retirar_aprovacao', { video, oQue: 'video' });
  await assert.rejects(p.ia('gerar', { video, oQue: 'mp4' }), recusa('sem_aprovacao'));
});

test('voz e animação de teste não podem ser aprovadas como vídeo final', async (t) => {
  const p = await programaDeTeste(t, encaixesDeTeste({ voz: vozDeMentira }));
  const video = await criarMisturado(p);
  await p.gerar(video, 'vozes');
  await p.gerar(video, 'animacoes');
  const { versao } = await p.guarda.ler(video);
  await assert.rejects(p.pessoa('aprovar', { video, versaoLida: versao, oQue: 'video' }), recusa('invalido', /voz ainda é a de teste/));
  await p.pessoa('aprovar', { video, versaoLida: versao, oQue: 'voz' });
});

test('trocar a voz muda os instantes, refaz só o necessário e a ação continua na palavra', async (t) => {
  const pedidos: PedidoDeAnimacao[] = [];
  const base = encaixesDeTeste();
  let gravadas = 0;
  const p = await programaDeTeste(t, {
    ...base,
    voz: { ...base.voz, gravar: (...a) => (gravadas++, base.voz.gravar(...a)) },
    motor3d: { ...base.motor3d, animar: (pedido, ctx) => (pedidos.push(pedido), base.motor3d.animar(pedido, ctx)) },
  });
  const video = await criarMisturado(p);
  await p.gerar(video, 'vozes');
  await p.gerar(video, 'animacoes');
  assert.equal(gravadas, 2);
  const conferir = (pedido: PedidoDeAnimacao | undefined) => {
    const sino = pedido?.falas[0]?.palavras.find((w) => w.texto === 'sino');
    assert.ok(sino);
    assert.equal(pedido?.acoes[0]?.entra, sino.inicio);
    return sino.inicio;
  };
  const antes = conferir(pedidos[0]);

  // Mudar a cena de lugar não pede animação de novo.
  await p.ia('mover_cena', { video, versaoLida: 6, cena: 'vila', posicao: 2 });
  await assert.rejects(p.ia('gerar', { video, oQue: 'animacoes' }), recusa('invalido', /Não há animação/));

  const narrador = { id: 'narrador', nome: 'Narrador', papel: 'narrador', voz: { id: 'calma', velocidade: 0.6 } };
  await p.pessoa('ajustar_video', { video, versaoLida: 7, personagens: [narrador] });
  await p.gerar(video, 'vozes');
  assert.equal(gravadas, 3, 'só a fala do narrador');
  await p.gerar(video, 'animacoes');
  assert.ok(conferir(pedidos[1]) > antes * 1.3);
});

test('fala que muda durante a gravação não recebe a voz antiga', async (t) => {
  const base = encaixesDeTeste();
  const porta = Promise.withResolvers<void>();
  const comecou = Promise.withResolvers<void>();
  const p = await programaDeTeste(t, {
    ...base,
    voz: {
      ...base.voz,
      async gravar(...a) {
        comecou.resolve();
        await porta.promise;
        return base.voz.gravar(...a);
      },
    },
  });
  const video = await criarMisturado(p);
  const trabalho = p.gerar(video, 'vozes');
  await comecou.promise;
  // O programa continua respondendo durante o trabalho.
  await p.pessoa('alterar_cena', { video, versaoLida: 4, cena: 'vila', ajustes: [{ id: 'f1', texto: 'João perdeu o sino.' }] });
  porta.resolve();
  assert.deepEqual((await trabalho).resultado?.['mudaramNoMeio'], 1);
  const cenas = linhaDoTempo(await p.guarda.ler(video)).cenas;
  assert.deepEqual(cenas.map((c) => c.falas[0]?.medida), [false, true]);
});

test('só entra arquivo da pasta entrada/ do vídeo, e licença desconhecida trava o MP4', async (t) => {
  const p = await programaDeTeste(t);
  const video = await criarMisturado(p);
  const pasta = p.guarda.pasta(video);
  await writeFile(join(p.guarda.raiz, 'segredo.jpg'), 'x');
  const licenca = { nome: '?', uso: 'desconhecido', autor: '', fonte: '' };
  const pedir = (arquivo: string) => p.ia('adicionar_midia', { video, versaoLida: 4, arquivo, id: 'm1', nome: 'Foto', licenca });
  for (const ruim of ['../segredo.jpg', 'entrada/../../segredo.jpg', 'C:/Windows/win.ini', 'video.json', 'historico/000001.json']) {
    await assert.rejects(pedir(ruim), recusa('fora_da_pasta'), ruim);
  }
  await assert.rejects(pedir('entrada/nada.jpg'), recusa('nao_encontrado'));
  await mkdir(join(pasta, 'entrada'), { recursive: true });
  await writeFile(join(pasta, 'entrada', 'falsa.jpg'), '<script>alert(1)</script>');
  await assert.rejects(pedir('entrada/falsa.jpg'), recusa('invalido', /tipo de arquivo/));
  await writeFile(join(pasta, 'entrada', 'foto.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array<number>(20).fill(1)]));
  await pedir('entrada/foto.jpg');
  await p.ia('alterar_cena', { video, versaoLida: 5, cena: 'foto', elementos: [{ id: 'e1', tipo: 'foto', midia: 'm1' }] });
  const codigos = async () => ((await p.ia('verificar', { video })).dados['problemas'] as { codigo: string }[]).map((x) => x.codigo);
  assert.ok((await codigos()).includes('sem_licenca'));
  const { arquivo } = (await p.guarda.ler(video)).midias[0] ?? assert.fail();
  await writeFile(join(pasta, arquivo), 'trocado por fora');
  assert.ok((await codigos()).includes('arquivo_trocado'));
});

test('buscar e usar imagem guarda a licença', async (t) => {
  const p = await programaDeTeste(t);
  const video = await criarMisturado(p);
  const { dados } = await p.ia('buscar_imagens', { video, texto: 'padaria', quantos: 2 });
  const [primeira] = dados['imagens'] as { imagem: string }[];
  await p.ia('usar_imagem', { video, versaoLida: 4, imagem: primeira?.imagem, id: 'm1' });
  const midia = (await p.guarda.ler(video)).midias[0];
  assert.equal(midia?.licenca.uso, 'proprio');
  assert.equal((await readFile(join(p.guarda.pasta(video), midia?.arquivo ?? ''))).toString('latin1', 1, 4), 'PNG');
});

test('dividir, duplicar e apagar cena levam as peças certas e se desfazem', async (t) => {
  const p = await programaDeTeste(t);
  const video = await criarMisturado(p);
  await p.ia('alterar_cena', {
    video,
    versaoLida: 4,
    cena: 'vila',
    acoes: [{ id: 'a2', acao: 'cheira o pão', entra: { em: 'palavra', fala: 'f1', palavra: 'padaria' } }],
  });
  const original = await p.guarda.ler(video);
  const nova = (await p.pessoa('dividir_cena', { video, versaoLida: 5, cena: 'vila', fala: 'f1', palavra: 'da' })).dados['cenaNova'];
  const dividido = await p.guarda.ler(video);
  const acoes = (id: unknown) => {
    const c = dividido.cenas.find((x) => x.id === id);
    return c?.tipo === 'historia_animada' ? [c.falas.map((f) => f.texto), c.animacao.acoes.map((a) => a.id)] : assert.fail();
  };
  assert.deepEqual(acoes('vila'), [['João toca o sino'], ['a1']]);
  assert.deepEqual(acoes(nova), [['da padaria.'], ['a2']]);
  assert.ok(linhaDoTempo(dividido).cenas.every((c) => c.pecas.every((x) => !x.perdida)));

  await p.ia('duplicar_cena', { video, versaoLida: 6, cena: 'foto' });
  await p.ia('apagar_cena', { video, versaoLida: 7, cena: 'vila' });
  assert.equal((await p.guarda.ler(video)).cenas.length, 3);
  for (const [mudanca, versaoLida] of [[8, 8], [7, 9], [6, 10]]) await p.pessoa('desfazer', { video, versaoLida, mudanca });
  assert.deepEqual({ ...(await p.guarda.ler(video)), versao: 0 }, { ...original, versao: 0 });
});

test('entrada errada é explicada; ninguém escreve campo do programa', async (t) => {
  const p = await programaDeTeste(t);
  const video = await criarMisturado(p);
  const alterar = (mais: Record<string, unknown>) => p.ia('alterar_cena', { video, versaoLida: 4, cena: 'foto', ...mais });
  await assert.rejects(alterar({ segundos: 3 }), recusa('invalido', /segundos/));
  await assert.rejects(alterar({ ajustes: [{ id: 'f2', gravacao: null }] }), recusa('invalido', /gravacao/));
  await assert.rejects(alterar({ ajustes: [{ id: 'zz', texto: 'x' }] }), recusa('nao_encontrado', /zz/));
  await assert.rejects(alterar({ ajustes: [{ id: 't1', entra: 2.5 }] }), recusa('invalido'));
  await assert.rejects(alterar({ cenario: 'x' }), recusa('invalido', /história animada/));
  await assert.rejects(alterar({ elementos: [{ id: 'h', tipo: 'html', codigo: '<script></script>' }] }), recusa('invalido', /script/));
  await assert.rejects(p.ia('prender', { video, versaoLida: 4, cena: 'foto', peca: 't1', em: { em: 'palavra', fala: 'f2', palavra: 'neve' } }), recusa('invalido', /não diz "neve"/));
  await assert.rejects(p.ia('nada'), recusa('nao_encontrado'));
  await assert.rejects(p.ia('ler_video', { video: '../x' }), recusa('nao_encontrado'));
  assert.equal((await p.guarda.ler(video)).versao, 4);
});

test('toda operação se explica e vira esquema para a IA', () => {
  assert.equal(new Set(OPERACOES.map((o) => o.nome)).size, OPERACOES.length);
  for (const o of OPERACOES) {
    assert.ok(o.descricao.length > 20, o.nome);
    assert.equal(z.toJSONSchema(o.entrada, { io: 'input' }).type, 'object', o.nome);
  }
});

test('com a aprovação o MP4 sai; se o vídeo mudar enquanto espera na fila, não sai', async (t) => {
  t.mock.method(console, 'error', () => {});
  const montagens: string[] = [];
  const exportador = {
    nome: 'MP4 de teste',
    deMentira: false,
    async exportar({ montagem }: { montagem: string }, ctx: { pasta: string }) {
      montagens.push(await readFile(join(montagem, 'index.html'), 'utf8'));
      const arquivo = join(ctx.pasta, 'final.mp4');
      await writeFile(arquivo, 'mp4');
      return { arquivo };
    },
  };
  const p = await programaDeTeste(t, encaixesDeTeste({ exportador }));
  const video = await criarMisturado(p);
  await p.gerar(video, 'vozes');
  await p.gerar(video, 'animacoes');
  const { versao } = await p.guarda.ler(video);
  await assert.rejects(p.gerar(video, 'mp4'), recusa('sem_aprovacao'));
  await p.pessoa('aprovar', { video, versaoLida: versao, oQue: 'video' });

  const porta = Promise.withResolvers<void>();
  p.fila.adicionar({ video, tipo: 'outro', faixa: 'pesada' }, async () => (await porta.promise, {}));
  const atrasado = p.gerar(video, 'mp4');
  const falhou = assert.rejects(atrasado, /aprovar esta versão/);
  await p.ia('ajustar_video', { video, versaoLida: versao, titulo: 'Mudou na fila' });
  porta.resolve();
  await falhou;
  assert.equal(montagens.length, 0);

  await p.ia('desfazer', { video, versaoLida: versao + 1, mudanca: versao + 1 });
  const fim = await p.gerar(video, 'mp4');
  assert.equal(await readFile(join(p.guarda.pasta(video), String(fim.resultado?.['arquivo'])), 'utf8'), 'mp4');
  const [html = ''] = montagens;
  for (const parte of ['x-bloco-vila', 'x-voz-f1', 'x-voz-f2', 'x-t1', 'x-legenda-0', "default-src 'none'"]) assert.ok(html.includes(parte), parte);
});
