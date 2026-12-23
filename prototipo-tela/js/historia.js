/* Histórias animadas: desenha os quadros, refaz cenas em segundo plano e monta os painéis próprios.
   No programa de verdade, quem desenha é o motor 3D; aqui os quadros já estavam prontos. */

const ehAnim = c => c?.k === 'anim';
const elAnim = c => c?.els.find(e => e.tipo === 'anim');
const temAnim = v => v.cenas.some(ehAnim);
const pessoa = (v, id) => (v?.elenco || []).find(p => p.id === id);
const nomeDe = id => (id === 'camera' ? 'Câmera' : pessoa(V(), id)?.nome || PERSONAGENS[id]?.nome || 'Personagem');
const nomeAcao = it => (it.quem === 'camera' ? `Câmera: ${porId(CAMERAS, it.faz).nome.toLowerCase()}` : `${nomeDe(it.quem)}: ${it.faz.toLowerCase()}`);
/* cada personagem tem a própria trilha de fala */
const trilhaDe = (v, c) => (c.trilha === 'fala' && c.quem && pessoa(v, c.quem) ? 'fala:' + c.quem : c.trilha);
const classeTrilha = k => k.split(':')[0];
function trilhasDe(v, base) { return base.flatMap(t => { if (t[0] !== 'fala' || !v.elenco) return [t]; const q = v.elenco.filter(p => v.clipes.some(c => c.quem === p.id)).map(p => ['fala:' + p.id, p.nome, t[2]]); return v.clipes.some(c => c.trilha === 'fala' && !c.quem) || !q.length ? [...q, t] : q; }); }
const falasDaCena = (v, id) => v.clipes.filter(c => c.cena === id && c.texto != null).sort((a, b) => a.ini - b.ini);
const quemFala = (v, c) => (c.quem ? pessoa(v, c.quem)?.nome : v.persona?.nome) || 'Personagem';

Object.keys(ANIMS).forEach(id => { FOTOS[id] = { arquivo: arquivoQuadro(id), mini: arquivoQuadro(id + '_m'), titulo: 'Quadro da animação' }; });

/* ---------- montar ---------- */
function prepararHistoria(v, r) { v.tipo = 'historia'; v.mundo = r.mundo; v.elenco = elencoDe(r.elenco); v.lugar = LUGARES[r.mundo][0]; v.fotoBase = r.foto; r.elenco.forEach(q => { v.vol['fala:' + q] = 1; v.mudo['fala:' + q] = false; }); }
function garantirElenco(v) { if (!v.elenco) { v.elenco = elencoDe(['joao', 'cida']); v.mundo = 'sino'; v.lugar = LUGARES.sino[0]; v.elenco.forEach(p => { v.vol['fala:' + p.id] = 1; v.mudo['fala:' + p.id] = false; }); } }
function montarCenaAnim(v, c, id, i) {
  const q = ANIMS[c.q], clipes = []; let t = 0.15;
  c.falas.forEach(([quem, texto, pausa = 0], j) => { t += pausa + (j ? 0.15 : 0); const nat = duracaoFala(texto, quem === 'narr' ? v.voz : pessoa(v, quem).voz); clipes.push({ id: uid(), trilha: quem === 'narr' ? 'narr' : 'fala', ...(quem === 'narr' ? {} : { quem }), cena: id, ini: arred(t), a: 0, dur: nat, nat, texto, voz: null, vol: 1 }); t += nat; });
  const acha = p => { for (const cl of clipes) { const k = acharPalavra(cl, p); if (k >= 0) return prender(cl, k); } return null; };
  const e = { id: uid(), tipo: 'anim', papel: 'anim', q: c.q, camera: q.cam, hora: q.hora, clima: q.clima || 'limpo', lugar: v.lugar, itens: c.acoes.map(([quem, faz, cara]) => ({ quem, faz, cara })), presos: c.acoes.map(a => (a[3] ? acha(a[3]) : null)), at: 0 };
  (c.ef || []).forEach(([som, onde]) => { const d = porId(EFEITOS, som).dur, p = typeof onde === 'string' ? acha(onde) : null; clipes.push({ id: uid(), trilha: 'efeito', cena: id, ini: p ? 0 : onde, a: 0, dur: d, nat: d, som, vol: 1, preso: p }); });
  return { cena: { id, k: 'anim', nome: c.nome, dificil: !!c.dificil, dur: arred(Math.max(t + 0.3, q.clipe ? t + 0.9 : 0), 10), t0: 0, passa: 'corte', ar: '', els: [e] }, clipes };
}
const IDEIAS_CENA = [
  { nome: 'Personagem sozinho', q: { sino: 's07', cabrito: 'c4', farol: 'f2' }, faz: 'Olha para a câmera' },
  { nome: 'Dois conversando', q: { sino: 's18', cabrito: 'c3', farol: 'f5' }, faz: 'Conversa com o outro' },
  { nome: 'Lugar visto de longe', q: { sino: 's04', cabrito: 'c1', farol: 'f1' }, faz: '' },
];
function novaCenaAnim(v, k) {
  const m = v.mundo || 'sino', d = IDEIAS_CENA[k], w = { ...v, elenco: v.elenco || elencoDe(['joao', 'cida']), lugar: v.lugar || LUGARES[m][0] }, quem = w.elenco.find(p => (ANIMS[d.q[m]].masc || []).includes(p.id)) || w.elenco[0];
  const r = montarCenaAnim(w, { q: d.q[m], nome: d.nome, falas: [['narr', 'Escreva aqui o que a voz vai dizer.']], acoes: d.faz ? [[quem.id, d.faz, Object.keys(PERSONAGENS[quem.id].caras)[0], 'aqui']] : [['camera', 'segue', '', 'aqui']], ef: [] }, uid(), 1); return r;
}

/* ao dividir uma cena animada, cada metade continua mostrando a parte dela do mesmo desenho */
function dividirAnim(v, c, n, ts) { [c, n].forEach(x => { const e = elAnim(x); e.tsFixo = ts; e.presos = e.presos.map(p => (p && porId(v.clipes, p.clipe)?.cena === x.id ? p : null)); }); }
/* instante que mostra bem a cena: logo depois da primeira ação e das mudanças de câmera */
function instanteAnim(v, c) { const z = versaoDe(v, c), t0 = c.t0 || 0, a = z.ts.filter((_, i) => z.itens[i].quem !== 'camera'), m = z.ts.filter((_, i) => z.itens[i].quem === 'camera'); return lim(Math.max((a[0] ?? 0.6) + 0.7, ...m.map(x => x + 0.8)) - t0, 0.05, Math.max(0.05, c.dur - 0.08)); }

