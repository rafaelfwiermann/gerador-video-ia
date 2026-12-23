import type * as z from 'zod';
import type { Ajustes } from '../ajustes/ajustes.ts';
import type { Encaixes } from '../encaixes/tipos.ts';
import type { Fila } from '../fila.ts';
import type { Autor, Guarda } from '../guarda/guarda.ts';

export interface Programa {
  guarda: Guarda;
  fila: Fila;
  encaixes: Encaixes;
  ajustes: Ajustes;
}
export interface Contexto extends Programa {
  autor: Exclude<Autor, 'programa'>;
}
export interface Imagem {
  nome: string;
  tipo: 'image/png' | 'image/jpeg';
  bytes: Uint8Array;
}
export interface Resposta {
  dados: Record<string, unknown>;
  /** O que fazer agora, em uma ou duas frases. Obrigatório em toda resposta. */
  proximo: string;
  imagens?: Imagem[];
}
export interface Operacao {
  nome: string;
  titulo: string;
  descricao: string;
  /** "pessoa": só a tela pode pedir. A IA nem vê a operação. */
  quem: 'todos' | 'pessoa';
  so_leitura: boolean;
  entrada: z.ZodObject;
  fazer: (ctx: Contexto, entrada: never) => Promise<Resposta>;
}

export const operacao = <E extends z.ZodObject>(
  o: Omit<Operacao, 'entrada' | 'fazer'> & { entrada: E; fazer: (ctx: Contexto, entrada: z.output<E>) => Promise<Resposta> },
): Operacao => o as unknown as Operacao;
