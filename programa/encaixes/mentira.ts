/** Peças de mentira: rápidas, sem modelo de IA e sem internet. Servem para testar o resto do programa. */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import { impressao } from '../modelo/impressao.ts';
import { estimar } from '../modelo/palavras.ts';
import { rodar } from '../processo.ts';
import { onda, wav } from '../som.ts';
import type { BuscaDeImagens, Escritor, Fotografo, MedidorDePalavras, Motor3D, MotorDeVoz } from './tipos.ts';

const VOZES = [
  { id: 'calma', nome: 'Voz de teste calma', jeito: 'só um apito grave', tom: 150 },
  { id: 'animada', nome: 'Voz de teste animada', jeito: 'só um apito agudo', tom: 260 },
];

/** Repete o tema em frases prontas até dar a duração. */
export const escritorDeMentira: Escritor = {
  nome: 'escritor de teste',
  deMentira: true,
  async escrever({ tema, tipo, palavras, mudar }) {
    const quantas = Math.max(1, Math.round(palavras / 10));
    const titulo = `${mudar ?? 'Teste'}: ${tema}`.slice(0, 100);
    const texto = (n: number) => `Esta é a cena número ${n + 1} sobre o tema pedido hoje.`;
    const cenas = Array.from({ length: quantas }, (_, n) => ({ titulo: `Cena ${n + 1}`, falas: [{ quem: 'narrador', texto: texto(n), jeito: 'calmo' }] }));
    if (tipo === 'imagens_reais') {
      return { titulo, cenas: cenas.map((c, n) => ({ ...c, foto: `${tema} ${n}`.slice(0, 120), textoNaTela: n % 2 ? null : { papel: 'frase' as const, texto: 'O tema', palavra: 'tema' } })) };
    }
    const lia = { nome: 'Lia', roupa: 'vestido', cor: '#b5532a', jeito: 'curiosa', aparencia: 'menina de tranças' };
    return {
      titulo,
      personagens: [lia],
      cenas: cenas.map((c, n) => ({
        ...c,
        falas: n % 2 ? [{ quem: 'Lia', texto: texto(n), jeito: 'rindo' }] : c.falas,
        lugar: 'vila' as const,
        hora: 'manha' as const,
        clima: 'limpo' as const,
        sino: 'nao' as const,
        acoes: [{ quem: 'Lia', faz: 'acena' as const, objeto: null, para: '', expressao: 'feliz' as const, palavra: 'cena' }],
        camera: { plano: 'medio' as const, movimento: 'parada' as const },
      })),
    };
  },
};

export const vozDeMentira: MotorDeVoz = {
  nome: 'voz de teste',
  deMentira: true,
  vozes: async () => VOZES.map(({ id, nome, jeito }) => ({ id, nome, jeito })),
  async gravar({ texto, voz, velocidade }, ctx) {
    const tom = VOZES.find((v) => v.id === voz)?.tom ?? 200;
    const { palavras, duracao } = estimar(texto, velocidade);
    const arquivo = join(ctx.pasta, 'fala.wav');
    // Um apito por palavra: dá para ouvir se a imagem caiu na palavra certa.
    await writeFile(
      arquivo,
      wav(
        onda(duracao, (t) => {
          const i = palavras.findIndex((p) => t >= p.inicio && t < p.fim - 0.03);
          return i < 0 ? 0 : 0.25 * Math.sin(2 * Math.PI * (tom + (i % 4) * 20) * t);
        }),
      ),
    );
    return { arquivo };
  },
};

export const palavrasDeMentira: MedidorDePalavras = {
  nome: 'tempos de teste',
  deMentira: true,
  async medir({ texto, duracao }) {
    const e = estimar(texto);
    const k = duracao / e.duracao;
    return e.palavras.map((p) => ({ texto: p.texto, inicio: p.inicio * k, fim: p.fim * k }));
  },
};