/* ---------- versões: o que a pessoa quer e o que já está desenhado ---------- */
function versaoDe(v, c) {
  const e = elAnim(c), t0 = c.t0 || 0, q = ANIMS[e.q], quem = new Set([...(q.masc || []), ...e.itens.map(i => i.quem)]);
  const el = {}; (v.elenco || []).forEach(p => { if (quem.has(p.id)) el[p.id] = { cor: p.cor, roupa: p.roupa, jeito: p.jeito }; });
  return { q: e.q, itens: e.itens, camera: e.camera, hora: e.hora, clima: e.clima, lugar: e.lugar, formato: v.formato, elenco: el, ts: e.itens.map((_, k) => { const x = instantePreso(v, e.presos?.[k]); return arred(x == null ? e.tsFixo?.[k] ?? 0.4 + k * 0.9 : x + t0, 10); }), dur: arred(t0 + c.dur) };
}
const chaveVersao = z => { const { dur, ...r } = z; return JSON.stringify(r); };
const Refazer = {
  prontas: {}, fila: [], h: 0,
  id: (v, c) => v.id + ':' + c.id,
  de(v, c) { const k = this.id(v, c); if (!this.prontas[k]) { const z = clonar(versaoDe(v, c)); this.prontas[k] = { uso: z, feitas: [z] }; } return this.prontas[k]; },
  uso(v, c) { return this.de(v, c).uso; },
  nova(v, c) { const z = clonar(versaoDe(v, c)); this.prontas[this.id(v, c)] = { uso: { ...z, esboco: true }, feitas: [] }; },
  herdar(v, de, c, w = v) { const p = this.prontas[this.id(v, de)]; if (p) this.prontas[this.id(w, c)] = clonar(p); },
  /* compara o que a pessoa quer com o que está desenhado; se já houver uma versão igual, troca na hora */
  conferir(v) {
    v.cenas.filter(ehAnim).forEach(c => {
      const quer = versaoDe(v, c), p = this.de(v, c), ch = chaveVersao(quer), ok = p.feitas.find(z => chaveVersao(z) === ch && quer.dur <= z.dur + 0.4), i = this.fila.findIndex(f => f.vid === v.id && f.cena === c.id);
      if (ok) { p.uso = ok; if (i >= 0) this.fila.splice(i, 1); return; }
      const alvo = clonar(quer); if (i >= 0) { const f = this.fila[i]; if (chaveVersao(f.alvo) !== ch || f.alvo.dur !== alvo.dur) Object.assign(f, { alvo, t: 0, d: this.tempo(alvo) }); } else this.fila.push({ vid: v.id, cena: c.id, alvo, t: 0, d: this.tempo(alvo) });
    });
    this.fila = this.fila.filter(f => { const w = porId(App.videos, f.vid); return w && porId(w.cenas, f.cena); }); this.ligar(); this.pintar();
  },
  /* no teste do motor, o rascunho levou perto de 2 s de máquina por segundo de vídeo */
  tempo: z => lim(z.dur * 2, 4, 20),
  ligar() { if (this.fila.length && !this.h) { this.ult = performance.now(); this.h = setInterval(() => this.passo(), 150); } if (!this.fila.length && this.h) { clearInterval(this.h); this.h = 0; } },
  passo() {
    const ag = performance.now(), f = this.fila[0]; if (!f) return this.ligar(); f.t += (ag - this.ult) / 1000; this.ult = ag;
    if (f.t >= f.d) {
      this.fila.shift(); const v = porId(App.videos, f.vid), c = v && porId(v.cenas, f.cena);
      if (c) { const p = this.de(v, c); p.feitas.push(f.alvo); if (p.feitas.length > 8) p.feitas.shift(); p.uso = f.alvo; v.viu = false; gravar(); const n = v.cenas.indexOf(c) + 1; if (App.tela === 'editor' && App.vid === v.id) { if (!Ed.vendoAntes) Ed.palco.usar(v); base(); Tocador.avisar(); if (Ed.conf) Ed.listaConf(); else if (!campoAtivo()) painel(); if (!Tocador.tocando && !this.daVez(v).length) recado(n && `Cena ${n} refeita.`); } }
      this.ligar();
    }
    this.pintar();
  },
  daVez(v) { return this.fila.filter(f => f.vid === v.id); },
  espera(v, id) { return this.daVez(v).find(f => f.cena === id); },
  resta(f) { return Math.max(1, Math.ceil(f.d - f.t)); },
  /* mostra o andamento sem redesenhar a tela */
  pintar() {
    const v = V(); if (!v || App.tela !== 'editor') return; const l = this.daVez(v), n = $('#refaz'); if (!n) return;
    $$('.tc,.l-cena').forEach(x => { const f = l.find(z => z.cena === x.dataset.id); x.classList.toggle('refazendo', !!f); if (f) { x.style.setProperty('--feito', f.t / f.d); x.classList.toggle('esboco', !!this.uso(v, porId(v.cenas, f.cena)).esboco); } });
    if (!l.length) { n.replaceChildren(); return; } const f = l[0], i = v.cenas.findIndex(c => c.id === f.cena) + 1;
    if (!n.firstChild) { const b = el('button', 'refaz-bt', '<i></i><span></span>'); b.setAttribute('aria-haspopup', 'dialog'); b.onclick = () => this.pop(b); n.append(b); }
    $('i', n).style.transform = `scaleX(${f.t / f.d})`; const verbo = z => (Refazer.uso(v, porId(v.cenas, z.cena)).esboco ? 'Desenhando' : 'Refazendo'), tx = `${verbo(f)} a cena ${i}${l.length > 1 ? ` e mais ${l.length - 1}` : ''} · ${this.resta(f) + l.slice(1).reduce((s, x) => s + Math.ceil(x.d - x.t), 0)} s`; if ($('span', n).textContent !== tx) $('span', n).textContent = tx; const a = $('#aviso-refaz'); if (a) { const z = this.espera(v, a.dataset.cena); if (z && $('b', a)) $('b', a).textContent = l[0] === z ? `${verbo(z)} esta cena, uns ${this.resta(z)} s` : 'Esta cena está na fila'; }
  },
  pop(b) { const v = V(), p = el('div'); p.append(el('h3', '', 'Sendo refeitas'), el('p', '', 'Enquanto isso, o vídeo toca com a versão antiga e você pode continuar mexendo em tudo.')); const g = el('div', 'menu refaz-lista'); this.daVez(v).forEach(f => { const c = porId(v.cenas, f.cena), x = el('button', '', `${ico('cena', 18)}<span>Cena ${v.cenas.indexOf(c) + 1}: ${esc(nomeCena(c))}</span>`); x.onclick = () => { fecharPop(false); Ed.sel = { tipo: 'cena', id: c.id, cena: c.id }; Ed.aba = 'cena'; mostrarCena(c.id); painel(); marcarSel(); }; g.append(x); }); p.append(g, el('p', 'dica', 'Texto, voz, legenda e som mudam na hora. Personagem, ação, câmera e cenário pedem um desenho novo da cena.')); abrirPop(b, p, { cls: 'pop-refaz', rotulo: 'Cenas sendo refeitas' }); },
};

