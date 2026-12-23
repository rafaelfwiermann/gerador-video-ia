/**
 * O que uma história animada sabe mostrar. A lista mora em motor3d/catalogo.json e é a mesma que o motor confere.
 * Aqui o texto do vídeo ("acena rindo para a Lia") vira itens da lista; o motor nunca interpreta texto.
 */
import CATALOGO from '../../motor3d/catalogo.json' with { type: 'json' };
import type { CenaAnimada, Personagem } from './esquema.ts';

type Animacao = CenaAnimada['animacao'];

export type Lista = 'acoes' | 'objetos' | 'lugares';
export type Item<L extends Lista> = keyof (typeof CATALOGO)[L];
export type NomeDaAcao = Item<'acoes'>;
export type Objeto = Item<'objetos'>;
export type Direcao = keyof typeof CATALOGO.direcoes;
export type Expressao = keyof typeof CATALOGO.expressoes;

interface Entrada {
  descricao: string;
  palavras: string;
  parecidas?: string;
  objeto?: string;
}
const { pessoas } = CATALOGO;

/** Sem acento e em minúsculas, para comparar. */
export const simples = (texto: string): string => texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const casa = (regra: string | undefined, texto: string) => regra !== undefined && new RegExp(regra).test(texto);
const chaves = <T extends object>(o: T) => Object.keys(o) as (keyof T & string)[];
const achar = <T extends Record<string, string>>(tabela: T, texto: string) => chaves(tabela).find((k) => casa(tabela[k], texto));

/** Itens de uma lista, para quem precisa escolher: o escritor, a IA e a tela. */
export const itens = (lista: Lista): { nome: string; descricao: string }[] => Object.entries(CATALOGO[lista]).map(([nome, { descricao }]) => ({ nome, descricao }));

export const nomesDe = <L extends Lista>(lista: L) => Object.keys(CATALOGO[lista]) as (Item<L> & string)[];
export const EXPRESSOES = chaves(CATALOGO.expressoes);
export const DIRECOES = chaves(CATALOGO.direcoes);

/** `certo`: o texto fala mesmo desse item. Falso quer dizer que este é só o mais próximo. */
export interface Achado<N extends string> {
  nome: N;
  certo: boolean;
}

function procurar<L extends Lista>(lista: L, texto: string): Achado<Item<L> & string> | null {
  const tabela = CATALOGO[lista] as Record<string, Entrada>;
  const nomes = Object.keys(tabela) as (Item<L> & string)[];
  const limpo = simples(texto).trim();
  const igual = nomes.find((n) => n === limpo.replaceAll(' ', '_'));
  const nome = igual ?? nomes.find((n) => casa(tabela[n]?.palavras, limpo));
  if (nome) return { nome, certo: true };
  const perto = nomes.find((n) => casa(tabela[n]?.parecidas, limpo));
  return perto ? { nome: perto, certo: false } : null;
}

export const acaoDoCatalogo = (texto: string): Achado<NomeDaAcao> => procurar('acoes', texto) ?? { nome: 'conversa', certo: false };
export const lugarDoCatalogo = (texto: string): Achado<Item<'lugares'>> | null => procurar('lugares', texto);
export const expressaoDoCatalogo = (texto: string): Expressao | null => (Object.hasOwn(CATALOGO.expressoes, texto) ? (texto as Expressao) : (achar(CATALOGO.expressoes, simples(texto)) ?? null));

type Acao = Animacao['acoes'][number];

export type DeMao = Exclude<Objeto, 'sino'>;

