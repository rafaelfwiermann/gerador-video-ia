/** Campos do painel do lado. Todos salvam sozinhos ao terminar de mexer. */
import { $, $$, botao, el, esc, plural } from '../base.js';
import { atual } from '../aberto.js';
import { NOMES_DE_COR } from '../descrever.js';
import { ico } from '../icones.js';
import { limpa, posicaoDa, prenderEm } from '../palavras.js';
import { decidirConflito, prender } from './acoes.js';

export function bloco(titulo = '', classe = '') {
  const no = el('section', `bloco ${classe}`);
  if (titulo) no.append(el('h3', '', esc(titulo)));
  return no;
}

/** Controle deslizante: `aoMexer` acompanha o dedo, `aoSoltar` salva. */
export function faixa(nome, valor, [menor, maior, passo], { mostrar, aoMexer, aoSoltar }) {
  const no = el('label', 'faixa', `<span>${esc(nome)}</span><input type="range" min="${menor}" max="${maior}" step="${passo}"><output></output>`);
  const barra = $('input', no);
  barra.value = valor;
  const pintar = () => {
    barra.style.setProperty('--p', `${((barra.value - menor) / (maior - menor)) * 100}%`);
    $('output', no).textContent = mostrar(Number(barra.value));
  };
  pintar();
  barra.addEventListener('input', () => {
    pintar();
    aoMexer?.(Number(barra.value));
  });
  barra.addEventListener('change', () => aoSoltar(Number(barra.value)));
  return no;
}

/** opcoes: { valor: nome } */
export function escolha(nome, opcoes, valor, aoMudar) {
  const no = el('label', 'escolha', `<span>${esc(nome)}</span>`);
  const lista = el('select');
  for (const [v, n] of Object.entries(opcoes)) lista.append(new Option(n, v, false, v === valor));
  lista.addEventListener('change', () => aoMudar(lista.value));
  no.append(lista);
  return no;
}

export function marcar(nome, ligado, aoMudar) {
  const no = el('label', 'marca-op', `<input type="checkbox"> <span>${esc(nome)}</span>`);
  const caixa = $('input', no);
  caixa.checked = ligado;
  caixa.addEventListener('change', () => aoMudar(caixa.checked));
  return no;
}

export function seletor(nome, opcoes, valor, aoMudar) {
  const no = el('div', 'seg');
  no.setAttribute('role', 'group');
  no.setAttribute('aria-label', nome);
  for (const [v, n] of Object.entries(opcoes)) {
    const b = botao(v === valor ? 'on' : '', esc(n), () => aoMudar(v));
    b.setAttribute('aria-pressed', v === valor);
    no.append(b);
  }
  return no;
}

const vivos = new Set();
/** Avisa, no próprio campo, que a IA mudou o texto enquanto a pessoa escrevia. Nada do que foi digitado se perde. */
export function conferirCampos() {
  for (const campo of vivos) {
    if (campo.no.isConnected) campo.conferir();
    else vivos.delete(campo);
  }
}

/**
 * Campo de texto que salva ao sair dele (ou com Enter, se tiver uma linha só).
 * `ler`: o texto que está no vídeo agora. `salvar`: recebe o novo. `aoDigitar`: opcional.
 */
export function campoDeTexto({ nome, linhas = 1, ler, salvar, aoDigitar, enterSalva = linhas === 1, podeVazio = false }) {
  const no = el(linhas === 1 ? 'input' : 'textarea');
  if (linhas > 1) no.rows = linhas;
  else no.type = 'text';
  no.setAttribute('aria-label', nome);
  let base = ler() ?? '';
  no.value = base;
  let perguntando = false;
  const aviso = el('p', 'aviso-ia');
  const campo = {
    no,
    conferir() {
      const hoje = ler();
      if (hoje === null || hoje === base || document.activeElement !== no) return;
      if (no.value === base) {
        base = hoje;
        no.value = hoje;
        return;
      }
      aviso.textContent = `A IA mudou este texto para “${hoje}”. O que você digitou continua aqui.`;
      no.after(aviso);
    },
  };
  vivos.add(campo);
  no.addEventListener('input', () => aoDigitar?.(no.value));
  async function terminar() {
    const novo = no.value.trim();
    if (perguntando || novo === base) return;
    if (!novo && !podeVazio) {
      no.value = base;
      return;
    }
    const hoje = ler();
    if (hoje !== null && hoje !== base && hoje !== novo) {
      perguntando = true;
      const meu = await decidirConflito({ minha: novo, deles: hoje });
      perguntando = false;
      if (!meu) {
        base = hoje;
        no.value = hoje;
        aviso.remove();
        return;
      }
    }
    // Salvar pode demorar (a voz é gravada junto), e a pessoa já pode estar escrevendo de novo neste campo.
    const velha = base;
    base = novo;
    aviso.remove();
    // Se não salvou, o texto digitado fica no campo para a pessoa tentar de novo.
    if ((await salvar(novo)) === false && base === novo) base = velha;
  }
  no.addEventListener('blur', terminar);
  no.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' && ((enterSalva && !e.shiftKey) || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      no.blur();
    }
    if (e.key === 'Escape') {
      no.value = base;
      aoDigitar?.(base);
      no.blur();
    }
  });
  return no;
}

