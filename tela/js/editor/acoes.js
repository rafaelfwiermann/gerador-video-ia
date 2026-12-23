/** Tudo o que a pessoa faz no vídeo aberto. Cada função é uma operação do programa. */
import { atual, mudar, terminarFila } from '../aberto.js';
import { perguntar, recado } from '../avisos.js';
import { el, esc } from '../base.js';
import { frase } from '../descrever.js';
import { limpa, prenderEm, semEnfeite } from '../palavras.js';
import { pedir } from '../servidor.js';
import { acharPeca, cenaEm, cenaNoTempo, cenaPorId, ed, mostrarCena, novoId, selecionar, sinal, tocarEmVolta } from './estado.js';

async function fazer(operacao, corpo, opcoes) {
  const r = await mudar(operacao, corpo, opcoes);
  if (!r.ok && !['desistiu', 'fechado'].includes(r.erro.codigo)) recado(r.erro.mensagem.slice(0, 240), null, null, 8000);
  return r;
}
const comDesfazer = (texto) => recado(texto, 'Desfazer', desfazer);

/** Leva a pessoa até o resultado, a não ser que ela já tenha escolhido outra coisa enquanto o programa salvava. */
function levarAte(selAntes, sel, mostrar) {
  if (ed.sel !== selAntes && ed.sel !== null) return;
  selecionar(sel);
  if (mostrar) mostrarCena(mostrar);
}

/* ---------- desfazer e refazer ---------- */

/** Desfaz uma mudança pelo número. Se alguém mexeu no mesmo ponto depois, a pessoa decide. */
export async function desfazerMudanca(numero) {
  const r = await mudar('desfazer', { mudanca: numero });
  if (r.ok) {
    if (r.dados.avisos?.length) recado(r.dados.avisos[0], null, null, 7000);
    return true;
  }
  if (r.erro.codigo !== 'conflito') {
    if (r.erro.codigo !== 'fechado') recado(r.erro.mensagem, null, null, 7000);
    return false;
  }
  if (!r.proximo.includes('manter_posteriores')) {
    await perguntar('Não dá para desfazer só isso', 'Este ponto foi mudado de novo depois. Desfaça primeiro a mudança mais nova, ou mude direto.', [{ nome: 'Entendi', valor: false, principal: true }]);
    return false;
  }
  const certeza = await perguntar(
    'Parte disso mudou de novo depois',
    'Posso desfazer o resto e manter o que foi mexido depois.',
    [{ nome: 'Voltar', valor: false }, { nome: 'Desfazer o resto', valor: true, principal: true }],
  );
  if (!certeza) return false;
  return (await fazer('desfazer', { mudanca: numero, emConflito: 'manter_posteriores' })).ok;
}
/** ": mudou a fala da cena 1", para o recado dizer o que voltou. */
function oQueFoi(numero) {
  const { mudancas } = atual.historico;
  const mudanca = mudancas.find((m) => m.versao === numero);
  const texto = mudanca ? frase(mudanca, atual, mudancas).replace(/^(Desfez|Refez): /, '') : '';
  return texto ? `: ${texto.charAt(0).toLowerCase()}${texto.slice(1)}` : '.';
}
export async function desfazer() {
  await terminarFila();
  if (!atual) return;
  const numero = atual.historico.botoes.desfazer;
  if (numero === null) return;
  const foi = oQueFoi(numero);
  if (await desfazerMudanca(numero)) recado(`Desfeito${foi}`, 'Refazer', refazer, 4000);
}
export async function refazer() {
  await terminarFila();
  if (!atual) return;
  const numero = atual.historico.botoes.refazer;
  if (numero === null) return;
  const foi = oQueFoi(numero);
  if (await desfazerMudanca(numero)) recado(`Refeito${foi}`, null, null, 3000);
}