/** Como cada ação aparece escrita na tela. Lida de volta por `acaoDoCatalogo`, dá a mesma ação. */
const FRASES: Record<NomeDaAcao, string> = {
  bola_estoura: 'sai da bola de neve, que estoura',
  bola_chega: 'uma bola de neve chega rolando',
  sino_preso: 'puxa a corda, mas o sino está congelado',
  toca_sino: 'toca o sino',
  toca_sineta: 'balança a sineta',
  entrega: 'entrega',
  morde: 'morde o pão',
  susto: 'leva um susto',
  festa: 'pula de alegria',
  grita: 'grita',
  escuta: 'escuta com a mão na orelha',
  medo: 'treme de medo',
  ri: 'ri',
  triste: 'abaixa a cabeça, triste',
  acena: 'acena',
  bravo: 'fica bravo, com as mãos na cintura',
  pensa: 'pensa com o dedo no queixo',
  dorme: 'dorme em pé',
  aponta: 'aponta',
  segura: 'segura',
  sai: 'vai embora',
  chega: 'chega andando',
  olha: 'olha',
  conversa: 'conversa',
};
const COM_ARTIGO: Record<DeMao, string> = { pao: 'o pão', sineta: 'a sineta', cesto: 'o cesto', papel: 'o papel', flor: 'a flor', caixa: 'o presente' };
const PARA_ONDE: Record<Direcao, string> = { sino: 'para o sino', cima: 'para cima', baixo: 'para baixo', lados: 'para os lados', tras: 'para trás', esquerda: 'para a esquerda', direita: 'para a direita' };

/** Um item do catálogo escrito em português, para guardar no vídeo. `para` é uma direção ou o nome de alguém. */
export function escreverAcao(nome: NomeDaAcao, objeto: DeMao | null, para: string): Pick<Acao, 'acao' | 'detalhe'> {
  const naMao = nome === 'segura' || nome === 'entrega' ? ` ${COM_ARTIGO[objeto ?? 'caixa']}` : '';
  const limpo = para.trim();
  return { acao: FRASES[nome] + naMao, detalhe: limpo in PARA_ONDE ? PARA_ONDE[limpo as Direcao] : limpo && `para ${limpo}` };
}
export const escreverLugar = (lugar: Item<'lugares'>): string => (lugar === 'dentro' ? 'dentro de casa' : lugar);

/** O que fica na mão nesta ação. O sino não é de mão. */
export function objetoDaAcao(acao: Pick<Acao, 'acao' | 'detalhe'>): Achado<DeMao> | null {
  const { nome } = acaoDoCatalogo(acao.acao);
  const { objeto } = CATALOGO.acoes[nome] as Entrada;
  if (nome !== 'segura' && (!objeto || objeto === 'sino')) return null;
  if (nome === 'toca_sineta' || nome === 'morde') return { nome: nome === 'morde' ? 'pao' : 'sineta', certo: true };
  // O verbo sai da procura: "pega" não é objeto.
  const dito = procurar('objetos', `${acao.acao} ${acao.detalhe}`);
  if (dito && dito.nome !== 'sino') return { nome: dito.nome, certo: dito.certo };
  return { nome: 'caixa', certo: false };
}

const direcaoDaAcao = (texto: string): Direcao | null => achar(CATALOGO.direcoes, simples(texto)) ?? null;

export interface Aparencia {
  corpo: 'alto' | 'baixo';
  escala: number;
  idoso: boolean;
  cabelo: string;
  chapeu: string;
  traje: string;
  bigode: boolean;
  barba: boolean;
  oculos: boolean;
  lenco: boolean;
  pele: string;
  cor: string;
  corClara: string;
  corDoCabelo: string;
  corDoChapeu: string;
}

const clarear = (cor: string, k: number) =>
  `#${[1, 3, 5].map((i) => Number.parseInt(cor.slice(i, i + 2), 16)).map((c) => Math.round(c + (255 - c) * k).toString(16).padStart(2, '0')).join('')}`;
const PELES = ['#ffd9b8', '#e0a87c', '#c98d62', '#8a5236'];
const ROUPAS = ['#2f7f9e', '#c8553d', '#6b8f3f', '#8a5a9e', '#d08a2e'];
const CABELOS = ['#3b2430', '#5a3421', '#251a22'];
const TIPOS_LIVRES = ['homem', 'mulher'] as const;

/** A cor que aparece antes no texto. */
function primeiraCor(texto: string): string | null {
  const achadas = Object.entries(pessoas.cores).map(([cor, regra]) => ({ cor, onde: texto.search(new RegExp(regra)) }));
  return achadas.filter((c) => c.onde >= 0).toSorted((a, b) => a.onde - b.onde)[0]?.cor ?? null;
}

