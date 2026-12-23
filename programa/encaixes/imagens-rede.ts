/**
 * A única porta do programa para a internet. Só fala https com os endereços das fontes,
 * um pedido de cada vez por fonte, esperando quando mandam e guardando as buscas por um dia.
 */
import { createHash } from 'node:crypto';
import { mkdir, open, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { FalhaDaConexao as FalhaDaFonte } from '../ajustes/conexoes.ts';
import { gravarInteiro, lerJson } from '../guarda/arquivos.ts';

/** Identificação genérica de propósito: sem nome, e-mail, usuário ou endereço de ninguém. */
export const IDENTIFICACAO = 'GeradorDeVideo/0.1 (programa local de edicao de video)';

const UM_DIA = 24 * 3600_000;
const MAIOR_RESPOSTA = 5 * 1024 ** 2;
/** Espera maior que isto não segura o pedido: a fonte é pulada. */
const MAIOR_ESPERA = 8000;

export interface Fonte {
  id: 'wikimedia' | 'pexels' | 'openverse';
  nome: string;
  porMinuto: number;
}

export { FalhaDaFonte };

export type Buscador = (url: string, opcoes: RequestInit) => Promise<Response>;

export interface OpcoesDaRede {
  /** Onde ficam as buscas guardadas e os pedidos de espera. */
  pasta: string;
  buscador?: Buscador | undefined;
  agora?: (() => number) | undefined;
  /** Quanto esperar antes da segunda tentativa. */
  pausa?: number | undefined;
}

export function criarRede({ pasta, buscador = fetch, agora = Date.now, pausa = 3000 }: OpcoesDaRede) {
  const filas = new Map<string, Promise<unknown>>();
  const recentes = new Map<string, number[]>();
  const arquivoDeEsperas = join(pasta, 'esperas.json');
  let esperas: Record<string, number> | null = null;

  const lerEsperas = async () => (esperas ??= ((await lerJson(arquivoDeEsperas).catch(() => null)) ?? {}) as Record<string, number>);

  async function mandarEsperar(fonte: Fonte, segundos: number) {
    const lista = await lerEsperas();
    lista[fonte.id] = agora() + Math.min(Math.max(segundos, 5), 26 * 3600) * 1000;
    await gravarInteiro(arquivoDeEsperas, JSON.stringify(lista)).catch(() => {});
  }

  const falta = (ms: number) =>
    ms > 5400_000 ? `cerca de ${Math.round(ms / 3600_000)} h` : ms > 90_000 ? `${Math.ceil(ms / 60_000)} min` : `${Math.ceil(ms / 1000)} s`;

  async function podePedir(fonte: Fonte, sinal: AbortSignal) {
    const ate = (await lerEsperas())[fonte.id] ?? 0;
    const pausaPedida = ate - agora();
    if (pausaPedida > MAIOR_ESPERA) throw new FalhaDaFonte(`${fonte.nome} pediu para esperar; volta em ${falta(pausaPedida)}.`, true);
    // Poucos segundos: melhor aguardar do que deixar o vídeo sem foto.
    if (pausaPedida > 0) await esperar(pausaPedida, undefined, { signal: sinal });
    const vezes = (recentes.get(fonte.id) ?? []).filter((t) => t > agora() - 60_000);
    if (vezes.length >= fonte.porMinuto) {
      const ms = (vezes[0] as number) + 60_000 - agora();
      if (ms > MAIOR_ESPERA) throw new FalhaDaFonte(`Muitas buscas seguidas em ${fonte.nome}; volta em ${falta(ms)}.`, true);
      await esperar(ms, undefined, { signal: sinal });
    }
    recentes.set(fonte.id, [...vezes, agora()]);
  }

  function naVez<T>(fonte: Fonte, tarefa: () => Promise<T>): Promise<T> {
    const feito = (filas.get(fonte.id) ?? Promise.resolve()).then(tarefa);
    filas.set(fonte.id, feito.catch(() => {}));
    return feito;
  }

  /** Segue redirecionamento à mão: cada endereço novo precisa estar na lista, então nunca cai na rede local. */
  async function abrir(fonte: Fonte, endereco: string, hosts: readonly string[], sinal: AbortSignal, chave?: string, anotarPausa = true): Promise<Response> {
    let url = endereco;
    for (let salto = 0; salto < 4; salto++) {
      const u = URL.parse(url);
      if (!u || u.protocol !== 'https:' || u.port || u.username || u.password || !hosts.includes(u.hostname)) {
        throw new FalhaDaFonte(`${fonte.nome} apontou para um endereço que não é dela. Recusado.`);
      }
      const cabecalhos: Record<string, string> = { 'user-agent': IDENTIFICACAO };
      // A chave só vai para o primeiro endereço, nunca para onde um redirecionamento mandar.
      if (chave && salto === 0) cabecalhos['authorization'] = chave;
      const r = await buscador(u.href, { headers: cabecalhos, redirect: 'manual', signal: sinal });
      if (r.status >= 300 && r.status < 400) {
        await r.body?.cancel();
        url = URL.parse(r.headers.get('location') ?? '', u)?.href ?? '';
        continue;
      }
      if (r.status === 429 || r.status === 503) {
        await r.body?.cancel();
        const pedido = r.headers.get('retry-after') ?? '';
        const segundos = /^\d+$/.test(pedido) ? Number(pedido) : (Date.parse(pedido) - agora()) / 1000;
        if (anotarPausa) await mandarEsperar(fonte, Number.isFinite(segundos) ? segundos : 60);
        throw new FalhaDaFonte(`${fonte.nome} está no limite e pediu para esperar.`, true);
      }
      if (!r.ok) {
        await r.body?.cancel();
        const motivo = r.status === 401 || r.status === 403 ? 'recusou o pedido (chave ou identificação)' : `respondeu com erro ${r.status}`;
        throw new FalhaDaFonte(`${fonte.nome} ${motivo}.`);
      }
      return r;
    }
    throw new FalhaDaFonte(`${fonte.nome} redirecionou vezes demais.`);
  }

  async function* pedacos(r: Response, fonte: Fonte, limite: number) {
    let total = 0;
    if (Number(r.headers.get('content-length') ?? 0) > limite) {
      await r.body?.cancel();
      throw new FalhaDaFonte(`O arquivo de ${fonte.nome} é grande demais.`);
    }
    for await (const pedaco of r.body ?? []) {
      total += pedaco.length;
      if (total > limite) throw new FalhaDaFonte(`O arquivo de ${fonte.nome} é grande demais.`);
      yield pedaco;
    }
  }

  return {
    mandarEsperar,

    /** Quanto falta, em ms, para poder pedir de novo a esta fonte. */
    async falta(fonte: Fonte): Promise<number> {
      const pedida = ((await lerEsperas())[fonte.id] ?? 0) - agora();
      const vezes = (recentes.get(fonte.id) ?? []).filter((t) => t > agora() - 60_000);
      const doMinuto = vezes.length >= fonte.porMinuto ? (vezes[0] as number) + 60_000 - agora() : 0;
      return Math.max(0, pedida, doMinuto);
    },

    /** Resposta JSON de uma busca, guardada por um dia. `conferir` recusa erro que não deve ser guardado. */
    async json(
      fonte: Fonte,
      url: string,
      hosts: readonly string[],
      { sinal, chave, conferir, deNovo = false }: { sinal: AbortSignal; chave?: string | undefined; conferir: (corpo: unknown) => boolean; deNovo?: boolean },
    ): Promise<unknown> {
      const guardada = join(pasta, 'buscas', `${createHash('sha256').update(url).digest('hex').slice(0, 24)}.json`);
      return naVez(fonte, async () => {
        const velha = (await lerJson(guardada).catch(() => null)) as { quando: number; corpo: unknown } | null;
        if (!deNovo && velha && agora() - velha.quando < UM_DIA) return velha.corpo;
        let corpo: unknown;
        let r: Response;
        // "Estou ocupada" chega como resposta normal: vale uma segunda tentativa depois de uma pausa.
        for (let tentativa = 0; ; tentativa++) {
          sinal.throwIfAborted();
          await podePedir(fonte, sinal);
          try {
            r = await abrir(fonte, url, hosts, sinal, chave);
          } catch (erro) {
            // Pediu uma pausa: na volta, podePedir aguarda se for curta e desiste se for longa.
            if (tentativa === 0 && erro instanceof FalhaDaFonte && erro.limite) continue;
            throw erro;
          }
          const partes: Uint8Array[] = [];
          for await (const p of pedacos(r, fonte, MAIOR_RESPOSTA)) partes.push(p);
          try {
            corpo = JSON.parse(Buffer.concat(partes).toString('utf8'));
          } catch {
            throw new FalhaDaFonte(`${fonte.nome} mandou uma resposta ilegível.`);
          }
          if (conferir(corpo)) break;
          if (tentativa > 0) throw new FalhaDaFonte(`${fonte.nome} está ocupada agora.`, true);
          await esperar(pausa, undefined, { signal: sinal });
        }
        // Acabaram as buscas do dia (Openverse avisa no cabeçalho): guarda esta e não pede mais.
        if (r.headers.get('x-ratelimit-available-anon_search') === '0') await mandarEsperar(fonte, 24 * 3600);
        await mkdir(join(pasta, 'buscas'), { recursive: true });
        await gravarInteiro(guardada, JSON.stringify({ quando: agora(), corpo })).catch(() => {});
        return corpo;
      });
    },

    /**
     * Grava o arquivo em `destino`, parando no limite de tamanho.
     * `anotarPausa: false` é para miniatura: uma recusa dela não pode parar as buscas.
     */
    async arquivo(fonte: Fonte, url: string, hosts: readonly string[], destino: string, limite: number, sinal: AbortSignal, anotarPausa = true) {
      return naVez(fonte, async () => {
        sinal.throwIfAborted();
        const r = await abrir(fonte, url, hosts, sinal, undefined, anotarPausa);
        const saida = await open(destino, 'w');
        try {
          for await (const p of pedacos(r, fonte, limite)) await saida.write(p);
        } catch (erro) {
          await saida.close();
          await rm(destino, { force: true });
          throw erro;
        }
        await saida.close();
      });
    },
  };
}

export type Rede = ReturnType<typeof criarRede>;
