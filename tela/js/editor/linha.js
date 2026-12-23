/**
 * Linha do tempo completa: cenas, uma trilha por voz, efeitos, música e legenda, com as palavras da fala.
 * Ninguém digita segundos: o que se arrasta gruda em uma palavra ou no começo da cena.
 */
import { $, $$, FORMATOS, botao, el, emSegundos, esc, limitar, tempo } from '../base.js';
import { atual } from '../aberto.js';
import { recado } from '../avisos.js';
import { nomeDaPeca, nomeDoSom } from '../descrever.js';
import { ico } from '../icones.js';
import { miniatura } from '../montado.js';
import { desenharOnda } from '../ondas.js';
import { limpa, posicaoDa, prenderEm } from '../palavras.js';
import {
  ajustarCena,
  ajustarPeca,
  apagarCena,
  apagarFala,
  apagarPeca,
  apagarSom,
  apararSom,
  dividirNaAgulha,
  dividirSom,
  duplicarCena,
  moverSom,
  mudarLegenda,
  mudarTrilha,
  pontoMaisPerto,
  prender,
  trocarMusica,
} from './acoes.js';
import { cenaAtual, cenaEm, cenaPorId, ed, nomeDaCena, pecaEscolhida, pecasDaCena, selecionar, somEscolhido } from './estado.js';
import { abrirNovaCena } from './nova-cena.js';
import { arrastarOrdem, irParaCena, marcarEscolhida, teclaDeCena } from './tira.js';
import { sonsDaTrilha, tempoDoSom, trilhaDaFala, trilhas } from './trilhas.js';

const FOLGA = 12;
const MENOR = 6;
const MAIOR = 260;
const xis = (t) => t * ed.pps + FOLGA;

let raiz = null;
const rola = () => $('.l-rola', raiz);

/* ---------- apagar e dividir valem para o que estiver escolhido ---------- */

export function dividirEscolhido() {
  if (ed.sel?.tipo === 'musica') return recado('A música toca no vídeo todo e não se divide.');
  const som = somEscolhido();
  if (!som) return dividirNaAgulha();
  const noTempo = atual.linha.cenas.find((c) => c.id === ed.sel.cena);
  const { inicio, duracao } = tempoDoSom(noTempo, som);
  const em = Math.round((ed.previa.tempo - inicio) * 1000) / 1000;
  if (em < 0.1 || em > duracao - 0.1) return recado('Leve a agulha para dentro do som e divida de novo.');
  return dividirSom(ed.sel.cena, som.id, em);
}
export function apagarEscolhido() {
  const { sel } = ed;
  if (sel?.tipo === 'som') return apagarSom(sel.cena, sel.id);
  // Só a fala: sem isto, apagar levaria a cena inteira, com as outras falas junto.
  if (sel?.tipo === 'fala') return apagarFala(cenaPorId(sel.cena), sel.id);
  // Com a música escolhida, apagar tira a música, nunca a cena da agulha.
  // A escolha cai sozinha quando a música sai: um segundo clique antes disso não chega às cenas.
  if (sel?.tipo === 'musica') return trocarMusica(null);
  const peca = pecaEscolhida();
  if (peca) return apagarPeca(sel.cena, peca.id, nomeDaPeca(peca, atual.dados.midias));
  return sel ? apagarCena(sel.cena) : null;
}

/* ---------- desenhar ---------- */

