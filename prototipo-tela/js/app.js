/* Base do protótipo: ícones, navegação, histórico, avisos na tela, gravação no navegador. */

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ICO = {
  tocar: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>', pausar: '<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor" stroke="none"/>', parar: '<path d="M6.5 6.5h11v11h-11z" fill="currentColor" stroke="none"/>',
  ant: '<path d="M18 5v14L8.5 12zM6 5v14"/>', prox: '<path d="M6 5v14l9.500-7zM18 5v14"/>', som: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.600 7.600 0 0 1 0 11"/>', mudo: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
  desfazer: '<path d="M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H8"/>', refazer: '<path d="m16 5 4 4-4 4M20 9H10a5.500 5.500 0 0 0 0 11h6"/>', tesoura: '<circle cx="6.500" cy="6.500" r="2.700"/><circle cx="6.500" cy="17.500" r="2.700"/><path d="M8.700 8.200 20 17M8.700 15.800 20 7"/>',
  lixo: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500"/>', copiar: '<path d="M9 9h10.500v10.500H9zM15 9V4.500H4.500V15H9"/>', mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>',
  lupa: '<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5 5"/>', foto: '<path d="M4 5.500h16v13H4zM4 16l4.500-4.500 3.500 3.500 3-3 5 4.500"/><circle cx="15.500" cy="9.300" r="1.300"/>', texto: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>',
  seta: '<path d="M5 12h14M13 6l6 6-6 6"/>', volta: '<path d="M19 12H5M11 6l-6 6 6 6"/>', certo: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', aviso: '<path d="M12 4 2.800 19.500h18.400zM12 10v4.500M12 17v.3"/>', cheia: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  linha: '<path d="M3 6h11M3 12h18M8 18h13"/><path d="M3 4v4M14 4v4M8 16v4" />', conversa: '<path d="M4 5h16v11.500h-9L6.500 20v-3.500H4z"/>', relogio: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>', olho: '<path d="M2.500 12S6 6 12 6s9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6z"/><circle cx="12" cy="12" r="2.600"/>',
  lapis: '<path d="m4 20 1-4.500L16 4.500l3.500 3.500L8.500 19z"/>', baixar: '<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>', pino: '<path d="M12 21v-6M8 4h8l-1 6 2.500 4.500h-11L9 10z"/>', musica: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>',
  micro: '<path d="M12 3.500a2.800 2.800 0 0 1 2.800 2.800v5a2.800 2.800 0 0 1-5.600 0v-5A2.800 2.800 0 0 1 12 3.500zM6 11a6 6 0 0 0 12 0M12 17v3.500"/>', legenda: '<path d="M3.500 5.500h17v13h-17zM7 14.500h4M13.500 14.500H17M7 11h2M11.500 11H17"/>', cena: '<path d="M4 5h16v14H4zM4 9.500h16M8 5 6.500 9.500M13 5l-1.500 4.500M18 5l-1.500 4.500"/>',
  elenco: '<circle cx="8.500" cy="8.500" r="3.200"/><path d="M3 19.500c0-3.600 2.200-5.700 5.500-5.700s5.500 2.100 5.500 5.700"/><circle cx="16.800" cy="9.500" r="2.500"/><path d="M16.500 14.200c2.900-.1 4.700 1.700 4.700 4.800"/>', paleta: '<path d="M12 4a8 8 0 1 0 0 16c1.500 0 1.800-1 1.300-2-.6-1.300.2-2.500 1.700-2.500H18c1.300 0 2-1 2-2.500C20 8 16.500 4 12 4z"/><circle cx="8" cy="11" r=".8"/><circle cx="12" cy="8" r=".8"/><circle cx="16" cy="10.500" r=".8"/>', abaixo: '<path d="m6 9.500 6 6 6-6"/>', acima: '<path d="m6 14.500 6-6 6 6"/>', historico: '<path d="M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 4v4.500h4.500M12 8v4.500l3 1.500"/>', enviar: '<path d="M4 12 20 4.500 15 20l-3.500-6.500z"/>', pasta: '<path d="M3.500 6h6l2 2.500h9V19h-17z"/>', pontos: '<circle cx="6" cy="12" r="1.200" fill="currentColor"/><circle cx="12" cy="12" r="1.200" fill="currentColor"/><circle cx="18" cy="12" r="1.200" fill="currentColor"/>',
};
const ico = (n, t = 20) => `<svg class="ico" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n] || ''}</svg>`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

