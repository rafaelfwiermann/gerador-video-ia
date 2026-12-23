import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { ErroDoPedido } from '../programa/erros.ts';
import { Fila } from '../programa/fila.ts';
import { rodar } from '../programa/processo.ts';

const pesado = { video: 'v', tipo: 'vozes', faixa: 'pesada' } as const;

test('trabalho pesado roda um por vez e o leve não espera por ele', async () => {
  const fila = new Fila();
  const ordem: string[] = [];
  const porta = Promise.withResolvers<void>();
  const a = fila.adicionar(pesado, async () => {
    await porta.promise;
    ordem.push('a');
    return {};
  });
  const b = fila.adicionar(pesado, async () => (ordem.push('b'), {}));
  const leve = fila.adicionar({ ...pesado, faixa: 'leve' }, async () => (ordem.push('leve'), {}));
  assert.equal((await fila.esperar(leve.id, 2000)).estado, 'pronto');
  assert.equal(fila.ver(b.id).estado, 'esperando');
  porta.resolve();
  await fila.esperar(b.id, 2000);
  assert.equal(fila.ver(a.id).estado, 'pronto');
  assert.deepEqual(ordem, ['leve', 'a', 'b']);
});

test('cancelar para o programa de fora, limpa a pasta e libera a fila', async () => {
  const fila = new Fila();
  const comecou = Promise.withResolvers<string>();
  const longo = fila.adicionar(pesado, async (ctx) => {
    comecou.resolve(ctx.pasta);
    await rodar(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { pasta: ctx.pasta, sinal: ctx.sinal });
    return {};
  });
  const naFila = fila.adicionar(pesado, async () => ({}));
  const depois = fila.adicionar(pesado, async () => ({ ok: true }));
  const pasta = await comecou.promise;
  await esperar(150);
  fila.cancelar(naFila.id);
  const inicio = Date.now();
  fila.cancelar(longo.id);
  assert.equal((await fila.esperar(longo.id, 8000)).estado, 'cancelado');
  assert.ok(Date.now() - inicio < 5000);
  assert.equal((await fila.esperar(depois.id, 5000)).estado, 'pronto');
  assert.equal(fila.ver(naFila.id).estado, 'cancelado');
  assert.ok(!existsSync(pasta));
});

test('erro vira resposta clara, sem derrubar a fila', async (t) => {
  t.mock.method(console, 'error', () => {});
  const fila = new Fila();
  const ruim = fila.adicionar(pesado, async () => {
    throw new ErroDoPedido('falhou', 'Faltou algo.', 'Faça assim.');
  });
  const fim = await fila.esperar(ruim.id, 2000);
  assert.deepEqual([fim.estado, fim.erro], ['falhou', 'Faltou algo. Faça assim.']);
  const lento = rodar(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { pasta: process.cwd(), limiteMs: 300 });
  await assert.rejects(lento, /Passou de 0.3 segundos/);
});