export function linha(base) {
  if (!$('.linha', base)) montar(base);
  raiz = $('.linha', base);
  const { scrollLeft } = rola();
  const { scrollTop } = $('.l-corpo', raiz);
  const lista = trilhas().filter((t) => !t.vazia || t.id === 'narracao' || t.id === 'efeitos' || t.id === 'musica');
  nomes(lista);

  const total = atual.linha.duracao;
  const tudo = el('div', 'l-tudo');
  tudo.style.width = `${xis(total) + 120}px`;
  tudo.append(regua(total));
  const pista = (id, classe, mudo = false) => {
    const p = el('div', `l-pista ${classe}${mudo ? ' muda' : ''}`);
    p.dataset.k = id;
    tudo.append(p);
    return p;
  };
  const cenas = pista('cena', 't-cena');
  atual.linha.cenas.forEach((c, i) => cenas.append(blocoDaCena(c, i)));
  arrastarOrdem(cenas, '.l-cena', rola());

  const pistas = new Map(lista.map((t) => [t.id, pista(t.id === 'narracao' ? 'narr' : t.id, t.classe, t.mudo)]));
  for (const noTempo of atual.linha.cenas) {
    const cena = atual.cenas.find((c) => c.id === noTempo.id);
    for (const fala of noTempo.falas) pistas.get(trilhaDaFala(fala))?.append(clipeDaFala(noTempo, cena, fala));
    for (const som of cena.sons) pistas.get('efeitos').append(clipeDoSom(noTempo, som));
  }
  const [musica] = sonsDaTrilha('musica');
  const idDaMusica = atual.dados.ajustes.musica.midia;
  if (idDaMusica) {
    const m = atual.dados.midias.find((x) => x.id === idDaMusica);
    const dura = Math.min(musica?.duracao ?? m?.duracao ?? total, total);
    pistas.get('musica').append(clipe({ classe: 'c-musica', nome: m ? nomeDoSom(m.nome) : 'Música', inicio: 0, duracao: dura, som: 'musica', aoEscolher: () => selecionar({ tipo: 'musica' }, { aba: 'sons' }) }));
  }

  const legenda = pista('legenda', 't-legenda', !atual.dados.ajustes.legenda.ligada);
  for (const l of atual.montado.legendas) {
    const b = botao('l-leg', esc(l.texto), () => {
      const fala = atual.linha.cenas.flatMap((c) => c.falas.map((f) => ({ c, f }))).findLast(({ f }) => f.inicio <= l.inicio + 0.1);
      if (fala) selecionar({ tipo: 'fala', cena: fala.c.id, id: fala.f.id });
      ed.previa.parar();
      ed.previa.ir(l.inicio + 0.05);
    });
    b.tabIndex = -1;
    b.title = 'Mudar o que é falado';
    b.style.left = `${xis(l.inicio)}px`;
    b.style.width = `${Math.max(4, l.duracao * ed.pps - 2)}px`;
    legenda.append(b);
  }
  tudo.append(el('div', 'agulha', '<i></i>'), el('div', 'ima', '<span></span>'));
  $('.l-tudo', raiz).replaceWith(tudo);
  rola().scrollLeft = scrollLeft;
  $('.l-corpo', raiz).scrollTop = scrollTop;
  $('.l-zoom', raiz).value = deZoom(ed.pps);
  marcarNaLinha();
  agulha(false);
  ondas();
}

function montar(base) {
  base.replaceChildren(
    el(
      'div',
      'linha',
      '<div class="l-barra" role="toolbar" aria-label="Linha do tempo"></div><div class="l-corpo"><div class="l-nomes"></div><div class="l-rola"><div class="l-tudo"></div></div></div>',
    ),
  );
  raiz = $('.linha', base);
  const barra = $('.l-barra', raiz);
  const nova = botao('bt pq', `${ico('mais', 18)}Nova cena`, () => abrirNovaCena(nova));
  nova.setAttribute('aria-haspopup', 'dialog');
  const dividir = botao('bt pq', `${ico('tesoura', 18)}Dividir`, dividirEscolhido);
  dividir.title = 'Dividir na agulha (S)';
  const duplicar = botao('bt pq', `${ico('copiar', 18)}Duplicar`, () => {
    const cena = cenaAtual();
    if (cena) void duplicarCena(cena.id);
  });
  duplicar.title = 'Duplicar a cena';
  const apagar = botao('bt pq', `${ico('lixo', 18)}Apagar`, () => {
    if (!ed.sel) {
      const cena = cenaAtual();
      if (cena) return void apagarCena(cena.id);
    }
    return void apagarEscolhido();
  });
  apagar.title = 'Apagar o que está escolhido (Delete)';
  const faixa = el('input', 'l-zoom');
  Object.assign(faixa, { type: 'range', min: 0, max: 100 });
  faixa.setAttribute('aria-label', 'Zoom da linha do tempo');
  faixa.addEventListener('input', () => zoom(paraZoom(Number(faixa.value))));
  barra.append(
    dividir,
    duplicar,
    apagar,
    nova,
    el('span', 'vao'),
    botao('bt-texto', 'Ver tudo', () => {
      zoom((rola().clientWidth - FOLGA * 2 - 6) / Math.max(1, atual.linha.duracao));
      rola().scrollLeft = 0;
    }),
    botao('bt-ico pq', ico('menos', 18), () => zoom(ed.pps / 1.3), 'Diminuir a linha do tempo'),
    faixa,
    botao('bt-ico pq', ico('mais', 18), () => zoom(ed.pps * 1.3), 'Aumentar a linha do tempo'),
  );
  const r = rola();
  r.addEventListener(
    'wheel',
    (e) => {
      const corpo = $('.l-corpo', raiz);
      if (e.ctrlKey) {
        e.preventDefault();
        zoom(ed.pps * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
      } else if (!e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX) && corpo.scrollHeight <= corpo.clientHeight + 2) {
        // Sem trilha escondida embaixo, a roda do mouse anda no tempo.
        e.preventDefault();
        r.scrollLeft += e.deltaY;
      }
    },
    { passive: false },
  );
  r.addEventListener('pointerdown', levarAgulha);
  let depois = 0;
  r.addEventListener('scroll', () => {
    clearTimeout(depois);
    depois = setTimeout(ondas, 80);
  });
}

