/* Editor: prévia grande, edição direto na imagem, tira de cenas e painel ao lado. */

const Ed = { aba: 'cena', sel: null, completa: false, pps: 90, lado: true, sub: null, pular: null, palco: null, recente: null, conversa: {}, conf: false, visto: 0, mp4H: 0, ultima: null };
const CORES = ['#ffffff', '#1c2321', '#f2c84b', '#ff6f4e', '#8ed0a4', '#8fc7ea'];
const RAPIDO = matchMedia('(prefers-reduced-motion: reduce)');

function cenaSel() { const v = V(); if (!v.cenas.length) return null; if (Ed.sel?.cena) { const c = porId(v.cenas, Ed.sel.cena); if (c) return c; } return cenaEm(v, Tocador.t)?.c; }
function elSel() { if (Ed.sel?.tipo !== 'el') return null; const c = porId(V().cenas, Ed.sel.cena); return c && porId(c.els, Ed.sel.id); }
function clipeSel() { return Ed.sel?.tipo === 'clipe' ? porId(V().clipes, Ed.sel.id) : null; }
/* vai para um instante em que tudo da cena já apareceu */
function instanteBom(v, c) { if (ehAnim(c)) return instanteAnim(v, c); return Math.min(Math.max(1.5, ...c.els.flatMap(e => (e.presos || []).map(p => (instantePreso(v, p) ?? 0) + 1.3))), c.dur - 0.08); }
function mostrarCena(id) { const v = V(), c = porId(v.cenas, id); if (c) Tocador.ir(inicios(v)[id] + instanteBom(v, c)); }
function selecionar(s, { ir: vai = true } = {}) {
  const antes = Ed.sel; Ed.sel = s; if (s && s.tipo !== 'cena') { Ed.aba = 'cena'; Ed.sub = null; if (!Ed.lado) alternarLado(true); }
  if (s?.tipo === 'el' && vai) { Tocador.parar(); if (elSel()?.tipo !== 'anim') mostrarSeFaltar(); }
  if (JSON.stringify(antes) !== JSON.stringify(s)) { painel(); marcarSel(); } posSel();
}
function mostrarSeFaltar() { const v = V(), e = elSel(), k = cenaEm(v, Tocador.t); if (!e || !k) return; if (k.c.id !== Ed.sel.cena) return mostrarCena(Ed.sel.cena); const ts = e.presos ? e.presos.map(p => instantePreso(v, p) ?? e.at) : [e.at || 0]; if (k.local < Math.max(...ts) + 0.7) mostrarCena(Ed.sel.cena); }

TELAS.editor = m => {
  const v = V(); if (v.situacao === 'fazendo') return ir('andamento', v.id); hist(v); Tocador.usar(v); Ed.sel = null; Ed.sub = null; Ed.recente = null; Ed.ultima = null; Ed.visto = 0; let ult = 0;
  m.innerHTML = `<div class="ed"><section class="ed-meio"><div class="visor" id="visor"><div class="caixa-palco" id="caixa"></div><div id="guias"></div><div id="sel" hidden><i class="al" data-h="larg"></i><i class="al" data-h="tam"></i></div><div id="barra-el" role="toolbar" aria-label="Ajustes do elemento" hidden></div><div id="alerta"></div><div id="refaz"></div></div><div class="transporte" id="tr"></div>
    <div class="divisor" id="divisor" role="separator" aria-label="Altura da linha do tempo" aria-orientation="horizontal" tabindex="0"></div><div class="ed-base" id="base"></div></section><aside class="lado" id="lado" aria-label="Ajustes"></aside></div>`;
  Ed.palco = new Palco($('#caixa')); Ed.palco.usar(v);
  const ex = el('button', 'bt bt-linha', ''); ex.id = 'bt-linha'; ex.onclick = () => alternarLinha();
  Ed.tr = transporte($('#tr'), { cheia: $('#visor'), extra: ex });
  const ro = new ResizeObserver(() => { const w = V(); if (!w) return; encaixar($('#caixa'), $('#visor'), porId(FORMATOS, w.formato).prop, 12); posSel(); }); ro.observe($('#visor'));
  const ouv = (t, toc) => { const w = V(), k = Ed.palco.pintar(t);
    if (toc && !Tocador.solo) { if (t >= ult && t - ult < 0.6 && ult <= Ed.visto + 0.6) Ed.visto = Math.max(Ed.visto, t); const b = Ed.conf && $('#c-visto'); if (b && !w.viu) b.style.transform = `scaleX(${Ed.visto / Tocador.total})`; } ult = t; if (!toc) $$('.c-audio .on').forEach(b => { b.classList.remove('on'); b.innerHTML = ico('tocar', 18); });
    Ed.tr(t, toc); agulha(t, toc); if (k && Ed.cenaVista !== k.c.id) { Ed.cenaVista = k.c.id; $$('.tc,.l-cena').forEach(x => x.classList.toggle('vista', x.dataset.id === k.c.id)); if (Ed.sel && Ed.sel.cena !== k.c.id && Ed.sel.tipo !== 'clipe') { Ed.sel = null; painel(); marcarSel(); } else if (!Ed.sel && !Ed.conf && Ed.aba === 'cena' && !campoAtivo()) painel(); } if (toc) $('#caixa').classList.add('tocando'); else $('#caixa').classList.remove('tocando'); posSel(); };
  Tocador.ouvintes.add(ouv);
  const fimVideo = () => { const w = V(); if (!Tocador.solo && Ed.visto > Tocador.total - 1.2 && !w.viu) { w.viu = true; gravar(); if (Ed.conf) { Ed.listaConf(); recado('Vídeo assistido até o fim.'); } } }; document.addEventListener('fim-do-video', fimVideo);
  App.redesenhar = () => { const w = V(); if (!w.viu) Ed.visto = 0; alerta(); if (Ed.sel?.tipo === 'el' && !elSel() || Ed.sel?.tipo === 'clipe' && !clipeSel() || Ed.sel?.cena && !porId(w.cenas, Ed.sel.cena)) Ed.sel = null; if (Ed.palco.caixa.dataset.formato !== w.formato) encaixar($('#caixa'), $('#visor'), porId(FORMATOS, w.formato).prop, 12); Ed.palco.usar(w); Ed.vendoAntes = false; Ed.cenaVista = null; base(); Tocador.avisar(); if (!campoAtivo()) painel(); };
  App.sair = () => { ro.disconnect(); Tocador.ouvintes.delete(ouv); document.removeEventListener('fim-do-video', fimVideo); clearInterval(Ed.mp4H); Ed.mp4H = 0; App.tecla = null; };
  App.tecla = teclas; palcoEventos(); divisorEventos();
  $('.ed').classList.toggle('sem-lado', !Ed.lado); $('.ed').classList.toggle('completa', Ed.completa); $('.ed').classList.toggle('conferindo', Ed.conf); base(); painel(); botaoLinha(); alerta(); Refazer.pintar(); $('.ed').classList.toggle('com-elenco', !!v.elenco); if (Ed.conf) Tocador.ir(0);
  const p = Ed.pular; Ed.pular = null;
  if (p) { if (p.cena) mostrarCena(p.cena); if (p.el) selecionar({ tipo: 'el', cena: p.cena, id: p.el }); else if (p.clipe) { alternarLinha(true); selecionar({ tipo: 'clipe', id: p.clipe, cena: p.cena }); } if (p.fotos) abrirFotos(p.cena, p.el); }
  else if (v.cenas[0] && !Ed.conf) mostrarCena(v.cenas[0].id);
};
const campoAtivo = () => { const a = document.activeElement; return a && $('#lado')?.contains(a) && (/TEXTAREA/.test(a.tagName) || a.type === 'text' || a.type === 'range' || a.type === 'color') ? a : null; };

function botaoLinha() { const b = $('#bt-linha'); if (b) { b.innerHTML = ico(Ed.completa ? 'abaixo' : 'linha', 18) + (Ed.completa ? 'Só as cenas' : 'Linha do tempo'); b.setAttribute('aria-expanded', Ed.completa); b.title = Ed.completa ? 'Voltar à tira simples (L)' : 'Abrir todas as trilhas (L)'; } }
function alternarLinha(x = !Ed.completa) { if (Ed.completa === x) return; Ed.completa = x; $('.ed').classList.toggle('completa', x); botaoLinha(); base(); if (Ed.aba === 'cena') painel(); if (x) centrar(); Tocador.avisar(); }
function alternarLado(x = !Ed.lado) { Ed.lado = x; $('.ed').classList.toggle('sem-lado', !x); painel(); }
function base() { $('.ed')?.classList.toggle('com-elenco', !!V().elenco); Ed.completa ? linhaCompleta($('#base')) : tira($('#base')); marcarSel(); Refazer.pintar(); }
const fundo = e => e?.tipo === 'foto' || e?.tipo === 'anim';
function marcarSel() { $$('.tc,.l-cena').forEach(x => x.classList.toggle('sel', Ed.sel?.cena === x.dataset.id && Ed.sel.tipo !== 'clipe')); $$('.clipe').forEach(x => x.classList.toggle('sel', Ed.sel?.tipo === 'clipe' && Ed.sel.id === x.dataset.id)); $$('.pino').forEach(x => x.classList.toggle('sel', Ed.sel?.tipo === 'el' && Ed.sel.id === x.dataset.el)); }
function divisorEventos() {
  const d = $('#divisor'), e = $('.ed'); const pode = h => lim(h, 170, innerHeight - 320);
  d.onpointerdown = p => { d.setPointerCapture(p.pointerId); const y = p.clientY, h = $('#base').offsetHeight; d.onpointermove = q => { Ed.alt = pode(h + y - q.clientY); e.style.setProperty('--alt-linha', Ed.alt + 'px'); }; d.onpointerup = () => { d.onpointermove = null; }; };
  d.onkeydown = k => { const s = { ArrowUp: 20, ArrowDown: -20 }[k.key]; if (s) { k.preventDefault(); k.stopPropagation(); Ed.alt = pode($('#base').offsetHeight + s); e.style.setProperty('--alt-linha', Ed.alt + 'px'); } };
  if (Ed.alt) e.style.setProperty('--alt-linha', Ed.alt + 'px');
}

