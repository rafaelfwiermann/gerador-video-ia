import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { esperarPlaca, motor3d, motorInstalado, pythonDoMotor, tamanhoDoDesenho } from '../programa/encaixes/motor3d.ts';
import type { PedidoDeAnimacao } from '../programa/encaixes/tipos.ts';
import { impressaoDoArquivo } from '../programa/guarda/midias.ts';
import { rodar } from '../programa/processo.ts';
import { pastaTemporaria, recusa } from './apoio.ts';

const PROVA = fileURLToPath(new URL('./isolamento_prova.py', import.meta.url));
const python = [pythonDoMotor(), 'python3', 'python'].find((p) => spawnSync(p, ['--version'], { windowsHide: true }).status === 0);
const semPython = python === undefined && 'precisa do Python';
const semMotor = !motorInstalado() && 'precisa do motor 3D instalado';

const provar = (modo: 'leitura' | 'trava', codigo: string) => {
  const r = spawnSync(python ?? '', ['-I', '-B', PROVA, modo], { input: codigo, encoding: 'utf8', windowsHide: true });
  return r.stdout.trim() || `sem resposta: ${r.stderr}`;
};

test('código de cena: contas passam; arquivo, internet, outros programas e truques são recusados antes de rodar', { skip: semPython }, () => {
  assert.equal(provar('leitura', 'import math\ndef cena(p):\n    return [math.floor(x * 1.5) for x in range(p)]'), 'PASSOU [0, 1]');
  const ataques = [
    'import os',
    'import socket',
    'from subprocess import run',
    'from engine.renderer import Renderer',
    'from engine.core import *',
    'from engine.characters import ImageColor',
    'import numpy as np\nnp.load("x")',
    'import numpy as np\nnp.ctypeslib',
    'open("x")',
    'eval("1")',
    'getattr(1, "real")',
    '().__class__.__bases__[0].__subclasses__()',
    '"{0.__class__}".format(1)',
    'def cena(p):\n    return cena.__globals__',
    'try:\n    1/0\nexcept Exception as e:\n    e.__traceback__.tb_frame',
    'x = (i for i in range(2))\nx.gi_frame',
    '__builtins__',
    '__import__("os")',
  ];
  for (const a of ataques) {
    const r = provar('leitura', a);
    // open, eval e getattr nem existem lá dentro: o Python reclama do nome.
    assert.ok(r.startsWith('RECUSADO') || /NameError/.test(r), `${a}\n${r}`);
  }
});

test('a trava segura sozinha: mesmo com os módulos na mão, o ataque não sai da caixa', { skip: semPython }, async (t) => {
  const pasta = await pastaTemporaria(t);
  const segredo = join(pasta, 'segredo.txt');
  await writeFile(segredo, 'x');
  const alvo = JSON.stringify(segredo);
  const novo = JSON.stringify(join(pasta, 'novo.txt'));
  const ataques = [
    `open(${alvo}).read()`,
    `open(${novo}, "w")`,
    `os.open(${novo}, os.O_CREAT | os.O_WRONLY)`,
    `open(str(MOTOR / "novo.txt"), "w")`,
    `open(str(MOTOR) + "/../package.json").read()`,
    `os.listdir(${JSON.stringify(pasta)})`,
    `os.remove(${alvo})`,
    `os.rename(${alvo}, ${novo})`,
    `os.system("echo oi")`,
    `subprocess.run([sys.executable, "--version"])`,
    'socket.create_connection(("127.0.0.1", 9))',
    'urllib.request.urlopen("http://127.0.0.1:9")',
    'ctypes.CDLL("kernel32")',
  ];
  for (const a of ataques) assert.match(provar('trava', a), /^BARRADO/, a);
  assert.ok(existsSync(segredo) && !existsSync(join(pasta, 'novo.txt')));
  // O motor ainda consegue ler o que é dele.
  assert.equal(provar('trava', 'open(str(MOTOR / "NOTICE")).read()'), 'PASSOU');
});

