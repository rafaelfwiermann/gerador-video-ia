/** A tira de cenas, embaixo da prévia. */
import { $, $$, FORMATOS, botao, el, emSegundos } from '../base.js';
import { atual } from '../aberto.js';
import { atualizarMiniatura, miniatura } from '../montado.js';
import { cenaEm, ed, mostrarCena, nomeDaCena } from './estado.js';

export function tira(base) {
  let faixa = $('.tira', base);
  if (!faixa) {
    faixa = el('div', 'tira');
    faixa.setAttribute('role', 'group');
    faixa.setAttribute('aria-label', 'Cenas');
    base.replaceChildren(faixa);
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
    $('.t-info', no).innerHTML = `<b>${i + 1}</b><span>${emSegundos(noTempo.duracao)}</span>`;
    return no;
  });
  const mudou = novas.length !== velhas.size || novas.some((n, i) => faixa.children[i] !== n);
  if (mudou) faixa.replaceChildren(...novas);
}

function novaVista(id, codigo, formato) {
  const no = botao('tc', '', () => mostrarCena(id));
  no.dataset.id = id;
  const quadro = el('span', 't-quadro');
  quadro.append(miniatura(codigo, formato));
  no.append(quadro, el('span', 't-info'), el('i', 't-prog'));
  no.addEventListener('keydown', (e) => {
    const passo = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    e.stopPropagation();
    const todas = $$('.tc');
    todas[todas.indexOf(no) + passo]?.focus();
  });
  return no;
}

let vista = null;
/** Marca a cena que está na agulha e o quanto dela já passou. */
export function marcarVista(faixa) {
  const aqui = cenaEm(ed.previa.tempo);
  if (!aqui) return;
  const no = $(`.tc[data-id="${CSS.escape(aqui.cena.id)}"]`, faixa);
  if (!no) return;
  if (vista !== no || !no.classList.contains('vista')) {
    $$('.tc.vista', faixa).forEach((n) => n.classList.remove('vista'));
    no.classList.add('vista');
    vista = no;
    if (ed.previa.tocando) no.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  $('.t-prog', no).style.transform = `scaleX(${aqui.local / aqui.cena.duracao})`;
}
