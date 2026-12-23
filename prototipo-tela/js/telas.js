/* Telas: Criar, Procurar nichos, Andamento, Conferir e Meus vídeos. */

const ideiasDoNicho = n => n.ideias.map(i => (ROTEIROS[i] ? { id: i, titulo: ROTEIROS[i].titulo, resumo: ROTEIROS[i].resumo, pronta: true } : { id: '', titulo: i, resumo: 'roteiro de exemplo, simplificado' }));
function acharRoteiro() {
  const c = App.criar; if (c.ideia) return ROTEIROS[c.ideia];
  const q = soFrase(c.tema), n = c.nicho ? porId(NICHOS, c.nicho) : nichoPorTexto(q);
  if (c.tipo === 'historia') return historiaLivre(c.tema.trim() || 'um padeiro e um sino'); return roteiroLivre(c.tema.trim(), n && n.id !== 'contos' ? n : NICHOS[0]);
}
const soFrase = s => semAcento(s).replace(/[^a-z0-9 ]/g, ' ');
function nichoPorTexto(q) { let m = null, p = 0; NICHOS.forEach(n => { const k = [...n.busca, n.nome].filter(b => soFrase(b).split(' ').some(w => w.length > 2 && q.split(/\s+/).some(x => x.length > 2 && (x.startsWith(w.slice(0, 5)) || w === x)))).length; if (k > p) { p = k; m = n; } }); return m; }

