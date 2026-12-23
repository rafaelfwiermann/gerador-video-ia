import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acaoDoCatalogo, acaoPronta, aparencia, cenarioPronto, escreverAcao, escreverLugar, expressaoDoCatalogo, itens, lugarDoCatalogo, nomesDe, trocasDaCena } from '../programa/modelo/catalogo.ts';
import { pedidoDeAnimacao } from '../programa/modelo/producao.ts';
import { programaDeTeste } from './apoio.ts';

const alguem = (mais: Partial<Parameters<typeof aparencia>[0]> = {}) => aparencia({ id: 'x', aparencia: '', roupa: '', cor: null, ...mais });
const elenco = [
  { id: 'joao', nome: 'Seu João' },
  { id: 'cida', nome: 'Dona Cida' },
];
const pessoas = elenco.map((p) => ({ ...p, papel: 'personagem' as const, aparencia: '', roupa: '' }));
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
  assert.deepEqual(['Muito alegre!', 'com medo', 'surpreso', 'roxo', 'constructor'].map(expressaoDoCatalogo), ['feliz', 'medo', 'susto', null, null]);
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

test('quem é citado em uma ação entra em cena, mesmo sem falar nem agir', async (t) => {
  const p = await programaDeTeste(t);
  const video = (await p.ia('criar_video', { titulo: 'Pão', tipo: 'historia_animada' })).dados['video'] as string;
  const alguemNovo = (id: string, nome: string) => ({ id, nome, papel: 'personagem', voz: { id: 'animada' } });
  await p.ia('ajustar_video', { video, versaoLida: 1, personagens: [alguemNovo('juca', 'Juca'), alguemNovo('lia', 'Lia'), alguemNovo('bento', 'Bento'), alguemNovo('fora', 'Rita')] });
  const acoes = [{ id: 'x', personagem: 'juca', acao: 'entrega o pão', detalhe: 'para Lia' }, { id: 'y', personagem: 'bento', acao: 'abaixa a cabeça' }];
  await p.ia('criar_cena', { video, versaoLida: 2, cena: { id: 'a', tipo: 'historia_animada', falas: [{ id: 'f', personagem: 'juca', texto: 'É da menina.' }], animacao: { acoes } } });
  const v = await p.guarda.ler(video);
  const [cena] = v.cenas;
  assert.ok(cena?.tipo === 'historia_animada');
  const pedido = pedidoDeAnimacao(v, cena);
  assert.deepEqual([pedido.personagens.map((x) => x.id), pedido.acoes[0]?.para], [['juca', 'lia', 'bento'], 'lia']);
});

test('lugar, neve e sino saem do lugar, do cenário e das ações', () => {
  const cena = (mais: Partial<Parameters<typeof cenarioPronto>[0]>) => cenarioPronto({ lugar: '', cenario: '', clima: null, acoes: [], ...mais });
  assert.deepEqual(cena({}), { lugar: 'campo', neve: false, sino: false, sinoCongelado: false });
  assert.deepEqual(cena({ lugar: 'mirante', clima: 'neve' }), { lugar: 'mirante', neve: true, sino: false, sinoCongelado: false });
  assert.deepEqual(cena({ cenario: 'Rua da padaria. O sino está coberto de gelo.' }), { lugar: 'padaria', neve: true, sino: true, sinoCongelado: true });
});

test('o que o escritor escolhe na lista vira texto e volta a ser o mesmo item', () => {
  for (const nome of nomesDe('acoes')) {
    for (const para of ['', 'cima', 'Dona Cida']) {
      const lida = acaoPronta({ ...escreverAcao(nome, 'flor', para), expressao: 'feliz', personagem: 'joao' }, elenco);
      const esperado = { '': null, cima: 'cima', 'Dona Cida': 'cida' }[para];
      assert.equal(lida.nome, nome);
      if (nome !== 'sino_preso' && nome !== 'triste' && nome !== 'toca_sino') assert.equal(lida.para, esperado, `${nome} ${para}`);
      if (nome === 'segura' || nome === 'entrega') assert.equal(lida.objeto, 'flor');
      assert.deepEqual(trocasDaCena({ lugar: '', cenario: '', acoes: [{ id: 'a', personagem: 'joao', expressao: '', entra: { em: 'cena', ponto: 'inicio' }, sai: null, ...escreverAcao(nome, 'flor', para) }] }, pessoas), [], nome);
    }
  }
  for (const lugar of nomesDe('lugares')) assert.deepEqual(lugarDoCatalogo(escreverLugar(lugar)), { nome: lugar, certo: true });
});

test('bicho com descrição de gente é apelido; sem ela, avisa', () => {
  const avisa = (nome: string, descricao: string) => trocasDaCena({ lugar: '', cenario: '', acoes: [] }, [{ id: 'g', nome, papel: 'personagem', aparencia: descricao, roupa: '' }]).map((t) => t.oQue);
  assert.deepEqual([avisa('Gaivota', 'menina de tranças'), avisa('Gaivota', ''), avisa('Rex', 'cachorro marrom')], [[], ['personagem'], ['personagem']]);
});

test('pedido que não existe: a cena é desenhada mesmo assim, e cada troca vira um aviso que não impede o MP4', async (t) => {
  const p = await programaDeTeste(t);
  const video = (await p.ia('criar_video', { titulo: 'Impossível', tipo: 'historia_animada' })).dados['video'] as string;
  await p.ia('ajustar_video', { video, versaoLida: 1, personagens: [{ id: 'rex', nome: 'Rex', papel: 'personagem', voz: { id: 'animada' }, aparencia: 'cachorro marrom' }] });
  const acoes = [
    { id: 'foguete', personagem: 'rex', acao: 'pilota um foguete' },
    { id: 'abraco', personagem: 'rex', acao: 'abraça o amigo' },
    { id: 'espada', personagem: 'rex', acao: 'segura uma espada' },
    { id: 'vento', acao: 'acena' },
    { id: 'certa', personagem: 'rex', acao: 'acena' },
  ];
  await p.ia('criar_cena', { video, versaoLida: 2, cena: { id: 'a', tipo: 'historia_animada', falas: [{ id: 'f', personagem: 'rex', texto: 'Olha só isso.' }], animacao: { lugar: 'base na Lua', acoes } } });
  await p.gerar(video, 'vozes');
  await p.gerar(video, 'animacoes');
  const { problemas } = (await p.ia('verificar', { video })).dados as { problemas: { codigo: string; nivel: string; peca?: string; texto: string }[] };
  const trocas = problemas.filter((x) => /_parecid|_sem_personagem/.test(x.codigo));
  assert.deepEqual(trocas.map((x) => [x.codigo, x.peca ?? null, x.nivel]), [
    ['lugar_parecido', null, 'olhar'],
    ['acao_parecida', 'foguete', 'olhar'],
    ['acao_parecida', 'abraco', 'olhar'],
    ['objeto_parecido', 'espada', 'olhar'],
    ['acao_sem_personagem', 'vento', 'olhar'],
    ['personagem_parecido', 'rex', 'olhar'],
  ]);
  assert.match(trocas[2]?.texto ?? '', /pula com os braços para cima/);
  assert.ok(!problemas.some((x) => x.codigo === 'sem_animacao'), 'o desenho saiu');
});