const App = { videos: [], tela: '', vid: null, fila: [], sair: null, criar: null };
const V = () => porId(App.videos, App.vid);
const CHAVE = 'carretel-prototipo-3';

function gravar() { clearTimeout(gravar.h); gravar.h = setTimeout(() => { try { localStorage.setItem(CHAVE, JSON.stringify({ videos: App.videos.filter(v => v.situacao !== 'fazendo'), minhas: FOTOS_LISTA.filter(f => f.minha), prontas: Refazer.prontas, historias: 1 })); } catch { /* sem espaço ou bloqueado: o protótipo segue só na memória */ } }, 400); }
function carregar() {
  try { const d = JSON.parse(localStorage.getItem(CHAVE)); if (d && d.videos && d.videos.length) { (d.minhas || []).forEach(f => { FOTOS_LISTA.push(f); FOTOS[f.id] = f; }); App.videos = d.videos; Refazer.prontas = d.prontas || {}; if (!d.historias) App.videos.unshift(exemploHistoria()); App.videos.forEach(v => Refazer.conferir(v)); return true; } } catch { }
  return false;
}
function exemploHistoria() { const v = montarVideo({ roteiro: ROTEIROS.sino, formato: 'h', duracao: 60, estilo: 'doc', voz: 'helena' }); v.mudou = Date.now() - 1500000; return v; }
function exemplos() {
  const faz = (r, x) => { const v = montarVideo({ roteiro: ROTEIROS[r], formato: 'h', duracao: 60, estilo: 'doc', voz: 'helena', ...x }); return v; };
  const h = 3600000, a = faz('aqueduto', { estilo: 'caderno', voz: 'caio' }), b = faz('polvo', { formato: 'v', duracao: 30, voz: 'lia' }), c = faz('moeda', { estilo: 'cartaz', duracao: 45, voz: 'otavio' });
  a.mudou = Date.now() - 3 * h; b.mudou = Date.now() - 26 * h; b.situacao = 'editando';
  c.mudou = Date.now() - 74 * h; c.cenas.forEach(z => z.els.forEach(e => { if (e.papel === 'rotulo') e.tam = 1; })); Object.assign(c, { situacao: 'pronto', aprovado: true, viu: true, ouviu: { narr: true, fala: true, efeito: true, musica: true } });
  return [exemploHistoria(), a, b, c];
}

/* ---------- recados e janelinhas ---------- */
function recado(txt, acao, fn, ms = 4200) {
  const n = el('div', 'recado', `<span>${esc(txt)}</span>`);
  if (acao) { const b = el('button', 'bt-texto', esc(acao)); b.onclick = () => { n.remove(); fn(); }; n.append(b); }
  const r = $('#recados'); while (r.children.length > 1) r.firstChild.remove(); r.append(n);
  setTimeout(() => n.remove(), ms);
}
let popAberto = null;
function fecharPop(devolve = true) { if (!popAberto) return; const p = popAberto; popAberto = null; p.no.remove(); p.anc?.setAttribute('aria-expanded', 'false'); p.aoFechar?.(); if (devolve && p.anc?.isConnected) p.anc.focus({ preventScroll: true }); }
function abrirPop(anc, conteudo, { cls = '', lado = 'baixo', aoFechar, rotulo = 'Opções', foco = true } = {}) {
  const mesmo = popAberto && popAberto.anc === anc && anc; fecharPop(false); if (mesmo) return null;
  const n = el('div', 'pop ' + cls); n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', rotulo);
  typeof conteudo === 'string' ? n.innerHTML = conteudo : n.append(conteudo); $('#pops').append(n);
  const r = anc.getBoundingClientRect(), w = n.offsetWidth, h = n.offsetHeight, W = innerWidth, H = innerHeight;
  let y = lado === 'cima' ? r.top - h - 8 : r.bottom + 8; if (y + h > H - 8) y = Math.max(8, r.top - h - 8); if (y < 8) y = Math.min(H - h - 8, r.bottom + 8);
  n.style.left = lim(r.left + r.width / 2 - w / 2, 8, W - w - 8) + 'px'; n.style.top = Math.max(8, y) + 'px';
  anc.setAttribute?.('aria-expanded', 'true'); popAberto = { no: n, anc, aoFechar };
  if (foco) (n.querySelector('[data-foco]') || n.querySelector('button,input,textarea,select,a'))?.focus({ preventScroll: true });
  return n;
}
document.addEventListener('pointerdown', e => { if (popAberto && !popAberto.no.contains(e.target) && !popAberto.anc?.contains?.(e.target)) fecharPop(false); }, true);
function confirmar(titulo, texto, acao, fn) {
  const d = el('dialog', 'caixa', `<h2>${esc(titulo)}</h2><p>${esc(texto)}</p><div class="fim"><button class="bt" data-nao>Voltar</button><button class="bt bt-1" data-sim>${esc(acao)}</button></div>`);
  document.body.append(d); d.onclose = () => d.remove(); $('[data-nao]', d).onclick = () => d.close(); $('[data-sim]', d).onclick = () => { d.close(); fn(); }; d.showModal();
}