/** PNG simples feito em código: um céu em degradê com um círculo. */
function desenhar(semente: string, largura: number, altura: number): Buffer {
  const cor = (n: number) => Number.parseInt(semente.slice(n, n + 2), 16);
  const linhas = Buffer.alloc((largura * 3 + 1) * altura);
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const p = y * (largura * 3 + 1) + 1 + x * 3;
      const sol = Math.hypot(x - largura * 0.7, y - altura * 0.35) < altura * 0.14;
      for (let c = 0; c < 3; c++) linhas[p + c] = sol ? 235 : Math.round(cor(c * 2) * (0.35 + (0.5 * y) / altura));
    }
  }
  const pedaco = (tipo: string, dados: Buffer) => {
    const corpo = Buffer.concat([Buffer.from(tipo, 'latin1'), dados]);
    const saida = Buffer.alloc(corpo.length + 8);
    saida.writeUInt32BE(dados.length, 0);
    corpo.copy(saida, 4);
    saida.writeUInt32BE(crc32(corpo), corpo.length + 4);
    return saida;
  };
  const cabecalho = Buffer.alloc(13);
  cabecalho.writeUInt32BE(largura, 0);
  cabecalho.writeUInt32BE(altura, 4);
  cabecalho.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pedaco('IHDR', cabecalho),
    pedaco('IDAT', deflateSync(linhas)),
    pedaco('IEND', Buffer.alloc(0)),
  ]);
}

export const imagensDeMentira: BuscaDeImagens = {
  nome: 'imagens de teste',
  deMentira: true,
  buscar: async ({ texto, quantos }) =>
    Array.from({ length: Math.min(quantos, 6) }, (_, i) => ({
      ref: impressao([texto, i]),
      titulo: `${texto} (desenho de teste ${i + 1})`,
      largura: 640,
      altura: 360,
      miniatura: null,
      licenca: { nome: 'Feita pelo programa', uso: 'proprio', autor: 'gerador de teste', fonte: 'teste', pagina: null, url: null },
    })),
  async baixar(imagem, ctx) {
    const arquivo = join(ctx.pasta, 'imagem.png');
    await writeFile(arquivo, desenhar(imagem.ref, imagem.largura, imagem.altura));
    return { arquivo };
  },
};

export const quadrosDeMentira: Fotografo = {
  nome: 'quadros de teste',
  deMentira: true,
  async fotografar({ instantes }, ctx) {
    const quadros = await Promise.all(
      instantes.map(async (t, i) => {
        const arquivo = join(ctx.pasta, `quadro-${i}.png`);
        await writeFile(arquivo, desenhar(impressao(t), 64, 36));
        return arquivo;
      }),
    );
    return { quadros, folhas: quadros.slice(0, 1) };
  },
  conferir: async () => [],
};

/** Vídeo de blocos coloridos. Cada ação acende um quadrado no instante da palavra. Precisa do FFmpeg. */
export const motor3dDeMentira: Motor3D = {
  nome: 'desenho de teste',
  deMentira: true,
  async animar({ largura, altura, quadros, quadrosPorSegundo, duracao, acoes, camera }, ctx) {
    const cores = ['0xffd95e', '0xff8a5c', '0x8fd3a8', '0x9db8ff', '0xf4efe0'];
    const lado = Math.round(Math.min(largura, altura) / 7);
    const caixa = (x: number, y: number, l: number, a: number, cor: string, quando = '') =>
      `drawbox=x=${Math.round(x)}:y=${Math.round(y)}:w=${Math.round(l)}:h=${Math.round(a)}:color=${cor}:t=fill${quando}`;
    const filtros = [
      caixa(0, altura * 0.66, largura, altura * 0.34, '0xdfe8ee'),
      ...camera.map((c, i) => caixa(0, 0, largura, altura, `${cores[i % 5]}@0.10`, `:enable='gte(t,${c.entra})'`)),
      ...acoes.map((a, i) =>
        caixa(
          largura * 0.08 + (i % 5) * lado * 1.25,
          altura * 0.62 - lado * (1 + Math.floor(i / 5) * 1.2),
          lado,
          lado,
          cores[i % 5] ?? 'white',
          `:enable='between(t,${a.entra},${a.sai ?? duracao})'`,
        ),
      ),
    ];
    const args = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi'];
    args.push('-i', `color=c=0x35506b:s=${largura}x${altura}:r=${quadrosPorSegundo}`, '-vf', filtros.join(','));
    args.push('-frames:v', String(quadros), '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-threads', '2');
    ctx.progresso(0.1, 'Desenhando os blocos de teste');
    await rodar('ffmpeg', [...args, 'bloco.mp4'], { pasta: ctx.pasta, sinal: ctx.sinal });
    return { arquivo: join(ctx.pasta, 'bloco.mp4'), duracao: quadros / quadrosPorSegundo };
  },
};