/* ================= CRIAR ================= */
TELAS.criar = m => {
  const c = App.criar;
  m.innerHTML = `<div class="criar">
    <section class="criar-tema"><h1>Sobre o que vai ser o vídeo?</h1>
      <div class="caixa-tema"><textarea id="tema" rows="1" maxlength="140" placeholder="Escreva do seu jeito. Ex.: por que o céu é azul" aria-label="Tema do vídeo"></textarea><button class="bt" id="ver-nichos">${ico('lupa', 18)}Procurar nichos</button></div>
      <div id="sug-tema"></div><div class="tipos-v" id="tipos" role="group" aria-label="Tipo de vídeo"></div><div class="ou"><h2 id="ou-t">Ou comece por uma ideia</h2></div><div class="mosaico" id="ideias"></div><div class="nichos" id="nichos" hidden></div></section>
    <section class="criar-op" aria-label="Como vai ser o vídeo">
      <div class="op-rolagem"><fieldset><legend>Formato</legend><div class="formatos" id="fmt"></div></fieldset>
      <fieldset><legend>Duração</legend><div id="dur"></div></fieldset>
      <fieldset id="f-est"><legend>Estilo</legend><div class="estilos" id="est"></div></fieldset><fieldset id="f-elenco"><legend>Personagens</legend><div class="elenco-c" id="elenco-c"></div></fieldset>
      <fieldset><legend>Quem narra</legend><div class="vozes" id="voz"></div></fieldset></div>
      <div class="criar-fim"><label class="marca-op"><input type="checkbox" id="parar"> Quero aprovar o roteiro antes da voz</label>
      <button class="bt bt-1 grande" id="criar">Criar vídeo</button><p class="dica" id="falta"></p></div>
    </section></div>`;
  const tema = $('#tema'); tema.value = c.tema; const cresce = () => { tema.style.height = 'auto'; tema.style.height = Math.min(96, tema.scrollHeight) + 'px'; };
  tema.oninput = () => { c.tema = tema.value; c.ideia = null; c.nicho = null; cresce(); escolhido(); };
  tema.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (c.tema.trim()) criarVideo(); } };
  const nb = $('#ver-nichos'); const abreNichos = x => { c.nichos = x; $('#nichos').hidden = !x; $('#ideias').hidden = x; $('#ou-t').textContent = x ? 'Nichos com boas ideias' : 'Ou comece por uma ideia'; nb.innerHTML = x ? ico('x', 18) + 'Fechar nichos' : ico('lupa', 18) + 'Procurar nichos'; nb.setAttribute('aria-expanded', x); if (x) nichosEm($('#nichos'), c.ideia ? '' : c.tema, (i, n, ja) => { Object.assign(c, { ideia: i.id || null, tema: i.titulo, nicho: n.id, tipo: ROTEIROS[i.id]?.tipo || (n.id === 'contos' ? 'historia' : 'imagens') }); if (ja) return criarVideo(); tema.value = c.tema; cresce(); escolhido(); }); };
  nb.onclick = () => abreNichos(!c.nichos);
  /* os dois tipos aparecem sempre; o escolhido vem primeiro */
  const cartoes = () => { $('#ideias').replaceChildren(); (c.tipo === 'historia' ? ['sino', 'cabrito', 'farol', 'rios', 'polvo', 'cafe'] : ['rios', 'aqueduto', 'polvo', 'cafe', 'sino', 'cabrito']).forEach((id, i) => { const r = ROTEIROS[id], n = porId(NICHOS, r.nicho), d = el('div', 'ideia i' + i), b = el('button', 'ideia-b', `<img src="${FOTOS[r.capa || r.cenas[0].foto].arquivo}" alt=""><span><small>${r.tipo ? 'História animada' : 'Imagens reais · ' + esc(n.nome)}</small><b>${esc(r.titulo)}</b></span>`), g = el('button', 'bt bt-1 pq ideia-go', 'Criar já'); d.dataset.id = id; g.setAttribute('aria-label', 'Criar já: ' + r.titulo); const pega = () => { c.tipo = r.tipo || 'imagens'; if (r.dura) { c.duracao = r.dura; pinta(); } c.ideia = id; c.nicho = r.nicho; c.tema = r.titulo; }; b.onclick = () => { pega(); tema.value = r.titulo; cresce(); escolhido(); }; g.onclick = () => { pega(); criarVideo(); }; d.append(b, g); $('#ideias').append(d); }); };
  const previas = previasDeTipo($('#tipos'), id => { if (c.tipo === id) return; c.tipo = id; if (c.ideia && (ROTEIROS[c.ideia].tipo || 'imagens') !== id) { c.ideia = null; c.tema = tema.value = ''; } cartoes(); escolhido(); }); App.sair = previas.parar;
  FORMATOS.forEach(f => { const b = el('button', 'fmt', `<i style="aspect-ratio:${f.prop}"></i><b>${f.nome}</b><small>${f.uso}</small>`); b.onclick = () => { c.formato = f.id; pinta(); }; b.dataset.id = f.id; $('#fmt').append(b); });
  const pinta = () => {
    $$('#fmt button').forEach(b => { const s = b.dataset.id === c.formato; b.classList.toggle('on', s); b.setAttribute('aria-pressed', s); });
    $('#dur').replaceChildren(seletor(DURACOES, c.duracao, d => { c.duracao = d; pinta(); }, 'Duração'));
    estilos(); vozes();
  };
  const estilos = () => {
    const h = c.tipo === 'historia'; $('#f-est').hidden = h; $('#f-elenco').hidden = !h; previas.marcar(c.tipo); tema.placeholder = h ? 'Escreva do seu jeito. Ex.: um padeiro e um sino que não toca' : 'Escreva do seu jeito. Ex.: por que o céu é azul';
    if (h) { const k = c.ideia && ROTEIROS[c.ideia].elenco, box = $('#elenco-c'); box.replaceChildren(); if (!k) box.append(el('p', 'dica', 'A IA cria os personagens a partir do tema. Você muda nome, roupa, cor e voz depois.')); else k.forEach(id => { const P = PERSONAGENS[id], d = el('div', 'elenco-i'); d.append(retrato(id), el('span', '', `<b>${esc(P.nome)}</b><small>${esc(P.papel)}</small>`), botaoOuvir('Ouvir ' + P.nome, f => Som.provarFala('p-' + id, ROTEIROS[c.ideia].cenas.flatMap(x => x.falas).find(x => x[0] === id)?.[1] || `Oi, eu sou ${P.nome}.`, P.voz, f))); box.append(d); }); return; }
    const r = c.ideia ? ROTEIROS[c.ideia] : c.tema.trim() ? acharRoteiro() : ROTEIROS.rios, v = montarVideo({ roteiro: r, formato: c.formato === 'v' ? 'q' : c.formato, duracao: 30, estilo: 'doc', voz: 'helena' });
    $('#est').replaceChildren(...ESTILOS.map(s => { const b = el('button', 'estilo' + (c.estilo === s.id ? ' on' : '')); b.setAttribute('aria-pressed', c.estilo === s.id); b.title = s.jeito; b.append(miniatura({ ...v, estilo: s.id }, v.cenas[0]), el('b', '', s.nome)); b.onclick = () => { c.estilo = s.id; pinta(); }; return b; }));
  };
  const vozes = () => $('#voz').replaceChildren(...VOZES.filter(v => !v.personagem).map(v => { const d = el('div', 'voz' + (c.voz === v.id ? ' on' : '')); const b = el('button', 'voz-n', `<b>${v.nome}</b><small>${v.jeito}</small>`); b.setAttribute('aria-pressed', c.voz === v.id); b.onclick = () => { c.voz = v.id; vozes(); }; d.append(botaoOuvir('Ouvir ' + v.nome, f => Som.provarFala('v-' + v.id, FRASE_TESTE, v.id, f)), b); return d; }));
  let hE; const escolhido = () => {
    $$('.ideia').forEach(b => { const s = b.dataset.id === c.ideia; b.classList.toggle('on', s); b.setAttribute('aria-pressed', s); });
    const ok = !!c.tema.trim(); $('#criar').disabled = !ok; $('#falta').textContent = ok ? 'O resto é automático. Você ajusta depois, se quiser.' : 'Escreva um tema ou escolha uma ideia.';
    clearTimeout(hE); hE = setTimeout(() => { if (App.tela !== 'criar') return; estilos(); titulos(); }, 250);
  };
  /* a IA oferece títulos melhores para o que a pessoa escreveu */
  const titulos = () => { const s = $('#sug-tema'); s.replaceChildren(); const x = c.tema.trim().replace(/[?.!]+$/, ''); if (!x || c.ideia || c.nichos || c.sugDe === c.tema) return; const b = x[0].toLowerCase() + x.slice(1), g = x[0].toUpperCase() + x.slice(1), ops = /^(por ?que|como|quando|quem|onde|o que|qual)/i.test(x) ? [`Afinal, ${b}?`, `${g}? Explicado em 1 minuto`] : c.tipo === 'historia' ? [`${g}: uma história com final surpresa`, `${g}, contada em 1 minuto`] : [`${g}: o que quase ninguém conta`, `3 surpresas sobre ${b}`];
    s.className = 'sug-tema'; s.append(el('span', 'ia-nome', 'IA sugere')); ops.forEach(o => { const q = el('button', 'sug', esc(o)); q.onclick = () => { const antes = c.tema; c.tema = c.sugDe = o; tema.value = o; cresce(); escolhido(); recado('Tema trocado.', 'Desfazer', () => { c.tema = antes; c.sugDe = null; if (App.tela === 'criar') { tema.value = antes; cresce(); escolhido(); } }); }; s.append(q); }); };
  $('#parar').checked = c.parar; $('#parar').onchange = e => { c.parar = e.target.checked; };
  $('#criar').onclick = criarVideo; cartoes(); pinta(); cresce(); escolhido(); abreNichos(!!c.nichos);
};
function criarVideo() {
  const c = App.criar, v = montarVideo({ roteiro: acharRoteiro(), formato: c.formato, duracao: c.duracao, estilo: c.estilo, voz: c.voz });
  if (temAnim(v)) { v.cenas.filter(ehAnim).forEach(x => Refazer.de(v, x)); Quadros.preparar(v); } v.situacao = 'fazendo'; App.videos.unshift(v); App.fila.push({ vid: v.id, t: 0, parar: c.parar, espera: false });
  Object.assign(c, { ideia: null, tema: '', nicho: null, nichos: false, sugDe: null });
  ir('andamento', v.id);
}

