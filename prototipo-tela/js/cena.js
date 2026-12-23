/* Desenha as cenas em HTML e anima cada uma a partir do tempo, sem relógio próprio:
   o mesmo instante sempre dá a mesma imagem. Serve para a prévia, as miniaturas e o vídeo inteiro. */

const eFim = x => 1 - Math.pow(1 - lim(x, 0, 1), 3);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* Posição padrão de cada peça: [esquerda, topo, largura]; topo negativo = distância até embaixo. */
const LUGAR = {
  cheia: {
    h: { chapeu: [6, 9, 60], titulo: [6, -24, 66], frase: [6, -24, 62], numero: [6, 20, 88], rotulo: [6, 49, 56], topico: [6, 10, 80], passos: [6, 32, 88], comparar: [6, 29, 80], persona: [5, 30, 25], balao: [33, 24, 56] },
    v: { chapeu: [7, 10, 80], titulo: [7, -26, 86], frase: [7, -26, 84], numero: [7, 26, 88], rotulo: [7, 42, 78], topico: [7, 14, 86], passos: [8, 24, 84], comparar: [7, 27, 86], persona: [24, 45, 50], balao: [9, 20, 82] },
    q: { chapeu: [7, 8, 80], titulo: [7, -24, 84], frase: [7, -24, 82], numero: [7, 24, 88], rotulo: [7, 48, 74], topico: [7, 10, 84], passos: [6, 32, 88], comparar: [7, 28, 84], persona: [4, 44, 28], balao: [34, 14, 60] },
  },
  lado: {
    h: { chapeu: [5, 10, 42], titulo: [5, 21, 46], frase: [5, 24, 44], numero: [5, 20, 48], rotulo: [5, 46, 40], topico: [5, 10, 44], passos: [5, 27, 46], comparar: [5, 27, 45], persona: [8, 43, 20], balao: [5, 9, 45] },
    v: { chapeu: [7, 50, 80], titulo: [7, 54, 86], frase: [7, 54, 84], numero: [7, 53, 88], rotulo: [7, 67, 80], topico: [7, 50, 86], passos: [7, 56, 86], comparar: [7, 57, 86], persona: [60, 52, 34], balao: [7, 53, 52] },
    q: { chapeu: [6, 41, 80], titulo: [6, 48, 88], frase: [6, 45, 86], numero: [6, 42, 88], rotulo: [6, 65, 84], topico: [6, 41, 86], passos: [6, 50, 88], comparar: [6, 51, 86], persona: [70, 42, 25], balao: [6, 43, 60] },
  },
};
const ladoALado = estilo => estilo === 'cartaz' || estilo === 'caderno';
const grupoLugar = estilo => (ladoALado(estilo) ? 'lado' : 'cheia');

const FORMAS = {
  gota: 'M50 6C64 30 84 46 84 68a34 34 0 0 1-68 0C16 46 36 30 50 6Z',
  grao: 'M50 12c24 0 38 17 38 42s-14 44-38 44S12 79 12 54s14-42 38-42Z',
  estrela: 'M50 8c4 0 9 22 14 26s26 4 28 9-16 17-18 23 9 26 4 29-22-11-28-11-24 14-28 11 6-23 4-29S6 48 8 43s23-5 28-9S46 8 50 8Z',
  tijolo: 'M14 32c0-4 3-7 7-7h58c4 0 7 3 7 7v56c0 4-3 7-7 7H21c-4 0-7-3-7-7Z',
  polvo: 'M50 10c23 0 35 16 35 36 0 14-3 22 3 34 3 6-4 10-9 6-3 10-11 10-14 2-3 9-12 9-15 0-3 9-12 9-15 0-3 8-11 8-14-2-5 4-12 0-9-6 6-12 3-20 3-34C15 26 27 10 50 10Z',
  moeda: 'M50 12a42 42 0 1 1 0 84 42 42 0 0 1 0-84Z',
};
function svgPersona(forma, cor) {
  const extra = { grao: '<path d="M50 14c-10 24 10 50 0 82" fill="none" stroke="#0003" stroke-width="5"/>', moeda: '<circle cx="50" cy="54" r="34" fill="none" stroke="#0002" stroke-width="3"/>', tijolo: '<path d="M14 58h72M38 25v33M62 58v37" stroke="#0002" stroke-width="3" fill="none"/>' }[forma] || '';
  return `<svg viewBox="0 0 100 118" aria-hidden="true"><g class="pe"><path d="M38 92v18M62 92v18" stroke="#2a2320" stroke-width="5" stroke-linecap="round"/></g>
  <path class="corpo" d="${FORMAS[forma] || FORMAS.gota}" fill="${cor}"/>${extra}
  <path class="braco" d="M84 62q12-6 13-20" fill="none" stroke="#2a2320" stroke-width="5" stroke-linecap="round"/>
  <g class="olhos"><ellipse cx="38" cy="54" rx="8" ry="9.5" fill="#fff"/><ellipse cx="62" cy="54" rx="8" ry="9.5" fill="#fff"/><circle cx="40" cy="55" r="4.2" fill="#201a18"/><circle cx="64" cy="55" r="4.2" fill="#201a18"/></g>
  <ellipse class="boca" cx="51" cy="74" rx="8" ry="2" fill="#5a1f23"/></svg>`;
}