/* ---------- conferência no mesmo lugar ---------- */
function modoConferir(x) { if (Ed.mp4H) return recado('Espere o MP4 terminar ou cancele a geração.'); Ed.conf = x; Ed.sel = null; Ed.sub = null; Tocador.parar(); if (x) { Ed.lado = true; Ed.ultima = null; if (Ed.completa) alternarLinha(false); } const c = $('.ed').classList; c.toggle('conferindo', x); c.toggle('sem-lado', !Ed.lado); painel(); marcarSel(); posSel(); alerta(); topoAtualiza(); if (x) Tocador.ir(0); else mostrarCena(V().cenas[0].id); }
function irParaAviso(a) { if (Ed.conf) modoConferir(false); if (!a.cena) { Ed.aba = /legenda/.test(a.id) ? 'visual' : 'sons'; Ed.sel = null; if (!Ed.lado) alternarLado(true); painel(); return; } mostrarCena(a.cena); if (a.trocarFoto) return abrirFotos(a.cena, a.el); if (a.el) selecionar({ tipo: 'el', cena: a.cena, id: a.el }); else if (a.clipe) { alternarLinha(true); selecionar({ tipo: 'clipe', id: a.clipe, cena: a.cena }); } else selecionar({ tipo: 'cena', id: a.cena, cena: a.cena }); }
/* a IA aponta problemas sozinha, sem ninguém pedir */
function alerta() {
  const n = $('#alerta'); if (!n) return; const v = V(), av = avisos(v).filter(a => a.nivel === 'arrumar'); n.replaceChildren(); if (!av.length || Ed.conf) return;
  const b = el('button', 'alerta-bt', `${ico('aviso', 16)}${plural(av.length, 'ponto para arrumar', 'pontos para arrumar')}`); b.setAttribute('aria-haspopup', 'dialog');
  b.onclick = () => { const p = el('div'); p.append(el('h3', '', 'A IA encontrou')); av.forEach(a => { const d = el('div', 'c-aviso arrumar', `<b>${esc(a.titulo)}</b><p>${esc(a.texto)}</p>`), z = el('div', 'c-ac'); if (a.faz) { const q = el('button', 'bt pq', esc(a.conserto)); q.onclick = () => { fecharPop(false); aplicarIA({ rot: a.conserto, lista: [[a.titulo, a.conserto]], faz: a.faz, cenas: a.cena ? [a.cena] : [] }); }; z.append(q); } const w = el('button', 'bt-texto', 'Ver'); w.onclick = () => { fecharPop(false); irParaAviso(a); }; z.append(w); d.append(z); p.append(d); }); abrirPop(b, p, { cls: 'pop-alerta', rotulo: 'Pontos para arrumar' }); }; n.append(b);
}

/* ---------- teclado ---------- */
function teclas(e) {
  const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
  if (c && k === 'z') { e.preventDefault(); return e.shiftKey ? refazer() : desfazer(); } if (c && k === 'y') { e.preventDefault(); return refazer(); } if (c || e.altKey) return;
  const bt = e.target.closest?.('button,[role=slider],input'); if (k === ' ' && !(bt && !bt.matches('.tc,.l-cena,.clipe,.pino'))) { e.preventDefault(); return Tocador.alternar(); }
  if (k === 's') { e.preventDefault(); return dividir(); } if (k === 'l') { e.preventDefault(); return alternarLinha(); } if (k === 'delete' || k === 'backspace') { e.preventDefault(); return apagarSel(); }
  if (k === 'escape') { if (Ed.sub) { Ed.sub = null; painel(); } else selecionar(null); return; }
  if (/^arrow(left|right)$/.test(k) && !e.target.closest('input,.clipe,.tc,.l-cena,.pino')) { e.preventDefault(); const s = (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1 : 0.1); if (elSel() && Ed.sel.tipo === 'el' && !fundo(elSel())) return empurrar(s > 0 ? 0.5 : -0.5, 0); Tocador.parar(); Tocador.ir(Tocador.t + s); }
  if (/^arrow(up|down)$/.test(k) && elSel() && !fundo(elSel()) && !e.target.closest('input')) { e.preventDefault(); empurrar(0, k === 'arrowup' ? -0.5 : 0.5); }
}
function empurrar(dx, dy) { const n = noDe(Ed.sel.id), p = posAtual(n); mudarEl('Moveu na tela', e => { e.x = arred(p.x + dx); e.y = arred(p.y + dy); }, 'mv'); }

/* ---------- ações ---------- */
function mudarEl(rot, fn, junta) { const s = Ed.sel; return mudar(rot, v => fn(porId(porId(v.cenas, s.cena).els, s.id), v), { junta: junta ? junta + s.id : null }); }
function porCampo(o, cam, val) { const p = cam.split('.'), u = p.pop(); p.reduce((a, k) => a[k], o)[u] = val; }
function dividir() {
  const v = V(), cl = clipeSel(), t = Tocador.t;
  if (cl && cl.trilha !== 'musica') { const i = iniClipe(cl, inicios(v)), q = t - i; if (q < 0.15 || q > cl.dur - 0.15) return recado('Leve a agulha para dentro do som que você quer dividir.'); mudar('Dividiu um som', x => { const c = porId(x.clipes, cl.id), n = clonar(c); n.id = uid(); n.preso = null; n.ini = arred(c.ini + q); n.a = arred(c.a + q); n.dur = arred(c.dur - q); c.dur = arred(q); x.clipes.push(n); }); return recado('Som dividido em dois.', 'Desfazer', desfazer); }
  const k = cenaEm(v, t); if (!k) return; if (k.local < 0.3 || k.local > k.c.dur - 0.3) return recado('Leve a agulha para o meio da cena que você quer dividir.');
  mudar(`Dividiu a cena ${k.i + 1}`, x => { const c = x.cenas[k.i], n = clonar(c); n.id = uid(); const ts = ehAnim(c) && versaoDe(x, c).ts; n.els.forEach(e => { e.id = uid(); if (e.tipo !== 'anim') { e.presos = null; e.at = -9; } }); if (ts) Refazer.herdar(x, c, n); n.t0 = arred((c.t0 || 0) + k.local); n.dur = arred(c.dur - k.local); n.passa = 'corte'; c.dur = arred(k.local); x.clipes.filter(z => z.cena === c.id && z.ini >= k.local).forEach(z => { z.cena = n.id; z.ini = arred(z.ini - k.local); z.preso = null; }); x.cenas.splice(k.i + 1, 0, n); if (ts) dividirAnim(x, c, n, ts); });
  recado('Cena dividida em duas.', 'Desfazer', desfazer);
}
function apagarCena(id) { const v = V(), i = v.cenas.findIndex(c => c.id === id); if (i < 0) return; if (v.cenas.length === 1) return recado('O vídeo precisa de pelo menos uma cena.'); Ed.sel = null; mudar(`Apagou a cena ${i + 1}`, x => { x.cenas.splice(i, 1); x.clipes = x.clipes.filter(c => c.cena !== id); }); const w = V(), p = w.cenas[Math.min(i, w.cenas.length - 1)]; mostrarCena(p.id); recado(`Cena ${i + 1} apagada.`, 'Desfazer', desfazer); }
function duplicarCena(id) { const n = uid(); mudar('Duplicou uma cena', x => { const i = x.cenas.findIndex(c => c.id === id), c = clonar(x.cenas[i]), m = {}; c.id = n; if (ehAnim(c)) Refazer.herdar(x, x.cenas[i], c); x.clipes.filter(k => k.cena === id).forEach(k => { const z = clonar(k); z.id = m[k.id] = uid(); z.cena = n; x.clipes.push(z); }); x.clipes.filter(k => k.cena === n && k.preso).forEach(k => { k.preso.clipe = m[k.preso.clipe] || k.preso.clipe; }); c.els.forEach(e => { e.id = uid(); (e.presos || []).forEach(p => { if (p) p.clipe = m[p.clipe] || p.clipe; }); }); x.cenas.splice(i + 1, 0, c); }); mostrarCena(n); }
function apagarSel() {
  const s = Ed.sel; if (!s) return recado('Clique antes no que você quer apagar.'); if (s.tipo === 'cena') return apagarCena(s.id); if (s.tipo === 'clipe') { const c = clipeSel(); Ed.sel = null; mudar('Apagou um som', x => { x.clipes = x.clipes.filter(k => k.id !== c.id); }); return recado('Som apagado.', 'Desfazer', desfazer); }
  const e = elSel(); if (e.tipo === 'anim') return recado('O desenho é o fundo da cena. Para tirar, apague a cena inteira.', 'Apagar cena', () => apagarCena(s.cena)); if (e.tipo === 'foto') return recado('A foto é o fundo da cena. Você pode trocar por outra.', 'Trocar foto', () => abrirFotos(s.cena, s.id)); const id = s.id, cid = s.cena; Ed.sel = null; mudar('Apagou um elemento', x => { const c = porId(x.cenas, cid); c.els = c.els.filter(k => k.id !== id); }); recado('Elemento apagado.', 'Desfazer', desfazer);
}
function moverCena(id, para) { const v = V(), de = v.cenas.findIndex(c => c.id === id); para = lim(para, 0, v.cenas.length - 1); if (de === para) return; const vista = Ed.sel?.cena === id || cenaEm(v, Tocador.t)?.c.id; mudar(`Mudou a cena ${de + 1} para a posição ${para + 1}`, x => { const [c] = x.cenas.splice(de, 1); x.cenas.splice(para, 0, c); }); if (vista) mostrarCena(vista === true ? id : vista); }
function popNovaCena(anc) { const v = V(), n = el('div'); n.append(el('h3', '', 'Que tipo de cena?')); const poe = q => { fecharPop(false); const a = cenaSel(); mudar('Colocou uma cena nova', x => { if (ehAnim(q.cena)) { garantirElenco(x); Refazer.nova(x, q.cena); } const p = a ? x.cenas.findIndex(c => c.id === a.id) + 1 : x.cenas.length; x.cenas.splice(p, 0, q.cena); x.clipes.push(...q.clipes); }); Ed.sel = { tipo: 'cena', id: q.cena.id, cena: q.cena.id }; Ed.aba = 'cena'; mostrarCena(q.cena.id); painel(); marcarSel(); if (ehAnim(q.cena)) recado('Cena colocada. O desenho dela está sendo feito.', 'Desfazer', desfazer); };
  const ga = el('div', 'tipos'); IDEIAS_CENA.forEach((d, k) => { const w = { ...v, elenco: v.elenco || elencoDe(['joao', 'cida']) }, q = novaCenaAnim(v, k), b = el('button', 'tipo'), c = el('canvas'); c.width = 256; c.height = Math.round(256 / porId(FORMATOS, v.formato).prop); const z = versaoDe({ ...w, clipes: [...v.clipes, ...q.clipes] }, q.cena), p = () => desenharAnim(c.getContext('2d'), z, 1, { mini: true, refaz: p }); p(); b.append(c, el('b', '', d.nome)); b.onclick = () => poe(q); ga.append(b); });
  const g = el('div', 'tipos'), ta = el('h4', '', 'História animada'), tf = el('h4', '', 'Imagens reais'); TIPOS_CENA.forEach((t, i) => { const q = novaCena(v, t.id), b = el('button', 'tipo'); b.append(miniatura({ ...v, clipes: [...v.clipes, ...q.clipes] }, q.cena), el('b', '', t.nome)); b.onclick = () => poe(q); g.append(b); }); n.append(...(v.tipo === 'historia' ? [ta, ga, tf, g] : [tf, g, ta, ga])); abrirPop(anc, n, { lado: 'cima', cls: 'pop-tipos f-' + v.formato, rotulo: 'Nova cena' }); }
