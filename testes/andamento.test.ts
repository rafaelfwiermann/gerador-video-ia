import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Trabalho } from '../programa/fila.ts';
import { montarHtml } from '../programa/montagem/html.ts';
import { encaixesDeTeste, programaDeTeste, recusa } from './apoio.ts';

type Peca = { tipo: string; cena: string; fala: string | null; estado: string; temAntiga: boolean; erro: string | null; faltaSegundos: number | null };

/** Três cenas animadas com voz. O motor falha nas cenas de `quebrar` e espera por `segurar`. */
async function comTres(t: Parameters<typeof programaDeTeste>[0]) {
  t.mock.method(console, 'error', () => {});
  const motor = { quebrar: new Set<string>(), segurar: null as Promise<void> | null, desenhou: 0, gravou: 0 };
  const base = encaixesDeTeste();
  const p = await programaDeTeste(t, {
    ...base,
    voz: { ...base.voz, gravar: (...a) => (motor.gravou++, base.voz.gravar(...a)) },
    motor3d: {
      ...base.motor3d,
      async animar(pedido, ctx) {
        motor.desenhou++;
        await motor.segurar;
        // Cada cena termina dizendo o próprio nome.
        const cena = pedido.falas[0]?.palavras.at(-1)?.texto.replace('.', '') ?? '';
        if (motor.quebrar.has(cena)) throw new Error(`não achei ${cena}`);
        return base.motor3d.animar(pedido, ctx);
      },
    },
  });
  const video = (await p.ia('criar_video', { titulo: 'Vila', tipo: 'historia_animada' })).dados['video'] as string;
  const pedir = async (nome: string, mais: Record<string, unknown> = {}) => p.pessoa(nome, { video, versaoLida: (await p.guarda.ler(video)).versao, ...mais });
  for (const id of ['a', 'b', 'c']) {
    await pedir('criar_cena', { cena: { id, tipo: 'historia_animada', falas: [{ id: `f${id}`, personagem: 'narrador', texto: `Esta é a cena ${id}.` }], animacao: { lugar: id } } });
  }
  const andamento = async () => (await p.ia('andamento', { video })).dados as { pecas: Peca[]; faltaSegundos: number | null };
  const estados = async () => (await andamento()).pecas.map((x) => `${x.tipo} ${x.cena} ${x.estado}`);
  const produzir = async () => p.fila.esperar(((await p.pessoa('produzir', { video })).dados['trabalho'] as Trabalho).id, 20_000);
  return { ...p, video, pedir, motor, andamento, estados, produzir, ler: () => p.guarda.ler(video) };
}

test('andamento mostra o que falta, o que está sendo feito e por que falhou; uma falha não para o resto', async (t) => {
  const p = await comTres(t);
  assert.deepEqual(await p.estados(), ['voz a falta', 'voz b falta', 'voz c falta', 'desenho a falta', 'desenho b falta', 'desenho c falta']);
  p.motor.quebrar.add('b');
  const fim = await p.produzir();
  assert.equal(fim.estado, 'falhou');
  assert.match(fim.erro ?? '', /1 de 3 cena\(s\) falharam\. não achei b/);
  assert.deepEqual(await p.estados(), ['desenho b falhou']);
  assert.equal((await p.andamento()).pecas[0]?.erro, 'não achei b');

  p.motor.quebrar.clear();
  assert.equal((await p.produzir()).estado, 'pronto');
  assert.deepEqual(await p.andamento().then(({ pecas, faltaSegundos }) => [pecas, faltaSegundos]), [[], null]);
  assert.equal(p.motor.desenhou, 4, 'só a que falhou foi refeita');

  const porta = Promise.withResolvers<void>();
  p.motor.segurar = porta.promise;
  await p.pedir('mudar_cenario', { hora: 'noite' });
  const vai = p.produzir();
  while (p.motor.desenhou < 5) await new Promise((ok) => setTimeout(ok, 5));
  const { pecas, faltaSegundos } = await p.andamento();
  assert.deepEqual(pecas.map((x) => [x.estado, x.temAntiga]), [['fazendo', true], ['na_fila', true], ['na_fila', true]]);
  assert.ok(faltaSegundos !== null && faltaSegundos >= 3);
  porta.resolve();
  assert.equal((await vai).estado, 'pronto');
});

