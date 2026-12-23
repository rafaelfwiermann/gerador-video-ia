/**
 * Busca de imagens reais: Wikimedia Commons, Pexels (só com chave) e Openverse, nessa ordem.
 *
 * O texto da busca aceita alternativas separadas por "|", da mais específica à mais ampla,
 * por exemplo "Mercado Ver-o-Peso Belém | feira de peixe | fish market".
 *
 * Escolhas da pessoa, em `<pasta>/config.json` (fora do Git):
 *   { "pexelsChave": "...", "aceitarCompartilhaIgual": false }
 * A chave do Pexels também pode vir da variável PEXELS_API_KEY. Ela nunca aparece em respostas.
 */
import { rename, rm, open, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { ErroDoPedido } from '../erros.ts';
import { lerJson } from '../guarda/arquivos.ts';
import type { Midia } from '../modelo/esquema.ts';
import { rodar } from '../processo.ts';
import { MAIOR_VIDEO, MENOR_FOTO, MENOR_VIDEO, OPENVERSE, PERGUNTAR, PEXELS, WIKIMEDIA } from './imagens-fontes.ts';
import type { Candidata, PedidoNaFonte, TipoDeMidia } from './imagens-fontes.ts';
import { criarRede, FalhaDaFonte } from './imagens-rede.ts';
import type { Buscador } from './imagens-rede.ts';
import type { BuscaDeImagens, ContextoDoTrabalho, ImagemAchada } from './tipos.ts';

/** O que vai na resposta além do formato comum. */
export interface ImagemReal extends ImagemAchada {
  tipo: TipoDeMidia;
  duracao: number | null;
  /** Data da obra, como a fonte informa. */
  data: string | null;
  consultadoEm: string;
  /** Qual busca achou: se for mais ampla que a pedida, a imagem pode ser menos específica. */
  consulta: string;
  precisaDeCredito: boolean;
  /** Linha pronta para a descrição do vídeo. */
  credito: string;
  avisos: string[];
}

export interface Medida {
  largura: number;
  altura: number;
}
/** Quem abre o arquivo baixado. Trocável nos testes, que rodam sem FFmpeg. */
export interface Oficina {
  medir(arquivo: string, ctx: ContextoDoTrabalho): Promise<Medida>;
  reduzir(origem: string, destino: string, lado: number, ctx: ContextoDoTrabalho): Promise<void>;
}

const MAIOR_FOTO = 2560;
const LIMITE_FOTO = 40 * 1024 ** 2;
const LIMITE_VIDEO = 120 * 1024 ** 2;
const MAIOR_AREA = 120_000_000;

export const oficina: Oficina = {
  async medir(arquivo, ctx) {
    const { saida } = await rodar(
      'ffprobe',
      ['-v', 'error', '-protocol_whitelist', 'file', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', arquivo],
      { pasta: ctx.pasta, sinal: ctx.sinal, limiteMs: 30_000 },
    );
    const [largura = 0, altura = 0] = saida.trim().split(/[,\r\n]+/).map(Number);
    return { largura, altura };
  },
  async reduzir(origem, destino, lado, ctx) {
    await rodar(
      'ffmpeg',
      ['-hide_banner', '-loglevel', 'error', '-y', '-protocol_whitelist', 'file', '-i', origem, '-vf',
        `scale=w=${lado}:h=${lado}:force_original_aspect_ratio=decrease`, '-frames:v', '1', '-q:v', '2', destino],
      { pasta: ctx.pasta, sinal: ctx.sinal, limiteMs: 30_000 },
    );
  },
};

const VAZIAS = new Set(
  'a o as os um uma de da do das dos em no na nos nas com para por sobre e que se the of in on at and with for an to'.split(' '),
);

/** Do específico ao amplo: o que foi pedido, sem as palavras de ligação e, por fim, só o começo. */
export function montarConsultas(texto: string): string[] {
  const alternativas = texto.split('|').map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const primeira = alternativas[0] ?? '';
  const fortes = primeira.split(' ').filter((p) => !VAZIAS.has(p.toLowerCase()));
  const amplas = [fortes.join(' '), fortes.length > 3 ? fortes.slice(0, 3).join(' ') : '', fortes.length > 2 ? fortes.slice(0, 2).join(' ') : ''];
  const vistas = new Set<string>();
  return [primeira, ...alternativas.slice(1), ...amplas]
    .filter((c) => c.length > 1 && !vistas.has(c.toLowerCase()) && vistas.add(c.toLowerCase()))
    .slice(0, 4);
}

const EM_PORTUGUES = /[ãõáéíóúâêôçà]|\b(de|da|do|das|dos|na|no|em|com|para|uma|um)\b/i;

export function linhaDeCredito(c: { titulo: string; autor: string; licenca: string; urlDaLicenca: string | null; fonte: string; pagina: string | null }) {
  const link = (url: string | null) => (url ? ` (${url})` : '');
  return `"${c.titulo}", de ${c.autor || 'autor não informado'}, ${c.licenca}${link(c.urlDaLicenca)}, via ${c.fonte}${link(c.pagina)}; usada com recorte e movimento`;
}

/** Créditos para a descrição do vídeo, a partir do que está guardado nele. Passe só as mídias usadas. */
export function creditosDoVideo(midias: Pick<Midia, 'nome' | 'licenca'>[]): string {
  const deFora = midias.filter((m) => m.licenca.uso !== 'proprio');
  if (!deFora.length) return '';
  const linhas = deFora.map(({ nome, licenca }) =>
    linhaDeCredito({
      titulo: nome,
      autor: licenca.autor,
      licenca: licenca.nome,
      urlDaLicenca: licenca.url,
      fonte: licenca.fonte.replace(/, consultad[oa] em .*$/, ''),
      pagina: licenca.pagina,
    }),
  );
  const pexels = deFora.some((m) => m.licenca.fonte.startsWith(PEXELS.nome));
  return ['Imagens:', ...new Set(linhas), ...(pexels ? ['Fotos e vídeos fornecidos pelo Pexels (https://www.pexels.com)'] : [])].join('\n');
}

interface Escolhas {
  chavePexels: string | null;
  compartilhaIgual: boolean;
  avisos: string[];
}

export interface OpcoesDasImagens {
  buscador?: Buscador;
  agora?: () => number;
  ambiente?: NodeJS.ProcessEnv;
  oficina?: Oficina;
  pausa?: number;
}

export function imagensReais(pasta: string, opcoes: OpcoesDasImagens = {}) {
  const { ambiente = process.env, agora = Date.now } = opcoes;
  const rede = criarRede({ pasta, buscador: opcoes.buscador, agora, pausa: opcoes.pausa });
  const ferramentas = opcoes.oficina ?? oficina;
  const achadas = new Map<string, Candidata>();

  async function escolhas(): Promise<Escolhas> {
    const avisos: string[] = [];
    const lido = await lerJson(join(pasta, 'config.json')).catch(() => {
      avisos.push('O arquivo config.json das imagens está ilegível e foi ignorado.');
      return null;
    });
    const config = (lido ?? {}) as { pexelsChave?: unknown; aceitarCompartilhaIgual?: unknown };
    const bruta = ambiente['PEXELS_API_KEY'] || (typeof config.pexelsChave === 'string' ? config.pexelsChave : '');
    const chavePexels = /^[A-Za-z0-9]{20,100}$/.test(bruta.trim()) ? bruta.trim() : null;
    if (!chavePexels) avisos.push(bruta ? 'A chave do Pexels parece errada: o Pexels está desligado.' : 'Pexels desligado: não há chave.');
    return { chavePexels, compartilhaIgual: config.aceitarCompartilhaIgual === true, avisos };
  }

  function apresentar(c: Candidata, consulta: string): ImagemReal {
    const hoje = new Date(agora()).toISOString().slice(0, 10);
    const precisaDeCredito = c.licenca.codigo === 'by' || c.licenca.codigo === 'by-sa';
    return {
      ref: c.ref,
      tipo: c.tipo,
      titulo: c.titulo,
      largura: c.largura,
      altura: c.altura,
      duracao: c.duracao,
      miniatura: c.miniatura,
      data: c.data,
      consultadoEm: hoje,
      consulta,
      precisaDeCredito,
      credito: linhaDeCredito({ titulo: c.titulo, autor: c.autor, licenca: c.licenca.nome, urlDaLicenca: c.licenca.url, fonte: c.fonte.nome, pagina: c.pagina }),
      avisos: c.avisos,
      licenca: {
        nome: c.licenca.nome,
        uso: precisaDeCredito ? 'com_credito' : 'livre',
        autor: c.autor,
        fonte: `${c.fonte.nome}, consultado em ${hoje}`,
        pagina: c.pagina,
        url: c.licenca.url,
      },
    };
  }

  async function buscar(pedido: { texto: string; quantos: number; tipo?: TipoDeMidia }, sinal: AbortSignal): Promise<ImagemReal[]> {
    const tipo = pedido.tipo ?? 'foto';
    const { chavePexels, compartilhaIgual, avisos } = await escolhas();
    const consultas = montarConsultas(pedido.texto);
    const achou: ImagemReal[] = [];
    const vistas = new Set<string>();
    const falhas = new Map<string, string>();
    // Mais de duas do mesmo autor costumam ser a mesma cena: ficam de reserva.
    const porAutor = new Map<string, number>();
    const reserva: { c: Candidata; consulta: string }[] = [];
    const incluir = (c: Candidata, consulta: string) => {
      achadas.delete(c.ref);
      achadas.set(c.ref, c);
      achou.push(apresentar(c, consulta));
    };
    // Sobra tempo para responder antes do limite de 30 s de quem pediu.
    const limite = AbortSignal.any([sinal, AbortSignal.timeout(25_000)]);

    async function perguntar(fonte: typeof WIKIMEDIA, consulta: string): Promise<Candidata[]> {
      if (falhas.has(fonte.id) || limite.aborted) return [];
      const naFonte: PedidoNaFonte = { consulta, tipo, compartilhaIgual, portugues: EM_PORTUGUES.test(consulta), chavePexels, sinal: limite };
      try {
        return await PERGUNTAR[fonte.id](rede, naFonte);
      } catch (erro) {
        sinal.throwIfAborted();
        falhas.set(fonte.id, erro instanceof FalhaDaFonte ? erro.message : `${fonte.nome} não respondeu (sem internet ou demorou demais).`);
        return [];
      }
    }

    function juntar(listas: Candidata[][], consulta: string) {
      // Intercala as fontes, mantendo a ordem de relevância de cada uma.
      for (let i = 0; listas.some((l) => i < l.length); i++) {
        for (const c of listas.flatMap((l) => l[i] ?? [])) {
          const marca = `${c.titulo}|${c.autor}`.toLowerCase();
          if (achou.length >= pedido.quantos || vistas.has(c.pagina) || vistas.has(marca)) continue;
          vistas.add(c.pagina).add(marca);
          const doAutor = (porAutor.get(c.autor) ?? 0) + 1;
          porAutor.set(c.autor, doAutor);
          if (c.autor && doAutor > 2) reserva.push({ c, consulta });
          else incluir(c, consulta);
        }
      }
    }

    for (const consulta of consultas) {
      if (achou.length + reserva.length >= pedido.quantos) break;
      juntar(await Promise.all([perguntar(WIKIMEDIA, consulta), perguntar(PEXELS, consulta)]), consulta);
    }
    // O Openverse sem chave dá pouquíssimas buscas por dia: só entra se faltar, e uma vez por pedido.
    if (achou.length + reserva.length < pedido.quantos && consultas.length) {
      const consulta = consultas[0] as string;
      juntar([await perguntar(OPENVERSE, consulta)], consulta);
    }
    for (const { c, consulta } of reserva.slice(0, pedido.quantos - achou.length)) incluir(c, consulta);
    for (const velha of [...achadas.keys()].slice(0, Math.max(0, achadas.size - 1000))) achadas.delete(velha);

    if (!achou.length && falhas.size) {
      throw new ErroDoPedido('falhou', `Não deu para buscar imagens. ${[...falhas.values()].join(' ')}`, 'Espere um pouco e tente de novo, ou envie um arquivo seu.');
    }
    // A resposta é uma lista: os avisos gerais vão no primeiro item.
    const primeira = achou[0];
    if (primeira) primeira.avisos = [...primeira.avisos, ...falhas.values(), ...avisos];
    return achou;
  }

  async function baixar(imagem: ImagemAchada, ctx: ContextoDoTrabalho): Promise<{ arquivo: string }> {
    const c = achadas.get(imagem.ref);
    if (!c) throw new ErroDoPedido('nao_encontrado', 'Esta imagem não está mais na lista.', 'Use buscar_imagens de novo.');
    const video = c.tipo === 'video';
    const sinal = AbortSignal.any([ctx.sinal, AbortSignal.timeout(50_000)]);
    const chegando = join(ctx.pasta, 'chegando.tmp');
    const recusar = async (motivo: string) => {
      await rm(chegando, { force: true });
      return new ErroDoPedido('falhou', motivo, 'Escolha outra imagem.');
    };
    ctx.progresso(0.1, `Baixando de ${c.fonte.nome}`);
    await rede.arquivo(c.fonte, c.arquivo.url, c.arquivo.hosts, chegando, video ? LIMITE_VIDEO : LIMITE_FOTO, sinal);

    // O tipo vem do conteúdo, não do nome nem do que a fonte disse.
    const extensao = await tipoReal(chegando);
    if (!extensao || (extensao === 'mp4' || extensao === 'webm') !== video) {
      throw await recusar(`O que veio não é ${video ? 'um vídeo' : 'uma foto'} que o programa aceite.`);
    }
    let arquivo = join(ctx.pasta, `${video ? 'video' : 'imagem'}.${extensao}`);
    await rename(chegando, arquivo);
    ctx.progresso(0.7, 'Conferindo o arquivo');
    const { largura, altura } = await ferramentas.medir(arquivo, ctx);
    const maior = Math.max(largura, altura);
    const ruim = !(maior >= (video ? MENOR_VIDEO : MENOR_FOTO) && largura * altura <= MAIOR_AREA && (!video || maior <= MAIOR_VIDEO));
    if (ruim || (await stat(arquivo)).size === 0) throw await recusar(`O arquivo veio com tamanho ruim (${largura}x${altura}).`);
    if (!video && maior > MAIOR_FOTO) {
      const reduzida = join(ctx.pasta, extensao === 'png' ? 'reduzida.png' : 'reduzida.jpg');
      await ferramentas.reduzir(arquivo, reduzida, MAIOR_FOTO, ctx);
      arquivo = reduzida;
    }
    return { arquivo };
  }

  const busca: BuscaDeImagens = { nome: 'imagens reais (Wikimedia Commons, Pexels e Openverse)', deMentira: false, buscar, baixar };
  return { ...busca, buscar, baixar };
}

async function tipoReal(caminho: string): Promise<'jpg' | 'png' | 'webp' | 'mp4' | 'webm' | null> {
  const b = Buffer.alloc(16);
  const aberto = await open(caminho, 'r');
  await aberto.read(b, 0, 16, 0).finally(() => aberto.close());
  const texto = (de: number, ate: number) => b.toString('latin1', de, ate);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (texto(0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (texto(0, 4) === 'RIFF' && texto(8, 12) === 'WEBP') return 'webp';
  if (texto(4, 8) === 'ftyp' && !texto(8, 12).startsWith('M4A')) return 'mp4';
  return b.readUInt32BE(0) === 0x1a45dfa3 ? 'webm' : null;
}
