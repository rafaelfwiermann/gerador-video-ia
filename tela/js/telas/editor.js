/** O vídeo aberto: prévia, controles, cenas e o painel de ajustes. */
import { $, FORMATOS, botao, el, esc } from '../base.js';
import { recado } from '../avisos.js';
import { abrir, aoConflitar, aoMudar, atual, fechar } from '../aberto.js';
import { apagarCena, apagarPeca, decidirConflito, desfazer, dividirNaAgulha, mudarNome, refazer } from '../editor/acoes.js';
import { avisoDeVozes } from '../editor/abas/fala.js';
import { campoDeTexto, conferirCampos } from '../editor/campos.js';
import { aoSinal, cenaEm, cenaNoTempo, cenaPorId, ed, instanteBom, pecaEscolhida, selecionar } from '../editor/estado.js';
import { abrirHistorico } from '../editor/historico.js';
import { somarDaIa } from '../editor/ia-mudou.js';
import { imagem } from '../editor/imagem.js';
import { campoEmUso, ligarPainel, painel } from '../editor/painel.js';
import { marcarEscolhida, marcarVista, tira } from '../editor/tira.js';
import { transporte } from '../editor/transporte.js';
import { nomeDaPeca } from '../descrever.js';
import { ico } from '../icones.js';
import { Previa } from '../previa.js';
import { pararSom } from '../som.js';
import { topo } from '../topo.js';

/** Maior tamanho que cabe na área sem deformar. */
function encaixar(caixa, area, formato, folga = 6) {
  const { largura, altura } = FORMATOS[formato];
  // Em passos de 16 por 9 (ou 1 por 1): medida quebrada deixa uma linha clara na borda da imagem.
  const passo = formato === 'quadrado' ? 1080 : 120;
  const n = Math.floor(Math.min((area.clientWidth - folga * 2) / (largura / passo), (area.clientHeight - folga * 2) / (altura / passo)));
  caixa.style.width = `${(n * largura) / passo}px`;
  caixa.style.height = `${(n * altura) / passo}px`;
}

function montarTopo() {
  const nome = campoDeTexto({ nome: 'Nome do vídeo', ler: () => atual?.dados.titulo ?? null, salvar: async (t) => (await mudarNome(t)).ok });
  nome.className = 'nome-video';
  nome.maxLength = 200;
  const salvo = el('span', 'salvo', 'Salvo');
  const par = el('span', 'par');
  const des = botao('bt-ico', ico('desfazer'), desfazer, 'Desfazer');
  des.title = 'Desfazer (Ctrl+Z)';
  const ref = botao('bt-ico', ico('refazer'), refazer, 'Refazer');
  ref.title = 'Refazer (Ctrl+Y)';
  const hist = botao('bt-ico', ico('historico'), () => abrirHistorico(hist), 'O que mudou');
  hist.setAttribute('aria-haspopup', 'dialog');
  par.append(des, ref, hist);
  topo('editor', { meio: [el('span', 'fio'), nome, salvo], fim: [par] });
  return {
    pintar() {
      document.title = `${atual.dados.titulo} · Carretel`;
      if (document.activeElement !== nome) nome.value = atual.dados.titulo;
      des.disabled = atual.historico.botoes.desfazer === null;
      ref.disabled = atual.historico.botoes.refazer === null;
    },
    salvando: (sim) => (salvo.textContent = sim ? 'Salvando…' : 'Salvo'),
  };
}

