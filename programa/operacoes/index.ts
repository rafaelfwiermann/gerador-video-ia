/**
 * O catálogo: tudo o que se pode fazer com um vídeo. A tela e a IA usam exatamente esta lista,
 * pela mesma porta (`executar`). Operação nova se escreve aqui dentro e aparece nos dois lados.
 */
import * as z from 'zod';
import { ErroDoPedido } from '../erros.ts';
import { operacoesDeAjuste } from './ajustes.ts';
import { operacoesDeAndamento } from './andamento.ts';
import { operacoesDeArquivo } from './arquivo.ts';
import { operacoesDeAviso } from './avisos.ts';
import { operacoesDeConfigurar } from './configurar.ts';
import { operacoesDeCriar } from './criar.ts';
import { operacoesDeExemplo } from './exemplo.ts';
import { operacoesDeLeitura } from './ler.ts';
import { operacoesDeMudanca } from './mudar.ts';
import { operacoesDeProducao } from './produzir.ts';
import { operacoesDeVer } from './ver.ts';
import type { Contexto, Operacao, Resposta } from './tipos.ts';

export const OPERACOES: readonly Operacao[] = [...operacoesDeLeitura, ...operacoesDeVer, ...operacoesDeCriar, ...operacoesDeMudanca, ...operacoesDeAjuste, ...operacoesDeAviso, ...operacoesDeArquivo, ...operacoesDeProducao, ...operacoesDeAndamento, ...operacoesDeExemplo, ...operacoesDeConfigurar];

const porNome = new Map(OPERACOES.map((o) => [o.nome, o]));

export const operacoesPara = (autor: Contexto['autor']): Operacao[] =>
  OPERACOES.filter((o) => o.quem === 'todos' || o.quem === autor);

const SEM_CODIGO = () =>
  new ErroDoPedido(
    'invalido',
    'Cena animada não aceita código. Quem monta o desenho é o programa, a partir de lugar, hora, clima, personagens, ações, expressões e câmera. Nada foi salvo.',
    'Tire o campo "codigo" e descreva a cena com acoes, camera e lugar.',
  );

export async function executar(ctx: Contexto, nome: string, bruto: unknown): Promise<Resposta> {
  const o = porNome.get(nome);
  if (!o) throw new ErroDoPedido('nao_encontrado', `Não existe a operação "${nome}".`, `Operações: ${operacoesPara(ctx.autor).map((x) => x.nome).join(', ')}.`);
  if (o.quem !== 'todos' && o.quem !== ctx.autor) {
    throw new ErroDoPedido('nao_permitido', `"${nome}" só pode ser feito pela pessoa, na tela.`, 'Peça à pessoa para fazer isso na tela.');
  }
  const lido = o.entrada.safeParse(bruto ?? {});
  if (!lido.success) {
    if (lido.error.issues.some((i) => i.code === 'unrecognized_keys' && i.keys.includes('codigo') && !i.path.includes('elementos'))) throw SEM_CODIGO();
    throw new ErroDoPedido('invalido', z.prettifyError(lido.error), 'Corrija os campos acima e envie de novo. Nada foi salvo.');
  }
  return o.fazer(ctx, lido.data as never);
}
