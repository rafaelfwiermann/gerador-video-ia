/** Palavras de uma fala: separar, comparar, estimar o tempo e achar de novo quando o texto muda. */
import type { AncoraDePalavra, Palavra } from './esquema.ts';

export const separar = (texto: string): string[] => texto.trim().split(/\s+/).filter(Boolean);

/** "Trovão," e "trovao" contam como a mesma palavra. */
export const semEnfeite = (palavra: string): string =>
  palavra
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^\p{L}\p{N}]/gu, '');

// Medido no protótipo com vozes em português: letras por segundo e pausas da pontuação.
const LETRAS_POR_SEGUNDO = 13.4;
const pausaDepois = (p: string) => (/[.?!:;…]["”]?$/.test(p) ? 0.72 : p.endsWith(',') ? 0.24 : 0);

/** Tempo aproximado de cada palavra enquanto a voz não foi gravada. */
export function estimar(texto: string, velocidade = 1): { palavras: Palavra[]; duracao: number } {
  const soltas = separar(texto);
  let t = 0.12;
  const palavras = soltas.map((p, i) => {
    const fim = t + (p.length + 1) / LETRAS_POR_SEGUNDO;
    const palavra = { texto: p, inicio: t / velocidade, fim: fim / velocidade };
    t = fim + (i < soltas.length - 1 ? pausaDepois(p) : 0);
    return palavra;
  });
  return { palavras, duracao: Math.max(0.7, t + 0.12) / velocidade };
}

export function posicoes(soltas: string[], palavra: string): number[] {
  const alvo = semEnfeite(palavra);
  return soltas.flatMap((p, i) => (alvo && semEnfeite(p) === alvo ? [i] : []));
}

/** Onde a palavra está hoje. "achou: false" quer dizer que ela sumiu da fala e a posição é só aproximada. */
export function localizar(texto: string, ancora: AncoraDePalavra): { indice: number; achou: boolean } {
  const soltas = separar(texto);
  const onde = posicoes(soltas, ancora.palavra);
  const exata = onde[ancora.vez - 1];
  if (exata !== undefined) return { indice: exata, achou: true };
  const perto = Math.min(ancora.indice ?? 0, soltas.length - 1);
  return { indice: Math.max(0, perto), achou: false };
}

/** Para cada palavra do texto antigo, a posição dela no novo (ou null). Maior sequência em comum. */
function alinhar(antes: string[], depois: string[]): (number | null)[] {
  const a = antes.map(semEnfeite);
  const b = depois.map(semEnfeite);
  const t = Array.from({ length: a.length + 1 }, () => Array.from({ length: b.length + 1 }, () => 0));
  const em = (i: number, j: number) => t[i]?.[j] ?? 0;
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      (t[i] as number[])[j] = a[i] === b[j] ? em(i + 1, j + 1) + 1 : Math.max(em(i + 1, j), em(i, j + 1));
    }
  }
  const saida = a.map((): number | null => null);
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) saida[i++] = j++;
    else if (em(i + 1, j) >= em(i, j + 1)) i++;
    else j++;
  }
  return saida;
}

/** O texto da fala mudou: a âncora segue a mesma palavra. Se ela sumiu, guarda o nome e a posição mais próxima. */
export function seguirPalavra(antes: string, depois: string, ancora: AncoraDePalavra): AncoraDePalavra {
  const velhas = separar(antes);
  const novas = separar(depois);
  const { indice: velho, achou } = localizar(antes, ancora);
  const onde = posicoes(novas, ancora.palavra);
  const mesmoLugar = achou ? alinhar(velhas, novas)[velho] : null;
  const novo = mesmoLugar ?? onde.toSorted((x, y) => Math.abs(x - velho) - Math.abs(y - velho))[0];
  if (novo !== undefined && onde.includes(novo)) return { ...ancora, indice: novo, vez: onde.indexOf(novo) + 1 };
  const proporcao = velho / Math.max(1, velhas.length - 1);
  return { ...ancora, indice: Math.round(proporcao * (novas.length - 1)) };
}