export async function telaEditor(lugar, id) {
  topo('editor');
  document.title = 'Abrindo · Carretel';
  lugar.replaceChildren(el('div', 'vazio', '<p>Abrindo o vídeo…</p>'));
  const motivo = await abrir(id);
  if (!atual || atual.id !== id) {
    if (motivo) {
      const no = el('div', 'vazio', `<h2>Este vídeo não abriu</h2><p>${esc(motivo)}</p>`);
      no.append(botao('bt', 'Ver meus vídeos', () => (location.hash = '#/meus')));
      lugar.replaceChildren(no);
    }
    return fechar;
  }

  lugar.innerHTML = `<div class="ed"><section class="ed-meio">
    <div class="visor" id="visor"><div class="caixa-palco" id="caixa"></div></div>
    <div class="transporte" id="tr" role="toolbar" aria-label="Tocar o vídeo"></div><div class="ed-base" id="base"></div></section>
    <aside class="lado" id="lado"></aside></div>`;
  const [visor, caixa, base, lado] = ['#visor', '#caixa', '#base', '#lado'].map((s) => $(s, lugar));
  Object.assign(ed, { sel: null, sub: null, daIa: null, aba: 'cena', previa: new Previa(caixa) });
  const barraDeCima = montarTopo();
  const pintarBarra = transporte($('#tr', lugar), { cheia: visor });
  const naImagem = imagem(visor, caixa);
  ligarPainel(lado);
  aoConflitar(decidirConflito);

  const olho = new ResizeObserver(() => {
    encaixar(caixa, visor, atual?.dados.formato ?? 'deitado');
    naImagem.marcarEscolhida();
  });
  olho.observe(visor);

  let cenaVista = null;
  ed.previa.addEventListener('tempo', ({ detail }) => {
    pintarBarra();
    marcarVista(base);
    caixa.classList.toggle('tocando', detail.tocando);
    naImagem.atualizar();
    const aqui = cenaEm(detail.tempo)?.cena.id;
    if (aqui === cenaVista) return;
    cenaVista = aqui;
    // Passou para outra cena: o que estava escolhido ficou para trás, e o painel acompanha a agulha.
    if (ed.sel && ed.sel.cena !== aqui && !campoEmUso(lado)) selecionar(null);
    else if (!ed.sel && ed.aba === 'cena') painel(lado);
  });
  ed.previa.addEventListener('trocou', () => naImagem.atualizar());

  const semCenas = () => {
    $('.visor-aviso', visor)?.remove();
    if (atual.cenas.length) return;
    visor.append(el('div', 'visor-aviso', '<h2>Este vídeo ainda não tem cenas</h2><p>Use “Nova cena” aqui embaixo, ou peça o roteiro à IA. O que ela escrever aparece aqui na hora.</p>'));
  };
  const mostrar = (opcoes) => (atual.cenas.length ? ed.previa.mostrar(id, atual.versao, opcoes) : Promise.resolve());

  const largar = [
    aoSinal('sel', () => {
      marcarEscolhida(base);
      const peca = pecaEscolhida();
      if (peca?.tipo) {
        ed.previa.parar();
        // Escolheu pelo painel algo que ainda não entrou na imagem: vai até onde ele aparece.
        const cena = cenaNoTempo(ed.sel.cena);
        const entra = Math.max(...cena.pecas.filter((p) => p.id === peca.id && p.campo === 'entra').map((p) => p.instante), cena.inicio);
        const { tempo } = ed.previa;
        if (tempo < entra + 0.6 || tempo > cena.fim) ed.previa.ir(instanteBom(cena));
      }
      naImagem.marcarEscolhida();
      painel(lado);
    }),
    aoSinal('painel', () => painel(lado)),
    aoMudar('salvando', barraDeCima.salvando),
    aoMudar('trabalho', (t) => {
      const no = $(`[data-trabalho="${CSS.escape(t.id)}"]`, lado);
      if (no && t.estado === 'fazendo') no.replaceWith(avisoDeVozes());
      else painel(lado);
      if (t.estado === 'falhou') recado(`Não deu certo: ${t.erro}`, null, null, 9000);
    }),
    aoMudar('mudou', ({ antes, agora, novas }) => {
      const daIa = novas.filter((m) => m.autor === 'ia');
      if (daIa.length) somarDaIa(antes, agora, daIa);
      if (ed.sel && (!cenaPorId(ed.sel.cena) || (ed.sel.tipo === 'peca' && !pecaEscolhida()))) ed.sel = null;
      barraDeCima.pintar();
      if (antes.dados.formato !== agora.dados.formato) encaixar(caixa, visor, agora.dados.formato);
      semCenas();
      tira(base);
      marcarVista(base);
      conferirCampos();
      painel(lado);
      void mostrar({ guardarAntiga: daIa.length > 0 }).then(() => daIa.length && ed.previa && painel(lado));
      // Outra cena cresceu ou encolheu: no mesmo segundo agora há outra cena. A agulha segue a que a pessoa escolheu.
      const escolhida = ed.sel && !ed.previa.tocando && cenaNoTempo(ed.sel.cena);
      if (escolhida && cenaEm(ed.previa.tempo)?.cena.id !== escolhida.id) ed.previa.ir(instanteBom(escolhida));
      if (daIa.length) {
        caixa.classList.remove('mudou');
        void caixa.offsetWidth;
        caixa.classList.add('mudou');
        if (!ed.lado || ed.aba !== 'cena') recado('A IA mudou o vídeo. Veja no painel ao lado.');
      }
    }),
  ];

  function tecla(e) {
    const { target } = e;
    const k = e.key.toLowerCase();
    const digitando = target.closest('input:not([type=range], [type=checkbox]), textarea, select') || target.isContentEditable;
    if (digitando || document.querySelector('dialog[open], .pop')) return;
    const feito = (fazer) => {
      e.preventDefault();
      void fazer();
    };
    if (e.ctrlKey || e.metaKey) {
      if (k === 'z') feito(e.shiftKey ? refazer : desfazer);
      if (k === 'y') feito(refazer);
      return;
    }
    if (e.altKey) return;
    if (k === ' ' && !target.closest('button:not(.tc, .area)')) feito(() => ed.previa.alternar());
    else if (k === 's') feito(dividirNaAgulha);
    else if (k === 'delete' || k === 'backspace') {
      const peca = pecaEscolhida();
      if (peca) feito(() => apagarPeca(ed.sel.cena, peca.id, nomeDaPeca(peca, atual.dados.midias)));
      else if (ed.sel) feito(() => apagarCena(ed.sel.cena));
    } else if (k === 'escape' && ed.sel) feito(() => selecionar(null));
    else if (k.startsWith('arrow') && !target.closest('input, .tc')) {
      const passo = e.shiftKey ? 2 : 0.5;
      const [dx, dy] = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
      if (naImagem.empurrar(dx * passo, dy * passo)) e.preventDefault();
      else if (dx) {
        feito(() => {
          ed.previa.parar();
          ed.previa.ir(ed.previa.tempo + dx * (e.shiftKey ? 1 : 0.1));
        });
      }
    } else if ((k === 'home' || k === 'end') && !target.closest('input')) feito(() => ed.previa.ir(k === 'home' ? 0 : ed.previa.duracao));
  }
  document.addEventListener('keydown', tecla);

  semCenas();
  barraDeCima.pintar();
  tira(base);
  encaixar(caixa, visor, atual.dados.formato);
  pintarBarra();
  painel(lado);
  void mostrar().then(() => {
    const [primeira] = atual?.linha.cenas ?? [];
    if (primeira && ed.previa?.pronta) ed.previa.ir(instanteBom(primeira));
  });

  return () => {
    document.removeEventListener('keydown', tecla);
    olho.disconnect();
    largar.forEach((f) => f());
    aoConflitar(async () => false);
    pararSom();
    ed.previa.fechar();
    ed.previa = null;
    fechar();
  };
}
