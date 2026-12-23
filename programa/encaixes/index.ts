import { imagensDeMentira, motor3dDeMentira, palavrasDeMentira, vozDeMentira } from './mentira.ts';
import type { Encaixes } from './tipos.ts';

/** O que está ligado hoje. Trocar uma peça de mentira pela real é trocar uma linha aqui. */
export const encaixesAtuais = (): Encaixes => ({
  voz: vozDeMentira,
  palavras: palavrasDeMentira,
  imagens: imagensDeMentira,
  motor3d: motor3dDeMentira,
  exportador: null,
});
