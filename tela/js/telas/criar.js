/** Criar: um tema, um clique, e o resto é automático. Quem escreve o roteiro é a IA ligada nas Configurações. */
import { $, $$, FORMATOS, botao, el, esc } from '../base.js';
import { perguntar, recado } from '../avisos.js';
import { ESTILOS } from '../descrever.js';
import { botaoOuvir, seletor } from '../editor/campos.js';
import { DESENHOS_DE_ESTILO } from '../editor/estilos.js';
import { paraBusca } from '../palavras.js';
import { existe, pedir } from '../servidor.js';
import { pararSom, tocarAmostra } from '../som.js';
import { topo } from '../topo.js';

const IDEIAS = [
  { tipo: 'historia_animada', imagem: 'ideia-sino.webp', titulo: 'O sino da padaria', tema: 'Um padeiro toca o sino toda manhã. Um dia o sino congela, e a montanha responde.' },
  { tipo: 'historia_animada', imagem: 'ideia-bilhete.webp', titulo: 'O bilhete no cesto de pão', tema: 'Um padeiro acha um bilhete sem nome no cesto de pão, e a vizinha resolve descobrir quem escreveu.' },
  { tipo: 'historia_animada', imagem: 'ideia-sineta.webp', titulo: 'Quem toca a sineta na praia?', tema: 'Toda tarde uma sineta toca na praia. Um pescador desconfiado resolve descobrir quem é, e por quê.' },
  { tipo: 'imagens_reais', imagem: 'ideia-rios.jpg', titulo: 'Os rios que voam sobre o Brasil', tema: 'Como a floresta amazônica manda chuva para longe pelos rios voadores' },
  { tipo: 'imagens_reais', imagem: 'ideia-polvo.jpg', titulo: 'Por que o polvo tem três corações?', tema: 'Por que o polvo tem três corações e sangue azul' },
  { tipo: 'imagens_reais', imagem: 'ideia-cafe.jpg', titulo: 'O café não dá energia', tema: 'O café não dá energia: ele só esconde o cansaço' },
];
const TIPOS = [
  { id: 'historia_animada', nome: 'História animada', jeito: 'Personagens que falam e vivem uma história', exemplo: 'um padeiro e um sino que não toca' },
  { id: 'imagens_reais', nome: 'Imagens reais', jeito: 'Fotos verdadeiras com texto e movimento', exemplo: 'por que o céu é azul' },
];
const DURACOES = { 30: '30 s', 60: '1 min', 120: '2 min', 180: '3 min' };

/** O que já foi escolhido sobrevive a trocar de tela. */
let escolhas = null;

/** O desenho em movimento da escolha de tipo: 53 quadros em uma folha de 8 colunas. */
function previaAnimada(tela) {
  const folha = new Image();
  const g = tela.getContext('2d');
  let laco = 0;
  let ultimo = -1;
  const desenhar = (n) => g.drawImage(folha, (n % 8) * 320, Math.floor(n / 8) * 180, 320, 180, 0, 0, 320, 180);
  folha.addEventListener('load', () => {
    desenhar(14);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const passo = (agora) => {
      laco = requestAnimationFrame(passo);
      const n = Math.floor(agora / 83) % 53;
      if (n !== ultimo) desenhar((ultimo = n));
    };
    laco = requestAnimationFrame(passo);
  });
  folha.src = 'imagens/tipo-animada.webp';
  return () => cancelAnimationFrame(laco);
}

