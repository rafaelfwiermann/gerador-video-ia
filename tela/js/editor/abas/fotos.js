/** Escolher foto: as do vídeo, a busca na internet e as do computador. */
import { $, $$, botao, el, esc, plural } from '../../base.js';
import { atual } from '../../aberto.js';
import { recado } from '../../avisos.js';
import { ico } from '../../icones.js';
import { existe, naPrevia, pedir } from '../../servidor.js';
import { usarFotoAchada, usarFotoDoComputador, usarFotoDoVideo } from '../acoes.js';
import { acharPeca, cenaPorId, ed, selecionar, sinal } from '../estado.js';

const SELOS = { proprio: ['li', 'Sua ou nossa'], livre: ['li', 'Uso livre'], com_credito: ['cr', 'Pede crédito'], desconhecido: ['cr', 'Sem licença conhecida'] };
export const selo = (licenca) => `<i class="selo ${SELOS[licenca.uso][0]}">${SELOS[licenca.uso][1]}</i>`;

export function cartaoDaFoto(idDaMidia, aoTrocar, grande = false) {
  const m = atual.dados.midias.find((x) => x.id === idDaMidia);
  const no = el(
    'div',
    `p-foto${grande ? ' grande' : ''}`,
    `<img src="${esc(naPrevia(atual.id, m.arquivo))}" alt=""><span><b>${esc(m.nome)}</b><small>${esc(m.licenca.autor)}</small><small>${selo(m.licenca)}</small></span>`,
  );
  if (aoTrocar) no.append(botao('bt', 'Trocar', aoTrocar));
  return no;
}

/** Palavras que não ajudam a achar foto. */
const VAZIAS = new Set('a o as os um uma de da do das dos em no na nos nas que e é por para com se sua seu já ela ele isso esta este aqui vem foi ser tem mais mas como onde quando todo toda hoje pode ter sido boa parte'.split(' '));
function sugerirBusca(cena) {
  const texto = [cena.elementos.find((e) => e.tipo === 'texto')?.texto, ...cena.falas.map((f) => f.texto)].filter(Boolean).join(' ');
  const boas = texto.split(/[^\p{L}]+/u).filter((p) => p.length > 2 && !VAZIAS.has(p.toLowerCase()));
  return [...new Set(boas.map((p) => p.toLowerCase()))].slice(0, 3).join(' ');
}

