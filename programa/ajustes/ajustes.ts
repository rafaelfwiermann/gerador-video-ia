/**
 * Configurações do programa: preferências, padrões, conexões ligadas e chaves.
 * Moram fora do projeto e fora da pasta dos vídeos. As chaves ficam em arquivo próprio, sempre fechadas pelo cofre.
 */
import { EventEmitter } from 'node:events';
import { homedir } from 'node:os';
import { join } from 'node:path';
import * as z from 'zod';
import { gravarInteiro, lerJson } from '../guarda/arquivos.ts';
import { Formato, TipoDeVideo, Visual } from '../modelo/esquema.ts';
import type { Cofre } from './cofre.ts';
import { CONEXOES, FalhaDaConexao } from './conexoes.ts';

export const Preferencias = z.strictObject({
  aceitarCompartilhaIgual: z.boolean().default(false).describe('aceita fotos CC BY-SA, que pedem que o vídeo use a mesma licença'),
  modeloDeEscrita: z.enum(['haiku', 'sonnet', 'opus']).default('sonnet').describe('haiku é o mais rápido; opus escreve melhor e gasta mais do plano'),
  vozPadrao: z.string().max(80).nullable().default(null).describe('id de uma voz de opcoes; null usa a primeira'),
});
export const Padroes = z.strictObject({
  tipo: TipoDeVideo.default('imagens_reais'),
  formato: Formato.default('deitado'),
  duracao: z.number().min(15).max(600).default(60).describe('segundos'),
  estilo: Visual.shape.estilo,
  conferirRoteiro: z.boolean().default(true).describe('false: o automático não para no roteiro'),
});
const Situacao = z.object({ situacao: z.enum(['funcionando', 'no_limite', 'com_erro']), mensagem: z.string(), quando: z.string() });
const Guardado = z.object({
  preferencias: Preferencias.prefault({}),
  padroes: Padroes.prefault({}),
  desligadas: z.array(z.string()).default([]),
  situacoes: z.record(z.string(), Situacao).default({}),
  /** A chave da variável de ambiente entra uma vez só: apagada pela pessoa, não volta sozinha. */
  trouxeDoAmbiente: z.array(z.string()).default([]),
});
type Guardado = z.infer<typeof Guardado>;
const Chaves = z.record(z.string(), z.object({ fechada: z.string(), final: z.string().max(4), quando: z.string() }));
type Chaves = z.infer<typeof Chaves>;

/** Fora do Git e da pasta dos vídeos. Trocar com GERADOR_AJUSTES (use uma pasta provisória nos testes). */
export function pastaDosAjustes(ambiente: NodeJS.ProcessEnv = process.env): string {
  const { GERADOR_AJUSTES, LOCALAPPDATA } = ambiente;
  return GERADOR_AJUSTES || (LOCALAPPDATA ? join(LOCALAPPDATA, 'GeradorDeVideo') : join(homedir(), '.config', 'gerador-de-video'));
}

export class Ajustes {
  readonly eventos = new EventEmitter<{ mudou: [] }>();
  readonly podeGuardarChave: boolean;
  readonly #arquivo: string;
  readonly #arquivoDasChaves: string;
  readonly #cofre: Cofre;
  readonly #ambiente: NodeJS.ProcessEnv;
  /** Chaves já abertas, para não chamar o Windows a cada busca. Só na memória. */
  readonly #abertas = new Map<string, string>();
  #vez: Promise<unknown> = Promise.resolve();

  constructor(pasta: string, cofre: Cofre, ambiente: NodeJS.ProcessEnv = process.env) {
    this.#arquivo = join(pasta, 'ajustes.json');
    this.#arquivoDasChaves = join(pasta, 'chaves.json');
    this.#cofre = cofre;
    this.#ambiente = ambiente;
    this.podeGuardarChave = cofre.disponivel;
  }

