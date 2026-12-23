/** A aba Cena de uma cena de história animada: falas, o que acontece, câmera e lugar. */
import { botao, el, esc } from '../../base.js';
import { abrirJanelinha } from '../../avisos.js';
import { atual } from '../../aberto.js';
import { CLIMAS, HORAS, MOVIMENTOS, PLANOS } from '../../descrever.js';
import { ico } from '../../icones.js';
import { ajustarPeca, apagarPeca, fazerOQueFalta, mudarCenario, novaAcao, novaTomada } from '../acoes.js';
import { bloco, campoDeTexto, escolha, palavrasPara, resumoDoPreso } from '../campos.js';
import { acharPeca, cenaPorId, ed, sinal } from '../estado.js';
import { acoesDaCena, falasDaCena, movimentoDaCena, tituloDaCena } from './cena.js';

export const CARAS = ['alegre', 'triste', 'surpreso', 'com medo', 'bravo', 'pensativo'];

/** Enquanto não há rosto desenhado, a inicial na cor da roupa. */
export function retrato(p) {
  const no = el('span', 'retrato inicial', esc(p ? p.nome.trim().charAt(0).toUpperCase() : '·'));
  if (p?.cor) no.style.setProperty('--roupa', p.cor);
  no.setAttribute('aria-hidden', 'true');
  return no;
}

/** O botão "em “sino”", que abre as palavras da fala. */
function quando(cena, id) {
  const { texto, perdida } = resumoDoPreso(cena.id, id);
  const b = botao(`acao-p${perdida ? ' conferir' : ''}`, `${ico('pino', 14)}${esc(texto.replace('diz ', 'em '))}`, () => {
    const no = el('div', '', '<h3>Em que palavra acontece?</h3>');
    no.append(palavrasPara(cena.id, [{ id, nome: '' }], { acontece: 'acontece' }));
    abrirJanelinha(b, no, { classe: 'pop-pal', nome: 'Em que palavra acontece' });
  });
  b.setAttribute('aria-haspopup', 'dialog');
  b.setAttribute('aria-label', `Quando acontece: ${texto}`);
  return b;
}

function abrirFechar(id) {
  ed.aberta = ed.aberta === id ? null : id;
  sinal('painel');
}

function umaAcao(cena, a) {
  const quem = atual.dados.personagens.find((p) => p.id === a.personagem);
  const aberta = ed.aberta === a.id;
  const no = el('div', `acao${aberta ? ' on' : ''}`);
  const cabeca = el('div', 'acao-h');
  const nome = botao('acao-n', `<b>${esc(quem?.nome ?? 'Na cena')}</b><span>${esc(a.acao)}${a.expressao ? `, ${esc(a.expressao)}` : ''}</span>`, () => abrirFechar(a.id));
  nome.setAttribute('aria-expanded', aberta);
  cabeca.append(retrato(quem), nome, quando(cena, a.id));
  no.append(cabeca);
  if (!aberta) return no;

  const hoje = (campo) => acharPeca(cenaPorId(cena.id), a.id)?.peca[campo] ?? null;
  const campo = (rotulo, chave, podeVazio = false) => {
    const l = el('div', 'escolha', `<span>${rotulo}</span>`);
    l.append(
      campoDeTexto({
        nome: rotulo,
        podeVazio,
        ler: () => hoje(chave),
        salvar: async (v) => (await ajustarPeca(cena.id, a.id, { [chave]: v }, { minha: v })).ok,
      }),
    );
    return l;
  };
  const dentro = el('div', 'acao-m');
  const elenco = Object.fromEntries(atual.dados.personagens.filter((p) => p.papel !== 'narrador').map((p) => [p.id, p.nome]));
  dentro.append(
    campo('Ação', 'acao'),
    escolha('Quem', { ...elenco, '': 'Ninguém (a cena)' }, a.personagem ?? '', (v) => ajustarPeca(cena.id, a.id, { personagem: v || null })),
  );
  if (a.personagem) {
    const caras = el('div', 'expressoes');
    caras.setAttribute('role', 'group');
    caras.setAttribute('aria-label', 'Expressão');
    for (const c of new Set([...CARAS, ...(a.expressao ? [a.expressao] : [])])) {
      const on = a.expressao === c;
      // Clicar de novo na mesma tira a expressão.
      const b = botao(on ? 'on' : '', esc(c), () => ajustarPeca(cena.id, a.id, { expressao: on ? '' : c }));
      b.setAttribute('aria-pressed', on);
      caras.append(b);
    }
    dentro.append(caras);
  }
  dentro.append(campo('Detalhe', 'detalhe', true), botao('bt-lista', `${ico('lixo', 18)}Tirar esta ação`, () => apagarPeca(cena.id, a.id, 'A ação')));
  no.append(dentro);
  return no;
}

