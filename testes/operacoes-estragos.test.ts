/** Achados da revisão do PR #32: cada teste falhava antes da correção. */
import assert from 'node:assert/strict';
import { readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { vozDeMentira } from '../programa/encaixes/mentira.ts';
import { executar } from '../programa/operacoes/index.ts';
import { encaixesDeTeste, programaDeTeste, recusa, videoDoSino } from './apoio.ts';

type Teste = Awaited<ReturnType<typeof programaDeTeste>>;
const novo = async (p: Teste) => (await p.guarda.criar(videoDoSino(), 'ia')).id;
const codigos = async (p: Teste, video: string) =>
  ((await p.ia('verificar', { video })).dados['problemas'] as { codigo: string }[]).map((x) => x.codigo);

test('aprovação ilegível ou vídeo estragado não tira os outros vídeos da lista', async (t) => {
  const p = await programaDeTeste(t);
  const [a, b, c] = [await novo(p), await novo(p), await novo(p)];
  await writeFile(join(p.guarda.pasta(a), 'aprovacoes.json'), '[{"oQue":');
  for (const nome of ['video.json', 'video.copia.json']) await writeFile(join(p.guarda.pasta(b), nome), '');
  const { dados, proximo } = await p.pessoa('listar_videos');
  assert.deepEqual((dados['videos'] as { video: string }[]).map((v) => v.video).toSorted(), [a, c].toSorted());
  assert.equal((dados['comProblema'] as { video: string }[])[0]?.video, b);
  assert.match(proximo, /não apague/);
  await assert.rejects(p.ia('gerar', { video: a, oQue: 'mp4' }), recusa('sem_aprovacao'));
});

test('anotação de voz pela metade não impede gravar de novo', async (t) => {
  const p = await programaDeTeste(t);
  const video = await novo(p);
  await p.gerar(video, 'vozes');
  const pasta = join(p.guarda.pasta(video), 'midia', 'vozes');
  for (const f of await readdir(pasta)) if (f.endsWith('.json')) await writeFile(join(pasta, f), '{"arq');
  await p.guarda.guardarProducao(video, 'x', (v) => v.cenas.forEach((c) => c.falas.forEach((f) => (f.gravacao = null))));
  assert.equal((await p.gerar(video, 'vozes')).resultado?.['gravadas'], 2);
});

test('quando a voz e o 3D reais são ligados, o que era de teste é refeito', async (t) => {
  const motor = encaixesDeTeste().motor3d;
  const p = await programaDeTeste(t, encaixesDeTeste({ voz: vozDeMentira, motor3d: { ...motor, nome: 'teste', deMentira: true } }));
  const video = await novo(p);
  await p.ia('criar_cena', { video, versaoLida: 1, cena: { id: 'a', tipo: 'historia_animada' } });
  await p.gerar(video, 'vozes');
  await p.gerar(video, 'animacoes');
  assert.ok((await codigos(p, video)).includes('voz_de_teste'));
  p.encaixes = encaixesDeTeste();
  for (const oQue of ['vozes', 'animacoes']) {
    const { dados } = await executar({ ...p, autor: 'ia' }, 'gerar', { video, oQue });
    assert.equal((await p.fila.esperar((dados['trabalho'] as { id: string }).id, 5000)).estado, 'pronto');
  }
  assert.deepEqual((await codigos(p, video)).filter((c) => c.endsWith('_de_teste')), []);
  await assert.rejects(executar({ ...p, autor: 'ia' }, 'gerar', { video, oQue: 'vozes' }), recusa('invalido', /já estão gravadas/));
});

test('peça devolvida com outra palavra vai para o lugar dela, e palavra que não existe é recusada', async (t) => {
  const p = await programaDeTeste(t);
  const video = await novo(p);
  const peca = (palavra: string) => ({
    id: 't1',
    tipo: 'texto',
    papel: 'titulo',
    texto: 'O sino',
    entra: { em: 'palavra', fala: 'f1', palavra, vez: 1, indice: 6 }, // 6 era a posição do segundo "sino"
  });
  const alterar = (mais: object) => p.ia('alterar_cena', { video, versaoLida: 1, cena: 'c1', ...mais });
  await assert.rejects(alterar({ elementos: [peca('dragão')] }), recusa('invalido', /não diz "dragão"/));
  await assert.rejects(alterar({ ajustes: [{ id: 't1', entra: null }] }), recusa('invalido'));
  await alterar({ elementos: [peca('Hoje')] });
  const entra = (await p.guarda.ler(video)).cenas[0]?.elementos.find((e) => e.id === 't1')?.entra;
  assert.equal(entra?.em === 'palavra' && entra.indice, 0);
  // Com a posição errada, a peça ia para a metade errada da cena.
  await p.ia('dividir_cena', { video, versaoLida: 2, cena: 'c1', fala: 'f1', palavra: 'sino', vez: 2 });
  assert.ok((await p.guarda.ler(video)).cenas[0]?.elementos.some((e) => e.id === 't1'));
});

test('foto usada dentro de uma cena em HTML também precisa de licença', async (t) => {
  const p = await programaDeTeste(t);
  const video = await novo(p);
  await writeFile(join(p.guarda.pasta(video), 'entrada', 'f.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array<number>(20).fill(1)]));
  const licenca = { nome: '?', uso: 'desconhecido', autor: '', fonte: '' };
  await p.ia('adicionar_midia', { video, versaoLida: 1, arquivo: 'entrada/f.jpg', id: 'm1', nome: 'Foto', licenca });
  assert.ok(!(await codigos(p, video)).includes('sem_licenca'), 'sem uso não trava');
  const arquivo = (await p.guarda.ler(video)).midias[0]?.arquivo;
  const codigo = `<style>.f { background: url(${arquivo}); }</style><div class="f"></div>`;
  await p.ia('alterar_cena', { video, versaoLida: 2, cena: 'c2', elementos: [{ id: 'h', tipo: 'html', codigo }] });
  assert.ok((await codigos(p, video)).includes('sem_licenca'));
});

test('o histórico diz o que os botões desfazer e refazer devem pedir', async (t) => {
  const p = await programaDeTeste(t);
  const video = await novo(p);
  await p.pessoa('ajustar_video', { video, versaoLida: 1, titulo: 'A' });
  await p.pessoa('desfazer', { video, versaoLida: 2, mudanca: 2 });
  const botoes = async () => (await p.ia('historico', { video })).dados['botoes'];
  assert.deepEqual(await botoes(), { desfazer: null, refazer: 3 });
  await p.pessoa('desfazer', { video, versaoLida: 3, mudanca: 3 });
  assert.deepEqual(await botoes(), { desfazer: 2, refazer: null });
});
