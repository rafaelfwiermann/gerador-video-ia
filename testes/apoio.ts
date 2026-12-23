import assert from 'node:assert/strict';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import { Ajustes } from '../programa/ajustes/ajustes.ts';
import type { Cofre } from '../programa/ajustes/cofre.ts';
import { hyperframes } from '../programa/encaixes/hyperframes.ts';
import { escritorDeMentira, imagensDeMentira, palavrasDeMentira, quadrosDeMentira, vozDeMentira } from '../programa/encaixes/mentira.ts';
import type { Encaixes } from '../programa/encaixes/tipos.ts';
import { ErroDoPedido } from '../programa/erros.ts';
import { Fila, type Trabalho } from '../programa/fila.ts';
import { Guarda, type VideoNovo } from '../programa/guarda/guarda.ts';
import type { Gravacao, Video } from '../programa/modelo/esquema.ts';
import { impressao, pedidoDeVoz } from '../programa/modelo/impressao.ts';
import { separar } from '../programa/modelo/palavras.ts';
import { falas } from '../programa/modelo/percorrer.ts';
import { executar } from '../programa/operacoes/index.ts';
import type { Contexto, Programa } from '../programa/operacoes/tipos.ts';

export async function pastaTemporaria(t: TestContext): Promise<string> {
  const pasta = await mkdtemp(join(tmpdir(), 'gerador-'));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 5 }));
  return pasta;
}

export const guardaTemporaria = async (t: TestContext) => new Guarda(await pastaTemporaria(t));

export const videoDoSino = (): VideoNovo => ({
  titulo: 'O sino',
  tipo: 'imagens_reais',
  formato: 'deitado',
  personagens: [{ id: 'narrador', nome: 'Narrador', papel: 'narrador', voz: { id: 'calma' } }],
  cenas: [
    {
      id: 'c1',
      tipo: 'imagens_reais',
      falas: [{ id: 'f1', personagem: 'narrador', texto: 'Hoje o sino não tocou. O sino congelou.' }],
      elementos: [
        { id: 't1', tipo: 'texto', papel: 'titulo', texto: 'O sino', entra: { em: 'palavra', fala: 'f1', palavra: 'sino', vez: 2 } },
        { id: 't2', tipo: 'texto', papel: 'frase', texto: 'Hoje' },
      ],
    },
    {
      id: 'c2',
      tipo: 'imagens_reais',
      falas: [{ id: 'f2', personagem: 'narrador', texto: 'A montanha respondeu.' }],
    },
  ],
});

/** Grava uma voz inventada: cada palavra dura `passo` segundos. */
export function gravar(video: Video, falaId: string, passo: number): void {
  const fala = falas(video).find((f) => f.fala.id === falaId)?.fala;
  if (!fala) throw new Error(`sem fala ${falaId}`);
  const soltas = separar(fala.texto);
  const gravacao: Gravacao = {
    arquivo: `midia/vozes/${falaId}.wav`,
    sha256: '0'.repeat(64),
    duracao: soltas.length * passo,
    palavras: soltas.map((texto, i) => ({ texto, inicio: i * passo, fim: (i + 1) * passo })),
    pedido: impressao(pedidoDeVoz(video, fala)),
    motor: 'teste',
    deMentira: false,
  };
  fala.gravacao = gravacao;
}

/* ---------- programa inteiro, com peças de teste que se passam por reais ---------- */

const escrever = async (pasta: string, nome: string, bytes: Uint8Array) => {
  const arquivo = join(pasta, nome);
  await writeFile(arquivo, bytes);
  return { arquivo };
};

export function encaixesDeTeste(mudar: Partial<Encaixes> = {}): Encaixes {
  return {
    escritor: escritorDeMentira,
    voz: { ...vozDeMentira, nome: 'voz séria', deMentira: false },
    palavras: { ...palavrasDeMentira, deMentira: false },
    imagens: imagensDeMentira,
    motor3d: {
      nome: '3D sério',
      deMentira: false,
      animar: async (pedido, ctx) => ({
        ...(await escrever(ctx.pasta, 'b.mp4', Buffer.from(`\0\0\0\x18ftypisom${JSON.stringify(pedido)}`, 'latin1'))),
        duracao: pedido.duracao,
      }),
    },
    quadros: quadrosDeMentira,
    exportador: null,
    ...mudar,
  };
}

