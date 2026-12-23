/**
 * Motor 3D de verdade: a pasta motor3d/, em Python, com a placa de vídeo.
 * O pedido só leva dados. Quem monta a cena é sempre motor3d/cena_pronta.py, em outro processo e atrás da
 * trava de motor3d/isolamento.py. Nada que venha do vídeo é executado.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { ErroDoPedido } from '../erros.ts';
import type { Formato } from '../modelo/esquema.ts';
import { rodar } from '../processo.ts';
import type { ContextoDoTrabalho, Motor3D } from './tipos.ts';

const DESENHAR = fileURLToPath(new URL('../../motor3d/desenhar.py', import.meta.url));
/** Onde `npm run motor3d` instala o Python do motor. Fica dentro do projeto e fora do Git. */
export const PASTA_DO_PYTHON = fileURLToPath(new URL('../../.cache/motor3d/', import.meta.url));

/** GERADOR_PYTHON troca o Python; ele precisa ter as peças de motor3d/requirements.txt. */
export const pythonDoMotor = (ambiente: NodeJS.ProcessEnv = process.env): string =>
  ambiente['GERADOR_PYTHON'] || (process.platform === 'win32' ? join(PASTA_DO_PYTHON, 'Scripts', 'python.exe') : join(PASTA_DO_PYTHON, 'bin', 'python'));

export const motorInstalado = (ambiente: NodeJS.ProcessEnv = process.env): boolean => existsSync(pythonDoMotor(ambiente));

/** `precisaMb`: memória livre da placa, com folga; o filme de teste usou cerca de 850 MB em 1280 de largura. */
export const QUALIDADES = {
  rascunho: { menorLado: 360, amostras: 2, precisaMb: 700 },
  normal: { menorLado: 720, amostras: 3, precisaMb: 1100 },
  alta: { menorLado: 1080, amostras: 5, precisaMb: 1400 },
};
export type Qualidade = keyof typeof QUALIDADES;

const PROPORCAO: Record<Formato, [number, number]> = { deitado: [16, 9], em_pe: [9, 16], quadrado: [1, 1] };

export function tamanhoDoDesenho(formato: Formato, qualidade: Qualidade): { largura: number; altura: number } {
  const [l, a] = PROPORCAO[formato];
  const k = QUALIDADES[qualidade].menorLado / Math.min(l, a);
  // O H.264 só aceita medidas pares.
  return { largura: Math.round((l * k) / 2) * 2, altura: Math.round((a * k) / 2) * 2 };
}

/** Só o que o Python e o FFmpeg precisam para abrir. Chaves e dados da pessoa não vão. */
const PRECISOS = ['SYSTEMROOT', 'WINDIR', 'PATH', 'TEMP', 'TMP', 'PATHEXT', 'HOME', 'DISPLAY', 'LD_LIBRARY_PATH'];
const ambienteDoMotor = (): NodeJS.ProcessEnv =>
  Object.fromEntries(Object.entries(process.env).filter(([nome]) => PRECISOS.includes(nome.toUpperCase())));

/** Memória livre da placa de vídeo, em MB. Sem o programa da NVIDIA não há como saber: segue em frente. */
async function memoriaLivre(ctx: ContextoDoTrabalho): Promise<number> {
  const pedido = ['--query-gpu=memory.free', '--format=csv,noheader,nounits'];
  const { saida } = await rodar('nvidia-smi', pedido, { pasta: ctx.pasta, sinal: ctx.sinal, limiteMs: 10_000 }).catch(() => ({ saida: '' }));
  ctx.sinal.throwIfAborted();
  return Number.parseInt(saida, 10) || Number.POSITIVE_INFINITY;
}

/** A placa é dividida com outros programas (vozes, jogos). Sem memória o desenho cairia no meio; esperar é melhor. */
export async function esperarPlaca(ctx: ContextoDoTrabalho, precisaMb: number, { medir = memoriaLivre, pausaMs = 10_000, vezes = 90 } = {}): Promise<void> {
  for (let n = 0; n < vezes; n++) {
    if ((await medir(ctx)) >= precisaMb) return;
    ctx.progresso(0, 'A placa de vídeo está ocupada: esperando memória livre');
    await esperar(pausaMs, null, { signal: ctx.sinal });
  }
  throw new ErroDoPedido('falhou', 'A placa de vídeo ficou ocupada por muito tempo, e a cena não foi desenhada.', 'Feche jogos ou outros programas que usam a placa e peça de novo.');
}

export function motor3d(qualidade: Qualidade): Motor3D {
  return {
    nome: `motor 3D (${qualidade})`,
    deMentira: false,
    async animar(pedido, ctx) {
      const { precisaMb, amostras } = QUALIDADES[qualidade];
      await esperarPlaca(ctx, precisaMb);
      const entrada = JSON.stringify({ pedido, amostras, ...tamanhoDoDesenho(pedido.formato, qualidade) });
      const aoVivo = (pedaco: string) => {
        const [, feito, total] = [...pedaco.matchAll(/QUADRO (\d+) (\d+)/g)].at(-1) ?? [];
        if (feito && total) ctx.progresso(Number(feito) / Number(total), `Desenhando: quadro ${feito} de ${total}`);
      };
      const limiteMs = 60_000 + pedido.duracao * 60_000;
      await rodar(pythonDoMotor(), ['-I', '-B', DESENHAR], { pasta: ctx.pasta, sinal: ctx.sinal, limiteMs, ambiente: ambienteDoMotor(), entrada, aoVivo }).catch((erro: Error & { erros?: string }) => {
        ctx.sinal.throwIfAborted();
        const recusado = /ERRO: (.+)/.exec(erro.erros ?? '')?.[1];
        if (recusado) throw new ErroDoPedido('invalido', `O motor 3D recusou a cena: ${recusado.trim()}.`, 'Mostre este aviso à IA: é um defeito do programa, não do vídeo.');
        const ultima = erro.erros?.trim().split('\n').at(-1) ?? '';
        throw new Error(`O motor 3D não conseguiu desenhar a cena. ${ultima || erro.message}`);
      });
      return { arquivo: join(ctx.pasta, 'bloco.mp4'), duracao: pedido.quadros / pedido.quadrosPorSegundo };
    },
  };
}
