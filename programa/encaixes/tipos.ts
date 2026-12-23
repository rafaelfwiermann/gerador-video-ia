/**
 * Encaixes: o lugar onde as peças pesadas se ligam ao programa.
 * Para ligar uma peça real, escreva um objeto com um destes formatos e troque em encaixes/index.ts.
 * Regras para todas: gravar só em `ctx.pasta`, parar quando `ctx.sinal` avisar e não falar com a internet
 * (só a busca de imagens e o escritor podem).
 */
import type { AcaoPronta, Aparencia, CenarioPronto } from '../modelo/catalogo.ts';
import type { Roteiro, TipoDeRoteiro } from '../modelo/roteiro.ts';
import type { CenaAnimada, Formato, Licenca, Palavra, Personagem } from '../modelo/esquema.ts';

export interface ContextoDoTrabalho {
  /** Pasta provisória, só deste trabalho. É apagada no fim. */
  pasta: string;
  sinal: AbortSignal;
  /** fracao de 0 a 1 */
  progresso: (fracao: number, texto: string) => void;
}

interface Peca {
  nome: string;
  /** Peça de teste. O resultado dela nunca entra em um MP4 final. */
  deMentira: boolean;
}

export interface Voz {
  id: string;
  nome: string;
  jeito: string;
}

export interface MotorDeVoz extends Peca {
  vozes(): Promise<Voz[]>;
  /** Grava uma fala. Devolve o caminho de um WAV dentro de ctx.pasta. */
  gravar(
    pedido: { texto: string; jeito: string; voz: string; velocidade: number },
    ctx: ContextoDoTrabalho,
  ): Promise<{ arquivo: string }>;
}

export interface MedidorDePalavras extends Peca {
  /**
   * Mede no áudio final o instante de cada palavra, em segundos desde o começo do arquivo.
   * Devolve exatamente as palavras de `palavras`, na mesma ordem.
   */
  medir(
    pedido: { arquivo: string; texto: string; palavras: string[]; duracao: number },
    ctx: ContextoDoTrabalho,
  ): Promise<Palavra[]>;
}

export interface PedidoDeRoteiro {
  tema: string;
  titulo: string | null;
  tipo: TipoDeRoteiro;
  formato: Formato;
  /** segundos */
  duracao: number;
  /** quantas palavras as falas somadas devem ter para dar essa duração */
  palavras: number;
  personagens: Pick<Personagem, 'nome' | 'papel' | 'aparencia' | 'roupa' | 'jeito'>[];
  /** O roteiro de hoje e o que mudar nele, quando é para reescrever. */
  anterior: string | null;
  mudar: string | null;
}
export interface Escritor extends Peca {
  /** Devolve o roteiro já conferido pelo formato em modelo/roteiro.ts. */
  escrever(pedido: PedidoDeRoteiro, ctx: ContextoDoTrabalho): Promise<Roteiro>;
  /** Diz se dá para usar agora, sem gastar nada. Lança FalhaDaConexao com o motivo. */
  testar?(sinal: AbortSignal): Promise<void>;
}

export interface ImagemAchada {
  /** Identificação na fonte; volta igual em `baixar`. */
  ref: string;
  titulo: string;
  largura: number;
  altura: number;
  miniatura: string | null;
  licenca: Licenca;
}

export interface Miniatura {
  tipo: 'image/jpeg' | 'image/png' | 'image/webp';
  base64: string;
}
export interface CenaParaEscolher {
  fala: string;
  busca: string;
  candidatas: { titulo: string; fonte: string; miniatura: Miniatura | null }[];
}
/** Quem olha as candidatas e diz quais servem. */
export interface Olheiro {
  /** Para cada cena, os índices que servem, do melhor ao pior (vazio: nenhum). null: não respondeu sobre ela. */
  escolher(cenas: CenaParaEscolher[], ctx: ContextoDoTrabalho): Promise<(number[] | null)[]>;
}

