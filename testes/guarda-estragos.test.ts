/** Achados da revisão do PR #31: cada teste falhava antes da correção. */
import assert from 'node:assert/strict';
import { open, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { ErroDoPedido } from '../programa/erros.ts';
import { botoes, type Autor, type Guarda } from '../programa/guarda/guarda.ts';
import { Elemento, type Cena, type Video } from '../programa/modelo/esquema.ts';
import { guardaTemporaria, videoDoSino } from './apoio.ts';

const cena = (v: Video): Cena => v.cenas[0] ?? assert.fail();
const fala = (v: Video) => cena(v).falas[0] ?? assert.fail();
const texto = (v: Video, n: number) => {
  const e = cena(v).elementos[n];
  return e?.tipo === 'texto' ? e : assert.fail();
};
const mudar = (g: Guarda, v: Video, autor: Autor, descricao: string, fazer: (v: Video) => void) =>
  g.alterar(v.id, { versaoLida: v.versao, autor, descricao }, fazer);
const recusa = (codigo: string, trecho = /./) => (e: unknown) => {
  assert.ok(e instanceof ErroDoPedido, String(e));
  assert.equal(e.codigo, codigo);
  assert.match(e.message, trecho);
  return true;
};

test('video.json ilegível: a cópia salva o trabalho, e a edição continua dali', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  const v2 = await mudar(g, v1, 'pessoa', 'Título', (v) => (v.titulo = 'Meu'));
  const arquivo = join(g.pasta(v1.id), 'video.json');
  for (const estrago of ['', '{"esquema": 1, "ti', '\0\0\0\0']) {
    await writeFile(arquivo, estrago);
    assert.deepEqual(await g.ler(v1.id), v2);
  }
  assert.equal((await g.listar()).length, 1);
  await mudar(g, v2, 'pessoa', 'De novo', (v) => (v.titulo = 'Seguiu'));
  assert.match(await readFile(arquivo, 'utf8'), /Seguiu/);
});

test('vídeo que não abre aparece com o motivo, em vez de sumir da lista', async (t) => {
  const g = await guardaTemporaria(t);
  const [a, b, c] = [await g.criar(videoDoSino(), 'ia'), await g.criar(videoDoSino(), 'ia'), await g.criar(videoDoSino(), 'ia')];
  await writeFile(join(g.pasta(a.id), 'video.json'), '');
  await writeFile(join(g.pasta(a.id), 'video.copia.json'), '');
  const deOutraVersao = JSON.stringify({ ...b, esquema: 2 });
  await writeFile(join(g.pasta(b.id), 'video.json'), deOutraVersao);
  const { videos, comProblema } = await g.listarTudo();
  assert.deepEqual(videos.map((v) => v.id), [c.id]);
  assert.deepEqual(comProblema.map((p) => p.video).toSorted(), [a.id, b.id].toSorted());
  await assert.rejects(g.ler(a.id), recusa('falhou', /estragado/));
  await assert.rejects(g.ler(b.id), recusa('falhou', /outra versão do programa/));
  await assert.rejects(mudar(g, b, 'ia', 'x', (v) => (v.titulo = 'x')), recusa('falhou'));
  assert.equal(await readFile(join(g.pasta(b.id), 'video.json'), 'utf8'), deOutraVersao);
});

test('uma mudança ilegível no histórico não impede ver e desfazer as outras', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  const v2 = await mudar(g, v1, 'ia', 'Tema', (v) => (v.tema = 'x'));
  await mudar(g, v2, 'ia', 'Título', (v) => (v.titulo = 'Novo'));
  await writeFile(join(g.pasta(v1.id), 'historico', '000002.json'), '');
  assert.deepEqual((await g.historico(v1.id)).map((m) => m.versao), [3, 1]);
  assert.equal((await g.desfazer(v1.id, 3, { versaoLida: 3, autor: 'pessoa' })).video.titulo, 'O sino');
});

