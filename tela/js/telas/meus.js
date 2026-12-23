/** Meus vídeos: a lista, com procura, e o que dá para fazer com cada um. */
import { $, FORMATOS, TIPOS, botao, el, esc, haQuanto, plural, semAcento, tempo } from '../base.js';
import { abrirJanelinha, fecharJanelinha, perguntar, recado } from '../avisos.js';
import { ico } from '../icones.js';
import { lerMontado, miniatura } from '../montado.js';
import { existe, ouvir, pedir } from '../servidor.js';
import { topo } from '../topo.js';

const EXEMPLOS = [
  ['sino_da_padaria', 'O sino da padaria', 'história animada'],
  ['de_onde_vem_a_chuva', 'De onde vem a chuva', 'imagens reais'],
];
const abrir = (id) => (location.hash = `#/video/${id}`);
/** Vídeo sem cenas, ou ainda sendo feito, abre no andamento. */
const abrirVideo = (v) => (location.hash = v.fazendo || !v.cenas ? `#/andamento/${v.video}` : `#/video/${v.video}`);

function situacao(v, fazendo) {
  if (fazendo) return ['s-fazendo', 'Sendo feito'];
  if (v.mp4) return v.mp4 === 'pronto' ? ['s-pronto', 'MP4 pronto'] : ['s-fazendo', 'Gerando o MP4'];
  if (!v.cenas) return ['s-editando', 'Sem roteiro ainda'];
  if (v.aprovado.video) return ['s-pronto', 'Aprovado'];
  return ['s-editando', 'Em edição'];
}