function porLugar(n, e, v) {
  const p = LUGAR[grupoLugar(v.estilo)][v.formato][e.papel] || [6, 40, 50];
  n.style.left = (e.x ?? p[0]) + '%';
  if (e.tipo === 'texto') { n.style.maxWidth = (e.w ?? p[2]) + '%'; n.style.width = e.w ? e.w + '%' : 'max-content'; } else n.style.width = (e.w ?? p[2]) + '%';
  if (e.y != null) { n.style.top = e.y + '%'; n.style.bottom = 'auto'; }
  else if (p[1] < 0) { n.style.bottom = -p[1] + '%'; n.style.top = 'auto'; }
  else { n.style.top = p[1] + '%'; n.style.bottom = 'auto'; }
}

/* cria os elementos de uma cena dentro de um palco */
function montarCena(palco, v, cena, { mini = false, larg = 0, exata = false } = {}) {
  if (ehAnim(cena)) v = { ...v, estilo: 'doc' }; /* o desenho ocupa a tela toda em qualquer estilo */
  palco.className = `palco st-${v.estilo} f-${v.formato}` + (mini ? ' mini' : '');
  palco.style.setProperty('--tema', v.cor);
  const camada = el('div', 'cena k-' + cena.k);
  const refs = { cena, camada, itens: [], ar: null, veu: null };
  cena.els.forEach(e => {
    const n = el('div', `pc pc-${e.tipo}${e.papel ? ' p-' + e.papel : ''}`);
    n.dataset.el = e.id;
    const it = { e, n };
    const q0 = k => { const x = instantePreso(v, (e.presos || [])[k]); return x == null ? null : x + (cena.t0 || 0); };
    it.at = q0(0) ?? e.at; it.ats = e.itens ? e.itens.map((_, k) => q0(k)) : null; if (it.ats) it.at = Math.min(e.at, ...it.ats.filter(x => x != null));
    if (e.tipo === 'anim') montarAnim(n, it, v, cena, { mini, larg, exata });
    else if (e.tipo === 'foto') {
      const f = FOTOS[e.foto] || FOTOS_LISTA[0];
      const i = el('img'); i.alt = ''; i.draggable = false; i.decoding = 'async'; i.src = mini ? f.mini : f.arquivo;
      i.style.objectPosition = `${e.px}% ${e.py}%`;
      const q = el('div', 'quadro'); q.append(i); n.append(q); it.img = i;
    } else {
      porLugar(n, e, v);
      n.style.setProperty('--tam', e.tam);
      if (e.cor && e.tipo !== 'persona') n.style.setProperty('--cor', e.cor);
      if (e.fundo) n.classList.add('com-fundo');
      if (e.tipo === 'texto') {
        const s = el('span', 'tx'); s.textContent = e.texto; s.dataset.campo = 'texto'; n.append(s); it.tx = s;
        if (e.papel === 'numero') { const L = LUGAR[grupoLugar(v.estilo)][v.formato].numero[2] / 100 * (v.formato === 'h' ? 177 : 100), base = v.estilo === 'cartaz' ? 25 : v.formato === 'v' ? 20 : 23; n.style.setProperty('--b', Math.min(base, L / (e.texto.length * (v.estilo === 'cartaz' || v.estilo === 'caderno' ? 0.52 : 0.62))).toFixed(2)); const m = e.texto.match(/\d[\d.]*(,\d+)?/); if (m) it.num = { antes: e.texto.slice(0, m.index), depois: e.texto.slice(m.index + m[0].length), val: parseFloat(m[0].replace(/\./g, '').replace(',', '.')), casas: (m[1] || ',').length - 1, ponto: /\./.test(m[0]) || m[0].replace(/\D/g, '').length < 4 }; }
      } else if (e.tipo === 'passos') {
        e.itens.forEach((t, k) => { const d = el('div', 'passo', `<b>${k + 1}</b>`); const s = el('span', 'tx'); s.textContent = t; s.dataset.campo = 'itens.' + k; d.append(s); n.append(d); });
        it.sub = [...n.children];
      } else if (e.tipo === 'comparar') {
        const mx = Math.max(...e.itens.map(x => +x.v || 0), 1);
        e.itens.forEach((x, k) => { const d = el('div', 'barra b' + k); const r = el('span', 'tx rot'); r.textContent = x.r; r.dataset.campo = `itens.${k}.r`; const b = el('div', 'trilho'); const p = el('i'); p.style.width = Math.max(4, (+x.v || 0) / mx * 100) + '%'; const q = el('span', 'tx val'); q.textContent = x.x; q.dataset.campo = `itens.${k}.x`; b.append(p); d.append(r, b, q); n.append(d); });
        it.sub = [...n.querySelectorAll('i')];
      } else if (e.tipo === 'persona') { n.innerHTML = svgPersona(e.forma, e.cor); it.boca = n.querySelector('.boca'); it.corpo = n.querySelector('svg'); it.olhos = n.querySelector('.olhos'); }
    }
    camada.append(n); refs.itens.push(it);
  });
  if (cena.ar) { const c = el('canvas', 'ar'); c.width = mini ? 160 : 960; c.height = Math.round(c.width / porId(FORMATOS, v.formato).prop); camada.append(c); refs.ar = c.getContext('2d'); }
  refs.veu = el('div', 'veu'); camada.append(refs.veu);
  palco.replaceChildren(camada);
  return refs;
}