/** Fecha de verdade, com uma chave que só existe neste processo: funciona em qualquer sistema. */
const SEGREDO = randomBytes(32);
export const cofreDeTeste: Cofre = {
  disponivel: true,
  async fechar(texto) {
    const iv = randomBytes(16);
    const c = createCipheriv('aes-256-cbc', SEGREDO, iv);
    return Buffer.concat([iv, c.update(texto, 'utf8'), c.final()]).toString('base64');
  },
  async abrir(fechado) {
    const b = Buffer.from(fechado, 'base64');
    const c = createDecipheriv('aes-256-cbc', SEGREDO, b.subarray(0, 16));
    return Buffer.concat([c.update(b.subarray(16)), c.final()]).toString('utf8');
  },
};
export const ajustesDeTeste = (pasta: string, ambiente: NodeJS.ProcessEnv = {}, cofre = cofreDeTeste) => new Ajustes(pasta, cofre, ambiente);

export async function programaDeTeste(t: TestContext, encaixes = encaixesDeTeste()) {
  const programa: Programa = { guarda: await guardaTemporaria(t), fila: new Fila(), encaixes, ajustes: ajustesDeTeste(await pastaTemporaria(t)) };
  t.after(() => programa.fila.encerrar());
  const como = (autor: Contexto['autor']) => (nome: string, entrada: Record<string, unknown> = {}) =>
    executar({ ...programa, autor }, nome, entrada);
  const ia = como('ia');
  const gerar = async (video: string, oQue: string) => {
    const { dados } = await ia('gerar', { video, oQue });
    const { id } = dados['trabalho'] as Trabalho;
    const fim = await programa.fila.esperar(id, 20_000);
    if (fim.estado !== 'pronto') throw new Error(`${oQue}: ${fim.estado} ${fim.erro}`);
    return fim;
  };
  return { ...programa, ia, pessoa: como('pessoa'), gerar };
}

export const recusa = (codigo: string, trecho?: RegExp) => (e: unknown) => {
  assert.ok(e instanceof ErroDoPedido, String(e));
  assert.equal(e.codigo, codigo, e.message);
  assert.ok(e.proximo.length > 5, 'falta o próximo passo');
  if (trecho) assert.match(e.message, trecho);
  return true;
};

/** Vídeo com uma foto e o texto "SINO" preso à palavra, já com voz. Usa o HyperFrames e o navegador de desenho. */
export async function comUmaCena(t: TestContext) {
  const p = await programaDeTeste(t, encaixesDeTeste({ quadros: hyperframes(await pastaTemporaria(t)) }));
  const { video } = (await p.ia('criar_video', { titulo: 'Teste', tipo: 'imagens_reais' })).dados as { video: string };
  const [achada] = await imagensDeMentira.buscar({ texto: 'mar', quantos: 1 }, AbortSignal.timeout(1000));
  await imagensDeMentira.baixar(achada ?? assert.fail(), {
    pasta: join(p.guarda.pasta(video), 'entrada'),
    sinal: AbortSignal.timeout(1000),
    progresso: () => {},
  });
  const licenca = { nome: 'nossa', uso: 'proprio', autor: 'teste', fonte: 'teste' };
  await p.ia('adicionar_midia', { video, versaoLida: 1, arquivo: 'entrada/imagem.png', id: 'ceu', nome: 'Céu', licenca });
  await p.ia('criar_cena', {
    video,
    versaoLida: 2,
    cena: {
      id: 'c1',
      tipo: 'imagens_reais',
      falas: [{ id: 'f1', personagem: 'narrador', texto: 'O dia nasce e o sino toca bem alto na vila.' }],
      elementos: [
        { id: 'fundo', tipo: 'foto', midia: 'ceu', camera: 'parada' },
        { id: 'faixa', tipo: 'texto', papel: 'titulo', texto: 'SINO', cor: '#ff0000', entra: { em: 'palavra', fala: 'f1', palavra: 'sino' } },
      ],
    },
  });
  await p.gerar(video, 'vozes');
  return { ...p, video };
}
