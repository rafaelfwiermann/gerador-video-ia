/** O que a tela do editor lembra enquanto está aberta. Nada disto é gravado no vídeo. */
import { atual } from '../aberto.js';

export const ed = {
  /** @type {import('../previa.js').Previa | null} */
  previa: null,
  /** O que está escolhido: { tipo: 'cena' | 'peca', cena, id } ou null, que vale como "a cena da agulha" */
  sel: null,
  aba: 'cena',
  /** Uma página dentro da aba, como a busca de fotos: { tipo, ... } */
  sub: null,
  /** A ação ou câmera aberta no painel, pelo id */
  aberta: null,
  /** O painel do lado está aberto? */
  lado: true,
  /** O painel do lado virou a conferência antes do MP4? */
  conferindo: false,
  /** Linha do tempo aberta, em vez da tira de cenas */
  completa: false,
  /** Zoom da linha do tempo: pixels por segundo */
  pps: 90,
  /** Altura que a pessoa deu à linha do tempo, em pixels */
  alturaDaLinha: null,
  /** O que a IA mudou e a pessoa ainda não fechou: { antes, versoes: [], lista, cenas } */
  daIa: null,
};

/*
 * As partes do editor se avisam por aqui: "sel" (escolheu outra coisa), "painel" (é preciso redesenhar o lado),
 * "verificou" (chegaram os avisos) e "editar" (sair da conferência).
 */
const sinais = new EventTarget();
export function aoSinal(nome, fazer) {
  sinais.addEventListener(nome, fazer);
  return () => sinais.removeEventListener(nome, fazer);
}
export const sinal = (nome) => sinais.dispatchEvent(new Event(nome));

export function selecionar(sel, { aba = sel ? 'cena' : null } = {}) {
  ed.sel = sel;
  ed.sub = null;
  if (aba) {
    ed.aba = aba;
    ed.lado = true;
  }
  sinal('sel');
}

/** A cena que está na agulha: { cena, i, local } ou null. */
export function cenaEm(instante) {
  const { cenas } = atual.linha;
  if (!cenas.length) return null;
  const achada = cenas.findLastIndex((c) => c.inicio <= instante + 0.001);
  const i = Math.max(0, achada);
  return { cena: cenas[i], i, local: instante - cenas[i].inicio };
}

export const cenaNoTempo = (id) => atual.linha.cenas.find((c) => c.id === id);
export const cenaPorId = (id) => atual.cenas.find((c) => c.id === id);

/** A cena em que a pessoa está: a escolhida ou a da agulha. */
export function cenaAtual() {
  const daSel = ed.sel?.cena && cenaPorId(ed.sel.cena);
  if (daSel) return daSel;
  const aqui = cenaEm(ed.previa.tempo);
  return aqui ? cenaPorId(aqui.cena.id) : null;
}

/** Todas as peças de uma cena, com o caminho de cada uma no histórico. */
export function pecasDaCena(cena) {
  const com = (lista, caminho) => lista.map((peca) => ({ peca, caminho: `${caminho} > ${peca.id}` }));
  const raiz = `cenas > ${cena.id}`;
  return [
    ...com(cena.falas, `${raiz} > falas`),
    ...com(cena.elementos, `${raiz} > elementos`),
    ...cena.elementos.flatMap((e) => (e.itens ? com(e.itens, `${raiz} > elementos > ${e.id} > itens`) : [])),
    ...com(cena.sons, `${raiz} > sons`),
    ...(cena.animacao ? [...com(cena.animacao.acoes, `${raiz} > animacao > acoes`), ...com(cena.animacao.camera, `${raiz} > animacao > camera`)] : []),
  ];
}
export const acharPeca = (cena, id) => pecasDaCena(cena).find((p) => p.peca.id === id) ?? null;

/** A peça escolhida, lida do vídeo de agora. */
export function pecaEscolhida() {
  if (ed.sel?.tipo !== 'peca') return null;
  const cena = cenaPorId(ed.sel.cena);
  return cena ? (acharPeca(cena, ed.sel.id)?.peca ?? null) : null;
}

/** O som ou a fala escolhida na linha do tempo. */
export function somEscolhido() {
  if (ed.sel?.tipo !== 'som') return null;
  return cenaPorId(ed.sel.cena)?.sons.find((s) => s.id === ed.sel.id) ?? null;
}
export function falaEscolhida() {
  if (ed.sel?.tipo !== 'fala') return null;
  return cenaPorId(ed.sel.cena)?.falas.find((f) => f.id === ed.sel.id) ?? null;
}

/** Um instante em que tudo da cena já apareceu, para mostrar a cena parada. */
export function instanteBom(cena) {
  const entradas = cena.pecas.filter((p) => p.campo === 'entra' && p.instante < cena.fim - 0.05).map((p) => p.instante + 0.9);
  const saidas = cena.pecas.filter((p) => p.campo === 'sai' && p.instante > cena.inicio).map((p) => p.instante - 0.05);
  const cedo = Math.max(cena.inicio + Math.min(1.5, cena.duracao * 0.6), ...entradas);
  return Math.min(cedo, cena.fim - 0.08, ...saidas.filter((s) => s > cena.inicio + 0.5));
}

export function mostrarCena(id) {
  const cena = cenaNoTempo(id);
  if (!cena) return;
  ed.previa.parar();
  ed.previa.ir(instanteBom(cena));
}

/** Toca um pedacinho em volta de um instante, para ouvir o que acabou de mudar. */
export function tocarEmVolta(instante, antes = 0.9, depois = 1.4) {
  ed.previa.parar();
  ed.previa.ir(Math.max(0, instante - antes));
  ed.previa.tocar({ ate: Math.min(instante + depois, atual.linha.duracao) });
}

/** Nome curto da cena, para a tira e a linha do tempo. */
export function nomeDaCena(cena) {
  if (cena.titulo) return cena.titulo;
  const texto = cena.elementos.find((e) => e.tipo === 'texto' && e.papel !== 'chapeu')?.texto;
  return texto ?? cena.falas[0]?.texto ?? 'Cena sem texto';
}

export const novoId = (nome) => `${nome}-${crypto.randomUUID().slice(0, 8)}`;
