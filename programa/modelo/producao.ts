/** O que o motor 3D recebe e se o bloco pronto ainda vale para a cena de hoje. */
import type { PedidoDeAnimacao } from '../encaixes/tipos.ts';
import { acaoPronta, aparencia, cenarioPronto, simples } from './catalogo.ts';
import { QUADROS_POR_SEGUNDO, TAMANHOS, type CenaAnimada, type Personagem, type Video } from './esquema.ts';
import { impressao } from './impressao.ts';
import { instanteDe, tempoDaCena } from './tempo.ts';

/** Quem fala, quem age e quem é citado em uma ação: "entrega o pão para a Lia" põe a Lia em cena, mesmo calada. */
export function elencoDaCena(video: Video, cena: CenaAnimada): Personagem[] {
  const pessoas = video.personagens.filter((p) => p.papel !== 'narrador');
  const citados = cena.animacao.acoes.map((a) => acaoPronta(a, pessoas).para);
  const usados = new Set([...cena.falas.map((f) => f.personagem), ...cena.animacao.acoes.map((a) => a.personagem), ...citados]);
  return video.personagens.filter((p) => usados.has(p.id));
}

export function pedidoDeAnimacao(video: Video, cena: CenaAnimada): PedidoDeAnimacao {
  const noTempo = tempoDaCena(video, cena);
  const elenco = elencoDaCena(video, cena);
  return {
    formato: video.formato,
    ...TAMANHOS[video.formato],
    quadrosPorSegundo: QUADROS_POR_SEGUNDO,
    quadros: Math.round(noTempo.duracao * QUADROS_POR_SEGUNDO),
    duracao: noTempo.duracao,
    hora: cena.animacao.hora ?? 'tarde',
    clima: cena.animacao.clima ?? 'limpo',
    ...cenarioPronto(cena.animacao),
    personagens: elenco.map((p) => ({ id: p.id, narra: p.papel === 'narrador', ...aparencia(p) })),
    falas: noTempo.falas.map(({ personagem, inicio, fim, palavras }) => ({ personagem, inicio, fim, palavras })),
    acoes: cena.animacao.acoes.map((a) => ({
      personagem: a.personagem,
      ...acaoPronta(a, elenco),
      entra: instanteDe(noTempo, a.id) ?? 0,
      sai: instanteDe(noTempo, a.id, 'sai'),
    })),
    camera: cena.animacao.camera.map((c) => ({ plano: c.plano, movimento: c.movimento, alvo: alvoDaCamera(c.alvo, elenco), entra: instanteDe(noTempo, c.id) ?? 0 })),
  };
}

/** Um personagem (pelo id ou pelo nome), o sino ou ninguém em especial. */
function alvoDaCamera(texto: string, elenco: Personagem[]): string | null {
  const alvo = simples(texto).trim();
  if (!alvo) return null;
  return elenco.find((p) => p.id === alvo || simples(p.nome) === alvo)?.id ?? (/\bsino\b/.test(alvo) ? 'sino' : null);
}

export const blocoVale = (video: Video, cena: CenaAnimada): boolean =>
  cena.animacao.bloco !== null && cena.animacao.bloco.pedido === impressao(pedidoDeAnimacao(video, cena));
