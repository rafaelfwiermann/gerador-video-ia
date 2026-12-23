/** Trabalhos demorados. Rodam fora do pedido, para a tela e a IA nunca ficarem esperando presas. */
import { EventEmitter } from 'node:events';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { ErroDoPedido } from './erros.ts';
import type { ContextoDoTrabalho } from './encaixes/tipos.ts';
import { novoId } from './guarda/ids.ts';

export type EstadoDoTrabalho = 'esperando' | 'fazendo' | 'pronto' | 'falhou' | 'cancelado';
/** pesada: voz, 3D e MP4, um por vez. leve: fotos da prévia. */
export type Faixa = 'pesada' | 'leve';

export interface Trabalho {
  id: string;
  video: string;
  tipo: string;
  estado: EstadoDoTrabalho;
  progresso: number;
  texto: string;
  resultado: Record<string, unknown> | null;
  erro: string | null;
}
interface Interno {
  dados: Trabalho;
  faixa: Faixa;
  cobre: ReadonlySet<string>;
  controle: AbortController;
  fazer: (ctx: ContextoDoTrabalho) => Promise<Record<string, unknown>>;
  fim: PromiseWithResolvers<Trabalho>;
}

const VAGAS: Record<Faixa, number> = { pesada: 1, leve: 2 };
const LEMBRAR = 200;

/** Uma voz ou um desenho, pela impressão do pedido. Quem fica pronto sai da lista. */
export interface PecaEmObra {
  estado: 'fazendo' | 'falhou';
  erro: string | null;
  comecou: number;
}

export class Fila {
  readonly pecas = new Map<string, PecaEmObra>();
  /** Segundos de máquina para cada segundo de vídeo. Começa com o medido nos testes e se acerta com o uso. */
  readonly ritmo = { voz: 1, desenho: 2 };
  readonly eventos = new EventEmitter<{ mudou: [Trabalho] }>();
  readonly #todos = new Map<string, Interno>();
  readonly #pastaBase: string;
  readonly #rodando: Record<Faixa, number> = { pesada: 0, leve: 0 };

  /** `pastaBase`: onde ficam as pastas provisórias. No mesmo disco dos vídeos, nada precisa ser copiado. */
  constructor(pastaBase = tmpdir()) {
    this.#pastaBase = pastaBase;
  }

  /** `cobre`: impressão de cada pedido que este trabalho atende; ver quemFaz. */
  adicionar(pedido: { video: string; tipo: string; faixa: Faixa; cobre?: string[] }, fazer: Interno['fazer']): Trabalho {
    const dados: Trabalho = {
      id: novoId('trabalho'),
      video: pedido.video,
      tipo: pedido.tipo,
      estado: 'esperando',
      progresso: 0,
      texto: 'Na fila',
      resultado: null,
      erro: null,
    };
    const t: Interno = { dados, faixa: pedido.faixa, cobre: new Set(pedido.cobre), controle: new AbortController(), fazer, fim: Promise.withResolvers() };
    this.#todos.set(dados.id, t);
    this.#esquecerAntigos();
    this.#avisar(t);
    this.#puxar(pedido.faixa);
    return { ...dados };
  }