export function abaFotos() {
  const { cena: idDaCena, id } = ed.sub;
  const cena = cenaPorId(idDaCena);
  const peca = id ? acharPeca(cena, id)?.peca : null;
  const volta = el('div', 'p-volta');
  volta.append(
    botao('bt-texto', `${ico('volta', 18)}Voltar`, () => {
      ed.sub = null;
      sinal('painel');
    }),
  );
  const nos = [volta, el('h2', 'pa-tit', peca ? 'Trocar foto' : 'Colocar uma foto')];

  let ocupado = false;
  /** Enquanto baixa, um clique em outra foto espera a vez. */
  const usar = async (b, fazer) => {
    if (ocupado) return;
    ocupado = true;
    b.setAttribute('aria-busy', 'true');
    const deu = await fazer();
    ocupado = false;
    b.removeAttribute('aria-busy');
    if (!deu) return;
    recado('Foto trocada.');
    if (!peca) {
      ed.sub = null;
      sinal('painel');
    } else marcarAtual();
  };
  const marcarAtual = () => {
    const agora = acharPeca(cenaPorId(idDaCena), id)?.peca.midia;
    $$('.foto-op[data-midia]').forEach((b) => b.classList.toggle('on', b.dataset.midia === agora));
  };

  /* ---------- internet ---------- */
  ed.sub.busca ??= sugerirBusca(cena);
  const busca = el('form', 'busca', `${ico('lupa', 18)}<input type="text" id="f-q" placeholder="Procurar imagem real" aria-label="Procurar imagem real">`);
  const campo = $('input', busca);
  campo.value = ed.sub.busca;
  const info = el('p', 'dica');
  info.setAttribute('role', 'status');
  const grade = el('div', 'fotos-grade');
  const mostrarAchadas = () => {
    const { achadas } = ed.sub;
    if (!achadas) return;
    const avisos = [...new Set(achadas.flatMap((a) => a.avisos ?? []))];
    info.textContent = achadas.length ? `${plural(achadas.length, 'imagem', 'imagens')}. Clique para usar.` : `Nada para “${ed.sub.busca}”. Tente palavras mais simples, ou em inglês.`;
    grade.replaceChildren(
      ...achadas.map((a) => {
        const b = botao(
          'foto-op',
          `${a.miniatura ? `<img src="${esc(a.miniatura)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="vaga-foto">sem amostra</span>'}<b>${esc(a.titulo)}</b><small>${esc(a.licenca.autor)}</small><small>${selo(a.licenca)} ${esc(a.licenca.nome)}</small>`,
          () => usar(b, () => usarFotoAchada(idDaCena, id, a)),
        );
        b.setAttribute('aria-label', `${a.titulo}, de ${a.licenca.autor}, ${a.licenca.nome}`);
        return b;
      }),
    );
    if (avisos.length) grade.append(el('p', 'fontes-aviso', avisos.map(esc).join('<br>')));
  };
  const procurar = async () => {
    const texto = campo.value.trim();
    if (texto.length < 2) return;
    const sub = ed.sub;
    sub.busca = texto;
    info.textContent = 'Procurando…';
    const r = await pedir('buscar_imagens', { video: atual.id, texto, quantos: 12 });
    // A pessoa pode ter saído ou procurado outra coisa enquanto isso.
    if (ed.sub !== sub || sub.busca !== texto) return;
    if (!r.ok) {
      sub.achadas = [];
      const dica = $('.dica[role=status]');
      if (dica) dica.textContent = r.erro.mensagem;
      return;
    }
    sub.achadas = r.dados.imagens;
    if (grade.isConnected) mostrarAchadas();
    else sinal('painel');
  };
  busca.addEventListener('submit', (e) => {
    e.preventDefault();
    void procurar();
  });
  campo.addEventListener('keydown', (e) => e.stopPropagation());
  if (existe('buscar_imagens')) {
    nos.push(busca, info);
    // Acima das fotos: embaixo, ele desceria quando elas chegam, e o clique cairia em uma foto.
    if (existe('ler_configuracoes')) nos.push(botao('bt-texto', `${ico('ajustes', 16)}Conectar mais fontes de fotos`, () => (location.hash = '#/configuracoes')));
    nos.push(grade);
    mostrarAchadas();
    // O painel pode ser redesenhado enquanto a busca anda; ela é uma só.
    if (ed.sub.achadas === undefined) {
      ed.sub.achadas = null;
      queueMicrotask(procurar);
    } else if (ed.sub.achadas === null) info.textContent = 'Procurando…';
  }

  /* ---------- do vídeo e do computador ---------- */
  const doVideo = atual.dados.midias.filter((m) => m.tipo === 'imagem');
  if (doVideo.length) {
    const ja = el('section', 'bloco', '<h3>Já neste vídeo</h3>');
    const g = el('div', 'boas');
    for (const m of doVideo) {
      const b = botao('boa foto-op', `<img src="${esc(naPrevia(atual.id, m.arquivo))}" alt="" loading="lazy"><span>${esc(m.nome)}</span>`, () => usar(b, () => usarFotoDoVideo(idDaCena, id, m.id)));
      b.dataset.midia = m.id;
      b.classList.toggle('on', m.id === peca?.midia);
      g.append(b);
    }
    ja.append(g);
    nos.push(ja);
  }
  const subir = el('label', 'bt sobe', `${ico('pasta', 18)}Usar foto do computador<input type="file" accept="image/jpeg,image/png,image/webp">`);
  const arquivo = $('input', subir);
  arquivo.addEventListener('change', () => arquivo.files[0] && usar(subir, () => usarFotoDoComputador(idDaCena, id, arquivo.files[0])));
  nos.push(subir);
  return nos;
}

export function voltarParaCena(cena) {
  const no = el('div', 'p-volta');
  no.append(botao('bt-texto', `${ico('volta', 18)}Cena inteira`, () => selecionar({ tipo: 'cena', cena, id: cena })));
  return no;
}
