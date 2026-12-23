/**
 * Compara dois vídeos peça por peça e sabe desfazer só uma mudança.
 * Cada passo guarda o valor de antes e o de depois de um único ponto do vídeo.
 */
import { iguais } from './impressao.ts';

export type Passo =
  | { tipo: 'valor'; caminho: string[]; antes: unknown; depois: unknown }
  | { tipo: 'criou'; caminho: string[]; id: string; item: unknown; anteriores: string[] }
  | { tipo: 'apagou'; caminho: string[]; id: string; item: unknown; anteriores: string[] }
  | { tipo: 'ordem'; caminho: string[]; antes: string[]; depois: string[] };

export interface Conflito {
  onde: string;
  caminho: string[];
  motivo: string;
}

type Item = Record<string, unknown> & { id: string };
type Objeto = Record<string, unknown>;

/** Listas em que cada peça tem id próprio. As outras são trocadas por inteiro. */
const LISTAS = new Set(['personagens', 'midias', 'cenas', 'falas', 'elementos', 'itens', 'sons', 'acoes', 'camera']);
/** Valores que só fazem sentido inteiros. */
const INTEIROS = new Set(['entra', 'sai', 'gravacao', 'bloco', 'licenca', 'lugar', 'foco', 'voz']);
/** Feitos pelo programa a partir do resto: não contam como mudança de ninguém. */
const FEITOS_PELO_PROGRAMA = new Set(['gravacao', 'bloco']);
const FORA_DO_HISTORICO = new Set(['versao']);

const objeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v);
const idsDe = (lista: Item[]) => lista.map((i) => i.id);

export function diferenca(antes: Objeto, depois: Objeto, caminho: string[] = []): Passo[] {
  const passos: Passo[] = [];
  for (const chave of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
    if (caminho.length === 0 && FORA_DO_HISTORICO.has(chave)) continue;
    const a = antes[chave];
    const b = depois[chave];
    if (iguais(a, b)) continue;
    const aqui = [...caminho, chave];
    if (LISTAS.has(chave) && Array.isArray(a) && Array.isArray(b)) passos.push(...diferencaDeLista(a, b, aqui));
    else if (objeto(a) && objeto(b) && !INTEIROS.has(chave)) passos.push(...diferenca(a, b, aqui));
    else passos.push({ tipo: 'valor', caminho: aqui, antes: a, depois: b });
  }
  return passos;
}

function diferencaDeLista(antes: Item[], depois: Item[], caminho: string[]): Passo[] {
  const passos: Passo[] = [];
  const velhos = new Map(antes.map((i) => [i.id, i]));
  const novos = new Map(depois.map((i) => [i.id, i]));
  antes.forEach((item, n) => {
    if (!novos.has(item.id)) {
      passos.push({ tipo: 'apagou', caminho, id: item.id, item, anteriores: idsDe(antes.slice(0, n)) });
    }
  });
  depois.forEach((item, n) => {
    const velho = velhos.get(item.id);
    if (!velho) passos.push({ tipo: 'criou', caminho, id: item.id, item, anteriores: idsDe(depois.slice(0, n)) });
    // Trocar o tipo de uma peça muda todos os campos dela: vale como uma peça inteira.
    else if (velho['tipo'] !== item['tipo']) passos.push({ tipo: 'valor', caminho: [...caminho, `#${item.id}`], antes: velho, depois: item });
    else passos.push(...diferenca(velho, item, [...caminho, `#${item.id}`]));
  });
  const ordemVelha = idsDe(antes).filter((id) => novos.has(id));
  const ordemNova = idsDe(depois).filter((id) => velhos.has(id));
  if (!iguais(ordemVelha, ordemNova)) passos.push({ tipo: 'ordem', caminho, antes: ordemVelha, depois: ordemNova });
  return passos;
}

/** Anda até um ponto do vídeo. Devolve undefined se algo do caminho foi apagado. */
function pegar(raiz: unknown, caminho: string[]): unknown {
  let atual = raiz;
  for (const parte of caminho) {
    if (parte.startsWith('#')) atual = Array.isArray(atual) ? (atual as Item[]).find((i) => i.id === parte.slice(1)) : undefined;
    else atual = objeto(atual) ? atual[parte] : undefined;
    if (atual === undefined) return undefined;
  }
  return atual;
}

function trocar(raiz: Objeto, caminho: string[], valor: unknown): void {
  const pai = pegar(raiz, caminho.slice(0, -1));
  const chave = caminho.at(-1) ?? '';
  if (Array.isArray(pai)) {
    const n = (pai as Item[]).findIndex((i) => i.id === chave.slice(1));
    if (n >= 0) pai[n] = valor;
  } else if (objeto(pai)) {
    if (valor === undefined) delete pai[chave];
    else pai[chave] = valor;
  }
}

