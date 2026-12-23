/**
 * Mexer na própria imagem: clicar escolhe, arrastar move, as alças mudam o tamanho, clicar de novo edita o texto.
 * A prévia roda presa; ela diz onde está cada peça e aqui se desenham as áreas por cima.
 */
import { $, $$, botao, el, esc, limitar } from '../base.js';
import { abrirJanelinha } from '../avisos.js';
import { atual } from '../aberto.js';
import { nomeDaPeca } from '../descrever.js';
import { ico } from '../icones.js';
import { ajustarPeca, apagarPeca, decidirConflito } from './acoes.js';
import { cores, palavrasPara, resumoDoPreso } from './campos.js';
import { acharPeca, cenaPorId, ed, pecaEscolhida, selecionar, sinal } from './estado.js';

const TAMANHO = [0.3, 3];
const cem = (n) => Math.round(n * 100) / 100;

export function imagem(visor, caixa) {
  const areas = el('div', 'areas');
  const marca = el('div', 'marca-sel', '<i class="al" data-al="largura"></i><i class="al" data-al="tamanho"></i>');
  const guias = el('div', 'guias');
  const barra = el('div');
  barra.id = 'barra-el';
  barra.setAttribute('role', 'toolbar');
  barra.setAttribute('aria-label', 'Ajustes do que está escolhido');
  marca.hidden = barra.hidden = true;
  areas.append(guias, marca);
  caixa.append(areas);
  visor.append(barra);

  /** A última resposta da prévia. */
  let vista = { cena: null, pecas: [] };
  let editando = null;
  let arrastando = false;
  let pedido = 0;

  const naImagem = (id) => vista.pecas.find((p) => p.id === id);
  const por = (no, p) =>
    Object.assign(no.style, { left: `${p.x}%`, top: `${p.y}%`, width: `${p.largura}%`, height: `${p.altura}%` });

  /** Pergunta de novo onde está tudo. Só com o vídeo parado: tocando, ninguém clica em peça. */
  async function atualizar() {
    const vez = ++pedido;
    if (!ed.previa) return;
    if (ed.previa.tocando || !ed.previa.pronta) {
      limparAreas();
      return;
    }
    const nova = await ed.previa.pecas();
    if (vez !== pedido || arrastando || !atual || ed.previa?.tocando) return;
    vista = nova;
    desenhar();
  }
  let espera = 0;
  const depois = () => {
    clearTimeout(espera);
    espera = setTimeout(atualizar, 60);
  };

  function limparAreas() {
    vista = { cena: null, pecas: [] };
    $$('.area', areas).forEach((a) => a.remove());
    marca.hidden = barra.hidden = true;
  }

  function desenhar() {
    const cena = vista.cena && cenaPorId(vista.cena);
    if (!cena) return limparAreas();
    const visiveis = vista.pecas.filter((p) => p.dentroDe === null && p.aparece && cena.elementos.some((e) => e.id === p.id));
    const velhas = new Map($$('.area', areas).map((a) => [a.dataset.id, a]));
    for (const p of visiveis) {
      const peca = cena.elementos.find((e) => e.id === p.id);
      const fundo = peca.tipo === 'foto' || peca.tipo === 'video' || peca.tipo === 'html';
      let area = velhas.get(p.id);
      if (!area) {
        area = botao('area', '', () => {});
        area.dataset.id = p.id;
        areas.insertBefore(area, guias);
      }
      velhas.delete(p.id);
      area.classList.toggle('fundo', fundo);
      area.setAttribute('aria-label', `Escolher ${nomeDaPeca(peca, atual.dados.midias)}`);
      por(area, p);
    }
    for (const sobra of velhas.values()) sobra.remove();
    // A ordem na página é a ordem na imagem: quem está por cima recebe o clique.
    for (const p of visiveis) areas.insertBefore($(`.area[data-id="${CSS.escape(p.id)}"]`, areas), guias);
    marcarEscolhida();
    return undefined;
  }

  function marcarEscolhida() {
    const peca = pecaEscolhida();
    const p = peca && ed.sel.cena === vista.cena ? naImagem(peca.id) : null;
    $$('.area', areas).forEach((a) => a.classList.toggle('on', a.dataset.id === peca?.id));
    marca.hidden = barra.hidden = !p || !p.aparece || ed.previa.tocando || editando !== null || !peca.tipo;
    if (marca.hidden) return;
    por(marca, p);
    marca.className = `marca-sel ${peca.tipo}`;
    montarBarra(peca);
    posicionarBarra(p, peca);
  }

  function posicionarBarra(p, peca) {
    const v = visor.getBoundingClientRect();
    const c = caixa.getBoundingClientRect();
    const [esq, topo] = [c.left - v.left, c.top - v.top];
    const cima = topo + (limitar(p.y, 0, 100) / 100) * c.height;
    const baixo = topo + (limitar(p.y + p.altura, 0, 100) / 100) * c.height;
    const { offsetWidth: l, offsetHeight: a } = barra;
    let y = cima - a - 14;
    if (['foto', 'video', 'html'].includes(peca.tipo)) y = cima + 10;
    else if (y < 6) y = baixo + 14;
    if (y + a > v.height - 6) y = Math.max(6, cima - a - 14);
    barra.style.top = `${y}px`;
    barra.style.left = `${limitar(esq + ((p.x + p.largura / 2) / 100) * c.width - l / 2, 6, Math.max(6, v.width - l - 6))}px`;
  }

  let barraDe = '';
  function montarBarra(peca) {
    const { cena } = ed.sel;
    const preso = resumoDoPreso(cena, peca.id);
    const marcaNova = JSON.stringify([peca, preso]);
    if (marcaNova === barraDe && barra.children.length) return;
    barraDe = marcaNova;
    const itens = [];
    const item = (nome, html, fazer, comTexto = false) => {
      const b = botao(`be${comTexto ? ' com-txt' : ''}`, html, () => fazer(b), nome);
      if (comTexto) b.setAttribute('aria-label', `${nome}: ${b.textContent}`);
      itens.push(b);
      return b;
    };
    if (peca.tipo === 'foto') item('Trocar foto', `${ico('foto', 18)}<span>Trocar foto</span>`, () => abrirFotos(cena, peca.id), true).setAttribute('aria-label', 'Trocar foto');
    if (peca.tipo === 'texto') item('Editar o texto', ico('lapis', 18), () => editarTexto(peca.id));
    if ('tamanho' in peca) {
      const mudar = (k) => ajustarPeca(cena, peca.id, { tamanho: cem(limitar(peca.tamanho * k, ...TAMANHO)) });
      item('Diminuir', '<small>A</small>', () => mudar(0.9));
      item('Aumentar', '<big>A</big>', () => mudar(1.1));
    }
    if (peca.tipo === 'texto') {
      item('Cor', `<i class="gota-cor" style="background:${esc(peca.cor ?? 'linear-gradient(135deg,#fff 50%,#1c2321 50%)')}"></i>`, (b) =>
        abrirJanelinha(b, coresDaPeca(cena, peca), { nome: 'Cor' }),
      ).setAttribute('aria-haspopup', 'dialog');
    }
    if (peca.tipo !== 'foto' && peca.tipo !== 'video') {
      const rotulo = peca.itens ? 'com a voz' : preso.texto;
      const b = item('Quando aparece', `${ico('pino', 18)}<span>${esc(rotulo)}</span>`, () => abrirPalavras(b, cena, peca), true);
      b.setAttribute('aria-haspopup', 'dialog');
      b.classList.toggle('conferir', preso.perdida);
    }
    item('Apagar', ico('lixo', 18), () => apagarPeca(cena, peca.id, nomeDaPeca(peca, atual.dados.midias)));
    barra.replaceChildren(...itens);
  }

  /* ---------- editar o texto na imagem ---------- */

  function editarTexto(id) {
    const { cena } = ed.sel;
    const peca = acharPeca(cenaPorId(cena), id)?.peca;
    const p = naImagem(id);
    if (!peca || !p?.letra || editando) return;
    ed.previa.parar();
    const campo = el('div', 'editor-na-imagem');
    campo.contentEditable = 'plaintext-only';
    campo.setAttribute('role', 'textbox');
    campo.setAttribute('aria-label', 'Texto na imagem');
    campo.textContent = peca.texto;
    const { letra } = p;
    Object.assign(campo.style, {
      left: `${p.x}%`,
      top: `${p.y}%`,
      // Com mais de uma linha, a largura é a mesma da imagem, para quebrar igual; com uma só, cresce com o texto.
      maxWidth: `${p.altura > (letra.tamanho * caixa.clientWidth * letra.entrelinha * 1.6) / caixa.clientHeight ? p.largura : Math.max(p.largura, 97 - p.x)}%`,
      minWidth: `${Math.min(p.largura, 20)}%`,
      fontSize: `${(letra.tamanho / 100) * caixa.clientWidth}px`,
      lineHeight: letra.entrelinha,
      fontFamily: letra.familia,
      fontWeight: letra.peso,
      fontStretch: letra.largura,
      color: letra.cor,
      background: letra.fundo,
      textTransform: letra.caixaAlta ? 'uppercase' : 'none',
    });
    editando = { id, campo };
    ed.previa.experimentar(id, { visibility: 'hidden' });
    areas.append(campo);
    marcarEscolhida();
    campo.focus();
    getSelection().selectAllChildren(campo);
    const base = peca.texto;
    let feito = false;
    const fim = async (salvar) => {
      if (feito) return;
      feito = true;
      const novo = campo.textContent.trim();
      const hoje = acharPeca(cenaPorId(cena) ?? { falas: [], elementos: [], sons: [] }, id)?.peca.texto;
      if (salvar && novo && novo !== base && hoje !== undefined) {
        campo.contentEditable = 'false';
        const mexeram = hoje !== base && hoje !== novo;
        if (!mexeram || (await decidirConflito({ minha: novo, deles: hoje }))) await ajustarPeca(cena, id, { texto: novo }, { minha: novo });
      }
      editando = null;
      campo.remove();
      ed.previa?.experimentar(id, { visibility: 'visible' });
      if (ed.previa) void atualizar();
    };
    campo.addEventListener('blur', () => fim(true));
    campo.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        campo.blur();
      }
      if (e.key === 'Escape') void fim(false);
    });
    campo.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  /* ---------- clicar e arrastar ---------- */

  const desenharGuias = (lista) => {
    guias.innerHTML = lista.map(([eixo, n]) => `<i class="${eixo}" style="${eixo === 'v' ? 'left' : 'top'}:${n}%"></i>`).join('');
  };
  /** Gruda no meio e nas margens. */
  function grudar(p, x, y) {
    const linhas = [];
    const perto = (a, b, folga) => Math.abs(a - b) < folga;
    if (perto(x + p.largura / 2, 50, 1.2)) {
      x = 50 - p.largura / 2;
      linhas.push(['v', 50]);
    } else if (perto(x, 6, 1)) {
      x = 6;
      linhas.push(['v', 6]);
    } else if (perto(x + p.largura, 94, 1)) {
      x = 94 - p.largura;
      linhas.push(['v', 94]);
    }
    if (perto(y + p.altura / 2, 50, 1.6)) {
      y = 50 - p.altura / 2;
      linhas.push(['h', 50]);
    }
    desenharGuias(linhas);
    return [limitar(x, 6 - p.largura, 94), limitar(y, 6 - p.altura, 94)];
  }

  function apertou(e) {
    if (e.button || editando) return;
    const alca = e.target.closest('.al');
    const area = alca ? null : e.target.closest('.area');
    if (!alca && !area) {
      if (e.target.closest('#barra-el, button')) return;
      if (ed.previa.tocando) ed.previa.parar();
      else {
        // O desenho animado é a cena inteira: clicar nele escolhe a cena.
        const cena = e.target.closest('#caixa') && vista.cena && cenaPorId(vista.cena);
        if (cena?.animacao) selecionar({ tipo: 'cena', cena: cena.id, id: cena.id });
        else if (ed.sel) selecionar(null);
      }
      return;
    }
    e.preventDefault();
    const cena = alca ? ed.sel.cena : vista.cena;
    const id = alca ? ed.sel.id : area.dataset.id;
    const peca = acharPeca(cenaPorId(cena), id)?.peca;
    const p = naImagem(id);
    if (!peca || !p) return;
    const jaEra = ed.sel?.id === id;
    const { width, height } = caixa.getBoundingClientRect();
    const [x0, y0] = [e.clientX, e.clientY];
    let campos = null;
    const controle = new AbortController();
    const { signal } = controle;
    (alca ?? area).focus({ preventScroll: true });
    visor.setPointerCapture(e.pointerId);

    const mover = (q) => {
      const [dx, dy] = [((q.clientX - x0) / width) * 100, ((q.clientY - y0) / height) * 100];
      if (!campos && Math.hypot(q.clientX - x0, q.clientY - y0) < 4) return;
      if (!arrastando) {
        arrastando = true;
        if (!jaEra) selecionar({ tipo: 'peca', cena, id });
        barra.classList.add('some');
        areas.classList.add('na-mao');
      }
      const novo = { ...p };
      if (alca?.dataset.al === 'tamanho') {
        const tamanho = cem(limitar(peca.tamanho * (1 + (q.clientX - x0 + q.clientY - y0) / 260), ...TAMANHO));
        campos = { tamanho };
        ed.previa.experimentar(id, { '--tam': String(tamanho) });
        novo.largura = p.largura * (tamanho / peca.tamanho);
        novo.altura = p.altura * (tamanho / peca.tamanho);
      } else if (alca) {
        novo.largura = limitar(p.largura + dx, 8, 100 - p.x);
        campos = { lugar: { x: cem(p.x), y: cem(p.y), largura: cem(novo.largura) } };
        ed.previa.experimentar(id, { left: `${p.x}%`, top: `${p.y}%`, bottom: 'auto', 'max-width': 'none', width: `${novo.largura}%` });
      } else if (peca.tipo === 'foto') {
        const foco = { x: Math.round(limitar(peca.foco.x - dx * 1.3, 0, 100)), y: Math.round(limitar(peca.foco.y - dy * 1.3, 0, 100)) };
        campos = { foco };
        ed.previa.experimentar(id, { 'object-position': `${foco.x}% ${foco.y}%` });
      } else if (peca.tipo === 'texto') {
        [novo.x, novo.y] = grudar(p, p.x + dx, p.y + dy);
        // Um fio a mais na largura, para o texto não quebrar de outro jeito por causa do arredondamento.
        campos = { lugar: { x: cem(novo.x), y: cem(novo.y), largura: cem(limitar(p.largura + 0.3, 5, 150)) } };
        ed.previa.experimentar(id, { left: `${novo.x}%`, top: `${novo.y}%`, bottom: 'auto', 'max-width': 'none', width: `${campos.lugar.largura}%` });
      }
      por(marca, novo);
      if (area && peca.tipo === 'texto') por(area, novo);
    };
    const soltar = async (q) => {
      controle.abort();
      desenharGuias([]);
      const mexeu = arrastando;
      if (mexeu && q.type === 'pointerup' && campos) await ajustarPeca(cena, id, campos);
      else if (mexeu) await ed.previa.mostrar(atual.id, atual.versao);
      arrastando = false;
      barra.classList.remove('some');
      areas.classList.remove('na-mao');
      if (mexeu) return void atualizar();
      if (alca) return;
      if (jaEra && peca.tipo === 'texto') editarTexto(id);
      else selecionar({ tipo: 'peca', cena, id });
    };
    visor.addEventListener('pointermove', mover, { signal });
    visor.addEventListener('pointerup', soltar, { signal });
    visor.addEventListener('pointercancel', soltar, { signal });
  }
  visor.addEventListener('pointerdown', apertou);
  // Pelo teclado: Enter escolhe; de novo, edita o texto.
  areas.addEventListener('click', (e) => {
    const area = e.target.closest('.area');
    if (!area || e.detail) return;
    if (ed.sel?.id === area.dataset.id) editarTexto(area.dataset.id);
    else selecionar({ tipo: 'peca', cena: vista.cena, id: area.dataset.id });
  });

  return {
    atualizar: depois,
    marcarEscolhida,
    editarTexto,
    get editando() {
      return editando !== null;
    },
    /** Setas do teclado: empurra o texto escolhido. Devolve false se não há texto escolhido. */
    empurrar(dx, dy) {
      const peca = pecaEscolhida();
      const p = peca && naImagem(peca.id);
      if (!p || peca.tipo !== 'texto' || barra.hidden) return false;
      Object.assign(p, { x: p.x + dx, y: p.y + dy });
      por(marca, p);
      const lugar = { x: cem(p.x), y: cem(p.y), largura: cem(p.largura + 0.3) };
      ed.previa.experimentar(peca.id, { left: `${lugar.x}%`, top: `${lugar.y}%`, bottom: 'auto', 'max-width': 'none', width: `${lugar.largura}%` });
      clearTimeout(empurrao);
      const { cena } = ed.sel;
      empurrao = setTimeout(() => ajustarPeca(cena, peca.id, { lugar }), 500);
      return true;
    },
  };
}
let empurrao = 0;

export function abrirFotos(cena, id) {
  if (id) selecionar({ tipo: 'peca', cena, id });
  else selecionar({ tipo: 'cena', cena, id: cena });
  ed.sub = { tipo: 'fotos', cena, id };
  sinal('painel');
}

export const coresDaPeca = (cena, peca) =>
  cores(peca.cor, {
    aoMexer: (cor) => ed.previa.experimentar(peca.id, { '--cor': cor }),
    aoEscolher: (cor) => ajustarPeca(cena, peca.id, { cor }),
    padrao: 'Cor do estilo',
  });

export const partesDe = (peca) =>
  peca.itens?.length ? peca.itens.map((i, n) => ({ id: i.id, nome: i.texto ?? i.rotulo ?? i.nome ?? `Parte ${n + 1}` })) : [{ id: peca.id, nome: '' }];

export function abrirPalavras(dono, cena, peca) {
  const no = el('div', '', '<h3>Quando aparece?</h3>');
  no.append(palavrasPara(cena, partesDe(peca)));
  abrirJanelinha(dono, no, { classe: 'pop-pal', nome: 'Quando aparece' });
}