function novoTexto() { const c = cenaSel(), id = uid(); mudar('Colocou um texto', v => { porId(v.cenas, c.id).els.push({ id, tipo: 'texto', papel: 'frase', texto: 'Novo texto', tam: 0.8, cor: null, entra: 'aparece', at: 0.3, x: 8, y: 12 }); }); selecionar({ tipo: 'el', cena: c.id, id }); editarTexto(id); }

/* ---------- edição direto na prévia ---------- */
const noDe = id => $(`#caixa [data-el="${id}"]`);
function posAtual(n) { const p = $('#caixa .palco').getBoundingClientRect(), r = n.getBoundingClientRect(); return { x: (r.left - p.left) / p.width * 100, y: (r.top - p.top) / p.height * 100, w: r.width / p.width * 100, h: r.height / p.height * 100 }; }
function posSel() {
  const s = $('#sel'), b = $('#barra-el'); if (!s) return; const e = elSel(), n = e && !Tocador.tocando && noDe(e.id);
  if (!n) { s.hidden = b.hidden = true; return; }
  const vr = $('#visor').getBoundingClientRect(), pr = $('#caixa').getBoundingClientRect(), r0 = (fundo(e) ? n.querySelector('.quadro') : n).getBoundingClientRect();
  const r = { l: Math.max(r0.left, pr.left), t: Math.max(r0.top, pr.top), r: Math.min(r0.right, pr.right), b: Math.min(r0.bottom, pr.bottom) }; s.hidden = false; s.className = e.tipo;
  Object.assign(s.style, { left: r.l - vr.left - 3 + 'px', top: r.t - vr.top - 3 + 'px', width: r.r - r.l + 6 + 'px', height: r.b - r.t + 6 + 'px' });
  if (b.dataset.de !== marcaBarra(e)) { b.dataset.de = marcaBarra(e); barraEl(b, e); } b.hidden = false; const bw = b.offsetWidth, bh = b.offsetHeight; let y = r.t - vr.top - bh - 12; if (fundo(e)) y = r.t - vr.top + 10; else if (y < 6) y = r.b - vr.top + 12; if (y + bh > vr.height - 6) y = Math.max(6, r.t - vr.top - bh - 12);
  b.style.left = lim((r.l + r.r) / 2 - vr.left - bw / 2, 6, Math.max(6, vr.width - bw - 6)) + 'px'; b.style.top = y + 'px';
}
const marcaBarra = e => JSON.stringify([V().id, e, falaDaCena(V(), Ed.sel.cena)?.texto]);
function rotuloPreso(e, k = 0) { const p = e.presos?.[k]; return p ? `diz “${esc(p.palavra)}”` : 'no começo'; }
function barraEl(b, e) {
  b.replaceChildren(); const bt = (i, t, fn, txt) => { const x = el('button', 'be' + (txt ? ' com-txt' : ''), (i ? ico(i, 18) : '') + (txt ? `<span>${txt}</span>` : '')); x.title = t; x.setAttribute('aria-label', txt ? `${t}: ${x.textContent}` : t); x.onclick = () => fn(x); b.append(x); return x; };
  if (e.tipo === 'anim') return barraAnim(bt, e, Ed.sel.cena);
  if (e.tipo === 'foto') { bt('foto', 'Trocar foto', () => abrirFotos(Ed.sel.cena, e.id), 'Trocar foto'); bt('menos', 'Afastar a foto', () => mudarEl('Afastou a foto', x => { x.zoom = arred(Math.max(1, (x.zoom || 1) - 0.12)); }, 'zoom')); bt('mais', 'Aproximar a foto', () => mudarEl('Aproximou a foto', x => { x.zoom = arred(Math.min(2.6, (x.zoom || 1) + 0.12)); }, 'zoom')); return; }
  if (e.tipo === 'texto') bt('lapis', 'Editar o texto', () => editarTexto(e.id));
  bt('', 'Diminuir', () => mudarEl('Diminuiu', x => { x.tam = arred(Math.max(0.35, x.tam * 0.9)); }, 'tam'), '<small>A</small>'); bt('', 'Aumentar', () => mudarEl('Aumentou', x => { x.tam = arred(Math.min(3, x.tam * 1.1)); }, 'tam'), '<big>A</big>');
  bt('', 'Cor', x => popCor(x, e), `<i class="gota-cor" style="background:${e.cor || 'linear-gradient(135deg,#fff 50%,#1c2321 50%)'}"></i>`);
  if (falaDaCena(V(), Ed.sel.cena)) { const conf = (e.presos || []).some(p => p?.conferir); const x = bt('pino', 'Quando aparece', z => popPalavra(z, e), e.itens ? (e.presos?.some(Boolean) ? 'com a voz' : 'no começo') : rotuloPreso(e)); x.setAttribute('aria-haspopup', 'dialog'); if (conf) x.classList.add('conferir'); }
  bt('lixo', 'Apagar', apagarSel);
}
function popCor(anc, e) { const g = el('div', 'cores'); coresEm(g, e); abrirPop(anc, g, { rotulo: 'Cor' }); }
function coresEm(g, e) {
  const poe = c => mudarEl('Mudou a cor', x => { x.cor = c; }, 'cor'); CORES.forEach(c => { const b = el('button', 'cor' + (e.cor === c ? ' on' : '')); b.style.background = c; b.setAttribute('aria-label', 'Cor ' + c); b.onclick = () => { poe(c); $$('.cor', g).forEach(z => z.classList.toggle('on', z === b)); }; g.append(b); });
  const l = el('label', 'cor livre', '<input type="color" aria-label="Escolher outra cor">'), i = $('input', l); i.value = /^#[0-9a-f]{6}$/i.test(e.cor || '') ? e.cor : '#ffffff'; i.oninput = () => poe(i.value); g.append(l);
  if (e.tipo !== 'persona') { const b = el('button', 'bt-texto', 'Cor do estilo'); b.onclick = () => poe(null); g.append(b); }
}
function editarTexto(id, alvo) {
  Tocador.parar(); const n = noDe(id); if (!n) return; const c = porId(V().cenas, Ed.sel.cena), e = porId(c.els, id), t = alvo && n.contains(alvo) && alvo.closest('[data-campo]') || n.querySelector('[data-campo]'); if (!t || t.isContentEditable) return;
  const it = Ed.palco.refs.itens.find(x => x.e.id === id), campo = t.dataset.campo; it.edita = true; const orig = campo.split('.').reduce((a, k) => a[k], e); t.textContent = orig; t.contentEditable = 'plaintext-only'; t.classList.add('editando'); $('#barra-el').classList.add('some'); t.focus(); getSelection().selectAllChildren(t); Tocador.avisar(); let feito = false;
  const fim = ok => { if (feito) return; feito = true; const novo = t.textContent.replace(/\s+$/, ''); t.contentEditable = 'false'; t.classList.remove('editando'); it.edita = false; $('#barra-el')?.classList.remove('some'); if (ok && novo !== orig) gravarTexto(c.id, id, campo, novo); else { t.textContent = orig; Tocador.avisar(); } };
  t.onblur = () => fim(true); t.oninput = posSel; t.onkeydown = k => { k.stopPropagation(); if (k.key === 'Enter' && !k.shiftKey) { k.preventDefault(); t.blur(); } if (k.key === 'Escape') { fim(false); $('#tela').focus({ preventScroll: true }); } };
}
function gravarTexto(cena, id, campo, novo) { let r; const e = porId(porId(V().cenas, cena).els, id), f = e.papel === 'balao' && V().clipes.find(k => k.cena === cena && k.trilha === 'fala'); mudar('Mudou o texto', v => { if (f && novo.trim()) r = trocarFala(v, f.id, novo); else porCampo(porId(porId(v.cenas, cena).els, id), campo, novo); }); if (f) recado('O personagem agora fala o texto novo.'); return r; }