  async ler(): Promise<Guardado> {
    return Guardado.safeParse(await lerJson(this.#arquivo).catch(() => null)).data ?? Guardado.parse({});
  }

  mudar(fazer: (g: Guardado) => void): Promise<Guardado> {
    return this.#emOrdem(async () => {
      const g = await this.ler();
      const antes = JSON.stringify(g);
      fazer(g);
      const depois = Guardado.parse(g);
      if (JSON.stringify(depois) === antes) return depois;
      await gravarInteiro(this.#arquivo, `${JSON.stringify(depois, null, 2)}\n`);
      this.eventos.emit('mudou');
      return depois;
    });
  }

  /* ---------- chaves ---------- */

  async #chaves(): Promise<Chaves> {
    return Chaves.safeParse(await lerJson(this.#arquivoDasChaves).catch(() => null)).data ?? {};
  }

  /** O que pode ser mostrado de cada chave guardada. */
  async resumoDaChave(id: string): Promise<{ final: string; quando: string } | null> {
    const guardada = (await this.#chaves())[id];
    return guardada ? { final: guardada.final, quando: guardada.quando } : null;
  }

  /** A chave aberta. Só para quem vai falar com o serviço; nunca devolva isto em uma resposta. */
  async chave(id: string): Promise<string | null> {
    if (!this.#cofre.disponivel) return this.doAmbiente(id);
    const aberta = this.#abertas.get(id);
    if (aberta) return aberta;
    const guardada = (await this.#chaves())[id];
    if (!guardada) return null;
    const texto = await this.#cofre.abrir(guardada.fechada).catch(() => {
      throw new FalhaDaConexao('A chave guardada não abriu neste computador. Cole a chave de novo.');
    });
    this.#abertas.set(id, texto);
    return texto;
  }

  doAmbiente(id: string): string | null {
    const usa = CONEXOES.find((c) => c.id === id)?.chave;
    const valor = usa && this.#ambiente[usa.variavel]?.trim();
    return valor && usa.formato.test(valor) ? valor : null;
  }

  guardarChave(id: string, chave: string): Promise<void> {
    return this.#emOrdem(async () => {
      const fechada = await this.#cofre.fechar(chave);
      // Só vale se abre: melhor recusar agora do que descobrir na hora de usar.
      if ((await this.#cofre.abrir(fechada)) !== chave) throw new Error('A proteção do Windows não devolveu a mesma chave.');
      const todas = await this.#chaves();
      todas[id] = { fechada, final: chave.slice(-4), quando: new Date().toISOString() };
      await gravarInteiro(this.#arquivoDasChaves, `${JSON.stringify(todas, null, 2)}\n`);
      this.#abertas.set(id, chave);
      this.eventos.emit('mudou');
    });
  }

  apagarChave(id: string): Promise<void> {
    return this.#emOrdem(async () => {
      const { [id]: _, ...resto } = await this.#chaves();
      this.#abertas.delete(id);
      await gravarInteiro(this.#arquivoDasChaves, `${JSON.stringify(resto, null, 2)}\n`);
      this.eventos.emit('mudou');
    });
  }

  /* ---------- conexões ---------- */

  async ligada(id: string): Promise<boolean> {
    return !(await this.ler()).desligadas.includes(id);
  }

  /** Lembra como foi a última conversa com o serviço. `falha` null: respondeu bem. */
  async anotar(id: string, falha: { mensagem: string; limite: boolean } | null, sempre = false): Promise<void> {
    const nova = { situacao: falha ? (falha.limite ? 'no_limite' : 'com_erro') : 'funcionando', mensagem: falha?.mensagem ?? 'Respondeu bem.' } as const;
    await this.mudar((g) => {
      const velha = g.situacoes[id];
      if (!sempre && velha?.situacao === nova.situacao && velha.mensagem === nova.mensagem) return;
      g.situacoes[id] = { ...nova, quando: new Date().toISOString() };
    });
  }

  /**
   * Traz o que era guardado de outro jeito: o config.json da busca de imagens e a variável de ambiente.
   * A chave só sai do arquivo antigo depois de guardada no cofre.
   */
  async trazerAntigas(pastaDasImagens: string): Promise<void> {
    const arquivo = join(pastaDasImagens, 'config.json');
    const lido = await lerJson(arquivo).catch(() => null);
    if (typeof lido === 'object' && lido !== null) {
      const { pexelsChave, aceitarCompartilhaIgual, ...resto } = lido as Record<string, unknown>;
      if (aceitarCompartilhaIgual === true) await this.mudar((g) => (g.preferencias.aceitarCompartilhaIgual = true));
      const chave = typeof pexelsChave === 'string' ? pexelsChave.trim() : '';
      const serve = CONEXOES.find((c) => c.id === 'pexels')?.chave?.formato.test(chave) ?? false;
      if (serve && this.#cofre.disponivel) await this.guardarChave('pexels', chave);
      const ficou = chave && !(serve && this.#cofre.disponivel) ? { ...resto, pexelsChave } : resto;
      if (pexelsChave !== undefined || aceitarCompartilhaIgual !== undefined) await gravarInteiro(arquivo, `${JSON.stringify(ficou)}\n`);
    }
    if (!this.#cofre.disponivel) return;
    for (const { id } of CONEXOES) {
      const chave = this.doAmbiente(id);
      if (!chave || (await this.ler()).trouxeDoAmbiente.includes(id)) continue;
      if (!(await this.resumoDaChave(id))) await this.guardarChave(id, chave);
      await this.mudar((g) => g.trouxeDoAmbiente.push(id));
    }
  }

  #emOrdem<T>(fazer: () => Promise<T>): Promise<T> {
    const minha = this.#vez.then(fazer, fazer);
    this.#vez = minha.catch(() => {});
    return minha;
  }
}