/** Quando a IA e a pessoa mudam o mesmo ponto: mostra os dois lados. Devolve true para ficar com o da pessoa. */
export async function decidirConflito({ minha, deles = '', mudancas = [] }) {
  const corpo = el('div', 'conflito');
  corpo.append(el('p', '', 'A IA mudou este mesmo ponto enquanto você editava.'));
  if (minha) corpo.append(el('div', '', `<small>O seu</small><p>${esc(minha)}</p>`));
  if (deles || mudancas.length) corpo.append(el('div', 'ia', `<small>O da IA</small><p>${esc(deles || 'Já está no vídeo')}</p>`));
  const meu = await perguntar('Qual vale?', corpo, [{ nome: 'Ficar com o da IA', valor: false }, { nome: 'Usar o meu', valor: true, principal: true }]);
  return meu === true;
}

/* ---------- peças ---------- */

/** Muda alguns campos de uma peça que já existe. */
export function ajustarPeca(idDaCena, id, campos, { minha = '' } = {}) {
  const caminho = acharPeca(cenaPorId(idDaCena), id)?.caminho ?? `cenas > ${idDaCena}`;
  const onde = Object.keys(campos).map((k) => `${caminho} > ${k}`);
  return fazer('alterar_cena', { cena: idDaCena, ajustes: [{ id, ...campos }] }, { onde, minha });
}
export function ajustarCena(id, campos) {
  return fazer('alterar_cena', { cena: id, campos }, { onde: Object.keys(campos).map((k) => `cenas > ${id} > ${k}`) });
}

export async function novoTexto(cena) {
  const id = novoId('texto');
  const elemento = { id, tipo: 'texto', papel: 'frase', texto: 'Novo texto', tamanho: 0.8, entrada: 'aparece', lugar: { x: 8, y: 12, largura: 60 } };
  const r = await fazer('alterar_cena', { cena: cena.id, elementos: [elemento] });
  if (r.ok) selecionar({ tipo: 'peca', cena: cena.id, id });
  return r.ok ? id : null;
}

export async function apagarPeca(idDaCena, id, nome) {
  const r = await fazer('alterar_cena', { cena: idDaCena, tirar: [id] });
  if (!r.ok) return;
  if (ed.sel?.id === id) selecionar({ tipo: 'cena', cena: idDaCena, id: idDaCena });
  comDesfazer(`${nome} saiu da cena.`);
}

/** Prende ou solta uma peça e toca o pedacinho para a pessoa conferir. */
export async function prender(idDaCena, id, em, campo = 'entra') {
  const caminho = acharPeca(cenaPorId(idDaCena), id)?.caminho;
  const r = await fazer('prender', { cena: idDaCena, peca: id, campo, em }, { onde: [`${caminho} > ${campo}`] });
  if (!r.ok) return false;
  const instante = cenaNoTempo(idDaCena)?.pecas.find((p) => p.id === id && p.campo === campo)?.instante;
  if (instante !== undefined) tocarEmVolta(instante);
  return true;
}

/* ---------- cenas ---------- */

export async function novaCena(cena, depoisDe) {
  const { sel } = ed;
  const r = await fazer('criar_cena', { cena, ...(depoisDe ? { depoisDe } : {}) });
  if (!r.ok) return;
  levarAte(sel, { tipo: 'cena', cena: cena.id, id: cena.id }, cena.id);
  comDesfazer('Cena colocada.');
}
export async function duplicarCena(id) {
  const { sel } = ed;
  const r = await fazer('duplicar_cena', { cena: id });
  if (!r.ok) return;
  const nova = r.dados.cenaNova;
  levarAte(sel, { tipo: 'cena', cena: nova, id: nova }, nova);
  comDesfazer('Cena duplicada.');
}
export async function apagarCena(id) {
  const i = atual.cenas.findIndex((c) => c.id === id);
  if (i < 0) return;
  const vizinha = atual.cenas[i + 1] ?? atual.cenas[i - 1];
  const { sel } = ed;
  const r = await fazer('apagar_cena', { cena: id });
  if (!r.ok) return;
  levarAte(sel, null, vizinha?.id);
  comDesfazer(`Cena ${i + 1} apagada.`);
}
/** posicao começa em 1 */
export async function moverCena(id, posicao) {
  const de = atual.cenas.findIndex((c) => c.id === id) + 1;
  const para = Math.max(1, Math.min(posicao, atual.cenas.length));
  if (!de || de === para) return;
  const vista = cenaEm(ed.previa.tempo)?.cena.id;
  const r = await fazer('mover_cena', { cena: id, posicao: para }, { onde: ['cenas'] });
  if (!r.ok) return;
  if (vista) mostrarCena(vista);
  comDesfazer(`Cena ${de} foi para a posição ${para}.`);
}

