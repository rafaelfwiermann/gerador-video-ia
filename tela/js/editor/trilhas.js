/** As trilhas de som do vídeo aberto: narração, uma por personagem que fala, efeitos e música. */
import { atual } from '../aberto.js';

export function trilhaDaFala(fala) {
  const quem = atual.dados.personagens.find((p) => p.id === fala.personagem);
  return quem && quem.papel !== 'narrador' ? `personagem:${quem.id}` : 'narracao';
}

/** [{ id, nome, icone, classe, volume, mudo }], na ordem em que aparecem. Só entra personagem que fala. */
export function trilhas() {
  const { mixagem } = atual.dados.ajustes;
  const falam = new Set(atual.cenas.flatMap((c) => c.falas.map((f) => f.personagem)));
  const narradores = atual.dados.personagens.filter((p) => p.papel === 'narrador');
  const pessoas = atual.dados.personagens.filter((p) => p.papel !== 'narrador' && falam.has(p.id));
  return [
    { id: 'narracao', nome: 'Narração', icone: 'micro', classe: 't-narr', ...mixagem.narracao, vazia: !narradores.some((p) => falam.has(p.id)) },
    ...pessoas.map((p) => ({ id: `personagem:${p.id}`, nome: p.nome, icone: 'conversa', classe: 't-fala', volume: p.volume, mudo: p.mudo || mixagem.personagens.mudo, vazia: false })),
    { id: 'efeitos', nome: 'Efeitos', icone: 'som', classe: 't-efeito', ...mixagem.efeitos, vazia: !atual.cenas.some((c) => c.sons.length) },
    { id: 'musica', nome: 'Música', icone: 'musica', classe: 't-musica', ...mixagem.musica, vazia: !atual.dados.ajustes.musica.midia },
  ];
}

/** Os sons montados de uma trilha, com os instantes em que tocam. */
export function sonsDaTrilha(id) {
  const falas = new Map(atual.linha.cenas.flatMap((c) => c.falas.map((f) => [`voz-${f.id}`, trilhaDaFala(f)])));
  return atual.montado.sons.filter((s) => (falas.get(s.id) ?? (s.id === 'musica' ? 'musica' : 'efeitos')) === id);
}

/** Quando um som da cena começa e quanto dura, em segundos do vídeo. */
export function tempoDoSom(noTempo, som) {
  const preso = noTempo.pecas.find((p) => p.id === som.id && p.campo === 'entra');
  const inicio = preso?.instante ?? noTempo.inicio;
  const inteiro = atual.dados.midias.find((m) => m.id === som.midia)?.duracao ?? null;
  const duracao = som.duracao ?? (inteiro === null ? noTempo.fim - inicio : inteiro - (som.corte ?? 0));
  return { inicio, duracao, inteiro, perdida: preso?.perdida ?? false, preso: preso?.preso ?? null };
}
