import assert from 'node:assert/strict';
import { mkdir, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { ErroDoPedido } from '../programa/erros.ts';
import { caminhoSeguro } from '../programa/guarda/caminhos.ts';
import { pastaTemporaria } from './apoio.ts';

test('só lê dentro da pasta do vídeo', async (t) => {
  const raiz = await pastaTemporaria(t);
  const video = join(raiz, 'video');
  const fora = join(raiz, 'fora');
  await mkdir(join(video, 'entrada'), { recursive: true });
  await mkdir(fora);
  await writeFile(join(fora, 'segredo.txt'), 'x');
  await writeFile(join(video, 'entrada', 'foto.jpg'), 'x');
  await symlink(fora, join(video, 'entrada', 'atalho'), 'junction');

  assert.ok((await caminhoSeguro(video, 'entrada/foto.jpg')).endsWith('foto.jpg'));
  assert.ok((await caminhoSeguro(video, 'midia/ainda/nao/existe.png')).endsWith('existe.png'));

  const ruins = [
    '../fora/segredo.txt',
    'entrada/../../fora/segredo.txt',
    'entrada/atalho/segredo.txt',
    'entrada/atalho/novo.txt',
    'entrada\\..\\..\\fora',
    'C:/Windows/win.ini',
    '/etc/passwd',
    '//servidor/pasta/a',
    'entrada/foto.jpg:escondido',
    'entrada/nul',
    'entrada/COM1.txt',
    'entrada/foto.jpg.',
    'entrada//foto.jpg',
    '.',
    '',
    'entrada/\u0000',
  ];
  for (const ruim of ruins) {
    await assert.rejects(caminhoSeguro(video, ruim), (e) => e instanceof ErroDoPedido && e.codigo === 'fora_da_pasta', ruim);
  }
});
