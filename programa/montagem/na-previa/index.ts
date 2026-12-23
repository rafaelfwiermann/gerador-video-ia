/** Dois ajudantes que só existem na prévia tocando dentro da tela. O MP4 e os quadros não passam por eles. */
import { fileURLToPath } from 'node:url';

const nomes = ['leve.js', 'pecas.js'];

export const NA_PREVIA = {
  /** Vêm antes do motor, que guarda para si as funções do navegador assim que começa. */
  antes: nomes.map((n) => `<script src="../_motor/${n}"></script>`).join(''),
  arquivos: new Map(nomes.map((n) => [n, fileURLToPath(new URL(n, import.meta.url))])),
};