/** Corta a cena na palavra mais perto da agulha. Quem manda no corte é a fala, nunca um segundo digitado. */
export async function dividirNaAgulha() {
  const aqui = cenaEm(ed.previa.tempo);
  if (!aqui) return;
  const { falas } = aqui.cena;
  if (!falas.length) return void recado('Esta cena não tem fala. O corte é feito entre as palavras.');
  const cortes = falas.flatMap((f, n) =>
    f.palavras.map((p, i) => ({ fala: f, i, t: p.inicio, primeira: n === 0 && i === 0 })),
  );
  const servem = cortes.filter((c) => !c.primeira);
  if (!servem.length) return void recado('Esta fala tem uma palavra só; não há onde cortar.');
  const t = ed.previa.tempo;
  const { sel } = ed;
  const melhor = servem.reduce((m, c) => (Math.abs(c.t - t) < Math.abs(m.t - t) ? c : m));
  const palavra = melhor.fala.palavras[melhor.i];
  const semelhantes = melhor.fala.palavras.slice(0, melhor.i + 1).filter((p) => semEnfeite(p.texto) === semEnfeite(palavra.texto)).length;
  const corte = melhor.i === 0 ? {} : { palavra: palavra.texto, vez: semelhantes };
  const video = atual.id;
  const r = await fazer('dividir_cena', { cena: aqui.cena.id, fala: melhor.fala.id, ...corte });
  // Fala cortada no meio muda de texto nas duas metades.
  if (r.ok && melhor.i > 0) void gravarVozesDe(video);
  if (!r.ok || !atual) return;
  levarAte(sel, { tipo: 'cena', cena: r.dados.cenaNova, id: r.dados.cenaNova });
  comDesfazer(`Cena dividida antes de “${palavra.texto}”.`);
}

/* ---------- falas ---------- */

/** O programa só aceita a lista de falas inteira; as que não mudam vão como estão, e a voz delas é mantida. */
const paraRoteiro = ({ id, personagem, texto, jeito, pausaAntes }) => ({ id, personagem, texto, jeito, pausaAntes });

export async function novaFala(cena, personagem) {
  const id = novoId('fala');
  const falas = [...cena.falas.map(paraRoteiro), { id, personagem, texto: 'Escreva aqui o que a voz vai dizer.' }];
  const r = await fazer('salvar_roteiro', { cenas: [{ id: cena.id, falas }] }, { onde: [`cenas > ${cena.id} > falas`] });
  return r.ok ? id : null;
}
export async function apagarFala(cena, id) {
  const falas = cena.falas.filter((f) => f.id !== id).map(paraRoteiro);
  const presas = cenaNoTempo(cena.id).pecas.filter((p) => p.preso.em === 'palavra' && p.preso.fala === id);
  if (presas.length) {
    const certeza = await perguntar('Tirar esta fala?', `Há ${presas.length} coisa(s) presa(s) às palavras dela. Elas passam para o começo da cena.`, [
      { nome: 'Voltar', valor: false },
      { nome: 'Tirar a fala', valor: true, principal: true },
    ]);
    if (!certeza) return;
    for (const p of presas) {
      const r = await fazer('prender', { cena: cena.id, peca: p.id, campo: p.campo, em: p.campo === 'sai' ? null : { em: 'cena', ponto: 'inicio' } });
      if (!r.ok) return;
    }
  }
  const r = await fazer('salvar_roteiro', { cenas: [{ id: cena.id, falas }] }, { onde: [`cenas > ${cena.id} > falas`] });
  if (r.ok) comDesfazer('Fala tirada.');
}

