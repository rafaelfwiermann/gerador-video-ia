/** O vídeo aberto: prévia, controles, cenas e o painel de ajustes. */
import { $, FORMATOS, botao, el, esc, limitar } from '../base.js';
import { recado } from '../avisos.js';
import { abrir, aoConflitar, aoMudar, atual, fechar } from '../aberto.js';
import { decidirConflito, desfazer, mudarNome, refazer } from '../editor/acoes.js';
import { avisoDeTrabalho } from '../editor/abas/fala.js';
import { campoDeTexto, conferirCampos } from '../editor/campos.js';
import { alerta, anotarVisto, verificar } from '../editor/conferir.js';
import { aoSinal, cenaEm, cenaNoTempo, cenaPorId, ed, falaEscolhida, instanteBom, pecaEscolhida, selecionar, somEscolhido } from '../editor/estado.js';
import { abrirHistorico } from '../editor/historico.js';
import { somarDaIa } from '../editor/ia-mudou.js';
import { imagem } from '../editor/imagem.js';
import { agulha, apagarEscolhido, centrar, dividirEscolhido, linha, marcarNaLinha } from '../editor/linha.js';
import { campoEmUso, ligarPainel, painel } from '../editor/painel.js';
import { refaz } from '../editor/refaz.js';
import { marcarEscolhida, marcarVista, tira } from '../editor/tira.js';
import { transporte } from '../editor/transporte.js';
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

/** O traço entre a prévia e a linha do tempo: arrasta-se com o mouse ou com as setas. */
function mexerNaAltura(divisor, quadro, base) {
  const por = (altura) => {
    ed.alturaDaLinha = limitar(altura, 170, innerHeight - 320);
    quadro.style.setProperty('--alt-linha', `${ed.alturaDaLinha}px`);
  };
  if (ed.alturaDaLinha) por(ed.alturaDaLinha);
  divisor.addEventListener('pointerdown', (e) => {
    divisor.setPointerCapture(e.pointerId);
    const [y, altura] = [e.clientY, base.offsetHeight];
    const controle = new AbortController();
    divisor.addEventListener('pointermove', (q) => por(altura + y - q.clientY), { signal: controle.signal });
    for (const nome of ['pointerup', 'pointercancel']) divisor.addEventListener(nome, () => controle.abort(), { signal: controle.signal });
  });
  divisor.addEventListener('keydown', (e) => {
    const passo = { ArrowUp: 20, ArrowDown: -20 }[e.key];
    if (!passo) return;
    e.preventDefault();
    por(base.offsetHeight + passo);
  });
}

