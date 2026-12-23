/** Toca um arquivo de som do vídeo, fora da prévia. Um de cada vez. */
import { recado } from './avisos.js';
import { naPrevia, pedir } from './servidor.js';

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

/** Grava e toca uma amostra da voz. Gravar pode levar alguns segundos; parar antes disso também funciona. */
export function tocarAmostra(voz, fim = () => {}) {
  let parar = null;
  let desistiu = false;
  void pedir('ouvir_voz', { voz }).then((r) => {
    if (desistiu) return;
    if (r.ok) parar = tocarSom(`data:${r.dados.tipo};base64,${r.dados.som}`, fim);
    else {
      recado(r.erro.mensagem);
      fim();
    }
  });
  return () => {
    if (parar) return void parar();
    desistiu = true;
    fim();
  };
}
