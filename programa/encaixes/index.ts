import { escritorClaude } from './escritor-claude.ts';
import { hyperframes } from './hyperframes.ts';
import { imagensDeMentira, motor3dDeMentira, palavrasDeMentira, vozDeMentira } from './mentira.ts';
import type { Encaixes } from './tipos.ts';

/** O que está ligado hoje. Trocar uma peça de mentira pela real é trocar uma linha aqui. */
export const encaixesAtuais = (casa: string): Encaixes => ({
  escritor: escritorClaude,
  voz: vozDeMentira,
  palavras: palavrasDeMentira,
  imagens: imagensDeMentira,
  motor3d: motor3dDeMentira,
  quadros: hyperframes(casa),
  exportador: null, // o MP4 final ainda não está ligado
});
