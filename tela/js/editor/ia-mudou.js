/** O cartão "A IA mudou": o que mudou, ver como era e desfazer. */
import { botao, el, esc } from '../base.js';
import { recado } from '../avisos.js';
import { atual } from '../aberto.js';
import { diferencas } from '../descrever.js';
import { ico } from '../icones.js';
import { desfazerMudanca } from './acoes.js';
import { cenaNoTempo, ed, instanteBom, mostrarCena, sinal } from './estado.js';

/** Junta mais mudanças da IA ao que a pessoa ainda não viu. `antes`: a leitura anterior do vídeo. */
export function somarDaIa(antes, agora, mudancas) {
  const velho = ed.daIa;
  const versoes = [...(velho?.versoes ?? []), ...mudancas.map((m) => m.versao)];
  const inicio = velho?.antes ?? antes;
  // Só entra o que a IA fez: se a pessoa mexeu no meio, o ponto dela não aparece como se fosse da IA.
  const lista = [...(velho?.lista ?? []), ...diferencas(antes, agora)];
  const cenas = new Set([...(velho?.cenas ?? []), ...lista.map((d) => d.cena).filter(Boolean)]);
  ed.daIa = { antes: inicio, versoes, lista, cenas, vendo: false };
}

export function fecharDaIa() {
  if (!ed.daIa) return;
  ed.daIa = null;
  ed.previa.esquecerAntiga();
  document.querySelector('.caixa-palco')?.classList.remove('antes');
  sinal('painel');
}

const linha = ({ onde, de, para }) => {
  const valores = de === undefined && para === undefined ? '' : de === undefined ? para : para === undefined ? de : `${de} → ${para}`;
  return `<li><b>${esc(onde)}</b>${valores ? `<span>${esc(valores)}</span>` : ''}</li>`;
};

export function cartaoDaIa() {
  const { lista, versoes, cenas, antes } = ed.daIa;
  const no = el('div', 'm-mud', `<h4>A IA mudou</h4><ul>${lista.map(linha).join('') || '<li>Ajustes internos</li>'}</ul>`);
  no.append(botao('bt-ico pq m-x', ico('x', 16), fecharDaIa, 'Fechar aviso de mudança'));
  const acoes = el('div', 'c-ac');
  const ids = [...cenas];
  const primeira = ids.find((id) => cenaNoTempo(id));

  if (ed.previa.temAntiga) {
    const ver = botao('bt pq', ed.daIa.vendo ? 'Ver como ficou' : 'Ver como era', () => {
      const vendo = !ed.daIa.vendo;
      ed.daIa.vendo = vendo;
      const velha = antes.linha.cenas.find((c) => ids.includes(c.id));
      if (vendo) ed.previa.verAntiga(true, velha ? instanteBom(velha) : undefined);
      else {
        ed.previa.verAntiga(false);
        if (primeira) mostrarCena(primeira);
      }
      document.querySelector('.caixa-palco').classList.toggle('antes', vendo);
      ver.textContent = vendo ? 'Ver como ficou' : 'Ver como era';
      ver.setAttribute('aria-pressed', vendo);
    });
    ver.setAttribute('aria-pressed', ed.daIa.vendo);
    acoes.append(ver);
  }
  if (primeira) acoes.append(botao('bt pq', 'Ir para a cena', () => mostrarCena(primeira)));
  const desfazer = botao('bt pq', `${ico('desfazer', 16)}Desfazer`, async () => {
    desfazer.disabled = true;
    // Da mais nova para a mais velha: uma pode depender da outra.
    for (const v of versoes.toReversed()) {
      const m = atual.historico.mudancas.find((x) => x.versao === v);
      if (m && !m.daParaDesfazer) continue;
      if (!(await desfazerMudanca(v))) {
        desfazer.disabled = false;
        return;
      }
    }
    fecharDaIa();
    recado('Voltou como era. O que você mexeu continua.');
  });
  acoes.append(desfazer);
  no.append(acoes);
  return no;
}
