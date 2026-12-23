/** Tocar, parar, andar no vídeo, volume e tela cheia. */
import { $, botao, el, tempo } from '../base.js';
import { abrirJanelinha, recado } from '../avisos.js';
import { atual } from '../aberto.js';
import { ico } from '../icones.js';
import { cenaEm, ed } from './estado.js';

/** `cheia`: o que ocupa a tela toda. `extra`: botões no fim da barra. Devolve quem atualiza a barra. */
export function transporte(no, { cheia, extra = [] }) {
  const { previa } = ed;
  const pular = (passo) => {
    const aqui = cenaEm(previa.tempo);
    if (!aqui) return;
    const { cenas } = atual.linha;
    // Voltar primeiro leva ao começo da cena, como em qualquer tocador.
    const alvo = passo < 0 ? cenas[aqui.local > 0.8 ? aqui.i : aqui.i - 1] : cenas[aqui.i + 1];
    previa.ir(alvo ? alvo.inicio + (previa.tocando ? 0 : Math.min(1.6, alvo.duracao * 0.6)) : 0);
  };
  const ant = botao('bt-ico', ico('ant'), () => pular(-1), 'Cena anterior');
  const tocar = botao('bt-play', ico('tocar', 22), () => previa.alternar(), 'Tocar');
  tocar.title = 'Tocar e pausar (espaço)';
  const prox = botao('bt-ico', ico('prox'), () => pular(1), 'Próxima cena');
  const relogio = el('span', 'tempo', '<b>0:00</b> / <span>0:00</span>');
  const corre = el('input', 'corre');
  Object.assign(corre, { type: 'range', min: 0, max: 1000, value: 0 });
  corre.setAttribute('aria-label', 'Posição no vídeo');
  corre.addEventListener('input', () => previa.ir((corre.value / 1000) * previa.duracao));
  const som = botao(
    'bt-ico',
    ico('som'),
    () => {
      const caixa = el('div', 'vol-geral', `<input type="range" min="0" max="100" value="${previa.volume * 100}" aria-label="Volume geral">`);
      const faixa = $('input', caixa);
      const pintar = () => faixa.style.setProperty('--p', `${faixa.value}%`);
      pintar();
      faixa.addEventListener('input', () => {
        pintar();
        previa.volume = faixa.value / 100;
        som.innerHTML = ico(previa.volume ? 'som' : 'mudo');
      });
      abrirJanelinha(som, caixa, { acima: true, nome: 'Volume geral' });
    },
    'Volume geral',
  );
  som.setAttribute('aria-haspopup', 'dialog');
  const inteira = botao(
    'bt-ico',
    ico('cheia'),
    () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else cheia.requestFullscreen().catch(() => recado('O navegador não deixou abrir em tela cheia.'));
    },
    'Tela cheia',
  );
  no.replaceChildren(ant, tocar, prox, relogio, corre, som, inteira, ...extra);

  const [agora, total] = [$('b', relogio), $('span', relogio)];
  let tocava = null;
  return () => {
    const { tempo: t, duracao, tocando } = previa;
    agora.textContent = tempo(t);
    total.textContent = tempo(duracao);
    ant.disabled = t < 0.05;
    prox.disabled = (cenaEm(t)?.i ?? 0) >= atual.linha.cenas.length - 1;
    const parte = duracao ? t / duracao : 0;
    if (document.activeElement !== corre || tocando) corre.value = parte * 1000;
    corre.setAttribute('aria-valuetext', `${tempo(t)} de ${tempo(duracao)}`);
    corre.style.setProperty('--p', `${parte * 100}%`);
    if (tocava === tocando) return;
    tocava = tocando;
    tocar.innerHTML = ico(tocando ? 'pausar' : 'tocar', 22);
    tocar.setAttribute('aria-label', tocando ? 'Pausar' : 'Tocar');
  };
}
