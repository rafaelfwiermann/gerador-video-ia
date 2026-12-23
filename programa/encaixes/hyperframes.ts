/** Ligação com o HyperFrames 0.10.63: tira quadros e mede problemas visuais, com o chrome-headless-shell. */
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import * as z from 'zod';
import { navegadorDeDesenho } from '../chrome.ts';
import { gravarInteiro } from '../guarda/arquivos.ts';
import { rodar } from '../processo.ts';
import type { ContextoDoTrabalho, Fotografo, ProblemaVisual } from './tipos.ts';

const raizDoMotor = dirname(createRequire(import.meta.url).resolve('hyperframes/package.json'));
export const COMANDO_DO_MOTOR = join(raizDoMotor, 'bin', 'hyperframes.mjs');
export const ARQUIVOS_DA_PREVIA = {
  'runtime.js': join(raizDoMotor, 'dist', 'hyperframe.runtime.iife.js'),
  'player.js': join(raizDoMotor, 'dist', 'hyperframes-player.global.js'),
};

const Fotos = z.object({ ok: z.literal(true), frames: z.array(z.object({ path: z.string() })), contactSheets: z.array(z.string()).default([]) });
const Achado = z.object({
  code: z.string(),
  severity: z.string(),
  message: z.string(),
  selector: z.string().nullish(),
  time: z.number().nullish(),
});
const Conferencia = z.object({
  runtime: z.object({ findings: z.array(Achado) }),
  layout: z.object({ findings: z.array(Achado) }),
  contrast: z.object({ findings: z.array(Achado) }),
});

/** Estatísticas, avisos de versão, instalações e o navegador de reserva ficam sempre desligados. */
export const ambienteDoMotor = (casa: string): NodeJS.ProcessEnv => ({
  ...process.env,
  DO_NOT_TRACK: '1',
  HYPERFRAMES_NO_TELEMETRY: '1',
  HYPERFRAMES_NO_UPDATE_CHECK: '1',
  HYPERFRAMES_SKIP_SKILLS: '1',
  HYPERFRAMES_NO_AUTO_INSTALL: '1',
  HYPERFRAMES_NO_OPTIONAL_INSTALL: '1',
  HYPERFRAMES_NO_WARM_CHECK: '1',
  HYPERFRAMES_CONFIG_DIR: join(casa, 'ajustes'),
  HYPERFRAMES_CACHE_DIR: join(casa, 'cache'),
  // Outros nomes que o motor também lê: só vale o navegador que este programa escolher.
  HYPERFRAMES_BROWSER_PATH: undefined,
  PRODUCER_HEADLESS_SHELL_PATH: undefined,
  PUPPETEER_EXECUTABLE_PATH: undefined,
  CI: undefined,
  NODE_OPTIONS: undefined,
});

/** O ambiente com o navegador de desenho, pronto para chamar o motor. */
export async function prepararMotor(casa: string): Promise<NodeJS.ProcessEnv> {
  // Sem isto, ele copia para cá a configuração de outro uso do HyperFrames neste computador.
  const ajustes = join(casa, 'ajustes', 'config.json');
  if (!existsSync(ajustes)) await gravarInteiro(ajustes, '{"telemetryEnabled":false}\n');
  return { ...ambienteDoMotor(casa), HYPERFRAMES_BROWSER_PATH: navegadorDeDesenho() };
}

/** `casa`: pasta do próprio programa para os ajustes e o cache do HyperFrames. Nada vai para a pasta do usuário. */
export function hyperframes(casa: string): Fotografo {
  async function chamar(args: string[], ctx: ContextoDoTrabalho): Promise<unknown> {
    const ambiente = await prepararMotor(casa);
    const opcoes = { pasta: ctx.pasta, sinal: ctx.sinal, limiteMs: 150_000, ambiente };
    const { saida } = await rodar(process.execPath, [COMANDO_DO_MOTOR, ...args, '--json', '--no-browser-gpu'], opcoes).catch((erro: Error & { saida?: string; erros?: string }) => {
      // O conferidor sai com erro quando acha problemas; a resposta dele continua valendo.
      if (erro.saida?.includes('"layout"')) return { saida: erro.saida };
      const detalhe = erro.saida?.match(/"message": "([^"]+)/)?.[1] ?? erro.erros?.trim().split('\n').at(-1) ?? '';
      throw new Error(`O HyperFrames não conseguiu desenhar o vídeo. ${erro.message} ${detalhe}`.trim());
    });
    return JSON.parse(saida.slice(saida.indexOf('{'), saida.lastIndexOf('}') + 1)) as unknown;
  }

  /** JPG de até 1280 pontos: leve para mostrar e para a IA olhar. Sem o FFmpeg, fica o PNG original. */
  async function aliviar(png: string, ctx: ContextoDoTrabalho): Promise<string> {
    const jpg = png.replace(/\.png$/, '.jpg');
    const escala = "scale='if(gte(iw,ih),min(1280,iw),-2)':'if(gte(iw,ih),-2,min(1280,ih))'";
    try {
      await rodar('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', png, '-vf', escala, '-q:v', '3', jpg], { pasta: ctx.pasta, sinal: ctx.sinal });
      return existsSync(jpg) ? jpg : png;
    } catch (erro) {
      ctx.sinal.throwIfAborted();
      if ((erro as NodeJS.ErrnoException).code !== 'ENOENT') throw erro;
      return png;
    }
  }

  return {
    nome: 'HyperFrames 0.10.63',
    deMentira: false,
    async fotografar({ montagem, instantes }, ctx) {
      const saida = join(ctx.pasta, 'fotos');
      const at = instantes.map((t) => t.toFixed(3)).join(',');
      const bruto = await chamar(['snapshot', montagem, '--at', at, '--no-end', '-o', saida], ctx);
      const { frames, contactSheets } = Fotos.parse(bruto);
      if (frames.length !== instantes.length) throw new Error(`Pedi ${instantes.length} quadro(s) e vieram ${frames.length}.`);
      const folhas = instantes.length > 1 ? contactSheets : [];
      const quadros = folhas.length ? frames.map((f) => f.path) : await Promise.all(frames.map((f) => aliviar(f.path, ctx)));
      for (const f of [...quadros, ...folhas]) if ((await stat(f)).size === 0) throw new Error('Um quadro veio vazio.');
      return { quadros, folhas };
    },
    async conferir({ montagem, instantes }, ctx) {
      const at = instantes.map((t) => t.toFixed(3)).join(',');
      const bruto = await chamar(['check', montagem, '--at', at, '--no-cache', '--no-craft'], ctx);
      const { runtime, layout, contrast } = Conferencia.parse(bruto);
      return [...runtime.findings, ...layout.findings, ...contrast.findings]
        .filter((a) => a.severity !== 'info')
        .map((a): ProblemaVisual => ({ codigo: a.code, texto: a.message, seletor: a.selector ?? null, instante: a.time ?? null }));
    },
  };
}

export const lerImagem = async (caminho: string) => ({
  tipo: caminho.endsWith('.png') ? ('image/png' as const) : ('image/jpeg' as const),
  bytes: await readFile(caminho),
});
