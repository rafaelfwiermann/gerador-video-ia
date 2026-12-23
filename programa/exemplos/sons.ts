/** Sons dos exemplos, feitos em código: não dependem de licença de ninguém e saem sempre iguais. */
import { onda, wav } from '../som.ts';

const { sin, exp, PI, min, max } = Math;

/** Ruído que se repete igual em toda execução. */
function ruido(semente: number): () => number {
  let s = semente;
  return () => {
    s = (Math.imul(s, 1_664_525) + 1_013_904_223) >>> 0;
    return s / 2 ** 31 - 1;
  };
}

const sino = () =>
  onda(2.6, (t) =>
    [[1, 0.5, 1.4], [2, 0.3, 2], [2.76, 0.25, 3], [5.4, 0.12, 5]].reduce(
      (soma, [altura = 1, forca = 0, queda = 1]) => soma + forca * sin(2 * PI * 587 * altura * t) * exp(-queda * t),
      0,
    ) * min(1, t / 0.004) * 0.6,
  );

function vento(): Int16Array {
  const r = ruido(7);
  let suave = 0;
  return onda(3, (t) => {
    suave += 0.03 * (r() - suave);
    return suave * 2.6 * (0.6 + 0.4 * sin(2 * PI * 0.4 * t)) * min(1, t / 0.5, (3 - t) / 0.8);
  });
}

function estrondo(): Int16Array {
  const r = ruido(21);
  let suave = 0;
  return onda(2.4, (t) => {
    suave += 0.012 * (r() - suave);
    return (suave * 5 + 0.3 * sin(2 * PI * 46 * t)) * min(1, t / 0.15) * exp(-1.1 * t);
  });
}

/** Acordes calmos, 24 segundos. */
const musica = () => {
  const acordes = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]];
  return onda(24, (t) => {
    const acorde = acordes[Math.floor(t / 3) % 4] ?? [];
    const dentro = t % 3;
    const corpo = acorde.reduce((s, f, i) => s + sin(2 * PI * f * t) * exp(-0.9 * max(0, dentro - i * 0.25)) * (dentro > i * 0.25 ? 1 : 0), 0);
    return corpo * 0.16 * min(1, dentro / 0.02, (3 - dentro) / 0.1);
  });
};

export const SONS = { sino, vento, estrondo, musica };
export const arquivoDoSom = (nome: keyof typeof SONS): Buffer => wav(SONS[nome]());
