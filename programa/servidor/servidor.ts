/**
 * Servidor local. Só atende este computador (127.0.0.1) e só dois clientes:
 *  - a tela, que entra por um link de uso único e vale como "pessoa";
 *  - o MCP, que usa a chave gravada em _servidor.json e vale como "ia".
 * Outros sites abertos no navegador são recusados, mesmo que saibam a porta.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import * as z from 'zod';
import { ARQUIVOS_DA_PREVIA } from '../encaixes/hyperframes.ts';
import { ErroDoPedido, type CodigoDeErro } from '../erros.ts';
import { caminhoSeguro } from '../guarda/caminhos.ts';
import { montarHtml, REGRA_DE_CONTEUDO } from '../montagem/html.ts';
import { PASTA_DAS_FONTES } from '../montagem/pasta.ts';
import { NA_PREVIA } from '../montagem/na-previa/index.ts';
import { executar, operacoesPara } from '../operacoes/index.ts';
import type { Contexto, Programa } from '../operacoes/tipos.ts';

const LIMITE_DO_PEDIDO = 4 * 1024 ** 2;
const LIMITE_DO_ARQUIVO = 2 * 1024 ** 3;
const VALIDADE_DO_CODIGO = 60_000;

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
};
const SITUACAO: Record<CodigoDeErro, number> = {
  versao_velha: 409,
  conflito: 409,
  nao_encontrado: 404,
  invalido: 422,
  fora_da_pasta: 403,
  sem_aprovacao: 403,
  nao_permitido: 403,
  falhou: 500,
};
const SEM_TELA = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Gerador de vídeo</title>
<body style="font:18px system-ui;max-width:36em;margin:4em auto;line-height:1.5"><h1>O programa está ligado</h1>
<p>A tela ainda está sendo construída. Enquanto isso, a IA já consegue criar e editar vídeos.</p></body></html>`;

const novaChave = () => randomBytes(32).toString('base64url');
const mesmaChave = (a: string, b: string) => {
  const soma = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(soma(a), soma(b));
};

class Recusado extends Error {
  readonly situacao: number;
  constructor(situacao: number, mensagem: string) {
    super(mensagem);
    this.situacao = situacao;
  }
}

function responderJson(res: ServerResponse, situacao: number, corpo: unknown): void {
  res.writeHead(situacao, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(corpo));
}

async function lerCorpo(req: IncomingMessage): Promise<unknown> {
  // Exigir JSON obriga o navegador a pedir licença antes de um site de fora conseguir enviar algo.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new Recusado(415, 'Envie application/json.');
  const partes: Buffer[] = [];
  let total = 0;
  for await (const p of req as AsyncIterable<Buffer>) {
    total += p.length;
    if (total > LIMITE_DO_PEDIDO) throw new Recusado(413, 'O pedido é grande demais.');
    partes.push(p);
  }
  try {
    return JSON.parse(Buffer.concat(partes).toString('utf8') || '{}') as unknown;
  } catch {
    throw new Recusado(400, 'O pedido não é um JSON válido.');
  }
}

/** Entrega um arquivo, com trechos: sem isso o navegador não consegue pular para o meio de um vídeo. */
export async function entregarArquivo(req: IncomingMessage, res: ServerResponse, caminho: string, mais: Record<string, string> = {}): Promise<void> {
  const info = await stat(caminho).catch(() => null);
  if (!info?.isFile()) throw new Recusado(404, 'Não encontrado.');
  const cabecalhos = {
    'content-type': TIPOS[extname(caminho).toLowerCase()] ?? 'application/octet-stream',
    'accept-ranges': 'bytes',
    'cache-control': 'no-cache',
    ...mais,
  };
  const pedido = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  let inicio = 0;
  let fim = info.size - 1;
  if (pedido && (pedido[1] || pedido[2])) {
    if (pedido[1]) {
      inicio = Number(pedido[1]);
      if (pedido[2]) fim = Math.min(fim, Number(pedido[2]));
    } else inicio = Math.max(0, info.size - Number(pedido[2]));
    if (inicio > fim) {
      res.writeHead(416, { 'content-range': `bytes */${info.size}` }).end();
      return;
    }
    res.writeHead(206, { ...cabecalhos, 'content-range': `bytes ${inicio}-${fim}/${info.size}`, 'content-length': fim - inicio + 1 });
  } else res.writeHead(200, { ...cabecalhos, 'content-length': info.size });
  if (req.method === 'HEAD' || info.size === 0) {
    res.end();
    return;
  }
  // Fechar a página no meio de um vídeo é normal, não é erro.
  const leitura = createReadStream(caminho, { start: inicio, end: fim });
  // Com a página já fechada, o pipeline desiste antes de cuidar da leitura; um arquivo que sumiu derrubaria o programa.
  leitura.on('error', () => res.destroy());
  await pipeline(leitura, res).catch(() => res.destroy());
}