  ver(id: string): Trabalho {
    return { ...this.#achar(id).dados };
  }

  listar(video?: string): Trabalho[] {
    return [...this.#todos.values()].filter((t) => !video || t.dados.video === video).map((t) => ({ ...t.dados }));
  }

  /** O trabalho em andamento que já vai atender todos estes pedidos. */
  quemFaz(video: string, tipo: string, pedidos: string[] = []): Trabalho | undefined {
    const achado = [...this.#todos.values()].find(
      ({ dados: d, cobre }) => d.video === video && d.tipo === tipo && (d.estado === 'esperando' || d.estado === 'fazendo') && pedidos.every((p) => cobre.has(p)),
    );
    return achado && { ...achado.dados };
  }

  /** Faz uma peça anotando como ela vai. `duracao`, se já se sabe, é a dela no vídeo, em segundos. */
  async peca<T extends { duracao: number }>(tipo: 'voz' | 'desenho', pedido: string, sinal: AbortSignal, fazer: () => Promise<T>): Promise<T> {
    const comecou = Date.now();
    this.pecas.set(pedido, { estado: 'fazendo', erro: null, comecou });
    try {
      const feita = await fazer();
      this.pecas.delete(pedido);
      const medido = (Date.now() - comecou) / 1000 / Math.max(feita.duracao, 0.1);
      this.ritmo[tipo] = (this.ritmo[tipo] + medido) / 2;
      return feita;
    } catch (erro) {
      if (sinal.aborted) this.pecas.delete(pedido);
      else this.pecas.set(pedido, { estado: 'falhou', erro: erro instanceof Error ? erro.message : String(erro), comecou });
      throw erro;
    }
  }

  /** Espera terminar, mas no máximo `ms`. Devolve o estado do momento. */
  async esperar(id: string, ms: number): Promise<Trabalho> {
    const t = this.#achar(id);
    const relogio = new AbortController();
    await Promise.race([t.fim.promise, esperar(ms, null, { signal: relogio.signal, ref: false }).catch(() => null)]);
    relogio.abort();
    return { ...t.dados };
  }

  cancelar(id: string): Trabalho {
    const t = this.#achar(id);
    if (t.dados.estado === 'esperando') this.#terminar(t, { estado: 'cancelado', texto: 'Cancelado' });
    t.controle.abort();
    return { ...t.dados };
  }

  async encerrar(): Promise<void> {
    const vivos = [...this.#todos.values()].filter((t) => t.dados.estado === 'esperando' || t.dados.estado === 'fazendo');
    for (const t of vivos) this.cancelar(t.dados.id);
    await Promise.all(vivos.map((t) => t.fim.promise));
  }

  #achar(id: string): Interno {
    const t = this.#todos.get(id);
    if (t) return t;
    throw new ErroDoPedido(
      'nao_encontrado',
      'Este trabalho não existe mais. Se o programa foi desligado, o que estava na fila se perdeu.',
      'Peça a geração de novo; o que já tinha ficado pronto é aproveitado.',
    );
  }

  #avisar(t: Interno): void {
    this.eventos.emit('mudou', { ...t.dados });
  }

  #terminar(t: Interno, fim: Partial<Trabalho>): void {
    Object.assign(t.dados, fim);
    this.#avisar(t);
    t.fim.resolve({ ...t.dados });
  }

  #puxar(faixa: Faixa): void {
    for (const t of this.#todos.values()) {
      if (this.#rodando[faixa] >= VAGAS[faixa]) return;
      if (t.faixa === faixa && t.dados.estado === 'esperando') void this.#rodar(t);
    }
  }

  async #rodar(t: Interno): Promise<void> {
    this.#rodando[t.faixa]++;
    Object.assign(t.dados, { estado: 'fazendo', texto: 'Começando' });
    this.#avisar(t);
    let pasta: string | null = null;
    let fim: Partial<Trabalho>;
    try {
      await mkdir(this.#pastaBase, { recursive: true });
      pasta = await mkdtemp(join(this.#pastaBase, 'trabalho-'));
      const progresso = (fracao: number, texto: string) => {
        Object.assign(t.dados, { progresso: Math.max(0, Math.min(1, fracao)), texto });
        this.#avisar(t);
      };
      const resultado = await t.fazer({ pasta, sinal: t.controle.signal, progresso });
      fim = { estado: 'pronto', progresso: 1, texto: 'Pronto', resultado };
    } catch (erro) {
      if (t.controle.signal.aborted) fim = { estado: 'cancelado', texto: 'Cancelado' };
      else {
        const mensagem = erro instanceof ErroDoPedido ? `${erro.message} ${erro.proximo}` : erro instanceof Error ? erro.message : String(erro);
        console.error(`[fila] ${t.dados.tipo}:`, erro);
        fim = { estado: 'falhou', texto: 'Falhou', erro: mensagem };
      }
    }
    if (pasta) await rm(pasta, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
    this.#rodando[t.faixa]--;
    this.#terminar(t, fim);
    this.#puxar(t.faixa);
  }

  #esquecerAntigos(): void {
    for (const [id, t] of this.#todos) {
      if (this.#todos.size <= LEMBRAR) return;
      if (t.dados.estado !== 'esperando' && t.dados.estado !== 'fazendo') this.#todos.delete(id);
    }
  }
}
