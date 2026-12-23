/**
 * Conferir antes do MP4: assistir inteiro, escutar cada som, resolver os avisos, aprovar e gerar.
 * O que a pessoa já viu e ouviu vale só para o vídeo daquele jeito; se algo muda, pede para ver de novo.
 */
import { $, botao, el, esc, plural } from '../base.js';
import { abrirJanelinha, fecharJanelinha, recado } from '../avisos.js';
import { atual } from '../aberto.js';
import { nomeDaPeca } from '../descrever.js';
import { ico } from '../icones.js';
import { naPrevia, pedir } from '../servidor.js';
import { ouvirSo } from './abas/sons.js';
import { aceitarAvisos, consertarAviso } from './acoes.js';
import { botaoOuvir } from './campos.js';
import { acharPeca, cenaPorId, ed, mostrarCena, selecionar, sinal } from './estado.js';
import { abrirFotos } from './imagem.js';
import { sonsDaTrilha, trilhas } from './trilhas.js';

const VIVO = ['esperando', 'fazendo'];

/* ---------- o que a pessoa já viu e ouviu ---------- */

const cadernos = new Map();
function caderno() {
  // Aceitar um aviso não muda nada do que se vê ou ouve.
  const versao = atual.historico.mudancas.find((m) => !m.onde.length || m.onde.some((o) => !o.startsWith('avisosAceitos')))?.versao;
  if (!cadernos.has(atual.id)) cadernos.set(atual.id, { ouviu: new Set() });
  const c = cadernos.get(atual.id);
  if (c.versao !== versao) Object.assign(c, { versao, partes: new Set(), disse: false });
  return c;
}
const aprovado = () => Boolean(atual.dados.aprovado.video);
/** De 0 a 1, em pedaços de meio segundo que tocaram com som. */
const quantoViu = (c) => Math.min(1, c.partes.size / Math.max(1, Math.floor(atual.linha.duracao * 2 * 0.97)));
const viu = (c) => aprovado() || c.disse || quantoViu(c) === 1;

let ultimo = null;
/** Chamado a cada quadro da prévia. */
export function anotarVisto({ tempo, tocando }) {
  if (!tocando || !ed.previa.volume) {
    ultimo = null;
    return;
  }
  const c = caderno();
  const antes = viu(c);
  const de = ultimo !== null && tempo > ultimo && tempo - ultimo < 1 ? ultimo : tempo;
  for (let i = Math.floor(de * 2); i <= Math.floor(tempo * 2); i++) c.partes.add(i);
  ultimo = tempo;
  const barra = $('#c-visto');
  if (barra) barra.style.transform = `scaleX(${antes ? 1 : quantoViu(c)})`;
  if (barra && !antes && viu(c)) sinal('painel');
}

/** Muda quando o som da trilha muda: outra voz, outro volume, outro corte. */
const assinatura = (t) => `${t.id} ${JSON.stringify(sonsDaTrilha(t.id).map((s) => [s.arquivo, s.volume, s.corte]))}`;
const calada = (t) => t.mudo || t.volume === 0;
const paraOuvir = () => trilhas().filter((t) => !t.vazia);
const ouviu = (t) => aprovado() || caderno().ouviu.has(assinatura(t));

/* ---------- avisos ---------- */

let verificado = { id: null, versao: 0, problemas: [] };
/** Lê os avisos de novo. Quem mostra escuta o sinal "verificou". */
export async function verificar() {
  const id = atual?.id;
  if (!id) return;
  const r = await pedir('verificar', { video: id });
  if (!r.ok || atual?.id !== id || (verificado.id === id && r.dados.versao < verificado.versao)) return;
  verificado = { id, versao: r.dados.versao, problemas: r.dados.problemas };
  sinal('verificou');
}