export interface BuscaDeImagens extends Peca {
  buscar(pedido: { texto: string; quantos: number }, sinal: AbortSignal): Promise<ImagemAchada[]>;
  baixar(imagem: ImagemAchada, ctx: ContextoDoTrabalho): Promise<{ arquivo: string }>;
  /** A miniatura de um achado, para a IA olhar. null quando não dá para pegar. */
  miniatura?(imagem: ImagemAchada, ctx: ContextoDoTrabalho): Promise<Miniatura | null>;
  /** Quanto falta, em ms, para uma fonte que pediu pausa curta voltar. 0: nenhuma. */
  pausa?(): Promise<number>;
  /** Fala de verdade com uma fonte. Lança FalhaDaConexao com o motivo. */
  testar?(fonte: string, sinal: AbortSignal): Promise<void>;
}

/**
 * Tudo que o motor 3D precisa: só itens do catálogo, números, cores e as palavras ditas (para a boca).
 * Os instantes são segundos desde o começo da cena, já calculados a partir da voz.
 */
export interface PedidoDeAnimacao extends CenarioPronto {
  formato: Formato;
  largura: number;
  altura: number;
  quadrosPorSegundo: number;
  quadros: number;
  duracao: number;
  hora: NonNullable<CenaAnimada['animacao']['hora']>;
  clima: NonNullable<CenaAnimada['animacao']['clima']>;
  personagens: ({ id: string; narra: boolean } & Aparencia)[];
  falas: { personagem: string; inicio: number; fim: number; palavras: Palavra[] }[];
  acoes: ({ personagem: string | null; entra: number; sai: number | null } & AcaoPronta)[];
  /** `alvo`: id de um personagem, "sino" ou null. */
  camera: (Pick<CenaAnimada['animacao']['camera'][number], 'plano' | 'movimento'> & { alvo: string | null; entra: number })[];
}

export interface Motor3D extends Peca {
  /** Devolve um bloco de vídeo sem voz, música ou legenda, com exatamente `quadros` quadros. */
  animar(pedido: PedidoDeAnimacao, ctx: ContextoDoTrabalho): Promise<{ arquivo: string; duracao: number }>;
}

export interface PedidoDeQuadros {
  /** Pasta com index.html e tudo o que ele usa. */
  montagem: string;
  instantes: number[];
}
export interface ProblemaVisual {
  codigo: string;
  texto: string;
  /** id da peça na página, se o conferidor souber */
  seletor: string | null;
  instante: number | null;
}
export interface Fotografo extends Peca {
  /** Uma imagem por instante, na mesma ordem. Com mais de uma, traz também folhas com todas. */
  fotografar(pedido: PedidoDeQuadros, ctx: ContextoDoTrabalho): Promise<{ quadros: string[]; folhas: string[] }>;
  /** Mede texto cortado, coisas fora da tela e contraste. */
  conferir(pedido: PedidoDeQuadros, ctx: ContextoDoTrabalho): Promise<ProblemaVisual[]>;
}

export interface PedidoDeMp4 {
  /** Pasta com index.html e tudo o que ele usa. */
  montagem: string;
  largura: number;
  altura: number;
  /** Quantos quadros o arquivo pronto precisa ter. */
  quadros: number;
  /** Se o vídeo tem algum som; um MP4 mudo por engano é recusado. */
  temSom: boolean;
}
export interface Exportador extends Peca {
  /** Gera o MP4 final a partir da montagem. Só é chamado com a aprovação da pessoa registrada. */
  exportar(pedido: PedidoDeMp4, ctx: ContextoDoTrabalho): Promise<{ arquivo: string }>;
}

export interface Encaixes {
  escritor: Escritor;
  voz: MotorDeVoz;
  palavras: MedidorDePalavras;
  imagens: BuscaDeImagens;
  /** Sem ele, ou sem resposta dele, entra a primeira foto da lista. */
  olheiro?: Olheiro;
  motor3d: Motor3D;
  quadros: Fotografo;
  exportador: Exportador | null;
}
