import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { exportadorHyperframes, ganhoPara } from '../programa/encaixes/exportador.ts';
import { linhaDoTempo } from '../programa/modelo/tempo.ts';
import { rodar } from '../programa/processo.ts';
import { comUmaCena, pastaTemporaria, recusa } from './apoio.ts';

// Fica fora da rodada comum porque leva cerca de um minuto. Uso: npm run testes:mp4

/** Quanto de vermelho há em cada quadro: a faixa "SINO" é o único vermelho do vídeo de teste. */
async function vermelhos(arquivo: string): Promise<number[]> {
  const filtro = "scale=160:90,format=rgb24,geq=r='if(gt(r(X,Y),170)*lt(g(X,Y),90)*lt(b(X,Y),90),255,0)':g=0:b=0,format=gray,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-";
  const { saida } = await rodar('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', arquivo, '-an', '-vf', filtro, '-f', 'null', '-'], { pasta: '.' });
  return [...saida.matchAll(/YAVG=([\d.]+)/g)].map((m) => Number(m[1]));
}
const quadros = async (arquivo: string) => (await rodar('ffmpeg', ['-loglevel', 'error', '-i', arquivo, '-an', '-f', 'framemd5', '-'], { pasta: '.' })).saida;

test('MP4 de verdade: só com aprovação, na palavra certa, com som, e igual quando repetido', { timeout: 280_000 }, async (t) => {
  const p = await comUmaCena(t);
  const { video } = p;
  Object.assign(p.encaixes, { exportador: exportadorHyperframes(await pastaTemporaria(t)) });
  // Sem movimento de entrada, dá para medir o quadro exato em que a peça aparece.
  await p.ia('alterar_cena', { video, versaoLida: (await p.guarda.ler(video)).versao, cena: 'c1', ajustes: [{ id: 'faixa', entrada: 'nenhuma' }] });
  const linha = linhaDoTempo(await p.guarda.ler(video));
  const versao = (await p.guarda.ler(video)).versao;
  await assert.rejects(p.gerar(video, 'mp4'), recusa('sem_aprovacao'));

  // A aprovação é do próprio teste, sobre um vídeo que só existe aqui: só da pessoa e só da versão exata.
  await assert.rejects(p.ia('aprovar', { video, versaoLida: versao, oQue: 'video' }), recusa('nao_permitido'));
  await assert.rejects(p.pessoa('aprovar', { video, versaoLida: versao - 1, oQue: 'video' }), recusa('versao_velha'));
  await assert.rejects(p.gerar(video, 'mp4'), recusa('sem_aprovacao'));
  await p.pessoa('aprovar', { video, versaoLida: versao, oQue: 'video' });
  const exportar = async () => {
    const { dados } = await p.pessoa('gerar', { video, oQue: 'mp4' });
    const fim = await p.fila.esperar((dados['trabalho'] as { id: string }).id, 80_000);
    assert.equal(fim.estado, 'pronto', fim.erro ?? fim.texto);
    return join(p.guarda.pasta(video), String(fim.resultado?.['arquivo']));
  };
  const arquivo = await exportar();
  const antes = await quadros(arquivo);
  assert.ok((await stat(arquivo)).size > 10_000);

  const vermelho = await vermelhos(arquivo);
  assert.equal(vermelho.length, linha.quadros);
  const palavra = linha.cenas[0]?.falas[0]?.palavras.find((w) => w.texto === 'sino')?.inicio ?? assert.fail();
  const primeiro = vermelho.findIndex((v) => v > 0.3) / 30;
  t.diagnostic(`"sino" em ${palavra} s; a faixa apareceu em ${primeiro.toFixed(3)} s`);
  assert.ok(Math.abs(primeiro - palavra) <= 0.034, `apareceu em ${primeiro}, a mais de um quadro de ${palavra}`);

  const { erros } = await rodar('ffmpeg', ['-hide_banner', '-nostats', '-i', arquivo, '-af', 'ebur128', '-f', 'null', '-'], { pasta: '.' });
  assert.ok(Math.abs(ganhoPara(erros) ?? 99) < 1.5, erros.slice(-300));

  assert.equal(await quadros(await exportar()), antes, 'a segunda exportação tem os mesmos quadros');

  await p.ia('ajustar_video', { video, versaoLida: versao, titulo: 'Mudou depois' });
  await assert.rejects(p.gerar(video, 'mp4'), recusa('sem_aprovacao'), 'qualquer mudança derruba a aprovação');
});