/** Troca o texto e já grava a voz nova. O que estava preso às palavras acompanha. */
export async function trocarFala(idDaCena, id, texto) {
  const video = atual?.id;
  const r = await ajustarPeca(idDaCena, id, { texto }, { minha: texto });
  if (!r.ok) return false;
  await gravarVozesDe(video);
  return true;
}
export async function trocarQuemFala(idDaCena, id, personagem) {
  const video = atual?.id;
  const r = await ajustarPeca(idDaCena, id, { personagem });
  if (r.ok) await gravarVozesDe(video);
}

/** Grava só o que falta. O andamento chega pelos avisos do programa. */
export const gravarVozes = () => gravarVozesDe(atual?.id);
/** Com o vídeo dito antes: a pessoa pode ter saído dele enquanto o texto era salvo. */
async function gravarVozesDe(video) {
  const r = await pedir('gerar', { video, oQue: 'vozes' });
  if (!r.ok && r.erro.codigo !== 'invalido') recado(r.erro.mensagem);
  sinal('painel');
  return r.ok;
}

/** Outra gravação do mesmo texto, para quando a primeira não ficou boa. */
export async function regravarFala(id) {
  const r = await pedir('regravar_fala', { video: atual.id, fala: id });
  recado(r.ok ? 'Gravando de novo. A gravação antiga toca até a nova ficar pronta.' : r.erro.mensagem);
  sinal('painel');
}

/* ---------- sons, música e volumes ---------- */

/** A palavra (ou o começo da cena) mais perto de um instante. Som nunca é preso a segundos. */
export function pontoMaisPerto(cena, instante) {
  const pontos = [
    { t: cena.inicio, em: { em: 'cena', ponto: 'inicio' }, nome: 'começo da cena' },
    ...cena.falas.flatMap((f) => f.palavras.map((p, i) => ({ t: p.inicio, em: prenderEm(f, i), nome: `“${limpa(p.texto)}”` }))),
  ];
  return pontos.reduce((m, p) => (Math.abs(p.t - instante) < Math.abs(m.t - instante) ? p : m));
}

export async function colocarSom(midia, nome) {
  const { cena } = cenaEm(ed.previa.tempo) ?? {};
  if (!cena) return void recado('O vídeo ainda não tem cenas.');
  const ponto = pontoMaisPerto(cena, ed.previa.tempo);
  const id = novoId('som');
  const { aba, sel } = ed;
  const r = await fazer('alterar_cena', { cena: cena.id, sons: [{ id, midia, entra: ponto.em }] });
  if (!r.ok) return;
  // Se a pessoa já foi para outra aba enquanto salvava, não a puxa de volta: o recado conta onde o som entrou.
  if (ed.aba === aba && (ed.sel === sel || ed.sel === null)) selecionar({ tipo: 'som', cena: cena.id, id });
  comDesfazer(`${nome} entrou em ${ponto.nome}.`);
}
export async function apagarSom(idDaCena, id) {
  const r = await fazer('alterar_cena', { cena: idDaCena, tirar: [id] });
  if (!r.ok) return;
  selecionar(null);
  comDesfazer('Som apagado.');
}
const doSom = (cena, id, campos) => ({ onde: campos.map((k) => `cenas > ${cena} > sons > ${id} > ${k}`) });
export const moverSom = (cena, id, ponto) => fazer('prender', { cena, peca: id, em: ponto.em }, doSom(cena, id, ['entra']));
export const apararSom = (cena, id, trecho) => fazer('aparar_som', { cena, som: id, ...trecho }, doSom(cena, id, Object.keys(trecho)));

export async function dividirSom(cena, id, em) {
  const r = await fazer('dividir_som', { cena, som: id, em });
  if (r.ok) comDesfazer('Som dividido em dois.');
}

