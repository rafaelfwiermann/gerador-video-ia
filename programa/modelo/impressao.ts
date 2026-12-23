import { createHash } from 'node:crypto';
import type { Fala, Video } from './esquema.ts';

/** Texto igual para conteúdo igual, qualquer que seja a ordem das chaves. */
export function canonico(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map((v) => canonico(v ?? null)).join(',')}]`;
  if (valor && typeof valor === 'object') {
    const pares = Object.entries(valor)
      .filter(([, v]) => v !== undefined)
      .toSorted(([a], [b]) => (a < b ? -1 : 1));
    return `{${pares.map(([k, v]) => `${JSON.stringify(k)}:${canonico(v)}`).join(',')}}`;
  }
  return JSON.stringify(valor ?? null);
}

export const impressao = (valor: unknown): string => createHash('sha256').update(canonico(valor)).digest('hex');

export const iguais = (a: unknown, b: unknown): boolean => canonico(a) === canonico(b);

/** O que define a gravação de uma fala. Mudou qualquer um destes, precisa gravar de novo. */
export function pedidoDeVoz(video: Video, fala: Fala) {
  const personagem = video.personagens.find((p) => p.id === fala.personagem);
  return { texto: fala.texto, jeito: fala.jeito, voz: personagem?.voz ?? null };
}

export const gravacaoVale = (video: Video, fala: Fala): boolean =>
  fala.gravacao !== null && fala.gravacao.pedido === impressao(pedidoDeVoz(video, fala));
