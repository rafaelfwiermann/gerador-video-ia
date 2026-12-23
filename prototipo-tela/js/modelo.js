/* Estado, montagem do vídeo de exemplo, histórico (desfazer) e conferência. */

const uid = () => Math.random().toString(36).slice(2, 8);
const lim = (x, a, b) => Math.max(a, Math.min(b, x));
const arred = (x, c = 100) => Math.round(x * c) / c;
const clonar = o => JSON.parse(JSON.stringify(o));
const porId = (l, id) => l.find(x => x.id === id);
const semAcento = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function tempo(s, decimos) {
  s = Math.max(0, s);
  const m = Math.floor(s / 60), r = s - m * 60;
  return m + ':' + (decimos ? r.toFixed(1).padStart(4, '0') : String(Math.floor(r + 1e-6)).padStart(2, '0'));
}
function segundos(s) { return arred(s, 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s'; }

/* ---------- fala: quanto dura e quando cada palavra é dita ---------- */
/* medido com as vozes locais do Windows (Maria e Daniel): letras por segundo e pausas */
const LETRAS_POR_SEG = 13.4, PAUSA_FRASE = 0.72, PAUSA_VIRGULA = 0.24;
const pausaDepois = p => (/[.?!:;…]["”]?$/.test(p) ? PAUSA_FRASE : /,$/.test(p) ? PAUSA_VIRGULA : 0);
const soltas = t => t.trim().split(/\s+/).filter(Boolean);
function tempoCru(ps) { let t = 0.12; return { ws: ps.map((p, i) => { const d = (p.length + 1) / LETRAS_POR_SEG, w = { p, ini: t, fim: t + d }; t += d + (i < ps.length - 1 ? pausaDepois(p) : 0); return w; }), tot: t + 0.12 }; }
function duracaoFala(texto, voz) { const v = porId(VOZES, voz) || VOZES[0]; return arred(Math.max(0.7, tempoCru(soltas(texto)).tot / v.ritmo)); }
const cachePalavras = new Map();
function palavras(clipe) {
  const ch = clipe.texto + '|' + clipe.nat;
  if (cachePalavras.has(ch)) return cachePalavras.get(ch);
  const c = tempoCru(soltas(clipe.texto)), k = clipe.nat / c.tot, r = c.ws.map(w => ({ p: w.p, ini: w.ini * k, fim: w.fim * k }));
  if (cachePalavras.size > 400) cachePalavras.clear();
  cachePalavras.set(ch, r);
  return r;
}
/* só as palavras que sobraram depois de aparar o áudio */
function palavrasVisiveis(c) { return palavras(c).filter(w => (w.ini + w.fim) / 2 >= c.a && (w.ini + w.fim) / 2 <= c.a + c.dur); }

/* ---------- sincronia: elementos presos a palavras da fala ----------
   e.presos[k] = { clipe, i, palavra, conferir }. Textos usam só o k = 0; passos e comparação têm um por item. */
const soLetras = p => semAcento(p).replace(/[^a-z0-9]/g, '');
const limpaPalavra = p => p.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
function prender(clipe, i) { return { clipe: clipe.id, i, palavra: limpaPalavra(palavras(clipe)[i].p) }; }
function acharPalavra(clipe, txt, perto = 0) {
  const ps = palavras(clipe), q = soLetras(txt); let m = -1;
  ps.forEach((w, i) => { if (soLetras(w.p) === q && (m < 0 || Math.abs(i - perto) < Math.abs(m - perto))) m = i; });
  return m;
}
/* instante, dentro da cena, em que a palavra presa é dita */
function instantePreso(v, p) {
  const c = p && porId(v.clipes, p.clipe); if (!c) return null;
  const w = palavras(c)[p.i]; return w ? Math.max(0, c.ini - c.a + w.ini - 0.12) : null;
}
function presosDa(v, clipeId) {
  const r = [];
  v.cenas.forEach(c => c.els.forEach(e => (e.presos || []).forEach((p, k) => { if (p && p.clipe === clipeId) r.push({ cena: c, e, k, p }); })));
  return r;
}
function falaDaCena(v, cenaId) { return v.clipes.find(c => c.trilha === 'narr' && c.cena === cenaId) || v.clipes.find(c => c.trilha === 'fala' && c.cena === cenaId); }
function nomeDoElemento(e, k = 0) {
  const s = e.tipo === 'anim' ? (e.itens[k] ? nomeAcao(e.itens[k]) : 'Cena animada') : e.tipo === 'passos' ? e.itens[k] : e.tipo === 'comparar' ? e.itens[k].r : e.tipo === 'persona' ? 'Personagem' : e.tipo === 'foto' ? 'Foto' : e.texto;
  return s.length > 30 ? s.slice(0, 28).trim() + '…' : s;
}
/* efeitos sonoros presos andam junto com a palavra */
function sincronizar(v) {
  v.cenas.forEach(c => c.els.forEach(e => { if (e.presos) e.presos = e.presos.map(p => (p && porId(v.clipes, p.clipe) ? p : null)); }));
  v.clipes.forEach(c => { if (!c.preso) return; const t = instantePreso(v, c.preso); if (t == null) c.preso = null; else c.ini = arred(t); });
}
/* a fala mudou: quem achou a mesma palavra segue; quem não achou vai para o ponto mais próximo e pede conferência */
function reprender(v, clipe, qtdAntes) {
  const r = { seguiram: 0, conferir: 0 }, n = palavras(clipe).length;
  const um = p => {
    if (!n) return null;
    const i = acharPalavra(clipe, p.palavra, p.i);
    if (i >= 0) { r.seguiram++; return { clipe: p.clipe, i, palavra: p.palavra }; }
    r.conferir++;
    const j = Math.min(n - 1, Math.round(p.i / Math.max(1, qtdAntes - 1) * (n - 1)));
    return { ...prender(clipe, j), conferir: p.conferir || p.palavra };
  };
  presosDa(v, clipe.id).forEach(({ e, k }) => { e.presos[k] = um(e.presos[k]); });
  v.clipes.filter(c => c.preso && c.preso.clipe === clipe.id).forEach(c => { const a = { ...r }; c.preso = um(c.preso); Object.assign(r, a); });
  return r;
}

/* ---------- montar vídeo ---------- */
const ENTRADAS = [
  { id: 'sobe', nome: 'Sobe' }, { id: 'aparece', nome: 'Aparece' }, { id: 'digita', nome: 'Digita' },
  { id: 'cresce', nome: 'Cresce' }, { id: 'nenhuma', nome: 'Já está lá' },
];
const PASSAGENS = [{ id: 'corte', nome: 'Corte seco' }, { id: 'escurece', nome: 'Escurece' }, { id: 'desliza', nome: 'Desliza' }];
const ARES = [
  { id: '', nome: 'Nada' }, { id: 'vento', nome: 'Vento' }, { id: 'chuva', nome: 'Chuva' },
  { id: 'poeira', nome: 'Poeira de luz' }, { id: 'bolhas', nome: 'Bolhas' },
];
const TIPOS_CENA = [
  { id: 'foto', nome: 'Foto com frase' }, { id: 'numero', nome: 'Número grande' }, { id: 'passos', nome: 'Três passos' },
  { id: 'comparar', nome: 'Comparação' }, { id: 'fala', nome: 'Personagem falando' },
];

function elementosDaCena(c, persona, i) {
  const e = [];
  const zooms = ['aproxima', 'direita', 'afasta', 'esquerda'];
  e.push({ id: uid(), tipo: 'foto', foto: c.foto, zoom: 1, px: 50, py: 50, camera: zooms[i % 4] });
  const t = (papel, texto, at, entra, x = {}) => e.push({ id: uid(), tipo: 'texto', papel, texto, tam: 1, cor: null, entra, at, ...x });
  if (c.kicker) t('chapeu', c.kicker, 0.15, 'aparece');
  if (c.k === 'abertura') t('titulo', c.titulo, 0.35, 'sobe');
  if (c.k === 'foto' || c.k === 'final') t('frase', c.frase, 0.4, 'sobe');
  if (c.k === 'numero') { t('numero', c.numero, 0.3, 'conta'); t('rotulo', c.rotulo, 0.9, 'aparece'); }
  if (c.k === 'passos') { t('topico', c.titulo, 0.15, 'aparece'); e.push({ id: uid(), tipo: 'passos', papel: 'passos', itens: [...c.itens], tam: 1, cor: null, at: 0.5 }); }
  if (c.k === 'comparar') { t('topico', c.titulo, 0.15, 'aparece'); e.push({ id: uid(), tipo: 'comparar', papel: 'comparar', itens: c.itens.map(([r, v, x]) => ({ r, v, x })), tam: 1, cor: null, at: 0.4 }); }
  if (c.k === 'fala') { e.push({ id: uid(), tipo: 'persona', papel: 'persona', forma: persona.forma, cor: persona.cor, tam: 1, at: 0.1 }); t('balao', c.fala, 0.35, 'cresce'); }
  return e;
}

function montarVideo({ roteiro, formato, duracao, estilo, voz }) {
  const nicho = porId(NICHOS, roteiro.nicho);
  const cenasR = roteiro.cenas.filter(c => c.d <= duracao);
  const v = {
    id: uid(), nome: roteiro.titulo, nicho: nicho.id, cor: nicho.cor, livre: !!roteiro.livre,
    persona: { ...nicho.persona, voz: nicho.id === 'natureza' || nicho.id === 'mar' ? 'nina' : 'pipo' },
    formato, estilo, voz, alvo: duracao, musica: roteiro.musica,
    vol: { narr: 1, fala: 1, efeito: 0.7, musica: 0.3 }, mudo: { narr: false, fala: false, efeito: false, musica: false },
    legenda: { liga: true, tam: 'M', pos: 'baixo', destaque: true },
    cenas: [], clipes: [], situacao: 'conferir', aprovado: false, viu: false, ouviu: {}, aceitos: [], mudou: Date.now(),
  };
  if (roteiro.tipo === 'historia') prepararHistoria(v, roteiro);
  cenasR.forEach((c, i) => {
    const id = uid();
    if (c.k === 'anim') { const n = montarCenaAnim(v, c, id, i); v.cenas.push(n.cena); v.clipes.push(...n.clipes); return; }
    const ehFala = c.k === 'fala';
    const texto = ehFala ? c.fala : c.narr;
    const vz = ehFala ? v.persona.voz : voz;
    const nat = duracaoFala(texto, vz);
    v.cenas.push({ id, k: c.k, dur: arred(nat + 0.9, 10), t0: 0, passa: i === 0 ? 'corte' : (c.k === 'final' ? 'escurece' : i % 3 === 1 ? 'desliza' : 'corte'), ar: c.ar || '', els: elementosDaCena(c, v.persona, i) });
    v.clipes.push({ id: uid(), trilha: ehFala ? 'fala' : 'narr', cena: id, ini: 0.35, a: 0, dur: nat, nat, texto, voz: ehFala ? vz : null, vol: 1 });
    const cl = v.clipes[v.clipes.length - 1], els = v.cenas[v.cenas.length - 1].els;
    const acha = p => { const i = p ? acharPalavra(cl, p) : -1; return i < 0 ? null : prender(cl, i); };
    if (c.w) {
      const alvo = p => els.find(e => e.papel === p);
      if (c.k === 'passos' || c.k === 'comparar') alvo(c.k).presos = c.w.map(acha);
      else if (c.k === 'numero') { alvo('numero').presos = [acha(c.w[0])]; alvo('rotulo').presos = [acha(c.w[1])]; }
      else (alvo('titulo') || alvo('frase')).presos = [acha(c.w[0])];
    }
    (c.ef || []).forEach(([som, ini]) => { const d = porId(EFEITOS, som).dur; v.clipes.push({ id: uid(), trilha: 'efeito', cena: id, ini, a: 0, dur: d, nat: d, som, vol: 1, preso: c.k === 'numero' && c.w ? acha(c.w[0]) : null }); });
  });
  /* respiro entre as falas para chegar perto da duração pedida */
  const respiro = lim((duracao * 0.97 - duracaoTotal(v)) / v.cenas.length, 0, v.tipo === 'historia' ? 0.25 : 0.9); v.cenas.forEach(c => { c.dur = arred(c.dur + respiro, 10); });
  /* um deslize pequeno e realista, para a conferência ter o que apontar */
  const cNum = v.cenas.find(c => c.k === 'numero');
  if (cNum) cNum.els.find(e => e.papel === 'rotulo').tam = 0.55;
  v.clipes.push({ id: uid(), trilha: 'musica', cena: null, ini: 0, a: 0, dur: duracaoTotal(v), nat: 600, ateFim: true, vol: 1 });
  sincronizar(v);
  return v;
}

function novaCena(v, k) {
  const n = porId(NICHOS, v.nicho);
  const base = { k, foto: (FOTOS[v.fotoBase] || FOTOS_LISTA.find(f => f.nicho === v.nicho) || FOTOS_LISTA[0]).id, frase: 'Escreva sua frase', numero: '100', rotulo: 'o que esse número mostra', titulo: 'Título', itens: k === 'comparar' ? [['Primeiro', 40, '40'], ['Segundo', 80, '80']] : ['Um', 'Dois', 'Três'], fala: 'Escreva a minha fala!' };
  const id = uid();
  const cena = { id, k, dur: 4, t0: 0, passa: 'corte', ar: '', els: elementosDaCena(base, v.persona || n.persona, v.cenas.length) };
  const clipes = [];
  if (k === 'fala') { const nat = duracaoFala(base.fala, v.persona.voz); clipes.push({ id: uid(), trilha: 'fala', cena: id, ini: 0.35, a: 0, dur: nat, nat, texto: base.fala, voz: v.persona.voz, vol: 1 }); }
  return { cena, clipes };
}

/* ---------- tempos ---------- */
function duracaoTotal(v) { return arred(v.cenas.reduce((s, c) => s + c.dur, 0)); }
function inicios(v) { const m = {}; let t = 0; for (const c of v.cenas) { m[c.id] = arred(t); t += c.dur; } return m; }
function iniClipe(c, ini) { return c.cena ? (ini[c.cena] || 0) + c.ini : c.ini; }
function cenaEm(v, t) {
  let s = 0;
  for (let i = 0; i < v.cenas.length; i++) { const c = v.cenas[i]; if (t < s + c.dur || i === v.cenas.length - 1) return { c, i, ini: s, local: lim(t - s, 0, c.dur) }; s += c.dur; }
  return null;
}
function ajustarMusica(v) {
  const tot = duracaoTotal(v);
  v.clipes.filter(c => c.trilha === 'musica').forEach(m => {
    if (m.ateFim) m.dur = arred(Math.max(1, tot - m.ini)); else m.dur = arred(Math.min(m.dur, Math.max(0.5, tot - m.ini)));
  });
}
function vozDoClipe(v, c) { return c.voz || (c.trilha === 'fala' ? (c.quem && pessoa(v, c.quem)?.voz) || v.persona.voz : v.voz); }

/* a pessoa mudou o texto falado: a fala é medida de novo e a cena acompanha */
/* cena com várias falas: as que vêm depois andam junto, e a cena estica ou encolhe o mesmo tanto */
function empurrarFalas(v, c, fimAntes) {
  const cena = porId(v.cenas, c.cena), dif = c.ini + c.dur - fimAntes; if (!cena || !dif) return;
  v.clipes.filter(x => x.cena === c.cena && x.id !== c.id && !x.preso && x.ini >= fimAntes - 0.05).forEach(x => { x.ini = arred(x.ini + dif); });
  const fim = Math.max(...falasDaCena(v, c.cena).map(x => x.ini + x.dur)); cena.dur = arred(Math.max(1, cena.dur + dif, fim + 0.4), 10);
}
function trocarFala(v, clipe, texto) {
  const c = porId(v.clipes, clipe), antes = palavras(c).length, fimAntes = c.ini + c.dur;
  c.texto = texto;
  c.nat = duracaoFala(texto || ' ', vozDoClipe(v, c)); c.a = 0; c.dur = c.nat;
  const cena = porId(v.cenas, c.cena);
  if (ehAnim(cena)) empurrarFalas(v, c, fimAntes); else if (cena) cena.dur = arred(Math.max(cena.dur > c.ini + c.dur + 1.6 ? c.ini + c.dur + 0.55 : cena.dur, c.ini + c.dur + 0.3), 10);
  if (c.trilha === 'fala' && cena && !c.quem) { const b = cena.els.find(e => e.papel === 'balao'); if (b) b.texto = texto; }
  return reprender(v, c, antes);
}
function trocarVoz(v, ids, voz) {
  ids.forEach(id => { const c = porId(v.clipes, id); const inteiro = c.a === 0 && Math.abs(c.dur - c.nat) < 0.02, fimAntes = c.ini + c.dur; c.voz = voz; c.nat = duracaoFala(c.texto, vozDoClipe(v, c)); if (inteiro) c.dur = c.nat; else c.dur = Math.min(c.dur, c.nat - c.a);
    const cena = porId(v.cenas, c.cena); if (ehAnim(cena)) empurrarFalas(v, c, fimAntes); else if (cena && cena.dur < c.ini + c.dur + 0.3) cena.dur = arred(c.ini + c.dur + 0.3, 10); });
}

/* ---------- legenda ---------- */
function legendas(v) {
  const ini = inicios(v), max = v.formato === 'h' ? 38 : 22, r = [];
  v.clipes.filter(c => c.trilha === 'narr' || c.trilha === 'fala').forEach(c => {
    const t0 = iniClipe(c, ini) - c.a;
    /* uma frase vira pedaços de tamanho parecido, para não sobrar palavra sozinha */
    const frases = [[]]; palavrasVisiveis(c).forEach(w => { frases[frases.length - 1].push(w); if (/[.?!:]$/.test(w.p)) frases.push([]); });
    frases.filter(f => f.length).forEach(f => {
      const tam = f.reduce((s, w) => s + w.p.length + 1, 0), alvo = tam / Math.ceil(tam / max); let g = null, ac = 0;
      f.forEach(w => { if (!g || ac + w.p.length / 2 > alvo) { g = { clipe: c.id, texto: '', ps: [], ini: t0 + w.ini }; r.push(g); ac = 0; } ac += w.p.length + 1; g.texto += (g.texto ? ' ' : '') + w.p; g.ps.push({ p: w.p, ini: t0 + w.ini, fim: t0 + w.fim }); g.fim = t0 + w.fim; });
    });
  });
  return r.sort((a, b) => a.ini - b.ini);
}
function arquivoLegenda(v) {
  const f = s => { const ms = Math.round(s * 1000); const p = (n, k = 2) => String(n).padStart(k, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
  return legendas(v).map((g, i) => `${i + 1}\r\n${f(g.ini)} --> ${f(g.fim)}\r\n${g.texto}\r\n`).join('\r\n');
}

/* ---------- créditos ---------- */
function fotosUsadas(v) { return [...new Set(v.cenas.flatMap(c => c.els.filter(e => e.tipo === 'foto').map(e => e.foto)))].map(id => FOTOS[id]).filter(Boolean); }
function arquivoCreditos(v) {
  const anim = temAnim(v) ? 'Animação\r\n- Personagens e cenas feitos para este vídeo.\r\n\r\n' : '';
  return `Créditos de "${v.nome}"\r\n\r\n${anim}${fotosUsadas(v).length ? 'Imagens\r\n' : ''}` + fotosUsadas(v).map(f => `- "${f.titulo}", de ${f.autor}. ${f.licenca}${f.licencaUrl ? ' (' + f.licencaUrl + ')' : ''}. ${f.fonte}: ${f.pagina || 'arquivo da pessoa'}`).join('\r\n') + '\r\n\r\nMúsica e efeitos\r\n- Sons de exemplo feitos pelo protótipo.\r\n';
}

/* ---------- conferência ---------- */
const TAM_BASE = { titulo: 13, frase: 8.6, numero: 23, rotulo: 6.4, topico: 6.4, chapeu: 4.4, balao: 6.6 };
function avisos(v) {
  const ini = inicios(v), r = [], n = id => v.cenas.findIndex(c => c.id === id) + 1;
  v.cenas.forEach((c, i) => {
    c.els.forEach(e => {
      if (e.tipo === 'texto' && (TAM_BASE[e.papel] || 6) * e.tam < 4.1) r.push({ id: 'letra-' + e.id, nivel: 'arrumar', titulo: `Letra pequena na cena ${i + 1}`, texto: `“${e.texto.slice(0, 44)}${e.texto.length > 44 ? '…' : ''}” fica difícil de ler no celular.`, cena: c.id, el: e.id, conserto: 'Aumentar a letra', faz: x => { porId(porId(x.cenas, c.id).els, e.id).tam = 1; } });
      if (e.tipo === 'texto' && !e.texto.trim()) r.push({ id: 'vazio-' + e.id, nivel: 'arrumar', titulo: `Texto vazio na cena ${i + 1}`, texto: 'Há uma caixa de texto sem nada escrito.', cena: c.id, el: e.id, conserto: 'Tirar a caixa', faz: x => { const z = porId(x.cenas, c.id); z.els = z.els.filter(y => y.id !== e.id); } });
    });
    if (c.dur < 1.2) r.push({ id: 'curta-' + c.id, nivel: 'olhar', titulo: `Cena ${i + 1} muito curta`, texto: `Dura só ${segundos(c.dur)}. Talvez não dê tempo de entender.`, cena: c.id, conserto: 'Deixar com 2 s', faz: x => { porId(x.cenas, c.id).dur = 2; } });
  });
  const falas = v.clipes.filter(c => (c.trilha === 'narr' || c.trilha === 'fala') && c.texto.trim()).sort((a, b) => iniClipe(a, ini) - iniClipe(b, ini));
  falas.forEach((c, i) => {
    const p = falas[i + 1];
    if (p && iniClipe(c, ini) + c.dur > iniClipe(p, ini) + 0.05) r.push({ id: 'junto-' + c.id, nivel: 'arrumar', titulo: `Duas falas ao mesmo tempo`, texto: `A fala da cena ${n(c.cena)} ainda não acabou quando começa a da cena ${n(p.cena)}.`, cena: c.cena, clipe: c.id, conserto: 'Dar mais tempo à cena', faz: x => {
      const falta = iniClipe(c, inicios(x)) + c.dur - iniClipe(p, inicios(x)) + 0.25;
      if (c.cena === p.cena) porId(x.clipes, p.id).ini = arred(porId(x.clipes, p.id).ini + falta); else { const z = porId(x.cenas, c.cena); z.dur = arred(z.dur + falta, 10); }
    } });
  });
  const tot = duracaoTotal(v), ult = falas[falas.length - 1];
  if (ult && iniClipe(ult, ini) + ult.dur > tot + 0.05) r.push({ id: 'fim-' + ult.id, nivel: 'arrumar', titulo: 'A última fala é cortada', texto: 'O vídeo termina antes de a frase acabar.', cena: ult.cena, clipe: ult.id, conserto: 'Esticar a última cena', faz: x => { const z = x.cenas[x.cenas.length - 1]; z.dur = arred(z.dur + iniClipe(ult, ini) + ult.dur - tot + 0.4, 10); } });
  if (!v.mudo.musica && !v.mudo.narr && v.vol.musica > 0.62 * Math.max(v.vol.narr, 0.05)) r.push({ id: 'musica-alta', nivel: 'arrumar', titulo: 'Música alta demais', texto: 'Ela pode cobrir a voz.', conserto: 'Baixar a música', faz: x => { x.vol.musica = arred(0.3 * x.vol.narr); } });
  v.cenas.forEach((c, i) => c.els.forEach(e => (e.presos || []).forEach((p, k) => {
    if (p && p.conferir) r.push({ id: 'preso-' + e.id + k, nivel: 'arrumar', titulo: `Sincronia para conferir na cena ${i + 1}`, texto: `“${nomeDoElemento(e, k)}” estava preso à palavra “${p.conferir}”, que saiu da fala. Agora aparece em “${p.palavra}”.`, cena: c.id, el: e.id, conserto: 'Está bom assim', faz: x => { delete porId(porId(x.cenas, c.id).els, e.id).presos[k].conferir; } });
  })));
  if (v.mudo.narr || v.vol.narr === 0) r.push({ id: 'sem-narr', nivel: 'olhar', titulo: 'A narração está sem som', texto: 'O vídeo vai sair só com música e efeitos.', conserto: 'Ligar a narração', faz: x => { x.mudo.narr = false; if (!x.vol.narr) x.vol.narr = 1; } });
  if (!v.legenda.liga) r.push({ id: 'sem-legenda', nivel: 'olhar', titulo: 'Legenda desligada', texto: 'Muita gente assiste sem som no celular.', conserto: 'Ligar a legenda', faz: x => { x.legenda.liga = true; } });
  fotosUsadas(v).filter(f => f.cuidado).forEach(f => { const c = v.cenas.find(c => c.els.some(e => e.foto === f.id)); r.push({ id: 'foto-' + f.id, nivel: 'olhar', titulo: `Confira a foto da cena ${n(c.id)}`, texto: f.cuidado, cena: c.id, el: c.els.find(e => e.foto === f.id).id, trocarFoto: true }); });
  if (!v.cenas.length) r.push({ id: 'nada', nivel: 'arrumar', titulo: 'O vídeo está vazio', texto: 'Coloque pelo menos uma cena.' });
  return r.filter(a => !(a.nivel === 'olhar' && v.aceitos.includes(a.id)));
}

/* ---------- histórico ---------- */
const historicos = {};
function hist(v) { return historicos[v.id] || (historicos[v.id] = { pilha: [{ json: JSON.stringify(v), rotulo: 'Vídeo pronto pela primeira vez', autor: 'IA', hora: Date.now() }], pos: 0 }); }

/* Desfaz só o que a IA mudou, mantendo o que a pessoa mexeu depois. */
function achatar(o, cam = '', m = {}) {
  if (Array.isArray(o)) {
    if (o.length && o.every(x => x && typeof x === 'object' && x.id)) { m[cam + '/@ordem'] = o.map(x => x.id).join(','); o.forEach(x => achatar(x, cam + '/#' + x.id, m)); }
    else m[cam] = JSON.stringify(o);
  } else if (o && typeof o === 'object') { for (const k in o) achatar(o[k], cam + '/' + k, m); }
  else m[cam] = o === undefined ? 'null' : JSON.stringify(o);
  return m;
}
function desachatar(m) {
  const listas = {}, raiz = {};
  for (const k in m) if (k.endsWith('/@ordem')) listas[k.slice(0, -7)] = m[k].split(',').filter(Boolean);
  const temFilho = cam => { for (const k in m) if (k.startsWith(cam + '/')) return true; return false; };
  const monta = cam => {
    if (listas[cam]) return listas[cam].filter(id => temFilho(cam + '/#' + id)).map(id => monta(cam + '/#' + id));
    const o = {}, vistos = new Set();
    for (const k in m) { if (!k.startsWith(cam + '/')) continue; const n = k.slice(cam.length + 1).split('/')[0]; if (n[0] === '@' || n[0] === '#' || vistos.has(n)) continue; vistos.add(n); const c = cam + '/' + n; o[n] = c in m ? JSON.parse(m[c]) : monta(c); }
    return o;
  };
  return Object.assign(raiz, monta(''));
}
function desfazerTrecho(atual, antes, depois) {
  const C = achatar(atual), A = achatar(antes), B = achatar(depois), ign = /^\/(mudou|aprovado|viu|ouviu|aceitos|situacao)/;
  let mantidos = 0;
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
    if (A[k] === B[k] || ign.test(k)) continue;
    if (C[k] === B[k]) { if (k in A) C[k] = A[k]; else delete C[k]; } else mantidos++;
  }
  return { video: desachatar(C), mantidos };
}