/* ================= NICHOS ================= */
function nichosEm(m, busca, usar) {
  let sel = App.nichoSel || (App.criar.tipo === 'historia' ? 'contos' : NICHOS[0].id);
  m.innerHTML = `<div class="n-lista"><label class="busca">${ico('lupa', 18)}<input id="n-q" placeholder="Ex.: história, bicho" aria-label="Do que você gosta?"></label><div id="n-itens"></div></div><div class="n-det" id="n-det"></div>`;
  const q = $('#n-q'); q.value = nichoPorTexto(soFrase(busca || '')) ? busca : '';
  const curva = (d, w, h) => { const mx = 90, mn = 30, p = d.map((x, i) => [i / (d.length - 1) * w, h - (x - mn) / (mx - mn) * h]); return `<svg class="curva" viewBox="0 -3 ${w} ${h + 6}" preserveAspectRatio="none" aria-hidden="true"><path d="M${p.map(a => a.map(z => z.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="currentColor" stroke-width="2.500" vector-effect="non-scaling-stroke"/></svg>`; };
  const lista = () => {
    const t = soFrase(q.value).trim(), ps = t.split(/\s+/).filter(x => x.length > 2);
    const nota = n => ps.filter(p => [...n.busca, n.nome, ...ideiasDoNicho(n).map(i => i.titulo)].some(b => soFrase(b).includes(p.slice(0, 6)))).length;
    let l = NICHOS; if (ps.length) l = NICHOS.filter(n => nota(n)).sort((a, b) => nota(b) - nota(a));
    const box = $('#n-itens'); box.replaceChildren();
    if (!l.length) { const d = el('div', 'vazio', `<p>Nenhum dos 7 nichos de exemplo combina com “${esc(q.value)}”.</p>`), b = el('button', 'bt', 'Usar isso como tema'); b.onclick = () => usar({ titulo: q.value.trim() }, { id: null }); d.append(b); box.append(d); return; }
    if (!l.some(n => n.id === sel)) { sel = l[0].id; detalhe(); }
    l.forEach(n => { const b = el('button', 'n-item' + (n.id === sel ? ' on' : ''), `<img src="${FOTOS[n.foto].mini}" alt=""><span><b>${esc(n.nome)}</b><small>${esc(n.subiu)}</small></span>${curva(n.interesse, 72, 26)}`); b.setAttribute('aria-pressed', n.id === sel); b.onclick = () => { sel = App.nichoSel = n.id; lista(); detalhe(); }; box.append(b); });
  };
  const detalhe = () => {
    const n = porId(NICHOS, sel), d = $('#n-det');
    d.innerHTML = `<div class="n-capa"><img src="${FOTOS[n.foto].arquivo}" alt=""><h2>${esc(n.nome)}</h2></div>
      <div class="n-corpo"><div class="n-ideias"><h3>Ideias de vídeo</h3></div>
      <div class="n-provas"><h3>Interesse em 12 meses</h3><div class="n-graf">${curva(n.interesse, 300, 70)}<div><span>jan</span><span>dez</span></div></div><p>${esc(n.subiu[0].toUpperCase() + n.subiu.slice(1))}. <span class="dica">Números de exemplo.</span></p>
      <h3>Dá para fazer sem filmar?</h3><p>${esc(n.facil)}</p><h3>Cuidado</h3><p>${esc(n.cuidado)}</p></div></div>`;
    ideiasDoNicho(n).forEach(i => { const b = el('div', 'n-ideia', `<span><b>${esc(i.titulo)}</b><small>${esc(i.resumo)}</small></span>`), u = el('button', 'bt pq', 'Usar'), g = el('button', 'bt bt-1 pq', 'Criar já'); u.setAttribute('aria-label', 'Usar: ' + i.titulo); g.setAttribute('aria-label', 'Criar já: ' + i.titulo); u.onclick = () => usar(i, n); g.onclick = () => usar(i, n, true); const z = el('div', 'c-ac'); z.append(u, g); b.append(z); $('.n-ideias', d).append(b); });
  };
  q.oninput = lista; detalhe(); lista();
}

