/** Um cliente MCP de verdade contra o MCP e o servidor de verdade. A saída deste teste é a prova da tarefa. */
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { promisify } from 'node:util';
import { Client } from '@modelcontextprotocol/client';
import { getDefaultEnvironment, StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { encaixesAtuais } from '../programa/encaixes/index.ts';
import { Fila } from '../programa/fila.ts';
import { Guarda } from '../programa/guarda/guarda.ts';
import { acharLigado, anotarLigado, esperarLigado } from '../programa/servidor/estado.ts';
import { ligarServidor } from '../programa/servidor/servidor.ts';
import { ajustesDeTeste, pastaTemporaria } from './apoio.ts';

interface Resposta {
  ok: boolean;
  dados: Record<string, unknown>;
  erro: { codigo: string; mensagem: string };
  proximo: string;
  imagens: { tipo: string; bytes: Buffer }[];
}

async function conectar(t: TestContext, pasta: string) {
  const cliente = new Client({ name: 'cliente-de-teste', version: '1.0.0' });
  const env = { ...getDefaultEnvironment(), GERADOR_PASTA: pasta, GERADOR_AJUSTES: join(pasta, '_ajustes') };
  await cliente.connect(new StdioClientTransport({ command: process.execPath, args: ['programa/mcp/iniciar.ts'], env }));
  t.after(() => cliente.close());
  const chamar = async (name: string, args: Record<string, unknown> = {}): Promise<Resposta> => {
    const r = await cliente.callTool({ name, arguments: args });
    const texto = r.content.find((c) => c.type === 'text')?.text ?? assert.fail();
    const corpo = JSON.parse(texto) as Pick<Resposta, 'dados' | 'erro' | 'proximo'>;
    assert.ok(corpo.proximo.length > 5, `${name} não disse o próximo passo`);
    const imagens = r.content.filter((c) => c.type === 'image').map((c) => ({ tipo: c.mimeType, bytes: Buffer.from(c.data, 'base64') }));
    return { ...corpo, ok: r.isError !== true, imagens };
  };
  return { cliente, chamar };
}

test('prova: criar do zero, alterar, ver, desfazer só a IA e ter o MP4 recusado', async (t) => {
  const pasta = await pastaTemporaria(t);
  const ajustes = ajustesDeTeste(join(pasta, '_ajustes'));
  const programa = { ajustes, guarda: new Guarda(pasta), fila: new Fila(join(pasta, '_trabalho')), encaixes: encaixesAtuais(join(pasta, '_hyperframes'), ajustes) };
  const s = await ligarServidor(programa, { porta: 0, tela: join(pasta, '_tela'), abrirTela: () => {}, desligar: () => {} });
  t.after(() => s.fechar());
  await anotarLigado(pasta, { porta: s.porta, pid: process.pid, chaveDaIa: s.chaveDaIa });
  const { cliente, chamar } = await conectar(t, pasta);
  const diz = (texto: string) => t.diagnostic(texto);

  const { tools } = await cliente.listTools();
  diz(`${tools.length} ferramentas: ${tools.map((x) => x.name).join(', ')}`);
  assert.ok(!tools.some((x) => x.name === 'aprovar'));
  assert.match(cliente.getInstructions() ?? '', /Só a pessoa aprova/);

  // 1. Um vídeo do zero, com os dois tipos de cena.
  const criado = await chamar('criar_video', { titulo: 'O sino', tipo: 'historia_animada' });
  const video = criado.dados['video'] as string;
  diz(`1. criou o vídeo, versão ${String(criado.dados['versao'])}. Próximo: ${criado.proximo}`);
  await chamar('salvar_roteiro', {
    video,
    versaoLida: 1,
    cenas: [
      { id: 'vila', falas: [{ id: 'f1', personagem: 'narrador', texto: 'O João toca o sino da padaria.' }] },
      { id: 'fecho', tipo: 'imagens_reais', falas: [{ id: 'f2', personagem: 'narrador', texto: 'E a vila acorda com cheiro de pão.' }] },
    ],
  });
  const vozes = await chamar('gerar', { video, oQue: 'vozes' });
  const trabalho = (vozes.dados['trabalho'] as { id: string }).id;
  const pronto = await chamar('acompanhar_geracao', { video, trabalho });
  assert.equal((pronto.dados['trabalho'] as { estado: string }).estado, 'pronto');
  diz('   gravou as vozes (de teste)');

  // 2. A IA altera uma cena; depois a pessoa muda outra coisa, na mesma cena, pela tela.
  const entra = { em: 'palavra', fala: 'f2', palavra: 'pão' };
  const elementos = [{ id: 'frase', tipo: 'texto', papel: 'frase', texto: 'Bom dia, vila', entra }];
  await chamar('alterar_cena', { video, versaoLida: 3, cena: 'fecho', elementos });
  const daIa = await chamar('alterar_cena', { video, versaoLida: 4, cena: 'fecho', ajustes: [{ id: 'frase', texto: 'TEXTO DA IA' }] });
  diz(`2. a IA trocou o texto (versão ${String(daIa.dados['versao'])})`);
  const casa = `http://127.0.0.1:${s.porta}`;
  const entrada = await fetch(s.linkDaTela(), { redirect: 'manual' });
  const cookie = entrada.headers.get('set-cookie')?.split(';')[0] ?? '';
  const pessoa = async (operacao: string, corpo: object) =>
    (await (await fetch(`${casa}/api/${operacao}`, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(corpo) })).json()) as Resposta;
  assert.ok((await pessoa('alterar_cena', { video, versaoLida: 5, cena: 'fecho', ajustes: [{ id: 'frase', tamanho: 1.6 }] })).ok);
  diz('   a pessoa aumentou a letra do mesmo texto (versão 6)');

  const velha = await chamar('alterar_cena', { video, versaoLida: 5, cena: 'fecho', campos: { titulo: 'x' } });
  assert.deepEqual([velha.ok, velha.erro.codigo], [false, 'versao_velha']);
  diz(`   a IA tentou mudar com a versão 5: recusada. ${velha.erro.mensagem}`);

  // 3. O quadro, como imagem.
  const quadro = await chamar('ver_quadro', { video, cena: 'fecho', palavra: 'pão' });
  const [imagem] = quadro.imagens;
  assert.ok(quadro.ok && imagem && imagem.bytes.length > 5000, JSON.stringify(quadro.erro));
  diz(`3. viu o quadro em ${String(quadro.dados['instante'])} s: ${imagem.tipo}, ${imagem.bytes.length} bytes`);
  if (process.env['GERADOR_PROVA']) {
    await mkdir(process.env['GERADOR_PROVA'], { recursive: true });
    await writeFile(join(process.env['GERADOR_PROVA'], 'quadro.jpg'), imagem.bytes);
  }

  // 4. Desfazer só a mudança da IA.
  const { dados } = await chamar('historico', { video });
  const mudancas = dados['mudancas'] as { versao: number; autor: string; descricao: string }[];
  for (const m of mudancas.slice(0, 3)) diz(`   histórico ${m.versao} (${m.autor}): ${m.descricao}`);
  const desfeito = await chamar('desfazer', { video, versaoLida: 6, mudanca: 5 });
  assert.ok(desfeito.ok, JSON.stringify(desfeito.erro));
  const lida = await chamar('ler_cena', { video, cena: 'fecho' });
  const [frase] = (lida.dados['cena'] as { elementos: { texto: string; tamanho: number }[] }).elementos;
  assert.deepEqual([frase?.texto, frase?.tamanho], ['Bom dia, vila', 1.6]);
  diz(`4. desfez só a mudança 5: texto "${frase?.texto}" (voltou), tamanho ${frase?.tamanho} (o da pessoa ficou)`);

  // 5. O MP4 sem aprovação.
  const mp4 = await chamar('gerar', { video, oQue: 'mp4' });
  assert.deepEqual([mp4.ok, mp4.erro.codigo], [false, 'sem_aprovacao']);
  diz(`5. pediu o MP4: recusado. ${mp4.erro.mensagem} Próximo: ${mp4.proximo}`);
  const escondida = await cliente.callTool({ name: 'aprovar', arguments: { video, versaoLida: 7, oQue: 'video' } }).catch((e: Error) => e);
  assert.ok(escondida instanceof Error || escondida.isError);
  diz('   a IA tentou aprovar sozinha: a ferramenta não existe para ela');

  const fora = await chamar('adicionar_midia', { video, versaoLida: 7, arquivo: '../../segredo.txt', id: 'm', nome: 'x', licenca: { nome: 'x', uso: 'livre', autor: '', fonte: '' } });
  assert.equal(fora.erro.codigo, 'fora_da_pasta');
  diz('   tentou ler um arquivo fora da pasta: recusado');
});