function palcoEventos() {
  const cx = $('#caixa'), v0 = $('#visor');
  v0.onpointerdown = ev => {
    if (ev.button || ev.target.isContentEditable || ev.target.closest('#barra-el')) return; const alca = ev.target.closest('.al'), n = alca ? noDe(Ed.sel.id) : ev.target.closest('.pc');
    if (!n) { if (!ev.target.closest('#sel')) selecionar(null); return; } if (document.activeElement?.isContentEditable) document.activeElement.blur();
    const v = V(), k = cenaEm(v, Tocador.t), id = n.dataset.el, ja = Ed.sel?.tipo === 'el' && Ed.sel.id === id; if (Tocador.tocando) Tocador.parar(); const e = porId(k.c.els, id); if (!e) return;
    const pal = $('#caixa .palco').getBoundingClientRect(), p0 = posAtual(n), x0 = ev.clientX, y0 = ev.clientY, tam0 = e.tam, alvo = ev.target; let mexeu = false, ult = {}; v0.setPointerCapture(ev.pointerId);
    v0.onpointermove = q => {
      if (e.tipo === 'anim') return; const dx = q.clientX - x0, dy = q.clientY - y0; if (!mexeu && Math.hypot(dx, dy) < 4) return; if (!mexeu) { mexeu = true; if (!ja) selecionar({ tipo: 'el', cena: k.c.id, id }, { ir: false }); $('#barra-el').classList.add('some'); }
      if (alca?.dataset.h === 'tam') { ult = { tam: arred(lim(tam0 * (1 + (dx + dy) / 260), 0.35, 3)) }; n.style.setProperty('--tam', ult.tam); }
      else if (alca) { ult = { w: arred(lim(p0.w + dx / pal.width * 100, 10, 100 - p0.x)) }; n.style.maxWidth = n.style.width = ult.w + '%'; }
      else if (e.tipo === 'foto') { ult = { px: arred(lim((e.px ?? 50) - dx / pal.width * 130, 0, 100)), py: arred(lim((e.py ?? 50) - dy / pal.height * 130, 0, 100)) }; n.querySelector('img').style.objectPosition = `${ult.px}% ${ult.py}%`; }
      else { let x = p0.x + dx / pal.width * 100, y = p0.y + dy / pal.height * 100; const g = []; if (Math.abs(x + p0.w / 2 - 50) < 1.2) { x = 50 - p0.w / 2; g.push('v50'); } if (Math.abs(y + p0.h / 2 - 50) < 1.6) { y = 50 - p0.h / 2; g.push('h50'); } if (Math.abs(x - 6) < 1) { x = 6; g.push('v6'); } if (Math.abs(x + p0.w - 94) < 1) { x = 94 - p0.w; g.push('v94'); } ult = { x: arred(lim(x, -p0.w + 6, 94)), y: arred(lim(y, -p0.h + 6, 94)) }; n.style.left = ult.x + '%'; n.style.top = ult.y + '%'; n.style.bottom = 'auto'; guias(g); }
      posSel();
    };
    v0.onpointerup = v0.onpointercancel = () => {
      v0.onpointermove = v0.onpointerup = v0.onpointercancel = null; guias([]); $('#barra-el').classList.remove('some');
      if (mexeu) return mudarEl(alca ? 'Mudou o tamanho' : e.tipo === 'foto' ? 'Reposicionou a foto' : 'Moveu na tela', x => Object.assign(x, ult));
      if (ja && !alca && !fundo(e)) editarTexto(id, alvo); else if (!alca) selecionar({ tipo: 'el', cena: k.c.id, id });
    };
  };
  const guias = g => { const p = $('#caixa').getBoundingClientRect(), r = v0.getBoundingClientRect(); $('#guias').innerHTML = g.map(x => { const n = +x.slice(1); return x[0] === 'v' ? `<i style="left:${p.left - r.left + p.width * n / 100}px;top:${p.top - r.top}px;height:${p.height}px;width:1px"></i>` : `<i style="top:${p.top - r.top + p.height * n / 100}px;left:${p.left - r.left}px;width:${p.width}px;height:1px"></i>`; }).join(''); };
}

/* ---------- prender a uma palavra ---------- */
function palavrasEm(caixa, e, k = 0, aoTrocar) {
  if (!e) return fecharPop(false); const sel0 = Ed.sel, volta = () => { if (!elSel()) Ed.sel = sel0; return !!elSel(); }; /* tocar o trecho pode passar para a cena seguinte e soltar a seleção */
  const v = V(), cid = Ed.sel.cena, cl = e.presos?.[k] ? porId(v.clipes, e.presos[k].clipe) : falaDaCena(v, cid); caixa.replaceChildren(); if (!cl) { caixa.append(el('p', 'dica', 'Esta cena não tem fala.')); return; }
  const anim = e.tipo === 'anim'; if (anim) caixa.append(el('p', 'pal-acao', esc(nomeAcao(e.itens[k])))); else if (e.itens) { const g = seletor(e.itens.map((_, i) => ({ id: i, nome: nomeDoElemento(e, i) })), k, i => { volta(); palavrasEm(caixa, elSel(), i, aoTrocar); }, 'Qual parte'); g.classList.add('partes'); caixa.append(g); }
  const p = e.presos?.[k], pega = (i, cl_ = cl) => {
    if (!volta()) return fecharPop(false); const cl = cl_; mudarEl(i == null ? 'Soltou da palavra' : `Prendeu à palavra “${limpaPalavra(palavras(cl)[i].p)}”`, (x, w) => { const n = x.itens ? x.itens.length : 1; x.presos = Array.from({ length: n }, (_, z) => x.presos?.[z] || null); x.presos[k] = i == null ? null : prender(porId(w.clipes, cl.id), i); if (i == null && !x.itens) x.at = 0.2; });
    if (!volta()) return fecharPop(false); const w = V(), at = i == null ? 0 : instantePreso(w, elSel().presos[k]), t = inicios(w)[cid] + at; palavrasEm(caixa, elSel(), k, aoTrocar); aoTrocar?.(); Tocador.parar(); Tocador.t = Math.max(inicios(w)[cid], t - 0.9); Tocador.tocar({ ate: Math.min(t + 1.4, Tocador.total) });
  };
  if (p?.conferir) { const a = el('div', 'aviso-preso', `<p>A palavra “${esc(p.conferir)}” saiu da fala. Coloquei em “${esc(p.palavra)}”. Está bom?</p>`), b = el('button', 'bt pq', 'Está bom'); b.onclick = () => { if (!volta()) return fecharPop(false); mudarEl('Conferiu a sincronia', x => { delete x.presos[k].conferir; }); palavrasEm(caixa, elSel(), k, aoTrocar); aoTrocar?.(); }; a.append(b); caixa.append(a); }
  caixa.append(el('p', 'dica', 'Clique na palavra. Quando a voz disser, ' + (anim ? 'isso acontece.' : 'ele aparece.')));
  (anim ? falasDaCena(v, cid) : [cl]).forEach((cl, _, l) => { if (l.length > 1) caixa.append(el('small', '', cl.quem ? esc(quemFala(v, cl)) : 'Narração')); const aqui = p?.clipe === cl.id; const f = el('div', 'frase-pal'); palavras(cl).forEach((w, i) => { const b = el('button', aqui && p.i === i ? 'on' + (p.conferir ? ' conferir' : '') : '', esc(w.p)); b.setAttribute('aria-pressed', aqui && p.i === i); if (aqui && p.i === i) b.dataset.foco = 1; b.onclick = () => pega(i, cl); f.append(b); }); caixa.append(f); });
  const s = el('button', 'bt-texto', p ? `Soltar: ${anim ? 'acontece' : 'aparece'} no começo da cena` : `Agora ${anim ? 'acontece' : 'aparece'} no começo da cena`); s.disabled = !p; s.onclick = () => pega(null); caixa.append(s);
}
function popPalavra(anc, e, k = 0) { const n = el('div'), c = el('div'); n.append(el('h3', '', e.tipo === 'anim' ? 'Em que palavra acontece?' : 'Quando aparece?'), c); palavrasEm(c, e, k, () => { if (Ed.aba === 'cena') painel(); }); const p = abrirPop(anc, n, { cls: 'pop-pal', rotulo: 'Quando aparece' }); return p; }

