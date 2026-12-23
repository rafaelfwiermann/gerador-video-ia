/**
 * O vídeo inteiro mora em um arquivo só: video.json. É a única fonte da verdade.
 * O HTML do HyperFrames é sempre gerado a partir dele e pode ser apagado.
 */
import * as z from 'zod';

export const QUADROS_POR_SEGUNDO = 30;

const Id = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{0,47}$/, 'use letras minúsculas sem acento, números e hífen');
const Segundos = z.number().min(0).max(60);
const Volume = z.number().min(0).max(2);
const Porcento = z.number().min(-50).max(150);
const Cor = z.string().regex(/^#[0-9a-f]{6}$/i, 'use uma cor como #1f6f5c');
const Sha256 = z.string().regex(/^[0-9a-f]{64}$/);
/** Caminho dentro da pasta do vídeo, sempre com "/". A conferência de verdade é feita em guarda/caminhos.ts. */
const Arquivo = z.string().regex(/^(midia|entrada)\/[A-Za-z0-9._/-]+$/, 'o arquivo precisa estar em midia/ ou entrada/');

/* ---------- quando algo acontece: preso a uma palavra ou ao começo/fim da cena, nunca a segundos ---------- */

export const Ancora = z.discriminatedUnion('em', [
  z.strictObject({
    em: z.literal('palavra'),
    fala: Id,
    palavra: z.string().min(1).max(60),
    vez: z.number().int().min(1).default(1).describe('qual ocorrência da palavra na fala: 1 é a primeira'),
    ponto: z.enum(['inicio', 'fim']).default('inicio'),
    indice: z.number().int().min(0).optional().describe('posição na fala; o programa preenche'),
  }),
  z.strictObject({ em: z.literal('cena'), ponto: z.enum(['inicio', 'fim']) }),
]);
const NoComeco = Ancora.default({ em: 'cena', ponto: 'inicio' });

/* ---------- mídia e licença ---------- */

export const Licenca = z.strictObject({
  nome: z.string().min(1).max(200),
  uso: z.enum(['proprio', 'livre', 'com_credito', 'desconhecido']),
  autor: z.string().max(300),
  fonte: z.string().max(200),
  pagina: z.url({ protocol: /^https?$/ }).nullable().default(null),
  url: z.url({ protocol: /^https?$/ }).nullable().default(null),
});

export const Midia = z.strictObject({
  id: Id,
  tipo: z.enum(['imagem', 'video', 'som']),
  nome: z.string().min(1).max(200),
  arquivo: Arquivo,
  sha256: Sha256,
  duracao: z.number().positive().nullable().default(null),
  licenca: Licenca,
});

/* ---------- roteiro ---------- */

export const Personagem = z.strictObject({
  id: Id,
  nome: z.string().min(1).max(80),
  papel: z.enum(['narrador', 'personagem']),
  voz: z.strictObject({ id: z.string().min(1).max(80), velocidade: z.number().min(0.5).max(2).default(1) }),
  aparencia: z.string().max(1000).default('').describe('o que não couber em roupa, cor e jeito'),
  roupa: z.string().max(300).default(''),
  cor: Cor.nullable().default(null).describe('cor principal da roupa'),
  jeito: z.string().max(200).default('').describe('por exemplo: atrapalhado e teimoso'),
  volume: Volume.default(1),
  mudo: z.boolean().default(false),
});

export const Palavra = z.strictObject({ texto: z.string(), inicio: z.number().min(0), fim: z.number().min(0) });

/** Áudio de uma fala e o instante medido de cada palavra. Escrito só pelo programa. */
export const Gravacao = z.strictObject({
  arquivo: Arquivo,
  sha256: Sha256,
  duracao: z.number().positive(),
  palavras: z.array(Palavra),
  /** Com que texto e voz foi gravada. Se a fala mudar, a gravação deixa de valer. */
  pedido: Sha256,
  motor: z.string(),
  deMentira: z.boolean(),
});

export const Fala = z.strictObject({
  id: Id,
  personagem: Id,
  texto: z.string().trim().min(1).max(1000),
  jeito: z.string().max(400).default(''),
  pausaAntes: Segundos.default(0),
  gravacao: Gravacao.nullable().default(null),
});

/* ---------- o que aparece na tela ---------- */

const Lugar = z.strictObject({ x: Porcento, y: Porcento, largura: z.number().min(5).max(150) });
const base = { id: Id, entra: NoComeco, sai: Ancora.nullable().default(null) };

const Foto = z.strictObject({
  ...base,
  tipo: z.literal('foto'),
  midia: Id,
  camera: z.enum(['aproxima', 'afasta', 'direita', 'esquerda', 'parada']).default('aproxima'),
  zoom: z.number().min(1).max(3).default(1).describe('1 mostra a foto inteira no quadro; aproxima em volta do foco'),
  foco: z.strictObject({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).default({ x: 50, y: 50 }),
});
const VideoReal = z.strictObject({
  ...base,
  tipo: z.literal('video'),
  midia: Id,
  corte: z.number().min(0).max(36000).default(0).describe('de que ponto do arquivo original o trecho começa, em segundos'),
});
const Texto = z.strictObject({
  ...base,
  tipo: z.literal('texto'),
  papel: z.enum(['titulo', 'frase', 'numero', 'rotulo', 'topico', 'chapeu']),
  texto: z.string().trim().min(1).max(300),
  tamanho: z.number().min(0.3).max(3).default(1),
  cor: Cor.nullable().default(null),
  fundo: z.boolean().default(false),
  lugar: Lugar.nullable().default(null),
  entrada: z
    .enum(['sobe', 'aparece', 'cresce', 'digita', 'conta', 'nenhuma'])
    .default('sobe')
    .describe('digita: letra por letra; conta: o número sobe até o valor escrito'),
});
const Passos = z.strictObject({
  ...base,
  tipo: z.literal('passos'),
  tamanho: z.number().min(0.3).max(3).default(1),
  itens: z.array(z.strictObject({ id: Id, texto: z.string().trim().min(1).max(120), entra: NoComeco })).min(1).max(6),
});
const Comparar = z.strictObject({
  ...base,
  tipo: z.literal('comparar'),
  tamanho: z.number().min(0.3).max(3).default(1),
  itens: z
    .array(
      z.strictObject({
        id: Id,
        rotulo: z.string().trim().min(1).max(80),
        valor: z.number().min(0),
        mostra: z.string().max(80),
        entra: NoComeco,
      }),
    )
    .min(1)
    .max(6),
});
const Html = z.strictObject({
  ...base,
  tipo: z.literal('html'),
  codigo: z
    .string()
    .min(1)
    .max(100_000)
    .describe('HTML e CSS, sem script e sem internet. Anime com CSS e use as marcas: animation: x .4s both var(--sino)'),
  itens: z
    .array(z.strictObject({ id: Id, nome: z.string().regex(/^[a-z][a-z0-9-]{0,30}$/), entra: NoComeco }))
    .max(40)
    .default([])
    .describe('marcas: cada nome vira uma variável CSS com o instante da palavra, como --sino'),
});

export const Elemento = z.discriminatedUnion('tipo', [Foto, VideoReal, Texto, Passos, Comparar, Html]);

export const Som = z.strictObject({
  id: Id,
  midia: Id,
  entra: NoComeco,
  volume: Volume.default(1),
  corte: z.number().min(0).max(36000).default(0).describe('de que ponto do arquivo o som começa, em segundos'),
  duracao: z.number().min(0.05).max(3600).nullable().default(null).describe('quantos segundos tocam; null vai até o fim do arquivo'),
  atraso: z.number().min(0).max(600).default(0).describe('segundos depois da palavra; o programa preenche ao dividir um som'),
});

/* ---------- cenas ---------- */

const cenaBase = {
  id: Id,
  titulo: z.string().max(200).default(''),
  falas: z.array(Fala).max(60).default([]),
  elementos: z.array(Elemento).max(60).default([]),
  sons: z.array(Som).max(60).default([]),
  passagem: z.enum(['corte', 'escurece', 'desliza']).default('corte'),
  ar: z.enum(['nenhum', 'vento', 'chuva', 'poeira', 'bolhas']).default('nenhum').describe('movimento leve por cima da imagem'),
  respiroAntes: Segundos.default(0.35),
  respiroDepois: Segundos.default(0.55),
  duracaoMinima: z.number().min(0).max(600).default(0).describe('segundos; a cena cresce se a fala precisar de mais'),
};

export const Acao = z.strictObject({
  id: Id,
  personagem: Id.nullable().default(null),
  acao: z.string().trim().min(1).max(200).describe('por exemplo: acena, toca o sino, entrega o pão para a Cida. A lista do que o desenho sabe fazer está em opcoes'),
  detalhe: z.string().max(1000).default(''),
  expressao: z.string().max(60).default('').describe('cara do personagem: alegre, triste, surpreso, com medo...'),
  entra: NoComeco,
  sai: Ancora.nullable().default(null),
});
export const Tomada = z.strictObject({
  id: Id,
  plano: z.enum(['geral', 'medio', 'perto', 'detalhe', 'de_baixo']),
  movimento: z.enum(['parada', 'aproxima', 'afasta', 'acompanha', 'gira']).default('parada'),
  alvo: z.string().max(200).default(''),
  entra: NoComeco,
});
/** Bloco de vídeo feito pelo motor 3D, sem voz, música ou legenda. Escrito só pelo programa. */
export const Bloco = z.strictObject({
  arquivo: Arquivo,
  sha256: Sha256,
  duracao: z.number().positive(),
  pedido: Sha256,
  motor: z.string(),
  deMentira: z.boolean(),
});
export const Animacao = z.strictObject({
  lugar: z.string().max(200).default('').describe('por exemplo: praça do coreto'),
  hora: z.enum(['manha', 'tarde', 'entardecer', 'noite']).nullable().default(null),
  clima: z.enum(['limpo', 'neve', 'vento', 'chuva']).nullable().default(null),
  cenario: z.string().max(3000).default('').describe('o resto da descrição do lugar'),
  acoes: z.array(Acao).max(100).default([]),
  camera: z.array(Tomada).max(60).default([]),
  /** Sem uso: nenhuma operação escreve e o motor nunca recebe. Fica aqui para os vídeos já salvos continuarem abrindo. */
  codigo: z.string().max(200_000).nullable().default(null),
  bloco: Bloco.nullable().default(null),
});

export const CenaDeImagens = z.strictObject({
  ...cenaBase,
  tipo: z.literal('imagens_reais'),
  busca: z.string().max(200).default('').describe('o que procurar para a foto desta cena, se ela ainda não tem uma'),
});
export const CenaAnimada = z.strictObject({
  ...cenaBase,
  tipo: z.literal('historia_animada'),
  animacao: Animacao.prefault({}),
});
export const Cena = z.discriminatedUnion('tipo', [CenaDeImagens, CenaAnimada]);

/* ---------- vídeo ---------- */

const Trilha = z.strictObject({ volume: Volume, mudo: z.boolean().default(false) });

export const Formato = z.enum(['deitado', 'em_pe', 'quadrado']);
export const TipoDeVideo = z.enum(['imagens_reais', 'historia_animada']);
export const Visual = z.strictObject({
  estilo: z.enum(['documentario', 'cartaz', 'caderno', 'noticiario']).default('documentario'),
  cor: Cor.default('#1f6f5c'),
});
export const Legenda = z.strictObject({
  ligada: z.boolean().default(true),
  tamanho: z.enum(['P', 'M', 'G']).default('M'),
  posicao: z.enum(['baixo', 'meio', 'topo']).default('baixo'),
  destaque: z.boolean().default(true),
});
export const Musica = z.strictObject({ midia: Id.nullable().default(null), volume: Volume.default(1) });
export const Mixagem = z.strictObject({
  narracao: Trilha.default({ volume: 1, mudo: false }),
  personagens: Trilha.default({ volume: 1, mudo: false }),
  efeitos: Trilha.default({ volume: 0.7, mudo: false }),
  musica: Trilha.default({ volume: 0.2, mudo: false }),
});

export const Video = z.strictObject({
  esquema: z.literal(1),
  id: Id,
  versao: z.number().int().min(1),
  titulo: z.string().trim().min(1).max(200),
  tema: z.string().max(2000).default(''),
  tipo: TipoDeVideo.describe('tipo das cenas novas; um vídeo pode misturar os dois'),
  formato: Formato,
  duracaoAlvo: z.number().min(5).max(3600).nullable().default(null).describe('segundos pedidos ao criar; guia o roteiro, não corta nada'),
  visual: Visual.prefault({}),
  legenda: Legenda.prefault({}),
  musica: Musica.prefault({}),
  mixagem: Mixagem.prefault({}),
  avisosAceitos: z
    .array(z.strictObject({ aviso: z.string().max(200), marca: Sha256 }))
    .max(500)
    .default([])
    .describe('avisos que a pessoa viu e deixou como estão; a marca é do texto do aviso'),
  personagens: z.array(Personagem).max(40).default([]),
  midias: z.array(Midia).max(500).default([]),
  cenas: z.array(Cena).max(200).default([]),
});

export type Video = z.infer<typeof Video>;
export type Cena = z.infer<typeof Cena>;
export type CenaAnimada = z.infer<typeof CenaAnimada>;
export type Fala = z.infer<typeof Fala>;
export type Personagem = z.infer<typeof Personagem>;
export type Elemento = z.infer<typeof Elemento>;
export type Ancora = z.infer<typeof Ancora>;
export type AncoraDePalavra = Extract<Ancora, { em: 'palavra' }>;
export type Midia = z.infer<typeof Midia>;
export type Licenca = z.infer<typeof Licenca>;
export type Gravacao = z.infer<typeof Gravacao>;
export type Bloco = z.infer<typeof Bloco>;
export type Palavra = z.infer<typeof Palavra>;
export type Formato = z.infer<typeof Formato>;

export const TAMANHOS: Record<Formato, { largura: number; altura: number }> = {
  deitado: { largura: 1920, altura: 1080 },
  em_pe: { largura: 1080, altura: 1920 },
  quadrado: { largura: 1080, altura: 1080 },
};