/* ---------- mudanças e desfazer ---------- */
function mudar(rotulo, fn, { autor = 'Você', junta = null } = {}) {
  const v = V(); if (!v) return null; const h = hist(v), antes = h.pilha[h.pos].json;
  const extra = fn(v); sincronizar(v); ajustarMusica(v); if (v.situacao !== 'fazendo') v.situacao = 'editando';
  v.aprovado = false; v.viu = false; v.mudou = Date.now();
  const json = JSON.stringify(v), topo = h.pilha[h.pos];
  if (semVolatil(json) === semVolatil(antes)) return extra;
  h.pilha.length = h.pos + 1;
  if (junta && topo.junta === junta && Date.now() - topo.hora < 1500) Object.assign(topo, { json, hora: Date.now() });
  else { h.pilha.push({ json, rotulo, autor, hora: Date.now(), junta }); h.pos++; if (h.pilha.length > 150) { h.pilha.shift(); h.pos--; } }
  aposMudar(); return extra;
}
const semVolatil = j => j.replace(/"mudou":\d+/, '').replace(/"(aprovado|viu)":(true|false)/g, '').replace(/"situacao":"\w+"/, '');
function aposMudar() { Refazer.conferir(V()); gravar(); Tocador.usar(V()); App.redesenhar?.(); topoAtualiza(); }
function irHistorico(pos) {
  const v = V(), h = hist(v); if (pos < 0 || pos >= h.pilha.length || pos === h.pos) return;
  h.pos = pos; const novo = JSON.parse(h.pilha[pos].json); novo.aprovado = false; novo.situacao = 'editando'; App.videos[App.videos.indexOf(v)] = novo; aposMudar();
}
const minuscula = t => ((V().elenco || []).some(p => t.startsWith(p.nome)) ? t : t[0].toLowerCase() + t.slice(1));
function desfazer() { const h = hist(V()); if (h.pos > 0) { const r = h.pilha[h.pos]; irHistorico(h.pos - 1); recado(`Desfeito: ${minuscula(r.rotulo)}`, 'Refazer', refazer, 3500); } }
function refazer() { const h = hist(V()); if (h.pos < h.pilha.length - 1) { irHistorico(h.pos + 1); recado(`Refeito: ${minuscula(h.pilha[h.pos].rotulo)}`, null, null, 2500); } }
function popHistorico(anc) {
  const h = hist(V()), n = el('div');
  n.append(el('h3', '', 'O que mudou'));
  const l = el('div', 'hist-lista');
  h.pilha.map((p, i) => ({ p, i })).reverse().forEach(({ p, i }) => { const b = el('button', 'hist' + (i === h.pos ? ' aqui' : i > h.pos ? ' futuro' : ''), `<span class="quem ${p.autor === 'IA' ? 'ia' : ''}">${p.autor}</span><span>${esc(p.rotulo)}</span><time>${new Date(p.hora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time>`); if (i === h.pos) b.dataset.foco = 1; b.onclick = () => { fecharPop(); irHistorico(i); }; l.append(b); });
  n.append(l, el('p', 'dica', 'Clique em um ponto para voltar o vídeo até ele.'));
  abrirPop(anc, n, { cls: 'pop-hist', rotulo: 'O que mudou' });
}