/* ---------- desenho ---------- */
const Quadros = {
  c: new Map(),
  pega(nome, fn) { let q = this.c.get(nome); if (!q) { q = { im: new Image(), ok: false, esp: [] }; this.c.set(nome, q); q.im.src = arquivoQuadro(nome); q.im.decode().then(() => createImageBitmap(q.im)).then(im => { q.im = im; folhaMasc.getContext('2d').drawImage(im, 0, 0, 8, 8); q.ok = true; q.esp.splice(0).forEach(f => f()); }).catch(() => { q.erro = true; }); } if (!q.ok && fn && !q.esp.includes(fn)) q.esp.push(fn); return q; },
  preparar(v) { v.cenas.filter(ehAnim).forEach(c => { const z = Refazer.uso(v, c), q = ANIMS[quadroDe(z).id]; const nomes = q.clipe ? Array.from({ length: Math.floor((q.clipe.de + q.clipe.n - 1) / 20) - Math.floor(q.clipe.de / 20) + 1 }, (_, i) => 'duelo' + (Math.floor(q.clipe.de / 20) + i)) : [quadroDe(z).id, q.depois].filter(Boolean); nomes.forEach(n => this.pega(n)); }); },
};
/* escolhe o quadro pronto que mais se parece com o pedido */
function quadroDe(z) {
  const q = ANIMS[z.q]; let id = z.q; for (const it of z.itens) { const x = q.cara_?.[`${it.quem}:${it.cara}`]; if (x) id = x; }
  return { id, troca: id !== z.q };
}
function zoomDaCamera(cam, natural) { if (cam === natural) return 1; const z = porId(CAMERAS, cam).z / porId(CAMERAS, natural).z; return cam === 'baixo' || cam === 'segue' ? 1.38 : Math.max(1, z); }
const TINTA_HORA = { manha: { noite: ['screen', 'rgba(120,110,80,.42)'], tarde: ['multiply', 'rgba(190,215,255,1)'] }, tarde: { manha: ['multiply', '#ffc08a'], noite: ['overlay', 'rgba(255,140,60,.62)'] }, noite: { manha: ['multiply', '#5f74c4'], tarde: ['multiply', '#4d5fb0'] } };
const folhaMasc = document.createElement('canvas');
/* z = versão a desenhar; t = segundos desde o começo da animação */
function desenharAnim(g, z, t, { mini = false, refaz } = {}) {
  const W = g.canvas.width, H = g.canvas.height, k = quadroDe(z); let id = k.id, q = ANIMS[id]; const pers = z.ts.filter((_, i) => z.itens[i].quem !== 'camera'), ts0 = pers[0] ?? 0.4;
  const naturalDaCena = q.cam; if (!mini && !k.troca && q.depois && t >= (pers[q.corte] ?? 1e9)) { id = q.depois; q = ANIMS[id]; }
  let sx = 0, sy = 0, sw, sh, im, masc = n => [`${id}_${n}`, 0.5];
  if (mini) { im = Quadros.pega(q.mini ? q.mini + '_m' : id + '_m', refaz); sw = 256; sh = 144; if (q.mini) masc = () => null; }
  else if (q.clipe) {
    const pts = [[0, 0], ...pers.slice(0, q.clipe.marcas.length).map((x, i) => [x, q.clipe.marcas[i]])]; for (let i = 1; i < pts.length; i++) pts[i][0] = Math.max(pts[i][0], pts[i - 1][0] + 0.12);
    let i = pts.length - 1; while (i > 0 && t < pts[i][0]) i--; const a = pts[i], b = pts[i + 1], ta = b ? a[1] + (t - a[0]) / (b[0] - a[0]) * (b[1] - a[1]) : a[1] + (t - a[0]);
    const n = q.clipe.de + lim(Math.floor(ta * 15 + 0.01), 0, q.clipe.n - 1), f = Math.floor(n / 20), cel = n % 20; im = Quadros.pega('duelo' + f, refaz); sw = 800; sh = 450; sx = cel % 5 * 800; sy = Math.floor(cel / 5) * 450; masc = x => [`duelo${f}_${x}`, 0.4]; if (n + 8 < q.clipe.de + q.clipe.n) Quadros.pega('duelo' + Math.floor((n + 8) / 20));
  } else { im = Quadros.pega(id, refaz); sw = 960; sh = 540; }
  if (!im.ok) { if (mini) return false; const m = Quadros.pega((q.mini || id) + '_m', refaz); if (!m.ok) return false; im = m; sx = sy = 0; sw = 256; sh = 144; masc = () => null; }
  /* câmera: natural do quadro, mais o que foi pedido, mais as mudanças presas a palavras */
  const prog = lim(t / Math.max(z.dur, 0.5), 0, 1); let cam = z.camera, mudou = cam !== naturalDaCena, zo = mudou ? zoomDaCamera(cam, q.cam) : 1, giro = mudou && cam === 'baixo' ? 1 : 0, seg = mudou && cam === 'segue' ? 1 : 0;
  z.itens.forEach((it, i) => { if (it.quem !== 'camera' || mini) return; const p = eFim((t - z.ts[i]) / 0.55); if (p <= 0) return; const alvo = it.faz === 'aberto' ? 1 : zoomDaCamera(it.faz, it.faz === cam ? 'aberto' : q.cam); zo += (alvo - zo) * p; giro += ((it.faz === 'baixo' ? 1 : 0) - giro) * p; seg += ((it.faz === 'segue' ? 1 : 0) - seg) * p; });
  if (!mini) { zo *= q.clipe ? 1 : 1.015 + 0.05 * prog; const d = t - ts0; if (!q.clipe && d >= 0 && d < 1.2) zo *= 1 + 0.045 * Math.exp(-d * 5) * Math.abs(Math.cos(d * 9)); }
  const s = Math.max(W / sw, H / sh) * zo, dw = sw * s, dh = sh * s, fx = q.foco[0] + seg * (0.5 - prog) * -0.3, fy = q.foco[1] - giro * 0.06, forca = lim((zo - 1.06) * 6 + (W / H < 1.5 ? 1 : 0), 0, 1);
  const x = lim(W / 2 - (0.5 + (fx - 0.5) * forca) * dw, W - dw, 0), y = lim(H * 0.47 - (0.5 + (fy - 0.5) * forca) * dh, H - dh, 0);
  g.save(); g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'high'; if (giro) { g.translate(W / 2, H / 2); g.rotate(-0.05 * giro); g.scale(1 + 0.12 * giro, 1 + 0.12 * giro); g.translate(-W / 2, -H / 2); }
  if (z.esboco) g.filter = 'grayscale(1) contrast(.55) brightness(1.35) blur(3px)';
  g.drawImage(im.im, sx, sy, sw, sh, x, y, dw, dh); g.filter = 'none';
  /* cor da roupa: pinta só onde a máscara diz */
  (q.masc || []).forEach(n => { const p = z.elenco[n]; if (!p || p.cor.toLowerCase() === PERSONAGENS[n].cor || z.esboco) return; const a = masc(n); if (!a) return; const m = Quadros.pega(a[0], refaz); if (!m.ok) return; const c = folhaMasc, w = Math.round(W / 2), h = Math.round(H / 2); c.width = w; c.height = h; const f = c.getContext('2d'), e = mini ? 480 / 256 : a[1]; f.drawImage(m.im, sx * e, sy * e, sw * e, sh * e, x / 2, y / 2, dw / 2, dh / 2); f.globalCompositeOperation = 'source-in'; f.fillStyle = p.cor; f.fillRect(0, 0, w, h); g.globalCompositeOperation = 'color'; g.drawImage(c, 0, 0, W, H); g.globalCompositeOperation = 'source-over'; });
  g.restore(); const th = z.hora !== q.hora && TINTA_HORA[z.hora]?.[q.hora]; if (th) { g.save(); g.globalCompositeOperation = th[0]; g.fillStyle = th[1]; g.fillRect(0, 0, W, H); g.restore(); }
  if (z.esboco) { g.fillStyle = 'rgba(246,241,225,.35)'; g.fillRect(0, 0, W, H); }
  return true;
}
/* o que foi pedido e os quadros prontos não conseguem mostrar */
function soNoPrograma(v, z) {
  const r = [], q = ANIMS[z.q], k = quadroDe(z), orig = ROTEIROS_CENAS[z.q]; z.itens.forEach((it, i) => { if (it.quem === 'camera') return; const o = orig?.[i]; if (o && o[0] === it.quem && o[1] !== it.faz) r.push('a ação nova'); if (o && o[0] === it.quem && o[2] !== it.cara && !q.cara_?.[`${it.quem}:${it.cara}`]) r.push('a expressão nova'); });
  for (const n in z.elenco) { if (z.elenco[n].roupa !== PERSONAGENS[n].roupa) r.push('a roupa nova'); if (z.elenco[n].jeito !== PERSONAGENS[n].jeito) r.push('o jeito novo'); } if (z.lugar !== LUGARES[v.mundo || 'sino'][0]) r.push('o lugar novo'); if (!k.troca && porId(CAMERAS, z.camera).z < porId(CAMERAS, q.cam).z) r.push('a câmera mais longe'); return [...new Set(r)];
}
const ROTEIROS_CENAS = {}; Object.values(ROTEIROS).forEach(r => r.cenas.forEach(c => { if (c.k === 'anim') ROTEIROS_CENAS[c.q] = c.acoes; }));