/* ================= ANDAMENTO ================= */
const FASES = [
  { id: 'roteiro', nome: 'Roteiro', d: 3.6, faz: 'Escrevendo o que vai ser dito' },
  { id: 'voz', nome: 'Voz', d: 5, faz: 'Gravando a narração' },
  { id: 'palavras', nome: 'Tempo das palavras', d: 3, faz: 'Marcando quando cada palavra é dita' },
  { id: 'cenas', nome: 'Imagens e cenas', d: 7, faz: 'Montando as cenas no ritmo da voz' },
  { id: 'sons', nome: 'Sons e legenda', d: 3.4, faz: 'Colocando música, efeitos e legenda' },
];
const FASES_HIST = [
  { id: 'roteiro', nome: 'História', d: 3.6, faz: 'Escrevendo a história e as falas' },
  { id: 'voz', nome: 'Vozes', d: 4.6, faz: 'Gravando o narrador e cada personagem' },
  { id: 'palavras', nome: 'Tempo das palavras', d: 2.6, faz: 'Marcando quando cada palavra é dita' },
  { id: 'elenco', nome: 'Personagens e cenário', d: 3.6, faz: 'Desenhando os personagens e o lugar' },
  { id: 'cenas', nome: 'Cenas em rascunho', d: 9, faz: 'Animando em rascunho, a cena mais difícil primeiro' },
  { id: 'sons', nome: 'Sons e legenda', d: 3, faz: 'Colocando música, efeitos e legenda' },
];
[FASES, FASES_HIST].forEach(F => { let a = 0; F.forEach(f => { f.ini = a; a += f.d; }); F.total = a; F.cenas = F.findIndex(f => f.id === 'cenas'); });
const fasesDe = v => (v?.tipo === 'historia' ? FASES_HIST : FASES);
const progresso = f => lim(f.t / fasesDe(porId(App.videos, f.vid)).total, 0, 1);
const parte = (F, t, f, i, n) => lim((t - F[f].ini - i / n * F[f].d * 0.78) / (F[f].d * 0.24), 0, 1);
let ultT = performance.now();
function girarFila() {
  const ag = performance.now(), dt = (ag - ultT) / 1000; ultT = ag; const f = App.fila[0]; if (!f) return;
  const FASES = fasesDe(porId(App.videos, f.vid)), DUR_PROD = FASES.total;
  if (!f.espera) { f.t += dt * (f.rapido ? 12 : 1); if (f.parar && f.t >= FASES[1].ini) { f.t = FASES[1].ini - 0.001; f.espera = true; App.aoEsperar?.(); if (!(App.tela === 'andamento' && App.vid === f.vid)) recado('O roteiro está pronto para você ler.', 'Ver', () => ir('andamento', f.vid), 8000); } }
  if (f.t >= DUR_PROD) {
    App.fila.shift(); const v = porId(App.videos, f.vid); v.situacao = 'conferir'; v.mudou = Date.now(); delete historicos[v.id]; hist(v); gravar();
    if (App.tela === 'andamento' && App.vid === v.id) App.aoTerminar?.(); else { recado(`“${v.nome}” está pronto.`, 'Abrir', () => ir('editor', v.id), 9000); if (App.tela === 'meus') ir('meus'); }
  }
  pilula();
}
TELAS.andamento = m => {
  const v = V(), n = v.cenas.length, hist_ = v.tipo === 'historia', FASES = fasesDe(v), DUR_PROD = FASES.total, faseEm = t => FASES.findIndex(f => t < f.ini + f.d), f = () => App.fila.find(x => x.vid === v.id); if (!f()) return ir('editor');
  m.innerHTML = `<div class="and"><div class="and-topo"><div><h1>${esc(v.nome)}</h1><p id="and-faz"></p></div><div class="and-acoes" id="and-ac"></div></div>
    <ol class="fases" style="--fases:${FASES.length}">${FASES.map(x => `<li><i></i><span>${x.nome}</span></li>`).join('')}</ol>${hist_ ? '<div class="and-elenco" id="and-elenco"></div>' : ''}<div class="quadros f-${v.formato} ${hist_ && n > 8 ? 'muitos' : ''}" id="quadros" style="--n:${n}"></div></div>`;
  const ac = $('#and-ac'), ouvir = el('button', 'bt'); ouvir.id = 'and-ouvir'; const rap = el('button', 'bt-texto', 'Pular a espera'), canc = el('button', 'bt-texto', 'Cancelar');
  ac.append(canc, rap, ouvir);
  canc.onclick = () => confirmar('Cancelar este vídeo?', 'O que já foi feito será descartado.', 'Cancelar vídeo', () => { App.fila = App.fila.filter(x => x.vid !== v.id); App.videos = App.videos.filter(x => x.id !== v.id); ir('criar'); });
  rap.onclick = () => { const x = f(); if (x) { x.rapido = true; if (x.espera) seguir(); } };
  const seguir = () => { const x = f(); x.parar = false; x.espera = false; x.t = FASES[1].ini; $$('.q-texto', m).forEach(t => t.contentEditable = 'false'); };
  if (hist_) v.elenco.forEach((p, i) => { const d = el('div', 'elenco-i'); d.dataset.i = i; d.append(retrato(p.id, null, { cor: p.cor }), el('span', '', `<b>${esc(p.nome)}</b><small>${esc(p.papel)}</small>`)); $('#and-elenco').append(d); });
  if (hist_) $('#and-elenco').append(el('p', 'dica and-lugar', `${esc(v.lugar)}${v.livre ? '. No protótipo, tema livre usa estes personagens de exemplo.' : ''}`));
  const vez = v.cenas.map((c, i) => i).sort((a, b) => (v.cenas[b].dificil ? 1 : 0) - (v.cenas[a].dificil ? 1 : 0) || a - b);
  const box = $('#quadros'), prod = v.cenas.map((c, i) => {
    const falas = falasDaCena(v, c.id), cl = falas[0], q = el('article', 'quadro-p'); q.setAttribute('aria-label', 'Cena ' + (i + 1));
    q.innerHTML = `<div class="q-tela" style="aspect-ratio:${porId(FORMATOS, v.formato).prop}"><b>${i + 1}</b><div class="palco"></div>${c.dificil ? '<em class="q-tag">A mais difícil primeiro</em>' : ''}</div><div class="q-som">${falas.length > 1 ? `<div class="q-multi">${falas.map(x => `<div class="q-trecho" style="flex:${x.dur}"><canvas></canvas><div class="q-pals"></div></div>`).join('')}</div>` : '<canvas></canvas><div class="q-pals"></div>'}</div>${falas.map(x => `<p class="q-texto">${''}</p>`).join('')}`;
    const oq = botaoOuvir(`Ouvir a voz da cena ${i + 1}`, fim => falas.length > 1 ? tocarTrecho(v, c, fim) : Som.provar('q' + c.id, () => Som.falar(cl, porId(VOZES, vozDoClipe(v, cl)), 0, 1, cl.trilha), cl.dur, fim)); $('.q-som', q).prepend(oq); oq.disabled = true;
    box.append(q);
    const partes = falas.map((cl, j) => { const p = $$('.q-texto', q)[j]; p.spellcheck = false; p.dataset.i = i; if (cl.quem) p.dataset.quem = quemFala(v, cl) + ': '; p.onblur = () => { const t = p.textContent.trim(); if (f()?.espera && t && t !== cl.texto) { trocarFala(v, cl.id, t); sincronizar(v); ajustarMusica(v); } p.textContent = cl.texto; };
      return { cl, texto: p, onda: $$('.q-som canvas', q)[j], pals: $$('.q-pals', q)[j], pres: new Set(presosDa(v, cl.id).map(x => x.p.i)) }; });
    return { c, q, i, oq, palco: $('.palco', q), refs: null, partes, ordem: vez.indexOf(i), fase: -1 };
  });
  Tocador.usar(v); let raf, qd = 0;
  const ouve = () => { if (Tocador.tocando) Tocador.parar(); else { Tocador.t = 0; Tocador.tocar({ solo: 'voz' }); } };
  ouvir.onclick = () => { const x = f(); if (x?.espera) seguir(); else ouve(); };
  const passo = () => {
    raf = requestAnimationFrame(passo); if (++qd % 2) return; const x = f(), t = x ? x.t : DUR_PROD, na = App.fila.indexOf(x), fa = Math.min(faseEm(t) < 0 ? FASES.length - 1 : faseEm(t), FASES.length - 1);
    $$('.fases li', m).forEach((li, k) => { const p = lim((t - FASES[k].ini) / FASES[k].d, 0, 1); li.className = p >= 1 ? 'ok' : k === fa && na === 0 ? 'agora' : ''; li.firstChild.style.transform = `scaleX(${p})`; });
    $('#and-faz').textContent = na > 0 ? 'Na fila. Começa quando o vídeo anterior terminar.' : x?.espera ? 'Leia e corrija o roteiro clicando no texto. A voz só começa quando você liberar.' : `${FASES[fa].faz}. Pode sair desta tela: o trabalho continua.`;
    const voz = t >= FASES[2].ini; ouvir.className = x?.espera ? 'bt bt-1' : 'bt'; const rot = x?.espera ? 'Aprovar e gravar a voz' : Tocador.tocando ? ico('parar', 18) + 'Parar' : ico('tocar', 18) + 'Ouvir a narração'; if (ouvir.dataset.r !== rot) { ouvir.dataset.r = rot; ouvir.innerHTML = rot; } ouvir.disabled = !(x?.espera || voz);
    if (hist_) { const k = lim((t - FASES[3].ini) / FASES[3].d, 0, 1); $$('#and-elenco .elenco-i').forEach((d, i) => { d.style.setProperty('--ve', lim(k * (v.elenco.length + 0.5) - i, 0, 1)); }); $('.and-lugar').style.opacity = k; }
    prod.forEach(p => {
      const a = parte(FASES, t, 0, p.i, n), b = parte(FASES, t, 1, p.i, n), w = parte(FASES, t, 2, p.i, n), z = parte(FASES, t, FASES.cenas, p.ordem, n), s = parte(FASES, t, FASES.cenas + 1, p.i, n);
      p.partes.forEach(p => { const txt = p.cl.texto;
      if (!(x?.espera)) { const k = Math.round(a * txt.length); if (p.k !== k) { p.k = k; p.texto.textContent = txt.slice(0, k); } }
      if (x?.espera && p.texto.contentEditable !== 'plaintext-only') p.texto.contentEditable = 'plaintext-only';
      if (b > 0 && p.b !== b) { p.b = b; desenharOnda(p.onda, p.cl, v, p.onda.clientWidth || 200, 30, corTrilha(p.cl.trilha), 1); p.onda.style.clipPath = `inset(0 ${(1 - b) * 100}% 0 0)`; }
      if (w > 0 && !p.pals.children.length) { const ps = palavras(p.cl); p.pals.innerHTML = ps.map((q, j) => `<i style="left:${q.ini / p.cl.nat * 100}%" class="${p.pres.has(j) ? 'preso' : ''}"></i>`).join('') + ps.map((q, j) => (p.pres.has(j) ? `<b style="left:${lim(q.ini / p.cl.nat * 100, 0, 78)}%">${esc(limpaPalavra(q.p))}</b>` : '')).join(''); }
      if (w !== p.w) { p.w = w; p.pals.style.clipPath = `inset(-20px ${(1 - w) * 100}% -20px 0)`; }
      }); if (p.b !== b) { p.b = b; p.oq.disabled = b < 1; }
      if (z > 0) {
        if (!p.refs) p.refs = montarCena(p.palco, v, p.c, { larg: 480 });
        p.palco.style.opacity = Math.min(1, z * 3); p.q.classList.toggle('montando', z < 1);
        const toc = Tocador.tocando ? cenaEm(v, Tocador.t) : null, loc = toc && toc.c.id === p.c.id ? toc.local : z < 1 ? z * 1.2 : Math.max(1.2, (performance.now() / 1000 + p.i * 0.7) % (p.c.dur + 1.5)); if (z < 1) p.palco.style.clipPath = `inset(0 ${(1 - z) * 100}% 0 0)`; else p.palco.style.clipPath = '';
        pintarCena(p.refs, v, Math.min(loc, p.c.dur), {});
      }
      p.q.classList.toggle('com-som', s >= 1); const fal = Tocador.tocando && cenaEm(v, Tocador.t).c.id === p.c.id; if (p.fal !== fal) { p.fal = fal; p.q.classList.toggle('falando', fal); }
    });
  };
  App.aoTerminar = () => { Tocador.parar(); ir('editor', v.id); };
  App.tecla = e => { if (e.key === ' ' && e.target.tagName !== 'BUTTON' && !ouvir.disabled) { e.preventDefault(); ouvir.click(); } };
  App.sair = () => { cancelAnimationFrame(raf); App.aoTerminar = null; App.tecla = null; }; passo();
};
/* toca só o trecho de uma cena, com todas as vozes dela */
function tocarTrecho(v, c, fim) { if (Tocador.tocando) { Tocador.parar(); return false; } const i = inicios(v)[c.id], o = (t, toc) => { if (!toc) { Tocador.ouvintes.delete(o); fim(); } }; Tocador.usar(v); Tocador.t = i; Tocador.tocar({ solo: 'voz', ate: i + c.dur - 0.05 }); Tocador.ouvintes.add(o); }
/* as duas prévias em movimento da escolha de tipo */
function previasDeTipo(box, fn) {
  const op = (id, nome, jeito, cena) => { const b = el('button', 'tipo-v', `<span class="tipo-t"></span><span class="tipo-n"><b>${nome}</b><small>${jeito}</small></span>`); b.dataset.id = id; b.setAttribute('aria-label', `${nome}: ${jeito.toLowerCase()}`); b.onclick = () => fn(id); $('.tipo-t', b).append(cena); box.append(b); };
  const cv = el('canvas'); cv.width = 320; cv.height = 180; const g = cv.getContext('2d'), im = Quadros.pega('previa', () => desenha(0)), v = montarVideo({ roteiro: ROTEIROS.rios, formato: 'h', duracao: 30, estilo: 'doc', voz: 'helena' }), cs = v.cenas.slice(0, 4), p = el('div', 'palco'); let raf, refs, atual = -1, ult = -1;
  op('historia', 'História animada', 'Personagens que falam e vivem uma história', cv); op('imagens', 'Imagens reais', 'Fotos verdadeiras com texto e movimento', p);
  const desenha = t => { const n = Math.floor(t * 12) % 53; if (im.ok && n !== ult) { ult = n; g.drawImage(im.im, n % 8 * 320, Math.floor(n / 8) * 180, 320, 180, 0, 0, 320, 180); } const k = Math.floor(t / 2.6) % cs.length; if (k !== atual) { atual = k; refs = montarCena(p, v, cs[k], { mini: true }); } pintarCena(refs, v, 0.9 + t % 2.6); };
  const t0 = performance.now(), passo = () => { raf = requestAnimationFrame(passo); desenha((performance.now() - t0) / 1000); }; if (RAPIDO.matches) desenha(1.2); else passo();
  return { marcar: id => $$('.tipo-v', box).forEach(b => { b.classList.toggle('on', b.dataset.id === id); b.setAttribute('aria-pressed', b.dataset.id === id); }), parar: () => cancelAnimationFrame(raf) };
}
const corTrilha = t => getComputedStyle(document.documentElement).getPropertyValue('--t-' + classeTrilha(t)).trim() || '#ccc';