export function mudarTrilha(trilha, campos) {
  const onde = trilha.startsWith('personagem:') ? `personagens > ${trilha.slice(11)}` : `mixagem > ${trilha}`;
  return fazer('ajustar_trilha', { trilha, ...campos }, { onde: Object.keys(campos).map((k) => `${onde} > ${k}`) });
}
export const trocarMusica = (midia) => fazer('ajustar_video', { musica: { midia } }, { onde: ['musica > midia'] });
export const mudarLegenda = (campos) => fazer('ajustar_video', { legenda: campos }, { onde: Object.keys(campos).map((k) => `legenda > ${k}`) });
export const mudarVisual = (campos) => fazer('ajustar_video', { visual: campos }, { onde: Object.keys(campos).map((k) => `visual > ${k}`) });
export const mudarFormato = (formato) => fazer('ajustar_video', { formato }, { onde: ['formato'] });

/** Trocar a voz pede gravar as falas de novo; quem estava preso às palavras acompanha. */
export async function trocarVoz(personagem, voz) {
  const video = atual.id;
  const r = await fazer('mudar_personagem', { personagem, voz }, { onde: [`personagens > ${personagem} > voz`] });
  if (!r.ok) return;
  comDesfazer('Voz trocada. As falas estão sendo gravadas de novo.');
  await gravarVozesDe(video);
}

/** Som do computador. A duração é lida aqui, porque o programa só mede WAV. */
export async function enviarSom(arquivo) {
  const id = novoId('som');
  const endereco = URL.createObjectURL(arquivo);
  const duracao = await new Promise((ok) => {
    const a = new Audio(endereco);
    a.addEventListener('loadedmetadata', () => ok(Number.isFinite(a.duration) && a.duration > 0 ? a.duration : null), { once: true });
    a.addEventListener('error', () => ok(null), { once: true });
  });
  URL.revokeObjectURL(endereco);
  if (duracao === null) {
    recado('Não consegui abrir este som. Tente MP3 ou WAV.');
    return null;
  }
  return (await enviarArquivo(arquivo, id, MINHA, { duracao })) ? id : null;
}

/* ---------- história animada ---------- */

export async function novaAcao(cena, personagem) {
  const id = novoId('acao');
  const r = await fazer('alterar_cena', { cena: cena.id, acoes: [{ id, personagem, acao: 'olha em volta' }] });
  return r.ok ? id : null;
}
export async function novaTomada(cena) {
  const id = novoId('camera');
  // A câmera nova entra onde está a agulha; no começo da cena, ficaria por cima da que já existe.
  const ponto = pontoMaisPerto(cenaNoTempo(cena.id), ed.previa.tempo);
  const r = await fazer('alterar_cena', { cena: cena.id, camera: [{ id, plano: 'medio', movimento: 'parada', entra: ponto.em }] });
  return r.ok ? id : null;
}
/** `cenas`: ids, ou null para todas as animadas. */
export function mudarCenario(cenas, campos) {
  const alvo = cenas ?? atual.cenas.filter((c) => c.animacao).map((c) => c.id);
  const onde = alvo.flatMap((id) => Object.keys(campos).map((k) => `cenas > ${id} > animacao > ${k}`));
  return fazer('mudar_cenario', { ...(cenas ? { cenas } : {}), ...campos }, { onde });
}
export function mudarPersonagem(personagem, campos, minha = '') {
  return fazer('mudar_personagem', { personagem, ...campos }, { onde: Object.keys(campos).map((k) => `personagens > ${personagem} > ${k}`), minha });
}
export async function novoPersonagem(voz) {
  const id = novoId('pessoa');
  const r = await fazer('ajustar_video', { personagens: [{ id, nome: 'Personagem novo', papel: 'personagem', voz: { id: voz } }] });
  return r.ok ? id : null;
}
export async function tirarPersonagem(p) {
  const usa = atual.cenas.some((c) => c.falas.some((f) => f.personagem === p.id) || c.animacao?.acoes.some((a) => a.personagem === p.id));
  if (usa) return void recado(`${p.nome} ainda fala ou faz algo em alguma cena. Tire isso primeiro.`, null, null, 6000);
  const r = await fazer('ajustar_video', { tirarPersonagens: [p.id] });
  if (r.ok) comDesfazer(`${p.nome} saiu do elenco.`);
}

