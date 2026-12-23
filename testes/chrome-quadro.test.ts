import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { linhaDoTempo } from '../programa/modelo/tempo.ts';
import { prepararMontagem } from '../programa/montagem/pasta.ts';
import { comUmaCena, pastaTemporaria } from './apoio.ts';

test('quadro real: a peça só aparece quando a palavra é dita', async (t) => {
  const { ia, video, guarda, encaixes } = await comUmaCena(t);
  // Sem legenda e com a câmera parada, só a peça presa pode mudar a imagem.
  await ia('ajustar_video', { video, versaoLida: 4, legenda: { ligada: false } });
  const v = await guarda.ler(video);
  const sino = linhaDoTempo(v).cenas[0]?.falas[0]?.palavras.find((p) => p.texto === 'sino')?.inicio ?? assert.fail();
  const pasta = await pastaTemporaria(t);
  await prepararMontagem(guarda, v, join(pasta, 'montagem'));
  const pedido = { montagem: join(pasta, 'montagem'), instantes: [0.5, sino - 0.05, sino + 0.7] };
  const { quadros, folhas } = await encaixes.quadros.fotografar(pedido, { pasta, sinal: AbortSignal.timeout(55_000), progresso: () => {} });
  const [cedo, quase, depois] = await Promise.all(quadros.map((q) => readFile(q)));
  assert.ok(cedo && quase && depois && cedo.length > 5000);
  assert.ok(cedo.equals(quase), 'antes da palavra, nada muda');
  assert.ok(!cedo.equals(depois), 'depois da palavra, a peça está lá');
  assert.equal(folhas.length, 1);
});
