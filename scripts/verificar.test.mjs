// Prova que as conferências pegam os problemas. Uso: node --test scripts/verificar.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITE_BYTES, proibido, verificar } from './verificar.mjs';

const repo = (obj) => new Map(Object.entries(obj).map(([c, texto]) => [c, { tamanho: texto.length, texto }]));
const mensagens = (obj) => verificar(repo(obj)).map((e) => e.mensagem);

test('recusa arquivos proibidos e aceita os normais', () => {
  for (const c of ['referencia/a.md', 'x/node_modules/a.js', '.env', 'a/.env.local', 'v.MP4', 'm.onnx', 'k.pem', 'pesquisa/08-transcricao.txt']) {
    assert.ok(proibido(c), c);
  }
  for (const c of ['README.md', '.env.example', 'scripts/verificar.mjs', 'pesquisa/01-a.md']) {
    assert.equal(proibido(c), null, c);
  }
});

test('recusa arquivo grande demais', () => {
  const erros = verificar(new Map([['foto.png', { tamanho: LIMITE_BYTES + 1 }]]));
  assert.match(erros[0].mensagem, /grande demais/);
});

test('acha link e título quebrados', () => {
  const erros = mensagens({
    'a.md': '# A\n[ok](docs/b.md#parte-dois) [pasta](docs) [fora](https://example.com)\n[ruim](nao-existe.md) [t](docs/b.md#sumiu)\n',
    'docs/b.md': '## Parte dois\n[volta](../a.md) [aqui](#parte-dois)\n',
  });
  assert.deepEqual(erros, ['link interno quebrado: nao-existe.md', 'título não encontrado: docs/b.md#sumiu']);
});

test('ignora links escritos como exemplo de código', () => {
  assert.deepEqual(mensagens({ 'a.md': '`[x](nada.md)`\n```\n[y](nada.md)\n```\n' }), []);
});

test('acha formato errado', () => {
  const conflito = `${'<'.repeat(7)} main\n`;
  assert.equal(mensagens({ 'a.md': conflito }).length, 1);
  assert.match(mensagens({ 'a.md': '```\ncódigo\n' })[0], /não fechado/);
  assert.match(mensagens({ 'a.md': 'sem fim' })[0], /quebra de linha/);
});

test('acha e-mail e caminho com usuário', () => {
  const email = ['alguem', 'empresa.com.br'].join('@');
  const windows = ['C:', 'Users', 'fulano', 'x'].join('\\');
  const unix = ['', 'home', 'fulano', 'x'].join('/');
  assert.equal(mensagens({ 'a.md': `${email}\n${windows}\n${unix}\n` }).length, 3);
  assert.deepEqual(mensagens({ 'a.md': 'npm i hyperframes@0.10.63 e x@users.noreply.github.com\n' }), []);
});

test('só a licença das letras pode ter o e-mail do autor', () => {
  const texto = `Copyright autor${'@'}letras.org\n`;
  const com = (caminho) => verificar(new Map([[caminho, { tamanho: 10, texto }]])).length;
  assert.equal(com('programa/montagem/fontes/OFL-letra.txt'), 0);
  assert.equal(com('programa/montagem/fontes/outro.txt'), 1);
  assert.equal(com('OFL-letra.txt'), 1);
});
