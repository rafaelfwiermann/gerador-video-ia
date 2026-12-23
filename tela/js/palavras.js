/** Palavras da fala, do mesmo jeito que o programa as entende. */

/** "Trovão," e "trovao" contam como a mesma palavra. */
export const semEnfeite = (palavra) =>
  palavra
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^\p{L}\p{N}]/gu, '');

/** Tira a pontuação das pontas: "sino," vira "sino". */
export const limpa = (palavra) => palavra.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || palavra;

/** Em que palavra da fala a peça está presa hoje. -1 se a palavra saiu da fala. */
export function posicaoDa(preso, fala) {
  if (preso?.em !== 'palavra' || preso.fala !== fala.id) return -1;
  const alvo = semEnfeite(preso.palavra);
  let vez = 0;
  return fala.palavras.findIndex((p) => semEnfeite(p.texto) === alvo && ++vez === preso.vez);
}

/** Como o programa recebe "presa à palavra número `i` desta fala". */
export function prenderEm(fala, i) {
  const palavra = limpa(fala.palavras[i].texto);
  const alvo = semEnfeite(palavra);
  const vez = fala.palavras.slice(0, i + 1).filter((p) => semEnfeite(p.texto) === alvo).length;
  return { em: 'palavra', fala: fala.id, palavra, vez };
}