/* ligado a montarCena e pintarCena, em cena.js */
function montarAnim(n, it, v, cena, { mini, larg, exata }) {
  const q = el('div', 'quadro'), c = el('canvas', 'anim'), p = porId(FORMATOS, v.formato).prop, L = mini ? 256 : larg || (p >= 1 ? 960 : 608); c.width = L; c.height = Math.round(L / p); q.append(c); n.append(q); it.g = c.getContext('2d'); it.mini = mini; it.z = exata ? versaoDe(v, cena) : Refazer.uso(v, cena); it.refaz = () => { if (it.ultimo != null) pintarAnim(it, it.ultimo, true); };
  if (it.z.clima !== 'limpo') { const a = el('canvas', 'ar'); a.width = mini ? 160 : 960; a.height = Math.round(a.width / p); q.append(a); it.ar = a.getContext('2d'); }
  if (it.z.esboco) q.append(el('span', 'esboco-rot', mini ? '' : 'Desenhando esta cena…'));
}
function pintarAnim(it, t, forca) { it.ultimo = t; const q = ANIMS[it.z.q]; if (!forca && it.mini && it.feito) return; if (desenharAnim(it.g, it.z, t, { mini: it.mini, refaz: it.refaz })) it.feito = true; if (it.ar) pintarAr(it.ar, it.z.clima, t + 1); }

/* rostos e corpo inteiro, recortados dos quadros */
function retrato(id, cara, { corpo, cor } = {}) {
  const P = PERSONAGENS[id], r = corpo ? P.corpo : P.caras[cara] || Object.values(P.caras)[0], c = el('canvas', 'retrato'), larg = r[3], alt = corpo ? larg * 1.25 : larg; c.width = corpo ? 176 : 112; c.height = corpo ? 220 : 112; c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d'), sx = lim(r[1] - larg / 2, 0, 960 - larg), sy = lim(r[2] - alt / 2, 0, 540 - Math.min(540, alt)), pinta = () => {
    const q = Quadros.pega(r[0], pinta); if (!q.ok) return; g.globalCompositeOperation = 'source-over'; g.drawImage(q.im, sx, sy, larg, alt, 0, 0, c.width, c.height); if (!cor || cor.toLowerCase() === P.cor || !(ANIMS[r[0]].masc || []).includes(id)) return;
    const m = Quadros.pega(`${r[0]}_${id}`, pinta); if (!m.ok) return; const f = folhaMasc; f.width = c.width; f.height = c.height; const h = f.getContext('2d'); h.drawImage(m.im, sx / 2, sy / 2, larg / 2, alt / 2, 0, 0, f.width, f.height); h.globalCompositeOperation = 'source-in'; h.fillStyle = cor; h.fillRect(0, 0, f.width, f.height); g.globalCompositeOperation = 'color'; g.drawImage(f, 0, 0); g.globalCompositeOperation = 'source-over'; }; pinta(); return c;
}