test('três cliques ao mesmo tempo ligam um programa só', async (t) => {
  const pasta = await pastaTemporaria(t);
  const opcoes = { env: { ...process.env, GERADOR_PASTA: pasta, GERADOR_AJUSTES: join(pasta, '_ajustes') }, stdio: ['ignore', 'pipe', 'inherit'] as ['ignore', 'pipe', 'inherit'] };
  const cliques = [1, 2, 3].map(() => {
    const p = spawn(process.execPath, ['programa/servidor/ligar.ts', '--sem-tela'], opcoes);
    let saida = '';
    p.stdout.on('data', (d: Buffer) => (saida += d.toString()));
    return new Promise<string>((ok) => p.on('close', () => ok(saida)));
  });
  assert.ok(await esperarLigado(pasta));
  // Os dois que sobram terminam sozinhos; o dono só termina quando mandam desligar.
  // Espera os dois: um clique atrasado, com o programa já desligado, ligaria outro que ninguém desliga.
  await new Promise<void>((ok) => {
    let sairam = 0;
    for (const c of cliques) void c.then(() => ++sairam === 2 && ok());
  });
  await promisify(execFile)(process.execPath, ['programa/servidor/ligar.ts', '--desligar'], { env: opcoes.env });
  const saidas = await Promise.all(cliques);
  assert.deepEqual([saidas.filter((s) => s.includes('Programa ligado')).length, saidas.filter((s) => s.includes('já estava ligado')).length], [1, 2]);
});

