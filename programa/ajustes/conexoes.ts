/**
 * Os serviços de fora que o programa sabe usar. Um serviço novo (outra fonte de fotos, imagem ou vídeo com IA)
 * é mais um item aqui, com um teste que funcione; a tela e a IA o recebem sem mudar nada.
 */
import type { Encaixes } from '../encaixes/tipos.ts';

export interface Conexao {
  id: string;
  nome: string;
  grupo: 'imagens' | 'escrita';
  paraQue: string;
  /** Só para quem usa chave. */
  chave?: { formato: RegExp; ondePegar: string; variavel: string };
  /** Fala de verdade com o serviço. Sai sem erro se está tudo certo; falha conhecida é FalhaDaConexao. */
  testar: (encaixes: Encaixes, sinal: AbortSignal) => Promise<void>;
}

const naBusca = (id: string): Conexao['testar'] => async (encaixes, sinal) => {
  if (!encaixes.imagens.testar) throw new Error('sem teste');
  await encaixes.imagens.testar(id, sinal);
};

export const CONEXOES: readonly Conexao[] = [
  { id: 'wikimedia', nome: 'Wikimedia Commons', grupo: 'imagens', paraQue: 'Fotos de lugares, bichos, história e ciência. Funciona sem chave.', testar: naBusca('wikimedia') },
  { id: 'openverse', nome: 'Openverse', grupo: 'imagens', paraQue: 'Reforço quando faltam fotos. Sem chave, aceita poucas buscas por dia, e cada teste gasta uma.', testar: naBusca('openverse') },
  {
    id: 'pexels',
    nome: 'Pexels',
    grupo: 'imagens',
    paraQue: 'Fotos bonitas do dia a dia, sem precisar de crédito. A chave é gratuita.',
    chave: { formato: /^[A-Za-z0-9]{20,100}$/, ondePegar: 'https://www.pexels.com/api/', variavel: 'PEXELS_API_KEY' },
    testar: naBusca('pexels'),
  },
  {
    id: 'claude',
    nome: 'Claude Code',
    grupo: 'escrita',
    paraQue: 'Escreve os roteiros, com a conta do Claude em que você já entrou neste computador. Não usa chave.',
    async testar({ escritor }, sinal) {
      if (!escritor.testar) throw new Error('sem teste');
      await escritor.testar(sinal);
    },
  },
];

/** Falha que a pessoa entende. `limite`: é só esperar. */
export class FalhaDaConexao extends Error {
  readonly limite: boolean;
  constructor(mensagem: string, limite = false) {
    super(mensagem);
    this.limite = limite;
  }
}
