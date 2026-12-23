/* Todo o som é feito aqui, em código. A fala usa as vozes que já estão no Windows (só as locais:
   nada é enviado pela internet). Sem voz local, entra um murmúrio no ritmo das palavras. */

const Som = {
  ctx: null, mestre: 1, vozesPC: [], falando: null, fontes: new Set(), prova: null,
  ligar() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C();
    this.saida = c.createGain(); const comp = c.createDynamicsCompressor(); this.saida.connect(comp); comp.connect(c.destination);
    this.bus = {}; ['narr', 'fala', 'efeito', 'musica'].forEach(k => { this.bus[k] = c.createGain(); this.bus[k].connect(this.saida); });
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.ruido = b;
  },
  carregarVozes() {
    if (!window.speechSynthesis) return;
    const f = () => { this.vozesPC = speechSynthesis.getVoices().filter(v => v.localService && /^pt/i.test(v.lang)); };
    f(); speechSynthesis.addEventListener?.('voiceschanged', f);
  },
  vozPC(voz) { const b = voz.base; return this.vozesPC.find(v => v.name.toLowerCase().includes(b)) || this.vozesPC[0]; },
  marcar(no, fim) { this.fontes.add(no); no.onended = () => this.fontes.delete(no); if (fim) no.stop(fim); return no; },
  calar() {
    this.falando = null; if (window.speechSynthesis) speechSynthesis.cancel();
    this.fontes.forEach(n => { try { n.stop(); } catch { } }); this.fontes.clear();
  },
  volumes(v, solo, abafa) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    for (const k in this.bus) { const g = this.ganho(v, k, solo) * (k === 'musica' && abafa ? 0.55 : 1); this.bus[k].gain.setTargetAtTime(g, t, 0.06); }
    this.saida.gain.setTargetAtTime(this.mestre, t, 0.03);
  },
  ganho(v, k, solo) { if (solo === 'voz') return k === 'narr' || k === 'fala' ? 1 : 0; if (solo) return k === solo || k.startsWith(solo + ':') ? Math.max(0.15, v.vol[k]) : 0; return v.mudo[k] ? 0 : v.vol[k]; },

  /* fala um trecho do clipe a partir de um instante dele */
  falar(clipe, voz, de, vol, trilha) {
    const ws = palavrasVisiveis(clipe).filter(w => w.fim > de + 0.05); if (!ws.length) return;
    const pc = this.vozPC(voz);
    if (pc && window.speechSynthesis) {
      if (vol <= 0.01) return;
      const u = new SpeechSynthesisUtterance(ws.map(w => w.p).join(' '));
      u.voice = pc; u.lang = pc.lang; u.pitch = lim(voz.tom, 0, 2); u.rate = lim(voz.ritmo * 1.08, 0.5, 2); u.volume = lim(vol * this.mestre, 0, 1);
      speechSynthesis.cancel(); this.falando = u; speechSynthesis.speak(u);
      return;
    }
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + 0.03;
    ws.forEach(w => {
      const sil = (semAcento(w.p).match(/[aeiou]+/g) || ['a']), d = (w.fim - w.ini) * 0.92 / sil.length;
      sil.forEach((s, i) => { const q = w.ini + i * d - de; if (q >= -0.01) this.silaba(s[0], t0 + Math.max(0, q), d * 0.9, voz, this.bus[trilha] || this.saida, i); });
    });
  },
  silaba(vog, t, d, voz, dest, i) {
    const c = this.ctx, f0 = (voz.base === 'daniel' ? 112 : 190) * (0.7 + 0.3 * voz.tom), F = { a: [800, 1250], e: [480, 1900], i: [310, 2200], o: [500, 950], u: [340, 760] }[vog] || [600, 1200];
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * (1.06 - i * 0.03), t); o.frequency.linearRampToValueAtTime(f0 * 0.94, t + d);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.025); g.gain.setTargetAtTime(0, t + d * 0.65, 0.03); g.connect(dest);
    F.forEach((f, k) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f * voz.formante; b.Q.value = 6; const h = c.createGain(); h.gain.value = k ? 0.5 : 1; o.connect(b); b.connect(h); h.connect(g); });
    o.start(t); this.marcar(o, t + d + 0.15);
  },

  /* efeitos */
  efeito(id, t, dest, vol = 1, de = 0, ate = 99) {
    const c = this.ctx; if (!c) return; dest = dest || this.saida;
    const g = c.createGain(); g.gain.value = vol; g.connect(dest); const D = porId(EFEITOS, id).dur, f = Math.min(D, ate); if (de >= f - 0.05) return;
    const chiado = (tipo, f1, f2, pico, q = 0.8) => { const s = c.createBufferSource(); s.buffer = this.ruido; s.loop = true; const b = c.createBiquadFilter(); b.type = tipo; b.Q.value = q; b.frequency.setValueAtTime(f1, t); b.frequency.linearRampToValueAtTime(f2, t + (f - de)); const e = c.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(pico, t + (f - de) * 0.35); e.gain.linearRampToValueAtTime(0, t + (f - de)); s.connect(b); b.connect(e); e.connect(g); s.start(t); this.marcar(s, t + f - de); };
    const nota = (fr, q, d, pico, tipo = 'sine', fim) => { if (q < de) return; const o = c.createOscillator(); o.type = tipo; const z = t + q - de; o.frequency.setValueAtTime(fr, z); if (fim) o.frequency.exponentialRampToValueAtTime(fim, z + d); const e = c.createGain(); e.gain.setValueAtTime(0, z); e.gain.linearRampToValueAtTime(pico, z + 0.008); e.gain.exponentialRampToValueAtTime(0.001, z + d); o.connect(e); e.connect(g); o.start(z); this.marcar(o, z + d + 0.02); };
    if (id === 'vento') chiado('bandpass', 320, 900, 0.5, 1.4);
    if (id === 'chuva') chiado('highpass', 2400, 2600, 0.16);
    if (id === 'passagem') chiado('bandpass', 400, 3600, 0.5, 1);
    if (id === 'sino') [[660, 1.9, 0.3], [1322, 1.4, 0.16], [1822, 0.9, 0.12], [2710, 0.5, 0.07]].forEach(([fr, d, p]) => nota(fr, 0, d, p));
    if (id === 'ronco') { chiado('lowpass', 90, 420, 1.1); chiado('bandpass', 240, 700, 0.2, 0.7); }
    if (id === 'estouro') { nota(190, 0, 0.5, 0.8, 'sine', 45); chiado('bandpass', 2600, 500, 0.5, 0.6); }
    if (id === 'gota') { nota(520, 0, 0.16, 0.5, 'sine', 1500); nota(760, 0.14, 0.2, 0.25, 'sine', 1900); }
    if (id === 'impacto') { nota(120, 0, 1, 0.9, 'sine', 38); chiado('lowpass', 900, 120, 0.25); }
    if (id === 'plim') { nota(1318, 0, 0.7, 0.24); nota(1976, 0.08, 0.7, 0.18); }
    if (id === 'moeda') { nota(2100, 0, 0.35, 0.16, 'triangle'); nota(2800, 0.09, 0.5, 0.18, 'triangle'); nota(3700, 0.09, 0.3, 0.07); }
    if (id === 'bolhas') for (let i = 0; i < 9; i++) nota(260 + sorte(i) * 500, sorte(i + 20) * 1.3, 0.11, 0.22, 'sine', 700 + sorte(i + 40) * 900);
  },

  /* música: notas decididas pelo tempo; tocar de qualquer ponto dá sempre a mesma melodia */
  notasMusica(m, passo) {
    const comp = Math.floor(passo / 8), s = passo % 8, r = [];
    const H = { calma: [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]], curiosa: [[52, 55, 59], [50, 54, 57], [52, 55, 59], [47, 54, 57]], grande: [[50, 57, 62], [46, 53, 62], [53, 57, 60], [48, 55, 64]] }[m.id][comp % 4];
    if (m.id === 'calma') { if (s === 0) r.push([H[0] - 12, 3.2, 0.16, 'triangle']); if (s % 2 === 0) r.push([H[(s / 2) % 3] + 12, 1.1, 0.09, 'sine']); if (s === 5 && comp % 2) r.push([H[2] + 19, 1.4, 0.05, 'sine']); }
    if (m.id === 'curiosa') { if (s % 4 === 0) r.push([H[s ? 1 : 0] - 12, 0.28, 0.2, 'triangle']); if ([2, 3, 6].includes(s)) r.push([H[(s + comp) % 3] + 12, 0.2, 0.09, 'square']); }
    if (m.id === 'grande') { if (s === 0) H.forEach(n => r.push([n, 3.4, 0.075, 'sawtooth'])); if (s % 2 === 0) r.push([H[(s / 2 + comp) % 3] + 12, 0.5, 0.07, 'triangle']); if (s === 0 || s === 5) r.push([H[0] - 24, 0.9, 0.24, 'sine']); }
    return r;
  },
  tocarNotas(mid, de, ate, base, dest) {
    const c = this.ctx, m = porId(MUSICAS, mid), p = 30 / m.bpm;
    for (let i = Math.max(0, Math.ceil(de / p - 1e-6)); i * p < ate; i++) this.notasMusica(m, i).forEach(([n, d, g, tipo]) => {
      const t = Math.max(c.currentTime, base + i * p), o = c.createOscillator(), e = c.createGain(), f = c.createBiquadFilter(); o.type = tipo; o.frequency.value = 440 * Math.pow(2, (n - 69) / 12); f.type = 'lowpass'; f.frequency.value = tipo === 'sawtooth' ? 900 : tipo === 'square' ? 1300 : 5000;
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g * 1.6, t + (tipo === 'sawtooth' ? 0.4 : 0.012)); e.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(f); f.connect(e); e.connect(dest); o.start(t); this.marcar(o, t + d + 0.03);
    });
  },

  /* provas curtas: ouvir uma voz, música ou efeito fora do vídeo */
  provar(chave, fn, dur, aoFim) {
    const mesma = this.prova && this.prova.chave === chave; this.pararProva(); if (mesma) return false;
    Tocador.parar(); this.ligar();
    if (this.ctx) { const t = this.ctx.currentTime; for (const k in this.bus) this.bus[k].gain.setValueAtTime(1, t); this.saida.gain.setValueAtTime(this.mestre, t); }
    fn(); this.prova = { chave, fim: aoFim, h: setTimeout(() => this.pararProva(), dur * 1000 + 250) };
    return true;
  },
  pararProva() { const p = this.prova; if (!p) return; this.prova = null; clearTimeout(p.h); this.calar(); p.fim && p.fim(); },
  provarFala(chave, texto, vozId, aoFim) { const nat = duracaoFala(texto, vozId); const c = { texto, nat, a: 0, dur: nat }; return this.provar(chave, () => this.falar(c, porId(VOZES, vozId), 0, 1, 'narr'), nat + 0.3, aoFim); },
  provarMusica(id, aoFim) { return this.provar('m-' + id, () => this.tocarNotas(id, 0, 7, this.ctx.currentTime + 0.05, this.saida), 7, aoFim); },
  provarEfeito(id, aoFim) { return this.provar('e-' + id, () => this.efeito(id, this.ctx.currentTime + 0.02, this.saida), porId(EFEITOS, id).dur, aoFim); },
};

