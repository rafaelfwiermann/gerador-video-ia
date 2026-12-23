/** Ferramentas pequenas usadas em toda a tela. */

export const $ = (seletor, raiz = document) => raiz.querySelector(seletor);
export const $$ = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];

export const esc = (texto) => String(texto ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Cria uma peça da tela. O que vier de fora em `html` precisa passar por `esc`. */
export function el(marca, classe = '', html = '') {
  const no = document.createElement(marca);
  if (classe) no.className = classe;
  if (html) no.innerHTML = html;
  if (marca === 'button') no.type = 'button';
  return no;
}

/** Botão com o que ele faz. */
export function botao(classe, html, aoClicar, nome) {
  const b = el('button', classe, html);
  b.addEventListener('click', aoClicar);
  if (nome) {
    b.title = nome;
    b.setAttribute('aria-label', nome);
  }
  return b;
}

export const limitar = (n, menor, maior) => Math.max(menor, Math.min(maior, n));
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
export const semAcento = (s) => (s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function tempo(segundos, comDecimo = false) {
  const s = Math.max(0, segundos);
  const m = Math.floor(s / 60);
  const resto = s - m * 60;
  return `${m}:${comDecimo ? resto.toFixed(1).padStart(4, '0') : String(Math.floor(resto + 1e-6)).padStart(2, '0')}`;
}
export const emSegundos = (s) =>
  `${s.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;

export function haQuanto(quando) {
  const minutos = (Date.now() - new Date(quando).getTime()) / 60_000;
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${Math.round(minutos)} min`;
  if (minutos < 60 * 24) return `há ${plural(Math.round(minutos / 60), 'hora', 'horas')}`;
  return `há ${plural(Math.round(minutos / 60 / 24), 'dia', 'dias')}`;
}

export const FORMATOS = {
  deitado: { nome: 'Deitado', uso: 'YouTube', largura: 1920, altura: 1080, classe: 'f-h' },
  em_pe: { nome: 'Em pé', uso: 'Shorts, TikTok', largura: 1080, altura: 1920, classe: 'f-v' },
  quadrado: { nome: 'Quadrado', uso: 'Feed', largura: 1080, altura: 1080, classe: 'f-q' },
};
export const TIPOS = { historia_animada: 'História animada', imagens_reais: 'Imagens reais' };
