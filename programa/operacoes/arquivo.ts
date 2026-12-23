/** Copiar um vídeo, trazer da lixeira e baixar a legenda e os créditos. */
import * as z from 'zod';
import { creditosDoVideo } from '../encaixes/imagens.ts';
import { legendas } from '../modelo/legenda.ts';
import { midiasUsadas } from '../modelo/percorrer.ts';
import { linhaDoTempo } from '../modelo/tempo.ts';
import { DoVideo, respostaDoVideo } from './comum.ts';
import { operacao } from './tipos.ts';

const leitura = { quem: 'todos', so_leitura: true } as const;
const mudanca = { quem: 'todos', so_leitura: false } as const;

/** 00:01:02,345 no SRT e 00:01:02.345 no VTT. */
function relogio(segundos: number, virgula: string): string {
  const ms = Math.max(0, Math.round(segundos * 1000));
  const dois = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return `${dois(ms / 3_600_000)}:${dois((ms / 60_000) % 60)}:${dois((ms / 1000) % 60)}${virgula}${String(ms % 1000).padStart(3, '0')}`;
}

export const operacoesDeArquivo = [
  operacao({
    ...mudanca,
    nome: 'copiar_video',
    titulo: 'Copiar um vídeo',
    descricao: 'Faz outro vídeo igual, com as mesmas fotos, vozes e desenhos. O original não muda. A cópia começa sem histórico e sem aprovação.',
    entrada: z.strictObject({ ...DoVideo, titulo: z.string().trim().min(1).max(200).optional() }),
    async fazer(ctx, { video: id, titulo }) {
      return respostaDoVideo(ctx, await ctx.guarda.copiar(id, titulo ?? null, ctx.autor), { copiadoDe: id });
    },
  }),
  operacao({
    ...leitura,
    nome: 'listar_lixeira',
    titulo: 'Ver a lixeira',
    descricao: 'Mostra os vídeos apagados, do mais novo para o mais antigo. Nada na lixeira é apagado sozinho.',
    entrada: z.strictObject({}),
    async fazer(ctx) {
      const videos = await ctx.guarda.listarLixeira();
      return { dados: { videos }, proximo: videos.length ? 'Use recuperar_video com o "item" escolhido.' : 'A lixeira está vazia.' };
    },
  }),
  operacao({
    ...mudanca,
    nome: 'recuperar_video',
    titulo: 'Trazer um vídeo da lixeira',
    descricao: 'Devolve um vídeo apagado para a lista, com o histórico e as aprovações que ele tinha.',
    entrada: z.strictObject({ item: z.string().min(1).max(80).describe('o "item" de listar_lixeira') }),
    async fazer(ctx, { item }) {
      return respostaDoVideo(ctx, await ctx.guarda.recuperar(item, ctx.autor));
    },
  }),
  operacao({
    ...leitura,
    nome: 'exportar_legenda',
    titulo: 'Baixar a legenda',
    descricao: 'Devolve a legenda em texto, para enviar junto com o vídeo. SRT serve para quase todo site; VTT, para páginas da internet.',
    entrada: z.strictObject({ ...DoVideo, formato: z.enum(['srt', 'vtt']).default('srt') }),
    async fazer(ctx, { video: id, formato }) {
      const video = await ctx.guarda.ler(id);
      const linha = linhaDoTempo(video);
      const virgula = formato === 'srt' ? ',' : '.';
      const pedacos = legendas(video, linha).map((p, i) => {
        // No VTT, "<" e "&" são comandos; uma linha com "-->" quebraria os dois.
        const bruto = p.palavras.map((w) => w.texto).join(' ').replaceAll('-->', '→');
        const texto = formato === 'vtt' ? bruto.replaceAll('&', '&amp;').replaceAll('<', '&lt;') : bruto;
        return `${i + 1}\n${relogio(p.inicio, virgula)} --> ${relogio(p.fim, virgula)}\n${texto}\n`;
      });
      return {
        dados: { versao: video.versao, nome: `${id}.${formato}`, texto: `${formato === 'vtt' ? 'WEBVTT\n\n' : ''}${pedacos.join('\n')}`, medida: linha.medida },
        proximo: linha.medida ? 'Salve o texto em um arquivo com este nome.' : 'Falta gravar alguma voz: os tempos são aproximados e vão mudar. Grave antes de publicar.',
      };
    },
  }),
  operacao({
    ...leitura,
    nome: 'exportar_creditos',
    titulo: 'Baixar os créditos',
    descricao: 'Devolve o texto de créditos das fotos, vídeos e sons usados, pronto para a descrição do vídeo.',
    entrada: z.strictObject(DoVideo),
    async fazer(ctx, { video: id }) {
      const video = await ctx.guarda.ler(id);
      const usadas = midiasUsadas(video);
      const sons = usadas.filter((m) => m.tipo === 'som' && m.licenca.uso !== 'proprio');
      const linhas = sons.map(({ nome, licenca: l }) => `"${nome}", de ${l.autor || 'autor não informado'}, ${l.nome}${l.url ? ` (${l.url})` : ''}, via ${l.fonte}${l.pagina ? ` (${l.pagina})` : ''}`);
      const texto = [creditosDoVideo(usadas.filter((m) => m.tipo !== 'som')), linhas.length ? ['Sons:', ...linhas].join('\n') : ''].filter(Boolean).join('\n\n');
      const faltam = usadas.filter((m) => m.licenca.uso === 'desconhecido').map((m) => m.id);
      return {
        dados: { versao: video.versao, nome: `${id}-creditos.txt`, texto, faltam },
        proximo: faltam.length
          ? 'Há mídia sem licença conhecida, listada em "faltam". Corrija com corrigir_licenca ou tire com tirar_midia.'
          : texto ? 'Cole este texto na descrição do vídeo.' : 'Nada neste vídeo pede crédito.',
      };
    },
  }),
];
