/** Configurações: o que o programa usa de fora, preferências e como nasce um vídeo novo. Tudo salva sozinho. */
import { $, FORMATOS, TIPOS, botao, el, esc } from '../base.js';
import { perguntar, recado } from '../avisos.js';
import { ESTILOS } from '../descrever.js';
import { botaoOuvir, escolha, marcar } from '../editor/campos.js';
import { ico } from '../icones.js';
import { existe, ouvir, pedir } from '../servidor.js';
import { pararSom, tocarAmostra } from '../som.js';
import { topo } from '../topo.js';

const SITUACOES = {
  funcionando: ['certo', 'Funcionando'],
  sem_teste: ['neutro', 'Ainda não testada'],
  sem_chave: ['falta', 'Falta a chave'],
  no_limite: ['falta', 'No limite por agora'],
  com_erro: ['erro', 'Com problema'],
  desligada: ['neutro', 'Desligada'],
};
/** Grupo novo, criado pelo programa, aparece com o próprio nome. */
const GRUPOS = { imagens: 'Imagens e vídeos da internet', escrita: 'IA que escreve' };
const ESCRITA = { haiku: 'Mais rápida', sonnet: 'Equilibrada', opus: 'Mais caprichada, gasta mais do seu plano' };
const DURACOES = { 15: '15 segundos', 30: '30 segundos', 45: '45 segundos', 60: '1 minuto', 90: '1 minuto e meio', 120: '2 minutos', 180: '3 minutos', 300: '5 minutos' };

const tamanho = (bytes) => {
  const mb = bytes / 1024 ** 2;
  if (mb < 1) return 'menos de 1 MB';
  return mb < 1024 ? `${Math.round(mb)} MB` : `${(mb / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB`;
};

async function fazer(operacao, corpo) {
  const r = await pedir(operacao, corpo);
  if (!r.ok) recado(`${r.erro.mensagem} ${r.erro.codigo === 'invalido' ? r.proximo : ''}`.trim(), null, null, 8000);
  return r;
}

function secao(titulo, dica = '') {
  const no = el('section', 'aj-secao', `<h2>${esc(titulo)}</h2>${dica ? `<p class="dica">${esc(dica)}</p>` : ''}`);
  return no;
}

/** O campo da chave começa sempre vazio, e o que foi colado sai da página assim que é enviado. */
function campoDaChave(c, aoTerminar) {
  const form = el(
    'form',
    'aj-chave',
    `<input type="password" autocomplete="off" spellcheck="false" aria-label="Chave do ${esc(c.nome)}" placeholder="Cole a chave aqui"><button class="bt bt-1">Salvar chave</button>`,
  );
  const campo = $('input', form);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const chave = campo.value.trim();
    if (!chave) return void campo.focus();
    const b = $('button', form);
    b.disabled = true;
    b.textContent = 'Testando…';
    campo.value = '';
    const r = await fazer('salvar_chave', { conexao: c.id, chave });
    b.disabled = false;
    b.textContent = 'Salvar chave';
    if (r.ok) {
      recado(r.dados.conexao.situacao === 'funcionando' ? `${c.nome} conectado.` : `Chave salva. ${r.dados.conexao.mensagem}`);
      aoTerminar();
    } else campo.focus();
  });
  return form;
}