/* ================= CONFERIR ================= */
/* mesma tela do editor: o painel vira a lista de conferência */
function painelConferir(m) {
  const v = V(); m.innerHTML = '<div class="conf-rola" id="c-rola"></div><div class="conf-fim" id="c-fim"></div>';
  const AUD = [['narr', 'Narração', 'micro'], ['fala', 'Falas dos personagens', 'conversa'], ['efeito', 'Efeitos', 'som'], ['musica', 'Música', 'musica']];
  const tem = k => v.clipes.some(c => c.trilha === k); 
  const lista = () => {
    const av = avisos(v), arr = av.filter(a => a.nivel === 'arrumar').length, r = $('#c-rola'), nOuv = AUD.filter(([k]) => tem(k)).length, jaOuv = AUD.filter(([k]) => tem(k) && v.ouviu[k]).length;
    r.innerHTML = `<h1>Conferir antes do MP4</h1>
      <div class="passo-c ${v.viu ? 'ok' : ''}"><div class="p-cab"><i class="sinal">${ico('certo', 16)}</i><h2>Assista inteiro</h2>${v.viu ? '' : '<button class="bt-texto" id="c-ja">Já assisti no editor</button>'}</div><div class="barra-visto"><i id="c-visto" style="transform:scaleX(${v.viu ? 1 : Ed.visto / Tocador.total})"></i></div></div>
      <div class="passo-c ${jaOuv === nOuv ? 'ok' : ''}"><div class="p-cab"><i class="sinal">${ico('certo', 16)}</i><h2>Escute cada som separado</h2><small>${jaOuv} de ${nOuv}</small></div><div class="c-audios"></div></div>
      <div class="passo-c ${arr ? 'ruim' : 'ok'}"><div class="p-cab"><i class="sinal">${ico(arr ? 'aviso' : 'certo', 16)}</i><h2>${av.length ? plural(av.length, 'aviso', 'avisos') : 'Nenhum problema encontrado'}</h2>${av.filter(a => a.faz && a.nivel === 'arrumar').length > 1 ? '<button class="bt-texto" id="c-todos">Arrumar todos</button>' : ''}</div><div class="c-avisos"></div></div>
      <div class="passo-c ok"><div class="p-cab"><i class="sinal">${ico('certo', 16)}</i><h2>Créditos das imagens</h2>${fotosUsadas(v).length ? `<button class="bt-texto" id="c-cred" aria-expanded="${Ed.mostraCred}">${Ed.mostraCred ? 'Esconder' : 'Ver ' + plural(fotosUsadas(v).length, 'foto', 'fotos')}</button>` : '<small>só desenho nosso</small>'}</div><div class="c-creditos" ${Ed.mostraCred ? '' : 'hidden'}></div></div>`;
    $('#c-ja')?.addEventListener('click', () => { v.viu = true; gravar(); lista(); });
    AUD.filter(([k]) => tem(k)).forEach(([k, nome, ic]) => {
      const d = el('div', 'c-audio' + (v.ouviu[k] ? ' ouvido' : ''), `<span class="t-${k}">${ico(ic, 18)}</span><b>${nome}</b><small>${v.mudo[k] ? 'sem som' : v.ouviu[k] ? 'ouvido' : ''}</small>`);
      const b = botaoOuvir('Ouvir só: ' + nome, () => { if (Tocador.tocando && Tocador.solo === k) { Tocador.parar(); return false; } Tocador.parar(); const ini = inicios(v), c = v.clipes.filter(x => x.trilha === k).sort((a, z) => iniClipe(a, ini) - iniClipe(z, ini))[0]; Tocador.t = Math.max(0, iniClipe(c, ini) - 0.2); Tocador.tocar({ solo: k }); if (!v.ouviu[k]) { v.ouviu[k] = true; gravar(); d.classList.add('ouvido'); $('small', d).textContent = 'ouvido'; const q = AUD.filter(([z]) => tem(z) && v.ouviu[z]).length, pa = d.closest('.passo-c'); $('.p-cab small', pa).textContent = `${q} de ${nOuv}`; pa.classList.toggle('ok', q === nOuv); fim(); } });
      d.prepend(b); $('.c-audios').append(d);
    });
    const cx = $('.c-avisos'); av.forEach(a => {
      const d = el('div', 'c-aviso ' + a.nivel, `<b>${esc(a.titulo)}</b><p>${esc(a.texto)}</p>`), z = el('div', 'c-ac');
      if (a.faz) { const b = el('button', 'bt pq', esc(a.conserto)); b.onclick = () => { mudar(a.conserto, a.faz); recado('Arrumado.', 'Desfazer', () => { desfazer(); }); }; z.append(b); }
      if (a.cena) { const b = el('button', 'bt-texto', a.trocarFoto ? 'Trocar a foto' : 'Ver'); b.onclick = () => irParaAviso(a); z.append(b); }
      if (a.nivel === 'olhar') { const b = el('button', 'bt-texto', 'Tudo bem assim'); b.onclick = () => { v.aceitos.push(a.id); gravar(); lista(); }; z.append(b); }
      d.append(z); cx.append(d);
    });
    $('#c-todos')?.addEventListener('click', () => { mudar('Arrumou todos os avisos', x => { for (let i = 0; i < 12; i++) { const a = avisos(x).find(z => z.nivel === 'arrumar' && z.faz); if (!a) break; a.faz(x); } }); recado('Tudo arrumado.', 'Desfazer', desfazer); });
    if ($('#c-cred')) $('#c-cred').onclick = () => { Ed.mostraCred = !Ed.mostraCred; lista(); };
    fotosUsadas(v).forEach(f => $('.c-creditos').append(el('div', 'credito', `<img src="${f.mini}" alt=""><span><b>${esc(f.titulo)}</b><small>${esc(f.autor)} · ${esc(f.licenca)}${f.pagina ? ` · <a href="${esc(f.pagina)}" target="_blank" rel="noopener">${esc(f.fonte)}</a>` : ''}</small></span>`)));
    fim();
  };
  const fim = () => {
    const f = $('#c-fim'); if (!f || Ed.mp4H) return; const arr = avisos(v).filter(a => a.nivel === 'arrumar').length, falta = [];
    if (!v.viu) falta.push('assistir inteiro'); const s = AUD.filter(([k]) => tem(k) && !v.ouviu[k]).length; if (s) falta.push(`escutar ${plural(s, 'som', 'sons')}`); const esp = Refazer.daVez(v).map(z => v.cenas.findIndex(c => c.id === z.cena) + 1); if (esp.length) falta.push(esp.length === 1 ? `terminar de refazer a cena ${esp[0]}` : `terminar de refazer ${esp.length} cenas`); if (arr) falta.push(`resolver ${plural(arr, 'aviso', 'avisos')}`);
    if (v.situacao === 'pronto' && v.aprovado) {
      f.innerHTML = `<p class="feito"><b>${esc(nomeArquivo(v))}.mp4</b><br><small>Simulação: nenhum arquivo de vídeo foi gravado. No programa de verdade ele ficaria na pasta Vídeos.</small></p><div class="c-ac"><button class="bt" id="f-leg">${ico('baixar', 18)}Legenda</button><button class="bt" id="f-cred">${ico('baixar', 18)}Créditos</button><button class="bt bt-1" id="f-meus">Ir para Meus vídeos</button></div>`;
      $('#f-leg').onclick = () => { baixarTexto(nomeArquivo(v) + '.srt', arquivoLegenda(v)); recado('Legenda salva na pasta de downloads.'); }; $('#f-cred').onclick = () => { baixarTexto(nomeArquivo(v) + '-creditos.txt', arquivoCreditos(v)); recado('Créditos salvos na pasta de downloads.'); }; $('#f-meus').onclick = () => ir('meus'); return;
    }
    f.innerHTML = `<label class="marca-op ${falta.length ? 'nao' : ''}"><input type="checkbox" id="c-ok" ${v.aprovado ? 'checked' : ''} ${falta.length ? 'disabled' : ''}> <span>Vi, ouvi e aprovo este vídeo</span></label><button class="bt bt-1 grande" id="c-mp4" ${v.aprovado && !falta.length ? '' : 'disabled'}>Gerar MP4</button><p class="dica">${falta.length ? 'Falta ' + falta.join(', ').replace(/, ([^,]*)$/, ' e $1') + '.' : v.aprovado ? 'Tudo certo. Pode gerar.' : 'Marque a aprovação para liberar.'}</p>`;
    $('#c-ok').onchange = e => { v.aprovado = e.target.checked; gravar(); fim(); $('#c-ok').focus(); }; $('#c-mp4').onclick = gerar;
  };
  const gerar = () => {
    Tocador.parar(); const tot = Math.round(duracaoTotal(v) * 30), t0 = performance.now(), f = $('#c-fim'), D = 7000;
    f.innerHTML = `<p id="g-t"></p><div class="barra-visto"><i id="g-b"></i></div><button class="bt" id="g-x">Cancelar</button>`;
    const pa = () => { const q = (performance.now() - t0) / D; if (q >= 1) { clearInterval(Ed.mp4H); Ed.mp4H = 0; v.situacao = 'pronto'; v.mudou = Date.now(); gravar(); fim(); recado('MP4 pronto (simulação).'); return; } const k = Math.round(q * tot); $('#g-t').textContent = q < 0.86 ? `Desenhando quadro ${k.toLocaleString('pt-BR')} de ${tot.toLocaleString('pt-BR')}` : 'Juntando imagem e som'; $('#g-b').style.transform = `scaleX(${q})`; };
    Ed.mp4H = setInterval(pa, 80); pa(); $('#g-x').onclick = () => { clearInterval(Ed.mp4H); Ed.mp4H = 0; fim(); recado('Geração cancelada. O vídeo continua aprovado.'); };
  };
  Ed.listaConf = lista; lista();
}

