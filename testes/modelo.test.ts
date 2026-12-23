import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Video } from '../programa/modelo/esquema.ts';
import { problemasDoHtml } from '../programa/modelo/html-seguro.ts';
import { linhaDoTempo } from '../programa/modelo/tempo.ts';
import { seguirFalas, validar } from '../programa/modelo/validar.ts';
import { gravar, videoDoSino } from './apoio.ts';

const novo = (): Video => validar({ ...videoDoSino(), esquema: 1, id: 'v', versao: 1 });
const instante = (v: Video, id: string) =>
  linhaDoTempo(v).cenas.flatMap((c) => c.pecas).find((p) => p.id === id)?.instante;
const mudarFala = (v: Video, texto: string) => {
  const depois = structuredClone(v);
  const fala = depois.cenas[0]?.falas[0];
  assert.ok(fala);
  fala.texto = texto;
  seguirFalas(v, depois);
  return validar(depois);
};

test('o elemento acompanha a palavra quando a voz muda', () => {
  const v = novo();
  gravar(v, 'f1', 0.4); // "sino" pela 2ª vez é a 7ª palavra
  assert.equal(instante(v, 't1'), 2.75); // 0,35 de respiro + 6 palavras de 0,4
  gravar(v, 'f1', 0.7);
  assert.equal(instante(v, 't1'), 4.55);
  assert.equal(instante(v, 't2'), 0);
});

test('a cena seguinte anda junto e os cortes caem em quadros cheios', () => {
  const v = novo();
  gravar(v, 'f1', 0.4);
  gravar(v, 'f2', 0.37);
  const linha = linhaDoTempo(v);
  assert.ok(linha.medida);
  for (const c of linha.cenas) assert.ok(Math.abs(c.inicio * 30 - Math.round(c.inicio * 30)) < 0.02);
  assert.equal(linha.cenas[0]?.duracao, 4.1); // 0,35 + 8 palavras de 0,4 + 0,55
  assert.equal(linha.cenas[1]?.inicio, linha.cenas[0]?.fim);
});

test('trocar o texto mantém o elemento na mesma palavra, mesmo repetida', () => {
  const v = mudarFala(novo(), 'Peraí, hoje o sino grande não tocou. O sino congelou de vez.');
  const entra = v.cenas[0]?.elementos[0]?.entra;
  assert.deepEqual(entra, { em: 'palavra', fala: 'f1', palavra: 'sino', vez: 2, ponto: 'inicio', indice: 8 });
  const uma = mudarFala(novo(), 'O sino congelou.');
  assert.equal(uma.cenas[0]?.elementos[0]?.entra.em === 'palavra' && uma.cenas[0].elementos[0].entra.vez, 1);
});

test('palavra que sumiu é apontada, sem quebrar o vídeo', () => {
  const peca = linhaDoTempo(mudarFala(novo(), 'Hoje nada tocou na padaria.')).cenas[0]?.pecas.find((p) => p.id === 't1');
  assert.equal(peca?.perdida, true);
});

test('gravação de outro texto deixa de valer', () => {
  const v = novo();
  gravar(v, 'f1', 0.4);
  assert.equal(linhaDoTempo(mudarFala(v, 'Outra frase com sino.')).cenas[0]?.falas[0]?.medida, false);
  const personagem = v.personagens[0];
  assert.ok(personagem);
  personagem.voz.id = 'outra';
  assert.equal(linhaDoTempo(v).cenas[0]?.falas[0]?.medida, false);
});

test('recusa dados errados e explica', () => {
  const com = (mudar: (v: ReturnType<typeof videoDoSino>) => void) => () => {
    const v = videoDoSino();
    mudar(v);
    return validar({ ...v, esquema: 1, id: 'v', versao: 1 });
  };
  const cena = (v: ReturnType<typeof videoDoSino>) => v.cenas?.[0] ?? assert.fail();
  assert.throws(com((v) => Object.assign(cena(v), { segundos: 3 })), /segundos/);
  assert.throws(com((v) => cena(v).elementos?.push({ id: 't1', tipo: 'texto', papel: 'frase', texto: 'x' })), /duas vezes/);
  assert.throws(com((v) => cena(v).elementos?.push({ id: 'x', tipo: 'foto', midia: 'nada' })), /não existe imagem/);
  assert.throws(
    com((v) => cena(v).sons?.push({ id: 's', midia: 'm' }) ?? Object.assign(cena(v), { sons: [{ id: 's', midia: 'm' }] })),
    /não existe som/,
  );
  assert.throws(
    com((v) => {
      cena(v).elementos = [
        { id: 'x', tipo: 'texto', papel: 'frase', texto: 'x', entra: { em: 'palavra', fala: 'f1', palavra: 'trovão' } },
      ];
    }),
    /não diz "trovão"/,
  );
  assert.throws(
    com((v) => {
      cena(v).elementos = [
        { id: 'x', tipo: 'texto', papel: 'frase', texto: 'x', entra: { em: 'palavra', fala: 'f2', palavra: 'montanha' } },
      ];
    }),
    /não é da cena c1/,
  );
});

test('cena em HTML aceita desenho e recusa script, internet e truques', () => {
  const bom =
    '<style>.a > b { animation: x 1s both; background: url("midia/f.jpg") } @keyframes x { from { opacity: 0 } }</style>' +
    '<div class="a" style="color: red"><b>5 &lt; 6 &amp; pronto</b><svg viewBox="0 0 1 1"><path d="M0 0"/></svg><img src="midia/a.png" alt=""></div>';
  assert.deepEqual(problemasDoHtml(bom), []);
  const ruins = [
    '<script>1</script>',
    '<SCRIPT src="midia/a.js"></SCRIPT>',
    '<img src="https://x.y/z.png">',
    '<img src="//x.y/z.png">',
    '<img src="midia/../video.json">',
    '<img src="&#104;ttps://x.y">',
    '<img src=x onerror=alert(1)>',
    '<div onclick="x()">a</div>',
    '<iframe src="midia/a"></iframe>',
    '<a href="javascript:x">a</a>',
    '<style>@import "x.css";</style>',
    '<style>.a{background:url(https://x.y)}</style>',
    '<style>.a{background:u\\72l(https://x.y)}</style>',
    '<svg><style>@im&#112;ort "x"</style></svg>',
    '<style>.a{} } body{display:none} .b{</style>',
    '<style>.a{content:"{"} } body{display:none}</style>',
    '<div style="background:image-set(\'https://x.y\' 1x)">a</div>',
    '<!-- --><b>a</b>',
    '<div data-composition-id="x">a</div>',
    '<style>.a{color:red}',
  ];
  for (const ruim of ruins) assert.notDeepEqual(problemasDoHtml(ruim), [], ruim);
});