/* ---------- tocador: um relógio só para imagem, fala, efeito e música ---------- */
const Tocador = {
  v: null, t: 0, tocando: false, solo: null, ate: null, ouvintes: new Set(), base: 0, feitos: new Set(), musAte: 0,
  usar(v) { if (this.v && v && this.v.id !== v.id) { this.parar(); this.t = 0; } this.v = v; this.ini = v ? inicios(v) : {}; this.total = v ? duracaoTotal(v) : 0; if (this.t > this.total) this.t = this.total; },
  avisar() { this.ouvintes.forEach(f => f(this.t, this.tocando)); },
  ir(t) { const era = this.tocando; if (era) this.parar(true); this.t = lim(t, 0, this.total); if (era) this.tocar({ solo: this.solo, ate: this.ate }); else this.avisar(); },
  tocar({ solo = null, ate = null } = {}) {
    if (!this.v || !this.total) return; Som.pararProva(); Som.ligar();
    if (this.t >= this.total - 0.05) this.t = 0;
    this.solo = solo; this.ate = ate; this.tocando = true; this.feitos.clear(); this.musAte = this.t; this.base = performance.now() / 1000 - this.t; this.dif = Som.ctx ? Som.ctx.currentTime - this.t : 0;
    this.quadro(); this.h = setInterval(() => { if (document.hidden) this.passo(); }, 200);
  },
  parar(quieto) { if (!this.tocando) return; this.tocando = false; cancelAnimationFrame(this.raf); clearInterval(this.h); Som.calar(); if (!quieto) { this.solo = null; this.ate = null; this.avisar(); } },
  alternar() { this.tocando ? this.parar() : this.tocar(); },
  quadro() { if (!this.tocando) return; this.passo(); if (this.tocando) this.raf = requestAnimationFrame(() => this.quadro()); },
  passo() {
    this.t = performance.now() / 1000 - this.base;
    const fim = Math.min(this.ate ?? this.total, this.total);
    if (this.t >= fim) { this.t = fim; const ok = fim >= this.total - 0.01; this.parar(); if (ok) document.dispatchEvent(new CustomEvent('fim-do-video')); return; }
    this.soar(); this.avisar();
  },
  soar() {
    const v = this.v, t = this.t; let abafa = false;
    v.clipes.forEach(c => {
      const i = iniClipe(c, this.ini), f = i + c.dur;
      if (c.trilha === 'musica') {
        if (!Som.ctx || t > f) return; const alvo = Math.min(t + 0.35, f);
        if (alvo > this.musAte) { const de = Math.max(this.musAte, i); if (alvo > de) Som.tocarNotas(v.musica, de - i, alvo - i, this.dif + i, Som.bus.musica); this.musAte = alvo; } return;
      }
      const dentro = t >= i && t < f; if (dentro && c.trilha !== 'efeito') abafa = true;
      if (!dentro || this.feitos.has(c.id)) return; this.feitos.add(c.id);
      const g = Som.ganho(v, trilhaDe(v, c), this.solo);
      if (c.trilha === 'efeito') { if (g > 0 && Som.ctx) Som.efeito(c.som, Som.ctx.currentTime, Som.bus.efeito, c.vol, c.a + t - i, c.a + c.dur); }
      else if (g > 0.01) Som.falar(c, porId(VOZES, vozDoClipe(v, c)), c.a + t - i, g * c.vol, c.trilha);
    });
    Som.volumes(v, this.solo, abafa);
  },
};

