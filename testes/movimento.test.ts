import assert from 'node:assert/strict';
import { test } from 'node:test';
import { montarHtml } from '../programa/montagem/html.ts';
import { contagem, noAr } from '../programa/montagem/movimento.ts';
import { programaDeTeste } from './apoio.ts';

test('a contagem termina no número escrito e mantém o formato', () => {
  const km = contagem('1.500 km');
  assert.deepEqual([km[0], km.at(-1)], ['0 km', '1.500 km']);
  assert.ok(km.every((v) => v.endsWith(' km')) && km.some((v) => /^1\.\d{3} km$/.test(v) && v !== '1.500 km'));
  assert.ok(contagem('3,5%').every((v) => /^\d,\d%$/.test(v)));
  assert.equal(contagem('2026').at(-1), '2026');
  assert.deepEqual(contagem('sem número'), ['sem número']);
});

test('o efeito no ar é sempre igual e fica entre a foto e o texto', async (t) => {
  assert.equal(noAr('chuva', 5), noAr('chuva', 5));
  assert.equal(noAr('nenhum', 5), '');
  const p = await programaDeTeste(t);
  const video = (await p.ia('criar_exemplo', { qual: 'de_onde_vem_a_chuva' })).dados['video'] as string;
  await p.ia('alterar_cena', { video, versaoLida: 2, cena: 'mar-aberto', campos: { ar: 'chuva' }, ajustes: [{ id: 'titulo', entrada: 'digita', texto: 'Chuva & <sol>' }] });
  const { html } = montarHtml(await p.guarda.ler(video));
  const [foto, ar, titulo] = ['id="x-foto-1"', 'class="ar"', 'id="x-titulo"'].map((x) => html.indexOf(x));
  assert.ok(foto && ar && titulo && foto < ar && ar < titulo);
  assert.equal(html.match(/animation:passa/g)?.length, 3);
  const letras = [...(/id="x-titulo"[\s\S]*?<\/section>/.exec(html)?.[0] ?? '').matchAll(/linear [\d.]+s both">([^<]*)</g)].map((m) => m[1]).join('');
  assert.equal(letras, 'Chuva&#38;&#60;sol&#62;', 'nenhuma letra vira código');
});
