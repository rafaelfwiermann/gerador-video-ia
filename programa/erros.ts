export type CodigoDeErro =
  | 'versao_velha'
  | 'nao_encontrado'
  | 'invalido'
  | 'fora_da_pasta'
  | 'conflito'
  | 'sem_aprovacao'
  | 'nao_permitido'
  | 'falhou';

/** Erro que a pessoa ou a IA pode resolver. Sempre diz o próximo passo. */
export class ErroDoPedido extends Error {
  readonly codigo: CodigoDeErro;
  readonly proximo: string;
  readonly dados: Record<string, unknown>;

  constructor(codigo: CodigoDeErro, mensagem: string, proximo: string, dados: Record<string, unknown> = {}) {
    super(mensagem);
    this.name = 'ErroDoPedido';
    this.codigo = codigo;
    this.proximo = proximo;
    this.dados = dados;
  }
}
