import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { ErroDoPedido } from '../programa/erros.ts';
import type { Autor, Guarda } from '../programa/guarda/guarda.ts';
import type { Cena, Video } from '../programa/modelo/esquema.ts';
import { gravar, guardaTemporaria, videoDoSino } from './apoio.ts';

const cena = (v: Video, n = 0): Cena => v.cenas[n] ?? assert.fail(`sem cena ${n}`);
const fala = (v: Video, n = 0) => cena(v, n).falas[0] ?? assert.fail();
const texto = (v: Video, n: number) => {
  const e = cena(v).elementos[n];
  return e?.tipo === 'texto' ? e : assert.fail();
};
const mudar = (g: Guarda, v: Video, autor: Autor, descricao: string, fazer: (v: Video) => void) =>
  g.alterar(v.id, { versaoLida: v.versao, autor, descricao }, fazer);
const erro = (codigo: string, trecho?: RegExp) => (e: unknown) => {
  assert.ok(e instanceof ErroDoPedido, String(e));
  assert.equal(e.codigo, codigo);
  assert.ok(e.proximo.length > 5);
  if (trecho) assert.match(e.message, trecho);
  return true;
};

test('desfaz só a mudança da IA e mantém a da pessoa, no mesmo arquivo e na mesma cena', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  const v2 = await mudar(g, v1, 'ia', 'Trocou o título', (v) => (texto(v, 0).texto = 'SINO!'));
  const v3 = await mudar(g, v2, 'pessoa', 'Mudou a frase', (v) => (texto(v, 1).texto = 'Hoje cedo'));
  const v4 = await mudar(g, v3, 'pessoa', 'Aumentou o título', (v) => (texto(v, 0).tamanho = 1.5));
  const { video, avisos } = await g.desfazer(v1.id, 2, { versaoLida: v4.versao, autor: 'pessoa' });
  assert.equal(texto(video, 0).texto, 'O sino');
  assert.equal(texto(video, 0).tamanho, 1.5);
  assert.equal(texto(video, 1).texto, 'Hoje cedo');
  assert.deepEqual(avisos, []);
  assert.deepEqual(await g.ler(v1.id), video);
});

test('conflito: avisa quem mexeu, não muda nada, e o resto só sai se a pessoa pedir', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  const v2 = await mudar(g, v1, 'ia', 'Trocou os dois textos', (v) => {
    texto(v, 0).texto = 'IA 1';
    texto(v, 1).texto = 'IA 2';
  });
  const v3 = await mudar(g, v2, 'pessoa', 'Meu título', (v) => (texto(v, 0).texto = 'Meu'));
  const pedido = { versaoLida: v3.versao, autor: 'ia' } as const;
  await assert.rejects(g.desfazer(v1.id, 2, pedido), erro('conflito', /mudança 3, pessoa: Meu título/));
  assert.equal((await g.ler(v1.id)).versao, 3);
  const { video, avisos } = await g.desfazer(v1.id, 2, pedido, 'manter_posteriores');
  assert.equal(texto(video, 0).texto, 'Meu');
  assert.equal(texto(video, 1).texto, 'Hoje');
  assert.equal(avisos.length, 1);
});

test('desfaz criação, exclusão e ordem de cenas sem levar o que veio depois', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  const nova = (id: string): Cena => ({ ...structuredClone(cena(v1, 1)), id, falas: [] });
  const v2 = await mudar(g, v1, 'ia', 'Apagou a cena 1', (v) => v.cenas.shift());
  const v3 = await mudar(g, v2, 'pessoa', 'Criou c3', (v) => v.cenas.push(nova('c3')));
  const v4 = await mudar(g, v3, 'ia', 'Inverteu', (v) => (v.cenas = v.cenas.toReversed()));
  const v5 = await mudar(g, v4, 'pessoa', 'Criou c4', (v) => v.cenas.push(nova('c4')));
  const ordem = (v: Video) => v.cenas.map((c) => c.id).join(' ');
  assert.equal(ordem(v5), 'c3 c2 c4');
  const semInverter = (await g.desfazer(v1.id, 4, { versaoLida: 5, autor: 'pessoa' })).video;
  assert.equal(ordem(semInverter), 'c2 c3 c4');
  const comC1 = (await g.desfazer(v1.id, 2, { versaoLida: 6, autor: 'pessoa' })).video;
  assert.equal(ordem(comC1), 'c1 c2 c3 c4');
  assert.deepEqual(cena(comC1), cena(v1));
  const semC3 = (await g.desfazer(v1.id, 3, { versaoLida: 7, autor: 'pessoa' })).video;
  assert.equal(ordem(semC3), 'c1 c2 c4');
});

test('não apaga a cena da IA se a pessoa já trabalhou nela; voz gravada não conta como trabalho', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar({ ...videoDoSino(), cenas: [] }, 'pessoa');
  const pronta = await (await guardaTemporaria(t)).criar(videoDoSino(), 'ia');
  await mudar(g, v1, 'ia', 'Criou a cena', (v) => v.cenas.push(cena(pronta)));
  const v3 = await g.guardarProducao(v1.id, 'Gravou a voz', (v) => gravar(v, 'f1', 0.4));
  const v4 = await mudar(g, v3, 'pessoa', 'Mudou a frase', (v) => (texto(v, 1).texto = 'Minha'));
  await assert.rejects(g.desfazer(v1.id, 2, { versaoLida: 4, autor: 'ia' }), erro('conflito', /alterada depois/));
  const v5 = (await g.desfazer(v1.id, v4.versao, { versaoLida: 4, autor: 'pessoa' })).video;
  const { video } = await g.desfazer(v1.id, 2, { versaoLida: v5.versao, autor: 'ia' });
  assert.equal(video.cenas.length, 0);
});