export async function telaMeus(lugar) {
  document.title = 'Meus vídeos · Carretel';
  topo('meus');
  lugar.innerHTML = `<div class="meus"><div class="meus-topo"><h1>Meus vídeos</h1>
    <label class="busca" hidden>${ico('lupa', 18)}<input id="m-q" placeholder="Procurar pelo nome" aria-label="Procurar pelo nome"></label><span id="m-novo"></span></div>
    <div id="m-lista" aria-busy="true"></div></div>`;
  const procura = $('#m-q', lugar);
  const lista = $('#m-lista', lugar);
  let videos = [];
  let comProblema = [];
  let viva = true;
  /** As tiras já desenhadas, por vídeo e versão: procurar não desenha tudo de novo. */
  const tiras = new Map();

  const exemplo = botao('bt', `${ico('mais', 18)}Abrir um exemplo`, () => {
    const no = el('div', 'menu');
    for (const [qual, nome, tipo] of EXEMPLOS) {
      no.append(
        botao('', `${ico(qual === 'sino_da_padaria' ? 'elenco' : 'foto', 18)}<span>${esc(nome)}<br><small>${tipo}</small></span>`, async (e) => {
          const b = e.currentTarget;
          b.disabled = true;
          const r = await pedir('criar_exemplo', { qual });
          fecharJanelinha(false);
          if (r.ok) abrir(r.dados.video);
          else recado(r.erro.mensagem);
        }),
      );
    }
    abrirJanelinha(exemplo, no, { nome: 'Exemplos' });
  });
  exemplo.setAttribute('aria-haspopup', 'dialog');
  const novo = $('#m-novo', lugar);
  novo.className = 'c-ac';
  if (existe('criar_exemplo')) novo.append(exemplo);
  novo.append(botao('bt bt-1', `${ico('mais', 18)}Criar vídeo`, () => (location.hash = '#/criar')));

  async function ler() {
    const r = await pedir('listar_videos');
    if (!viva) return;
    if (!r.ok) {
      lista.replaceChildren(el('div', 'vazio', `<p>${esc(r.erro.mensagem)}</p>`));
      return;
    }
    videos = r.dados.videos;
    comProblema = r.dados.comProblema ?? [];
    if (videos.every((v) => v.mudouEm)) videos.sort((a, b) => b.mudouEm.localeCompare(a.mudouEm));
    const andando = await Promise.all(videos.map((v) => pedir('acompanhar_geracao', { video: v.video })));
    if (!viva) return;
    videos.forEach((v, i) => {
      const t = andando[i].ok ? andando[i].dados.trabalhos : [];
      const vivo = (x) => x.estado === 'esperando' || x.estado === 'fazendo';
      v.fazendo = t.some((x) => !['quadros', 'mp4'].includes(x.tipo) && vivo(x));
      const mp4 = t.findLast((x) => x.tipo === 'mp4');
      v.mp4 = mp4 && vivo(mp4) ? 'fazendo' : mp4?.estado === 'pronto' && v.aprovado.video ? 'pronto' : null;
    });
    desenharQuandoDer();
  }

  /** Redesenhar com o menu aberto ou o nome sendo escrito jogaria fora o que a pessoa está fazendo: espera ela terminar. */
  let adiado = 0;
  function desenharQuandoDer() {
    clearTimeout(adiado);
    if (!viva) return;
    if ($('[contenteditable="plaintext-only"], [aria-expanded="true"]', lista)) adiado = setTimeout(desenharQuandoDer, 200);
    else desenhar();
  }

  function tira(v) {
    const chave = `${v.video}/${v.versao}`;
    if (tiras.has(chave)) return tiras.get(chave);
    // A tira é reaproveitada entre leituras: pergunta na hora em que pé o vídeo está.
    const rolo = botao('fita-rolo', '', () => abrirVideo(videos.find((x) => x.video === v.video) ?? v));
    rolo.setAttribute('aria-label', `Abrir ${v.titulo}`);
    tiras.set(chave, rolo);
    if (!v.cenas) {
      rolo.append(el('span', 'fita-faz', 'Ainda sem cenas'));
      return rolo;
    }
    const cabem = Math.min(v.cenas, v.formato === 'em_pe' ? 12 : 7);
    const lugares = Array.from({ length: cabem }, () => el('span', 'fita-q'));
    for (const q of lugares) {
      const vaga = el('span', 'palco mini');
      vaga.style.setProperty('--prop', `${FORMATOS[v.formato].largura}/${FORMATOS[v.formato].altura}`);
      q.append(vaga);
    }
    rolo.append(...lugares);
    // Só lê o vídeo quando a tira dele estiver perto de aparecer.
    const olho = new IntersectionObserver(
      async ([e]) => {
        if (!e.isIntersecting) return;
        olho.disconnect();
        const { cenas } = await lerMontado(v.video, v.formato).catch(() => ({ cenas: new Map() }));
        [...cenas.values()].slice(0, cabem).forEach((codigo, i) => lugares[i]?.replaceChildren(miniatura(codigo, v.formato)));
      },
      { rootMargin: '300px' },
    );
    olho.observe(rolo);
    return rolo;
  }

  function mudarNome(v, titulo) {
    titulo.contentEditable = 'plaintext-only';
    titulo.focus();
    getSelection().selectAllChildren(titulo);
    let feito = false;
    const ouvintes = new AbortController();
    const fim = async (salvar) => {
      if (feito) return;
      feito = true;
      ouvintes.abort();
      titulo.contentEditable = 'false';
      const novo = titulo.textContent.trim();
      titulo.textContent = v.titulo;
      if (!salvar || !novo || novo === v.titulo) return;
      titulo.textContent = novo;
      // Se a IA mexeu em outra coisa, o nome novo continua valendo: lê a versão de agora e tenta de novo.
      for (let vez = 0; vez < 3; vez++) {
        const agora = await pedir('ler_video', { video: v.video });
        const r = await pedir('ajustar_video', { video: v.video, versaoLida: agora.dados?.versao ?? v.versao, titulo: novo });
        if (r.ok) return void recado('Nome mudado.');
        if (r.erro.codigo !== 'versao_velha') {
          titulo.textContent = v.titulo;
          return void recado(r.erro.mensagem);
        }
      }
    };
    titulo.addEventListener('blur', () => fim(true), { signal: ouvintes.signal });
    titulo.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          void fim(true);
        }
        if (e.key === 'Escape') void fim(false);
      },
      { signal: ouvintes.signal },
    );
  }

  async function apagar(v) {
    const da = existe('recuperar_video');
    if (!da) {
      const certeza = await perguntar(
        `Apagar “${v.titulo}”?`,
        'Ele sai da lista e vai para a pasta “_lixeira”, dentro da pasta de vídeos. Os arquivos não são destruídos.',
        [{ nome: 'Voltar', valor: false }, { nome: 'Apagar', valor: true, principal: true }],
      );
      if (!certeza) return;
    }
    const r = await pedir('apagar_video', { video: v.video });
    if (!r.ok) return void recado(r.erro.mensagem);
    await ler();
    if (!da) return void recado(`“${v.titulo}” foi para a lixeira.`);
    recado(
      `“${v.titulo}” foi para a lixeira.`,
      'Desfazer',
      async () => {
        const volta = await pedir('recuperar_video', { item: r.dados.item });
        if (!volta.ok) recado(volta.erro.mensagem);
        void ler();
      },
      9000,
    );
  }

  function maisAcoes(v, dono, titulo) {
    const no = el('div', 'menu');
    const item = (icone, nome, fazer) =>
      no.append(
        botao('', `${ico(icone, 18)}${nome}`, () => {
          fecharJanelinha(false);
          void fazer();
        }),
      );
    item('lapis', 'Mudar o nome', () => mudarNome(v, titulo));
    if (existe('copiar_video')) {
      item('copiar', 'Fazer uma cópia', async () => {
        const r = await pedir('copiar_video', { video: v.video });
        recado(r.ok ? 'Cópia criada.' : r.erro.mensagem);
        void ler();
      });
    }
    item('lixo', 'Apagar', () => apagar(v));
    abrirJanelinha(dono, no, { nome: 'Ações do vídeo' });
  }

  function fita(v) {
    const no = el('article', `fita ${FORMATOS[v.formato].classe}`);
    const [classe, texto] = situacao(v, v.fazendo);
    const partes = [tempo(v.duracao), FORMATOS[v.formato].nome, TIPOS[v.tipo], plural(v.cenas, 'cena', 'cenas')];
    if (v.mudouEm) partes.push(haQuanto(v.mudouEm));
    const info = el('div', 'fita-info', `<div><h2>${esc(v.titulo)}</h2><p><span class="situ ${classe}">${texto}</span> · ${partes.map(esc).join(' · ')}</p></div>`);
    const acoes = el('div', 'c-ac');
    const mais = botao('bt-ico', ico('pontos'), () => maisAcoes(v, mais, $('h2', info)), `Mais ações para ${v.titulo}`);
    mais.setAttribute('aria-haspopup', 'dialog');
    acoes.append(botao('bt', v.fazendo ? 'Ver andamento' : 'Abrir', () => abrirVideo(v)), mais);
    info.append(acoes);
    no.append(tira(v), info);
    return no;
  }

  function desenhar() {
    lista.removeAttribute('aria-busy');
    $('.busca', lugar).hidden = videos.length < 2;
    const texto = semAcento(procura.value).trim();
    const achados = videos.filter((v) => semAcento(v.titulo).includes(texto));
    const nos = comProblema.map(({ video, motivo }) => el('article', 'com-problema', `<h2>Um vídeo não abriu: ${esc(video)}</h2><p>${esc(motivo)}</p><p>Não apague a pasta dele. Mostre este aviso à IA.</p>`));
    nos.push(...achados.map(fita));
    if (!videos.length) {
      const vazio = el('div', 'vazio', '<h2>Você ainda não tem vídeos</h2><p>Crie o primeiro a partir de um tema, ou abra um dos exemplos para conhecer a tela.</p>');
      const c = el('div', 'c-ac');
      if (existe('criar_exemplo')) {
        for (const [qual, nome] of EXEMPLOS) {
          c.append(
            botao('bt', esc(nome), async () => {
              const r = await pedir('criar_exemplo', { qual });
              if (r.ok) abrir(r.dados.video);
              else recado(r.erro.mensagem);
            }),
          );
        }
      }
      vazio.append(c);
      nos.push(vazio);
    } else if (!achados.length) nos.push(el('div', 'vazio', `<p>Nenhum vídeo com “${esc(procura.value)}”.</p>`));
    lista.replaceChildren(...nos);
  }

  procura.addEventListener('input', desenhar);
  // A IA pode criar ou mudar um vídeo a qualquer momento. Muitas mudanças seguidas viram uma leitura só.
  let espera = 0;
  const depois = () => {
    clearTimeout(espera);
    espera = setTimeout(ler, 300);
  };
  const largar = [ouvir('video', depois), ouvir('trabalho', (t) => t.tipo !== 'quadros' && depois()), ouvir('ligacao', depois)];
  await ler();
  return () => {
    viva = false;
    clearTimeout(espera);
    largar.forEach((f) => f());
  };
}