function regua(total) {
  const no = el('div', 'l-regua');
  const passo = [0.5, 1, 2, 5, 10, 15, 30].find((p) => p * ed.pps > 62) ?? 60;
  for (let s = 0; s <= total + 0.01; s += passo) {
    const marca = el('span', '', tempo(s, passo < 1));
    marca.style.left = `${xis(s)}px`;
    no.append(marca);
  }
  return no;
}

function nomes(lista) {
  const no = $('.l-nomes', raiz);
  // Está mexendo num volume: não troca o controle debaixo do dedo.
  if (no.contains(document.activeElement) && document.activeElement.type === 'range' && document.activeElement.matches(':active')) return;
  const foco = no.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
  const novas = [el('div', 'l-n regua'), el('div', 'l-n n-cena t-cena', `${ico('cena', 17)}<b>Cenas</b>`)];
  for (const t of lista) {
    const n = el('div', `l-n ${t.id === 'narracao' ? 'n-narr' : ''} ${t.classe}`, `${ico(t.icone, 17)}<b>${esc(t.nome)}</b>`);
    const barra = el('input');
    Object.assign(barra, { type: 'range', min: 0, max: Math.max(1, t.volume), step: 0.02 });
    barra.value = t.volume;
    barra.setAttribute('aria-label', `Volume: ${t.nome}`);
    const pintar = () => barra.style.setProperty('--p', `${(barra.value / barra.max) * 100}%`);
    pintar();
    barra.addEventListener('input', pintar);
    barra.addEventListener('change', () => mudarTrilha(t.id, { volume: Number(barra.value), ...(t.mudo && Number(barra.value) > 0 ? { mudo: false } : {}) }));
    n.append(barra, botao(`l-som${t.mudo ? ' off' : ''}`, ico(t.mudo ? 'mudo' : 'som', 17), () => mudarTrilha(t.id, { mudo: !t.mudo }), `${t.mudo ? 'Ligar' : 'Desligar'} som: ${t.nome}`));
    novas.push(n);
  }
  const { ligada } = atual.dados.ajustes.legenda;
  const l = el('div', 'l-n t-legenda', `${ico('legenda', 17)}<b>Legenda</b>`);
  l.append(botao(`l-som${ligada ? '' : ' off'}`, ico(ligada ? 'olho' : 'x', 17), () => mudarLegenda({ ligada: !ligada }), ligada ? 'Esconder legenda' : 'Mostrar legenda'));
  novas.push(l);
  no.replaceChildren(...novas);
  if (foco) [...no.querySelectorAll('button, input')].find((b) => b.getAttribute('aria-label') === foco)?.focus({ preventScroll: true });
}

