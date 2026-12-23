/** Achados da revisão do PR #33: cada teste falhava antes da correção. */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { linhaDoTempo } from '../programa/modelo/tempo.ts';
import { montarHtml } from '../programa/montagem/html.ts';
import { encaixesDeTeste, programaDeTeste, videoDoSino } from './apoio.ts';

test('as imagens dos quadros não vão nos avisos nem na lista de trabalhos', async (t) => {
  const p = await programaDeTeste(t);
  const { id: video } = await p.guarda.criar(videoDoSino(), 'ia');
  const avisos: string[] = [];
  p.fila.eventos.on('mudou', (d) => avisos.push(JSON.stringify(d)));
  const { imagens } = await p.ia('ver_quadro', { video });
  assert.ok(imagens?.[0]?.bytes.length);
  avisos.push(JSON.stringify((await p.ia('acompanhar_geracao', { video })).dados));
  assert.ok(avisos.length > 2 && avisos.every((a) => !a.includes('bytes')));
});

test('conferir a imagem de um vídeo longo olha todas as cenas ou diz quais faltaram', async (t) => {
  let instantes: number[] = [];
  const base = encaixesDeTeste();
  const p = await programaDeTeste(t, { ...base, quadros: { ...base.quadros, conferir: async (q) => ((instantes = q.instantes), []) } });
  for (const total of [2, 25, 60, 70]) {
    const cenas = Array.from({ length: total }, (_, i) => ({ id: `c${i}`, tipo: 'imagens_reais' as const }));
    const { id: video } = await p.guarda.criar({ ...videoDoSino(), cenas }, 'ia');
    const { dados, proximo } = await p.ia('conferir_imagem', { video });
    const semMedir = (dados['cenasSemMedir'] ?? []) as string[];
    const caladas = linhaDoTempo(await p.guarda.ler(video)).cenas.filter(
      (c) => !semMedir.includes(c.id) && !instantes.some((s) => s >= c.inicio && s < c.fim),
    );
    assert.deepEqual(caladas.map((c) => c.id), [], `${total} cenas`);
    assert.equal(semMedir.length, Math.max(0, total - 60));
    if (semMedir.length) assert.match(proximo, /sem medir/);
  }
});

test('foto usada dentro de uma cena em HTML vai junto para os quadros e o MP4', async (t) => {
  const p = await programaDeTeste(t);
  const { id: video } = await p.guarda.criar(videoDoSino(), 'ia');
  await writeFile(join(p.guarda.pasta(video), 'entrada', 'f.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array<number>(20).fill(1)]));
  const licenca = { nome: 'nossa', uso: 'proprio', autor: 'teste', fonte: 'teste' };
  await p.ia('adicionar_midia', { video, versaoLida: 1, arquivo: 'entrada/f.jpg', id: 'm1', nome: 'Foto', licenca });
  const arquivo = (await p.guarda.ler(video)).midias[0]?.arquivo ?? assert.fail();
  await p.ia('alterar_cena', { video, versaoLida: 2, cena: 'c2', elementos: [{ id: 'h', tipo: 'html', codigo: `<img src="${arquivo}">` }] });
  assert.ok(montarHtml(await p.guarda.ler(video)).arquivos.includes(arquivo));
});

test('aprovação retirada enquanto o MP4 é gerado: o arquivo não é entregue; mudar o vídeo não atrapalha a versão aprovada', async (t) => {
  t.mock.method(console, 'error', () => {});
  let comecou = Promise.withResolvers<void>();
  let porta = Promise.withResolvers<void>();
  const exportador = {
    nome: 'MP4 de teste',
    deMentira: false,
    async exportar(_: unknown, ctx: { pasta: string }) {
      comecou.resolve();
      await porta.promise;
      const arquivo = join(ctx.pasta, 'final.mp4');
      await writeFile(arquivo, 'mp4');
      return { arquivo };
    },
  };
  const p = await programaDeTeste(t, encaixesDeTeste({ exportador }));
  const { id: video } = await p.guarda.criar(videoDoSino(), 'ia');
  await p.ia('alterar_cena', { video, versaoLida: 1, cena: 'c2', elementos: [{ id: 'z', tipo: 'texto', papel: 'frase', texto: 'Oi' }] });
  await p.gerar(video, 'vozes');
  const { versao } = await p.guarda.ler(video);
  const gerarE = async (noMeio: () => Promise<unknown>) => {
    comecou = Promise.withResolvers<void>();
    porta = Promise.withResolvers<void>();
    await p.pessoa('aprovar', { video, versaoLida: versao, oQue: 'video' });
    const { dados } = await p.ia('gerar', { video, oQue: 'mp4' });
    await comecou.promise;
    await noMeio();
    porta.resolve();
    return p.fila.esperar((dados['trabalho'] as { id: string }).id, 5000);
  };
  const retirada = await gerarE(() => p.pessoa('retirar_aprovacao', { video, oQue: 'video' }));
  assert.deepEqual([retirada.estado, /aprovar/.test(retirada.erro ?? '')], ['falhou', true]);
  assert.equal(existsSync(join(p.guarda.pasta(video), 'exportados')), false, 'nenhum arquivo entregue');

  const mudada = await gerarE(() => p.pessoa('ajustar_video', { video, versaoLida: versao, titulo: 'Outro nome' }));
  assert.deepEqual([mudada.estado, mudada.resultado?.['versao']], ['pronto', versao]);
});

test('arquivo trocado depois de aprovar, com o MP4 na fila, impede o MP4', async (t) => {
  t.mock.method(console, 'error', () => {});
  let saiu = 0;
  const exportador = {
    nome: 'MP4 de teste',
    deMentira: false,
    async exportar(_: unknown, ctx: { pasta: string }) {
      saiu++;
      const arquivo = join(ctx.pasta, 'final.mp4');
      await writeFile(arquivo, 'mp4');
      return { arquivo };
    },
  };
  const p = await programaDeTeste(t, encaixesDeTeste({ exportador }));
  const { id: video } = await p.guarda.criar(videoDoSino(), 'ia');
  await p.ia('alterar_cena', { video, versaoLida: 1, cena: 'c2', elementos: [{ id: 'z', tipo: 'texto', papel: 'frase', texto: 'Oi' }] });
  await p.gerar(video, 'vozes');
  const v = await p.guarda.ler(video);
  await p.pessoa('aprovar', { video, versaoLida: v.versao, oQue: 'video' });
  const porta = Promise.withResolvers<void>();
  p.fila.adicionar({ video, tipo: 'outro', faixa: 'pesada' }, async () => (await porta.promise, {}));
  const { dados } = await p.ia('gerar', { video, oQue: 'mp4' });
  await writeFile(join(p.guarda.pasta(video), v.cenas[0]?.falas[0]?.gravacao?.arquivo ?? assert.fail()), 'outra voz');
  porta.resolve();
  const fim = await p.fila.esperar((dados['trabalho'] as { id: string }).id, 5000);
  assert.equal(fim.estado, 'falhou');
  assert.match(fim.erro ?? '', /trocado por fora/);
  assert.equal(saiu, 0);
});