/** Lê a descrição do personagem. O que ela não diz sai do id: sempre igual para o mesmo personagem. */
export function aparencia(p: Pick<Personagem, 'id' | 'aparencia' | 'roupa' | 'cor'>): Aparencia {
  // O id nasce do nome ("p-dona-cida") e nunca muda: trocar o nome não pode refazer desenho.
  const bruto = `${p.id.replaceAll('-', ' ')}. ${p.aparencia}. ${p.roupa}`.toLowerCase();
  const texto = simples(bruto);
  const sorte = [...p.id].reduce((n, c, i) => n + (c.codePointAt(0) ?? 0) * (i + 3), 0);
  const da = <T>(lista: readonly T[]) => lista[sorte % lista.length] as T;
  // "avó" e "avô" só se distinguem com o acento; o \b do JavaScript não conhece letras acentuadas.
  const comAvos = texto + (/avó(?![a-zà-ú])/.test(bruto) ? ' idosa' : /avô(?![a-zà-ú])/.test(bruto) ? ' idoso' : '');
  const tipo: (typeof pessoas.tipos)[keyof typeof pessoas.tipos] & { idoso?: boolean } = pessoas.tipos[chaves(pessoas.tipos).find((t) => casa(pessoas.tipos[t].palavras, comAvos)) ?? da(TIPOS_LIVRES)];
  const idoso = tipo.idoso ?? false;
  // "lenço amarelo" pinta o lenço, não a roupa.
  const ACESSORIO = /(?:chapeu|gorro|touca|boina|bone|lenco|cachecol|gravata)(?: de [a-z]+)?(?: [a-z]+)?/g;
  const doChapeu = texto.match(ACESSORIO)?.join(' ') ?? '';
  const daRoupa = texto.match(/(?:avental|camis[a-z]+|blusa|vestido|saia|casaco|jaqueta|paleto|capa|uniforme|roupa)(?: [a-z]+)?/g)?.join(' ') ?? '';
  const cor = (p.cor ?? primeiraCor(daRoupa) ?? primeiraCor(simples(p.roupa).replace(ACESSORIO, '')) ?? da(ROUPAS)).toLowerCase();
  const chapeu = achar(pessoas.chapeu, texto) ?? 'nenhum';
  return {
    corpo: tipo.corpo as Aparencia['corpo'],
    escala: tipo.escala,
    idoso,
    cabelo: achar(pessoas.cabelo, texto) ?? tipo.cabelo,
    chapeu,
    traje: achar(pessoas.traje, texto) ?? (idoso ? 'casaco' : da(['camisa', 'listrada', 'casaco'])),
    bigode: casa(pessoas.bigode, texto),
    barba: casa(pessoas.barba, texto),
    oculos: casa(pessoas.oculos, texto),
    lenco: casa(pessoas.lenco, texto),
    pele: achar(pessoas.pele, texto) ?? da(PELES),
    cor,
    corClara: clarear(cor, 0.78),
    corDoCabelo: achar(pessoas.corDoCabelo, texto) ?? (idoso ? '#dcd8e2' : da(CABELOS)),
    corDoChapeu: primeiraCor(doChapeu) ?? clarear(cor, 0.25),
  };
}

export interface AcaoPronta {
  nome: NomeDaAcao;
  expressao: Expressao | null;
  objeto: DeMao | null;
  /** Para onde ou para quem: uma direção da lista ou o id de um personagem. */
  para: string | null;
}

/** Quem o texto cita, fora quem faz a ação. */
const citado = (texto: string, menos: string | null, elenco: Pick<Personagem, 'id' | 'nome'>[]) => {
  const limpo = simples(texto).replace(/[^a-z0-9]+/g, ' ');
  return elenco.find((p) => p.id !== menos && simples(`${p.id} ${p.nome}`).split(/[^a-z0-9]+/).some((parte) => parte.length > 1 && !/^(seu|dona|d[aeo]s?|[ao]s)$/.test(parte) && ` ${limpo} `.includes(` ${parte} `)))?.id ?? null;
};

