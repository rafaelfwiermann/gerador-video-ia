import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PedidoDeAnimacao } from '../programa/encaixes/tipos.ts';
import type { Trabalho } from '../programa/fila.ts';
import { blocoVale } from '../programa/modelo/producao.ts';
import { montarHtml } from '../programa/montagem/html.ts';
import { encaixesDeTeste, programaDeTeste, recusa } from './apoio.ts';

/** Uma cena animada, já com voz. `segurar` prende o motor até alguém soltar. */
async function comCenaAnimada(t: Parameters<typeof programaDeTeste>[0]) {
  const desenhos: PedidoDeAnimacao[] = [];
  const motor = { segurar: null as Promise<void> | null };
  const base = encaixesDeTeste();
  const p = await programaDeTeste(t, {
    ...base,
    motor3d: {
      ...base.motor3d,
      async animar(pedido, ctx) {
        desenhos.push(pedido);
        await motor.segurar;
        return base.motor3d.animar(pedido, ctx);
      },
    },
  });
  const video = (await p.ia('criar_video', { titulo: 'Vila', tipo: 'historia_animada' })).dados['video'] as string;
  await p.ia('criar_cena', {
    video,
    versaoLida: 1,
    cena: { id: 'a', tipo: 'historia_animada', falas: [{ id: 'f1', personagem: 'narrador', texto: 'O sino toca.' }], animacao: { lugar: 'praia' } },
  });
  await p.gerar(video, 'vozes');
  const ler = () => p.guarda.ler(video);
  const mudarLugar = async (lugar: string) => p.pessoa('alterar_cena', { video, versaoLida: (await ler()).versao, cena: 'a', lugar });
  const vale = async () => {
    const v = await ler();
    const [c] = v.cenas;
    return c?.tipo === 'historia_animada' ? blocoVale(v, c) : assert.fail();
  };
  return { ...p, video, ler, mudarLugar, vale, desenhos, motor };
}

test('a cena mudou: o desenho antigo continua na tela, com aviso, e só o MP4 exige o novo', async (t) => {
  const p = await comCenaAnimada(t);
  assert.match(montarHtml(await p.ler()).html, /Animação por fazer/);
  await p.gerar(p.video, 'animacoes');
  const antes = montarHtml(await p.ler());
  assert.doesNotMatch(antes.html, /por fazer|Desenho antigo/);

  await p.mudarLugar('campo');
  const depois = montarHtml(await p.ler());
  assert.match(depois.html, /x-bloco-a/);
  assert.match(depois.html, /Desenho antigo/);
  assert.doesNotMatch(depois.html, /por fazer/);
  assert.deepEqual(depois.arquivos, antes.arquivos);
  const cena = (await p.ia('ler_cena', { video: p.video, cena: 'a' })).dados['cena'] as { animacao: { desenho: string } };
  assert.equal(cena.animacao.desenho, 'antiga');
  const aprovar = p.pessoa('aprovar', { video: p.video, versaoLida: (await p.ler()).versao, oQue: 'video' });
  await assert.rejects(aprovar, recusa('invalido', /animação ficou velha/));

  // A cena cresceu: o desenho acaba antes, e o resto mostra o que falta.
  await p.pessoa('alterar_cena', { video: p.video, versaoLida: (await p.ler()).versao, cena: 'a', campos: { duracaoMinima: 9 } });
  assert.match(montarHtml(await p.ler()).html, /por fazer/);
});

test('desfazer e refazer trazem o desenho e a voz de volta sem fazer nada de novo', async (t) => {
  const p = await comCenaAnimada(t);
  await p.gerar(p.video, 'animacoes');
  const original = await p.ler();
  await p.mudarLugar('campo');
  const troca = (await p.ler()).versao;
  await p.gerar(p.video, 'animacoes');
  assert.equal(p.desenhos.length, 2);

  await p.pessoa('desfazer', { video: p.video, versaoLida: (await p.ler()).versao, mudanca: troca });
  assert.deepEqual({ ...(await p.ler()), versao: 0 }, { ...original, versao: 0 });
  const { versao } = await p.ler();
  await p.pessoa('desfazer', { video: p.video, versaoLida: versao, mudanca: versao });
  assert.ok(await p.vale(), 'refazer também volta na hora');
  await p.mudarLugar('praia');
  assert.ok(await p.vale(), 'escrever de novo o mesmo pedido também');

  // Voz trocada e gravada: desfazer traz a antiga, e com ela o desenho que obedecia a ela.
  const falar = await p.pessoa('alterar_cena', { video: p.video, versaoLida: (await p.ler()).versao, cena: 'a', ajustes: [{ id: 'f1', texto: 'O sino da vila não toca.' }] });
  await p.gerar(p.video, 'vozes');
  await p.pessoa('desfazer', { video: p.video, versaoLida: (await p.ler()).versao, mudanca: falar.dados['versao'] });
  assert.ok(await p.vale());
  assert.equal(p.desenhos.length, 2);
  await assert.rejects(p.ia('gerar', { video: p.video, oQue: 'vozes' }), recusa('invalido', /já estão gravadas/));
});

