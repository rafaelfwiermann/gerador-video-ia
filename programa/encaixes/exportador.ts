/** MP4 final pelo HyperFrames, com o chrome-headless-shell. Desenha, acerta o volume e confere antes de entregar. */
import { rename } from 'node:fs/promises';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import * as z from 'zod';
import { QUADROS_POR_SEGUNDO } from '../modelo/esquema.ts';
import { rodar } from '../processo.ts';
import { COMANDO_DO_MOTOR, prepararMotor } from './hyperframes.ts';
import type { ContextoDoTrabalho, Exportador, PedidoDeMp4 } from './tipos.ts';

/** Volume médio e pico que as plataformas costumam usar (pesquisa/03-audio-e-legendas.md). */
const ALVO_LUFS = -14;
/** Um pouco abaixo de −1 dB: a compressão do som ainda sobe o pico. */
const PICO = 0.8;

const Ficha = z.object({
  streams: z.array(
    z.object({
      codec_type: z.string(),
      codec_name: z.string(),
      width: z.number().optional(),
      height: z.number().optional(),
      pix_fmt: z.string().optional(),
      nb_read_packets: z.string().optional(),
    }),
  ),
});

/** Compara o arquivo com o que foi pedido. Devolve o que está errado, em português. */
export function defeitosDoMp4(ficha: z.infer<typeof Ficha>, pedido: Pick<PedidoDeMp4, 'largura' | 'altura' | 'quadros' | 'temSom'>): string[] {
  const video = ficha.streams.find((s) => s.codec_type === 'video');
  const som = ficha.streams.find((s) => s.codec_type === 'audio');
  if (!video) return ['não tem imagem'];
  const erros: string[] = [];
  if (video.codec_name !== 'h264' || video.pix_fmt !== 'yuv420p') erros.push(`está em um formato que alguns aparelhos não abrem (${video.codec_name}, ${video.pix_fmt})`);
  if (video.width !== pedido.largura || video.height !== pedido.altura) erros.push(`tem ${video.width}x${video.height}, e não ${pedido.largura}x${pedido.altura}`);
  if (Number(video.nb_read_packets) !== pedido.quadros) erros.push(`tem ${video.nb_read_packets} quadros, e não ${pedido.quadros}`);
  if (pedido.temSom && !som) erros.push('ficou sem som');
  return erros;
}

/** Quantos decibéis subir ou baixar para chegar ao alvo. Vídeo quase mudo fica como está: subir traria só ruído. */
export function ganhoPara(relatorio: string): number | null {
  const medido = Number(/Integrated loudness:\s+I:\s+(-?[\d.]+) LUFS/.exec(relatorio)?.[1]);
  if (!Number.isFinite(medido) || medido < -50) return null;
  return Math.round((ALVO_LUFS - medido) * 100) / 100;
}

export function exportadorHyperframes(casa: string): Exportador {
  const ffmpeg = (args: string[], ctx: ContextoDoTrabalho) =>
    rodar('ffmpeg', ['-hide_banner', '-y', ...args], { pasta: ctx.pasta, sinal: ctx.sinal, limiteMs: 600_000 });

  async function desenhar({ montagem, quadros }: PedidoDeMp4, ctx: ContextoDoTrabalho): Promise<string> {
    const bruto = join(ctx.pasta, 'bruto.mp4');
    const ambiente = {
      ...(await prepararMotor(casa)),
      HYPERFRAMES_EXTRACT_CACHE_DIR: join(ctx.pasta, 'quadros'),
      // A fila do programa já faz um de cada vez; a trava do motor ficaria na pasta do usuário.
      HYPERFRAMES_RENDER_LOCK: 'off',
    };
    const args = ['render', montagem, '-o', bruto, '--quality', 'looks', '--sdr', '--keyframe-interval', '2'];
    args.push('--no-best-effort', '--refuse-outside-files', '--no-browser-gpu');
    const aoVivo = (pedaco: string) => {
      const porcento = [...stripVTControlCharacters(pedaco).matchAll(/(\d{1,3})%/g)].at(-1)?.[1];
      if (porcento) ctx.progresso(Math.min(0.9, Number(porcento) / 110), `Gerando o MP4: ${porcento}%`);
    };
    const limiteMs = 600_000 + (quadros / QUADROS_POR_SEGUNDO) * 60_000;
    ctx.progresso(0.01, 'Preparando o MP4');
    await rodar(process.execPath, [COMANDO_DO_MOTOR, ...args], { pasta: ctx.pasta, sinal: ctx.sinal, limiteMs, ambiente, aoVivo }).catch((erro: Error & { saida?: string; erros?: string }) => {
      ctx.sinal.throwIfAborted();
      const fim = stripVTControlCharacters(`${erro.saida ?? ''}\n${erro.erros ?? ''}`).trim().split('\n').slice(-4).join(' ').slice(0, 500);
      throw new Error(`O HyperFrames não conseguiu gerar o MP4. ${erro.message} ${fim}`.trim());
    });
    return bruto;
  }

  /** A imagem é copiada sem mexer; só o som é refeito. */
  async function acertarVolume(bruto: string, ctx: ContextoDoTrabalho): Promise<string> {
    ctx.progresso(0.92, 'Acertando o volume');
    const { erros } = await ffmpeg(['-nostats', '-i', bruto, '-map', '0:a:0', '-af', 'ebur128', '-f', 'null', '-'], ctx);
    const ganho = ganhoPara(erros);
    if (ganho === null) return bruto;
    const pronto = join(ctx.pasta, 'pronto.mp4');
    const filtro = `volume=${ganho}dB,alimiter=limit=${PICO}:level=false`;
    await ffmpeg(['-loglevel', 'error', '-i', bruto, '-map', '0:v:0', '-map', '0:a:0', '-c:v', 'copy', '-af', filtro, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', pronto], ctx);
    return pronto;
  }

  return {
    nome: 'HyperFrames 0.10.63',
    deMentira: false,
    async exportar(pedido, ctx) {
      const bruto = await desenhar(pedido, ctx);
      const pronto = pedido.temSom ? await acertarVolume(bruto, ctx) : bruto;
      ctx.progresso(0.96, 'Conferindo o arquivo');
      const campos = 'stream=codec_type,codec_name,width,height,pix_fmt,nb_read_packets';
      const { saida } = await rodar('ffprobe', ['-v', 'error', '-count_packets', '-show_entries', campos, '-of', 'json', pronto], { pasta: ctx.pasta, sinal: ctx.sinal });
      const defeitos = defeitosDoMp4(Ficha.parse(JSON.parse(saida)), pedido);
      if (defeitos.length) throw new Error(`O MP4 saiu com defeito e não foi entregue: ${defeitos.join('; ')}.`);
      const arquivo = join(ctx.pasta, 'final.mp4');
      await rename(pronto, arquivo);
      return { arquivo };
    },
  };
}
