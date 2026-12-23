import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defeitosDoMp4, ganhoPara } from '../programa/encaixes/exportador.ts';

// O MP4 de verdade é testado em mp4.demorado.ts (npm run testes:mp4).

test('o arquivo pronto é conferido: tamanho, quadros, formato e som', () => {
  const video = { codec_type: 'video', codec_name: 'h264', width: 1920, height: 1080, pix_fmt: 'yuv420p', nb_read_packets: '90' };
  const som = { codec_type: 'audio', codec_name: 'aac' };
  const pedido = { largura: 1920, altura: 1080, quadros: 90, temSom: true };
  assert.deepEqual(defeitosDoMp4({ streams: [video, som] }, pedido), []);
  assert.match(defeitosDoMp4({ streams: [video] }, pedido).join(), /sem som/);
  assert.deepEqual(defeitosDoMp4({ streams: [video] }, { ...pedido, temSom: false }), []);
  assert.match(defeitosDoMp4({ streams: [{ ...video, nb_read_packets: '89' }, som] }, pedido).join(), /89 quadros/);
  assert.match(defeitosDoMp4({ streams: [{ ...video, width: 960, pix_fmt: 'yuv444p' }, som] }, pedido).join(), /yuv444p.*960x1080/);
  assert.deepEqual(defeitosDoMp4({ streams: [som] }, pedido), ['não tem imagem']);
});

test('o volume vai para o alvo, e o silêncio não é aumentado', () => {
  const relatorio = (i: string) => `Summary:\n\n  Integrated loudness:\n    I:         ${i} LUFS\n    Threshold: -30.1 LUFS\n`;
  assert.equal(ganhoPara(relatorio('-20.5')), 6.5);
  assert.equal(ganhoPara(relatorio('-10.0')), -4);
  assert.equal(ganhoPara(relatorio('-70.0')), null);
  assert.equal(ganhoPara(''), null);
});
