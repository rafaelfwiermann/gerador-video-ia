import { copyFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as z from 'zod';
import { arquivoDoSom } from '../exemplos/sons.ts';
import { EXEMPLOS, type Exemplo } from '../exemplos/videos.ts';
import { copiarParaMidia } from '../guarda/midias.ts';
import { Cena, type Licenca, type Midia } from '../modelo/esquema.ts';
import { duracaoDoWav } from '../som.ts';
import { respostaDoVideo } from './comum.ts';
import { operacao } from './tipos.ts';

const FOTOS = fileURLToPath(new URL('../exemplos/imagens/', import.meta.url));
const NOSSA: Licenca = { nome: 'Feito pelo programa', uso: 'proprio', autor: 'Gerador de vídeo', fonte: 'código do programa', pagina: null, url: null };

async function guardarMidias(pasta: string, exemplo: Exemplo): Promise<Midia[]> {
  const sons = exemplo.sons.map(async (nome): Promise<Midia> => {
    const bytes = arquivoDoSom(nome);
    const origem = join(pasta, 'entrada', `${nome}.wav`);
    await writeFile(origem, bytes);
    return { id: nome, nome: `Som: ${nome}`, licenca: NOSSA, duracao: duracaoDoWav(bytes), ...(await copiarParaMidia(pasta, origem)) };
  });
  const fotos = exemplo.fotos.map(async ({ id, arquivo, nome, autor, pagina }): Promise<Midia> => {
    const origem = join(pasta, 'entrada', arquivo);
    await copyFile(join(FOTOS, arquivo), origem);
    const licenca: Licenca = { nome: 'CC0 (uso livre)', uso: 'livre', autor, fonte: 'StockSnap', pagina, url: 'https://creativecommons.org/publicdomain/zero/1.0/' };
    return { id, nome, licenca, duracao: null, ...(await copiarParaMidia(pasta, origem)) };
  });
  return Promise.all([...sons, ...fotos]);
}

export const operacoesDeExemplo = [
  operacao({
    quem: 'todos',
    so_leitura: false,
    nome: 'criar_exemplo',
    titulo: 'Criar um vídeo de exemplo',
    descricao: 'Cria um vídeo pronto para mexer: "sino_da_padaria" (história animada) ou "de_onde_vem_a_chuva" (imagens reais).',
    entrada: z.strictObject({ qual: z.enum(['sino_da_padaria', 'de_onde_vem_a_chuva']) }),
    async fazer(ctx, { qual }) {
      const exemplo = EXEMPLOS[qual];
      const { id } = await ctx.guarda.criar(exemplo.video, ctx.autor);
      const midias = await guardarMidias(ctx.guarda.pasta(id), exemplo);
      const video = await ctx.guarda.alterar(id, { versaoLida: 1, autor: ctx.autor, descricao: 'Montou o exemplo' }, (v) => {
        v.midias = midias;
        v.musica.midia = exemplo.musica;
        v.cenas = exemplo.cenas.map((c) => Cena.parse(c));
      });
      return respostaDoVideo(ctx, video);
    },
  }),
];