/** Tira o que o programa produz, para "gravei a voz" não parecer "alguém mexeu". */
function semProducao(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(semProducao);
  if (!objeto(valor)) return valor;
  return Object.fromEntries(
    Object.entries(valor).map(([k, v]) => [k, FEITOS_PELO_PROGRAMA.has(k) ? null : semProducao(v)]),
  );
}
export const mesmoConteudo =(a: unknown, b: unknown) => iguais(semProducao(a), semProducao(b));

function colocar(lista: Item[], item: Item, anteriores: string[]): void {
  const vizinho = anteriores.findLast((id) => lista.some((i) => i.id === id));
  const n = vizinho === undefined ? 0 : lista.findIndex((i) => i.id === vizinho) + 1;
  lista.splice(n, 0, item);
}

function reordenar(lista: Item[], ordem: string[]): Item[] {
  // As peças da mudança voltam à ordem antiga nos lugares que ocupam hoje; as outras não saem do lugar.
  const daMudanca = new Set(ordem.filter((id) => lista.some((i) => i.id === id)));
  const porId = new Map(lista.map((i) => [i.id, i]));
  const fila = ordem.filter((id) => daMudanca.has(id));
  return lista.map((i) => (daMudanca.has(i.id) ? (porId.get(fila.shift() ?? '') ?? i) : i));
}

export const nomeDoLugar = (caminho: string[]): string =>
  caminho.map((p) => (p.startsWith('#') ? p.slice(1) : p)).join(' > ');

/**
 * Desfaz os passos de UMA mudança sobre o vídeo de hoje, sem tocar no que veio depois.
 * Onde alguém mexeu no mesmo ponto, não desfaz e devolve o conflito.
 */
export function desfazerPassos<T extends Objeto>(hoje: T, passos: Passo[]): { video: T; conflitos: Conflito[]; desfeitos: number } {
  const video = structuredClone(hoje);
  const conflitos: Conflito[] = [];
  const pendentes: (() => void)[] = [];
  const conflito = (caminho: string[], motivo: string) => conflitos.push({ onde: nomeDoLugar(caminho), caminho, motivo });

  for (const p of passos) {
    const atual = pegar(hoje, p.caminho);
    if (p.tipo === 'valor') {
      // Voz e desenho são refeitos a partir do resto: nunca impedem um desfazer.
      if (FEITOS_PELO_PROGRAMA.has(p.caminho.at(-1) ?? '')) {
        if (iguais(atual, p.depois)) pendentes.push(() => trocar(video, p.caminho, structuredClone(p.antes)));
      } else if (pegar(hoje, p.caminho.slice(0, -1)) === undefined) conflito(p.caminho, 'esta peça foi apagada depois');
      else if (mesmoConteudo(atual, p.depois)) pendentes.push(() => trocar(video, p.caminho, structuredClone(p.antes)));
      else if (!mesmoConteudo(atual, p.antes)) conflito(p.caminho, 'este ponto foi mudado de novo depois');
      continue;
    }
    if (!Array.isArray(atual)) {
      conflito(p.caminho, 'esta peça foi apagada depois');
      continue;
    }
    const lista = atual as Item[];
    const aqui = p.tipo === 'ordem' ? p.caminho : [...p.caminho, `#${p.id}`];
    const listaNova = () => pegar(video, p.caminho) as Item[];
    if (p.tipo === 'criou') {
      const existe = lista.find((i) => i.id === p.id);
      if (existe && !mesmoConteudo(existe, p.item)) conflito(aqui, 'esta peça nasceu nesta mudança e foi alterada depois');
      else if (existe) pendentes.push(() => trocar(video, p.caminho, listaNova().filter((i) => i.id !== p.id)));
    } else if (p.tipo === 'apagou') {
      if (!lista.some((i) => i.id === p.id)) {
        pendentes.push(() => colocar(listaNova(), structuredClone(p.item) as Item, p.anteriores));
      }
    } else {
      const ordemDeHoje = idsDe(lista).filter((id) => p.depois.includes(id));
      const deixou = p.depois.filter((id) => ordemDeHoje.includes(id));
      if (iguais(ordemDeHoje, deixou)) pendentes.push(() => trocar(video, p.caminho, reordenar(listaNova(), p.antes)));
      else conflito(aqui, 'a ordem foi mudada de novo depois');
    }
  }
  for (const fazer of pendentes) fazer();
  return { video, conflitos, desfeitos: pendentes.length };
}

/** Só gravações e blocos: refazer é mais simples do que desfazer. */
export const soProducao = (passos: Passo[]): boolean =>
  passos.length > 0 && passos.every((p) => p.tipo === 'valor' && FEITOS_PELO_PROGRAMA.has(p.caminho.at(-1) ?? ''));

/** A mudança mexe em algum ponto que está dentro (ou em volta) deste caminho? */
export function tocaEm(passos: Passo[], caminho: string[]): boolean {
  return passos.some((p) => {
    const dele = p.tipo === 'criou' || p.tipo === 'apagou' ? [...p.caminho, `#${p.id}`] : p.caminho;
    const n = Math.min(dele.length, caminho.length);
    return iguais(dele.slice(0, n), caminho.slice(0, n));
  });
}