/* ---------- cenas ---------- */

function blocoDaCena(noTempo, i) {
  const cena = atual.cenas[i];
  const no = el('div', 'l-cena');
  no.dataset.id = cena.id;
  no.tabIndex = 0;
  no.setAttribute('role', 'button');
  no.setAttribute('aria-label', `Cena ${i + 1}: ${nomeDaCena(cena)}, ${emSegundos(noTempo.duracao)}`);
  no.style.left = `${xis(noTempo.inicio)}px`;
  no.style.width = `${noTempo.duracao * ed.pps - 2}px`;
  const { largura, altura } = FORMATOS[atual.dados.formato];
  if (noTempo.duracao * ed.pps > 60) {
    const mini = el('span', 'l-mini');
    mini.style.aspectRatio = `${largura}/${altura}`;
    mini.append(miniatura(atual.montado.cenas.get(cena.id), atual.dados.formato));
    no.append(mini);
  }
  no.append(el('span', 'l-rot', `<b>${i + 1}</b> ${esc(nomeDaCena(cena))}`));
  if (ed.daIa?.cenas.has(cena.id)) no.append(el('em', 'ia', 'IA'));
  const alca = el('i', 'apara d');
  alca.title = 'Arraste para a cena durar mais';
  no.append(alca);
  alca.addEventListener('pointerdown', (e) => esticarCena(e, noTempo, cena, no));
  no.addEventListener('click', () => {
    if (!no.dataset.arrastada) irParaCena(cena.id);
  });
  no.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      irParaCena(cena.id);
    } else void teclaDeCena(e, cena.id, '.l-cena');
  });
  return no;
}

function esticarCena(inicio, noTempo, cena, no) {
  inicio.stopPropagation();
  inicio.preventDefault();
  let nova = noTempo.duracao;
  seguir(inicio, no, {
    mover(dt) {
      nova = Math.round(limitar(noTempo.duracao + dt, 0.5, 600) * 10) / 10;
      no.style.width = `${nova * ed.pps - 2}px`;
      no.dataset.dur = emSegundos(nova);
    },
    async soltar(mexeu) {
      delete no.dataset.dur;
      no.dataset.arrastada = '1';
      setTimeout(() => delete no.dataset.arrastada, 0);
      // Menor do que a fala precisa, a cena volta ao tamanho dela: a fala nunca é cortada.
      if (mexeu) await ajustarCena(cena.id, { duracaoMinima: nova });
      no.style.width = `${(atual.linha.cenas.find((c) => c.id === cena.id)?.duracao ?? 0) * ed.pps - 2}px`;
    },
  });
}

/* ---------- falas e sons ---------- */

