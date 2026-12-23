/** A aba Visual: estilo, cor do tema, legenda e formato do vídeo inteiro. */
import { FORMATOS, botao, el, esc } from '../../base.js';
import { atual } from '../../aberto.js';
import { ESTILOS } from '../../descrever.js';
import { mudarFormato, mudarLegenda, mudarVisual } from '../acoes.js';
import { bloco, cores, marcar, seletor } from '../campos.js';
import { camposDoLugar } from './historia.js';

const CORES = ['#1f6f5c', '#1f6f8c', '#b5532a', '#7a4a9c', '#a3362f', '#8a6a1f', '#2f3f73'];
/** Desenho pequeno de cada estilo: onde fica a foto e como é a letra. */
const DESENHOS = {
  documentario: '<rect class="foto" width="120" height="68"/><rect class="sombra" y="30" width="120" height="38"/><path class="letra" d="M9 46h58M9 56h36"/>',
  cartaz: '<rect class="tema" width="120" height="68"/><rect class="foto" x="64" width="56" height="68"/><path class="letra grossa" d="M8 20h44M8 34h34M8 48h40"/>',
  caderno: '<rect class="papel" width="120" height="68"/><path class="pauta" d="M0 14h120M0 28h120M0 42h120M0 56h120"/><rect class="foto" x="70" y="8" width="42" height="42"/><path class="letra tinta" d="M8 22h48M8 36h36"/>',
  noticiario: '<rect class="foto" width="120" height="68"/><rect class="tema" x="8" y="10" width="30" height="8"/><rect class="papel" x="8" y="42" width="72" height="10"/><rect class="papel" x="8" y="54" width="46" height="8"/>',
};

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
      const b = botao(`estilo${visual.estilo === id ? ' on' : ''}`, `<svg class="palco desenho-estilo" viewBox="0 0 120 68" style="--tema:${esc(visual.cor)}" aria-hidden="true">${DESENHOS[id]}</svg><b>${nome}</b>`, () => visual.estilo !== id && mudarVisual({ estilo: id }));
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
