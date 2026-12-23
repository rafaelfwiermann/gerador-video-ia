/** O que o motor 3D recebe e se o bloco pronto ainda vale para a cena de hoje. */
import type { PedidoDeAnimacao } from '../encaixes/tipos.ts';
import { QUADROS_POR_SEGUNDO, TAMANHOS, type CenaAnimada, type Video } from './esquema.ts';
import { impressao } from './impressao.ts';
import { instanteDe, tempoDaCena } from './tempo.ts';

export function pedidoDeAnimacao(video: Video, cena: CenaAnimada): PedidoDeAnimacao {
  const noTempo = tempoDaCena(video, cena);
  const usados = new Set([...cena.falas.map((f) => f.personagem), ...cena.animacao.acoes.map((a) => a.personagem)]);
  return {
    formato: video.formato,
    ...TAMANHOS[video.formato],
    quadrosPorSegundo: QUADROS_POR_SEGUNDO,
    quadros: Math.round(noTempo.duracao * QUADROS_POR_SEGUNDO),
    duracao: noTempo.duracao,
    lugar: cena.animacao.lugar,
    hora: cena.animacao.hora,
    clima: cena.animacao.clima,
    cenario: cena.animacao.cenario,
    codigo: cena.animacao.codigo,
    personagens: video.personagens
      .filter((p) => usados.has(p.id))
      .map(({ id, papel, aparencia, roupa, cor, jeito }) => ({ id, papel, aparencia, roupa, cor, jeito })),
    falas: noTempo.falas.map(({ id, personagem, texto, inicio, fim, palavras }) => ({
      id,
      personagem,
      texto,
      inicio,
      fim,
      palavras,
    })),
    acoes: cena.animacao.acoes.map((a) => ({
      ...a,
      entra: instanteDe(noTempo, a.id) ?? 0,
      sai: instanteDe(noTempo, a.id, 'sai'),
    })),
    camera: cena.animacao.camera.map((c) => ({ ...c, entra: instanteDe(noTempo, c.id) ?? 0 })),
  };
}

export const blocoVale = (video: Video, cena: CenaAnimada): boolean =>
  cena.animacao.bloco !== null && cena.animacao.bloco.pedido === impressao(pedidoDeAnimacao(video, cena));