test('motor quebrado para depois de três falhas seguidas, em vez de insistir no vídeo inteiro', async (t) => {
  const p = await comTres(t);
  for (let n = 0; n < 2; n++) await p.pedir('duplicar_cena', { cena: 'a' });
  p.motor.quebrar = new Set(['a', 'b', 'c']);
  assert.equal((await p.produzir()).estado, 'falhou');
  assert.equal(p.motor.desenhou, 3);
});

test('voltar a um ponto traz o vídeo inteiro, com voz e desenho, e se desfaz', async (t) => {
  const p = await comTres(t);
  await p.produzir();
  const bom = await p.ler();
  await p.pedir('ajustar_video', { titulo: 'Outro' });
  await p.pedir('apagar_cena', { cena: 'b' });
  await p.pedir('alterar_cena', { cena: 'a', ajustes: [{ id: 'fa', texto: 'Mudou tudo aqui.' }] });
  await p.pedir('mover_cena', { cena: 'c', posicao: 1 });
  await p.produzir();
  const ruim = await p.ler();
  await p.pedir('voltar_para', { mudanca: bom.versao });
  const voltou = await p.ler();
  assert.deepEqual({ ...voltou, versao: 0 }, { ...bom, versao: 0 });
  assert.deepEqual((await p.andamento()).pecas, []);
  await p.pedir('desfazer', { mudanca: voltou.versao });
  assert.deepEqual({ ...(await p.ler()), versao: 0 }, { ...ruim, versao: 0 });
  await assert.rejects(p.pedir('voltar_para', { mudanca: 999 }), recusa('invalido'));
  await assert.rejects(p.pessoa('voltar_para', { video: p.video, versaoLida: 1, mudanca: 1 }), recusa('versao_velha'));
});

test('regravar grava de novo sem mudar o texto e derruba a aprovação da voz; ouvir não mexe em nada', async (t) => {
  const p = await comTres(t);
  await p.produzir();
  assert.equal(p.motor.gravou, 3);
  const antes = await p.ler();
  const { trabalho } = (await p.pessoa('regravar_fala', { video: p.video, fala: 'fb' })).dados as { trabalho: Trabalho };
  assert.equal((await p.fila.esperar(trabalho.id, 10_000)).resultado?.['gravadas'], 1);
  assert.equal(p.motor.gravou, 4);
  await assert.rejects(p.pessoa('regravar_fala', { video: p.video, fala: 'zz' }), recusa('nao_encontrado'));
  const { som, duracao } = (await p.pessoa('ouvir_voz', { voz: 'calma' })).dados as { som: string; duracao: number };
  assert.ok(Buffer.from(som, 'base64').toString('latin1', 0, 4) === 'RIFF' && duracao > 1);
  assert.deepEqual((await p.ler()).cenas, antes.cenas);
  await assert.rejects(p.pessoa('ouvir_voz', { voz: 'zz' }), recusa('nao_encontrado'));
});

test('zoom da foto aproxima em volta do foco', async (t) => {
  const p = await programaDeTeste(t);
  const video = (await p.ia('criar_exemplo', { qual: 'de_onde_vem_a_chuva' })).dados['video'] as string;
  assert.doesNotMatch(montarHtml(await p.guarda.ler(video)).html, /scale:/);
  await p.ia('alterar_cena', { video, versaoLida: 2, cena: 'mar-aberto', ajustes: [{ id: 'foto-1', zoom: 1.5, foco: { x: 20, y: 70 } }] });
  assert.match(montarHtml(await p.guarda.ler(video)).html, /object-position:20% 70%;scale:1\.5;transform-origin:20% 70%/);
});