/* ---------- tira de cenas (modo simples) ---------- */
function nomeCena(c) { const t = c.els.find(e => ['titulo', 'frase', 'numero', 'topico', 'balao'].includes(e.papel)); return t ? t.texto : c.nome || 'Cena sem texto'; }
function tira(b) {
  const v = V(), rol = $('.tira', b)?.scrollLeft || 0, t = el('div', `tira f-${v.formato}`); t.setAttribute('role', 'list'); t.setAttribute('aria-label', 'Cenas');
  v.cenas.forEach((c, i) => {
    const d = el('button', 'tc'); d.dataset.id = c.id; d.setAttribute('role', 'listitem'); d.setAttribute('aria-label', `Cena ${i + 1}: ${nomeCena(c)}, ${segundos(c.dur)}`); d.title = 'Arraste para mudar a ordem';
    const conf = c.els.some(e => (e.presos || []).some(p => p?.conferir)); const q = el('span', 't-quadro'); q.append(miniaturaGuardada(v, c, 'tira')); d.append(q, el('span', 't-info', `<b>${i + 1}</b><span>${segundos(c.dur)}</span>${conf ? `<em title="Sincronia para conferir">${ico('pino', 14)}</em>` : ''}${Ed.recente?.cenas.has(c.id) ? '<em class="ia">IA</em>' : ''}`), el('i', 't-prog'));
    d.onclick = () => { if (d.dataset.arr) return; Tocador.parar(); Ed.sel = { tipo: 'cena', id: c.id, cena: c.id }; Ed.aba = 'cena'; Ed.sub = null; mostrarCena(c.id); painel(); marcarSel(); };
    d.onkeydown = e => { if (/^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); const s = e.key === 'ArrowLeft' ? -1 : 1; if (e.altKey) { moverCena(c.id, i + s); $(`.tc[data-id="${c.id}"]`)?.focus(); } else $$('.tc')[i + s]?.focus(); } }; t.append(d);
  });
  const n = el('button', 't-nova', ico('mais', 22) + '<span>Nova cena</span>'); n.setAttribute('aria-haspopup', 'dialog'); n.onclick = () => popNovaCena(n); t.append(n); b.replaceChildren(t); t.scrollLeft = rol; arrastarOrdem(t, '.tc');
}
/* arrastar para mudar a ordem: só transformações enquanto arrasta */
function arrastarOrdem(caixa, sel, escuta = x => x.target.closest(sel)) {
  caixa.addEventListener('pointerdown', ev => {
    if (ev.button || ev.target.closest('.apara')) return; const d = escuta(ev); if (!d) return; const x0 = ev.clientX, its = $$(sel, caixa), de = its.indexOf(d), rs = its.map(i => ({ l: i.offsetLeft, w: i.offsetWidth })); let on = false, para = de; const s0 = caixa.closest('.l-rola,.tira')?.scrollLeft || 0, rola = caixa.closest('.l-rola') || caixa;
    const mv = e => { const dx = e.clientX - x0 + rola.scrollLeft - s0; if (!on && Math.abs(dx) < 6) return; if (!on) { on = true; d.setPointerCapture(ev.pointerId); caixa.classList.add('arrastando'); d.classList.add('na-mao'); d.dataset.arr = 1; }
      d.style.transform = `translateX(${dx}px)`; const meio = rs[de].l + rs[de].w / 2 + dx; para = 0; rs.forEach((r, i) => { if (i !== de && meio > r.l + r.w / 2) para++; }); const passo = rs[de].w + (rs[1] ? Math.max(0, rs[1].l - rs[0].l - rs[0].w) : 0); its.forEach((n, i) => { if (i !== de) n.style.transform = i > de && i <= para ? `translateX(${-passo}px)` : i < de && i >= para ? `translateX(${passo}px)` : ''; }); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); caixa.classList.remove('arrastando'); if (!on) return; its.forEach(n => { n.style.transform = ''; n.classList.remove('na-mao'); }); setTimeout(() => delete d.dataset.arr, 0); moverCena(d.dataset.id, para); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}

/* ================= PAINEL AO LADO ================= */
const ABAS = [['cena', 'Cena', 'cena'], ['elenco', 'Elenco', 'elenco'], ['sons', 'Sons', 'som'], ['visual', 'Visual', 'paleta'], ['ia', 'Pedir à IA', 'conversa']];
function painel() {
  const l = $('#lado'); if (!l) return; if (Ed.conf) { painelConferir(l); return; } const abas = ABAS.filter(a => a[0] !== 'elenco' || V().elenco); if (!abas.some(a => a[0] === Ed.aba)) Ed.aba = 'cena'; const rol = $('.lado-rola', l)?.scrollTop || 0, ch = Ed.aba + (Ed.sub?.tipo || '') + (Ed.sel?.id || Ed.cenaVista);
  l.innerHTML = `<div class="abas" role="tablist">${abas.map(([i, n, c]) => `<button role="tab" data-aba="${i}" aria-selected="${Ed.lado && Ed.aba === i}" class="${Ed.lado && Ed.aba === i ? 'on' : ''}">${ico(c, 20)}<span>${n}</span></button>`).join('')}<button class="fecha-lado" aria-label="${Ed.lado ? 'Esconder painel' : 'Mostrar painel'}" title="${Ed.lado ? 'Esconder painel' : 'Mostrar painel'}">${ico(Ed.lado ? 'seta' : 'volta', 18)}</button></div><div class="lado-rola"></div>`;
  $$('[data-aba]', l).forEach(b => b.onclick = () => { Ed.aba = b.dataset.aba; Ed.sub = null; Ed.ultima = null; if (!Ed.lado) alternarLado(true); else painel(); $(`[data-aba=${Ed.aba}]`)?.focus(); }); $('.fecha-lado', l).onclick = () => alternarLado(); if (!Ed.lado) return;
  const c = $('.lado-rola', l); if (Ed.ultima && Ed.aba !== 'ia') c.append(cartaoMudanca(Ed.ultima, true)); ({ cena: pCena, elenco: pElenco, sons: pSons, visual: pVisual, ia: pIA })[Ed.aba](c); if (Ed.chPainel === ch && Ed.aba !== 'ia') c.scrollTop = rol; Ed.chPainel = ch;
}
const bloco = (t, cls = '') => { const b = el('section', 'bloco ' + cls); if (t) b.append(el('h3', '', t)); return b; };
function faixa(rot, val, min, max, passo, fn, mostra) { const l = el('label', 'faixa', `<span>${rot}</span><input type="range" min="${min}" max="${max}" step="${passo}" value="${val}"><output>${mostra(val)}</output>`), i = $('input', l), p = () => i.style.setProperty('--p', (i.value - min) / (max - min) * 100 + '%'); p(); i.oninput = () => { p(); $('output', l).textContent = mostra(+i.value); fn(+i.value); }; return l; }
function escolha(rot, ops, val, fn) { const l = el('label', 'escolha', `<span>${rot}</span>`), s = el('select'); ops.forEach(o => { const x = el('option', '', esc(o.nome)); x.value = o.id; if (o.id === val) x.selected = true; s.append(x); }); s.onchange = () => fn(s.value); l.append(s); return l; }
const vozOps = () => VOZES.map(z => ({ id: z.id, nome: `${z.nome}, ${z.jeito.replace('voz de ', '')}` }));

function pCena(c) {
  const v = V(); if (Ed.sub?.tipo === 'fotos') return pFotos(c); const e = elSel(), k = clipeSel(); if (k) return pClipe(c, k); if (e && e.tipo !== 'anim') return pElemento(c, e); const z = cenaSel(); if (!z) { c.append(el('p', 'dica', 'Nenhuma cena.')); return; } if (ehAnim(z)) return pCenaAnim(c, z); const i = v.cenas.indexOf(z), foto = z.els.find(x => x.tipo === 'foto');
  c.append(el('h2', 'pa-tit', `Cena ${i + 1} <small>de ${v.cenas.length}</small>`)); v.clipes.filter(x => x.cena === z.id && (x.trilha === 'narr' || x.trilha === 'fala')).forEach(cl => c.append(blocoFala(cl)));
  sugestoes(c, sugCena(v, z), ' para a cena'); if (!falaDaCena(v, z.id)) { const b = bloco('O que é falado'), n = el('button', 'bt', ico('micro', 18) + 'Colocar narração'); n.onclick = () => { mudar('Colocou narração', x => { const nat = duracaoFala('Escreva aqui o que a voz vai dizer.', x.voz); x.clipes.push({ id: uid(), trilha: 'narr', cena: z.id, ini: 0.3, a: 0, dur: nat, nat, texto: 'Escreva aqui o que a voz vai dizer.', voz: null, vol: 1 }); const q = porId(x.cenas, z.id); q.dur = Math.max(q.dur, arred(nat + 0.7, 10)); }); painel(); $('#lado textarea')?.select(); }; b.append(n); c.append(b); }
  if (foto) { const f = FOTOS[foto.foto], b = bloco('Foto'), q = el('div', 'p-foto', `<img src="${f.mini}" alt=""><span><b>${esc(f.titulo)}</b><small>${esc(f.autor)}</small><small>${selo(f)}</small></span>`), t = el('button', 'bt', 'Trocar'); t.onclick = () => abrirFotos(z.id, foto.id); q.append(t); b.append(q); c.append(b); }
  const a = bloco('Movimento'); a.append(escolha('Entrada', PASSAGENS, z.passa, x => { mudar('Mudou a entrada da cena', w => { porId(w.cenas, z.id).passa = x; }); Tocador.t = Math.max(0, inicios(V())[z.id] - 0.6); Tocador.tocar({ ate: Math.min(inicios(V())[z.id] + 1.2, Tocador.total) }); }), escolha('No ar', ARES, z.ar, x => mudar('Mudou o efeito no ar', w => { porId(w.cenas, z.id).ar = x; })), faixa('Duração', z.dur, 1, 15, 0.1, x => mudar('Mudou a duração da cena', w => { porId(w.cenas, z.id).dur = x; }, { junta: 'dur' + z.id }), segundos)); c.append(a);
  const g = el('div', 'p-acoes'), bt = (ic, t, fn) => { const b = el('button', 'bt-lista', ico(ic, 18) + t); b.onclick = fn; g.append(b); }; bt('texto', 'Colocar texto', novoTexto); bt('copiar', 'Duplicar cena', () => duplicarCena(z.id)); bt('tesoura', 'Dividir na agulha', () => { const s = Ed.sel; Ed.sel = null; dividir(); Ed.sel = s; }); bt('lixo', 'Apagar cena', () => apagarCena(z.id)); c.append(g);
}
/* texto falado: mudar aqui grava a voz de novo e puxa junto o que está preso */
function blocoFala(cl) {
  const v = V(), fala = cl.trilha === 'fala', b = bloco(fala ? `${esc(quemFala(v, cl))} fala` : 'O que é falado', 'b-fala'), t = el('textarea'); t.value = cl.texto; t.rows = 3; t.setAttribute('aria-label', 'Texto falado'); const lin = el('div', 'fala-ac'), res = el('div', 'fala-res');
  const ouvir = botaoOuvir('Ouvir esta fala', f => Som.provarFala('t' + cl.id, t.value, vozDoClipe(v, cl), f)); const sel = el('select'); sel.setAttribute('aria-label', 'Voz desta cena'); vozOps().forEach(o => { const x = el('option', '', esc(o.nome)); x.value = o.id; x.selected = o.id === vozDoClipe(v, cl); sel.append(x); });
  const gr = el('button', 'bt bt-1 pq', 'Gravar esta fala'); gr.hidden = true; lin.append(ouvir, sel); b.append(t, lin, gr, res); t.oninput = () => { gr.hidden = t.value.trim() === cl.texto || !t.value.trim(); };
  const grava = () => { const x = t.value.trim(); if (!x || x === cl.texto || gr.dataset.f) return; gr.dataset.f = 1; gr.disabled = true; gr.textContent = 'Gravando a voz…'; t.readOnly = true; const id = cl.id; setTimeout(() => { if (App.tela !== 'editor' || !porId(V().clipes, id)) return; const r = mudar('Trocou a fala', w => trocarFala(w, id, x)); aposVoz(id, r); }, 700); };
  gr.onpointerdown = e => e.preventDefault(); gr.onclick = grava; t.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); grava(); } if (e.key === 'Escape') { t.value = cl.texto; gr.hidden = true; $('#tela').focus({ preventScroll: true }); } }; t.onblur = () => setTimeout(() => { if (document.activeElement !== gr) grava(); }, 0);
  sel.onchange = () => { mudar('Trocou a voz da cena', w => trocarVoz(w, [cl.id], sel.value)); const n = presosDa(V(), cl.id).length; aposVoz(cl.id, { seguiram: n, conferir: 0 }); };
  sugestoes(b, sugFala(v, cl), ' para a fala'); const r = Ed.voz?.id === cl.id ? Ed.voz.r : null, conf = presosDa(v, cl.id).filter(x => x.p.conferir);
  if (r && r.seguiram) res.append(el('p', 'segue', `${ico('pino', 16)}${r.seguiram === 1 ? '1 elemento acompanhou' : r.seguiram + ' elementos acompanharam'} a nova voz`));
  conf.forEach(({ cena, e, k, p }) => { const x = el('button', 'conferir-bt', `${ico('pino', 16)}<span>Confira “${esc(nomeDoElemento(e, k))}”: a palavra “${esc(p.conferir)}” saiu da fala</span>`); x.onclick = () => { selecionar({ tipo: 'el', cena: cena.id, id: e.id }); }; res.append(x); });
  if (Ed.completa && !conf.length && !r) { const n = presosDa(v, cl.id); if (n.length) res.append(el('p', 'dica', `${n.length === 1 ? '1 elemento preso' : n.length + ' elementos presos'} a palavras desta fala`)); }
  return b;
}
function aposVoz(id, r) { Ed.voz = { id, r }; clearTimeout(aposVoz.h); aposVoz.h = setTimeout(() => { Ed.voz = null; $$('.pino').forEach(p => p.classList.remove('novo')); }, 9000); painel(); base(); $$(`.pino[data-clipe="${id}"]`).forEach(p => p.classList.add('novo')); const v = V(), c = porId(v.clipes, id), t = iniClipe(c, inicios(v)); Tocador.parar(); Tocador.t = Math.max(0, t - 0.2); Tocador.tocar({ ate: Math.min(t + c.dur + 0.3, Tocador.total) }); if (r?.conferir) recado(`${r.conferir === 1 ? 'Um elemento ficou' : r.conferir + ' elementos ficaram'} sem a palavra. Confira no painel.`); }