const sorte = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
function pintarAr(g, modo, t) {
  const W = g.canvas.width, H = g.canvas.height, e = Math.max(W, H) / 960;
  g.clearRect(0, 0, W, H); g.lineCap = 'round';
  if (modo === 'vento') {
    for (let i = 0; i < 11; i++) {
      const y = (0.08 + sorte(i) * 0.6) * H, c = (0.22 + sorte(i + 30) * 0.3) * W, v = 0.2 + sorte(i + 60) * 0.25;
      const x = ((sorte(i + 90) + t * v) % 1.5 - 0.35) * W, a = 9 * e + sorte(i + 5) * 14 * e;
      g.strokeStyle = `rgba(255,255,255,${0.22 + sorte(i + 7) * 0.35})`; g.lineWidth = (1.6 + sorte(i + 3) * 2.6) * e; g.beginPath();
      for (let k = 0; k <= 16; k++) { const px = x + c * k / 16, py = y + Math.sin(k / 16 * 5 + t * 1.6 + i) * a; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
    }
  } else if (modo === 'neve') {
    for (let i = 0; i < 90; i++) { const v = 0.09 + sorte(i + 9) * 0.13, y = ((sorte(i) + t * v) % 1.1 - 0.05) * H, x = ((sorte(i + 200) + Math.sin(t * 0.9 + i) * 0.015 + t * 0.02) % 1.05) * W; g.fillStyle = `rgba(255,255,255,${0.45 + sorte(i + 40) * 0.5})`; g.beginPath(); g.arc(x, y, (1.2 + sorte(i + 80) * 3.6) * e, 0, 7); g.fill(); }
  } else if (modo === 'chuva') {
    g.strokeStyle = 'rgba(225,238,245,.5)'; g.lineWidth = 1.7 * e; g.beginPath();
    for (let i = 0; i < 110; i++) { const v = 1.5 + sorte(i + 9) * 0.9, y = ((sorte(i) + t * v) % 1.15 - 0.1) * H, x = sorte(i + 200) * W * 1.1 - y * 0.08; g.moveTo(x, y); g.lineTo(x - 3 * e, y + 26 * e); } g.stroke();
  } else if (modo === 'poeira') {
    for (let i = 0; i < 46; i++) { const x = (sorte(i) + Math.sin(t * 0.3 + i) * 0.012 + t * 0.008) % 1 * W, y = (1 + sorte(i + 50) - t * 0.012 * (1 + sorte(i + 5))) % 1 * H; g.fillStyle = `rgba(255,240,214,${0.12 + 0.4 * Math.abs(Math.sin(t * 0.9 + i * 2))})`; g.beginPath(); g.arc(x, y, (0.8 + sorte(i + 80) * 2.3) * e, 0, 7); g.fill(); }
  } else if (modo === 'bolhas') {
    for (let i = 0; i < 26; i++) { const v = 0.07 + sorte(i + 4) * 0.12, y = (1.1 - (sorte(i) + t * v) % 1.2) * H, x = (sorte(i + 33) + Math.sin(t * 1.4 + i) * 0.01) * W, r = (2 + sorte(i + 70) * 8) * e; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.4 * e; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.1)'; g.fill(); }
  }
}

/* boca: abre nas vogais do trecho que está sendo dito */
function aberturaBoca(v, cena, t) {
  const c = v.clipes.find(x => x.trilha === 'fala' && x.cena === cena.id); if (!c) return 0;
  const r = t - c.ini + c.a; if (r < c.a || r > c.a + c.dur) return 0;
  const w = palavras(c).find(p => r >= p.ini && r <= p.fim); if (!w) return 0;
  const vog = (semAcento(w.p).match(/[aeiou]+/g) || ['a']).length;
  return Math.abs(Math.sin((r - w.ini) / (w.fim - w.ini) * Math.PI * vog));
}

/* pinta a cena num instante; t = segundos desde o começo da cena */
function pintarCena(refs, v, t, { parado = false } = {}) {
  const { cena } = refs, tt = t + (cena.t0 || 0), prog = lim(t / Math.max(cena.dur, 0.1), 0, 1);
  for (const it of refs.itens) {
    const { e, n } = it;
    if (e.tipo === 'anim') { pintarAnim(it, tt); continue; }
    if (e.tipo === 'foto') {
      const k = prog - 0.5, z = (e.zoom || 1), forte = ladoALado(v.estilo) ? 0.5 : 1;
      const s = z * (e.camera === 'aproxima' ? 1.05 + 0.09 * prog * forte : e.camera === 'afasta' ? 1.14 - 0.09 * prog * forte : e.camera === 'parada' ? 1 : 1.1);
      const dx = e.camera === 'direita' ? k * -5 * forte : e.camera === 'esquerda' ? k * 5 * forte : 0;
      it.img.style.transform = `translate(${dx.toFixed(3)}%,0) scale(${s.toFixed(4)})`;
      continue;
    }
    const p = parado ? 1 : eFim((tt - it.at) / 0.55);
    if (e.tipo === 'texto') {
      if (it.edita) { n.style.opacity = 1; n.style.transform = ''; continue; }
      const ent = e.entra;
      n.style.opacity = ent === 'nenhuma' ? 1 : p;
      n.style.transform = ent === 'sobe' ? `translateY(${((1 - p) * 26).toFixed(2)}%)` : ent === 'cresce' ? `scale(${(0.7 + 0.3 * p).toFixed(3)})` : '';
      if (ent === 'digita') { const q = parado ? 1 : lim((tt - it.at) / Math.max(0.5, e.texto.length * 0.045), 0, 1), k = Math.round(q * e.texto.length); if (it.k !== k) { it.k = k; it.tx.innerHTML = esc(e.texto.slice(0, k)) + (k < e.texto.length ? `<i class="falta">${esc(e.texto.slice(k))}</i>` : ''); } }
      if (it.num && e.entra === 'conta') { const q = parado ? 1 : eFim((tt - it.at) / 1.2), x = it.num.val * q, s = it.num.antes + (it.num.ponto ? x.toLocaleString('pt-BR', { minimumFractionDigits: it.num.casas, maximumFractionDigits: it.num.casas }) : x.toFixed(it.num.casas).replace('.', ',')) + it.num.depois; if (it.s !== s) { it.s = s; it.tx.textContent = q >= 1 ? e.texto : s; } }
    } else if (e.tipo === 'passos') {
      it.sub.forEach((d, k) => { const q = parado ? 1 : eFim((tt - (it.ats[k] ?? e.at + k * 0.55)) / 0.5); d.style.opacity = q; d.style.transform = `translateY(${((1 - q) * 18).toFixed(2)}%)`; });
    } else if (e.tipo === 'comparar') {
      n.style.opacity = p; it.sub.forEach((d, k) => { const q = parado ? 1 : eFim((tt - (it.ats[k] ?? e.at + 0.25 + k * 0.35)) / 0.9); d.style.transform = `scaleX(${q.toFixed(4)})`; });
    } else if (e.tipo === 'persona') {
      const b = parado ? 0.35 : aberturaBoca(v, cena, t);
      it.boca.setAttribute('ry', (1.6 + b * 7).toFixed(2));
      it.corpo.style.transform = `translateY(${((1 - p) * 60 + Math.sin(tt * 3.2) * 1.4 - b * 2).toFixed(2)}%) rotate(${(Math.sin(tt * 2.1) * 1.8).toFixed(2)}deg)`;
      const pisca = !parado && tt % 2.7 > 2.58; it.olhos.style.transform = pisca ? 'scaleY(.12)' : '';
      n.style.opacity = p;
    }
  }
  if (refs.ar) pintarAr(refs.ar, cena.ar, tt + 1);
  let veu = 0, desl = 0;
  if (!parado && cena.passa === 'escurece') veu = 1 - lim(t / 0.45, 0, 1);
  if (!parado && cena.passa === 'desliza') desl = (1 - eFim(t / 0.45)) * 100;
  refs.veu.style.opacity = veu;
  refs.camada.style.transform = desl ? `translateX(${desl.toFixed(2)}%)` : '';
}

/* ---------- miniaturas: a própria cena, pequena; refeita só quando muda ---------- */
function miniatura(v, cena) {
  const p = el('div', 'palco'); p.setAttribute('aria-hidden', 'true');
  const r = montarCena(p, v, cena, { mini: true });
  pintarCena(r, v, Math.min(cena.dur * 0.6, 2.2), { parado: true });
  return p;
}
const guardaMini = new Map();
function miniaturaGuardada(v, cena, onde) {
  const ch = v.id + cena.id + onde, marca = JSON.stringify([v.estilo, v.formato, v.cor, cena.els, cena.ar, cena.k, ehAnim(cena) ? Refazer.uso(v, cena) : 0]);
  const g = guardaMini.get(ch);
  if (g && g.marca === marca) return g.no;
  const no = miniatura(v, cena);
  if (guardaMini.size > 160) guardaMini.clear();
  guardaMini.set(ch, { marca, no });
  return no;
}

/* ---------- palco com vídeo inteiro: cena + legenda ---------- */
class Palco {
  constructor(no) { this.caixa = no; this.no = el('div', 'palco'); this.leg = el('div', 'legenda'); no.replaceChildren(this.no, this.leg); this.v = null; this.chave = ''; this.refs = null; }
  usar(v, exata = false) { this.v = v; this.exata = exata; if (temAnim(v)) Quadros.preparar(v); this.chave = ''; this.legs = legendas(v); this.gAtual = undefined; this.caixa.dataset.formato = v.formato; }
  pintar(t) {
    const v = this.v; if (!v || !v.cenas.length) { this.no.replaceChildren(); this.leg.replaceChildren(); this.refs = null; this.chave = ''; return null; }
    const k = cenaEm(v, t);
    if (this.chave !== k.c.id) { this.refs = montarCena(this.no, v, k.c, { exata: this.exata }); this.chave = k.c.id; }
    pintarCena(this.refs, v, k.local);
    this.legendar(t);
    return k;
  }
  legendar(t) {
    const v = this.v, L = v.legenda;
    const g = L.liga ? this.legs.find(x => t >= x.ini - 0.05 && t < x.fim + 0.12) : null;
    if (g !== this.gAtual) {
      this.gAtual = g; this.leg.className = `legenda st-${v.estilo} t-${L.tam} em-${L.pos} f-${v.formato}`; this.leg.style.setProperty('--tema', v.cor);
      this.leg.innerHTML = g ? '<p>' + g.ps.map(p => `<span>${esc(p.p)}</span>`).join(' ') + '</p>' : '';
      this.ws = g ? [...this.leg.querySelectorAll('span')] : [];
    }
    if (g && L.destaque) this.ws.forEach((s, i) => s.classList.toggle('agora', t >= g.ps[i].ini && t < g.ps[i].fim + 0.02));
  }
}
