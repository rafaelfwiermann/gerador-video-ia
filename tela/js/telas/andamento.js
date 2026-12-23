/** O vídeo nascendo: o roteiro para ler e aprovar, e depois cada cena ficando pronta. Dá para sair; o trabalho continua. */
import { $, FORMATOS, botao, el, esc, limitar, plural } from '../base.js';
import { perguntar, recado } from '../avisos.js';
import { abrir, aoConflitar, aoMudar, atual, fechar, mudar } from '../aberto.js';
import { decidirConflito, ajustarPeca } from '../editor/acoes.js';
import { botaoOuvir, campoDeTexto, conferirCampos } from '../editor/campos.js';
import { retrato } from '../editor/abas/historia.js';
import { cenaPorId } from '../editor/estado.js';
import { trilhaDaFala } from '../editor/trilhas.js';
import { ico } from '../icones.js';
import { miniatura } from '../montado.js';
import { desenharOnda, tocarSons } from '../ondas.js';
import { limpa, posicaoDa } from '../palavras.js';
import { pedir } from '../servidor.js';
import { pararSom, tocarDoVideo } from '../som.js';
import { topo } from '../topo.js';

const VIVO = ['esperando', 'fazendo'];

/** Em que pé está tudo, tirado só do que o programa diz. */
function situacao() {
  const { cenas, trabalhos, dados } = atual;
  const vivo = (tipos) => trabalhos.find((t) => tipos.includes(t.tipo) && VIVO.includes(t.estado));
  const escrevendo = vivo(['roteiro']);
  const fazendo = vivo(['produzir', 'vozes', 'animacoes']);
  const ultimo = trabalhos.findLast((t) => ['roteiro', 'produzir'].includes(t.tipo));
  const falas = cenas.flatMap((c) => c.falas);
  const gravadas = falas.filter((f) => (f.voz ?? (f.gravada ? 'pronta' : 'falta')) === 'pronta').length;
  const comFoto = cenas.filter((c) => c.tipo === 'imagens_reais' && (c.busca || c.elementos.length));
  const fotos = comFoto.filter((c) => c.elementos.some((e) => ['foto', 'video', 'html'].includes(e.tipo))).length;
  const animadas = cenas.filter((c) => c.animacao);
  const desenhos = animadas.filter((c) => c.animacao.desenho === 'pronta').length;
  const pronto = cenas.length > 0 && gravadas === falas.length && fotos === comFoto.length && desenhos === animadas.length;
  const parte = (a, b) => (b ? a / b : 1);
  const fases = [
    { nome: dados.tipo === 'historia_animada' ? 'História' : 'Roteiro', feito: cenas.length ? 1 : (escrevendo?.progresso ?? 0) },
    { nome: 'Vozes e tempo das palavras', feito: cenas.length ? parte(gravadas, falas.length) : 0 },
    ...(comFoto.length || (!cenas.length && dados.tipo === 'imagens_reais') ? [{ nome: 'Fotos', feito: cenas.length ? parte(fotos, comFoto.length) : 0 }] : []),
    ...(animadas.length || (!cenas.length && dados.tipo === 'historia_animada') ? [{ nome: 'Desenhos', feito: cenas.length ? parte(desenhos, animadas.length) : 0 }] : []),
  ];
  const esperaLeitura = cenas.length > 0 && !escrevendo && !fazendo && !dados.aprovado.roteiro && gravadas === 0;
  return { escrevendo, fazendo, ultimo, fases, pronto, esperaLeitura, semFoto: comFoto.length - fotos, falhou: !escrevendo && !fazendo && ultimo?.estado === 'falhou' ? ultimo : null };
}

