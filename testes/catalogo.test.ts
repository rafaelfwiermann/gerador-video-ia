import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acaoDoCatalogo, acaoPronta, aparencia, cenarioPronto, expressaoDoCatalogo, itens, lugarDoCatalogo } from '../programa/modelo/catalogo.ts';

const alguem = (mais: Partial<Parameters<typeof aparencia>[0]> = {}) => aparencia({ id: 'x', aparencia: '', roupa: '', cor: null, ...mais });
const elenco = [
  { id: 'joao', nome: 'Seu João' },
  { id: 'cida', nome: 'Dona Cida' },
];
const acao = (texto: string, detalhe = '') => acaoPronta({ acao: texto, detalhe, expressao: '', personagem: 'joao' }, elenco);

test('o jeito comum de escrever cada ação cai na ação certa', () => {
  const pares = {
    'toca o sino': 'toca_sino',
    'puxa a corda do sino': 'toca_sino',
    'puxa a corda e nada acontece': 'sino_preso',
    'tenta tocar o sino congelado': 'sino_preso',
    'balança a sineta': 'toca_sineta',
    'entrega o pão para a Dona Cida': 'entrega',
    'morde o pão': 'morde',
    'segura um pão': 'segura',
    'leva um susto': 'susto',
    'pula de alegria': 'festa',
    'pensa com a mão no queixo': 'pensa',
    'acena para a vila': 'acena',
    'dá tchau': 'acena',
    'aponta para o morro': 'aponta',
    'uma bola de neve chega rolando': 'bola_chega',
    'a bola de neve estoura': 'bola_estoura',
    'grita para a vila': 'grita',
    'escuta com a mão na orelha': 'escuta',
    'treme de medo': 'medo',
    'olha para trás': 'olha',
    'entra correndo': 'chega',
    'vai embora': 'sai',
    'explica o plano': 'conversa',
  };
  for (const [texto, nome] of Object.entries(pares)) assert.deepEqual(acaoDoCatalogo(texto), { nome, certo: true }, texto);
});

test('cada item do catálogo é achado pelo próprio nome', () => {
  for (const { nome } of itens('acoes')) assert.deepEqual(acaoDoCatalogo(nome), { nome, certo: true });
  for (const { nome } of itens('lugares')) assert.deepEqual(lugarDoCatalogo(nome), { nome, certo: true });
});

test('a ação leva o objeto, para quem e para onde', () => {
  assert.deepEqual(acao('entrega o pão para a Cida'), { nome: 'entrega', expressao: null, objeto: 'pao', para: 'cida' });
  assert.deepEqual(acao('mostra uma flor'), { nome: 'segura', expressao: null, objeto: 'flor', para: null });
  assert.equal(acao('aponta', 'para o alto da montanha').para, 'cima');
  assert.equal(acao('olha para o João').para, null, 'ninguém aponta para si mesmo');
  assert.equal(acao('toca o sino').objeto, null);
  assert.deepEqual(['Muito alegre!', 'com medo', 'surpreso', 'roxo'].map(expressaoDoCatalogo), ['feliz', 'medo', 'susto', null]);
});

test('personagens saem da descrição, e o que ela não diz é sempre igual', () => {
  const joao = alguem({ aparencia: 'Padeiro de bigode, moreno', roupa: 'avental vermelho e chapéu de padeiro' });
  assert.deepEqual([joao.corpo, joao.chapeu, joao.traje, joao.bigode, joao.cor, joao.pele], ['alto', 'padeiro', 'avental', true, '#d8322e', '#c98d62']);
  const cida = alguem({ id: 'p-dona-cida', aparencia: 'senhora de óculos', roupa: 'casaco roxo e lenço amarelo na cabeça' });
  assert.deepEqual([cida.corpo, cida.idoso, cida.oculos, cida.traje, cida.cor], ['baixo', true, true, 'casaco', '#8a3fa8']);
  assert.deepEqual([cida.chapeu, cida.corDoChapeu, cida.lenco], ['lenco', '#f0b429', false]);
  const [vo, vovo, menina, menino] = ['avô', 'avó', 'menina', 'menino'].map((a) => alguem({ aparencia: a }));
  assert.deepEqual([vo?.corpo, vovo?.corpo, vo?.idoso, vovo?.idoso], ['alto', 'baixo', true, true]);
  assert.deepEqual([menina?.cabelo, menino?.cabelo, menina?.escala], ['trancas', 'curto', 0.8]);
  assert.equal(alguem({ aparencia: 'gorro vermelho', roupa: 'camisa azul' }).corDoChapeu, '#d8322e');
  assert.equal(alguem({ aparencia: 'Padeiro, avental branco, gorro vermelho e bigode.' }).cor, '#efe6d6');
  assert.equal(alguem({ cor: '#ABCDEF' }).cor, '#abcdef');
  assert.deepEqual(alguem(), alguem());
});

test('lugar, neve e sino saem do lugar, do cenário e das ações', () => {
  const cena = (mais: Partial<Parameters<typeof cenarioPronto>[0]>) => cenarioPronto({ lugar: '', cenario: '', clima: null, acoes: [], ...mais });
  assert.deepEqual(cena({}), { lugar: 'campo', neve: false, sino: false, sinoCongelado: false });
  assert.deepEqual(cena({ lugar: 'mirante', clima: 'neve' }), { lugar: 'mirante', neve: true, sino: false, sinoCongelado: false });
  assert.deepEqual(cena({ cenario: 'Rua da padaria. O sino está coberto de gelo.' }), { lugar: 'padaria', neve: true, sino: true, sinoCongelado: true });
});
