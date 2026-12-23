/** A aba Visual: estilo, cor do tema, legenda e formato do vídeo inteiro. */
import { FORMATOS, botao, el, esc } from '../../base.js';
import { atual } from '../../aberto.js';
import { ESTILOS } from '../../descrever.js';
import { mudarFormato, mudarLegenda, mudarVisual } from '../acoes.js';
import { bloco, cores, marcar, seletor } from '../campos.js';
import { DESENHOS_DE_ESTILO } from '../estilos.js';
import { camposDoLugar } from './historia.js';

const CORES = ['#1f6f5c', '#1f6f8c', '#b5532a', '#7a4a9c', '#a3362f', '#8a6a1f', '#2f3f73'];

export function abaVisual() {
  const { visual, legenda } = atual.dados.ajustes;
  const temFotos = atual.cenas.some((c) => c.tipo === 'imagens_reais');
  const nos = [];
  if (atual.cenas.some((c) => c.animacao)) {
    const onde = bloco('Onde e quando, em todas as cenas');
    onde.append(...camposDoLugar(null), el('p', 'dica', 'Isso refaz as cenas em segundo plano. Para mudar uma só, use a aba Cena.'));
    nos.push(onde);
  }

  if (temFotos) {
    const estilo = bloco(atual.cenas.some((c) => c.tipo === 'historia_animada') ? 'Estilo das cenas com foto' : 'Estilo do vídeo');
    const grade = el('div', 'estilos');
    for (const [id, nome] of Object.entries(ESTILOS)) {
      const b = botao(`estilo${visual.estilo === id ? ' on' : ''}`, `<svg class="palco desenho-estilo" viewBox="0 0 120 68" style="--tema:${esc(visual.cor)}" aria-hidden="true">${DESENHOS_DE_ESTILO[id]}</svg><b>${nome}</b>`, () => visual.estilo !== id && mudarVisual({ estilo: id }));
      b.setAttribute('aria-pressed', visual.estilo === id);
      grade.append(b);
    }
    estilo.append(grade);
    const cor = bloco('Cor do tema');
    cor.append(cores(visual.cor, { opcoes: CORES, aoEscolher: (c) => mudarVisual({ cor: c }) }));
    nos.push(estilo, cor);
  }

  const l = bloco('Legenda');
  l.append(marcar('Mostrar legenda', legenda.ligada, (ligada) => mudarLegenda({ ligada })));
  if (legenda.ligada) {
    const linha = (nome, controle) => {
      const no = el('div', 'escolha', `<span>${nome}</span>`);
      no.append(controle);
      return no;
    };
    l.append(
      marcar('Destacar a palavra falada', legenda.destaque, (destaque) => mudarLegenda({ destaque })),
      linha('Tamanho', seletor('Tamanho da legenda', { P: 'Menor', M: 'Médio', G: 'Maior' }, legenda.tamanho, (tamanho) => mudarLegenda({ tamanho }))),
      linha('Lugar', seletor('Lugar da legenda', { baixo: 'Baixo', meio: 'Meio', topo: 'Topo' }, legenda.posicao, (posicao) => mudarLegenda({ posicao }))),
    );
  }
  l.append(el('p', 'dica', 'A legenda segue a fala. Para corrigir uma palavra, mude o que é falado.'));

  const f = bloco('Formato');
  f.append(
    seletor('Formato', Object.fromEntries(Object.entries(FORMATOS).map(([id, x]) => [id, x.nome])), atual.dados.formato, (formato) => formato !== atual.dados.formato && mudarFormato(formato)),
    el('p', 'dica', 'Os textos que você arrastou ficam onde estão. Confira cada cena depois de mudar.'),
  );
  nos.push(l, f);
  return nos;
}