export function acaoPronta(acao: Pick<Acao, 'acao' | 'detalhe' | 'expressao' | 'personagem'>, elenco: Pick<Personagem, 'id' | 'nome'>[]): AcaoPronta {
  const texto = `${acao.acao} ${acao.detalhe}`;
  return {
    nome: acaoDoCatalogo(acao.acao).nome,
    expressao: expressaoDoCatalogo(acao.expressao),
    objeto: objetoDaAcao(acao)?.nome ?? null,
    para: citado(texto, acao.personagem, elenco) ?? direcaoDaAcao(texto),
  };
}

export interface CenarioPronto {
  lugar: Item<'lugares'>;
  /** Chão e telhados com neve, mesmo sem estar nevando. */
  neve: boolean;
  sino: boolean;
  /** Coberto de gelo: aparece, mas não balança. */
  sinoCongelado: boolean;
}

export function cenarioPronto(a: Pick<Animacao, 'lugar' | 'cenario' | 'clima' | 'acoes'>): CenarioPronto {
  const tudo = simples([a.lugar, a.cenario, ...a.acoes.map((x) => x.acao)].join('. '));
  const achado = lugarDoCatalogo(a.lugar) ?? lugarDoCatalogo(a.cenario);
  return {
    lugar: achado?.nome ?? 'campo',
    neve: a.clima === 'neve' || /\bneve|\bgelo\b|\bnevad|\bnevando/.test(tudo),
    sino: casa(CATALOGO.objetos.sino.palavras, tudo) || a.acoes.some((x) => (CATALOGO.acoes[acaoDoCatalogo(x.acao).nome] as Entrada).objeto === 'sino'),
    sinoCongelado: /\bsino [a-z ]*(gelo|gelad|congelad)/.test(tudo) || a.acoes.some((x) => acaoDoCatalogo(x.acao).nome === 'sino_preso'),
  };
}

/** O que a cena pede e o desenho não sabe fazer, com o que vai aparecer no lugar. */
export interface Troca {
  oQue: 'acao' | 'objeto' | 'lugar' | 'personagem' | 'ninguem' | 'lotado';
  pedido: string;
  aparece: string;
  /** Id da ação ou do personagem. */
  peca?: string;
}
/** Quantas pessoas cabem em uma cena; o motor corta no mesmo número. */
const CABEM = 6;

export function trocasDaCena(a: Pick<Animacao, 'lugar' | 'cenario' | 'acoes'>, elenco: Pick<Personagem, 'id' | 'nome' | 'papel' | 'aparencia' | 'roupa'>[]): Troca[] {
  const trocas: Troca[] = [];
  const pedido = a.lugar || a.cenario;
  const lugar = lugarDoCatalogo(a.lugar) ?? lugarDoCatalogo(a.cenario);
  if (pedido.trim() && !lugar?.certo) trocas.push({ oQue: 'lugar', pedido, aparece: CATALOGO.lugares[lugar?.nome ?? 'campo'].descricao });
  for (const x of a.acoes) {
    const { nome, certo } = acaoDoCatalogo(x.acao);
    const objeto = objetoDaAcao(x);
    if (!certo) trocas.push({ oQue: 'acao', pedido: x.acao, aparece: CATALOGO.acoes[nome].descricao, peca: x.id });
    else if (objeto && !objeto.certo) trocas.push({ oQue: 'objeto', pedido: x.acao, aparece: CATALOGO.objetos[objeto.nome].descricao, peca: x.id });
    if (!nome.startsWith('bola_') && !elenco.some((p) => p.id === x.personagem)) trocas.push({ oQue: 'ninguem', pedido: x.acao, aparece: '', peca: x.id });
  }
  const emCena = elenco.filter((p) => p.papel !== 'narrador' || a.acoes.some((x) => x.personagem === p.id));
  for (const p of emCena) {
    // "Gaivota, menina de tranças" é apelido de gente.
    const descrita = simples(p.aparencia);
    const gente = Object.values(pessoas.tipos).some((x) => casa(x.palavras, descrita));
    if (!gente && casa(pessoas.naoSaoGente, `${simples(p.nome)}. ${descrita}`)) trocas.push({ oQue: 'personagem', pedido: p.nome, aparece: 'uma pessoa', peca: p.id });
  }
  if (emCena.length > CABEM) trocas.push({ oQue: 'lotado', pedido: `${emCena.length} personagens`, aparece: `só os ${CABEM} primeiros` });
  return trocas;
}
