/** O que a tela do editor lembra enquanto está aberta. Nada disto é gravado no vídeo. */
import { atual } from '../aberto.js';

export const ed = {
  /** @type {import('../previa.js').Previa | null} */
  previa: null,
  /** O que está escolhido: { tipo: 'cena' | 'peca' | 'som' | 'fala' | 'musica', cena, id } */
  sel: null,
};

/** A cena que está na agulha: { cena, i, local } ou null. */
export function cenaEm(instante) {
  const { cenas } = atual.linha;
  if (!cenas.length) return null;
  const achada = cenas.findLastIndex((c) => c.inicio <= instante + 0.001);
  const i = Math.max(0, achada);
  return { cena: cenas[i], i, local: instante - cenas[i].inicio };
}

/** Um instante em que tudo da cena já apareceu, para mostrar a cena parada. */
export function instanteBom(cena) {
  const entradas = cena.pecas.filter((p) => p.campo === 'entra' && p.instante < cena.fim - 0.05).map((p) => p.instante + 0.9);
  const saidas = cena.pecas.filter((p) => p.campo === 'sai' && p.instante > cena.inicio).map((p) => p.instante - 0.05);
  const cedo = Math.max(cena.inicio + Math.min(1.5, cena.duracao * 0.6), ...entradas);
  return Math.min(cedo, cena.fim - 0.08, ...saidas.filter((s) => s > cena.inicio + 0.5));
}

export const cenaNoTempo = (id) => atual.linha.cenas.find((c) => c.id === id);

export function mostrarCena(id) {
  const cena = cenaNoTempo(id);
  if (!cena) return;
  ed.previa.parar();
  ed.previa.ir(instanteBom(cena));
}

/** Nome curto da cena, para a tira e a linha do tempo. */
export function nomeDaCena(cena) {
  if (cena.titulo) return cena.titulo;
  const texto = cena.elementos?.find((e) => e.tipo === 'texto' && e.papel !== 'chapeu')?.texto;
  return texto ?? cena.falas?.[0]?.texto ?? 'Cena sem texto';
}
