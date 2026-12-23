/**
 * Busca de imagens reais: Wikimedia Commons, Pexels (só com chave) e Openverse, nessa ordem.
 *
 * O texto da busca aceita alternativas separadas por "|", da mais específica à mais ampla,
 * por exemplo "Mercado Ver-o-Peso Belém | feira de peixe | fish market".
 *
 * As escolhas da pessoa (chave do Pexels, fontes ligadas, compartilha-igual) vêm das Configurações.
 */
import { readFile, rename, rm, open, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { ErroDoPedido } from '../erros.ts';
import type { Midia } from '../modelo/esquema.ts';
import { rodar } from '../processo.ts';
import { MAIOR_VIDEO, MENOR_FOTO, MENOR_VIDEO, OPENVERSE, PERGUNTAR, PEXELS, WIKIMEDIA } from './imagens-fontes.ts';
import type { Candidata, PedidoNaFonte, TipoDeMidia } from './imagens-fontes.ts';
import { criarRede, FalhaDaFonte } from './imagens-rede.ts';
import type { Buscador } from './imagens-rede.ts';
import type { BuscaDeImagens, ContextoDoTrabalho, ImagemAchada, Miniatura } from './tipos.ts';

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
/** Pausa pedida por uma fonte que vale a pena esperar no fim do trabalho. */
export const PAUSA_QUE_SE_ESPERA = 120_000;
const LIMITE_FOTO = 40 * 1024 ** 2;
const LIMITE_VIDEO = 120 * 1024 ** 2;
const MAIOR_AREA = 120_000_000;
const LIMITE_MINIATURA = 600 * 1024;
const ENTRE_MINIATURAS = 1200;
/** De onde cada fonte serve as miniaturas. */
const HOSTS_DA_MINIATURA: Record<string, readonly string[]> = {
  wikimedia: ['upload.wikimedia.org', 'thumb.wikimedia.org'],
  pexels: ['images.pexels.com'],
  openverse: ['api.openverse.org'],
};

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

/** O que a pessoa escolheu nas Configurações. */
export interface EscolhasDaBusca {
  chavePexels: string | null;
  compartilhaIgual: boolean;
  desligadas: readonly string[];
}
const SEM_ESCOLHAS: EscolhasDaBusca = { chavePexels: null, compartilhaIgual: false, desligadas: [] };

export interface OpcoesDasImagens {
  buscador?: Buscador;
  agora?: () => number;
  escolhas?: () => Promise<EscolhasDaBusca>;
  /** Conta como cada fonte respondeu; null é que respondeu bem. */
  anotar?: (fonte: string, falha: FalhaDaFonte | null) => Promise<void>;
  oficina?: Oficina;
  pausa?: number;
  /** Intervalo entre duas miniaturas da mesma fonte. */
  entreMiniaturas?: number;
}

const FONTES = [WIKIMEDIA, PEXELS, OPENVERSE];

export function imagensReais(pasta: string, opcoes: OpcoesDasImagens = {}) {
  const { escolhas = async () => SEM_ESCOLHAS, anotar = async () => {}, agora = Date.now } = opcoes;
  const rede = criarRede({ pasta, buscador: opcoes.buscador, agora, pausa: opcoes.pausa });
  const ferramentas = opcoes.oficina ?? oficina;
  const achadas = new Map<string, Candidata>();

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
    const { chavePexels, compartilhaIgual, desligadas } = await escolhas();
    if (FONTES.every((f) => desligadas.includes(f.id))) {
      throw new ErroDoPedido('falhou', 'Todas as fontes de imagem estão desligadas.', 'Ligue pelo menos uma nas Configurações (ligar_conexao).');
    }
    const avisos = chavePexels || desligadas.includes('pexels') ? [] : ['Pexels desligado: não há chave.'];
    const responderam = new Set<string>();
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
      if (falhas.has(fonte.id) || desligadas.includes(fonte.id) || limite.aborted) return [];
      const naFonte: PedidoNaFonte = { consulta, tipo, compartilhaIgual, portugues: EM_PORTUGUES.test(consulta), chavePexels, sinal: limite };
      try {
        const vieram = await PERGUNTAR[fonte.id](rede, naFonte);
        if (fonte.id !== 'pexels' || chavePexels) responderam.add(fonte.id);
        return vieram;
      } catch (erro) {
        sinal.throwIfAborted();
        const falha = erro instanceof FalhaDaFonte ? erro : new FalhaDaFonte(`${fonte.nome} não respondeu (sem internet ou demorou demais).`);
        falhas.set(fonte.id, falha.message);
        await anotar(fonte.id, falha).catch(() => {});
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
    for (const id of responderam) if (!falhas.has(id)) await anotar(id, null).catch(() => {});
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

  /** Quando cada fonte aceita a próxima miniatura: pedidas em rajada, ela recusa. */
  const proxima = new Map<string, number>();
  async function miniatura(imagem: ImagemAchada, ctx: ContextoDoTrabalho): Promise<Miniatura | null> {
    const c = achadas.get(imagem.ref);
    if (!c?.miniatura) return null;
    const chegando = join(ctx.pasta, 'miniatura.tmp');
    const daqui = (proxima.get(c.fonte.id) ?? 0) - agora();
    // Recusou há pouco: não insiste; a IA julga pelo título.
    if (daqui > ENTRE_MINIATURAS * 3) return null;
    try {
      if (daqui > 0) await esperar(daqui, undefined, { signal: ctx.sinal });
      proxima.set(c.fonte.id, agora() + (opcoes.entreMiniaturas ?? ENTRE_MINIATURAS));
      const sinal = AbortSignal.any([ctx.sinal, AbortSignal.timeout(15_000)]);
      await rede.arquivo(c.fonte, c.miniatura, HOSTS_DA_MINIATURA[c.fonte.id] ?? [], chegando, LIMITE_MINIATURA, sinal, false);
      const extensao = await tipoReal(chegando);
      if (extensao !== 'jpg' && extensao !== 'png' && extensao !== 'webp') return null;
      return { tipo: extensao === 'jpg' ? 'image/jpeg' : `image/${extensao}`, base64: (await readFile(chegando)).toString('base64') };
    } catch (erro) {
      ctx.sinal.throwIfAborted();
      if (erro instanceof FalhaDaFonte && erro.limite) proxima.set(c.fonte.id, agora() + 60_000);
      // Sem miniatura, a IA julga pelo título.
      return null;
    } finally {
      await rm(chegando, { force: true });
    }
  }

  /** Quanto falta para a primeira fonte em pausa curta voltar. */
  async function pausa(): Promise<number> {
    const { chavePexels, desligadas } = await escolhas();
    const usadas = [WIKIMEDIA, ...(chavePexels ? [PEXELS] : [])].filter((f) => !desligadas.includes(f.id));
    const esperas = (await Promise.all(usadas.map((f) => rede.falta(f)))).filter((ms) => ms > 0 && ms <= PAUSA_QUE_SE_ESPERA);
    return esperas.length ? Math.min(...esperas) : 0;
  }

  const busca: BuscaDeImagens = { nome: 'imagens reais (Wikimedia Commons, Pexels e Openverse)', deMentira: false, buscar, baixar, miniatura, pausa };
  /** Uma busca pequena, sem usar as respostas guardadas: elas esconderiam uma chave que parou de valer. */
  async function testar(id: string, sinal: AbortSignal): Promise<void> {
    const fonte = FONTES.find((f) => f.id === id);
    if (!fonte) throw new Error('fonte desconhecida');
    const { chavePexels, compartilhaIgual } = await escolhas();
    const semGuardar: typeof rede = { ...rede, json: (f, url, hosts, o) => rede.json(f, url, hosts, { ...o, deNovo: true }) };
    await PERGUNTAR[fonte.id](semGuardar, { consulta: 'sea', tipo: 'foto', compartilhaIgual, portugues: false, chavePexels, sinal });
  }
  return { ...busca, buscar, baixar, miniatura, pausa, testar };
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