function montarTopo(aoConferir) {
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
  const conferir = botao('bt bt-1', '', aoConferir);
  topo('editor', { meio: [el('span', 'fio'), nome, salvo], fim: [par, conferir] });
  return {
    pintar() {
      conferir.innerHTML = ed.conferindo ? `${ico('volta', 18)}Voltar a editar` : 'Conferir e gerar MP4';
      conferir.className = ed.conferindo ? 'bt' : 'bt bt-1';
      conferir.disabled = !ed.conferindo && !atual.cenas.length;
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
  // A pessoa já foi para outra tela: o vídeo aberto agora pode ser o dela, e não se mexe nele.
  if (!lugar.isConnected) return undefined;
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
    <div class="transporte" id="tr" role="toolbar" aria-label="Tocar o vídeo"></div>
    <div class="divisor" id="divisor" role="separator" aria-label="Altura da linha do tempo" aria-orientation="horizontal" tabindex="0"></div>
    <div class="ed-base" id="base"></div></section>
    <aside class="lado" id="lado"></aside></div>`;
  const [visor, caixa, base, lado] = ['#visor', '#caixa', '#base', '#lado'].map((s) => $(s, lugar));
  Object.assign(ed, { sel: null, sub: null, daIa: null, aba: 'cena', conferindo: false, previa: new Previa(caixa) });
  const barraDeCima = montarTopo(() => conferencia(!ed.conferindo));
  const quadro = $('.ed', lugar);
  /** Embaixo da prévia: a tira simples ou a linha do tempo completa. */
  const embaixo = () => {
    if (ed.completa) linha(base);
    else tira(base);
    marcarVista(base);
  };
  const alternar = botao('bt bt-linha', '', () => alternarLinha());
  const pintarAlternar = () => {
    alternar.innerHTML = `${ico(ed.completa ? 'abaixo' : 'linha', 18)}${ed.completa ? 'Só as cenas' : 'Linha do tempo'}`;
    alternar.title = ed.completa ? 'Voltar à tira simples (L)' : 'Abrir todas as trilhas (L)';
    alternar.setAttribute('aria-expanded', ed.completa);
    quadro.classList.toggle('completa', ed.completa);
    quadro.classList.toggle('com-elenco', atual.dados.personagens.some((p) => p.papel !== 'narrador'));
  };
  function alternarLinha() {
    ed.completa = !ed.completa;
    pintarAlternar();
    embaixo();
    refazendo.pintar();
    if (ed.completa) centrar();
  }
  const pintarBarra = transporte($('#tr', lugar), { cheia: visor, extra: [alternar] });
  mexerNaAltura($('#divisor', lugar), quadro, base);
  const naImagem = imagem(visor, caixa);
  const refazendo = refaz(visor);
  const pintarAlerta = alerta(visor);
  ligarPainel(lado);

  /** A mesma tela, com o painel do lado virando a conferência. */
  function conferencia(sim) {
    if (sim === ed.conferindo) return;
    const aqui = cenaEm(ed.previa.tempo)?.cena;
    ed.conferindo = sim;
    ed.previa.parar();
    if (sim && ed.completa) alternarLinha();
    quadro.classList.toggle('conferindo', sim);
    barraDeCima.pintar();
    pintarAlerta();
    selecionar(null);
    if (sim) ed.previa.ir(0);
    else if (aqui) ed.previa.ir(instanteBom(aqui));
  }
  let espera = 0;
  /** Conferir lê todos os arquivos do vídeo: várias mudanças seguidas viram uma leitura só. */
  const verificarDepois = () => {
    clearTimeout(espera);
    espera = setTimeout(verificar, ed.conferindo ? 100 : 700);
  };
  aoConflitar(decidirConflito);

  const olho = new ResizeObserver(() => {
    encaixar(caixa, visor, atual?.dados.formato ?? 'deitado');
    naImagem.marcarEscolhida();
  });
  olho.observe(visor);

  let cenaVista = null;
  ed.previa.addEventListener('tempo', ({ detail }) => {
    pintarBarra();
    anotarVisto(detail);
    if (ed.completa) agulha(detail.tocando);
    else marcarVista(base);
    caixa.classList.toggle('tocando', detail.tocando);
    naImagem.atualizar();
    const aqui = cenaEm(detail.tempo)?.cena.id;
    if (aqui === cenaVista) return;
    cenaVista = aqui;
    // Passou para outra cena: o que estava escolhido ficou para trás, e o painel acompanha a agulha.
    // A música é do vídeo todo: não pertence a cena nenhuma.
    if (ed.sel && ed.sel.tipo !== 'musica' && ed.sel.cena !== aqui && !campoEmUso(lado)) selecionar(null);
    else if (!ed.sel && ed.aba === 'cena' && !ed.conferindo) painel(lado);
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
      marcarNaLinha();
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
    aoSinal('editar', () => conferencia(false)),
    aoSinal('verificou', () => {
      pintarAlerta();
      if (ed.conferindo) painel(lado);
    }),
    aoMudar('salvando', barraDeCima.salvando),
    aoMudar('trabalho', (t) => {
      const no = $(`[data-trabalho="${CSS.escape(t.id)}"]`, lado);
      const novo = no && t.estado === 'fazendo' ? avisoDeTrabalho() : null;
      if (novo) no.replaceWith(novo);
      else painel(lado);
      void refazendo.atualizar();
      if (!['esperando', 'fazendo'].includes(t.estado)) verificarDepois();
      if (t.estado === 'falhou') recado(`Não deu certo: ${t.erro}`, null, null, 9000);
    }),
    aoMudar('mudou', ({ antes, agora, novas }) => {
      const daIa = novas.filter((m) => m.autor === 'ia');
      if (daIa.length) somarDaIa(antes, agora, daIa);
      const achar = { peca: pecaEscolhida, som: somEscolhido, fala: falaEscolhida }[ed.sel?.tipo];
      const sumiu = ed.sel?.tipo === 'musica' ? !atual.dados.ajustes.musica.midia : !cenaPorId(ed.sel?.cena) || (achar && !achar());
      if (ed.sel && sumiu) ed.sel = null;
      barraDeCima.pintar();
      if (antes.dados.formato !== agora.dados.formato) encaixar(caixa, visor, agora.dados.formato);
      semCenas();
      pintarAlternar();
      embaixo();
      refazendo.mudou(novas);
      verificarDepois();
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
    // Conferindo, só tocar e desfazer: um toque sem querer não pode mudar o que se está aprovando.
    if (ed.conferindo && !e.ctrlKey && !e.metaKey && !['home', 'end', ' '].includes(k)) return;
    if (e.ctrlKey || e.metaKey) {
      if (k === 'z') feito(e.shiftKey ? refazer : desfazer);
      if (k === 'y') feito(refazer);
      return;
    }
    if (e.altKey) return;
    if (k === ' ' && !target.closest('button:not(.tc, .area)')) feito(() => ed.previa.alternar());
    else if (k === 's') feito(dividirEscolhido);
    else if (k === 'l') feito(alternarLinha);
    else if (k === 'delete' || k === 'backspace') {
      if (ed.sel) feito(apagarEscolhido);
    } else if (k === 'escape' && ed.sel) feito(() => selecionar(null));
    else if (k.startsWith('arrow') && !target.closest('input, .tc, .divisor')) {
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
  pintarAlternar();
  embaixo();
  void refazendo.atualizar();
  void verificar();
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
    clearTimeout(espera);
    largar.forEach((f) => f());
    aoConflitar(async () => false);
    pararSom();
    refazendo.fechar();
    ed.previa.fechar();
    ed.previa = null;
    fechar();
  };
}