const TITULOS = {
  sem_cenas: 'O vídeo está vazio',
  sem_voz: 'Falta gravar a voz',
  voz_de_teste: 'A voz é de teste',
  sem_animacao: 'Falta o desenho',
  animacao_de_teste: 'O desenho é de teste',
  cena_vazia: 'Cena vazia',
  sem_foto: 'Falta a foto',
  cena_curta: 'Cena muito curta',
  palavra_sumiu: 'Sincronia para conferir',
  sai_antes: 'Some antes de aparecer',
  letra_pequena: 'Letra pequena',
  sem_licenca: 'Arquivo sem licença',
  pede_credito: 'Pede crédito',
  narracao_muda: 'Narração sem som',
  musica_alta: 'Música alta',
  sem_legenda: 'Legenda desligada',
  arquivo_trocado: 'Arquivo trocado',
  acao_parecida: 'A ação será outra',
  objeto_parecido: 'O objeto será outro',
  lugar_parecido: 'O lugar será outro',
  personagem_parecido: 'O desenho só tem pessoas',
  acao_sem_personagem: 'Ação sem ninguém',
  cena_lotada: 'Gente demais na cena',
};
/** Avisos iguais em muitas cenas viram um só. */
const JUNTOS = {
  sem_voz: (n) => `${plural(n, 'fala precisa', 'falas precisam')} ser gravada${n > 1 ? 's' : ''}.`,
  sem_animacao: (n) => `${plural(n, 'cena espera', 'cenas esperam')} o desenho.`,
  animacao_de_teste: (n) => `${plural(n, 'cena usa', 'cenas usam')} quadrados coloridos no lugar do desenho. O aviso sai quando o desenho de verdade for ligado.`,
  pede_credito: (n) => `${plural(n, 'arquivo pede', 'arquivos pedem')} o nome do autor na descrição do vídeo. O texto sai pronto no botão “Créditos”.`,
};
const TEXTOS = { voz_de_teste: 'São apitos no lugar da fala. O aviso sai quando a voz de verdade for ligada e gravada.' };
/** Estes a pessoa não resolve sozinha, e o topo já avisa: não ficam por cima da imagem. */
const DE_TESTE = ['voz_de_teste', 'animacao_de_teste'];

function avisos() {
  if (verificado.id !== atual.id) return [];
  const grupos = new Map();
  for (const p of verificado.problemas) {
    if (p.aceito) continue;
    const chave = JUNTOS[p.codigo] ? p.codigo : p.id;
    if (!grupos.has(chave)) grupos.set(chave, { ...p, ids: [] });
    grupos.get(chave).ids.push(p.id);
  }
  return [...grupos.values()].toSorted((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === 'arrumar' ? -1 : 1));
}

function verAviso(p) {
  sinal('editar');
  const aba = { sem_legenda: 'visual', narracao_muda: 'sons', musica_alta: 'sons' }[p.codigo];
  if (aba) {
    Object.assign(ed, { aba, lado: true });
    return void sinal('painel');
  }
  const cena = p.cena ? cenaPorId(p.cena) : atual.cenas.find((c) => c.elementos.some((e) => e.midia === p.peca));
  if (!cena) return;
  mostrarCena(cena.id);
  if (p.codigo === 'sem_foto') return void abrirFotos(cena.id, null);
  const id = p.cena ? p.peca : cena.elementos.find((e) => e.midia === p.peca)?.id;
  if (!id || !acharPeca(cena, id)) return void selecionar({ tipo: 'cena', cena: cena.id, id: cena.id });
  const tipo = cena.falas.some((f) => f.id === id) ? 'fala' : cena.sons.some((s) => s.id === id) ? 'som' : 'peca';
  ed.aberta = id;
  selecionar({ tipo, cena: cena.id, id });
}

function cartao(p, antes = () => {}) {
  const no = el('div', `c-aviso ${p.nivel}`, `<b>${esc(TITULOS[p.codigo] ?? 'Para conferir')}</b><p>${esc(JUNTOS[p.codigo]?.(p.ids.length) ?? TEXTOS[p.codigo] ?? p.texto)}</p>`);
  const acoes = el('div', 'c-ac');
  const fazendo = ['sem_voz', 'sem_foto', 'sem_animacao'].includes(p.codigo) && atual.trabalhos.some((t) => ['vozes', 'produzir', 'animacoes'].includes(t.tipo) && VIVO.includes(t.estado));
  const acao = (classe, nome, fazer) =>
    acoes.append(
      botao(classe, esc(nome), () => {
        antes();
        void fazer();
      }),
    );
  if (fazendo) acoes.append(el('small', '', 'Fazendo agora…'));
  else if (p.conserto) acao('bt pq', p.conserto, () => consertarAviso(p.id));
  if (p.cena || p.codigo === 'sem_licenca' || ['sem_legenda', 'narracao_muda', 'musica_alta'].includes(p.codigo)) {
    acao('bt-texto', p.codigo === 'sem_foto' ? 'Escolher a foto' : 'Ver', () => verAviso(p));
  }
  if (p.nivel === 'olhar') acao('bt-texto', 'Tudo bem assim', () => aceitarAvisos(p.ids));
  if (acoes.childElementCount) no.append(acoes);
  return no;
}

