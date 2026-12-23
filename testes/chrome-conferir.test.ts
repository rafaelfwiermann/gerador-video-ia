import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comUmaCena } from './apoio.ts';

test('o conferidor mede o texto que saiu da tela e diz qual peça é', async (t) => {
  const { ia, video } = await comUmaCena(t);
  await ia('alterar_cena', { video, versaoLida: 4, cena: 'c1', ajustes: [{ id: 'faixa', lugar: { x: 85, y: 40, largura: 60 } }] });
  const { dados } = await ia('conferir_imagem', { video });
  const problemas = dados['problemas'] as { peca: string | null; cena: string | null }[];
  assert.ok(problemas.some((p) => p.peca === 'faixa' && p.cena === 'c1'), JSON.stringify(problemas));
});
