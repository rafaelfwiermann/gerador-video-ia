/** O painel do lado: abas e o que está dentro delas. */
import { $, $$, botao, el } from '../base.js';
import { atual } from '../aberto.js';
import { ico } from '../icones.js';
import { abaCena } from './abas/cena.js';
import { abaElenco } from './abas/elenco.js';
import { abaCenaAnimada } from './abas/historia.js';
import { avisoDeTrabalho } from './abas/fala.js';
import { abaFotos } from './abas/fotos.js';
import { abaIa } from './abas/ia.js';
import { abaPeca } from './abas/peca.js';
import { abaFala, abaSom, abaSons } from './abas/sons.js';
import { abaVisual } from './abas/visual.js';
import { painelConferir } from './conferir.js';
import { cenaAtual, ed, falaEscolhida, pecaEscolhida, sinal, somEscolhido } from './estado.js';
import { cartaoDaIa } from './ia-mudou.js';

/** [id, nome, ícone, o que mostra] */
const ABAS = [
  ['cena', 'Cena', 'cena', conteudoDaCena],
  ['elenco', 'Elenco', 'elenco', abaElenco],
  ['sons', 'Sons', 'som', abaSons],
  ['visual', 'Visual', 'paleta', abaVisual],
  ['ia', 'Pedir à IA', 'conversa', abaIa],
];

/** O Elenco só aparece em vídeo que tem personagem ou cena animada. */
const temElenco = () => atual.cenas.some((c) => c.animacao) || atual.dados.personagens.some((p) => p.papel !== 'narrador');

function conteudoDaCena() {
  const cena = cenaAtual();
  if (!cena) return [el('p', 'dica', 'Este vídeo ainda não tem cenas.')];
  if (ed.sub?.tipo === 'fotos' && ed.sub.cena === cena.id) return abaFotos();
  const som = somEscolhido();
  if (som) return abaSom(cena, som);
  const fala = falaEscolhida();
  if (fala) return abaFala(cena, fala);
  const peca = pecaEscolhida();
  if (peca?.tipo) return abaPeca(cena, peca);
  return cena.animacao ? abaCenaAnimada(cena) : abaCena(cena);
}

/** A pessoa está digitando no painel? Então ele não pode ser redesenhado agora. */
export function campoEmUso(lado) {
  const a = document.activeElement;
  return a !== null && lado.contains(a) && a.matches('textarea, input:not([type=checkbox], [type=range])');
}

/** Como reconhecer o mesmo controle depois de redesenhar. */
const nomeDe = (no) => no.getAttribute('aria-label') || no.closest('label')?.querySelector('span')?.textContent || no.textContent;

let mostrado = '';
let adiado = false;
let apertando = false;

export function painel(lado) {
  // Redesenhar no meio da digitação apagaria o texto; entre apertar e soltar o botão do mouse, perderia o clique.
  if (apertando || campoEmUso(lado)) {
    adiado = true;
    return;
  }
  adiado = false;
  const rolagem = $('.lado-rola', lado)?.scrollTop ?? 0;
  const foco = document.activeElement;
  const nomeDoFoco = lado.contains(foco) ? nomeDe(foco) : null;
  const devolverFoco = () => {
    if (!nomeDoFoco) return;
    $$('button, select, a, input:is([type=checkbox], [type=range])', lado)
      .find((b) => nomeDe(b) === nomeDoFoco)
      ?.focus({ preventScroll: true });
  };

  if (ed.conferindo) {
    const altura = $('.conf-rola', lado)?.scrollTop ?? 0;
    lado.closest('.ed').classList.remove('sem-lado');
    lado.replaceChildren(...painelConferir());
    $('.conf-rola', lado).scrollTop = altura;
    mostrado = '';
    return void devolverFoco();
  }

  const abas = el('div', 'abas');
  abas.setAttribute('role', 'tablist');
  const servem = ABAS.filter(([id]) => id !== 'elenco' || temElenco());
  if (!servem.some(([id]) => id === ed.aba)) ed.aba = 'cena';
  for (const [id, nome, icone] of servem) {
    const on = ed.lado && ed.aba === id;
    const b = botao(on ? 'on' : '', `${ico(icone, 20)}<span>${nome}</span>`, () => {
      ed.aba = id;
      ed.sub = null;
      ed.lado = true;
      sinal('painel');
      $(`[data-aba="${id}"]`, lado)?.focus();
    });
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', on);
    b.dataset.aba = id;
    abas.append(b);
  }
  const rotulo = ed.lado ? 'Esconder painel' : 'Mostrar painel';
  abas.append(
    botao('fecha-lado', ico(ed.lado ? 'seta' : 'volta', 18), () => {
      ed.lado = !ed.lado;
      sinal('painel');
    }, rotulo),
  );
  lado.closest('.ed').classList.toggle('sem-lado', !ed.lado);
  if (!ed.lado) return void lado.replaceChildren(abas);

  const dentro = el('div', 'lado-rola');
  if (ed.daIa) dentro.append(cartaoDaIa());
  const trabalho = avisoDeTrabalho();
  if (trabalho) dentro.append(trabalho);
  const [, , , conteudo] = ABAS.find(([id]) => id === ed.aba) ?? ABAS[0];
  dentro.append(...conteudo());
  lado.replaceChildren(abas, dentro);

  // Mesma página de antes: volta para onde a pessoa estava lendo e para o botão em que estava.
  const agora = [ed.aba, ed.sub?.tipo, cenaAtual()?.id, ed.sel?.id].join('/');
  if (agora === mostrado) dentro.scrollTop = rolagem;
  mostrado = agora;
  return void devolverFoco();
}

/** Redesenha assim que a pessoa largar o campo em que estava. */
export function ligarPainel(lado) {
  lado.setAttribute('aria-label', 'Ajustes');
  const seDer = () =>
    setTimeout(() => {
      if (adiado && lado.isConnected && !campoEmUso(lado)) painel(lado);
    }, 0);
  apertando = false;
  lado.addEventListener('focusout', seDer);
  lado.addEventListener('pointerdown', () => {
    apertando = true;
    const controle = new AbortController();
    const soltar = () => {
      controle.abort();
      // O clique chega logo depois de soltar; só então o painel pode mudar.
      setTimeout(() => {
        apertando = false;
        seDer();
      }, 0);
    };
    addEventListener('pointerup', soltar, { signal: controle.signal });
    addEventListener('pointercancel', soltar, { signal: controle.signal });
  });
}
