/** O vídeo aberto: prévia, controles e cenas. */
import { $, FORMATOS, botao, el, esc } from '../base.js';
import { recado } from '../avisos.js';
import { abrir, aoMudar, atual, fechar } from '../aberto.js';
import { cenaEm, ed } from '../editor/estado.js';
import { marcarVista, tira } from '../editor/tira.js';
import { transporte } from '../editor/transporte.js';
import { Previa } from '../previa.js';
import { topo } from '../topo.js';

/** "a cena 2", "as cenas 1 e 3" ou "o vídeo". */
function ondeMudou(mudancas, agora) {
  const ids = new Set(mudancas.flatMap((m) => m.onde).flatMap((o) => /^cenas > ([\w-]+)/.exec(o)?.[1] ?? []));
  const numeros = agora.cenas.flatMap((c, i) => (ids.has(c.id) ? [i + 1] : []));
  if (!numeros.length) return 'o vídeo';
  if (numeros.length === 1) return `a cena ${numeros[0]}`;
  return `as cenas ${numeros.slice(0, -1).join(', ')} e ${numeros.at(-1)}`;
}

/** Maior tamanho que cabe na área sem deformar. */
function encaixar(caixa, area, formato, folga = 6) {
  const { largura, altura } = FORMATOS[formato];
  // Em passos de 16 por 9 (ou 1 por 1): medida quebrada deixa uma linha clara na borda da imagem.
  const passo = formato === 'quadrado' ? 1080 : 120;
  const n = Math.floor(Math.min((area.clientWidth - folga * 2) / (largura / passo), (area.clientHeight - folga * 2) / (altura / passo)));
  caixa.style.width = `${(n * largura) / passo}px`;
  caixa.style.height = `${(n * altura) / passo}px`;
}

export async function telaEditor(lugar, id) {
  topo('editor');
  document.title = 'Abrindo · Carretel';
  lugar.replaceChildren(el('div', 'vazio', '<p>Abrindo o vídeo…</p>'));
  const motivo = await abrir(id);
  if (!atual || atual.id !== id) {
    if (motivo) {
      const no = el('div', 'vazio', `<h2>Este vídeo não abriu</h2><p>${esc(motivo)}</p>`);
      no.append(botao('bt', 'Ver meus vídeos', () => (location.hash = '#/meus')));
      lugar.replaceChildren(no);
    }
    return fechar;
  }

  const nome = el('span', 'nome-video');
  const porNoTopo = () => {
    document.title = `${atual.dados.titulo} · Carretel`;
    nome.textContent = atual.dados.titulo;
  };
  topo('editor', { meio: [el('span', 'fio'), nome] });
  porNoTopo();

  lugar.innerHTML = `<div class="ed sem-painel"><section class="ed-meio">
    <div class="visor" id="visor"><div class="caixa-palco" id="caixa"></div></div>
    <div class="transporte" id="tr" role="toolbar" aria-label="Tocar o vídeo"></div><div class="ed-base" id="base"></div></section></div>`;
  const visor = $('#visor', lugar);
  const caixa = $('#caixa', lugar);
  const base = $('#base', lugar);
  ed.sel = null;
  ed.previa = new Previa(caixa);
  const pintarBarra = transporte($('#tr', lugar), { cheia: visor });

  const olho = new ResizeObserver(() => encaixar(caixa, visor, atual?.dados.formato ?? 'deitado'));
  olho.observe(visor);
  ed.previa.addEventListener('tempo', () => {
    pintarBarra();
    marcarVista(base);
  });
  visor.addEventListener('click', () => ed.previa.alternar());

  const semCenas = () => {
    $('.visor-aviso', visor)?.remove();
    if (atual.cenas.length) return;
    visor.append(el('div', 'visor-aviso', '<h2>Este vídeo ainda não tem cenas</h2><p>Peça o roteiro à IA na conversa. Ele aparece aqui assim que ela escrever.</p>'));
  };
  const mostrar = () => (atual.cenas.length ? ed.previa.mostrar(id, atual.versao) : null);

  const largarMudou = aoMudar('mudou', ({ antes, agora, novas }) => {
    porNoTopo();
    if (antes.dados.formato !== agora.dados.formato) encaixar(caixa, visor, agora.dados.formato);
    semCenas();
    tira(base);
    void mostrar();
    const daIa = novas.filter((m) => m.autor === 'ia');
    if (daIa.length) recado(`A IA mudou ${ondeMudou(daIa, agora)}.`);
  });

  function tecla(e) {
    const { target } = e;
    if (document.querySelector('dialog[open], .pop') || target.closest('input:not([type=range]), textarea, select') || target.isContentEditable) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ' && !target.closest('button:not(.tc)')) {
      e.preventDefault();
      ed.previa.alternar();
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !target.closest('input, .tc')) {
      e.preventDefault();
      ed.previa.parar();
      ed.previa.ir(ed.previa.tempo + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 0.1));
    } else if (e.key === 'Home' || e.key === 'End') {
      if (target.closest('input')) return;
      e.preventDefault();
      ed.previa.ir(e.key === 'Home' ? 0 : ed.previa.duracao);
    }
  }
  document.addEventListener('keydown', tecla);

  semCenas();
  tira(base);
  encaixar(caixa, visor, atual.dados.formato);
  pintarBarra();
  void Promise.resolve(mostrar()).then(() => {
    const primeira = atual && cenaEm(0);
    if (primeira && ed.previa?.pronta) ed.previa.ir(Math.min(primeira.cena.duracao * 0.75, primeira.cena.duracao - 0.1));
  });

  return () => {
    document.removeEventListener('keydown', tecla);
    olho.disconnect();
    largarMudou();
    ed.previa.fechar();
    ed.previa = null;
    fechar();
  };
}