/** Faz tudo o que falta: vozes, fotos e desenhos. O que já está pronto não é refeito. */
export async function fazerOQueFalta() {
  const r = await pedir('produzir', { video: atual.id });
  if (!r.ok) recado(r.erro.mensagem);
  return r.ok;
}

/* ---------- avisos ---------- */

/** O conserto de um clique que o aviso oferece. "todos" arruma o que impede o MP4 e tem conserto. */
export async function consertarAviso(aviso) {
  const r = await fazer('consertar_aviso', { aviso });
  if (!r.ok) return;
  if (r.dados.trabalho) recado('Fazendo agora. O aviso some quando terminar.');
  else comDesfazer(aviso === 'todos' ? 'Tudo arrumado.' : 'Arrumado.');
}
export async function aceitarAvisos(ids) {
  for (const aviso of ids) if (!(await fazer('aceitar_aviso', { aviso })).ok) return;
}

/* ---------- fotos ---------- */

async function porNaCena(idDaCena, idDaPeca, midia) {
  const cena = cenaPorId(idDaCena);
  if (idDaPeca && acharPeca(cena, idDaPeca)) return ajustarPeca(idDaCena, idDaPeca, { midia, foco: { x: 50, y: 50 } });
  const id = novoId('foto');
  // A foto é o fundo e precisa vir antes de tudo. Peça nova entra no fim, então as outras voltam depois dela, com outro nome.
  const outros = structuredClone(cena.elementos);
  const tirar = outros.map((e) => e.id);
  for (const e of outros) {
    e.id = novoId(e.tipo);
    for (const item of e.itens ?? []) item.id = novoId('item');
  }
  const r = await fazer('alterar_cena', { cena: idDaCena, elementos: [{ id, tipo: 'foto', midia }, ...outros], tirar });
  if (r.ok) selecionar({ tipo: 'peca', cena: idDaCena, id });
  return r;
}

export async function usarFotoDoVideo(idDaCena, idDaPeca, midia) {
  return (await porNaCena(idDaCena, idDaPeca, midia)).ok;
}
export async function usarFotoAchada(idDaCena, idDaPeca, achada) {
  const id = novoId('foto');
  const r = await fazer('usar_imagem', { imagem: achada.imagem, id });
  return r.ok && (await porNaCena(idDaCena, idDaPeca, id)).ok;
}

/** Envia um arquivo do computador para a pasta do vídeo e o registra como da própria pessoa. */
export async function enviarArquivo(arquivo, id, licenca, mais = {}) {
  const nome = arquivo.name.replace(/\.\w+$/, '') || 'Meu arquivo';
  const resposta = await fetch(`/arquivos?video=${atual.id}&nome=${encodeURIComponent(arquivo.name)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/octet-stream' },
    body: arquivo,
  }).then((r) => r.json(), () => ({ ok: false, erro: { mensagem: 'O programa não respondeu.' } }));
  if (!resposta.ok) {
    recado(resposta.erro.mensagem);
    return false;
  }
  return (await fazer('adicionar_midia', { arquivo: resposta.dados.arquivo, id, nome, licenca, ...mais })).ok;
}
const MINHA = { nome: 'Arquivo da própria pessoa', uso: 'proprio', autor: 'Você', fonte: 'Seu computador' };

export async function usarFotoDoComputador(idDaCena, idDaPeca, arquivo) {
  const id = novoId('foto');
  return (await enviarArquivo(arquivo, id, MINHA)) && (await porNaCena(idDaCena, idDaPeca, id)).ok;
}

export const mudarNome = (titulo) => fazer('ajustar_video', { titulo }, { onde: ['titulo'], minha: titulo });