function pElemento(c, e) {
  const s = Ed.sel, nome = { foto: 'Foto', texto: e.papel === 'balao' ? 'Fala do personagem' : 'Texto', passos: 'Três passos', comparar: 'Comparação', persona: 'Personagem' }[e.tipo], h = el('div', 'p-volta'), x = el('button', 'bt-texto', ico('volta', 18) + 'Cena inteira'); x.onclick = () => selecionar({ tipo: 'cena', id: s.cena, cena: s.cena }); h.append(x); c.append(h, el('h2', 'pa-tit', nome)); if (e.tipo !== 'foto') sugestoes(c, sugElemento(V(), porId(V().cenas, s.cena), e));
  if (e.tipo === 'foto') { const f = FOTOS[e.foto], b = bloco(''); b.append(el('div', 'p-foto grande', `<img src="${f.mini}" alt=""><span><b>${esc(f.titulo)}</b><small>${esc(f.autor)}</small><small>${selo(f)}</small></span>`)); const t = el('button', 'bt', ico('foto', 18) + 'Trocar foto'); t.onclick = () => abrirFotos(s.cena, e.id); b.append(t, faixa('Aproximar', e.zoom || 1, 1, 2.6, 0.02, z => mudarEl('Aproximou a foto', q => { q.zoom = z; }, 'zoom'), z => Math.round(z * 100) + '%'), escolha('Câmera', [{ id: 'aproxima', nome: 'Aproxima devagar' }, { id: 'afasta', nome: 'Afasta devagar' }, { id: 'direita', nome: 'Anda para a direita' }, { id: 'esquerda', nome: 'Anda para a esquerda' }, { id: 'parada', nome: 'Parada' }], e.camera, z => mudarEl('Mudou a câmera', q => { q.camera = z; }))); b.append(el('p', 'dica', 'Arraste a foto na prévia para escolher o pedaço que aparece.')); c.append(b); return; }
  const b = bloco('');
  if (e.tipo === 'texto') { const t = el('textarea'); t.rows = 2; t.value = e.texto; t.setAttribute('aria-label', 'Texto na tela'); const cena = s.cena; t.onchange = () => gravarTexto(cena, e.id, 'texto', t.value); t.onkeydown = k => { if (k.key === 'Enter' && !k.shiftKey) { k.preventDefault(); t.blur(); } }; b.append(t); }
  if (e.itens) e.itens.forEach((it, i) => { const l = el('div', 'linha-it'); const cp = (cam, val, rot, tp = 'text') => { const n = el('input'); n.type = tp; n.value = val; n.setAttribute('aria-label', rot); n.onchange = () => mudarEl('Mudou o texto', q => porCampo(q, cam, tp === 'number' ? Math.max(0, +n.value || 0) : n.value)); l.append(n); }; if (e.tipo === 'passos') cp('itens.' + i, it, 'Passo ' + (i + 1)); else { cp(`itens.${i}.r`, it.r, 'Nome da barra'); cp(`itens.${i}.x`, it.x, 'Texto do valor'); cp(`itens.${i}.v`, it.v, 'Tamanho da barra', 'number'); } b.append(l); });
  b.append(faixa('Tamanho', e.tam, 0.35, 3, 0.05, z => mudarEl('Mudou o tamanho', q => { q.tam = z; }, 'tam'), z => Math.round(z * 100) + '%')); const g = el('div', 'cores'); coresEm(g, e); b.append(g);
  if (e.tipo === 'texto' && e.papel !== 'balao') { const l = el('label', 'marca-op', `<input type="checkbox" ${e.fundo ? 'checked' : ''}> Faixa atrás do texto`); $('input', l).onchange = q => mudarEl('Mudou a faixa do texto', z => { z.fundo = q.target.checked; }); b.append(l); }
  if (e.tipo === 'persona') { const cl = V().clipes.find(q => q.cena === s.cena && q.trilha === 'fala'); if (cl) c.append(b, blocoFala(cl)); else c.append(b); } else c.append(b);
  const q = bloco('Quando aparece'), pal = el('div'); q.append(pal); palavrasEm(pal, e, Math.max(0, (e.presos || []).findIndex(p => p?.conferir))); if (e.tipo === 'texto') q.append(escolha('Jeito de entrar', e.papel === 'numero' ? [{ id: 'conta', nome: 'Conta até o número' }, ...ENTRADAS] : ENTRADAS, e.entra, z => { mudarEl('Mudou a entrada do texto', w => { w.entra = z; }); const w = V(), t = inicios(w)[s.cena] + (instantePreso(w, elSel().presos?.[0]) ?? e.at ?? 0); Tocador.t = Math.max(0, t - 0.4); Tocador.tocar({ ate: Math.min(t + 1.8, Tocador.total) }); })); c.append(q);
  const d = el('button', 'bt-lista', ico('lixo', 18) + 'Apagar'); d.onclick = apagarSel; c.append(d);
}
function pClipe(c, k) {
  const v = V(), h = el('div', 'p-volta'), x = el('button', 'bt-texto', ico('volta', 18) + 'Cena inteira'); x.onclick = () => selecionar(k.cena ? { tipo: 'cena', id: k.cena, cena: k.cena } : null); h.append(x); c.append(h, el('h2', 'pa-tit', { narr: 'Narração', fala: 'Fala do personagem', efeito: 'Efeito sonoro', musica: 'Música' }[k.trilha]));
  if (k.texto != null) c.append(blocoFala(k)); const b = bloco('');
  if (k.trilha === 'efeito') { const o = botaoOuvir('Ouvir', f => Som.provarEfeito(clipeSel().som, f)); const l = el('div', 'fala-ac'); l.append(o, escolha('Som', EFEITOS, k.som, z => { mudar('Trocou o efeito', w => { const q = porId(w.clipes, k.id), d = porId(EFEITOS, z).dur; Object.assign(q, { som: z, nat: d, dur: d, a: 0 }); }); Som.provarEfeito(z); painel(); })); b.append(l); if (k.preso) { b.append(el('p', 'segue', `${ico('pino', 16)}Toca quando a voz diz “${esc(k.preso.palavra)}”`)); const s = el('button', 'bt-texto', 'Soltar da palavra'); s.onclick = () => mudar('Soltou o efeito', w => { porId(w.clipes, k.id).preso = null; }); b.append(s); } }
  if (k.trilha === 'musica') listaMusicas(b); else b.append(faixa('Volume', k.vol, 0, 1.5, 0.05, z => mudar('Mudou o volume', w => { porId(w.clipes, k.id).vol = z; }, { junta: 'vol' + k.id }), z => Math.round(z * 100) + '%')); c.append(b); const d = el('button', 'bt-lista', ico('lixo', 18) + 'Apagar este som'); d.onclick = apagarSel; c.append(d);
}

