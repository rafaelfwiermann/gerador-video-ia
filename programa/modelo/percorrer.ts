/** Um só lugar que sabe onde ficam as âncoras. Tudo que se prende a palavra passa por aqui. */
import type { Ancora, Cena, Fala, Midia, Video } from './esquema.ts';
import { arquivosDoHtml } from './html-seguro.ts';

export interface Preso {
  cena: Cena;
  /** id do que está preso: elemento, item, som, ação ou tomada */
  id: string;
  nome: string;
  campo: 'entra' | 'sai';
  ancora: Ancora;
  /** segundos depois da âncora */
  atraso: number;
  trocar: (nova: Ancora) => void;
}

type ComEntrada = { id: string; entra: Ancora; sai?: Ancora | null; atraso?: number };

function presosDe(cena: Cena, alvo: ComEntrada, nome: string): Preso[] {
  const lista: Preso[] = [
    { cena, id: alvo.id, nome, campo: 'entra', ancora: alvo.entra, atraso: alvo.atraso ?? 0, trocar: (a) => (alvo.entra = a) },
  ];
  if (alvo.sai) lista.push({ cena, id: alvo.id, nome, campo: 'sai', ancora: alvo.sai, atraso: 0, trocar: (a) => (alvo.sai = a) });
  return lista;
}

export function presosDaCena(cena: Cena): Preso[] {
  const lista: Preso[] = [];
  for (const e of cena.elementos) {
    lista.push(...presosDe(cena, e, e.tipo === 'texto' ? `texto "${e.texto}"` : e.tipo));
    if (e.tipo === 'passos') for (const i of e.itens) lista.push(...presosDe(cena, i, `passo "${i.texto}"`));
    if (e.tipo === 'html') for (const i of e.itens) lista.push(...presosDe(cena, i, `marca "${i.nome}"`));
    if (e.tipo === 'comparar') for (const i of e.itens) lista.push(...presosDe(cena, i, `barra "${i.rotulo}"`));
  }
  for (const s of cena.sons) lista.push(...presosDe(cena, s, `som ${s.midia}`));
  if (cena.tipo === 'historia_animada') {
    for (const a of cena.animacao.acoes) lista.push(...presosDe(cena, a, `ação "${a.acao}"`));
    for (const t of cena.animacao.camera) lista.push(...presosDe(cena, t, `câmera ${t.plano}`));
  }
  return lista;
}

export const presos = (video: Video): Preso[] => video.cenas.flatMap(presosDaCena);

export const falas = (video: Video): { cena: Cena; fala: Fala }[] =>
  video.cenas.flatMap((cena) => cena.falas.map((fala) => ({ cena, fala })));

export const temImagem = (cena: Cena): boolean => cena.elementos.some((e) => ['foto', 'video', 'html'].includes(e.tipo));

/** Cenas que pediram uma foto e ainda não têm imagem nenhuma. */
export const semFoto = (video: Video): Cena[] =>
  video.cenas.filter((c) => c.tipo === 'imagens_reais' && c.busca !== '' && !temImagem(c));

/** Só o que aparece ou toca, inclusive dentro de uma cena em HTML. */
export function midiasUsadas(video: Video): Midia[] {
  const noHtml = new Set(video.cenas.flatMap((c) => c.elementos.flatMap((e) => (e.tipo === 'html' ? arquivosDoHtml(e.codigo) : []))));
  const usadas = new Set([
    ...video.cenas.flatMap((c) => [...c.elementos.flatMap((e) => ('midia' in e ? [e.midia] : [])), ...c.sons.map((s) => s.midia)]),
    ...(video.musica.midia ? [video.musica.midia] : []),
  ]);
  return video.midias.filter((m) => usadas.has(m.id) || noHtml.has(m.arquivo));
}

/** Todos os ids de peças do vídeo, para nenhum se repetir. */
export function ids(video: Video): string[] {
  return [
    ...video.personagens.map((p) => p.id),
    ...video.midias.map((m) => m.id),
    ...video.cenas.flatMap((c) => [
      c.id,
      ...c.falas.map((f) => f.id),
      ...c.elementos.flatMap((e) => [e.id, ...('itens' in e ? e.itens.map((i) => i.id) : [])]),
      ...c.sons.map((s) => s.id),
      ...(c.tipo === 'historia_animada' ? [...c.animacao.acoes, ...c.animacao.camera].map((x) => x.id) : []),
    ]),
  ];
}