function clipe({ classe, nome, inicio, duracao, som, aoEscolher }) {
  const no = el('div', `clipe ${classe}`);
  no.tabIndex = 0;
  no.setAttribute('role', 'button');
  no.setAttribute('aria-label', `${nome}, ${emSegundos(duracao)}`);
  no.style.left = `${xis(inicio)}px`;
  no.style.width = `${Math.max(6, duracao * ed.pps - 1)}px`;
  const tela = el('canvas');
  if (som) tela.dataset.som = som;
  no.append(tela);
  if (classe !== 'c-narr' && classe !== 'c-fala') no.append(el('span', 'c-nome', esc(nome)));
  no.addEventListener('keydown', (e) => {
    if (e.target !== no || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    e.stopPropagation();
    aoEscolher();
  });
  if (classe === 'c-musica') no.addEventListener('click', aoEscolher);
  return no;
}

function clipeDaFala(noTempo, cena, fala) {
  const narra = trilhaDaFala(fala) === 'narracao';
  const escolher = () => selecionar({ tipo: 'fala', cena: cena.id, id: fala.id });
  const no = clipe({ classe: narra ? 'c-narr' : 'c-fala', nome: `Fala: ${fala.texto}`, inicio: fala.inicio, duracao: fala.fim - fala.inicio, som: `voz-${fala.id}`, aoEscolher: escolher });
  no.dataset.id = fala.id;
  if (!fala.medida) no.classList.add('sem-voz');

  const presas = new Map();
  for (const p of noTempo.pecas) {
    if (p.perdida || p.preso.em !== 'palavra' || p.preso.fala !== fala.id) continue;
    const i = posicaoDa(p.preso, fala);
    if (i >= 0) presas.set(i, [...(presas.get(i) ?? []), p]);
  }
  const palavras = el('div', 'pals');
  fala.palavras.forEach((p, i) => {
    const x = (p.inicio - fala.inicio) * ed.pps;
    const aqui = presas.get(i);
    if (ed.pps >= 62) {
      const s = el('span', aqui ? 'preso' : '', esc(limpa(p.texto)));
      s.dataset.i = i;
      s.style.left = `${x}px`;
      s.style.width = `${(p.fim - p.inicio) * ed.pps - 1}px`;
      palavras.append(s);
    }
    if (aqui) palavras.append(pino(cena, fala, i, aqui, x));
  });
  no.append(palavras);

  no.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('.pino')) return;
    e.stopPropagation();
    const antes = cena.falas.find((f) => f.id === fala.id).pausaAntes;
    let pausa = antes;
    seguir(e, no, {
      mover(dt) {
        pausa = Math.round(limitar(antes + dt, 0, 60) * 100) / 100;
        no.style.transform = `translateX(${(pausa - antes) * ed.pps}px)`;
        ima(fala.inicio + pausa - antes, `pausa de ${emSegundos(pausa)}`);
      },
      async soltar(mexeu) {
        ima(null);
        if (!mexeu) return escolher();
        if (pausa !== antes) await ajustarPeca(cena.id, fala.id, { pausaAntes: pausa });
        no.style.transform = '';
        return undefined;
      },
    });
  });
  return no;
}

function nomesDosPresos(cena, presas) {
  const pecas = pecasDaCena(cena);
  return presas.map((p) => nomeDaPeca(pecas.find((x) => x.peca.id === p.id)?.peca ?? {}, atual.dados.midias)).join(' e ');
}

/** O pino mostra em que palavra algo acontece. Arrastar leva para outra palavra; clicar escolhe a peça. */
function pino(cena, fala, i, presas, x) {
  const [preso] = presas;
  const nome = nomesDosPresos(cena, presas);
  const no = botao('pino', ico('pino', 13), () => {});
  no.dataset.peca = preso.id;
  no.style.left = `${x}px`;
  no.title = `${nome}: em “${limpa(fala.palavras[i].texto)}”. Arraste para outra palavra.`;
  no.setAttribute('aria-label', `${nome} preso à palavra ${limpa(fala.palavras[i].texto)}`);
  const escolher = () => escolherPresa(cena, preso.id);
  no.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!e.detail) escolher();
  });
  no.addEventListener('keydown', async (e) => {
    const passo = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!passo || !fala.palavras[i + passo]) return;
    e.preventDefault();
    e.stopPropagation();
    if (await prender(cena.id, preso.id, prenderEm(fala, i + passo), preso.campo)) $(`.pino[data-peca="${CSS.escape(preso.id)}"]`, raiz)?.focus();
  });
  no.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.stopPropagation();
    let alvo = i;
    seguir(e, no, {
      mover(dt) {
        const t = fala.palavras[i].inicio + dt;
        alvo = fala.palavras.reduce((m, p, k) => (Math.abs(p.inicio - t) < Math.abs(fala.palavras[m].inicio - t) ? k : m), 0);
        no.style.left = `${x + dt * ed.pps}px`;
        $$('.pals span', no.closest('.clipe')).forEach((s) => s.classList.toggle('alvo', Number(s.dataset.i) === alvo));
        ima(fala.palavras[alvo].inicio, `“${limpa(fala.palavras[alvo].texto)}”`);
      },
      async soltar(mexeu) {
        ima(null);
        if (!mexeu) return escolher();
        if (alvo !== i) await prender(cena.id, preso.id, prenderEm(fala, alvo), preso.campo);
        no.style.left = `${x}px`;
        $$('.pals .alvo', raiz).forEach((s) => s.classList.remove('alvo'));
        return undefined;
      },
    });
  });
  return no;
}

