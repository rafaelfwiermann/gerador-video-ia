import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as z from 'zod';
import { esperarPlaca, motor3d, motorInstalado, pythonDoMotor, tamanhoDoDesenho } from '../programa/encaixes/motor3d.ts';
import type { PedidoDeAnimacao } from '../programa/encaixes/tipos.ts';
import { impressaoDoArquivo } from '../programa/guarda/midias.ts';
import { OPERACOES } from '../programa/operacoes/index.ts';
import { aparencia } from '../programa/modelo/catalogo.ts';
import { rodar } from '../programa/processo.ts';
import { encaixesDeTeste, pastaTemporaria, programaDeTeste, recusa } from './apoio.ts';

const DESENHAR = fileURLToPath(new URL('../motor3d/desenhar.py', import.meta.url));
const PROVA = fileURLToPath(new URL('./isolamento_prova.py', import.meta.url));
const python = [pythonDoMotor(), 'python3', 'python'].find((p) => spawnSync(p, ['--version'], { windowsHide: true }).status === 0);
const semPython = python === undefined && 'precisa do Python';
const semMotor = !motorInstalado() && 'precisa do motor 3D instalado';

const provar = (ataque: string) => {
  const r = spawnSync(python ?? '', ['-I', '-B', PROVA], { input: ataque, encoding: 'utf8', windowsHide: true });
  return r.stdout.trim() || `sem resposta: ${r.stderr}`;
};

test('código não entra em cena nenhuma, nem pela tela nem pela IA, e a recusa explica', async (t) => {
  const p = await programaDeTeste(t);
  const video = (await p.ia('criar_video', { titulo: 'x', tipo: 'historia_animada' })).dados['video'] as string;
  const codigo = 'def cena(p):\n    return p.pronta()\n';
  await p.ia('criar_cena', { video, versaoLida: 1, cena: { id: 'a', tipo: 'historia_animada' } });
  for (const quem of [p.ia, p.pessoa]) {
    for (const valor of [codigo, null, '']) {
      await assert.rejects(quem('alterar_cena', { video, versaoLida: 2, cena: 'a', codigo: valor }), recusa('invalido', /não aceita código/));
      await assert.rejects(quem('criar_cena', { video, versaoLida: 2, cena: { id: 'b', tipo: 'historia_animada', animacao: { codigo: valor } } }), recusa('invalido', /não aceita código/));
    }
  }
  assert.equal((await p.guarda.ler(video)).versao, 2);
  // A IA nem vê o campo: o único "codigo" que sobra é o do elemento HTML, que é só desenho.
  const alterar = OPERACOES.find((o) => o.nome === 'alterar_cena') ?? assert.fail();
  assert.ok(!Object.keys(z.toJSONSchema(alterar.entrada, { io: 'input' }).properties ?? {}).includes('codigo'));
});

test('vídeo salvo com o campo antigo abre; com código preenchido, abre, avisa e o código não chega ao motor', async (t) => {
  const pedidos: string[] = [];
  const base = encaixesDeTeste();
  const animar: typeof base.motor3d.animar = (pedidoDaCena, ctx) => (pedidos.push(JSON.stringify(pedidoDaCena)), base.motor3d.animar(pedidoDaCena, ctx));
  const p = await programaDeTeste(t, { ...base, motor3d: { ...base.motor3d, animar } });
  const video = (await p.ia('criar_video', { titulo: 'Antigo', tipo: 'historia_animada' })).dados['video'] as string;
  await p.ia('criar_cena', { video, versaoLida: 1, cena: { id: 'a', tipo: 'historia_animada', animacao: { lugar: 'praça', acoes: [{ id: 'x', acao: 'acena' }] } } });
  const arquivo = join(p.guarda.pasta(video), 'video.json');
  const salvo = await readFile(arquivo, 'utf8');
  assert.match(salvo, /"codigo": null/, 'é assim que os vídeos já salvos estão');
  const avisos = async () => ((await p.ia('verificar', { video })).dados['problemas'] as { codigo: string; nivel: string }[]).filter((x) => x.codigo === 'codigo_ignorado').map((x) => x.nivel);
  assert.deepEqual(await avisos(), []);

  await writeFile(arquivo, salvo.replace('"codigo": null', '"codigo": "SEGREDO = 1"'));
  const antes = await p.guarda.ler(video);
  assert.deepEqual(await avisos(), ['olhar']);
  await p.gerar(video, 'animacoes');
  assert.equal(pedidos.length, 1);
  assert.doesNotMatch(pedidos.join(), /codigo|SEGREDO/);
  assert.doesNotMatch(JSON.stringify((await p.ia('ler_cena', { video, cena: 'a' })).dados), /SEGREDO/);
  // Editar não perde nada do que estava no arquivo.
  await p.pessoa('ajustar_video', { video, versaoLida: (await p.guarda.ler(video)).versao, titulo: 'Novo' });
  const [cena] = (await p.guarda.ler(video)).cenas;
  const [velha] = antes.cenas;
  assert.ok(cena?.tipo === 'historia_animada' && velha?.tipo === 'historia_animada');
  assert.deepEqual({ ...cena.animacao, bloco: null }, { ...velha.animacao, bloco: null });
});