test('voz pronta no meio não atrapalha quem edita, mas aprovar exige a versão exata', async (t) => {
  const p = await comCenaAnimada(t);
  const { video } = p;
  // A versão 2 é a de antes da voz.
  await assert.rejects(p.pessoa('aprovar', { video, versaoLida: 2, oQue: 'voz' }), recusa('versao_velha'));
  const { dados } = await p.pessoa('ajustar_video', { video, versaoLida: 2, titulo: 'Novo' });
  assert.equal(dados['versao'], 4);
  await p.gerar(video, 'animacoes');
  await p.pessoa('desfazer', { video, versaoLida: 4, mudanca: 4 });
  assert.equal((await p.ler()).titulo, 'Vila');
  // Com a mudança de alguém no meio, a recusa continua.
  await assert.rejects(p.ia('ajustar_video', { video, versaoLida: 2, titulo: 'Outro' }), recusa('versao_velha'));
  await assert.rejects(p.ia('ajustar_video', { video, versaoLida: 99, titulo: 'Outro' }), recusa('versao_velha'));
});

test('aprovar não puxa para o vídeo uma voz que acabou de ficar pronta e a pessoa ainda não ouviu', async (t) => {
  const p = await comCenaAnimada(t);
  const { video } = p;
  await p.pessoa('alterar_cena', { video, versaoLida: (await p.ler()).versao, cena: 'a', ajustes: [{ id: 'f1', texto: 'O sino não toca.' }] });
  const { versao } = await p.ler();
  // A voz nova já está guardada, mas ainda não entrou no vídeo.
  const chegou = Promise.withResolvers<void>();
  const porta = Promise.withResolvers<void>();
  const guardar = p.guarda.guardarProducao.bind(p.guarda);
  p.guarda.guardarProducao = async (...pedido) => {
    chegou.resolve();
    await porta.promise;
    return guardar(...pedido);
  };
  const { trabalho } = (await p.pessoa('gerar', { video, oQue: 'vozes' })).dados as { trabalho: Trabalho };
  await chegou.promise;
  try {
    await assert.rejects(p.pessoa('aprovar', { video, versaoLida: versao, oQue: 'voz' }), recusa('invalido', /Ainda não dá para aprovar/));
    assert.equal((await p.ler()).versao, versao, 'tentar aprovar não muda o vídeo');
  } finally {
    porta.resolve();
  }
  assert.equal((await p.fila.esperar(trabalho.id, 10_000)).estado, 'pronto');
});

test('mudou enquanto desenhava: vale o último pedido, e o desenho que sobrou fica guardado', async (t) => {
  const p = await comCenaAnimada(t);
  const { video } = p;
  const porta = Promise.withResolvers<void>();
  p.motor.segurar = porta.promise;
  const pedir = async () => (await p.pessoa('gerar', { video, oQue: 'animacoes' })).dados as { jaEstavaIndo: boolean; trabalho: Trabalho };
  const primeiro = await pedir();
  assert.equal((await pedir()).trabalho.id, primeiro.trabalho.id, 'dois cliques, um trabalho');
  while (!p.desenhos.length) await new Promise((ok) => setTimeout(ok, 5));
  await p.mudarLugar('campo');
  const segundo = await pedir();
  assert.notEqual(segundo.trabalho.id, primeiro.trabalho.id);
  porta.resolve();
  assert.equal((await p.fila.esperar(segundo.trabalho.id, 10_000)).resultado?.['animadas'], 1);
  assert.ok(await p.vale());
  assert.deepEqual(p.desenhos.map((d) => d.lugar), ['praia', 'campo']);
  await p.mudarLugar('praia');
  assert.ok(await p.vale());
});