/* controles de tocar, usados no editor e na conferência */
function transporte(no, { cheia, extra } = {}) {
  no.innerHTML = `<button class="bt-ico" data-t="ant" title="Cena anterior" aria-label="Cena anterior">${ico('ant')}</button><button class="bt-play" data-t="play" aria-label="Tocar" title="Tocar (espaço)">${ico('tocar', 22)}</button><button class="bt-ico" data-t="prox" title="Próxima cena" aria-label="Próxima cena">${ico('prox')}</button>
    <span class="tempo"><b>0:00</b> / <span></span></span><input type="range" class="corre" min="0" max="1000" value="0" aria-label="Posição no vídeo"><button class="bt-ico" data-t="som" aria-label="Volume geral" title="Volume geral" aria-haspopup="dialog">${ico('som')}</button><button class="bt-ico" data-t="cheia" title="Tela cheia" aria-label="Tela cheia">${ico('cheia')}</button>`;
  const q = s => $(`[data-t=${s}]`, no), b = $('.tempo b', no), tt = $('.tempo span', no), r = $('.corre', no); let era = null;
  q('play').onclick = () => Tocador.alternar(); if (extra) no.append(extra);
  const pula = d => { const v = V(), k = cenaEm(v, Tocador.t); if (!k) return; const ini = inicios(v), i = d < 0 ? (k.local > 0.8 ? k.i : k.i - 1) : k.i + 1, c = v.cenas[i]; if (c) Tocador.ir(ini[c.id] + (Tocador.tocando ? 0 : Math.min(1.6, c.dur * 0.6))); else if (d < 0) Tocador.ir(0); };
  q('ant').onclick = () => pula(-1); q('prox').onclick = () => pula(1);
  q('som').onclick = e => { const n = el('div', 'vol-geral', `<input type="range" min="0" max="100" value="${Som.mestre * 100}" aria-label="Volume geral">`); $('input', n).oninput = z => { Som.mestre = z.target.value / 100; q('som').innerHTML = ico(Som.mestre ? 'som' : 'mudo'); if (V()) Som.volumes(V(), Tocador.solo); }; abrirPop(e.currentTarget, n, { lado: 'cima', rotulo: 'Volume geral' }); };
  q('cheia').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else cheia.requestFullscreen?.().catch(() => recado('O navegador não deixou abrir em tela cheia.')); };
  r.oninput = () => Tocador.ir(r.value / 1000 * Tocador.total);
  return (t, toc) => { const k = V() && cenaEm(V(), t); q('ant').disabled = t < 0.05; q('prox').disabled = !k || k.i >= V().cenas.length - 1; b.textContent = tempo(t); tt.textContent = tempo(Tocador.total); if (document.activeElement !== r || toc) r.value = Tocador.total ? t / Tocador.total * 1000 : 0; r.style.setProperty('--p', (Tocador.total ? t / Tocador.total * 100 : 0) + '%'); if (era !== toc) { era = toc; q('play').innerHTML = ico(toc ? 'pausar' : 'tocar', 22); q('play').setAttribute('aria-label', toc ? 'Pausar' : 'Tocar'); } };
}