test('desfazer o texto da fala traz de volta a gravação que já existia', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  const v2 = await g.guardarProducao(v1.id, 'Gravou', (v) => gravar(v, 'f1', 0.4));
  const v3 = await mudar(g, v2, 'ia', 'Trocou a fala', (v) => (fala(v).texto = 'Sem nada.'));
  assert.equal(texto(v3, 0).entra.em, 'palavra');
  const { video } = await g.desfazer(v1.id, 3, { versaoLida: 3, autor: 'pessoa' });
  assert.deepEqual({ ...video, versao: 0 }, { ...v2, versao: 0 });
});

test('quem se prendeu à fala nova é avisado quando ela é desfeita', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  const v2 = await mudar(g, v1, 'ia', 'Trocou a fala', (v) => (fala(v).texto = 'O sino e o padeiro. O sino!'));
  await mudar(g, v2, 'pessoa', 'Prendeu a frase', (v) => {
    texto(v, 1).entra = { em: 'palavra', fala: 'f1', palavra: 'padeiro', vez: 1, ponto: 'inicio' };
  });
  const { video, avisos } = await g.desfazer(v1.id, 2, { versaoLida: 3, autor: 'pessoa' });
  assert.match(avisos.join(), /palavra em que estava preso saiu da fala/);
  assert.equal(texto(video, 1).entra.em === 'palavra' && texto(video, 1).entra.em, 'palavra');
});

test('desfazer o desfazer refaz; a mesma mudança não se desfaz duas vezes', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  await mudar(g, v1, 'ia', 'Título', (v) => (v.titulo = 'Novo'));
  await g.desfazer(v1.id, 2, { versaoLida: 2, autor: 'pessoa' });
  await assert.rejects(g.desfazer(v1.id, 2, { versaoLida: 3, autor: 'pessoa' }), erro('invalido', /já foi desfeita/));
  assert.equal((await g.desfazer(v1.id, 3, { versaoLida: 3, autor: 'pessoa' })).video.titulo, 'Novo');
  assert.equal((await g.desfazer(v1.id, 2, { versaoLida: 4, autor: 'pessoa' })).video.titulo, 'O sino');
  await assert.rejects(g.desfazer(v1.id, 1, { versaoLida: 5, autor: 'pessoa' }), erro('invalido'));
});

test('versão velha é recusada e diz o que mudou', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  await mudar(g, v1, 'pessoa', 'Meu título', (v) => (v.titulo = 'Da pessoa'));
  const velho = mudar(g, v1, 'ia', 'Título da IA', (v) => (v.titulo = 'Da IA'));
  await assert.rejects(velho, (e: unknown) => {
    erro('versao_velha')(e);
    assert.deepEqual((e as ErroDoPedido).dados['mudancas'], [{ versao: 2, autor: 'pessoa', descricao: 'Meu título' }]);
    return true;
  });
  await assert.rejects(g.desfazer(v1.id, 2, { versaoLida: 1, autor: 'ia' }), erro('versao_velha'));
  assert.equal((await g.ler(v1.id)).titulo, 'Da pessoa');
});

test('dois pedidos ao mesmo tempo sobre a mesma versão: só um entra', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  const r = await Promise.allSettled([1, 2, 3].map((n) => mudar(g, v1, 'ia', `t${n}`, (v) => (v.titulo = `t${n}`))));
  assert.deepEqual(r.map((x) => x.status), ['fulfilled', 'rejected', 'rejected']);
  assert.equal((await g.ler(v1.id)).versao, 2);
});

test('histórico guarda autor e ordem em disco; mudança pela metade é ignorada', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'pessoa');
  const v2 = await mudar(g, v1, 'ia', 'Título', (v) => (v.titulo = 'Novo'));
  assert.deepEqual(await mudar(g, v2, 'ia', 'Nada', () => {}), v2);
  await writeFile(join(g.pasta(v1.id), 'historico', '000003.json'), '{"versao":3,"passos":[]}');
  const lista = await g.historico(v1.id);
  assert.deepEqual(lista.map((m) => [m.versao, m.autor, m.daParaDesfazer]), [[2, 'ia', true], [1, 'pessoa', false]]);
  const v3 = await mudar(g, v2, 'pessoa', 'De novo', (v) => (v.titulo = 'Outro'));
  const gravada = JSON.parse(await readFile(join(g.pasta(v1.id), 'historico', '000003.json'), 'utf8')) as { autor: string };
  assert.deepEqual([v3.versao, gravada.autor], [3, 'pessoa']);
});

test('mudança recusada não deixa rastro', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  await assert.rejects(mudar(g, v1, 'ia', 'Errada', (v) => (fala(v).personagem = 'ninguem')), erro('invalido', /ninguem/));
  assert.deepEqual(await g.ler(v1.id), v1);
  await assert.rejects(g.guardarProducao(v1.id, 'x', (v) => (v.titulo = 'Invadiu')), /além da própria produção/);
  await assert.rejects(g.ler('../fora'), erro('nao_encontrado'));
});