/* ---------- fotos ---------- */
const selo = f => `<i class="selo ${f.credito ? 'cr' : 'li'}">${f.minha ? 'Sua foto' : f.credito ? 'Pede crédito' : 'Uso livre'}</i>`;
function abrirFotos(cena, id) { Ed.aba = 'cena'; Ed.sub = { tipo: 'fotos', cena, el: id, q: Ed.sub?.q || '' }; Ed.sel = { tipo: 'el', cena, id }; if (!Ed.lado) alternarLado(true); else painel(); marcarSel(); posSel(); $('#f-q')?.focus({ preventScroll: true }); }
function pFotos(c) {
  const s = Ed.sub, v = V(), h = el('div', 'p-volta'), x = el('button', 'bt-texto', ico('volta', 18) + 'Voltar'); x.onclick = () => { Ed.sub = null; painel(); }; h.append(x); const b = el('label', 'busca', `${ico('lupa', 18)}<input type="text" id="f-q" placeholder="Procurar imagem real" aria-label="Procurar imagem real" value="${esc(s.q)}">`), g = el('div', 'fotos-grade'), up = el('label', 'bt sobe', `${ico('pasta', 18)}Usar foto do computador<input type="file" accept="image/*">`), info = el('p', 'dica');
  c.append(h, el('h2', 'pa-tit', 'Trocar foto')); const boas = fotosQueCombinam(v, s.cena, s.el); if (boas.length) { const d = bloco('IA: combinam com a fala', 'b-boas'), q = el('div', 'boas'); boas.forEach(f => { const w = el('button', 'boa', `<img src="${f.mini}" alt=""><span>${esc(f.titulo)}</span>`); w.onclick = () => aplicarIA({ rot: 'Trocou a foto', lista: [['Foto', `${FOTOS[atual()].titulo} → ${f.titulo}`]], faz: x => { Object.assign(porId(porId(x.cenas, s.cena).els, s.el), { foto: f.id, zoom: 1, px: 50, py: 50 }); }, cenas: [s.cena] }); q.append(w); }); d.append(q); c.append(d); } c.append(b, info, g, up);
  const atual = () => porId(porId(V().cenas, s.cena).els, s.el).foto;
  const lista = () => { const q = soFrase(s.q).trim(), ps = q.split(/\s+/).filter(z => z.length > 1); let l = FOTOS_LISTA; if (ps.length) l = l.filter(f => ps.some(p => soFrase([f.titulo, f.autor, f.tags, porId(NICHOS, f.nicho)?.nome].join(' ')).includes(p.slice(0, 6)))); else l = [...l].sort((a, z) => (z.nicho === v.nicho) - (a.nicho === v.nicho));
    info.textContent = l.length ? `${plural(l.length, 'imagem', 'imagens')}. Clique para ver no vídeo.` : `Nada para “${s.q}” entre as fotos deste protótipo. Tente mar, café, céu ou Roma.`; const at = atual();
    g.replaceChildren(...l.map(f => { const d = el('button', 'foto-op' + (f.id === at ? ' on' : ''), `<img src="${f.mini}" alt="" loading="lazy"><b>${esc(f.titulo)}</b><small>${esc(f.autor)}</small><small>${selo(f)} ${esc(f.licencaCurta || '')}</small>`); d.setAttribute('aria-pressed', f.id === at); d.setAttribute('aria-label', `${f.titulo}, de ${f.autor}, ${f.licenca}`); d.onclick = () => { usar(f.id); }; return d; })); };
  const usar = id => { mudar('Trocou a foto', w => { const e = porId(porId(w.cenas, s.cena).els, s.el); e.foto = id; e.px = e.py = 50; e.zoom = 1; }, { junta: 'foto' + s.el }); $$('.foto-op', g); lista(); };
  $('input', b).oninput = e => { s.q = e.target.value; lista(); };
  $('input', up).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const bm = await createImageBitmap(f), faz = (m, ql) => { const k = Math.min(1, m / Math.max(bm.width, bm.height)), cv = el('canvas'); cv.width = bm.width * k; cv.height = bm.height * k; cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', ql); }; const n = { id: 'minha' + uid(), titulo: f.name.replace(/\.\w+$/, ''), autor: 'Você', licenca: 'Foto sua', fonte: 'Seu computador', pagina: '', tags: 'minha foto', nicho: v.nicho, arquivo: faz(1400, 0.82), mini: faz(360, 0.75), minha: true }; FOTOS_LISTA.push(n); FOTOS[n.id] = n; usar(n.id); recado('Sua foto entrou na cena.'); } catch { recado('Não consegui abrir essa imagem. Tente JPG ou PNG.'); } };
  lista();
}

/* ---------- sons ---------- */
const TRILHAS = [['narr', 'Narração', 'micro'], ['fala', 'Falas', 'conversa'], ['efeito', 'Efeitos', 'som'], ['musica', 'Música', 'musica']];
function listaMusicas(b) { const v = V(); MUSICAS.forEach(z => { const d = el('div', 'voz' + (v.musica === z.id ? ' on' : '')), n = el('button', 'voz-n', `<b>${z.nome}</b><small>${z.jeito}</small>`); n.setAttribute('aria-pressed', v.musica === z.id); n.onclick = () => { mudar('Trocou a música', w => { w.musica = z.id; if (!w.clipes.some(c => c.trilha === 'musica')) w.clipes.push({ id: uid(), trilha: 'musica', cena: null, ini: 0, a: 0, dur: duracaoTotal(w), nat: 600, ateFim: true, vol: 1 }); }); }; d.append(botaoOuvir('Ouvir ' + z.nome, f => Som.provarMusica(z.id, f)), n); b.append(d); }); }
function pSons(c) {
  const v = V(), a = bloco('Volumes'); trilhasDe(v, TRILHAS).forEach(([k, n]) => { const l = el('div', 'volume t-' + classeTrilha(k)); const o = botaoOuvir('Ouvir só: ' + n, () => { if (Tocador.tocando && Tocador.solo === k) { Tocador.parar(); return false; } const ini = inicios(v), cs = v.clipes.filter(q => trilhaDe(v, q) === k); if (!cs.length) { recado('Esta trilha está vazia.'); return false; } Tocador.parar(); if (!cs.some(q => { const i = iniClipe(q, ini); return Tocador.t >= i && Tocador.t < i + q.dur - 0.5; })) Tocador.t = iniClipe(cs.find(q => iniClipe(q, ini) >= Tocador.t) || cs[0], ini); const fim = (t, toc) => { if (!toc || Tocador.solo !== k) { Tocador.ouvintes.delete(fim); o.innerHTML = ico('tocar', 18); o.classList.remove('on'); } }; Tocador.tocar({ solo: k }); Tocador.ouvintes.add(fim); }); l.append(o, faixa(n, v.vol[k], 0, 1, 0.02, z => { mudar(`Mudou o volume: ${n.toLowerCase()}`, w => { w.vol[k] = z; if (z) w.mudo[k] = false; }, { junta: 'v' + k }); }, z => Math.round(z * 100) + '%')); a.append(l); }); c.append(a);
  const b = bloco('Quem narra'); VOZES.filter(z => !z.personagem).forEach(z => { const d = el('div', 'voz' + (v.voz === z.id ? ' on' : '')), n = el('button', 'voz-n', `<b>${z.nome}</b><small>${z.jeito}</small>`); n.setAttribute('aria-pressed', v.voz === z.id); n.onclick = () => { const q = V().clipes.filter(k => k.trilha === 'narr').reduce((s, k) => s + presosDa(V(), k.id).length, 0); mudar('Trocou o narrador', w => { w.voz = z.id; trocarVoz(w, w.clipes.filter(k => k.trilha === 'narr').map(k => k.id), null); }); recado(`${z.nome} vai narrar. ${q ? plural(q, 'elemento acompanhou', 'elementos acompanharam') + ' a nova voz.' : ''}`, 'Desfazer', desfazer); }; d.append(botaoOuvir('Ouvir ' + z.nome, f => Som.provarFala('v-' + z.id, FRASE_TESTE, z.id, f)), n); b.append(d); }); c.append(b);
  const p = v.clipes.filter(k => k.trilha === 'fala' && !k.quem); if (v.elenco) { const f = bloco('Voz dos personagens'), x = el('button', 'bt', ico('elenco', 18) + 'Escolher no Elenco'); x.onclick = () => { Ed.aba = 'elenco'; painel(); }; f.append(x); c.append(f); } if (p.length) { const f = bloco('Voz de ' + esc(v.persona.nome)); const l = el('div', 'fala-ac'); l.append(botaoOuvir('Ouvir', q => Som.provarFala('pers', p[0].texto, V().persona.voz, q)), escolha('Voz', vozOps(), v.persona.voz, z => mudar('Trocou a voz do personagem', w => { w.persona.voz = z; trocarVoz(w, w.clipes.filter(k => k.trilha === 'fala' && !k.quem).map(k => k.id), z); }))); f.append(l); c.append(f); }
  const m = bloco('Música'); listaMusicas(m); c.append(m);
  const e = bloco('Colocar um efeito'); e.append(el('p', 'dica', `Entra onde está a agulha: ${tempo(Tocador.t, true)}`)); const g = el('div', 'efeitos'); EFEITOS.filter(z => !z.hist || v.elenco).forEach(z => { const d = el('div', 'efeito'), n = el('button', '', `${z.nome}${ico('mais', 16)}`); n.setAttribute('aria-label', 'Colocar efeito ' + z.nome); n.onclick = () => { const k = cenaEm(V(), Tocador.t), id = uid(); mudar(`Colocou o efeito ${z.nome}`, w => { w.clipes.push({ id, trilha: 'efeito', cena: k.c.id, ini: arred(k.local), a: 0, dur: z.dur, nat: z.dur, som: z.id, vol: 1 }); }); Som.provarEfeito(z.id); recado(`${z.nome} colocado em ${tempo(inicios(V())[k.c.id] + k.local, true)}.`, 'Desfazer', desfazer); }; d.append(botaoOuvir('Ouvir ' + z.nome, f => Som.provarEfeito(z.id, f)), n); g.append(d); }); e.append(g); c.append(e);
}

/* ---------- visual ---------- */
function pVisual(c) {
  const v = V(), a = bloco(v.tipo === 'historia' ? 'Estilo das cenas com foto' : 'Estilo do vídeo'), g = el('div', 'estilos'); const z = ehAnim(cenaSel()) ? v.cenas.find(x => !ehAnim(x)) : cenaSel();
  if (temAnim(v)) { const b = bloco('Onde e quando, em todas as cenas'), e = elAnim(v.cenas.find(ehAnim)), ig = k => (v.cenas.filter(ehAnim).every(x => elAnim(x)[k] === e[k]) ? e[k] : null); lugarEm(b, v, { lugar: ig('lugar'), hora: ig('hora'), clima: ig('clima') }, (k, x, rot) => { mudar(rot + ' em todas', w => w.cenas.filter(ehAnim).forEach(q => { elAnim(q)[k] = x; })); }); b.append(el('p', 'dica', 'Isso refaz as cenas em segundo plano. Para mudar uma só, use a aba Cena.')); c.append(b); } if (z) ESTILOS.forEach(s => { const b = el('button', 'estilo' + (v.estilo === s.id ? ' on' : '')); b.setAttribute('aria-pressed', v.estilo === s.id); b.title = s.jeito; b.append(miniatura({ ...v, estilo: s.id }, z), el('b', '', s.nome)); b.onclick = () => { mudar(`Mudou o estilo para ${s.nome}`, w => { w.estilo = s.id; }); }; g.append(b); }); g.classList.add('f-' + v.formato); a.append(g); if (z) c.append(a);
  const t = bloco('Cor do tema'), q = el('div', 'cores'); [...new Set([porId(NICHOS, v.nicho).cor, ...NICHOS.filter(n => n.id !== 'contos').map(n => n.cor)])].forEach(k => { const b = el('button', 'cor' + (v.cor === k ? ' on' : '')); b.style.background = k; b.setAttribute('aria-label', 'Cor ' + k); b.onclick = () => mudar('Mudou a cor do tema', w => { w.cor = k; }); q.append(b); }); t.append(q); if (z) c.append(t);
  const l = bloco('Legenda'), L = v.legenda, mk = (n, r) => { const x = el('label', 'marca-op', `<input type="checkbox" ${L[n] ? 'checked' : ''}> ${r}`); $('input', x).onchange = e => mudar('Mudou a legenda', w => { w.legenda[n] = e.target.checked; }); return x; }; l.append(mk('liga', 'Mostrar legenda'), mk('destaque', 'Destacar a palavra falada'));
  const ln = (r, s) => { const d = el('div', 'escolha', `<span>${r}</span>`); d.append(s); l.append(d); }; ln('Tamanho', seletor([{ id: 'P', nome: 'Menor' }, { id: 'M', nome: 'Médio' }, { id: 'G', nome: 'Maior' }], L.tam, x => mudar('Mudou o tamanho da legenda', w => { w.legenda.tam = x; }), 'Tamanho da legenda')); ln('Lugar', seletor([{ id: 'baixo', nome: 'Baixo' }, { id: 'meio', nome: 'Meio' }, { id: 'topo', nome: 'Topo' }], L.pos, x => mudar('Mudou o lugar da legenda', w => { w.legenda.pos = x; }), 'Lugar da legenda')); l.append(el('p', 'dica', 'A legenda segue a fala. Para corrigir uma palavra, mude o que é falado.')); c.append(l);
  const f = bloco('Formato'); f.append(seletor(FORMATOS, v.formato, x => mudar(`Mudou o formato para ${porId(FORMATOS, x).nome.toLowerCase()}`, w => { w.formato = x; w.cenas.forEach(k => k.els.forEach(e => { delete e.x; delete e.y; delete e.w; })); }), 'Formato')); f.append(el('p', 'dica', 'Ao mudar, os textos voltam para o lugar padrão do novo formato.')); c.append(f);
}