export async function telaAndamento(lugar, id) {
  topo('andamento');
  document.title = 'Fazendo o vídeo · Carretel';
  lugar.replaceChildren(el('div', 'vazio', '<p>Abrindo…</p>'));
  const motivo = await abrir(id);
  // A pessoa já foi para outra tela: o vídeo aberto agora pode ser o dela, e não se mexe nele.
  if (!lugar.isConnected) return undefined;
  if (!atual || atual.id !== id) {
    if (motivo) lugar.replaceChildren(el('div', 'vazio', `<h2>Este vídeo não abriu</h2><p>${esc(motivo)}</p>`));
    return fechar;
  }
  aoConflitar(decidirConflito);
  lugar.innerHTML = `<div class="and"><div class="and-topo"><div><h1></h1><p id="and-faz" role="status"></p></div><div class="and-acoes" id="and-ac"></div></div>
    <ol class="fases"></ol><div id="and-falha"></div><div class="and-elenco" hidden></div><div class="quadros"></div></div>`;
  const quadros = $('.quadros', lugar);
  const editor = () => (location.hash = `#/video/${id}`);
  /** A tela já viu este vídeo sendo feito: só assim faz sentido levar ao editor quando acabar. */
  let viuFazendo = false;
  let viva = true;
  let desenhadas = '';

  /** A IA mudou o roteiro enquanto a pessoa digitava, e a tela esperou ela terminar para mostrar. */
  let naoVisto = false;
  async function aprovar() {
    if (naoVisto) {
      naoVisto = false;
      return void recado('A IA mudou o roteiro enquanto você escrevia. Leia de novo e aprove.', null, null, 7000);
    }
    const r = await mudar('aprovar', { oQue: 'roteiro' });
    if (!r.ok) recado(r.erro.mensagem, null, null, 7000);
    pintar();
  }
  async function outroRoteiro() {
    const corpo = el('div', 'meu-roteiro', '<p>O que mudar? Pode deixar em branco para a IA tentar de outro jeito.</p><textarea rows="3" aria-label="O que mudar no roteiro" placeholder="Ex.: mais engraçado, final mais forte"></textarea>');
    const certeza = await perguntar('Pedir outro roteiro', corpo, [{ nome: 'Voltar', valor: false }, { nome: 'Escrever de novo', valor: true, principal: true }]);
    if (!certeza) return;
    const r = await mudar('reescrever_roteiro', { pedido: $('textarea', corpo).value.trim() });
    if (!r.ok) recado(r.erro.mensagem, null, null, 7000);
    pintar();
  }
  async function continuar() {
    const r = await pedir('produzir', { video: id });
    if (!r.ok) recado(r.erro.mensagem);
  }
  async function cancelar(t) {
    const certeza = await perguntar('Parar este trabalho?', 'O que já ficou pronto continua salvo, e você pode continuar depois.', [
      { nome: 'Voltar', valor: false },
      { nome: 'Parar', valor: true, principal: true },
    ]);
    if (certeza) await pedir('cancelar_geracao', { video: id, trabalho: t.id });
  }

  /** Todas as falas seguidas, no tempo do vídeo, enquanto o resto fica pronto. */
  let pararVozes = null;
  function ouvirVozes(vozes) {
    pararSom();
    let calar = null;
    let acabou = false;
    const fim = Math.max(...vozes.map((x) => x.inicio + x.duracao));
    let relogio = 0;
    pararVozes = () => {
      if (acabou) return;
      acabou = true;
      clearTimeout(relogio);
      calar?.();
      pararVozes = null;
      pintar();
    };
    const minha = pararVozes;
    void tocarSons(id, vozes, 0).then((f) => {
      calar = f;
      if (acabou) return void f();
      relogio = setTimeout(minha, (fim + 0.2) * 1000);
    }, minha);
    pintar();
  }

  /** Sem a chave gratuita quase só a Wikimedia atende: vale oferecer o atalho. */
  async function sugerirPexels(no) {
    const r = await pedir('ler_configuracoes');
    const pexels = r.ok ? r.dados.conexoes.find((c) => c.id === 'pexels') : null;
    if (!pexels || pexels.chave || !pexels.ligada || !no.isConnected || no.querySelector('button')) return;
    no.append(
      el('p', '', 'Para achar mais fotos, pegue a chave gratuita do Pexels e cole em Configurações.'),
      botao('bt pq', 'Abrir Configurações', () => (location.hash = '#/configuracoes')),
    );
  }

  function pintarElenco(s) {
    const no = $('.and-elenco', lugar);
    const pessoas = atual.dados.personagens.filter((p) => p.papel !== 'narrador');
    no.hidden = !pessoas.length || !atual.cenas.length || s.esperaLeitura;
    if (no.hidden) return;
    no.replaceChildren(
      ...pessoas.map((p) => {
        const um = el('div', 'elenco-i');
        um.append(retrato(p), el('span', '', `<b>${esc(p.nome)}</b><small>${esc(p.jeito || p.aparencia)}</small>`));
        return um;
      }),
    );
    const onde = atual.cenas.find((c) => c.animacao?.lugar)?.animacao.lugar;
    if (onde) no.append(el('p', 'dica and-lugar', esc(onde)));
  }

  function pintar() {
    if (!viva || !atual || atual.id !== id) return;
    const s = situacao();
    pintarElenco(s);
    const andando = s.escrevendo ?? s.fazendo;
    if (andando) viuFazendo = true;
    if (s.pronto && !andando && viuFazendo) {
      recado('O vídeo está pronto para ver e ajustar.');
      return void editor();
    }
    document.title = `${atual.dados.titulo} · Carretel`;
    $('h1', lugar).textContent = atual.dados.titulo;
    $('#and-faz', lugar).textContent = s.escrevendo
      ? `${s.escrevendo.estado === 'esperando' ? 'Na fila' : 'A IA está escrevendo o roteiro'}. Leva cerca de um minuto. Pode sair desta tela: o trabalho continua.`
      : s.esperaLeitura ? 'Leia e corrija o roteiro clicando no texto. A voz só começa quando você liberar.'
      : s.fazendo ? `${s.fazendo.estado === 'esperando' ? 'Na fila. Começa quando o trabalho anterior terminar' : s.fazendo.texto}. Pode sair desta tela: o trabalho continua.`
      : s.falhou ? 'Parou no meio. O que já ficou pronto está salvo.'
      : s.pronto ? 'Está tudo pronto.'
      : atual.cenas.length ? 'Falta fazer uma parte.' : 'Este vídeo ainda não tem roteiro.';

    const fases = $('.fases', lugar);
    fases.style.setProperty('--fases', s.fases.length);
    const agora = s.fases.findIndex((f) => f.feito < 1);
    fases.replaceChildren(
      ...s.fases.map((f, i) => {
        const li = el('li', f.feito >= 1 ? 'ok' : i === agora && andando ? 'agora' : '', `<i></i><span>${esc(f.nome)}</span>`);
        li.firstChild.style.transform = `scaleX(${limitar(f.feito, 0, 1)})`;
        return li;
      }),
    );

    const acoes = [];
    const vozes = atual.montado.sons.filter((x) => x.id.startsWith('voz-'));
    const todas = vozes.length > 0 && vozes.length === atual.cenas.flatMap((c) => c.falas).length;
    if (todas) acoes.push(pararVozes ? botao('bt', `${ico('parar', 18)}Parar de ouvir`, () => pararVozes()) : botao('bt', `${ico('tocar', 18)}Ouvir a narração`, () => ouvirVozes(vozes)));
    if (andando) acoes.push(botao('bt-texto', 'Parar', () => cancelar(andando)));
    if (atual.cenas.length) acoes.push(botao('bt', 'Abrir no editor', editor));
    if (s.esperaLeitura) {
      acoes.push(botao('bt', 'Pedir outro roteiro', outroRoteiro), botao('bt bt-1', 'Aprovar e gravar a voz', aprovar));
    } else if (!andando && !s.pronto) {
      if (atual.cenas.length) acoes.push(botao('bt bt-1', 'Fazer o que falta', continuar));
      else acoes.push(botao('bt bt-1', 'Escrever o roteiro', outroRoteiro));
    }
    // Só troca os botões se eles mudaram: sair do texto redesenha a tela, e o clique em "Aprovar" se perderia no meio.
    const barra = $('#and-ac', lugar);
    const chave = [andando?.id, ...acoes.map((b) => b.textContent)].join('|');
    if (barra.dataset.chave !== chave) {
      barra.dataset.chave = chave;
      const foco = barra.contains(document.activeElement) ? document.activeElement.textContent : null;
      barra.replaceChildren(...acoes);
      if (foco) acoes.find((b) => b.textContent === foco)?.focus({ preventScroll: true });
    }

    const falha = $('#and-falha', lugar);
    falha.replaceChildren();
    if (s.falhou) {
      const no = el('div', 'com-problema', `<h2>Não deu certo</h2><p>${esc(s.falhou.erro)}</p>`);
      if (!atual.cenas.length) no.append(botao('bt pq', 'Abrir Configurações', () => (location.hash = '#/configuracoes')));
      falha.append(no);
    } else if (!andando && s.semFoto && s.ultimo?.resultado?.semFoto?.length) {
      // As fotos não travam o resto, mas a pessoa precisa saber por que faltaram e o que fazer.
      const porque = s.ultimo.resultado.porqueSemFoto ?? 'A busca não achou nenhuma foto gratuita que servisse.';
      falha.append(el('div', 'com-problema', `<h2>${s.semFoto > 1 ? 'Faltam' : 'Falta'} ${plural(s.semFoto, 'foto', 'fotos')}</h2><p>${esc(porque)}</p><p>O resto está salvo. Espere alguns minutos e clique em “Fazer o que falta”, ou abra no editor para escolher as fotos.</p>`));
      void sugerirPexels(falha.lastElementChild);
    }
    desenharQuadros(s);
  }

  function desenharQuadros(s) {
    // Quem está corrigindo o roteiro não pode ter o texto trocado debaixo dos dedos.
    if (quadros.contains(document.activeElement) && document.activeElement.matches('textarea')) return conferirCampos();
    const marca = JSON.stringify([atual.versao, s.esperaLeitura, s.escrevendo?.id]);
    if (marca === desenhadas) return undefined;
    desenhadas = marca;
    const { formato } = atual.dados;
    const { largura, altura, classe } = FORMATOS[formato];
    const n = atual.cenas.length;
    quadros.className = `quadros ${classe}${n > 8 && !s.esperaLeitura ? ' muitos' : ''}${s.esperaLeitura ? ' lendo' : ''}`;
    quadros.style.setProperty('--n', Math.min(n || 4, 6));
    if (!n) {
      // Ainda não se sabe quantas cenas virão: quatro lugares vazios.
      quadros.replaceChildren(...Array.from({ length: 4 }, (_, i) => el('article', 'quadro-p', `<div class="q-tela" style="aspect-ratio:${largura}/${altura}"><b>${i + 1}</b></div>`)));
      return undefined;
    }
    quadros.replaceChildren(...atual.cenas.map((c, i) => quadro(c, i, s)));
    return undefined;
  }

  function quadro(cena, i, s) {
    const { formato } = atual.dados;
    const { largura, altura } = FORMATOS[formato];
    const no = el('article', 'quadro-p');
    no.setAttribute('aria-label', `Cena ${i + 1}`);
    const tela = el('div', 'q-tela', `<b>${i + 1}</b>`);
    tela.style.aspectRatio = `${largura}/${altura}`;
    const temImagem = cena.animacao ? cena.animacao.desenho !== 'falta' : cena.elementos.some((e) => ['foto', 'video', 'html'].includes(e.tipo));
    if (temImagem) {
      const mini = miniatura(atual.montado.cenas.get(cena.id), formato);
      mini.classList.add('pronta');
      tela.append(mini);
    }
    if (!s.esperaLeitura) no.append(tela);
    else no.append(el('h2', 'q-numero', `${i + 1}${cena.titulo ? ` · ${esc(cena.titulo)}` : ''}`));

    const noTempo = atual.linha.cenas[i];
    for (const fala of noTempo.falas) {
      const quem = atual.dados.personagens.find((p) => p.id === fala.personagem);
      const nome = trilhaDaFala(fala) === 'narracao' ? '' : `${quem?.nome}: `;
      if (s.esperaLeitura) {
        const linha = el('label', 'q-fala', `<small>${esc(nome ? quem.nome : 'Narrador')}</small>`);
        linha.append(
          campoDeTexto({
            nome: `Fala da cena ${i + 1}${nome ? `, ${quem.nome}` : ''}`,
            linhas: Math.max(2, Math.ceil(fala.texto.length / 42)),
            enterSalva: true,
            ler: () => cenaPorId(cena.id)?.falas.find((f) => f.id === fala.id)?.texto ?? null,
            salvar: async (texto) => (await ajustarPeca(cena.id, fala.id, { texto }, { minha: texto })).ok,
          }),
        );
        no.append(linha);
        continue;
      }
      const som = atual.montado.sons.find((x) => x.id === `voz-${fala.id}`);
      const faixa = el('div', `q-som ${nome ? 't-fala' : 't-narr'}`);
      const ouvir = botaoOuvir(`Ouvir a voz da cena ${i + 1}`, (fim) => {
        pararVozes?.();
        return tocarDoVideo(id, som.arquivo, fim);
      });
      ouvir.disabled = !som;
      const onda = el('canvas');
      const pals = el('div', 'q-pals');
      faixa.append(ouvir, onda, pals);
      no.append(faixa, el('p', 'q-texto', `${nome ? `<b>${esc(nome)}</b>` : ''}${esc(fala.texto)}`));
      if (!som) continue;
      requestAnimationFrame(() => desenharOnda(onda, id, som, { cor: getComputedStyle(onda).getPropertyValue('--cor-t').trim() }));
      const dura = fala.fim - fala.inicio;
      const presas = new Set(noTempo.pecas.filter((p) => !p.perdida).map((p) => posicaoDa(p.preso, fala)).filter((k) => k >= 0));
      pals.innerHTML = [...presas].map((k) => {
        const x = ((fala.palavras[k].inicio - fala.inicio) / dura) * 100;
        return `<i class="preso" style="left:${x}%"></i><b style="left:${limitar(x, 0, 78)}%">${esc(limpa(fala.palavras[k].texto))}</b>`;
      }).join('');
    }
    return no;
  }

  const mudou = ({ novas }) => {
    if (novas.some((m) => m.autor === 'ia') && quadros.contains(document.activeElement)) naoVisto = true;
    pintar();
  };
  const largar = [aoMudar('mudou', mudou), aoMudar('trabalho', pintar)];
  quadros.addEventListener('focusout', () => setTimeout(() => quadros.isConnected && pintar(), 0));
  pintar();
  return () => {
    viva = false;
    largar.forEach((f) => f());
    aoConflitar(async () => false);
    pararVozes?.();
    pararSom();
    fechar();
  };
}