function cartao(c, podeGuardarChave, reler) {
  const [classe, situacao] = SITUACOES[c.situacao] ?? ['neutro', c.situacao];
  const no = el('article', 'aj-conexao');
  no.dataset.conexao = c.id;
  const cabeca = el('div', 'aj-cabeca', `<div><h3>${esc(c.nome)}</h3><p>${esc(c.paraQue)}</p></div><span class="aj-situacao s-${classe}">${esc(situacao)}</span>`);
  no.append(cabeca);
  if (!['funcionando', 'desligada', 'sem_chave', 'sem_teste'].includes(c.situacao)) no.append(el('p', 'aj-mensagem', esc(c.mensagem)));

  if (c.usaChave && c.ligada) {
    if (c.chave) {
      const linha = el('div', 'aj-linha', `<span>Chave salva${c.chave.final ? `, termina em <b>${esc(c.chave.final)}</b>` : ''}</span>`);
      const trocar = botao('bt-texto', 'Trocar', () => {
        linha.after(campoDaChave(c, reler));
        trocar.disabled = true;
        $('.aj-chave input', no).focus();
      });
      linha.append(
        trocar,
        botao('bt-texto', 'Apagar chave', async () => {
          const certeza = await perguntar(`Apagar a chave do ${c.nome}?`, 'Ela sai deste computador. Para usar de novo, será preciso colar a chave outra vez.', [
            { nome: 'Voltar', valor: false },
            { nome: 'Apagar', valor: true, principal: true },
          ]);
          if (certeza && (await fazer('apagar_chave', { conexao: c.id })).ok) reler();
        }),
      );
      no.append(linha);
    } else if (podeGuardarChave) no.append(campoDaChave(c, reler));
    else no.append(el('p', 'dica', 'Este computador não tem a proteção do Windows, usada para guardar a chave com segurança.'));
    if (c.ondePegar && !c.chave) no.append(el('p', 'dica', `<a href="${esc(c.ondePegar)}" target="_blank" rel="noopener noreferrer">Pegar a chave no site do ${esc(c.nome)}</a>. Ela fica só neste computador, protegida pelo Windows.`));
  }

  const pe = el('div', 'aj-linha');
  if (existe('ligar_conexao')) {
    pe.append(
      marcar(`Usar ${c.nome}`, c.ligada, async (ligada) => {
        await fazer('ligar_conexao', { conexao: c.id, ligada });
        reler();
      }),
    );
  }
  if (existe('testar_conexao') && c.ligada && (!c.usaChave || c.chave)) {
    const b = botao('bt pq', 'Testar', async () => {
      b.disabled = true;
      b.textContent = 'Testando…';
      const r = await fazer('testar_conexao', { conexao: c.id });
      if (r.ok) recado(`${c.nome}: ${r.dados.conexao.mensagem}`);
      reler();
    });
    b.setAttribute('aria-label', `Testar ${c.nome}`);
    pe.append(b);
  }
  no.append(pe);
  return no;
}

function vozPadrao(voz, preferida, reler) {
  const no = secao('Voz', voz.deTeste ? 'A voz de verdade ainda não foi ligada: por enquanto o programa faz apitos no lugar da fala.' : `Motor em uso: ${voz.motor}.`);
  const lista = el('div', 'vozes');
  const escolhida = preferida ?? voz.vozes[0]?.id;
  for (const v of voz.vozes) {
    const linha = el('div', `voz${v.id === escolhida ? ' on' : ''}`);
    if (existe('ouvir_voz')) linha.append(botaoOuvir(`Ouvir ${v.nome}`, (fim) => tocarAmostra(v.id, fim)));
    const b = botao('voz-n', `<b>${esc(v.nome)}</b><small>${esc(v.jeito)}</small>`, async () => {
      if ((await fazer('mudar_preferencias', { vozPadrao: v.id })).ok) reler();
    });
    b.setAttribute('aria-pressed', v.id === escolhida);
    linha.append(b);
    lista.append(linha);
  }
  no.append(lista, el('p', 'dica', 'É a voz que narra os vídeos novos. Em cada vídeo dá para trocar.'));
  return no;
}

function videoNovo(p) {
  const no = secao('Como nasce um vídeo novo', 'A tela de criar já vem assim. Dá para mudar em cada vídeo.');
  const mudar = (campo, valor) => fazer('mudar_padroes', { [campo]: valor });
  const duracoes = p.duracao in DURACOES ? DURACOES : { ...DURACOES, [p.duracao]: `${p.duracao} segundos` };
  const grade = el('div', 'aj-grade');
  grade.append(
    escolha('Tipo', TIPOS, p.tipo, (v) => mudar('tipo', v)),
    escolha('Formato', Object.fromEntries(Object.entries(FORMATOS).map(([id, f]) => [id, `${f.nome} (${f.uso})`])), p.formato, (v) => mudar('formato', v)),
    escolha('Duração', duracoes, String(p.duracao), (v) => mudar('duracao', Number(v))),
    escolha('Estilo', ESTILOS, p.estilo, (v) => mudar('estilo', v)),
  );
  no.append(grade, marcar('Parar para eu ler o roteiro antes de gravar a voz', p.conferirRoteiro, (v) => mudar('conferirRoteiro', v)));
  return no;
}

