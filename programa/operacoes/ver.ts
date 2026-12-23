import * as z from 'zod';
import { lerImagem } from '../encaixes/hyperframes.ts';
import { ErroDoPedido } from '../erros.ts';
import type { ContextoDoTrabalho } from '../encaixes/tipos.ts';
import { QUADROS_POR_SEGUNDO, type Video } from '../modelo/esquema.ts';
import { posicoes, separar } from '../modelo/palavras.ts';
import { linhaDoTempo, type LinhaDoTempo } from '../modelo/tempo.ts';
import { prepararMontagem } from '../montagem/pasta.ts';
import { DoVideo } from './comum.ts';
import { operacao, type Contexto, type Imagem } from './tipos.ts';

const ver = { quem: 'todos', so_leitura: true } as const;
const ESPERA = 100_000;
/** Quantos instantes cabem em uma conferência sem passar da espera. */
const MEDIDAS = 60;

const Cedo = z.number().min(0).max(5);
const Onde = {
  cena: z.string().optional().describe('se só a cena vier, mostra o meio dela'),
  palavra: z.string().optional().describe('mostra logo depois que esta palavra é dita na cena'),
  vez: z.number().int().min(1).default(1),
  depois: Cedo.default(0.6).describe('segundos depois da palavra, para dar tempo de o elemento entrar'),
  instante: z.number().min(0).optional().describe('só para olhar: segundo do vídeo'),
};

function escolherInstante(linha: LinhaDoTempo, o: { cena?: string | undefined; palavra?: string | undefined; vez: number; depois: number; instante?: number | undefined }): number {
  const ultimo = linha.duracao - 1 / QUADROS_POR_SEGUNDO;
  if (o.cena === undefined) return Math.min(o.instante ?? linha.duracao / 2, ultimo);
  const cena = linha.cenas.find((c) => c.id === o.cena);
  if (!cena) throw new ErroDoPedido('nao_encontrado', `Não existe a cena "${o.cena}".`, `Cenas: ${linha.cenas.map((c) => c.id).join(', ')}.`);
  const fim = cena.fim - 1 / QUADROS_POR_SEGUNDO;
  if (o.palavra === undefined) return Math.min((cena.inicio + cena.fim) / 2, fim);
  const ditas = cena.falas.flatMap((f) => f.palavras);
  const achada = ditas[posicoes(ditas.map((p) => p.texto), o.palavra)[o.vez - 1] ?? -1];
  if (!achada) {
    throw new ErroDoPedido('nao_encontrado', `Ninguém diz "${o.palavra}" nesta cena.`, `A cena diz: ${cena.falas.map((f) => separar(f.texto).join(' ')).join(' / ')}`);
  }
  return Math.min(achada.inicio + o.depois, fim);
}

/** Faz um trabalho leve sobre a página montada e espera o resultado. */
async function naMontagem<T>(
  ctx: Contexto,
  video: Video,
  fazer: (montagem: string, trabalho: ContextoDoTrabalho) => Promise<T>,
): Promise<T> {
  if (!video.cenas.length) throw new ErroDoPedido('invalido', 'O vídeo ainda não tem cenas.', 'Use salvar_roteiro ou criar_cena.');
  // O resultado fica fora do trabalho: a fila é mostrada a todos, e imagens ali pesariam em cada aviso.
  let feito: { valor: T } | null = null;
  const t = ctx.fila.adicionar({ video: video.id, tipo: 'quadros', faixa: 'leve' }, async (trabalho) => {
    const montagem = `${trabalho.pasta}/montagem`;
    await prepararMontagem(ctx.guarda, video, montagem);
    feito = { valor: await fazer(montagem, trabalho) };
    return {};
  });
  const fim = await ctx.fila.esperar(t.id, ESPERA);
  if (fim.estado === 'pronto' && feito) return (feito as { valor: T }).valor;
  ctx.fila.cancelar(t.id);
  throw new ErroDoPedido('falhou', fim.erro ?? 'Demorou demais para desenhar o quadro.', 'Tente de novo. Se repetir, use verificar.');
}

async function imagens(ctx: Contexto, video: Video, instantes: number[], folhas: boolean): Promise<Imagem[]> {
  const { fotos } = await naMontagem(ctx, video, async (montagem, trabalho) => {
    const feito = await ctx.encaixes.quadros.fotografar({ montagem, instantes }, trabalho);
    const escolhidas = folhas && feito.folhas.length ? feito.folhas : feito.quadros;
    return { fotos: await Promise.all(escolhidas.map(lerImagem)) };
  });
  return fotos.map((f, i) => ({ nome: folhas ? `folha ${i + 1}` : 'quadro', ...f }));
}

