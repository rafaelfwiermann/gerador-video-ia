/** Roda um programa de fora sem passar por um terminal, com limite de tempo e cancelamento de verdade. */
import { spawn, spawnSync } from 'node:child_process';

export interface OpcoesDoProcesso {
  pasta: string;
  sinal?: AbortSignal | undefined;
  limiteMs?: number;
  ambiente?: NodeJS.ProcessEnv;
  /** Texto entregue na entrada do programa. */
  entrada?: string;
  /** Recebe cada pedaço da saída assim que ele chega. */
  aoVivo?: (pedaco: string) => void;
}

function encerrarComFilhos(pid: number): void {
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true });
  else {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      // já terminou
    }
  }
}

export function rodar(programa: string, args: string[], opcoes: OpcoesDoProcesso): Promise<{ saida: string; erros: string }> {
  const { pasta, sinal, limiteMs = 120_000, ambiente = process.env, entrada, aoVivo } = opcoes;
  return new Promise((pronto, falhou) => {
    sinal?.throwIfAborted();
    const p = spawn(programa, args, {
      cwd: pasta,
      env: ambiente,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      detached: process.platform !== 'win32',
    });
    // Quem não lê a entrada pode fechá-la antes da hora; o resultado do programa é que vale.
    p.stdin.on('error', () => {});
    p.stdin.end(entrada ?? '');
    let saida = '';
    let erros = '';
    let motivo: Error | null = null;
    // Sem isto, um acento cortado entre dois pedaços viraria lixo.
    p.stdout.setEncoding('utf8');
    p.stderr.setEncoding('utf8');
    const parar = (m: Error) => {
      motivo ??= m;
      if (p.pid !== undefined) encerrarComFilhos(p.pid);
    };
    const cancelar = () => parar(new DOMException('Cancelado', 'AbortError'));
    const relogio = setTimeout(() => parar(new Error(`Passou de ${limiteMs / 1000} segundos e foi interrompido.`)), limiteMs);
    sinal?.addEventListener('abort', cancelar, { once: true });
    p.stdout.on('data', (d: string) => {
      saida += d;
      aoVivo?.(d);
    });
    p.stderr.on('data', (d: string) => (erros = (erros + d).slice(-20_000)));
    p.on('error', (e) => (motivo ??= e));
    p.on('close', (codigo) => {
      clearTimeout(relogio);
      sinal?.removeEventListener('abort', cancelar);
      if (motivo) falhou(motivo);
      else if (codigo !== 0) falhou(Object.assign(new Error(`O programa terminou com erro ${codigo}.`), { saida, erros }));
      else pronto({ saida, erros });
    });
  });
}
