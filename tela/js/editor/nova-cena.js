/** "Que tipo de cena?": cada modelo é uma cena comum, com texto de exemplo para trocar. */
import { FORMATOS, botao, el } from '../base.js';
import { abrirJanelinha, fecharJanelinha } from '../avisos.js';
import { atual } from '../aberto.js';
import { novaCena } from './acoes.js';
import { cenaAtual, novoId } from './estado.js';

const texto = (papel, valor, mais = {}) => ({ id: novoId('texto'), tipo: 'texto', papel, texto: valor, ...mais });
const linha = (x, y, l, a = 5) => `<rect x="${x}" y="${y}" width="${l}" height="${a}" rx="1"/>`;

/** [nome, desenho do cartão, o que entra na cena] */
const MODELOS = [
  ['Título', `${linha(10, 48, 62, 9)}${linha(10, 61, 40, 9)}`, () => [texto('titulo', 'Título novo')]],
  ['Frase', `${linha(10, 52, 74)}${linha(10, 61, 56)}`, () => [texto('frase', 'Escreva a frase aqui')]],
  ['Número', `<text x="10" y="52" font-size="34" font-weight="700" stroke="none">72%</text>${linha(10, 62, 58)}`, () => [texto('numero', '72%'), texto('rotulo', 'O que este número quer dizer')]],
  [
    'Passos',
    `${linha(10, 22, 50)}<rect x="10" y="42" width="30" height="26"/><rect x="46" y="42" width="30" height="26"/><rect x="82" y="42" width="30" height="26"/>`,
    () => [texto('topico', 'Como acontece'), { id: novoId('passos'), tipo: 'passos', itens: ['Primeiro', 'Depois', 'No fim'].map((t) => ({ id: novoId('item'), texto: t })) }],
  ],
  [
    'Comparação',
    `${linha(10, 22, 50)}${linha(10, 42, 92, 9)}${linha(10, 58, 44, 9)}`,
    () => [
      texto('topico', 'Qual é maior?'),
      {
        id: novoId('comparar'),
        tipo: 'comparar',
        itens: [
          { id: novoId('item'), rotulo: 'Este', valor: 10, mostra: '10' },
          { id: novoId('item'), rotulo: 'Aquele', valor: 4, mostra: '4' },
        ],
      },
    ],
  ],
  ['Vazia', '', () => []],
];

export function abrirNovaCena(dono) {
  const no = el('div', '', '<h3>Que tipo de cena?</h3>');
  const grade = el('div', 'tipos');
  for (const [nome, desenho, elementos] of MODELOS) {
    grade.append(
      botao('tipo', `<svg viewBox="0 0 122 82" aria-hidden="true"><rect class="papel" width="122" height="82"/>${desenho}</svg><b>${nome}</b>`, () => {
        fecharJanelinha(false);
        const aqui = cenaAtual();
        // Continua com a foto da cena anterior, para a nova não nascer em fundo liso.
        const foto = aqui?.elementos.find((e) => e.tipo === 'foto');
        const fundo = foto ? [{ id: novoId('foto'), tipo: 'foto', midia: foto.midia, camera: foto.camera, foco: foto.foco }] : [];
        void novaCena({ id: novoId('cena'), tipo: 'imagens_reais', elementos: [...fundo, ...elementos()] }, aqui?.id);
      }),
    );
  }
  no.append(grade);
  abrirJanelinha(dono, no, { acima: true, classe: `pop-tipos ${FORMATOS[atual.dados.formato].classe}`, nome: 'Nova cena' });
}