export interface Servidor {
  porta: number;
  chaveDaIa: string;
  /** Link de uso único que abre a tela como pessoa. Vale por um minuto. */
  linkDaTela: () => string;
  fechar: () => Promise<void>;
}
export interface OpcoesDoServidor {
  porta: number;
  /** Pasta com os arquivos da tela. */
  tela: string;
  /** O que fazer quando pedem para abrir a tela. */
  abrirTela: (link: string) => void;
  desligar: () => void;
}

export async function ligarServidor(programa: Programa, opcoes: OpcoesDoServidor): Promise<Servidor> {
  const chaveDaIa = novaChave();
  const chaveDaPessoa = novaChave();
  /** Só dá para ver a prévia; não serve para mandar nada. */
  const chaveDaPrevia = novaChave();
  const codigos = new Map<string, number>();
  let porta = 0;
  const cookie = () => `gerador_${porta}`;

  const linkDaTela = () => {
    const codigo = novaChave();
    codigos.set(codigo, Date.now() + VALIDADE_DO_CODIGO);
    return `http://127.0.0.1:${porta}/entrar?codigo=${codigo}`;
  };

  function quemE(req: IncomingMessage): Contexto['autor'] | null {
    const [, chave] = /^Bearer (.+)$/.exec(req.headers.authorization ?? '') ?? [];
    if (chave !== undefined) return mesmaChave(chave, chaveDaIa) ? 'ia' : null;
    const biscoito = (req.headers.cookie ?? '').split(/;\s*/).find((c) => c.startsWith(`${cookie()}=`));
    return biscoito && mesmaChave(biscoito.slice(cookie().length + 1), chaveDaPessoa) ? 'pessoa' : null;
  }

  function conferirOrigem(req: IncomingMessage): void {
    const casa = `127.0.0.1:${porta}`;
    // Endereço de outro nome apontando para cá é um truque conhecido (DNS rebinding).
    if (req.headers.host !== casa) throw new Recusado(403, 'Endereço não permitido.');
    const { origin } = req.headers;
    if (origin !== undefined && origin !== `http://${casa}`) throw new Recusado(403, 'Pedido de outro site.');
  }

  const exigir = (req: IncomingMessage): Contexto['autor'] => {
    const quem = quemE(req);
    if (!quem) throw new Recusado(401, 'Abra a tela pelo atalho do programa.');
    return quem;
  };

  async function entregarPrevia(req: IncomingMessage, res: ServerResponse, video: string, resto: string): Promise<void> {
    // A prévia roda presa: sem cookies, sem falar com o servidor e sem ver a tela em volta.
    const presa = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' };
    if (resto === 'index.html') {
      const { html } = montarHtml(await programa.guarda.ler(video));
      const pagina = html.replace('</title>', `</title>\n${NA_PREVIA.antes}<script src="../_motor/runtime.js"></script>`);
      res.writeHead(200, {
        ...presa,
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'content-security-policy': `sandbox allow-scripts; ${REGRA_DE_CONTEUDO}`,
      });
      res.end(pagina);
    } else if (resto.startsWith('midia/')) {
      await entregarArquivo(req, res, await caminhoSeguro(programa.guarda.pasta(video), resto), presa);
    } else if (resto.startsWith('fontes/')) {
      await entregarArquivo(req, res, await caminhoSeguro(PASTA_DAS_FONTES, resto.slice(7)), presa);
    } else throw new Recusado(404, 'Não encontrado.');
  }

  function acompanhar(req: IncomingMessage, res: ServerResponse): void {
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store' });
    const mandar = (evento: string, dados: unknown) => res.write(`event: ${evento}\ndata: ${JSON.stringify(dados)}\n\n`);
    const video = (d: unknown) => mandar('video', d);
    const trabalho = (d: unknown) => mandar('trabalho', d);
    const configuracoes = () => mandar('configuracoes', {});
    programa.ajustes.eventos.on('mudou', configuracoes);
    programa.guarda.eventos.on('mudou', video);
    programa.fila.eventos.on('mudou', trabalho);
    const pulso = setInterval(() => res.write(': vivo\n\n'), 20_000);
    res.write(': ligado\n\n');
    req.on('close', () => {
      clearInterval(pulso);
      programa.ajustes.eventos.off('mudou', configuracoes);
      programa.guarda.eventos.off('mudou', video);
      programa.fila.eventos.off('mudou', trabalho);
    });
  }

  async function receberArquivo(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
    if (exigir(req) !== 'pessoa') throw new Recusado(403, 'Só a tela envia arquivos.');
    // Tipo próprio: também obriga um site de fora a pedir licença, que nunca é dada.
    if (req.headers['content-type'] !== 'application/octet-stream') throw new Recusado(415, 'Envie application/octet-stream.');
    const { id } = await programa.guarda.ler(url.searchParams.get('video') ?? '');
    const pedido = (url.searchParams.get('nome') ?? '').normalize('NFD').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[.-]+/, '').slice(-80);
    const nome = `entrada/${Date.now().toString(36)}-${pedido || 'arquivo'}`;
    const pasta = programa.guarda.pasta(id);
    const destino = await caminhoSeguro(pasta, nome);
    await mkdir(join(pasta, 'entrada'), { recursive: true });
    let total = 0;
    try {
      await pipeline(
        req,
        async function* contar(origem: AsyncIterable<Buffer>) {
          for await (const p of origem) {
            total += p.length;
            if (total > LIMITE_DO_ARQUIVO) throw new Recusado(413, 'O arquivo passa de 2 GB.');
            yield p;
          }
        },
        createWriteStream(destino, { flags: 'wx' }),
      );
    } catch (erro) {
      await rm(destino, { force: true });
      throw erro;
    }
    responderJson(res, 200, { ok: true, dados: { arquivo: nome, bytes: total }, proximo: 'Use adicionar_midia com este arquivo e a licença.' });
  }

  async function atender(req: IncomingMessage, res: ServerResponse): Promise<void> {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${porta}`);
    const caminho = decodeURIComponent(url.pathname);
    const rota = `${req.method === 'HEAD' ? 'GET' : req.method} ${caminho}`;

    // A prévia fica numa origem isolada ("null"); por isso é a única rota que não confere a origem.
    const previa = /^GET \/previa\/([\w-]+)\/([^/]+)\/(.+)$/.exec(rota);
    if (previa) {
      if (req.headers.host !== `127.0.0.1:${porta}` || !mesmaChave(previa[1] ?? '', chaveDaPrevia)) throw new Recusado(403, 'Prévia não permitida.');
      if (previa[2] === '_motor') {
        const arquivo = previa[3] === 'runtime.js' ? ARQUIVOS_DA_PREVIA['runtime.js'] : NA_PREVIA.arquivos.get(previa[3] ?? '');
        if (!arquivo) throw new Recusado(404, 'Não encontrado.');
        return entregarArquivo(req, res, arquivo, { 'access-control-allow-origin': '*' });
      }
      return entregarPrevia(req, res, previa[2] ?? '', previa[3] ?? '');
    }

    conferirOrigem(req);
    if (rota === 'GET /entrar') {
      const codigo = url.searchParams.get('codigo') ?? '';
      const validade = codigos.get(codigo) ?? 0;
      codigos.delete(codigo);
      if (validade < Date.now()) throw new Recusado(401, 'Este link já foi usado ou venceu. Abra de novo pelo atalho do programa.');
      res.writeHead(303, { location: '/', 'set-cookie': `${cookie()}=${chaveDaPessoa}; HttpOnly; SameSite=Strict; Path=/`, 'cache-control': 'no-store' });
      res.end();
      return;
    }
    if (rota === 'POST /saude') {
      responderJson(res, 200, { ok: true, quem: exigir(req) });
      return;
    }
    if (rota === 'POST /desligar') {
      exigir(req);
      responderJson(res, 200, { ok: true });
      opcoes.desligar();
      return;
    }
    if (rota === 'POST /abrir-tela') {
      exigir(req);
      opcoes.abrirTela(linkDaTela());
      responderJson(res, 200, { ok: true, proximo: 'A tela foi aberta no Google Chrome.' });
      return;
    }
    if (rota === 'GET /api') {
      const lista = operacoesPara(exigir(req)).map(({ nome, titulo, descricao, so_leitura, entrada }) => ({
        nome,
        titulo,
        descricao,
        soLeitura: so_leitura,
        entrada: z.toJSONSchema(entrada, { io: 'input' }),
      }));
      responderJson(res, 200, { previa: `/previa/${chaveDaPrevia}/`, operacoes: lista });
      return;
    }
    if (rota === 'GET /eventos') {
      exigir(req);
      acompanhar(req, res);
      return;
    }
    if (rota === 'POST /arquivos') return receberArquivo(req, res, url);
    if (rota.startsWith('POST /api/')) {
      const autor = exigir(req);
      const r = await executar({ ...programa, autor }, caminho.slice(5), await lerCorpo(req));
      const imagens = r.imagens?.map(({ nome, tipo, bytes }) => ({ nome, tipo, base64: Buffer.from(bytes).toString('base64') }));
      responderJson(res, 200, { ok: true, dados: r.dados, proximo: r.proximo, ...(imagens ? { imagens } : {}) });
      return;
    }
    if (!rota.startsWith('GET /')) throw new Recusado(405, 'Pedido não aceito.');

    if (exigir(req) !== 'pessoa') throw new Recusado(403, 'A tela é da pessoa.');
    if (caminho === '/motor/player.js') return entregarArquivo(req, res, ARQUIVOS_DA_PREVIA['player.js']);
    const exportado = /^\/exportados\/([^/]+)\/([^/]+\.mp4)$/.exec(caminho);
    if (exportado) return entregarArquivo(req, res, await caminhoSeguro(programa.guarda.pasta(exportado[1] ?? ''), `exportados/${exportado[2]}`));
    const pedido = caminho === '/' ? 'index.html' : caminho.slice(1);
    const existe = await stat(opcoes.tela).catch(() => null);
    if (!existe) {
      if (caminho !== '/') throw new Recusado(404, 'Não encontrado.');
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(SEM_TELA);
      return;
    }
    // Ninguém põe a tela dentro de outra página para enganar um clique em "aprovar".
    return entregarArquivo(req, res, await caminhoSeguro(opcoes.tela, pedido), { 'content-security-policy': "frame-ancestors 'none'" });
  }

  const servidor: Server = createServer((req, res) => {
    atender(req, res).catch((erro: unknown) => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (erro instanceof ErroDoPedido) {
        const { codigo, message: mensagem, proximo, dados } = erro;
        responderJson(res, SITUACAO[codigo], { ok: false, erro: { codigo, mensagem, dados }, proximo });
        return;
      }
      const situacao = erro instanceof Recusado ? erro.situacao : erro instanceof URIError ? 400 : 500;
      if (situacao === 500) console.error('[servidor]', erro);
      const mensagem = erro instanceof Recusado ? erro.message : 'O programa tropeçou em um erro inesperado.';
      responderJson(res, situacao, { ok: false, erro: { codigo: 'falhou', mensagem, dados: {} }, proximo: 'Tente de novo. Se repetir, avise a IA.' });
    });
  });

  await new Promise<void>((pronto, falhou) => {
    const tentar = (p: number) => {
      servidor.removeAllListeners('error');
      servidor.once('error', (erro: NodeJS.ErrnoException) => (erro.code === 'EADDRINUSE' && p !== 0 ? tentar(0) : falhou(erro)));
      servidor.listen(p, '127.0.0.1', pronto);
    };
    tentar(opcoes.porta);
  });
  servidor.removeAllListeners('error');
  servidor.on('error', (erro) => console.error('[servidor]', erro));
  ({ port: porta } = servidor.address() as AddressInfo);

  return {
    porta,
    chaveDaIa,
    linkDaTela,
    async fechar() {
      await programa.fila.encerrar();
      servidor.closeAllConnections();
      await new Promise((pronto) => servidor.close(pronto));
    },
  };
}