/** O que impede o MP4, no canto da imagem, enquanto se edita. */
export function alerta(visor) {
  const canto = el('div');
  canto.id = 'alerta';
  visor.append(canto);
  return () => {
    const lista = ed.conferindo ? [] : avisos().filter((p) => p.nivel === 'arrumar' && !DE_TESTE.includes(p.codigo) && p.codigo !== 'sem_cenas');
    if (!lista.length) return void canto.replaceChildren();
    const b = botao('alerta-bt', `${ico('aviso', 16)}${plural(lista.length, 'ponto para arrumar', 'pontos para arrumar')}`, () => {
      const no = el('div', '', '<h3>Falta arrumar para o MP4</h3>');
      no.append(...lista.map((p) => cartao(p, () => fecharJanelinha(false))));
      abrirJanelinha(b, no, { classe: 'pop-alerta', nome: 'Pontos para arrumar' });
    });
    b.setAttribute('aria-haspopup', 'dialog');
    return void canto.replaceChildren(b);
  };
}

/* ---------- medir a imagem ---------- */

const NA_IMAGEM = [
  [/contrast/i, 'com pouco contraste com o fundo'],
  [/overlap|occlu|cover/i, 'coberto por outra coisa'],
  [/clip|overflow|outside|offscreen|off_|bounds|canvas/i, 'cortado ou fora da tela'],
];
let medida = { id: null, versao: 0, achados: null };
let medindo = false;

async function medir() {
  const { id } = atual;
  medindo = true;
  sinal('painel');
  const r = await pedir('conferir_imagem', { video: id });
  medindo = false;
  if (atual?.id !== id) return;
  if (r.ok) {
    const achados = new Map();
    for (const p of r.dados.problemas) {
      const defeito = NA_IMAGEM.find(([regra]) => regra.test(p.codigo))?.[1] ?? 'para olhar de perto';
      achados.set(`${p.cena}/${p.peca}/${defeito}`, { ...p, defeito });
    }
    medida = { id, versao: r.dados.versao, achados: [...achados.values()] };
  } else recado(r.erro.mensagem, null, null, 8000);
  sinal('painel');
}

function daImagem() {
  const no = el('div', 'c-medir');
  const valida = medida.id === atual.id && medida.versao === atual.versao;
  const b = botao('bt-texto', medindo ? 'Medindo a imagem…' : 'Procurar texto cortado ou coberto', medir);
  b.disabled = medindo;
  no.append(b);
  if (!valida || medindo) return no;
  if (!medida.achados.length) no.append(el('p', 'dica', 'Nada cortado, coberto ou difícil de ler.'));
  for (const a of medida.achados) {
    const cena = a.cena && cenaPorId(a.cena);
    const peca = cena && a.peca && acharPeca(cena, a.peca)?.peca;
    const n = atual.cenas.indexOf(cena) + 1;
    const cartaoDele = el('div', 'c-aviso olhar', `<b>${cena ? `Cena ${n}` : 'No vídeo'}</b><p>${esc(peca ? nomeDaPeca(peca) : 'Algo')} ${a.defeito}.</p>`);
    if (cena) cartaoDele.append(botao('bt-texto', 'Ver', () => verAviso({ codigo: '', cena: a.cena, peca: a.peca })));
    no.append(cartaoDele);
  }
  return no;
}

/* ---------- créditos, legenda e o arquivo ---------- */

let mostraCreditos = false;
const imagensUsadas = () => {
  const ids = new Set(atual.cenas.flatMap((c) => c.elementos.flatMap((e) => [e.midia, ...(e.itens ?? []).map((i) => i.midia)])));
  return atual.dados.midias.filter((m) => m.tipo !== 'som' && ids.has(m.id));
};