/* ---------- topo ---------- */
function topo() {
  const ed = App.tela === 'editor', v = V(), t = $('#topo');
  t.className = ed ? 'topo com-video' : 'topo';
  t.innerHTML = `
    <button class="marca" data-ir="criar" aria-label="Carretel, ir para Criar"><svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#f3efe1"/><g fill="#232b28"><circle cx="16" cy="8" r="3.600"/><circle cx="23" cy="20" r="3.600"/><circle cx="9" cy="20" r="3.600"/></g><circle cx="16" cy="16" r="2" fill="#ff6f4e"/></svg><b>Carretel</b></button>
    <nav aria-label="Principal"><button data-ir="criar" class="${App.tela === 'criar' ? 'aqui' : ''}">Criar</button><button data-ir="meus" class="${App.tela === 'meus' ? 'aqui' : ''}">Meus vídeos</button></nav>
    ${ed && v ? `<span class="fio"></span><input class="nome-video" aria-label="Nome do vídeo" value="${esc(v.nome)}"><span class="salvo">Salvo</span>` : ''}
    <span class="vao"></span><span id="pilula"></span>
    <button class="tag-proto" aria-haspopup="dialog">Protótipo</button>
    ${App.tela === 'editor' ? `<span class="par"><button class="bt-ico" data-a="desfazer" title="Desfazer (Ctrl+Z)" aria-label="Desfazer">${ico('desfazer')}</button><button class="bt-ico" data-a="refazer" title="Refazer (Ctrl+Y)" aria-label="Refazer">${ico('refazer')}</button><button class="bt-ico" data-a="hist" title="O que mudou" aria-label="O que mudou" aria-haspopup="dialog">${ico('historico')}</button></span><button class="bt bt-1" id="bt-conf"></button>` : ''}`;
  if ($('#bt-conf')) $('#bt-conf').onclick = () => modoConferir(!Ed.conf);
  $$('[data-ir]', t).forEach(b => b.onclick = () => ir(b.dataset.ir));
  $('.tag-proto', t).onclick = e => popProto(e.currentTarget);
  const n = $('.nome-video', t); if (n) { n.onchange = () => { const x = n.value.trim(); if (x) mudar('Mudou o nome do vídeo', v => { v.nome = x; }); else n.value = V().nome; }; n.onkeydown = e => { if (e.key === 'Enter') n.blur(); }; }
  const a = { desfazer, refazer, hist: () => popHistorico($('[data-a=hist]')) }; $$('[data-a]', t).forEach(b => b.onclick = a[b.dataset.a]);
  topoAtualiza(); pilula();
}
function topoAtualiza() {
  const bc = $('#bt-conf'); if (bc) { bc.innerHTML = Ed.conf ? ico('volta', 18) + 'Voltar a editar' : 'Conferir e gerar MP4'; bc.className = Ed.conf ? 'bt' : 'bt bt-1'; }
  const v = V(); if (!v) return; const h = hist(v), d = $('[data-a=desfazer]'), r = $('[data-a=refazer]');
  if (d) { d.disabled = h.pos === 0; r.disabled = h.pos >= h.pilha.length - 1; }
  const n = $('.nome-video'); if (n && document.activeElement !== n) n.value = v.nome;
}
function pilula() {
  const p = $('#pilula'); if (!p) return; const f = App.fila[0];
  if (!f || (App.tela === 'andamento' && App.vid === f.vid)) { p.innerHTML = ''; p.dataset.t = ''; return; }
  const v = porId(App.videos, f.vid), pc = Math.round(progresso(f) * 100), mais = App.fila.length - 1;
  if (p.dataset.t !== f.vid) { p.dataset.t = f.vid; p.innerHTML = '<button class="pilula"><i></i><span></span></button>'; p.firstChild.onclick = () => ir('andamento', App.fila[0]?.vid); }
  p.querySelector('i').style.transform = `scaleX(${pc / 100})`; p.querySelector('span').textContent = f.espera ? `Esperando você: ${v.nome}` : `${pc}%${mais ? ` (mais ${mais} na fila)` : ''} · ${v.nome}`;
}
function popProto(anc) {
  const n = el('div', '', `<h3>Isto é um protótipo</h3><p>Serve para você aprovar a tela antes da construção.</p>
  <p><b>Funciona de verdade aqui:</b> navegar, editar texto, foto, cor e som, linha do tempo, desfazer, legenda e créditos para baixar.</p>
  <p><b>Nas histórias animadas:</b> os quadros já estavam desenhados. Câmera, cor, hora e clima mudam de forma aproximada; ação, roupa e algumas expressões ficam só anotadas. O tempo de “refazendo” é simulado a partir do nosso teste. A história e o visual de “O sino da padaria” ainda esperam a sua aprovação.</p>
  <p><b>É de mentirinha:</b> os roteiros já estavam escritos, as fotos já estavam na pasta, a IA entende só alguns pedidos, a voz é a do próprio Windows e nenhum MP4 é gravado. Os números de interesse dos nichos são inventados.</p>
  <p class="dica">Nada sai deste computador. O nome Carretel é provisório.</p>`);
  const b = el('button', 'bt', 'Recomeçar o protótipo do zero'); b.onclick = () => { fecharPop(false); confirmar('Recomeçar do zero?', 'Os vídeos de exemplo voltam ao começo e o que você mexeu aqui se perde.', 'Recomeçar', () => { localStorage.removeItem(CHAVE); clearTimeout(gravar.h); location.reload(); }); };
  n.append(b); abrirPop(anc, n, { cls: 'pop-proto', rotulo: 'Sobre o protótipo' });
}