/* ---------- painel da cena animada ---------- */
const mudarAnim = (rot, fn, junta, id) => { const c = id ? porId(V().cenas, id) : cenaSel(); return mudar(rot, w => fn(elAnim(porId(w.cenas, c.id)), w), { junta: junta ? junta + c.id : null }); };
const nomeCara = c => c[0].toUpperCase() + c.slice(1);
function avisoRefaz(v, c) {
  const f = Refazer.espera(v, c.id), falta = soNoPrograma(v, versaoDe(v, c)); if (!f && !falta.length) return null; const d = el('div', 'aviso-refaz'); d.id = 'aviso-refaz'; d.dataset.cena = c.id;
  const novo = Refazer.uso(v, c).esboco; if (f) d.append(el('b', '', Refazer.daVez(v)[0] === f ? `${novo ? 'Desenhando' : 'Refazendo'} esta cena, uns ${Refazer.resta(f)} s` : 'Esta cena está na fila'), el('span', '', novo ? 'Enquanto isso, aparece um esboço.' : 'A versão antiga continua tocando.')); if (falta.length) d.append(el('span', '', `Só no protótipo: a imagem não mostra ${falta.join(', ').replace(/, ([^,]*)$/, ' nem $1')}.`)); return d;
}
function pCenaAnim(c, z) {
  const v = V(), e = elAnim(z), i = v.cenas.indexOf(z), av = avisoRefaz(v, z); c.append(el('h2', 'pa-tit', `Cena ${i + 1} <small>de ${v.cenas.length} · ${esc(z.nome || '')}</small>`)); if (av) c.append(av);
  falasDaCena(v, z.id).forEach(cl => c.append(blocoFala(cl))); sugestoes(c, sugAnim(v, z), ' para a cena');
  c.append(blocoAcoes(v, z, e), blocoCamera(v, z, e), blocoLugar(v, z, e));
  const a = bloco('Movimento'); a.append(escolha('Entrada', PASSAGENS, z.passa, x => mudar('Mudou a entrada da cena', w => { porId(w.cenas, z.id).passa = x; })), faixa('Duração', z.dur, 1, 15, 0.1, x => mudar('Mudou a duração da cena', w => { porId(w.cenas, z.id).dur = x; }, { junta: 'dur' + z.id }), segundos)); c.append(a);
  const g = el('div', 'p-acoes'), bt = (ic, t, fn) => { const b = el('button', 'bt-lista', ico(ic, 18) + t); b.onclick = fn; g.append(b); }; bt('texto', 'Colocar texto', novoTexto); bt('copiar', 'Duplicar cena', () => duplicarCena(z.id)); bt('tesoura', 'Dividir na agulha', () => { const s = Ed.sel; Ed.sel = null; dividir(); Ed.sel = s; }); bt('lixo', 'Apagar cena', () => apagarCena(z.id)); c.append(g);
}
function rotuloPalavra(e, k) { const p = e.presos?.[k]; return p ? `em “${esc(p.palavra)}”` : 'no começo'; }
function abrirPalavra(b, cena, k) { const e = elAnim(porId(V().cenas, cena)); Ed.sel = { tipo: 'el', cena, id: e.id }; marcarSel(); popPalavra(b, e, k); }
function blocoAcoes(v, z, e) {
  const b = bloco('O que acontece', 'b-acoes');
  e.itens.forEach((it, k) => {
    const cam = it.quem === 'camera', on = Ed.acao === z.id + k || (!Ed.acao?.startsWith(z.id) && !k && !cam), d = el('div', 'acao' + (on ? ' on' : '')), h = el('div', 'acao-h'), t = el('button', 'acao-n', `<b>${esc(nomeDe(it.quem))}</b><span>${esc(cam ? porId(CAMERAS, it.faz).nome : it.faz)}</span>`), conf = e.presos?.[k]?.conferir, p = el('button', 'acao-p' + (conf ? ' conferir' : ''), `${ico('pino', 14)}${rotuloPalavra(e, k)}`);
    t.setAttribute('aria-expanded', on); t.onclick = () => { Ed.acao = on ? z.id + 'x' : z.id + k; painel(); }; p.setAttribute('aria-haspopup', 'dialog'); p.title = 'Escolher a palavra que dispara a ação'; p.onclick = () => abrirPalavra(p, z.id, k);
    if (cam) h.append(el('i', 'acao-cam', ico('cena', 20))); else h.append(retrato(it.quem, it.cara, { cor: pessoa(v, it.quem)?.cor })); h.append(t, p); d.append(h);
    if (on) {
      const m = el('div', 'acao-m');
      if (cam) m.append(visuaisCamera(it.faz, x => mudarAnim(`Câmera: ${porId(CAMERAS, x).nome.toLowerCase()}`, q => { q.itens[k].faz = x; }, null, z.id), z, e));
      else {
        const pr = [...new Set([it.faz, ROTEIROS_CENAS[e.q]?.[k]?.[1], ...ACOES].filter(Boolean))], l = el('label', 'escolha acao-faz', '<span>Ação</span>'), n = el('input'); n.value = it.faz; n.setAttribute('list', 'l-acoes'); n.setAttribute('aria-label', `O que ${nomeDe(it.quem)} faz`); n.onchange = () => { const x = n.value.trim(); if (x && x !== it.faz) mudarAnim(`${nomeDe(it.quem)}: ação nova`, q => { q.itens[k].faz = x; }, null, z.id); else n.value = it.faz; }; n.onfocus = () => n.select(); n.onkeydown = q => { if (q.key === 'Enter') n.blur(); }; const dl = el('datalist'); dl.id = 'l-acoes'; pr.forEach(x => { const o = el('option'); o.value = x; dl.append(o); }); l.append(n); m.append(l, dl);
        if (v.elenco.length > 1) m.append(escolha('Quem', v.elenco, it.quem, x => mudarAnim('Trocou quem faz a ação', q => { q.itens[k].quem = x; q.itens[k].cara = Object.keys(PERSONAGENS[x].caras)[0]; }, null, z.id)));
        const f = el('div', 'caras'); f.setAttribute('role', 'group'); f.setAttribute('aria-label', 'Expressão'); Object.keys(PERSONAGENS[it.quem].caras).forEach(x => { const o = el('button', 'cara' + (x === it.cara ? ' on' : '')); o.setAttribute('aria-pressed', x === it.cara); o.append(retrato(it.quem, x, { cor: pessoa(v, it.quem)?.cor }), el('small', '', nomeCara(x))); o.onclick = () => mudarAnim(`${nomeDe(it.quem)} ficou ${x}`, q => { q.itens[k].cara = x; }, null, z.id); f.append(o); }); m.append(f);
      }
      const x = el('button', 'bt-texto', ico('lixo', 16) + 'Tirar'); x.onclick = () => { mudarAnim('Tirou uma ação', q => { q.itens.splice(k, 1); q.presos.splice(k, 1); }, null, z.id); recado('Ação tirada.', 'Desfazer', desfazer); }; m.append(x); d.append(m);
    }
    b.append(d);
  });
  const mais = el('div', 'c-ac'), ad = (t, it) => { const x = el('button', 'bt pq', ico('mais', 16) + t); x.onclick = () => { const n = e.itens.length; Ed.acao = z.id + n; mudarAnim('Colocou uma ação', (q, w) => { const cl = falaDaCena(w, z.id), ps = cl && palavras(cl); q.itens.push(it()); q.presos.push(cl && ps.length ? prender(cl, ps.length - 1) : null); }, null, z.id); }; mais.append(x); };
  ad('Ação', () => { const p = v.elenco[0].id; return { quem: p, faz: ACOES[e.itens.length % ACOES.length], cara: Object.keys(PERSONAGENS[p].caras)[0] }; }); if (!e.itens.some(x => x.quem === 'camera')) ad('Mudar a câmera em uma palavra', () => ({ quem: 'camera', faz: e.camera === 'perto' ? 'aberto' : 'perto', cara: '' })); b.append(mais); return b;
}
/* cada escolha de câmera mostra a própria cena com aquele enquadramento */
function visuaisCamera(atual, fn, z, e) {
  const g = el('div', 'cameras'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Câmera'); const v = V(), base = versaoDe(v, z);
  CAMERAS.forEach(k => { const b = el('button', 'cam' + (k.id === atual ? ' on' : '')), c = el('canvas'), alvo = { ...base, camera: k.id, itens: base.itens.filter(i => i.quem !== 'camera'), ts: base.ts.filter((_, i) => base.itens[i].quem !== 'camera'), formato: 'h' }; c.width = 168; c.height = 94; const p = () => desenharAnim(c.getContext('2d'), alvo, 1, { mini: true, refaz: p }); p(); if (k.id === 'segue') b.classList.add('segue'); b.setAttribute('aria-pressed', k.id === atual); b.append(c, el('small', '', k.nome)); b.onclick = () => { if (k.id !== atual) fn(k.id); }; g.append(b); }); return g;
}
const poeCamera = z => x => mudarAnim(`Câmera: ${porId(CAMERAS, x).nome.toLowerCase()}`, q => { q.camera = x; }, null, z.id);
function blocoCamera(v, z, e) { const b = bloco('Câmera'); b.append(visuaisCamera(e.camera, poeCamera(z), z, e)); return b; }
function lugarEm(b, v, val, fn) { b.append(escolha('Cenário', LUGARES[v.mundo || 'sino'].map(x => ({ id: x, nome: x })), val.lugar, x => fn('lugar', x, `Cenário: ${x.toLowerCase()}`))); const ln = (r, s) => { const d = el('div', 'escolha', `<span>${r}</span>`); d.append(s); b.append(d); }; ln('Hora', seletor(HORAS, val.hora, x => fn('hora', x, `Mudou para ${porId(HORAS, x).nome.toLowerCase()}`), 'Hora do dia')); ln('Clima', seletor(CLIMAS, val.clima, x => fn('clima', x, `Clima: ${porId(CLIMAS, x).nome.toLowerCase()}`), 'Clima')); }
function blocoLugar(v, z, e) {
  const b = bloco('Onde e quando'); lugarEm(b, v, e, (k, x, rot) => mudarAnim(rot, q => { q[k] = x; }, null, z.id));
  if (v.cenas.filter(ehAnim).some(c => { const q = elAnim(c); return q.lugar !== e.lugar || q.hora !== e.hora || q.clima !== e.clima; })) { const t = el('button', 'bt-texto', 'Usar em todas as cenas'); t.onclick = () => { mudar('Usou o mesmo cenário em todas', w => w.cenas.filter(ehAnim).forEach(c => Object.assign(elAnim(c), { lugar: e.lugar, hora: e.hora, clima: e.clima }))); recado('Cenário igual em todas as cenas.', 'Desfazer', desfazer); }; b.append(t); } return b;
}
/* barrinha sobre a prévia */
function barraAnim(bt, e, cena) {
  const z = () => porId(V().cenas, cena), abre = (x, t, mk) => { const n = el('div'); n.append(el('h3', '', t), mk(() => fecharPop(false))); abrirPop(x, n, { cls: 'pop-anim', rotulo: t }); };
  bt('olho', 'Câmera', x => abre(x, 'De onde a câmera olha?', f => visuaisCamera(elAnim(z()).camera, k => { f(); poeCamera(z())(k); }, z(), elAnim(z()))), porId(CAMERAS, e.camera).nome);
  const k = e.itens.findIndex(i => i.quem !== 'camera'); if (k >= 0) { const it = e.itens[k]; bt('conversa', 'Expressão', x => abre(x, `Como ${esc(nomeDe(it.quem))} está?`, f => { const g = el('div', 'caras'); Object.keys(PERSONAGENS[it.quem].caras).forEach(q => { const o = el('button', 'cara' + (q === it.cara ? ' on' : '')); o.append(retrato(it.quem, q, { cor: pessoa(V(), it.quem)?.cor }), el('small', '', nomeCara(q))); o.onclick = () => { f(); mudarAnim(`${nomeDe(it.quem)} ficou ${q}`, w => { w.itens[k].cara = q; }, null, cena); }; g.append(o); }); return g; }), nomeCara(it.cara)); }
  if (k >= 0 && falaDaCena(V(), cena)) bt('pino', 'Quando acontece', x => popPalavra(x, elSel(), k), rotuloPalavra(e, k));
}

/* ---------- elenco ---------- */
function pElenco(c) {
  const v = V(); c.append(el('p', 'dica', 'Nome e voz mudam na hora. Roupa, cor e jeito refazem as cenas em que a pessoa aparece.'));
  v.elenco.forEach(p => {
    const P = PERSONAGENS[p.id], b = el('section', 'pers'), n = v.cenas.filter(z => ehAnim(z) && versaoDe(v, z).elenco[p.id]).length, m = (rot, fn, j) => mudar(rot, w => fn(pessoa(w, p.id), w), { junta: j ? j + p.id : null }), foto = el('div', 'pers-foto'); foto.append(retrato(p.id, null, { corpo: true, cor: p.cor }));
    const d = el('div', 'pers-d'), nm = el('input'); nm.value = p.nome; nm.className = 'pers-nome'; nm.setAttribute('aria-label', 'Nome do personagem'); nm.onchange = () => { const x = nm.value.trim(); if (x) m(`Mudou o nome para ${x}`, q => { q.nome = x; }); else nm.value = p.nome; }; nm.onkeydown = e => { if (e.key === 'Enter') nm.blur(); };
    const cor = el('div', 'cores'); cor.setAttribute('role', 'group'); cor.setAttribute('aria-label', 'Cor: ' + p.peca); [P.cor, '#2f6fd0', '#2f9e58', '#e0a81e', '#c04a9a', '#6b6f7a'].filter((x, i, l) => l.indexOf(x) === i).forEach(x => { const q = el('button', 'cor' + (p.cor === x ? ' on' : '')); q.style.background = x; q.setAttribute('aria-label', `${p.peca}: cor ${x}`); q.setAttribute('aria-pressed', p.cor === x); q.onclick = () => m(`${p.nome}: ${p.peca.toLowerCase()} de outra cor`, w => { w.cor = x; }); cor.append(q); });
    d.append(nm, el('small', '', `${esc(p.papel)}. Aparece em ${plural(n, 'cena', 'cenas')}.`), el('small', 'rot-cor', p.peca), cor); const h = el('div', 'pers-h'); h.append(foto, d); b.append(h);
    const rp = el('textarea'); rp.rows = 2; rp.value = p.roupa; rp.setAttribute('aria-label', 'Roupa de ' + p.nome); rp.onchange = () => { const x = rp.value.trim(); if (x) m(`${p.nome}: roupa nova`, q => { q.roupa = x; }); else rp.value = p.roupa; }; rp.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); rp.blur(); } }; const lr = el('label', 'escolha', '<span>Roupa</span>'); lr.append(rp);
    const voz = el('div', 'fala-ac'), ex = v.clipes.find(q => q.quem === p.id)?.texto || `Oi, eu sou ${p.nome}.`; voz.append(escolha('Voz', vozOps(), p.voz, x => { m(`${p.nome}: voz de ${porId(VOZES, x).nome}`, (q, w) => { q.voz = x; trocarVoz(w, w.clipes.filter(k => k.quem === p.id).map(k => k.id), null); }); recado(`${p.nome} agora fala com a voz de ${porId(VOZES, x).nome}.`, 'Desfazer', desfazer); }), botaoOuvir('Ouvir ' + p.nome, f => Som.provarFala('el-' + p.id, ex, pessoa(V(), p.id).voz, f)));
    b.append(lr, escolha('Jeito', [...new Set([p.jeito, ...JEITOS])].map(x => ({ id: x, nome: x })), p.jeito, x => m(`${p.nome}: ${x.toLowerCase()}`, q => { q.jeito = x; })), voz); c.append(b);
  });
}