test('pedido com código mandado direto ao motor é recusado sem rodar nada', { skip: semPython }, async (t) => {
  const pasta = await pastaTemporaria(t);
  const marca = join(pasta, 'rodou.txt');
  const codigo = `open(${JSON.stringify(marca)}, "w").write("x")`;
  const entrada = JSON.stringify({ pedido: { ...pedido(), codigo }, largura: 64, altura: 64, amostras: 1 });
  const r = spawnSync(python ?? '', ['-I', '-B', DESENHAR], { input: entrada, encoding: 'utf8', cwd: pasta, windowsHide: true });
  assert.equal(r.status, 3, r.stderr);
  assert.match(r.stderr, /nao aceita: codigo/);
  assert.deepEqual(await readdir(pasta), [], 'nem o vídeo começou a ser gravado');
});

test('o motor só aceita itens do catálogo: texto solto, campo a mais ou valor estranho recusam o pedido', { skip: semPython }, async (t) => {
  const pasta = await pastaTemporaria(t);
  const [lia] = pedido().personagens;
  const [acao] = pedido().acoes;
  const errados = [
    { ...pedido(), lugar: 'praça do coreto' },
    { ...pedido(), cenario: 'texto livre' },
    { ...pedido(), acoes: [{ ...acao, nome: 'pilota um foguete' }] },
    { ...pedido(), acoes: [{ ...acao, detalhe: 'x' }] },
    { ...pedido(), personagens: [{ ...lia, cor: 'azul' }] },
    { ...pedido(), personagens: [{ ...lia, escala: 50 }] },
    { ...pedido(), falas: 'x' },
  ];
  const respostas = errados.map((p) => spawnSync(python ?? '', ['-I', '-B', DESENHAR], { input: JSON.stringify({ pedido: p, largura: 64, altura: 64, amostras: 1 }), encoding: 'utf8', cwd: pasta, windowsHide: true }));
  assert.deepEqual(respostas.map((r) => [r.status, r.stderr.startsWith('ERRO: ')]), errados.map(() => [3, true]));
  assert.deepEqual(await readdir(pasta), []);
});

test('o motor não tem nenhum jeito de executar texto', async () => {
  const pastaDoMotor = fileURLToPath(new URL('../motor3d/', import.meta.url));
  const arquivos = (await readdir(pastaDoMotor, { recursive: true })).filter((a) => a.endsWith('.py'));
  assert.ok(arquivos.length > 10);
  for (const a of arquivos) {
    const texto = await readFile(join(pastaDoMotor, a), 'utf8');
    assert.doesNotMatch(texto, /(?<![\w.])(exec|eval|compile|__import__)\s*\(|importlib|runpy|pickle/, a);
  }
});

test('a trava segura sozinha: mesmo com os módulos na mão, um defeito do motor não sai da caixa', { skip: semPython }, async (t) => {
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
  for (const a of ataques) assert.match(provar(a), /^BARRADO/, a);
  assert.ok(existsSync(segredo) && !existsSync(join(pasta, 'novo.txt')));
  // O motor ainda consegue ler o que é dele.
  assert.equal(provar('open(str(MOTOR / "NOTICE")).read()'), 'PASSOU');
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
  lugar: 'vila',
  neve: false,
  sino: false,
  sinoCongelado: false,
  hora: 'noite',
  clima: 'chuva',
  personagens: [{ id: 'lia', narra: false, ...aparencia({ id: 'lia', nome: 'Lia', aparencia: 'menina de tranças', roupa: '', cor: '#2f7f9e' }) }],
  falas: [{ personagem: 'lia', inicio: 0.1, fim: 0.3, palavras: [{ texto: 'Ó!', inicio: 0.1, fim: 0.3 }] }],
  acoes: [{ personagem: 'lia', nome: 'acena', expressao: 'feliz', objeto: null, para: null, entra: 0.1, sai: null }],
  camera: [{ plano: 'de_baixo', movimento: 'gira', alvo: 'lia', entra: 0 }],
  ...mais,
});

test('motor de verdade: quadros certos, sempre iguais e sem som', { skip: semMotor }, async (t) => {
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
});