/* ---------- navegação ---------- */
const TELAS = {};
function ir(tela, vid) {
  if (tela === 'conferir') { tela = 'editor'; Ed.conf = true; } else if (tela === 'editor') Ed.conf = false;
  fecharPop(false); Som.pararProva(); Tocador.parar(); App.sair?.(); App.sair = null; App.redesenhar = null;
  if (vid) App.vid = vid; if (['editor', 'andamento'].includes(tela) && !V()) tela = 'meus';
  const m = $('#tela'); App.tela = tela; if (V() && tela === 'editor') Refazer.conferir(V()); m.className = 'tela-' + tela; m.replaceChildren(); m.scrollTop = 0; document.title = { criar: 'Criar', andamento: 'Fazendo o vídeo', editor: 'Editar', meus: 'Meus vídeos' }[tela] + ' · Carretel (protótipo)';
  topo(); TELAS[tela](m); m.focus({ preventScroll: true });
}

/* ---------- peças usadas em várias telas ---------- */
/* botão que ouve algo e vira "parar" */
function botaoOuvir(rotulo, tocar, cls = 'bt-ouvir') {
  const b = el('button', cls, ico('tocar', 18)); b.type = 'button'; b.title = rotulo; b.setAttribute('aria-label', rotulo);
  b.onclick = e => { e.stopPropagation(); e.preventDefault(); const fim = () => { b.innerHTML = ico('tocar', 18); b.classList.remove('on'); }; if (tocar(fim) !== false) { b.innerHTML = ico('parar', 18); b.classList.add('on'); } }; return b;
}
function seletor(opcoes, atual, fn, rotulo) { const g = el('div', 'seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', rotulo); opcoes.forEach(o => { const b = el('button', o.id === atual ? 'on' : '', o.html || esc(o.nome)); b.type = 'button'; b.setAttribute('aria-pressed', o.id === atual); b.onclick = () => fn(o.id); g.append(b); }); return g; }
function encaixar(caixa, area, prop, folga = 0) { const w = area.clientWidth - folga * 2, h = area.clientHeight - folga * 2; let a = w, b = w / prop; if (b > h) { b = h; a = h * prop; } caixa.style.width = Math.floor(a) + 'px'; caixa.style.height = Math.floor(b) + 'px'; }
function quando(ms) { const d = Date.now() - ms, h = d / 3600000; if (h < 1 / 60) return 'agora'; if (h < 1) return `há ${Math.max(1, Math.round(h * 60))} min`; if (h < 24) return `há ${plural(Math.round(h), 'hora', 'horas')}`; return `há ${plural(Math.round(h / 24), 'dia', 'dias')}`; }
function baixarTexto(nome, txt) { const a = el('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + txt], { type: 'text/plain;charset=utf-8' })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const nomeArquivo = v => semAcento(v.nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'video';

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && popAberto) { e.preventDefault(); e.stopPropagation(); fecharPop(); return; }
  const dig = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range' || e.target.isContentEditable; if (dig || $('dialog[open]')) return;
  App.tecla?.(e);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) pilula(); });

function iniciar() {
  Som.carregarVozes(); if (!carregar()) App.videos = exemplos();
  App.criar = { tipo: 'historia', ideia: null, tema: '', formato: 'h', duracao: 60, estilo: 'doc', voz: 'helena', parar: false };
  setInterval(girarFila, 100); ir('criar');
}