/* ---------- a IA nas cenas animadas ---------- */
const CARA_IA = [[/assust|medo|medros|apavor/, ['assustado', 'assustada', 'medroso', 'preocupada', 'surpreso']], [/brav|zangad|irritad|furios/, ['bravo', 'preocupada', 'assustada']], [/alegre|feliz|content|sorri|animad/, ['alegre', 'risonha', 'cantando']], [/desconfi/, ['desconfiado', 'desconfiada']], [/trist|cansad|preocupad/, ['triste', 'cansado', 'preocupada', 'medroso']], [/surpres|espant/, ['surpreso', 'assustado', 'assustada']], [/dorm|sono/, ['dormindo', 'cansado']]];
function iaCara(v, c, quem, nova) { const e = elAnim(c), k = e.itens.findIndex(i => i.quem === quem), n = v.cenas.indexOf(c) + 1, nm = pessoa(v, quem).nome, antes = k >= 0 ? e.itens[k].cara : ''; return { txt: `${nm} mais ${nova}`, rot: `${nm} ficou ${nova}`, lista: [[`${nm}, cena ${n}`, `${antes || 'sem ação'} → ${nova}`], ['Imagem', 'a cena está sendo refeita']], faz: w => { const q = elAnim(porId(w.cenas, c.id)); if (k >= 0) q.itens[k].cara = nova; else { q.itens.push({ quem, faz: 'Reage', cara: nova }); q.presos.push(null); } }, cenas: [c.id] }; }
function iaCamera(v, c, cam, cl, i) { const e = elAnim(c), n = v.cenas.indexOf(c) + 1, p = cl ? limpaPalavra(palavras(cl)[i].p) : '', nm = porId(CAMERAS, cam).nome.toLowerCase(); return { txt: p ? `Câmera ${nm} em “${p}”` : `Câmera ${nm}`, rot: p ? `Câmera ${nm} em “${p}”` : `Câmera ${nm}`, lista: [[`Câmera da cena ${n}`, p ? `vai para ${nm} quando a voz diz “${p}”` : `${porId(CAMERAS, e.camera).nome.toLowerCase()} → ${nm}`], ['Imagem', 'a cena está sendo refeita']], faz: w => { const q = elAnim(porId(w.cenas, c.id)); if (!cl) { q.camera = cam; return; } if (cam !== 'aberto' && q.camera === cam) q.camera = 'aberto'; let k = q.itens.findIndex(x => x.quem === 'camera'); if (k < 0) { k = q.itens.length; q.itens.push({ quem: 'camera', cara: '' }); } q.itens[k].faz = cam; q.presos[k] = prender(porId(w.clipes, cl.id), i); }, cenas: [c.id] }; }
function iaCurta(v, c) { const ls = falasDaCena(v, c.id), cl = ls.filter(x => OUTRAS_FALAS[x.texto]).pop() || ls.slice().sort((a, b) => b.texto.length - a.texto.length)[0]; return cl && sugFala(v, cl).find(r => r.txt === 'Fala mais curta'); }
function sugAnim(v, c) {
  const e = elAnim(c), r = [], it = e.itens.find(i => i.quem !== 'camera'); if (it) { const cs = Object.keys(PERSONAGENS[it.quem].caras), alvo = ['assustado', 'assustada', 'medroso', 'alegre'].find(x => cs.includes(x) && x !== it.cara) || cs.find(x => x !== it.cara); r.push(iaCara(v, c, it.quem, alvo)); }
  if (!e.itens.some(i => i.quem === 'camera')) { const p = e.presos.find(Boolean), cl = p && porId(v.clipes, p.clipe); if (cl) r.push(iaCamera(v, c, e.camera === 'perto' ? 'aberto' : 'perto', cl, p.i)); } const f = folgaCena(v, c); if (f > 1.7 && !ANIMS[e.q].clipe) { const d = arred(c.dur - f + 0.6, 10); r.push({ txt: 'Tirar o silêncio do fim', rot: 'Encurtou a cena', lista: [['Duração', `${segundos(c.dur)} → ${segundos(d)}`]], faz: w => { porId(w.cenas, c.id).dur = d; }, cenas: [c.id] }); } else if (e.clima !== 'neve' && v.mundo !== 'farol') r.push({ txt: v.mundo === 'cabrito' ? 'Colocar vento' : 'Fazer nevar', rot: v.mundo === 'cabrito' ? 'Colocou vento' : 'Fez nevar', lista: [['Clima', `${porId(CLIMAS, e.clima).nome.toLowerCase()} → ${v.mundo === 'cabrito' ? 'vento' : 'neve'}`], ['Imagem', 'a cena está sendo refeita']], faz: w => { elAnim(porId(w.cenas, c.id)).clima = v.mundo === 'cabrito' ? 'vento' : 'neve'; }, cenas: [c.id] });
  return r;
}
/* pedidos por conversa; devolve null quando não é assunto de história */
function entenderHistoria(txt, q, v, c, cor) {
  const tem = (...p) => p.some(x => q.includes(x)), quem = (v.elenco || []).find(p => soFrase(p.nome).split(' ').some(x => x.length > 3 && q.includes(x))), n = v.cenas.indexOf(c) + 1;
  if (tem('piada', 'fala', 'frase') && tem('curt', 'menor', 'encurt')) { const r = iaCurta(v, c); if (r) return r; const o = v.cenas.find(x => iaCurta(v, x)); return o && ehAnim(c) ? iaCurta(v, o) : { fala: `A fala da cena ${n} já está curta.` }; }
  if (quem && cor || cor && (v.elenco || []).some(p => q.includes(soFrase(p.peca)))) { const p = v.elenco.find(x => q.includes(soFrase(x.peca)) && (!quem || quem.id === x.id)) || quem, k = v.cenas.filter(z => ehAnim(z) && versaoDe(v, z).elenco[p.id]).length; return { rot: `${p.nome}: cor nova`, lista: [[`${p.peca} de ${p.nome}`, 'cor nova'], ['Imagem', `${plural(k, 'cena está sendo refeita', 'cenas estão sendo refeitas')}`]], faz: w => { pessoa(w, p.id).cor = NOMES_COR[cor]; }, cenas: ehAnim(c) ? [c.id] : [] }; }
  if (quem && tem('voz')) { const l = VOZES.filter(z => z.id !== quem.voz), z = l.find(x => q.includes(soFrase(x.nome))) || (tem('gross', 'grav') ? porId(l, 'otavio') : tem('fin', 'agud') ? porId(l, 'nina') : null) || l[l.length - 1]; return { rot: `${quem.nome}: voz nova`, lista: [[`Voz de ${quem.nome}`, `${porId(VOZES, quem.voz).nome} → ${z.nome}`]], faz: w => { pessoa(w, quem.id).voz = z.id; trocarVoz(w, w.clipes.filter(k => k.quem === quem.id).map(k => k.id), null); } }; }
  if (!ehAnim(c)) return null; const e = elAnim(c);
  if (tem('camera', 'enquadr') || /\b(mais perto|mais longe|de baixo)\b/.test(q)) {
    const cam = tem('baixo') ? 'baixo' : tem('segu', 'acompanh') ? 'segue' : tem('longe', 'abert', 'afast') ? 'aberto' : tem('media') ? 'medio' : 'perto', m = q.match(/(?:palavra|diz(?:er)?|disser|fala(?:r)?|quando|\bem) +(?:a voz )?(?:diz(?:er)? |disser |fala )?([a-z0-9]+) *$/), cita = txt.match(/["“”'‘’]([^"“”'‘’]{1,60})["“”'‘’]/), alvo = cita ? cita[1] : m && m[1];
    if (alvo) { const procura = z => { for (const cl of falasDaCena(v, z.id)) { const i = acharPalavra(cl, alvo); if (i >= 0) return { z, cl, i }; } }, a = procura(c) || v.cenas.filter(ehAnim).map(procura).find(Boolean); if (!a) return { fala: `Não achei “${alvo}” em nenhuma cena animada.` }; return iaCamera(v, a.z, cam, a.cl, a.i); }
    if (cam === e.camera) return { fala: `A câmera da cena ${n} já está assim.` }; return iaCamera(v, c, cam);
  }
  const cr = CARA_IA.find(([r]) => r.test(q)); if (cr) { const p = quem || pessoa(v, e.itens.find(i => i.quem !== 'camera')?.quem) || v.elenco[0], nova = cr[1].find(x => PERSONAGENS[p.id].caras[x]); if (!nova) return { fala: `${p.nome} não tem essa expressão entre os exemplos deste protótipo.` }; if (e.itens.find(i => i.quem === p.id)?.cara === nova) return { fala: `${p.nome} já está ${nova} na cena ${n}. Posso aproximar a câmera, se quiser.` }; return iaCara(v, c, p.id, nova); }
  const h = tem('noite', 'escur') ? 'noite' : tem('tarde', 'por do sol') ? 'tarde' : tem('manha', 'de dia') ? 'manha' : '', cl = tem('neve', 'nevar', 'nevand') ? 'neve' : tem('chuva', 'chove') ? 'chuva' : tem('vento', 'ventan') ? 'vento' : tem('limp', 'sem neve', 'sem chuva') ? 'limpo' : ''; if (h || cl) { const tod = tem('todas', 'tudo', 'video'), l = tod ? v.cenas.filter(ehAnim) : [c]; return { rot: h ? `Mudou para ${porId(HORAS, h).nome.toLowerCase()}` : `Clima: ${porId(CLIMAS, cl).nome.toLowerCase()}`, lista: [...(h ? [['Hora', `${porId(HORAS, e.hora).nome} → ${porId(HORAS, h).nome}`]] : []), ...(cl ? [['Clima', `${porId(CLIMAS, e.clima).nome} → ${porId(CLIMAS, cl).nome}`]] : []), ['Imagem', plural(l.length, 'cena está sendo refeita', 'cenas estão sendo refeitas')]], faz: w => l.forEach(x => { const k = elAnim(porId(w.cenas, x.id)); if (h) k.hora = h; if (cl) k.clima = cl; }), cenas: [c.id] }; }
  if (tem('foto', 'imagem')) return { fala: `A cena ${n} é animada e não usa foto. Para misturar, coloque uma cena de imagens reais em “Nova cena”.` };
  return null;
}
const SUGESTOES_HIST = ['Deixe mais assustado', 'Câmera mais perto na palavra sino', 'Deixe a piada mais curta', 'Mude para a noite', 'Confira os problemas'];
