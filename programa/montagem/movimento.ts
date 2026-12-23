/** Movimentos que não dependem de sorteio nem de relógio: o mesmo instante dá sempre a mesma imagem. */
import type { Cena } from '../modelo/esquema.ts';

type NoAr = Exclude<Cena['ar'], 'nenhum'>;
/** Número entre 0 e 1 que parece sorteado, mas é sempre o mesmo para o mesmo n. */
const sorte = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43_758.5453;
  return x - Math.floor(x);
};

/** Um azulejo de partículas que se repete. Anda um azulejo inteiro por volta, então a emenda não aparece. */
const JEITOS: Record<NoAr, { lado: number; quantas: number; segundos: number; anda: [number, number]; desenho: (x: number, y: number, s: number) => string }> = {
  poeira: { lado: 60, quantas: 14, segundos: 26, anda: [1, -1], desenho: (x, y, s) => `<circle cx="${x}" cy="${y}" r="${0.12 + s * 0.3}" fill="#ffe9b8" opacity="${0.25 + s * 0.5}"/>` },
  bolhas: { lado: 70, quantas: 9, segundos: 14, anda: [0, -1], desenho: (x, y, s) => `<circle cx="${x}" cy="${y}" r="${0.5 + s * 1.5}" fill="#fff" fill-opacity=".08" stroke="#fff" stroke-width=".18" opacity="${0.35 + s * 0.4}"/>` },
  chuva: { lado: 50, quantas: 22, segundos: 0.9, anda: [-0.2, 1], desenho: (x, y, s) => `<path d="M${x} ${y}l${-0.7 - s * 0.6} ${3.5 + s * 3}" stroke="#dceaf2" stroke-width=".14" opacity="${0.25 + s * 0.4}"/>` },
  vento: { lado: 80, quantas: 7, segundos: 3.4, anda: [1, 0], desenho: (x, y, s) => `<path d="M${x} ${y}q${4 + s * 4} ${-1.2 + s * 2.4} ${9 + s * 9} 0" fill="none" stroke="#fff" stroke-width=".2" stroke-linecap="round" opacity="${0.16 + s * 0.3}"/>` },
};

/** Três camadas, de tamanho e velocidade diferentes: só três animações, por mais partículas que apareçam. */
export function noAr(jeito: Cena['ar'], duracao: number): string {
  if (jeito === 'nenhum') return '';
  const { lado, quantas, segundos, anda, desenho } = JEITOS[jeito];
  const camadas = [1, 0.72, 1.35].map((escala, camada) => {
    const n2 = (n: number) => Math.round(n * 100) / 100;
    let formas = '';
    for (let i = 0; i < quantas; i++) {
      const semente = camada * 100 + i * 3;
      const [x, y, s] = [n2(sorte(semente) * lado), n2(sorte(semente + 1) * lado), sorte(semente + 2)];
      // Quem passa da borda aparece também do outro lado do azulejo.
      for (const dx of [0, -lado]) for (const dy of [0, -lado]) formas += desenho(x + dx, y + dy, n2(s));
    }
    const azulejo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lado} ${lado}">${formas}</svg>`;
    const tamanho = n2(lado * escala);
    const volta = n2(segundos * (camada === 1 ? 1.3 : 1));
    const estilo = [
      `inset:-${tamanho}cqmin`,
      `background:url(data:image/svg+xml;base64,${Buffer.from(azulejo).toString('base64')}) 0 0/${tamanho}cqmin ${tamanho}cqmin`,
      `--ax:${n2(anda[0] * tamanho)}cqmin`,
      `--ay:${n2(anda[1] * tamanho)}cqmin`,
      `animation:passa ${volta}s linear 0s ${Math.ceil(duracao / volta) + 1} both`,
    ];
    return `<i style="${estilo.join(';')}"></i>`;
  });
  return `<div class="ar">${camadas.join('')}</div>`;
}

/** Os valores de uma contagem até o número escrito, no mesmo formato: "1.500 km" passa por "300 km". */
export function contagem(texto: string, passos = 16): string[] {
  const achado = /\d[\d.]*(?:,\d+)?/.exec(texto);
  if (!achado) return [texto];
  const [escrito] = achado;
  const casas = escrito.split(',')[1]?.length ?? 0;
  const valor = Number(escrito.replaceAll('.', '').replace(',', '.'));
  const formato = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: escrito.includes('.') });
  const valores = Array.from({ length: passos - 1 }, (_, i) => {
    const k = 1 - (1 - i / (passos - 1)) ** 3;
    return texto.replace(escrito, formato.format(valor * k));
  });
  return [...new Set([...valores, texto])];
}
