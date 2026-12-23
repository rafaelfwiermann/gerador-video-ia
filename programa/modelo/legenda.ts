/** Divide as falas em pedaços de legenda parecidos, sem deixar palavra sozinha. */
import type { Palavra, Video } from './esquema.ts';
import type { LinhaDoTempo } from './tempo.ts';

export interface Pedaco {
  inicio: number;
  fim: number;
  palavras: Palavra[];
}

export function legendas(video: Video, linha: LinhaDoTempo): Pedaco[] {
  const maximo = video.formato === 'deitado' ? 38 : 22;
  const pedacos: Pedaco[] = [];
  for (const fala of linha.cenas.flatMap((c) => c.falas)) {
    const frases: Palavra[][] = [[]];
    for (const p of fala.palavras) {
      frases.at(-1)?.push(p);
      if (/[.?!:…]$/.test(p.texto)) frases.push([]);
    }
    for (const frase of frases.filter((f) => f.length)) {
      const letras = frase.reduce((s, p) => s + p.texto.length + 1, 0);
      const alvo = letras / Math.ceil(letras / maximo);
      let atual: Pedaco | null = null;
      let usadas = 0;
      for (const p of frase) {
        // Vírgula perto do fim do pedaço é um lugar melhor para quebrar.
        const naVirgula = usadas > alvo * 0.6 && atual?.palavras.at(-1)?.texto.endsWith(',');
        if (!atual || naVirgula || usadas + p.texto.length / 2 > alvo) {
          atual = { inicio: p.inicio, fim: p.fim, palavras: [] };
          pedacos.push(atual);
          usadas = 0;
        }
        atual.palavras.push(p);
        atual.fim = p.fim;
        usadas += p.texto.length + 1;
      }
    }
  }
  // Aparece um pouco antes, some um pouco depois e nunca encosta na próxima.
  return pedacos.map((p, i) => ({
    ...p,
    inicio: Math.max(0, p.inicio - 0.05),
    fim: Math.min(p.fim + 0.15, (pedacos[i + 1]?.inicio ?? linha.duracao + 1) - 0.05, linha.duracao),
  }));
}