export const operacoesDeVer = [
  operacao({
    ...ver,
    nome: 'ver_quadro',
    titulo: 'Ver um quadro',
    descricao: 'Desenha um instante do vídeo e devolve a imagem. Escolha por cena, por cena e palavra, ou por instante. Leva alguns segundos.',
    entrada: z.strictObject({ ...DoVideo, ...Onde }),
    async fazer(ctx, { video: id, ...onde }) {
      const video = await ctx.guarda.ler(id);
      if (onde.palavra !== undefined && onde.cena === undefined) {
        throw new ErroDoPedido('invalido', 'Para usar palavra, diga também a cena.', 'Use linha_do_tempo para achar a cena.');
      }
      const instante = escolherInstante(linhaDoTempo(video), onde);
      return {
        dados: { versao: video.versao, instante: Math.round(instante * 1000) / 1000 },
        imagens: await imagens(ctx, video, [instante], false),
        proximo: 'Olhe se há texto cortado, coberto ou difícil de ler. Corrija com alterar_cena; confira com conferir_imagem.',
      };
    },
  }),
  operacao({
    ...ver,
    nome: 'folha_de_quadros',
    titulo: 'Folha de quadros',
    descricao: 'Mostra vários quadros em uma folha, um por segundo, com o instante em cima de cada um. Vídeo longo usa um intervalo maior. Dá para ver só uma cena.',
    entrada: z.strictObject({ ...DoVideo, cena: z.string().optional(), aCada: z.number().min(0.2).max(30).default(1).describe('segundos entre os quadros') }),
    async fazer(ctx, { video: id, cena: idDaCena, aCada }) {
      const video = await ctx.guarda.ler(id);
      const linha = linhaDoTempo(video);
      const cena = linha.cenas.find((c) => c.id === idDaCena);
      if (idDaCena !== undefined && !cena) throw new ErroDoPedido('nao_encontrado', `Não existe a cena "${idDaCena}".`, 'Use ler_video para ver as cenas.');
      const [de, ate] = cena ? [cena.inicio, cena.fim] : [0, linha.duracao];
      const intervalo = Math.max(aCada, (ate - de) / 48);
      // O meio de cada intervalo evita cair bem na troca de cena.
      const quantos = Math.max(1, Math.floor((ate - de) / intervalo));
      const instantes = Array.from({ length: quantos }, (_, i) => de + intervalo * (i + 0.5));
      return {
        dados: { versao: video.versao, aCada: Math.round(intervalo * 100) / 100, quadros: quantos },
        imagens: await imagens(ctx, video, instantes, true),
        proximo: 'Veja a história inteira: cena vazia, texto cortado, troca de cena fora da fala. Use ver_quadro para olhar de perto.',
      };
    },
  }),
  operacao({
    ...ver,
    nome: 'conferir_imagem',
    titulo: 'Medir problemas na imagem',
    descricao: 'Mede no vídeo desenhado o que está cortado, fora da tela, sobreposto ou com pouco contraste. Complementa verificar; leva alguns segundos. Não substitui olhar os quadros.',
    entrada: z.strictObject({ ...DoVideo, cena: z.string().optional() }),
    async fazer(ctx, { video: id, cena }) {
      const video = await ctx.guarda.ler(id);
      const cenas = linhaDoTempo(video).cenas.filter((c) => cena === undefined || c.id === cena);
      // Vídeo longo: menos medidas por cena, para nenhuma cena ficar de fora calada.
      const medidas = cenas.slice(0, MEDIDAS);
      const semMedir = cenas.slice(MEDIDAS).map((c) => c.id);
      const pontos = cenas.length * 3 <= MEDIDAS ? [0.35, 0.65, 0.93] : cenas.length * 2 <= MEDIDAS ? [0.5, 0.93] : [0.93];
      const instantes = medidas.flatMap((c) => pontos.map((k) => c.inicio + c.duracao * k));
      if (!instantes.length) throw new ErroDoPedido('nao_encontrado', 'Não há cena para conferir.', 'Use ler_video para ver as cenas.');
      const { achados } = await naMontagem(ctx, video, async (montagem, trabalho) => ({
        achados: await ctx.encaixes.quadros.conferir({ montagem, instantes }, trabalho),
      }));
      const problemas = achados.map(({ codigo, texto, seletor, instante }) => ({
        codigo,
        texto,
        peca: seletor?.match(/#x-([a-z0-9-]+)/)?.[1] ?? null,
        cena: instante === null ? null : (cenas.findLast((c) => c.inicio <= instante)?.id ?? null),
        instante,
      }));
      return {
        dados: { versao: video.versao, medidos: instantes.length, ...(semMedir.length ? { cenasSemMedir: semMedir } : {}), problemas },
        proximo: semMedir.length
          ? `${semMedir.length} cena(s) ficaram sem medir, listadas em cenasSemMedir. Peça de novo com cada uma no campo cena.`
          : problemas.length ? 'Corrija as peças apontadas com alterar_cena e confira de novo.' : 'Nada medido fora do lugar. Olhe também com folha_de_quadros.',
      };
    },
  }),
];