test('disco cheio: avisa, mantém a versão anterior e não deixa sobras', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  const amostra = await open(join(g.pasta(v1.id), 'video.json'));
  const FileHandle = Object.getPrototypeOf(amostra) as { writeFile: () => Promise<void> };
  await amostra.close();
  const cheio = t.mock.method(FileHandle, 'writeFile', async () => {
    throw Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });
  });
  await assert.rejects(mudar(g, v1, 'pessoa', 'x', (v) => (v.titulo = 'x')), recusa('falhou', /disco está cheio/));
  cheio.mock.restore();
  assert.deepEqual(await g.ler(v1.id), v1);
  const nomes = await readdir(g.pasta(v1.id), { recursive: true });
  assert.deepEqual(nomes.filter((n) => n.endsWith('.tmp')), []);
  assert.equal((await mudar(g, v1, 'pessoa', 'x', (v) => (v.titulo = 'Coube'))).titulo, 'Coube');
});

test('botões desfazer e refazer andam vários passos para trás e para a frente', async (t) => {
  const g = await guardaTemporaria(t);
  let v = await g.criar(videoDoSino(), 'ia');
  for (const titulo of ['A', 'B', 'C']) v = await mudar(g, v, 'pessoa', titulo, (x) => (x.titulo = titulo));
  const apertar = async (qual: 'desfazer' | 'refazer') => {
    const alvo = botoes(await g.historico(v.id))[qual];
    if (alvo === null) return null;
    v = (await g.desfazer(v.id, alvo, { versaoLida: v.versao, autor: 'pessoa' })).video;
    return v.titulo;
  };
  const vistos = [];
  for (const b of ['desfazer', 'desfazer', 'desfazer', 'desfazer', 'refazer', 'refazer', 'desfazer', 'refazer', 'refazer', 'refazer'] as const) {
    vistos.push(await apertar(b));
  }
  assert.deepEqual(vistos, ['B', 'A', 'O sino', null, 'A', 'B', 'A', 'B', 'C', null]);
});

test('ao desfazer uma fala, quem se prendeu depois continua na mesma palavra dita, não em outra igual', async (t) => {
  const g = await guardaTemporaria(t);
  const v0 = await g.criar(videoDoSino(), 'ia');
  const v1 = await mudar(g, v0, 'ia', 'Fala', (v) => {
    fala(v).texto = 'Um sino calou. O velho sino congelou.';
    texto(v, 0).entra = { em: 'cena', ponto: 'inicio' };
  });
  const v2 = await mudar(g, v1, 'ia', 'Encurtou', (v) => (fala(v).texto = 'O velho sino congelou.'));
  const v3 = await mudar(g, v2, 'pessoa', 'Prendeu', (v) => {
    texto(v, 1).entra = { em: 'palavra', fala: 'f1', palavra: 'sino', vez: 1, ponto: 'inicio' };
  });
  const { video } = await g.desfazer(v1.id, 3, { versaoLida: v3.versao, autor: 'pessoa' });
  assert.deepEqual(texto(video, 1).entra, { em: 'palavra', fala: 'f1', palavra: 'sino', vez: 2, ponto: 'inicio', indice: 5 });
});

test('campo torto vira aviso claro, e código de cena só usa mídia do vídeo', async (t) => {
  const g = await guardaTemporaria(t);
  const v1 = await g.criar(videoDoSino(), 'ia');
  await assert.rejects(mudar(g, v1, 'ia', 'x', (v) => Object.assign(texto(v, 0), { entra: null })), recusa('invalido'));
  const comHtml = (codigo: string) => mudar(g, v1, 'ia', 'x', (v) => {
    cena(v).elementos.push(Elemento.parse({ id: 'h', tipo: 'html', codigo }));
  });
  await assert.rejects(comHtml('<img src="midia/arquivos/solta.jpg">'), recusa('invalido', /não é uma mídia deste vídeo/));
  await comHtml('<p>midias do dia</p>');
});