/* ================= MEUS VÍDEOS ================= */
const SITU = { fazendo: 'Sendo feito', conferir: 'Pronto para ver', editando: 'Em edição', pronto: 'MP4 gerado' };
TELAS.meus = m => {
  m.innerHTML = `<div class="meus"><div class="meus-topo"><h1>Meus vídeos</h1><label class="busca">${ico('lupa', 18)}<input id="m-q" placeholder="Procurar pelo nome" aria-label="Procurar pelo nome"></label><button class="bt bt-1" id="m-novo">${ico('mais', 18)}Criar vídeo</button></div><div id="m-lista"></div></div>`;
  $('#m-novo').onclick = () => ir('criar'); const q = $('#m-q');
  const lista = () => {
    const t = soFrase(q.value).trim(), l = App.videos.filter(v => soFrase(v.nome).includes(t)), box = $('#m-lista'); box.replaceChildren();
    if (!l.length) { box.append(el('div', 'vazio', App.videos.length ? `<p>Nenhum vídeo com “${esc(q.value)}”.</p>` : '<p>Você ainda não tem vídeos. Escolha um tema e o primeiro sai sozinho.</p>')); return; }
    l.forEach(v => {
      const faz = App.fila.find(f => f.vid === v.id), a = el('article', 'fita f-' + v.formato), abre = () => ir(faz ? 'andamento' : v.situacao === 'pronto' ? 'conferir' : 'editor', v.id);
      const r = el('button', 'fita-rolo'); r.setAttribute('aria-label', 'Abrir ' + v.nome); r.onclick = abre;
      if (faz) r.append(el('span', 'fita-faz', 'Ainda sendo feito')); else v.cenas.slice(0, v.formato === 'v' ? 12 : 7).forEach(c => { const x = el('span', 'fita-q'); x.append(miniatura(v, c)); r.append(x); });
      const d = el('div', 'fita-info', `<div><h2>${esc(v.nome)}</h2><p><span class="situ s-${v.situacao}">${SITU[v.situacao]}</span> · ${tempo(duracaoTotal(v))} · ${porId(FORMATOS, v.formato).nome} · ${v.tipo === 'historia' ? 'História animada' : porId(ESTILOS, v.estilo).nome} · ${quando(v.mudou)}</p></div>`), z = el('div', 'c-ac');
      const b = el('button', 'bt', faz ? 'Ver andamento' : v.situacao === 'pronto' ? 'Ver entrega' : 'Editar'); b.onclick = abre; z.append(b);
      if (!faz) {
        if (v.situacao === 'pronto') { const e = el('button', 'bt', 'Editar'); e.onclick = () => ir('editor', v.id); z.append(e); }
        const p = el('button', 'bt-ico', ico('pontos')); p.setAttribute('aria-label', 'Mais ações para ' + v.nome); p.title = 'Mais ações'; p.setAttribute('aria-haspopup', 'dialog');
        p.onclick = () => { const n = el('div', 'menu'); const it = (i, t, fn) => { const x = el('button', '', ico(i, 18) + t); x.onclick = () => { fecharPop(false); fn(); }; n.append(x); };
          it('lapis', 'Mudar o nome', () => { const h = $('h2', d); h.contentEditable = 'plaintext-only'; h.focus(); getSelection().selectAllChildren(h); const ok = () => { h.contentEditable = 'false'; const t = h.textContent.trim(); if (t && t !== v.nome) { v.nome = t; v.mudou = Date.now(); delete historicos[v.id]; gravar(); } h.textContent = v.nome; }; h.onblur = ok; h.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); h.blur(); } if (e.key === 'Escape') { h.textContent = v.nome; h.blur(); } }; });
          it('copiar', 'Fazer uma cópia', () => { const c = clonar(v); c.id = uid(); c.cenas.filter(ehAnim).forEach(x => Refazer.herdar(v, x, x, c)); c.nome = v.nome + ' (cópia)'; c.mudou = Date.now(); c.situacao = 'editando'; c.aprovado = false; App.videos.splice(App.videos.indexOf(v) + 1, 0, c); gravar(); lista(); recado('Cópia criada.'); });
          it('lixo', 'Apagar', () => { const i = App.videos.indexOf(v); App.videos.splice(i, 1); gravar(); lista(); recado(`“${v.nome}” apagado.`, 'Desfazer', () => { App.videos.splice(i, 0, v); gravar(); if (App.tela === 'meus') ir('meus'); }, 8000); });
          abrirPop(p, n, { rotulo: 'Ações do vídeo' }); };
        z.append(p);
      }
      d.append(z); a.append(r, d); box.append(a);
    });
  };
  q.oninput = lista; lista();
};
