import { join } from 'node:path';
import type { Ajustes } from '../ajustes/ajustes.ts';
import { escritorClaude } from './escritor-claude.ts';
import { exportadorHyperframes } from './exportador.ts';
import { hyperframes } from './hyperframes.ts';
import { imagensReais } from './imagens.ts';
import { motor3dDeMentira, palavrasDeMentira, vozDeMentira } from './mentira.ts';
import { motor3d, motorInstalado } from './motor3d.ts';
import { olheiroClaude } from './olheiro-claude.ts';
import type { Encaixes } from './tipos.ts';

/** O que está ligado hoje. Trocar uma peça de mentira pela real é trocar uma linha aqui. */
export const encaixesAtuais = (casa: string, ajustes: Ajustes): Encaixes => ({
  escritor: escritorClaude(async () => (await ajustes.ler()).preferencias.modeloDeEscrita),
  voz: vozDeMentira,
  palavras: palavrasDeMentira,
  imagens: imagensReais(join(casa, '..', '_imagens'), {
    async escolhas() {
      const { preferencias, desligadas } = await ajustes.ler();
      // Chave que não abre (outro computador, outro usuário) desliga só o Pexels; as outras fontes não dependem dela.
      const chavePexels = desligadas.includes('pexels')
        ? null
        : await ajustes.chave('pexels').catch(async (erro: Error) => {
            await ajustes.anotar('pexels', { mensagem: erro.message, limite: false }).catch(() => {});
            return null;
          });
      return { chavePexels, compartilhaIgual: preferencias.aceitarCompartilhaIgual, desligadas };
    },
    anotar: (fonte, falha) => ajustes.anotar(fonte, falha && { mensagem: falha.message, limite: falha.limite }),
  }),
  olheiro: olheiroClaude(
    async () => (await ajustes.ler()).preferencias.modeloDeEscrita,
    () => ajustes.ligada('claude'),
  ),
  // Sem o motor instalado (npm run motor3d), o resto do programa continua funcionando.
  motor3d: motorInstalado() ? motor3d(process.env['GERADOR_3D'] === 'rascunho' ? 'rascunho' : 'normal') : motor3dDeMentira,
  quadros: hyperframes(casa),
  exportador: exportadorHyperframes(casa),
});
