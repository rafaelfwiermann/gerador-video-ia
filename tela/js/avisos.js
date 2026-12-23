/** Recados, janelinhas e perguntas. */
import { $, botao, el, esc, limitar } from './base.js';

/** Recado curto que some sozinho, com uma ação opcional. */
export function recado(texto, acao = null, aoClicar = null, ms = 4500) {
  const caixa = $('#recados');
  const no = el('div', 'recado', `<span>${esc(texto)}</span>`);
  if (acao) {
    no.append(
      botao('bt-texto', esc(acao), () => {
        no.remove();
        aoClicar();
      }),
    );
  }
  while (caixa.children.length > 1) caixa.firstChild.remove();
  caixa.append(no);
  setTimeout(() => no.remove(), ms);
}

let aberta = null;

export function fecharJanelinha(devolverFoco = true) {
  if (!aberta) return;
  const { no, dono, aoFechar } = aberta;
  aberta = null;
  no.remove();
  dono.setAttribute('aria-expanded', 'false');
  aoFechar?.();
  if (devolverFoco && dono.isConnected) dono.focus({ preventScroll: true });
}

/** Janelinha presa a um botão. Clicar de novo no botão fecha. */
export function abrirJanelinha(dono, conteudo, { classe = '', acima = false, nome = 'Opções', aoFechar } = {}) {
  const eraDele = aberta?.dono === dono;
  fecharJanelinha(false);
  if (eraDele) return null;
  const no = el('div', `pop ${classe}`);
  no.setAttribute('role', 'dialog');
  no.setAttribute('aria-label', nome);
  no.append(conteudo);
  $('#pops').append(no);
  const r = dono.getBoundingClientRect();
  const { offsetWidth: largura, offsetHeight: altura } = no;
  let topo = acima ? r.top - altura - 8 : r.bottom + 8;
  if (topo + altura > innerHeight - 8) topo = r.top - altura - 8;
  if (topo < 8) topo = Math.min(innerHeight - altura - 8, r.bottom + 8);
  no.style.left = `${limitar(r.left + r.width / 2 - largura / 2, 8, Math.max(8, innerWidth - largura - 8))}px`;
  no.style.top = `${Math.max(8, topo)}px`;
  dono.setAttribute('aria-expanded', 'true');
  aberta = { no, dono, aoFechar };
  (no.querySelector('[data-foco]') ?? no.querySelector('button, input, textarea, select, a'))?.focus({ preventScroll: true });
  return no;
}

document.addEventListener(
  'pointerdown',
  (e) => {
    if (aberta && !aberta.no.contains(e.target) && !aberta.dono.contains(e.target)) fecharJanelinha(false);
  },
  true,
);
document.addEventListener(
  'keydown',
  (e) => {
    if (e.key !== 'Escape' || !aberta) return;
    e.preventDefault();
    e.stopPropagation();
    fecharJanelinha();
  },
  true,
);

/** Pergunta com duas ou três saídas. Devolve o valor escolhido, ou null se a pessoa fechar. */
export function perguntar(titulo, corpo, saidas) {
  return new Promise((pronto) => {
    const janela = el('dialog', 'caixa', `<h2>${esc(titulo)}</h2>`);
    janela.append(typeof corpo === 'string' ? el('p', '', esc(corpo)) : corpo);
    const fim = el('div', 'fim');
    let escolha = null;
    for (const { nome, valor, principal } of saidas) {
      fim.append(
        botao(principal ? 'bt bt-1' : 'bt', esc(nome), () => {
          escolha = valor;
          janela.close();
        }),
      );
    }
    janela.append(fim);
    janela.addEventListener('close', () => {
      janela.remove();
      pronto(escolha);
    });
    document.body.append(janela);
    janela.showModal();
  });
}