function escolherPresa(cena, id) {
  if (cena.sons.some((s) => s.id === id)) return selecionar({ tipo: 'som', cena: cena.id, id });
  const dona = cena.elementos.find((e) => e.id === id || e.itens?.some((x) => x.id === id));
  return selecionar(dona ? { tipo: 'peca', cena: cena.id, id: dona.id } : { tipo: 'cena', cena: cena.id, id: cena.id });
}

function clipeDoSom(noTempo, som) {
  const { inicio, duracao, inteiro, perdida, preso } = tempoDoSom(noTempo, som);
  const nome = nomeDoSom(atual.dados.midias.find((m) => m.id === som.midia)?.nome ?? 'Som');
  const escolher = () => selecionar({ tipo: 'som', cena: noTempo.id, id: som.id });
  const no = clipe({ classe: 'c-efeito', nome, inicio, duracao, som: som.id, aoEscolher: escolher });
  no.dataset.id = som.id;
  if (perdida) no.classList.add('conferir');
  if (preso?.em === 'palavra') $('.c-nome', no).insertAdjacentHTML('beforeend', ico('pino', 12));
  // Sem saber a duração do arquivo não dá para mostrar até onde ele pode ser esticado.
  if (inteiro !== null) no.append(el('i', 'apara e'), el('i', 'apara d'));
  no.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.stopPropagation();
    const alca = e.target.closest('.apara');
    if (alca) return aparar(e, no, noTempo, som, { inicio, duracao, inteiro }, alca.classList.contains('e'));
    let ponto = null;
    seguir(e, no, {
      mover(dt) {
        ponto = pontoMaisPerto(noTempo, inicio + dt);
        no.style.transform = `translateX(${dt * ed.pps}px)`;
        ima(ponto.t, ponto.nome);
      },
      async soltar(mexeu) {
        ima(null);
        if (!mexeu) return escolher();
        if (ponto) await moverSom(noTempo.id, som.id, ponto);
        no.style.transform = '';
        return undefined;
      },
    });
    return undefined;
  });
  return no;
}

function aparar(inicio, no, noTempo, som, { inicio: comeco, duracao, inteiro }, pelaEsquerda) {
  let trecho = null;
  const corte = som.corte ?? 0;
  const mil = (n) => Math.round(n * 1000) / 1000;
  seguir(inicio, no, {
    mover(dt) {
      if (pelaEsquerda) {
        const q = limitar(dt, -corte, duracao - 0.1);
        trecho = { corte: mil(corte + q), duracao: mil(duracao - q) };
        no.style.left = `${xis(comeco + q)}px`;
      } else trecho = { duracao: mil(limitar(duracao + dt, 0.1, inteiro - corte)) };
      no.style.width = `${trecho.duracao * ed.pps - 1}px`;
      no.dataset.dur = emSegundos(trecho.duracao);
    },
    async soltar(mexeu) {
      delete no.dataset.dur;
      if (mexeu && trecho) await apararSom(noTempo.id, som.id, trecho);
      else selecionar({ tipo: 'som', cena: noTempo.id, id: som.id });
    },
  });
}

/* ---------- arrastar ---------- */

/** Segue o ponteiro até soltar. `mover` recebe quanto andou, em segundos do vídeo. */
function seguir(inicio, no, { mover, soltar }) {
  const r = rola();
  const rolagem = r.scrollLeft;
  let mexeu = false;
  const controle = new AbortController();
  const { signal } = controle;
  inicio.currentTarget.setPointerCapture(inicio.pointerId);
  no.focus({ preventScroll: true });
  addEventListener(
    'pointermove',
    (e) => {
      const dx = e.clientX - inicio.clientX;
      if (!mexeu && Math.abs(dx) < 4) return;
      if (!mexeu) {
        mexeu = true;
        ed.previa.parar();
        no.classList.add('na-mao');
      }
      mover((dx + r.scrollLeft - rolagem) / ed.pps);
    },
    { signal },
  );
  const fim = async (e) => {
    controle.abort();
    if (e.type === 'pointercancel') return linha(raiz.parentElement);
    await soltar(mexeu);
    no.classList.remove('na-mao');
    return undefined;
  };
  addEventListener('pointerup', fim, { signal });
  addEventListener('pointercancel', fim, { signal });
}