test('com o programa desligado, o MCP liga sozinho; os exemplos nascem inteiros', async (t) => {
  const pasta = await pastaTemporaria(t);
  const ligar = (...args: string[]) => promisify(execFile)(process.execPath, ['programa/servidor/ligar.ts', ...args], { env: { ...process.env, GERADOR_PASTA: pasta, GERADOR_AJUSTES: join(pasta, '_ajustes') } });
  const { chamar } = await conectar(t, pasta);
  try {
    for (const qual of ['sino_da_padaria', 'de_onde_vem_a_chuva']) {
      const { dados, ok } = await chamar('criar_exemplo', { qual });
      assert.ok(ok);
      const { dados: visto } = await chamar('verificar', { video: dados['video'] });
      const codigos = new Set((visto['problemas'] as { nivel: string; codigo: string }[]).filter((p) => p.nivel === 'arrumar').map((p) => p.codigo));
      assert.deepEqual([...codigos].filter((c) => !['sem_voz', 'sem_animacao'].includes(c)), [], qual);
    }
    assert.ok(await acharLigado(pasta));
    assert.match((await ligar('--sem-tela')).stdout, /já estava ligado/);
    await ligar('--desligar');
    for (let i = 0; i < 40 && (await acharLigado(pasta)); i++) await new Promise((ok) => setTimeout(ok, 100));
    assert.equal(await acharLigado(pasta), null);
  } finally {
    // Antes da limpeza da pasta: o programa ligado pelo MCP não pode sobrar.
    await ligar('--desligar');
  }
});
