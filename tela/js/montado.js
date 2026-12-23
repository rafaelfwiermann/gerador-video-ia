/**
 * Lê a página que o programa monta para a prévia. É dela que saem as miniaturas e os sons: assim a tela mostra
 * exatamente o que o vídeo tem, sem uma segunda versão do desenho.
 */
import { FORMATOS, el, esc } from './base.js';
import { naPrevia } from './servidor.js';

const numero = (no, nome) => Number(no.getAttribute(nome));

function lerCena(secao, blocos, casa, cabeca, raiz, formato) {
  const inicio = numero(secao, 'data-start');
  const fim = inicio + numero(secao, 'data-duration');
  const bloco = blocos.find((b) => b.inicio >= inicio - 0.01 && b.inicio < fim - 0.01);
  // Na miniatura tudo já entrou: cada animação vai direto ao fim, menos as de saída, que esconderiam a peça.
  for (const no of secao.querySelectorAll('[style*="animation:some"]')) {
    if (!no.classList.contains('veu')) no.style.animation = '';
  }
  secao.style.animation = '';
  const filme = bloco ? `<video class="bloco" muted preload="metadata" src="${esc(bloco.arquivo)}#t=${(bloco.duracao * 0.6).toFixed(2)}"></video>` : '';
  const { largura, altura } = FORMATOS[formato];
  // Página presa de verdade: sem script, sem internet, só os arquivos deste vídeo.
  return `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${casa} data:; media-src ${casa}; font-src ${casa}; style-src 'unsafe-inline'"><base href="${casa}">${cabeca}<style>*, *::before, *::after { animation-duration: 1ms !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; }</style></head><body><div id="root" class="${raiz.className}" style="${esc(raiz.getAttribute('style'))};width:${largura}px;height:${altura}px">${filme}${secao.outerHTML}</div></body></html>`;
}

/** Busca a página montada e devolve as cenas (prontas para virar miniatura) e os sons, com os instantes. */
export async function lerMontado(video, formato) {
  const r = await fetch(naPrevia(video));
  if (!r.ok) throw new Error('A prévia não abriu.');
  const pagina = new DOMParser().parseFromString(await r.text(), 'text/html');
  const raiz = pagina.getElementById('root');
  const casa = new URL(naPrevia(video, ''), location.href).href;
  const cabeca = [...pagina.querySelectorAll('style')].filter((s) => !s.closest('#root')).map((s) => s.outerHTML).join('');
  const peca = (no) => ({
    id: no.id.replace(/^x-/, ''),
    arquivo: no.getAttribute('src'),
    inicio: numero(no, 'data-start'),
    duracao: numero(no, 'data-duration'),
  });
  const blocos = [...raiz.querySelectorAll('video.bloco')].map(peca);
  const cenas = new Map(
    [...raiz.querySelectorAll('section.cena')].map((s) => [s.id.slice(2), lerCena(s, blocos, casa, cabeca, raiz, formato)]),
  );
  const sons = [...raiz.querySelectorAll('audio')].map((a) => ({
    ...peca(a),
    volume: numero(a, 'data-volume'),
    trilha: numero(a, 'data-track-index'),
    corte: numero(a, 'data-media-start'),
  }));
  const legendas = [...raiz.querySelectorAll('p.legenda')].map((p) => ({ ...peca(p), texto: p.textContent }));
  return { cenas, sons, legendas };
}

/* ---------- miniaturas ---------- */

const escalas = new ResizeObserver((vistas) => {
  for (const { target, contentRect } of vistas) {
    if (contentRect.width) target.style.setProperty('--k', contentRect.width / Number(target.dataset.largura));
  }
});
// Só desenha a miniatura que está perto de aparecer: com 60 cenas, fazer todas de uma vez pesaria.
const perto = new IntersectionObserver(
  (vistas) => {
    for (const { target, isIntersecting } of vistas) {
      if (!isIntersecting) continue;
      perto.unobserve(target);
      desenhar(target);
    }
  },
  { rootMargin: '200px 400px' },
);
const codigos = new WeakMap();

function desenhar(no) {
  const { largura, altura } = no.dataset;
  const quadro = el('iframe');
  quadro.setAttribute('sandbox', '');
  quadro.tabIndex = -1;
  quadro.style.cssText = `width:${largura}px;height:${altura}px;transform:scale(var(--k, .07))`;
  quadro.srcdoc = codigos.get(no);
  // A antiga só sai quando a nova chega, para não piscar.
  quadro.addEventListener('load', () => no.replaceChildren(quadro), { once: true });
  no.append(quadro);
}

export function miniatura(codigo, formato) {
  const { largura, altura } = FORMATOS[formato];
  const no = el('span', 'palco mini');
  no.setAttribute('aria-hidden', 'true');
  no.style.setProperty('--prop', `${largura}/${altura}`);
  Object.assign(no.dataset, { largura, altura });
  if (!codigo) {
    no.append(el('b', '', 'Sem cena'));
    return no;
  }
  codigos.set(no, codigo);
  escalas.observe(no);
  perto.observe(no);
  return no;
}

/** Troca só se a cena mudou de verdade: mexer em uma cena não redesenha as outras 59. */
export function atualizarMiniatura(no, codigo) {
  if (codigos.get(no) === codigo) return;
  codigos.set(no, codigo);
  perto.unobserve(no);
  perto.observe(no);
}