const CORES = ['#ffffff', '#1c2321', '#f2c84b', '#ff6f4e', '#8ed0a4', '#8fc7ea'];
/** Bolinhas de cor, uma cor livre e, se `padrao` existir, um botão para voltar à cor do estilo. */
export function cores(valor, { opcoes = CORES, aoMexer, aoEscolher, padrao }) {
  const no = el('div', 'cores');
  for (const cor of opcoes) {
    const b = botao(`cor${valor?.toLowerCase() === cor ? ' on' : ''}`, '', () => {
      $$('.cor', no).forEach((x) => x.classList.toggle('on', x === b));
      aoEscolher(cor);
    }, `Cor ${NOMES_DE_COR[cor] ?? cor}`);
    b.style.background = cor;
    no.append(b);
  }
  const livre = el('label', 'cor livre', '<input type="color" aria-label="Escolher outra cor">');
  const campo = $('input', livre);
  campo.value = valor ?? '#ffffff';
  campo.addEventListener('input', () => aoMexer?.(campo.value));
  campo.addEventListener('change', () => aoEscolher(campo.value));
  no.append(livre);
  if (padrao) no.append(botao('bt-texto', padrao, () => aoEscolher(null)));
  return no;
}

/** Botão que toca um som e vira "parar". `tocar(fim)` devolve como parar. */
export function botaoOuvir(nome, tocar) {
  let parar = null;
  const no = botao('bt-ouvir', ico('tocar', 18), (e) => {
    e.stopPropagation();
    if (parar) return void parar();
    const fim = () => {
      parar = null;
      no.innerHTML = ico('tocar', 18);
      no.classList.remove('on');
    };
    parar = tocar(fim);
    if (!parar) return;
    no.innerHTML = ico('parar', 18);
    no.classList.add('on');
  }, nome);
  return no;
}

/**
 * As falas da cena em palavras: clicar em uma prende a peça a ela.
 * `partes`: [{ id, nome }] quando a peça tem itens, como os passos.
 */
export function palavrasPara(idDaCena, partes, { campo = 'entra', acontece = 'aparece' } = {}) {
  const no = el('div', 'palavras-para');
  let qual = partes[0].id;
  const presoDe = (id) => atual.linha.cenas.find((c) => c.id === idDaCena)?.pecas.find((p) => p.id === id && p.campo === campo);
  qual = partes.find((p) => presoDe(p.id)?.perdida)?.id ?? qual;

  function desenhar() {
    const cena = atual.linha.cenas.find((c) => c.id === idDaCena);
    no.replaceChildren();
    if (!cena) return;
    const falas = cena.falas.filter((f) => f.palavras.length);
    if (!falas.length) return void no.append(el('p', 'dica', 'Esta cena não tem fala. A peça entra no começo dela.'));
    if (partes.length > 1) {
      const abas = seletor('Qual parte', Object.fromEntries(partes.map((p) => [p.id, p.nome])), qual, (id) => {
        qual = id;
        desenhar();
      });
      abas.classList.add('partes');
      no.append(abas);
    }
    const preso = presoDe(qual);
    if (preso?.perdida) no.append(el('p', 'aviso-preso', `A palavra “${esc(preso.preso.palavra)}” saiu da fala. Escolha outra.`));
    no.append(el('p', 'dica', `Clique na palavra. Quando a voz disser, ele ${acontece}.`));
    for (const fala of falas) {
      if (falas.length > 1) no.append(el('small', '', esc(atual.dados.personagens.find((p) => p.id === fala.personagem)?.nome ?? '')));
      const frase = el('div', 'frase-pal');
      const aqui = preso && !preso.perdida ? posicaoDa(preso.preso, fala) : -1;
      fala.palavras.forEach((p, i) => {
        const b = botao(i === aqui ? 'on' : '', esc(p.texto), async () => {
          if (await prender(idDaCena, qual, prenderEm(fala, i), campo)) desenhar();
        });
        b.setAttribute('aria-pressed', i === aqui);
        if (i === aqui) b.dataset.foco = '1';
        frase.append(b);
      });
      no.append(frase);
    }
    const solta = preso?.preso.em !== 'palavra';
    const soltar = botao('bt-texto', solta ? `Agora ${acontece} no começo da cena` : `Soltar: ${acontece} no começo da cena`, async () => {
      if (await prender(idDaCena, qual, { em: 'cena', ponto: 'inicio' }, campo)) desenhar();
    });
    soltar.disabled = solta;
    no.append(soltar);
  }
  desenhar();
  return no;
}

/** "diz “sino”", "no começo" ou "a conferir", para o botão da peça. */
export function resumoDoPreso(idDaCena, id) {
  const p = atual.linha.cenas.find((c) => c.id === idDaCena)?.pecas.find((x) => x.id === id && x.campo === 'entra');
  if (!p) return { texto: 'no começo', perdida: false };
  if (p.perdida) return { texto: 'escolher palavra', perdida: true };
  return { texto: p.preso.em === 'palavra' ? `diz “${limpa(p.preso.palavra)}”` : p.preso.ponto === 'fim' ? 'no fim' : 'no começo', perdida: false };
}

export const quantos = (n) => plural(n, 'elemento acompanhou', 'elementos acompanharam');