/** O que quase nunca se mexe fica recolhido e só é lido quando a pessoa abre. */
function doPrograma() {
  const no = el('details', 'aj-secao aj-programa', '<summary>Sobre o programa neste computador</summary>');
  const dentro = el('div', 'aj-dentro', '<p class="dica">Contando o espaço usado…</p>');
  no.append(dentro);
  const ler = async () => {
    const r = await fazer('estado_do_programa', {});
    if (!r.ok) return;
    const { versao, espaco, navegadorDeDesenho, pasta } = r.dados;
    const linhas = [
      ['Pasta dos vídeos', pasta],
      ['Vídeos', tamanho(espaco.videos)],
      ['Lixeira', tamanho(espaco.lixeira)],
      ['Sobras de trabalhos', tamanho(espaco.sobras)],
      ['Navegador que desenha os quadros', navegadorDeDesenho ? 'Instalado' : 'Falta. Feche o programa e abra de novo pelo LIGAR.bat, com internet.'],
      ['Versão', versao],
    ];
    dentro.replaceChildren(el('dl', '', linhas.map(([n, v]) => `<dt>${esc(n)}</dt><dd>${esc(v)}</dd>`).join('')));
    if (existe('limpar_sobras') && espaco.sobras > 0) {
      dentro.append(
        botao('bt pq', 'Limpar as sobras', async () => {
          const l = await fazer('limpar_sobras', {});
          if (!l.ok) return;
          recado(`Liberou ${tamanho(l.dados.liberado)}. Nenhum vídeo foi tocado.`);
          void ler();
        }),
      );
    }
  };
  no.addEventListener('toggle', () => no.open && ler(), { once: true });
  return no;
}

export async function telaAjustes(lugar) {
  document.title = 'Configurações · Carretel';
  topo('ajustes');
  lugar.innerHTML = `<div class="aj"><div class="aj-topo"><h1>Configurações</h1></div><p class="dica">Tudo aqui é salvo sozinho.</p><div id="aj-tudo"></div></div>`;
  const tudo = $('#aj-tudo', lugar);
  if (history.length > 1) $('.aj-topo', lugar).prepend(botao('bt-texto', `${ico('volta', 18)}Voltar`, () => history.back()));
  let viva = true;
  const programa = existe('estado_do_programa') ? doPrograma() : null;

  async function ler() {
    const r = await pedir('ler_configuracoes');
    if (!viva) return;
    if (!r.ok) return void tudo.replaceChildren(el('div', 'vazio', `<p>${esc(r.erro.mensagem)}</p>`));
    // A IA pode mudar uma preferência enquanto a pessoa cola uma chave: o que está sendo digitado não é apagado.
    if (document.activeElement?.closest('.aj-chave') && $('.aj-chave input', tudo)?.value) return;
    const foco = document.activeElement;
    const nomeDoFoco = tudo.contains(foco) ? foco.getAttribute('aria-label') || foco.closest('label')?.textContent : null;
    const { conexoes, preferencias, padroes, voz, podeGuardarChave, avisos = [] } = r.dados;
    const nos = avisos.map((a) => {
      const aviso = el('p', 'aj-mensagem', esc(a));
      aviso.setAttribute('role', 'alert');
      return aviso;
    });
    for (const grupo of new Set(conexoes.map((c) => c.grupo))) {
      const no = secao(GRUPOS[grupo] ?? grupo);
      const lista = el('div', 'aj-lista');
      lista.append(...conexoes.filter((c) => c.grupo === grupo).map((c) => cartao(c, podeGuardarChave, ler)));
      no.append(lista);
      if (grupo === 'imagens') {
        no.append(
          marcar('Aceitar fotos "compartilha igual"', preferencias.aceitarCompartilhaIgual, (v) => fazer('mudar_preferencias', { aceitarCompartilhaIgual: v })),
          el('p', 'dica', 'Essas fotos são gratuitas, mas quem fez pede que o seu vídeo também possa ser usado e copiado por outros. Na dúvida, deixe desligado.'),
        );
      }
      if (grupo === 'escrita') no.append(escolha('Escrita', ESCRITA, preferencias.modeloDeEscrita, (v) => fazer('mudar_preferencias', { modeloDeEscrita: v })));
      nos.push(no);
    }
    nos.push(vozPadrao(voz, preferencias.vozPadrao, ler), videoNovo(padroes));
    if (programa) nos.push(programa);
    tudo.replaceChildren(...nos);
    if (nomeDoFoco) {
      [...tudo.querySelectorAll('button, input, select')]
        .find((n) => (n.getAttribute('aria-label') || n.closest('label')?.textContent) === nomeDoFoco)
        ?.focus({ preventScroll: true });
    }
  }

  const largar = [ouvir('configuracoes', ler), ouvir('ligacao', (ligado) => ligado && ler())];
  await ler();
  return () => {
    viva = false;
    pararSom();
    largar.forEach((f) => f());
  };
}