/* ---------- ondas: desenhadas a partir do que vai soar ---------- */
function picos(c, v, n) {
  const r = new Float32Array(n);
  if (c.trilha === 'narr' || c.trilha === 'fala') {
    const ps = palavras(c);
    for (let i = 0; i < n; i++) {
      const t = c.a + i / n * c.dur, w = ps.find(p => t >= p.ini && t < p.fim); if (!w) { r[i] = 0.03; continue; }
      const q = (t - w.ini) / (w.fim - w.ini), ch = semAcento(w.p)[Math.floor(q * w.p.length)] || ' ';
      r[i] = (/[aeiou]/.test(ch) ? 0.95 : /[.,?!:;]/.test(ch) ? 0.04 : /[bdgmnlrz]/.test(ch) ? 0.55 : 0.34) * (0.65 + 0.35 * sorte(i + c.texto.length)) * Math.min(1, q * 6 + 0.3);
    }
  } else if (c.trilha === 'efeito') {
    const rapido = ['gota', 'impacto', 'plim', 'moeda', 'sino', 'estouro'].includes(c.som);
    for (let i = 0; i < n; i++) { const q = (c.a + i / n * c.dur) / c.nat; r[i] = (rapido ? Math.exp(-q * 4) : Math.sin(Math.PI * Math.min(1, q))) * (0.55 + 0.45 * sorte(i * 3)); }
  } else {
    const m = porId(MUSICAS, v.musica), p = 30 / m.bpm;
    for (let i = 0; i < n; i++) { const t = i / n * c.dur, s = Math.floor(t / p), q = t / p - s, f = Som.notasMusica(m, s).reduce((a, x) => a + x[2], 0); r[i] = Math.min(1, 0.3 + f * 2 * Math.exp(-q * 2)) * (0.75 + 0.25 * sorte(i)) * Math.min(1, t / 1.2, (c.dur - t) / 1.5 + 0.1); }
  }
  return r;
}
function desenharOnda(cv, c, v, larg, alt, cor, vol) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.max(4, Math.min(4096, Math.round(larg * dpr))), H = Math.round(alt * dpr);
  if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H;
  const g = cv.getContext('2d'); g.clearRect(0, 0, W, H); g.fillStyle = cor;
  const passo = 3 * dpr, n = Math.max(2, Math.floor(W / passo)), p = picos(c, v, n), k = 0.25 + 0.75 * Math.min(1, vol);
  for (let i = 0; i < n; i++) { const h = Math.max(dpr, p[i] * k * H * 0.94); g.fillRect(i * passo, (H - h) / 2, passo * 0.62, h); }
}