test('o desenho tem a proporção da tela e medidas pares', () => {
  assert.deepEqual(tamanhoDoDesenho('deitado', 'normal'), { largura: 1280, altura: 720 });
  assert.deepEqual(tamanhoDoDesenho('em_pe', 'rascunho'), { largura: 360, altura: 640 });
  assert.deepEqual(tamanhoDoDesenho('quadrado', 'rascunho'), { largura: 360, altura: 360 });
});

test('placa ocupada: espera a memória, avisa, e desiste com explicação ou quando a pessoa cancela', async () => {
  const avisos: string[] = [];
  const ctx = { pasta: '.', sinal: AbortSignal.timeout(10_000), progresso: (_f: number, texto: string) => void avisos.push(texto) };
  const livre = [100, 300, 2000];
  await esperarPlaca(ctx, 700, { medir: async () => livre.shift() ?? 0, pausaMs: 1 });
  assert.deepEqual([avisos.length, /ocupada/.test(avisos[0] ?? '')], [2, true]);
  await assert.rejects(esperarPlaca(ctx, 700, { medir: async () => 1, pausaMs: 1, vezes: 3 }), recusa('falhou', /ocupada/));
  await assert.rejects(esperarPlaca({ ...ctx, sinal: AbortSignal.abort() }, 700, { medir: async () => 1, pausaMs: 1 }), { name: 'AbortError' });
});

const pedido = (mais: Partial<PedidoDeAnimacao> = {}): PedidoDeAnimacao => ({
  formato: 'em_pe',
  largura: 1080,
  altura: 1920,
  quadrosPorSegundo: 30,
  quadros: 12,
  duracao: 0.4,
  lugar: 'praça',
  hora: 'noite',
  clima: 'chuva',
  cenario: '',
  codigo: null,
  personagens: [{ id: 'lia', papel: 'personagem', aparencia: '', roupa: '', cor: '#2f7f9e', jeito: '' }],
  falas: [{ id: 'f1', personagem: 'lia', texto: 'Ó!', inicio: 0.1, fim: 0.3, palavras: [{ texto: 'Ó!', inicio: 0.1, fim: 0.3 }] }],
  acoes: [{ id: 'a1', personagem: 'lia', acao: 'acena', detalhe: '', expressao: 'alegre', entra: 0.1, sai: null }],
  camera: [{ id: 'k1', plano: 'de_baixo', movimento: 'gira', alvo: 'lia', entra: 0 }],
  ...mais,
});

test('motor de verdade: quadros certos, sempre iguais, sem som, e o código da cena também vale', { skip: semMotor }, async (t) => {
  const desenhar = async (p: PedidoDeAnimacao) => {
    const pasta = await pastaTemporaria(t);
    const andou: number[] = [];
    const { arquivo } = await motor3d('rascunho').animar(p, { pasta, sinal: AbortSignal.timeout(50_000), progresso: (f) => andou.push(f) });
    assert.ok(andou.length > 0);
    return arquivo;
  };
  const um = await desenhar(pedido());
  const dois = await desenhar(pedido());
  assert.equal(await impressaoDoArquivo(um), await impressaoDoArquivo(dois), 'o mesmo pedido dá o mesmo arquivo');
  const { saida } = await rodar('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_type,width,height,nb_read_frames', '-of', 'csv=p=0', um], { pasta: '.' });
  assert.equal(saida.trim(), 'video,360,640,12');

  const codigo = 'def cena(p):\n    c = p.pronta()\n    assert p.quando("ó") == 0.1\n    return c\n';
  assert.equal(await impressaoDoArquivo(await desenhar(pedido({ codigo }))), await impressaoDoArquivo(um).then((x) => x));
  await assert.rejects(desenhar(pedido({ codigo: 'import os\ndef cena(p):\n    return p.pronta()\n' })), recusa('invalido', /recusado: linha 1/));
});