function umaTomada(cena, t) {
  const aberta = ed.aberta === t.id;
  const no = el('div', `acao${aberta ? ' on' : ''}`);
  const cabeca = el('div', 'acao-h', `<span class="acao-cam">${ico('cena', 20)}</span>`);
  const movimento = t.movimento === 'parada' ? '' : MOVIMENTOS[t.movimento].toLowerCase();
  const nome = botao('acao-n', `<b>${esc(PLANOS[t.plano])}</b><span>${esc([movimento, t.alvo].filter(Boolean).join(', ') || 'parada')}</span>`, () => abrirFechar(t.id));
  nome.setAttribute('aria-expanded', aberta);
  cabeca.append(nome, quando(cena, t.id));
  no.append(cabeca);
  if (!aberta) return no;
  const dentro = el('div', 'acao-m');
  const alvo = el('div', 'escolha', '<span>Mostra</span>');
  alvo.append(
    campoDeTexto({
      nome: 'O que a câmera mostra',
      podeVazio: true,
      ler: () => acharPeca(cenaPorId(cena.id), t.id)?.peca.alvo ?? null,
      salvar: async (v) => (await ajustarPeca(cena.id, t.id, { alvo: v }, { minha: v })).ok,
    }),
  );
  dentro.append(
    escolha('Câmera', PLANOS, t.plano, (plano) => ajustarPeca(cena.id, t.id, { plano })),
    escolha('Movimento', MOVIMENTOS, t.movimento, (m) => ajustarPeca(cena.id, t.id, { movimento: m })),
    alvo,
    botao('bt-lista', `${ico('lixo', 18)}Tirar esta câmera`, () => apagarPeca(cena.id, t.id, 'A câmera')),
  );
  no.append(dentro);
  return no;
}

/** Lugar, hora e clima. `cenas`: ids, ou null para todas. Valor diferente entre elas aparece como "variado". */
export function camposDoLugar(cenas) {
  const alvo = atual.cenas.filter((c) => c.animacao && (!cenas || cenas.includes(c.id)));
  const igual = (campo) => (alvo.every((c) => c.animacao[campo] === alvo[0].animacao[campo]) ? alvo[0].animacao[campo] : undefined);
  const lista = (nome, campo, opcoes) => {
    const valor = igual(campo);
    const todas = { ...(valor === undefined ? { variado: 'Varia de cena para cena' } : {}), ...(valor === null ? { nenhum: 'Como na descrição' } : {}), ...opcoes };
    return escolha(nome, todas, valor === undefined ? 'variado' : (valor ?? 'nenhum'), (v) => v in opcoes && mudarCenario(cenas, { [campo]: v }));
  };
  const lugar = el('div', 'escolha', '<span>Lugar</span>');
  lugar.append(
    campoDeTexto({
      nome: 'Lugar',
      podeVazio: true,
      ler: () => {
        const agora = atual.cenas.filter((c) => c.animacao && (!cenas || cenas.includes(c.id))).map((c) => c.animacao.lugar);
        return agora.every((l) => l === agora[0]) ? (agora[0] ?? '') : '';
      },
      salvar: async (v) => (await mudarCenario(cenas, { lugar: v })).ok,
    }),
  );
  return [lugar, lista('Hora', 'hora', HORAS), lista('Clima', 'clima', CLIMAS)];
}

/** Em que pé está o desenho desta cena. */
function avisoDoDesenho(cena) {
  const { desenho } = cena.animacao;
  if (desenho === 'pronta' || desenho === undefined) return [];
  const andando = atual.trabalhos.some((t) => ['animacoes', 'produzir'].includes(t.tipo) && ['esperando', 'fazendo'].includes(t.estado));
  const no = el('div', 'aviso-refaz');
  if (desenho === 'antiga') no.innerHTML = '<b>O desenho desta cena mudou</b><span>A versão antiga continua na tela até a nova ficar pronta.</span>';
  else no.innerHTML = '<b>Esta cena ainda não foi desenhada</b><span>Dá para mexer em tudo antes de desenhar.</span>';
  if (!andando) no.append(botao('bt pq', desenho === 'antiga' ? 'Refazer agora' : 'Desenhar', fazerOQueFalta));
  return [no];
}

export function abaCenaAnimada(cena) {
  const { acoes, camera } = cena.animacao;
  const acontece = bloco('O que acontece');
  acontece.append(...acoes.map((a) => umaAcao(cena, a)));
  if (!acoes.length) acontece.append(el('p', 'dica', 'Ninguém faz nada nesta cena ainda.'));
  acontece.append(
    botao('bt-lista', `${ico('mais', 18)}Outra ação`, async () => {
      const alguem = atual.dados.personagens.find((p) => p.papel !== 'narrador');
      ed.aberta = await novaAcao(cena, alguem?.id ?? null);
      sinal('painel');
    }),
  );
  const cameras = bloco('Câmera');
  cameras.append(...camera.map((t) => umaTomada(cena, t)));
  cameras.append(
    botao('bt-lista', `${ico('mais', 18)}Mudar a câmera em outra palavra`, async () => {
      ed.aberta = await novaTomada(cena);
      sinal('painel');
    }),
  );
  const onde = bloco('Onde e quando');
  const resto = el('details', 'mais-campos', '<summary>Descrição do cenário</summary>');
  resto.append(
    campoDeTexto({
      nome: 'Descrição do cenário',
      linhas: 4,
      podeVazio: true,
      enterSalva: false,
      ler: () => cenaPorId(cena.id)?.animacao.cenario ?? null,
      salvar: async (v) => (await mudarCenario([cena.id], { cenario: v })).ok,
    }),
  );
  onde.append(...camposDoLugar([cena.id]), resto);
  return [tituloDaCena(cena), ...avisoDoDesenho(cena), ...falasDaCena(cena), acontece, cameras, onde, movimentoDaCena(cena), acoesDaCena(cena)];
}
