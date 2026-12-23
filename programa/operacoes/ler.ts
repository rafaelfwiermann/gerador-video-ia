import * as z from 'zod';
import { aprovacoes } from '../guarda/aprovacao.ts';
import { botoes } from '../guarda/guarda.ts';
import { itens } from '../modelo/catalogo.ts';
import { linhaDoTempo } from '../modelo/tempo.ts';
import { arquivosTrocados, problemas } from '../verificacao.ts';
import { acharCena, cenaParaLer, DoVideo, proximoPasso, respostaDoVideo } from './comum.ts';
import { operacao } from './tipos.ts';

const leitura = { quem: 'todos', so_leitura: true } as const;

export const operacoesDeLeitura = [
  operacao({
    ...leitura,
    nome: 'listar_videos',
    titulo: 'Listar vídeos',
    descricao: 'Mostra os vídeos que existem, com id, versão, duração e o que foi aprovado.',
    entrada: z.strictObject({}),
    async fazer(ctx) {
      const { videos: lidos, comProblema } = await ctx.guarda.listarTudo();
      const videos = await Promise.all(
        lidos.map(async (v) => ({
          video: v.id,
          versao: v.versao,
          titulo: v.titulo,
          tipo: v.tipo,
          formato: v.formato,
          duracao: linhaDoTempo(v).duracao,
          cenas: v.cenas.length,
          aprovado: await aprovacoes(ctx.guarda, v),
        })),
      );
      if (comProblema.length) {
        return { dados: { videos, comProblema }, proximo: `${comProblema.length} vídeo(s) não abriram. Mostre o motivo à pessoa e não apague a pasta deles. Os outros funcionam com ler_video.` };
      }
      return { dados: { videos }, proximo: videos.length ? 'Use ler_video com o id escolhido.' : 'Use criar_video para começar.' };
    },
  }),
  operacao({
    ...leitura,
    nome: 'opcoes',
    titulo: 'O que dá para usar',
    descricao: 'Mostra as vozes, os estilos, os formatos, quais peças ainda são de teste e o que a história animada sabe desenhar: ações, objetos e lugares. Fora dessa lista, o desenho usa o mais parecido e avisa em verificar.',
    entrada: z.strictObject({}),
    async fazer({ encaixes }) {
      const peca = (p: { nome: string; deMentira: boolean } | null) => (p ? { nome: p.nome, deTeste: p.deMentira } : null);
      return {
        dados: {
          vozes: await encaixes.voz.vozes(),
          estilos: ['documentario', 'cartaz', 'caderno', 'noticiario'],
          formatos: ['deitado', 'em_pe', 'quadrado'],
          tiposDeCena: ['imagens_reais', 'historia_animada'],
          historiaAnimada: { acoes: itens('acoes'), objetos: itens('objetos'), lugares: itens('lugares') },
          pecas: {
            voz: peca(encaixes.voz),
            instanteDasPalavras: peca(encaixes.palavras),
            imagens: peca(encaixes.imagens),
            motor3d: peca(encaixes.motor3d),
            mp4: peca(encaixes.exportador),
          },
        },
        proximo: 'Use criar_video, com uma destas vozes nos personagens.',
      };
    },
  }),
  operacao({
    ...leitura,
    nome: 'ler_video',
    titulo: 'Ler um vídeo',
    descricao:
      'Mostra o vídeo: ajustes, personagens, mídias, aprovações e a lista de cenas. Guarde a versão: ela é pedida em toda mudança. Com completo=true, traz também tudo de todas as cenas.',
    entrada: z.strictObject({ ...DoVideo, completo: z.boolean().default(false) }),
    async fazer(ctx, { video: id, completo }) {
      const video = await ctx.guarda.ler(id);
      const { tema, visual, legenda, musica, mixagem, personagens, midias } = video;
      return respostaDoVideo(ctx, video, {
        ajustes: { tema, visual, legenda, musica, mixagem },
        personagens,
        midias: midias.map(({ sha256: _, ...m }) => m),
        aprovado: await aprovacoes(ctx.guarda, video),
        ...(completo ? { cenasCompletas: video.cenas.map((c) => cenaParaLer(video, c)) } : {}),
      });
    },
  }),
  operacao({
    ...leitura,
    nome: 'ler_cena',
    titulo: 'Ler uma cena',
    descricao: 'Mostra tudo de uma cena: falas, elementos, sons, ações, câmera e o instante de cada palavra e de cada peça. "voz" e "desenho" dizem se está pronta, antiga (toca a versão anterior até refazer) ou se falta.',
    entrada: z.strictObject({ ...DoVideo, cena: z.string() }),
    async fazer(ctx, { video: id, cena: idDaCena }) {
      const video = await ctx.guarda.ler(id);
      const cena = acharCena(video, idDaCena);
      return {
        dados: { versao: video.versao, cena: cenaParaLer(video, cena), tempo: linhaDoTempo(video).cenas.find((c) => c.id === cena.id) },
        proximo: 'Para mudar, use alterar_cena; para trocar a palavra de uma peça, prender. Informe esta versão.',
      };
    },
  }),
  operacao({
    ...leitura,
    nome: 'linha_do_tempo',
    titulo: 'Linha do tempo',
    descricao: 'Mostra, em segundos, quando cada cena, fala, palavra e peça acontece. Os instantes saem da voz; ninguém os digita.',
    entrada: z.strictObject(DoVideo),
    async fazer(ctx, { video: id }) {
      const video = await ctx.guarda.ler(id);
      const linha = linhaDoTempo(video);
      return {
        dados: { versao: video.versao, ...linha },
        proximo: linha.medida ? await proximoPasso(ctx, video) : 'Tempos aproximados: falta gravar alguma voz. Use gerar (oQue "vozes").',
      };
    },
  }),
  operacao({
    ...leitura,
    nome: 'verificar',
    titulo: 'Verificar problemas',
    descricao: 'Procura o que falta ou está errado e diz como resolver. "arrumar" impede o MP4; "olhar" é só aviso. Se "conserto" vier preenchido, consertar_aviso resolve com o id.',
    entrada: z.strictObject(DoVideo),
    async fazer(ctx, { video: id }) {
      const video = await ctx.guarda.ler(id);
      const lista = [...problemas(video), ...(await arquivosTrocados(ctx.guarda, video))];
      const arrumar = lista.filter((p) => p.nivel === 'arrumar').length;
      const olhar = lista.filter((p) => p.nivel === 'olhar' && !p.aceito).length;
      return {
        dados: { versao: video.versao, arrumar, olhar, problemas: lista },
        proximo: await proximoPasso(ctx, video),
      };
    },
  }),
  operacao({
    ...leitura,
    nome: 'historico',
    titulo: 'Histórico',
    descricao: 'Lista quem mudou o quê, da mais nova para a mais antiga. O número da mudança é o que desfazer pede. "botoes" diz qual número usar agora para desfazer e para refazer.',
    entrada: z.strictObject({ ...DoVideo, quantas: z.number().int().min(1).max(200).default(30) }),
    async fazer(ctx, { video: id, quantas }) {
      const mudancas = await ctx.guarda.historico(id);
      return {
        dados: { versao: mudancas[0]?.versao, total: mudancas.length, botoes: botoes(mudancas), mudancas: mudancas.slice(0, quantas) },
        proximo: 'Para desfazer só uma, use desfazer com o número da mudança. As posteriores ficam.',
      };
    },
  }),
];
