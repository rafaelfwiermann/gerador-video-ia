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

/** [nome, desenho, plano da câmera, ação] */
const ANIMADAS = [
  ['Alguém faz algo', '<circle cx="61" cy="30" r="12"/><path d="M42 74c0-16 8-26 19-26s19 10 19 26z"/>', 'medio', 'olha em volta'],
  ['Dois conversam', '<circle cx="40" cy="34" r="10"/><path d="M24 74c0-14 7-22 16-22s16 8 16 22z"/><circle cx="84" cy="34" r="10"/><path d="M68 74c0-14 7-22 16-22s16 8 16 22z"/>', 'medio', 'conversa'],
  ['Só o lugar', '<path d="M8 74 38 30l18 24 14-18 44 38z"/><circle cx="92" cy="22" r="8"/>', 'geral', null],
];

/** A cena animada nova continua no mesmo lugar, hora e clima da anterior. */
function cartoesAnimados() {
  const grade = el('div', 'tipos');
  const elenco = atual.dados.personagens.filter((p) => p.papel !== 'narrador');
  for (const [nome, desenho, plano, acao] of ANIMADAS) {
    // Sem dois personagens, não há quem converse.
    if (nome === 'Dois conversam' && elenco.length < 2) continue;
    if (acao && !elenco.length) continue;
    grade.append(
      botao('tipo', `<svg viewBox="0 0 122 82" aria-hidden="true"><rect class="papel" width="122" height="82"/>${desenho}</svg><b>${nome}</b>`, () => {
        fecharJanelinha(false);
        const aqui = cenaAtual();
        const { lugar = '', hora = null, clima = null, cenario = '' } = (aqui?.animacao ? aqui : atual.cenas.findLast((c) => c.animacao))?.animacao ?? {};
        const quem = nome === 'Dois conversam' ? elenco.slice(0, 2) : elenco.slice(0, 1);
        const acoes = acao ? quem.map((p) => ({ id: novoId('acao'), personagem: p.id, acao })) : [];
        const animacao = { lugar, hora, clima, cenario, acoes, camera: [{ id: novoId('camera'), plano }] };
        void novaCena({ id: novoId('cena'), tipo: 'historia_animada', animacao }, aqui?.id);
      }, nome),
    );
  }
  return grade;
}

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
      }, nome),
    );
  }
  const animada = [el('h4', '', 'História animada'), cartoesAnimados()];
  const reais = [el('h4', '', 'Imagens reais'), grade];
  no.append(...(atual.dados.tipo === 'historia_animada' ? [...animada, ...reais] : [...reais, ...animada]));
  abrirJanelinha(dono, no, { acima: true, classe: `pop-tipos ${FORMATOS[atual.dados.formato].classe}`, nome: 'Nova cena' });
}
