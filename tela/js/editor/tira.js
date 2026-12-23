/** A tira de cenas, embaixo da prévia. */
import { $, $$, FORMATOS, botao, el, emSegundos } from '../base.js';
import { atual } from '../aberto.js';
import { ico } from '../icones.js';
import { atualizarMiniatura, miniatura } from '../montado.js';
import { moverCena } from './acoes.js';
import { cenaEm, ed, mostrarCena, nomeDaCena, selecionar } from './estado.js';
import { abrirNovaCena } from './nova-cena.js';

export function tira(base) {
  let faixa = $('.tira', base);
  if (!faixa) {
    faixa = el('div', 'tira');
    faixa.setAttribute('role', 'group');
    faixa.setAttribute('aria-label', 'Cenas');
    base.replaceChildren(faixa);
    arrastarOrdem(faixa, '.tc');
  }
  const { formato } = atual.dados;
  if (faixa.dataset.formato !== formato) faixa.replaceChildren();
  faixa.dataset.formato = formato;
  faixa.className = `tira ${FORMATOS[formato].classe}`;

  // Reaproveita o que já está na tela: mexer em uma cena não refaz as outras.
  const velhas = new Map($$('.tc', faixa).map((n) => [n.dataset.id, n]));
  const novas = atual.linha.cenas.map((noTempo, i) => {
    const cena = atual.cenas[i];
    const codigo = atual.montado.cenas.get(cena.id);
    const no = velhas.get(cena.id) ?? novaVista(cena.id, codigo, formato);
    atualizarMiniatura($('.palco', no), codigo);
    no.setAttribute('aria-label', `Cena ${i + 1}: ${nomeDaCena(cena)}, ${emSegundos(noTempo.duracao)}`);
    const conferir = noTempo.pecas.some((p) => p.perdida) ? `<em title="Há algo preso a uma palavra que saiu da fala">${ico('pino', 14)}</em>` : '';
    const daIa = ed.daIa?.cenas.has(cena.id) ? '<em class="ia">IA</em>' : '';
    $('.t-info', no).innerHTML = `<b>${i + 1}</b><span>${emSegundos(noTempo.duracao)}</span>${conferir}${daIa}`;
    return no;
  });
  const nova = $('.t-nova', faixa) ?? botaoNovaCena();
  const todas = [...novas, nova];
  if (todas.length !== faixa.children.length || todas.some((n, i) => faixa.children[i] !== n)) {
    const { scrollLeft } = faixa;
    const foco = document.activeElement;
    faixa.replaceChildren(...todas);
    faixa.scrollLeft = scrollLeft;
    if (faixa.contains(foco)) foco.focus({ preventScroll: true });
  }
  marcarEscolhida(faixa);
}

function botaoNovaCena() {
  const b = botao('t-nova', `${ico('mais', 22)}<span>Nova cena</span>`, () => abrirNovaCena(b));
  b.setAttribute('aria-haspopup', 'dialog');
  return b;
}

export function irParaCena(id) {
  const vista = cenaEm(ed.previa.tempo)?.cena.id === id;
  selecionar({ tipo: 'cena', cena: id, id });
  if (!vista || ed.previa.tocando) mostrarCena(id);
}

function novaVista(id, codigo, formato) {
  const no = botao('tc', '', () => {
    if (!no.dataset.arrastada) irParaCena(id);
  });
  no.dataset.id = id;
  no.title = 'Arraste para mudar a ordem';
  const quadro = el('span', 't-quadro');
  quadro.append(miniatura(codigo, formato));
  no.append(quadro, el('span', 't-info'), el('i', 't-prog'));
  no.addEventListener('keydown', (e) => teclaDeCena(e, id, '.tc'));
  return no;
}

/** Setas andam entre as cenas; com Alt, mudam a ordem. */
export async function teclaDeCena(e, id, seletor) {
  const passo = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!passo) return;
  e.preventDefault();
  e.stopPropagation();
  const todas = $$(seletor);
  const i = todas.findIndex((n) => n.dataset.id === id);
  if (!e.altKey) return void todas[i + passo]?.focus();
  await moverCena(id, i + 1 + passo);
  $(`${seletor}[data-id="${CSS.escape(id)}"]`)?.focus();
}

export function marcarEscolhida(raiz) {
  for (const no of $$('.tc, .l-cena', raiz)) no.classList.toggle('sel', ed.sel?.cena === no.dataset.id);
}

/** Marca a cena que está na agulha e o quanto dela já passou. */
export function marcarVista(faixa) {
  const aqui = cenaEm(ed.previa.tempo);
  if (!aqui) return;
  const no = $(`.tc[data-id="${CSS.escape(aqui.cena.id)}"]`, faixa);
  if (!no) return;
  if (!no.classList.contains('vista')) {
    $$('.tc.vista', faixa).forEach((n) => n.classList.remove('vista'));
    no.classList.add('vista');
    if (ed.previa.tocando) no.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  $('.t-prog', no).style.transform = `scaleX(${aqui.local / aqui.cena.duracao})`;
}

/** Arrastar para mudar a ordem. Enquanto arrasta, só desloca os desenhos; salva ao soltar. */
export function arrastarOrdem(caixa, seletor, rola = caixa) {
  caixa.addEventListener('pointerdown', (inicio) => {
    const no = inicio.target.closest(seletor);
    if (inicio.button || !no || inicio.target.closest('.apara')) return;
    const todos = $$(seletor, caixa);
    const de = todos.indexOf(no);
    const lugares = todos.map((n) => ({ x: n.offsetLeft, l: n.offsetWidth }));
    const vao = lugares[1] ? lugares[1].x - lugares[0].x - lugares[0].l : 0;
    const rolagem = rola.scrollLeft;
    let ligado = false;
    let para = de;
    const controle = new AbortController();
    const { signal } = controle;
    const mover = (e) => {
      const dx = e.clientX - inicio.clientX + rola.scrollLeft - rolagem;
      if (!ligado && Math.abs(dx) < 6) return;
      if (!ligado) {
        ligado = true;
        no.setPointerCapture(inicio.pointerId);
        caixa.classList.add('arrastando');
        no.classList.add('na-mao');
        no.dataset.arrastada = '1';
      }
      no.style.transform = `translateX(${dx}px)`;
      const meio = lugares[de].x + lugares[de].l / 2 + dx;
      para = lugares.filter((r, i) => i !== de && meio > r.x + r.l / 2).length;
      todos.forEach((n, i) => {
        if (i === de) return;
        const passo = lugares[de].l + vao;
        n.style.transform = i > de && i <= para ? `translateX(${-passo}px)` : i < de && i >= para ? `translateX(${passo}px)` : '';
      });
    };
    const soltar = async (e) => {
      controle.abort();
      if (!ligado) return;
      setTimeout(() => delete no.dataset.arrastada, 0);
      if (e.type === 'pointerup') await moverCena(no.dataset.id, para + 1);
      caixa.classList.remove('arrastando');
      no.classList.remove('na-mao');
      todos.forEach((n) => (n.style.transform = ''));
    };
    addEventListener('pointermove', mover, { signal });
    addEventListener('pointerup', soltar, { signal });
    addEventListener('pointercancel', soltar, { signal });
  });
}
