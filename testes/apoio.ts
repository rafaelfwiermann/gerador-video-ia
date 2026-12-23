import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import { Guarda, type VideoNovo } from '../programa/guarda/guarda.ts';
import type { Gravacao, Video } from '../programa/modelo/esquema.ts';
import { impressao, pedidoDeVoz } from '../programa/modelo/impressao.ts';
import { separar } from '../programa/modelo/palavras.ts';
import { falas } from '../programa/modelo/percorrer.ts';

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
