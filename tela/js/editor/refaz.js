/**
 * As cenas sendo refeitas em segundo plano: o aviso no canto da imagem, a lista do que falta e do que falhou,
 * e o pedido automático depois que a pessoa mexe em uma cena já desenhada.
 */
import { $, $$, botao, el, esc, plural } from '../base.js';
import { abrirJanelinha, fecharJanelinha, recado } from '../avisos.js';
import { atual } from '../aberto.js';
import { existe, pedir } from '../servidor.js';
import { fazerOQueFalta } from './acoes.js';
import { mostrarCena } from './estado.js';

/** Espera a pessoa parar de mexer: desenhar custa caro, e só vale a última versão. */
const DEPOIS_DE = 3000;
const NOMES = { voz: 'Voz', foto: 'Foto', desenho: 'Desenho' };
const ESTADOS = { falta: 'por fazer', na_fila: 'na fila', fazendo: 'fazendo', falhou: 'não deu certo' };

const tempoQueFalta = (s) => (s < 60 ? `cerca de ${Math.max(5, Math.round(s / 5) * 5)} segundos` : `cerca de ${plural(Math.round(s / 60), 'minuto', 'minutos')}`);
const andando = () => atual.trabalhos.find((t) => ['animacoes', 'produzir'].includes(t.tipo) && ['esperando', 'fazendo'].includes(t.estado));

export function refaz(visor) {
  const canto = el('div');
  canto.id = 'refaz';
  visor.append(canto);
  let pecas = [];
  let falta = null;
  let espera = 0;
  let pedido = 0;
  let viva = true;

  function refazerVelhos() {
    clearTimeout(espera);
    espera = 0;
    if (atual?.cenas.some((c) => c.animacao?.desenho === 'antiga')) void pedir('produzir', { video: atual.id });
  }

  async function atualizar() {
    const vez = ++pedido;
    if (!existe('andamento')) return;
    const r = await pedir('andamento', { video: atual.id });
    if (!viva || vez !== pedido || !r.ok || !atual) return;
    // Quem fica pronto sai da lista; o que parou ou falhou continua nela.
    // Uma cena rápida pode ir de "na fila" a pronta entre duas leituras: também conta.
    const saiu = pecas.filter((p) => p.tipo === 'desenho' && ['fazendo', 'na_fila'].includes(p.estado) && !r.dados.pecas.some((x) => x.tipo === 'desenho' && x.cena === p.cena));
    pecas = r.dados.pecas;
    falta = r.dados.faltaSegundos;
    for (const p of saiu) {
      const i = atual.cenas.findIndex((c) => c.id === p.cena) + 1;
      if (i) recado(`Cena ${i} ${p.temAntiga ? 'refeita' : 'desenhada'}.`);
    }
    pintar();
  }

  function pintar() {
    const vivas = pecas.filter((p) => p.estado === 'fazendo' || p.estado === 'na_fila');
    const falhas = pecas.filter((p) => p.estado === 'falhou');
    const desenhos = vivas.filter((p) => p.tipo === 'desenho');
    canto.replaceChildren();
    const progresso = andando()?.progresso ?? 0;
    if (vivas.length || falhas.length) {
      const numero = (p) => atual.cenas.findIndex((c) => c.id === p.cena) + 1;
      const texto = desenhos.length
        ? `Desenhando a cena ${numero(desenhos[0])}${desenhos.length > 1 ? ` e mais ${desenhos.length - 1}` : ''}${falta ? ` · ${falta < 90 ? `${Math.round(falta)} s` : `${Math.round(falta / 60)} min`}` : ''}`
        : vivas.length ? `Fazendo ${plural(vivas.length, 'peça', 'peças')}` : `${plural(falhas.length, 'peça não deu certo', 'peças não deram certo')}`;
      const b = botao(`refaz-bt${falhas.length && !vivas.length ? ' falhou' : ''}`, `${esc(texto)}<i></i>`, () => abrirLista(b));
      b.setAttribute('aria-haspopup', 'dialog');
      $('i', b).style.transform = `scaleX(${vivas.length ? progresso : 0})`;
      canto.append(b);
    }
    // Na tira e na linha do tempo, a cena que está sendo refeita leva a marca.
    const estado = new Map(desenhos.map((p) => [p.cena, p]));
    for (const no of $$('.tc, .l-cena')) {
      const p = estado.get(no.dataset.id);
      no.classList.toggle('refazendo', p !== undefined);
      no.classList.toggle('esboco', p !== undefined && !p.temAntiga);
      no.style.setProperty('--feito', p?.estado === 'fazendo' ? 0.5 : 0);
    }
  }

  function abrirLista(dono) {
    const vivas = pecas.some((p) => p.estado === 'fazendo' || p.estado === 'na_fila');
    const no = el('div', '', `<h3>O que está sendo feito</h3><p>${vivas ? `${falta ? `Falta ${tempoQueFalta(falta)}. ` : ''}Pode continuar editando: a versão antiga fica na tela até a nova ficar pronta.` : 'O resto do vídeo está pronto. Tente de novo o que não deu certo.'}</p>`);
    const lista = el('div', 'refaz-lista');
    for (const p of pecas) {
      const i = atual.cenas.findIndex((c) => c.id === p.cena) + 1;
      const linha = botao('hist', `<span class="quem">${i}</span><span>${NOMES[p.tipo]}${p.erro ? `<br><small>${esc(p.erro)}</small>` : ''}</span><time>${ESTADOS[p.estado]}</time>`, () => {
        fecharJanelinha(false);
        mostrarCena(p.cena);
      });
      linha.setAttribute('aria-label', `Cena ${i}: ${NOMES[p.tipo]}, ${ESTADOS[p.estado]}`);
      lista.append(linha);
    }
    no.append(lista);
    const acoes = el('div', 'c-ac');
    const t = andando();
    if (t) {
      acoes.append(
        botao('bt pq', 'Parar', async () => {
          fecharJanelinha(false);
          await pedir('cancelar_geracao', { video: atual.id, trabalho: t.id });
        }),
      );
    } else {
      acoes.append(
        botao('bt pq', 'Tentar de novo', () => {
          fecharJanelinha(false);
          void fazerOQueFalta();
        }),
      );
    }
    no.append(acoes);
    abrirJanelinha(dono, no, { acima: true, classe: 'pop-refaz', nome: 'O que está sendo feito' });
  }

  return {
    atualizar,
    pintar,
    /** Depois de uma mudança: se deixou velho um desenho que já existia, refaz sozinho. Cena nunca desenhada espera a pessoa pedir. */
    mudou(novas) {
      void atualizar();
      if (!existe('produzir') || novas.every((m) => m.autor === 'programa')) return;
      clearTimeout(espera);
      espera = setTimeout(refazerVelhos, DEPOIS_DE);
    },
    fechar() {
      viva = false;
      // Saiu no meio da espera: pede agora, para a cena não ficar com o desenho velho.
      if (espera) refazerVelhos();
    },
  };
}