function salvarTexto(nome, texto) {
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
async function baixar(operacao, oQue) {
  const r = await pedir(operacao, { video: atual.id });
  if (!r.ok) return void recado(r.erro.mensagem);
  if (!r.dados.texto.trim()) return void recado(operacao === 'exportar_creditos' ? 'Nada neste vídeo pede crédito.' : 'Este vídeo não tem falas para a legenda.');
  salvarTexto(r.dados.nome, r.dados.texto);
  recado(`${oQue} na pasta de downloads.`);
}
const botoesDeTexto = () => [
  botao('bt', `${ico('baixar', 18)}Legenda`, () => baixar('exportar_legenda', 'Legenda salva')),
  botao('bt', `${ico('baixar', 18)}Créditos`, () => baixar('exportar_creditos', 'Créditos salvos')),
];

/** O programa já sabe gerar MP4? null enquanto não se sabe. */
let geraMp4 = null;
async function lerPecas() {
  const r = await pedir('opcoes');
  if (!r.ok) return;
  geraMp4 = r.dados.pecas.mp4 !== null;
  sinal('painel');
}

async function aprovar(sim) {
  // Vai com a versão que está na tela, sem tentar de novo: ninguém aprova o que não viu.
  const { id, versao } = atual;
  const r = await pedir(sim ? 'aprovar' : 'retirar_aprovacao', { video: id, oQue: 'video', ...(sim ? { versaoLida: versao } : {}) });
  if (atual?.id !== id) return;
  if (r.ok) atual.dados.aprovado = r.dados.aprovado;
  else recado(r.erro.codigo === 'versao_velha' ? 'O vídeo mudou agora mesmo. Confira de novo antes de aprovar.' : r.erro.mensagem, null, null, 8000);
  sinal('painel');
}
async function gerar() {
  ed.previa.parar();
  const r = await pedir('gerar', { video: atual.id, oQue: 'mp4' });
  if (!r.ok) recado(r.erro.mensagem, null, null, 9000);
}

function fim() {
  const no = el('div', 'conf-fim');
  const mp4 = atual.trabalhos.findLast((t) => t.tipo === 'mp4');
  if (mp4 && VIVO.includes(mp4.estado)) {
    no.append(el('p', '', esc(mp4.texto)), el('div', 'barra-visto', `<i style="transform:scaleX(${mp4.progresso})"></i>`));
    no.append(botao('bt', 'Cancelar', () => pedir('cancelar_geracao', { video: atual.id, trabalho: mp4.id })));
    return no;
  }
  if (mp4?.estado === 'pronto' && aprovado() && mp4.resultado.versao >= caderno().versao) {
    const nome = mp4.resultado.arquivo.split('/').at(-1);
    const salvar = el('a', 'bt bt-1', `${ico('baixar', 18)}Salvar o MP4`);
    salvar.href = `/exportados/${encodeURIComponent(atual.id)}/${encodeURIComponent(nome)}`;
    salvar.download = nome;
    const acoes = el('div', 'c-ac');
    acoes.append(...botoesDeTexto(), salvar);
    no.append(el('p', 'feito', `<b>O MP4 está pronto</b><br><small>${esc(nome)}</small>`), acoes);
    return no;
  }

  const c = caderno();
  const falta = [];
  if (!viu(c)) falta.push('assistir inteiro');
  const sons = paraOuvir().filter((t) => !calada(t) && !ouviu(t)).length;
  if (sons) falta.push(`escutar ${plural(sons, 'som', 'sons')}`);
  const pontos = avisos().filter((p) => p.nivel === 'arrumar').length;
  if (pontos) falta.push(`resolver ${plural(pontos, 'aviso', 'avisos')}`);
  const lendo = verificado.id !== atual.id || verificado.versao !== atual.versao;
  const livre = !falta.length && !lendo;
  const marca = el('label', `marca-op${livre ? '' : ' nao'}`, '<input type="checkbox"> <span>Vi, ouvi e aprovo este vídeo</span>');
  const caixa = $('input', marca);
  caixa.checked = aprovado();
  caixa.disabled = !livre;
  caixa.addEventListener('change', () => aprovar(caixa.checked));
  no.append(marca);
  if (geraMp4) {
    const b = botao('bt bt-1 grande', 'Gerar MP4', gerar);
    b.disabled = !livre || !aprovado();
    no.append(b);
  } else {
    const acoes = el('div', 'c-ac');
    acoes.append(...botoesDeTexto());
    no.append(acoes);
  }
  let dica = 'Marque a aprovação para liberar.';
  if (falta.length) dica = `Falta ${falta.join(', ').replace(/, ([^,]*)$/, ' e $1')}.`;
  else if (lendo) dica = 'Procurando problemas…';
  else if (aprovado()) dica = 'Tudo certo. Pode gerar.';
  if (mp4?.estado === 'falhou') dica = `O MP4 não saiu: ${mp4.erro}`;
  if (geraMp4 === false) {
    const antes = livre ? (aprovado() ? 'Aprovado.' : 'Já pode aprovar.') : dica;
    dica = `${antes} Gerar o arquivo MP4 ainda não está ligado neste programa.`;
  }
  no.append(el('p', 'dica', esc(dica)));
  return no;
}

/* ---------- o painel ---------- */

function passo(titulo, situacao, ...lado) {
  const no = el('div', `passo-c ${situacao}`);
  const cabeca = el('div', 'p-cab', `<i class="sinal">${ico(situacao === 'ruim' ? 'aviso' : 'certo', 16)}</i><h2>${esc(titulo)}</h2>`);
  cabeca.append(...lado);
  no.append(cabeca);
  return no;
}

/** As linhas de som são as mesmas entre um desenho e outro, para o botão "parar" não se perder no meio. */
let audios = { chave: '', no: null };
function linhasDeSom(lista) {
  const chave = [atual.id, ...lista.map((t) => `${calada(t)}${assinatura(t)}`)].join('|');
  if (audios.chave !== chave) {
    const no = el('div', 'c-audios');
    for (const t of lista) {
      const linha = el('div', 'c-audio', `<span class="${t.classe}">${ico(t.icone, 18)}</span><b>${esc(t.nome)}</b><small></small>`);
      const marcado = assinatura(t);
      const { id } = atual;
      linha.prepend(
        botaoOuvir(`Ouvir só: ${t.nome}`, ouvirSo(t, () => {
          cadernos.get(id)?.ouviu.add(marcado);
          sinal('painel');
        })),
      );
      no.append(linha);
    }
    audios = { chave, no };
  }
  lista.forEach((t, i) => {
    const linha = audios.no.children[i];
    linha.classList.toggle('ouvido', ouviu(t) && !calada(t));
    $('small', linha).textContent = calada(t) ? 'sem som' : ouviu(t) ? 'ouvido' : '';
  });
  return audios.no;
}

export function painelConferir() {
  if (geraMp4 === null) void lerPecas();
  const c = caderno();
  const rola = el('div', 'conf-rola', '<h1>Conferir antes do MP4</h1>');

  const visto = viu(c);
  const ja = botao('bt-texto', 'Já assisti no editor', () => {
    c.disse = true;
    sinal('painel');
  });
  const assistir = passo('Assista inteiro', visto ? 'ok' : '', ...(visto ? [] : [ja]));
  assistir.append(el('div', 'barra-visto', `<i id="c-visto" style="transform:scaleX(${visto ? 1 : quantoViu(c)})"></i>`));

  const lista = paraOuvir();
  const contam = lista.filter((t) => !calada(t));
  const ouvidas = contam.filter(ouviu).length;
  const escutar = passo('Escute cada som separado', ouvidas === contam.length ? 'ok' : '', el('small', '', `${ouvidas} de ${contam.length}`));
  escutar.append(linhasDeSom(lista));

  const todos = avisos();
  const arrumar = todos.filter((p) => p.nivel === 'arrumar');
  const leu = verificado.id === atual.id;
  const tudo = arrumar.filter((p) => p.conserto).length > 1 ? [botao('bt-texto', 'Arrumar todos', () => consertarAviso('todos'))] : [];
  const nome = !leu ? 'Procurando problemas…' : todos.length ? plural(todos.length, 'aviso', 'avisos') : 'Nenhum problema encontrado';
  const problemas = passo(nome, arrumar.length ? 'ruim' : leu ? 'ok' : '', ...tudo);
  const cartoes = el('div', 'c-avisos');
  cartoes.append(...todos.map((p) => cartao(p)));
  problemas.append(cartoes, daImagem());

  const fotos = imagensUsadas();
  const ver = botao('bt-texto', mostraCreditos ? 'Esconder' : `Ver ${plural(fotos.length, 'imagem', 'imagens')}`, () => {
    mostraCreditos = !mostraCreditos;
    sinal('painel');
  });
  ver.setAttribute('aria-expanded', mostraCreditos);
  const creditos = passo('Créditos das imagens', 'ok', fotos.length ? ver : el('small', '', 'só desenho nosso'));
  if (mostraCreditos && fotos.length) {
    const no = el('div', 'c-creditos');
    for (const m of fotos) {
      const { licenca: l } = m;
      // Só endereço de internet vira link: o resto poderia ser um comando escondido.
      const pagina = /^https?:/.test(l.pagina ?? '') ? ` · <a href="${esc(l.pagina)}" target="_blank" rel="noopener noreferrer">${esc(l.fonte)}</a>` : '';
      const imagem = m.tipo === 'imagem' ? `<img src="${esc(naPrevia(atual.id, m.arquivo))}" alt="" loading="lazy">` : `<i>${ico('foto', 18)}</i>`;
      no.append(el('div', 'credito', `${imagem}<span><b>${esc(m.nome)}</b><small>${esc([l.autor, l.nome].filter(Boolean).join(' · '))}${pagina}</small></span>`));
    }
    creditos.append(no);
  }

  rola.append(assistir, escutar, problemas, creditos);
  return [rola, fim()];
}