function ima(instante, nome = '') {
  const no = $('.ima', raiz);
  if (!no) return;
  no.style.display = instante === null ? 'none' : 'block';
  if (instante === null) return;
  no.style.transform = `translateX(${xis(instante)}px)`;
  no.firstChild.textContent = nome;
}

/** Clicar ou arrastar na régua e nos espaços vazios leva a agulha. */
function levarAgulha(e) {
  if (e.button || e.target.closest('.l-cena, .clipe, .l-leg, .pino')) return;
  const r = rola();
  const caixa = r.getBoundingClientRect();
  if (e.clientY > caixa.top + r.clientHeight) return; // barra de rolagem
  if (!e.target.closest('.l-regua') && ed.sel) selecionar(null);
  ed.previa.parar();
  const ir = (q) => ed.previa.ir((q.clientX - caixa.left + r.scrollLeft - FOLGA) / ed.pps);
  ir(e);
  r.setPointerCapture(e.pointerId);
  const controle = new AbortController();
  r.addEventListener('pointermove', ir, { signal: controle.signal });
  for (const nome of ['pointerup', 'pointercancel']) r.addEventListener(nome, () => controle.abort(), { signal: controle.signal });
}

/* ---------- agulha, zoom e ondas ---------- */

/** Chamada a cada quadro enquanto toca: só desloca a agulha, nunca redesenha. */
export function agulha(tocando) {
  const no = raiz?.isConnected && $('.agulha', raiz);
  if (!no) return;
  const x = xis(ed.previa.tempo);
  no.style.transform = `translateX(${x}px)`;
  if (!tocando) return;
  const r = rola();
  const largura = r.clientWidth;
  if (x > r.scrollLeft + largura * 0.85 || x < r.scrollLeft) r.scrollLeft = x - largura * 0.2;
}

const deZoom = (pps) => (Math.log(pps / MENOR) / Math.log(MAIOR / MENOR)) * 100;
const paraZoom = (n) => MENOR * (MAIOR / MENOR) ** (n / 100);
function zoom(pps) {
  const r = rola();
  const naTela = xis(ed.previa.tempo) - r.scrollLeft;
  ed.pps = limitar(pps, MENOR, MAIOR);
  linha(raiz.parentElement);
  rola().scrollLeft = xis(ed.previa.tempo) - limitar(naTela, 40, r.clientWidth - 40);
}

/** Ao abrir, a cena de agora aparece no começo da vista. */
export function centrar() {
  const aqui = cenaEm(ed.previa.tempo);
  if (aqui) rola().scrollLeft = Math.max(0, xis(aqui.cena.inicio) - 40);
}

/** Só desenha as ondas que estão à vista. */
function ondas() {
  if (!raiz?.isConnected || !atual) return;
  const vista = rola().getBoundingClientRect();
  const sons = new Map(atual.montado.sons.map((s) => [s.id, s]));
  for (const tela of $$('canvas[data-som]:not([data-pronta])', raiz)) {
    const c = tela.getBoundingClientRect();
    const som = sons.get(tela.dataset.som);
    if (!som || c.right < vista.left - 300 || c.left > vista.right + 300) continue;
    tela.dataset.pronta = '1';
    void desenharOnda(tela, atual.id, som, { cor: getComputedStyle(tela).getPropertyValue('--cor-t').trim() || '#ccc', altura: som.volume });
  }
}

export function marcarNaLinha() {
  if (!raiz?.isConnected) return;
  marcarEscolhida(raiz);
  const { sel } = ed;
  $$('.clipe', raiz).forEach((n) => {
    const escolhido = n.classList.contains('c-musica') ? sel?.tipo === 'musica' : (sel?.tipo === 'som' || sel?.tipo === 'fala') && sel.id === n.dataset.id;
    n.classList.toggle('sel', escolhido);
  });
  $$('.pino', raiz).forEach((n) => n.classList.toggle('sel', sel?.id === n.dataset.peca));
}