export async function telaCriar(lugar) {
  document.title = 'Criar · Carretel';
  topo('criar');
  const abrindo = el('div', 'vazio', '<p>Abrindo…</p>');
  lugar.replaceChildren(abrindo);
  const [opcoes, ajustes] = await Promise.all([pedir('opcoes'), pedir('ler_configuracoes')]);
  // A pessoa já foi para outra tela enquanto as respostas vinham: não desenhar por cima dela.
  if (!abrindo.isConnected) return undefined;
  const padroes = ajustes.ok ? ajustes.dados.padroes : { tipo: 'historia_animada', formato: 'deitado', duracao: 60, estilo: 'documentario', conferirRoteiro: true };
  const vozes = opcoes.ok ? opcoes.dados.vozes : [];
  const vozPadrao = ajustes.ok ? ajustes.dados.preferencias.vozPadrao : null;
  escolhas ??= { tema: '', ...padroes, narrador: vozPadrao ?? vozes[0]?.id };
  const e = escolhas;
  const claude = ajustes.ok ? ajustes.dados.conexoes.find((c) => c.id === 'claude') : null;

  lugar.innerHTML = `<div class="criar">
    <section class="criar-tema"><h1>Sobre o que vai ser o vídeo?</h1>
      <div class="caixa-tema"><textarea id="tema" rows="1" maxlength="600" aria-label="Tema do vídeo"></textarea></div>
      <div class="tipos-v" id="tipos" role="group" aria-label="Tipo de vídeo"></div>
      <div id="aviso-ia"></div>
      <div class="ou"><h2>Ou comece por uma ideia</h2></div><div class="mosaico" id="ideias"></div></section>
    <section class="criar-op" aria-label="Como vai ser o vídeo"><div class="op-rolagem">
      <fieldset><legend>Formato</legend><div class="formatos" id="fmt"></div></fieldset>
      <fieldset><legend>Duração</legend><div id="dur"></div></fieldset>
      <fieldset id="f-est"><legend>Estilo</legend><div class="estilos" id="est"></div></fieldset>
      <fieldset id="f-elenco"><legend>Personagens</legend><p class="dica">A IA cria os personagens a partir do tema. Você muda nome, roupa, cor e voz depois.</p></fieldset>
      <fieldset><legend>Quem narra</legend><div class="vozes" id="voz"></div></fieldset></div>
      <div class="criar-fim"><label class="marca-op"><input type="checkbox" id="parar"> Quero ler o roteiro antes da voz</label>
      <button class="bt bt-1 grande" id="criar" type="button">Criar vídeo</button><p class="dica" id="falta"></p></div></section></div>`;
  const tema = $('#tema', lugar);
  const cresce = () => {
    tema.style.height = 'auto';
    tema.style.height = `${Math.min(110, tema.scrollHeight)}px`;
  };

  const tipos = new Map();
  for (const t of TIPOS) {
    const b = botao('tipo-v', `<span class="tipo-t">${t.id === 'historia_animada' ? '<canvas width="320" height="180"></canvas>' : '<img src="imagens/ideia-rios.jpg" alt="">'}</span><span class="tipo-n"><b>${t.nome}</b><small>${t.jeito}</small></span>`, () => {
      e.tipo = t.id;
      pintar();
    });
    tipos.set(t.id, b);
    $('#tipos', lugar).append(b);
  }
  const pararPrevia = previaAnimada($('canvas', lugar));

  let criando = false;
  async function criar() {
    if (criando) return;
    const texto = e.tema.trim();
    if (texto.length < 3) return void tema.focus();
    criando = true;
    const b = $('#criar', lugar);
    b.disabled = true;
    b.textContent = 'Criando…';
    const r = await pedir('criar_do_tema', {
      tema: texto,
      tipo: e.tipo,
      formato: e.formato,
      duracao: e.duracao,
      visual: { estilo: e.estilo },
      ...(e.narrador ? { narrador: e.narrador } : {}),
      conferirRoteiro: e.conferirRoteiro,
    });
    criando = false;
    if (r.ok) {
      escolhas = null;
      location.hash = `#/andamento/${r.dados.video}`;
      return;
    }
    recado(r.erro.mensagem, null, null, 8000);
    pintar();
  }

  /** Sem a IA que escreve, ou para quem já tem o texto: cada parágrafo vira uma cena. */
  async function escreverEuMesmo() {
    const corpo = el('div', 'meu-roteiro', '<p>Escreva o que a voz vai dizer. <b>Cada parágrafo vira uma cena.</b></p><textarea rows="11" aria-label="O que a voz vai dizer"></textarea>');
    const campo = $('textarea', corpo);
    campo.value = e.meuRoteiro ?? '';
    campo.addEventListener('input', () => (e.meuRoteiro = campo.value));
    const certeza = await perguntar('Meu roteiro', corpo, [{ nome: 'Voltar', valor: false }, { nome: 'Criar com este roteiro', valor: true, principal: true }]);
    if (!certeza) return;
    const cenas = campo.value.split(/\n\s*\n|\n/).map((t) => t.trim()).filter(Boolean);
    if (!cenas.length) return void recado('Escreva pelo menos uma frase.');
    const grande = cenas.find((t) => t.length > 1000);
    if (grande) return void recado('Um dos parágrafos passa de 1.000 letras. Divida em partes menores.');
    const titulo = (e.tema.trim() || cenas[0]).slice(0, 80);
    const r = await pedir('criar_video', { titulo, tema: e.tema.trim(), tipo: e.tipo, formato: e.formato, visual: { estilo: e.estilo } });
    if (!r.ok) return void recado(r.erro.mensagem);
    const { video, personagens } = r.dados;
    const narrador = personagens.find((p) => p.papel === 'narrador') ?? personagens[0];
    const s = await pedir('salvar_roteiro', {
      video,
      versaoLida: r.dados.versao,
      personagens: [{ ...narrador, voz: { ...narrador.voz, id: e.narrador ?? narrador.voz.id } }],
      cenas: cenas.map((texto, i) => ({ id: `cena-${i + 1}`, falas: [{ id: `fala-${i + 1}`, personagem: narrador.id, texto }] })),
    });
    if (!s.ok) return void recado(s.erro.mensagem);
    if (e.tipo === 'imagens_reais') {
      // Cada cena já nasce sabendo que foto procurar.
      let { versao } = s.dados;
      for (const [i, texto] of cenas.entries()) {
        const b = await pedir('alterar_cena', { video, versaoLida: versao, cena: `cena-${i + 1}`, campos: { busca: paraBusca(texto) } });
        if (b.ok) versao = b.dados.versao;
      }
    }
    escolhas = null;
    location.hash = `#/andamento/${video}`;
  }

  const ideias = $('#ideias', lugar);
  const cartoes = () => {
    // Os dois tipos aparecem sempre; o escolhido vem primeiro.
    const lista = [...IDEIAS.filter((i) => i.tipo === e.tipo), ...IDEIAS.filter((i) => i.tipo !== e.tipo)];
    ideias.replaceChildren(
      ...lista.map((i, n) => {
        const no = el('div', `ideia i${n}${e.tema === i.tema ? ' on' : ''}`);
        const pegar = () => {
          e.tipo = i.tipo;
          e.tema = i.tema;
        };
        const b = botao('ideia-b', `<img src="imagens/${i.imagem}" alt=""><span><small>${i.tipo === 'historia_animada' ? 'História animada' : 'Imagens reais'}</small><b>${esc(i.titulo)}</b></span>`, () => {
          pegar();
          tema.value = e.tema;
          pintar();
          tema.focus({ preventScroll: true });
        });
        b.setAttribute('aria-pressed', e.tema === i.tema);
        const ja = botao('bt bt-1 pq ideia-go', 'Criar já', () => {
          pegar();
          void criar();
        });
        ja.setAttribute('aria-label', `Criar já: ${i.titulo}`);
        no.append(b, ja);
        return no;
      }),
    );
  };

  function pintar() {
    if (!lugar.contains(ideias)) return;
    const anima = e.tipo === 'historia_animada';
    for (const [id, b] of tipos) {
      b.classList.toggle('on', id === e.tipo);
      b.setAttribute('aria-pressed', id === e.tipo);
    }
    tema.placeholder = `Escreva do seu jeito. Ex.: ${TIPOS.find((t) => t.id === e.tipo).exemplo}`;
    $('#f-est', lugar).hidden = anima;
    $('#f-elenco', lugar).hidden = !anima;
    $('#fmt', lugar).replaceChildren(
      ...Object.entries(FORMATOS).map(([id, f]) => {
        const b = botao(`fmt${e.formato === id ? ' on' : ''}`, `<i style="aspect-ratio:${f.largura}/${f.altura}"></i><b>${f.nome}</b><small>${f.uso}</small>`, () => {
          e.formato = id;
          pintar();
        });
        b.setAttribute('aria-pressed', e.formato === id);
        return b;
      }),
    );
    const duracoes = e.duracao in DURACOES ? DURACOES : { ...DURACOES, [e.duracao]: `${e.duracao} s` };
    $('#dur', lugar).replaceChildren(
      seletor('Duração', duracoes, String(e.duracao), (d) => {
        e.duracao = Number(d);
        pintar();
      }),
    );
    $('#est', lugar).replaceChildren(
      ...Object.entries(ESTILOS).map(([id, nome]) => {
        const b = botao(`estilo${e.estilo === id ? ' on' : ''}`, `<svg class="palco desenho-estilo" viewBox="0 0 120 68" style="--tema:#1f6f5c" aria-hidden="true">${DESENHOS_DE_ESTILO[id]}</svg><b>${nome}</b>`, () => {
          e.estilo = id;
          pintar();
        });
        b.setAttribute('aria-pressed', e.estilo === id);
        return b;
      }),
    );
    for (const b of $$('.voz', lugar)) {
      const on = b.dataset.voz === e.narrador;
      b.classList.toggle('on', on);
      $('.voz-n', b).setAttribute('aria-pressed', on);
    }
    cartoes();
    pronto();
  }
  function pronto() {
    const ok = e.tema.trim().length >= 3;
    const b = $('#criar', lugar);
    b.disabled = !ok || criando;
    if (!criando) b.textContent = 'Criar vídeo';
    $('#falta', lugar).textContent = !ok ? 'Escreva um tema ou escolha uma ideia.' : e.conferirRoteiro ? 'A IA escreve o roteiro e espera você ler.' : 'O resto é automático. Você ajusta depois, se quiser.';
    cresce();
  }

  const lista = $('#voz', lugar);
  for (const v of vozes) {
    const no = el('div', 'voz');
    no.dataset.voz = v.id;
    if (existe('ouvir_voz')) no.append(botaoOuvir(`Ouvir ${v.nome}`, (fim) => tocarAmostra(v.id, fim)));
    no.append(
      botao('voz-n', `<b>${esc(v.nome)}</b><small>${esc(v.jeito)}</small>`, () => {
        e.narrador = v.id;
        pintar();
      }),
    );
    lista.append(no);
  }

  // Se a IA que escreve não está disponível, a tela diz antes de a pessoa clicar.
  const semIa = claude && ['desligada', 'com_erro', 'no_limite'].includes(claude.situacao);
  const aviso = $('#aviso-ia', lugar);
  if (semIa) {
    const no = el('div', 'com-problema', `<h2>A IA que escreve não está disponível</h2><p>${esc(claude.mensagem)}</p>`);
    no.append(botao('bt pq', 'Abrir Configurações', () => (location.hash = '#/configuracoes')));
    aviso.append(no);
  }
  $('.ou', lugar).append(botao('bt-texto', 'Já tenho o texto', escreverEuMesmo));

  tema.value = e.tema;
  tema.addEventListener('input', () => {
    e.tema = tema.value;
    $$('.ideia.on', lugar).forEach((i) => i.classList.remove('on'));
    pronto();
  });
  tema.addEventListener('keydown', (k) => {
    if (k.key !== 'Enter' || k.shiftKey) return;
    k.preventDefault();
    void criar();
  });
  const parar = $('#parar', lugar);
  parar.checked = e.conferirRoteiro;
  parar.addEventListener('change', () => {
    e.conferirRoteiro = parar.checked;
    pronto();
  });
  $('#criar', lugar).addEventListener('click', criar);
  pintar();
  return () => {
    pararPrevia();
    pararSom();
  };
}
