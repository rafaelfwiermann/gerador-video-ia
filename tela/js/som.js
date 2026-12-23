/** Toca um arquivo de som do vídeo, fora da prévia. Um de cada vez. */
import { naPrevia } from './servidor.js';

let tocando = null;

/** Devolve como parar. `fim` é chamado uma vez, quando acaba ou é parado. */
export function tocarSom(endereco, fim = () => {}) {
  tocando?.();
  const audio = new Audio(endereco);
  let acabou = false;
  const parar = () => {
    if (acabou) return;
    acabou = true;
    audio.pause();
    if (tocando === parar) tocando = null;
    fim();
  };
  tocando = parar;
  audio.addEventListener('ended', parar);
  audio.addEventListener('error', parar);
  audio.play().catch(parar);
  return parar;
}
export const tocarDoVideo = (video, arquivo, fim) => tocarSom(naPrevia(video, arquivo), fim);
export const pararSom = () => tocando?.();
