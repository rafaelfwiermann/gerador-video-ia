/** Guarda os vídeos em disco: uma pasta por vídeo, uma versão por mudança e o histórico de quem mudou o quê. */
import { randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { constants, existsSync } from 'node:fs';
import { cp, mkdir, readdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import * as z from 'zod';
import { ErroDoPedido } from '../erros.ts';
import { desfazerPassos, diferenca, nomeDoLugar, soProducao, tocaEm, type Passo } from '../modelo/diferenca.ts';
import { Video } from '../modelo/esquema.ts';
import { linhaDoTempo } from '../modelo/tempo.ts';
import { conferirForma, seguirFalas, validar } from '../modelo/validar.ts';
import { gravarInteiro, lerJson } from './arquivos.ts';
import { aproveitarProntas } from './prontas.ts';

export type Autor = 'pessoa' | 'ia' | 'programa';

export interface Mudanca {
  versao: number;
  quando: string;
  autor: Autor;
  descricao: string;
  passos: Passo[];
  /** Se esta mudança desfez outra, qual foi. */
  desfez: number | null;
}
export interface MudancaNaLista {
  versao: number;
  quando: string;
  autor: Autor;
  descricao: string;
  desfeita: boolean;
  /** Se é um "desfazer", de qual mudança. Serve para a tela separar desfazer de refazer. */
  desfez: number | null;
  daParaDesfazer: boolean;
  onde: string[];
  /** Separa os botões da tela: desfazer age sobre "mudou"; refazer, sobre "desfez". */
  efeito: Efeito;
}
export type Efeito = 'mudou' | 'desfez' | 'refez';
export interface NaLixeira {
  item: string;
  video: string;
  titulo: string;
  quando: string;
}
export interface VideoComProblema {
  video: string;
  motivo: string;
}
export interface Pedido {
  versaoLida: number;
  autor: Autor;
  descricao: string;
  /** Recusa até quando só o programa gravou voz ou desenho. Para aprovar: ninguém aprova o que não ouviu. */
  exata?: boolean;
}
/** O que precisa vir de fora para nascer um vídeo; o resto tem valor padrão. */
export type VideoNovo = Omit<z.input<typeof Video>, 'id' | 'versao' | 'esquema'>;
export type EmConflito = 'avisar' | 'manter_posteriores';

/** Igual ao video.json, gravada logo depois dele. Só é lida se ele estiver ilegível. */
const COPIA = 'video.copia.json';
const LIXEIRA = '_lixeira';
/** Na lixeira, o nome da pasta é o id do vídeo e o momento em que ele foi apagado. */
const ITEM = /^([a-z0-9][a-z0-9-]{0,47})-(\d{13})$/;
const ID = /^[a-z0-9][a-z0-9-]{0,47}$/;

const apelido = (titulo: string) =>
  titulo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/, '') || 'video';

const naoDa = (motivo: string) => new ErroDoPedido('invalido', motivo, 'Use historico para escolher outra mudança.');

export class Guarda {
  readonly raiz: string;
  readonly eventos = new EventEmitter<{ mudou: [{ video: string; versao: number; autor: Autor; descricao: string }] }>();
  readonly #filas = new Map<string, Promise<unknown>>();

  constructor(raiz: string) {
    this.raiz = raiz;
  }

  pasta(id: string): string {
    if (!ID.test(id)) throw new ErroDoPedido('nao_encontrado', 'Este vídeo não existe.', 'Use listar_videos para ver os ids.');
    return join(this.raiz, id);
  }

  async listar(): Promise<Video[]> {
    return (await this.listarTudo()).videos;
  }

  /** Vídeo que não abre nunca some calado: vem à parte, com o motivo. */
  async listarTudo(): Promise<{ videos: Video[]; comProblema: VideoComProblema[] }> {
    await mkdir(this.raiz, { recursive: true });
    const nomes = (await readdir(this.raiz, { withFileTypes: true })).filter((d) => d.isDirectory() && ID.test(d.name));
    const videos: Video[] = [];
    const comProblema: VideoComProblema[] = [];
    const lidos = await Promise.allSettled(nomes.map((d) => this.ler(d.name)));
    lidos.forEach((r, n) => {
      if (r.status === 'fulfilled') videos.push(r.value);
      // Pasta sem vídeo dentro (criação interrompida) não é um vídeo.
      else if (!(r.reason instanceof ErroDoPedido && r.reason.codigo === 'nao_encontrado')) {
        comProblema.push({ video: nomes[n]?.name ?? '', motivo: r.reason instanceof Error ? r.reason.message : String(r.reason) });
      }
    });
    return { videos, comProblema };
  }

  async ler(id: string): Promise<Video> {
    const pasta = this.pasta(id);
    let estragado = false;
    const abrir = (nome: string) =>
      lerJson(join(pasta, nome)).catch((erro: unknown) => {
        if (!(erro instanceof SyntaxError)) throw erro;
        estragado = true;
        return null;
      });
    // Arquivo ilegível (queda de luz, disco com defeito): vale a cópia, gravada a cada mudança.
    const bruto = (await abrir('video.json')) ?? (await abrir(COPIA));
    if (bruto === null) {
      if (estragado) {
        throw new ErroDoPedido(
          'falhou',
          `O arquivo do vídeo "${id}" está estragado, e a cópia também.`,
          'Não apague a pasta do vídeo: as fotos, os sons e o histórico continuam lá. Mostre este aviso à IA.',
        );
      }
      throw new ErroDoPedido('nao_encontrado', `O vídeo "${id}" não existe.`, 'Use listar_videos para ver os ids.');
    }
    const lido = Video.safeParse(bruto);
    if (lido.success) return lido.data;
    const { esquema } = bruto as { esquema?: unknown };
    throw new ErroDoPedido(
      'falhou',
      esquema === 1
        ? `O arquivo do vídeo "${id}" tem algo que este programa não entende. Nada foi mudado nele.`
        : `O vídeo "${id}" foi feito por outra versão do programa (formato ${String(esquema)}; este abre o formato 1). Nada foi mudado nele.`,
      'Use a versão do programa em que o vídeo foi feito, ou mostre este aviso à IA.',
      { problemas: z.prettifyError(lido.error).slice(0, 2000) },
    );
  }

  async criar(dados: VideoNovo, autor: Autor): Promise<Video> {
    const id = `${apelido(dados.titulo)}-${randomBytes(3).toString('hex')}`;
    const video = validar({ ...dados, esquema: 1, id, versao: 1 });
    const pasta = this.pasta(id);
    await Promise.all(['midia', 'entrada', 'historico'].map((p) => mkdir(join(pasta, p), { recursive: true })));
    await this.#gravar(video, { autor, descricao: 'Criou o vídeo', passos: [], desfez: null });
    return video;
  }

  /** Única porta de entrada para mudar um vídeo. */
  alterar(id: string, pedido: Pedido, mudar: (video: Video) => void): Promise<Video> {
    return this.#emOrdem(id, async () => {
      const antes = await this.ler(id);
      await this.#conferirVersao(antes, pedido);
      return this.#aplicar(antes, pedido, mudar);
    });
  }

  /** Deixa o vídeo como estava logo depois de uma mudança. É uma mudança nova: dá para desfazer. */
  voltarPara(id: string, alvo: number, pedido: Omit<Pedido, 'descricao'>): Promise<Video> {
    return this.#emOrdem(id, async () => {
      const hoje = await this.ler(id);
      await this.#conferirVersao(hoje, pedido);
      const todas = await this.#mudancas(id);
      const escolhida = todas.find((m) => m.versao === alvo);
      const depoisDela = todas.filter((m) => m.versao > alvo).toReversed();
      if (!escolhida || alvo >= hoje.versao) throw naoDa(`Não dá para voltar à mudança ${alvo}.`);
      if (depoisDela.length !== hoje.versao - alvo) throw naoDa('Falta um pedaço do histórico entre esse ponto e hoje.');
      let rascunho = hoje;
      // Da mais nova para a mais antiga, cada uma se desfaz inteira: não há como dar conflito.
      for (const m of depoisDela) {
        const passo = desfazerPassos(rascunho, m.passos);
        if (passo.conflitos.length) throw naoDa(`O histórico não bate com o vídeo na mudança ${m.versao}.`);
        rascunho = passo.video;
      }
      const depois = validar({ ...rascunho, versao: hoje.versao + 1 });
      await aproveitarProntas(this.pasta(id), depois);
      const passos = diferenca(hoje, depois);
      if (!passos.length) throw naoDa('O vídeo já está igual a esse ponto.');
      await this.#gravar(depois, { autor: pedido.autor, descricao: `Voltou ao ponto ${alvo}: ${escolhida.descricao}`.slice(0, 300), passos, desfez: null });
      return depois;
    });
  }

  /** Mudança sobre a versão de hoje, qualquer que seja. Só para trabalho do programa; `mudar` confere se ainda vale. */
  alterarAgora(id: string, pedido: Omit<Pedido, 'versaoLida' | 'exata'>, mudar: (video: Video) => void): Promise<Video> {
    return this.#emOrdem(id, async () => this.#aplicar(await this.ler(id), pedido, mudar));
  }

  /** Espera a vez neste vídeo. Para quem grava ao lado do video.json, como as aprovações. */
  naVez<T>(id: string, fazer: () => Promise<T>): Promise<T> {
    return this.#emOrdem(id, fazer);
  }

  /**
   * Resultado de um trabalho demorado (voz, bloco 3D). Entra por cima da versão de hoje, sem exigir a versão lida,
   * porque só preenche campos que ninguém edita. `mudar` precisa conferir se o pedido ainda vale.
   */
  guardarProducao(id: string, descricao: string, mudar: (video: Video) => void): Promise<Video> {
    return this.#emOrdem(id, async () => {
      const antes = await this.ler(id);
      return this.#aplicar(antes, { autor: 'programa', descricao }, (video) => {
        mudar(video);
        const passos = diferenca(antes, video);
        if (passos.length && !soProducao(passos)) throw new Error('Um trabalho tentou mudar algo além da própria produção.');
      });
    });
  }

  async #aplicar(antes: Video, { autor, descricao, exata = false }: Omit<Pedido, 'versaoLida'>, mudar: (v: Video) => void): Promise<Video> {
    const mexido = structuredClone(antes);
    mudar(mexido);
    mexido.id = antes.id;
    mexido.versao = antes.versao + 1;
    const rascunho = conferirForma(mexido);
    seguirFalas(antes, rascunho);
    const depois = validar(rascunho);
    // Quem aprova viu exatamente esta versão: voz ou desenho pronto depois não pode entrar junto com a aprovação.
    if (!exata) await aproveitarProntas(this.pasta(antes.id), depois);
    const passos = diferenca(antes, depois);
    if (!passos.length) return antes;
    await this.#gravar(depois, { autor, descricao, passos, desfez: null });
    return depois;
  }

  async historico(id: string): Promise<MudancaNaLista[]> {
    const todas = await this.#mudancas(id);
    const desfeitas = desfeitasDe(todas);
    const efeitos = efeitosDe(todas);
    return todas
      .map((m) => ({
        versao: m.versao,
        quando: m.quando,
        autor: m.autor,
        descricao: m.descricao,
        desfeita: desfeitas.has(m.versao),
        desfez: m.desfez,
        daParaDesfazer: m.passos.length > 0 && !desfeitas.has(m.versao) && !soProducao(m.passos),
        onde: [...new Set(m.passos.map((p) => nomeDoLugar(p.tipo === 'valor' || p.tipo === 'ordem' ? p.caminho : [...p.caminho, p.id])))].slice(0, 12),
        efeito: efeitos.get(m.versao) ?? 'mudou',
      }))
      .toReversed();
  }

  /** Desfaz só a mudança escolhida. As posteriores ficam. */
  desfazer(
    id: string,
    alvo: number,
    pedido: Omit<Pedido, 'descricao'>,
    emConflito: EmConflito = 'avisar',
  ): Promise<{ video: Video; avisos: string[] }> {
    return this.#emOrdem(id, async () => {
      const hoje = await this.ler(id);
      await this.#conferirVersao(hoje, pedido);
      const todas = await this.#mudancas(id);
      const mudanca = todas.find((m) => m.versao === alvo);
      if (!mudanca) throw naoDa(`Não existe a mudança ${alvo} neste vídeo.`);
      if (!mudanca.passos.length) throw naoDa('A criação do vídeo não se desfaz.');
      if (soProducao(mudanca.passos)) throw naoDa('Voz e animação geradas não se desfazem; gere de novo se precisar.');
      if (desfeitasDe(todas).has(alvo)) throw naoDa(`A mudança ${alvo} já foi desfeita.`);

      const { video: rascunho, conflitos, desfeitos } = desfazerPassos(hoje, mudanca.passos);
      const depoisDela = todas.filter((m) => m.versao > alvo && !soProducao(m.passos));
      const avisos = conflitos.map((c) => {
        const outra = depoisDela.findLast((m) => tocaEm(m.passos, c.caminho));
        return `${c.onde}: ${c.motivo}${outra ? ` (mudança ${outra.versao}, ${outra.autor}: ${outra.descricao})` : ''}`;
      });
      const dados = { mudanca: alvo, versaoAtual: hoje.versao, conflitos: avisos };
      if (conflitos.length && (emConflito === 'avisar' || desfeitos === 0)) {
        throw new ErroDoPedido(
          'conflito',
          `Nada foi desfeito: há mudança posterior no mesmo ponto.\n${avisos.join('\n')}`,
          desfeitos === 0
            ? 'Desfaça primeiro a mudança posterior, ou edite este ponto direto.'
            : 'Mostre isto à pessoa. Para desfazer só o resto e manter o que veio depois, repita com emConflito "manter_posteriores".',
          dados,
        );
      }
      rascunho.versao = hoje.versao + 1;
      seguirFalas(hoje, rascunho, true);
      let depois: Video;
      try {
        depois = validar(rascunho);
      } catch (erro) {
        if (!(erro instanceof ErroDoPedido)) throw erro;
        throw new ErroDoPedido(
          'conflito',
          `Nada foi desfeito: algo feito depois depende desta mudança.\n${erro.message}`,
          'Mude ou desfaça primeiro o que depende dela.',
          dados,
        );
      }
      await aproveitarProntas(this.pasta(id), depois);
      const passos = diferenca(hoje, depois);
      if (!passos.length) throw naoDa('Esta mudança já não tem efeito no vídeo de hoje.');
      const jaPerdidas = perdidas(hoje);
      for (const [peca, nome] of perdidas(depois)) {
        if (!jaPerdidas.has(peca)) avisos.push(`${nome}: a palavra em que estava preso saiu da fala. Escolha outra.`);
      }
      await this.#gravar(depois, {
        autor: pedido.autor,
        descricao: `Desfez a mudança ${alvo}: ${mudanca.descricao}`,
        passos,
        desfez: alvo,
      });
      return { video: depois, avisos };
    });
  }

  /** Outro vídeo igual, em outra pasta. Começa sem histórico e sem aprovação. */
  copiar(id: string, titulo: string | null, autor: Autor): Promise<Video> {
    return this.#emOrdem(id, async () => {
      const original = await this.ler(id);
      const nome = titulo ?? `${original.titulo.slice(0, 190)} (cópia)`;
      const novo = validar({ ...original, titulo: nome, id: `${apelido(nome)}-${randomBytes(3).toString('hex')}`, versao: 1 });
      const pasta = this.pasta(novo.id);
      try {
        await Promise.all(['entrada', 'historico'].map((p) => mkdir(join(pasta, p), { recursive: true })));
        // Onde o disco permite, a cópia não ocupa espaço até alguém mudar o arquivo.
        await cp(join(this.pasta(id), 'midia'), join(pasta, 'midia'), { recursive: true, mode: constants.COPYFILE_FICLONE });
        await this.#gravar(novo, { autor, descricao: `Copiou de ${original.titulo}`.slice(0, 300), passos: [], desfez: null });
      } catch (erro) {
        await rm(pasta, { recursive: true, force: true }).catch(() => {});
        throw erro;
      }
      return novo;
    });
  }

  async listarLixeira(): Promise<NaLixeira[]> {
    const nomes = await readdir(join(this.raiz, LIXEIRA)).catch(() => []);
    const lidos = nomes.flatMap((item) => {
      const [, video, quando] = ITEM.exec(item) ?? [];
      return video && quando ? [{ item, video, quando: Number(quando) }] : [];
    });
    return Promise.all(
      lidos
        .toSorted((a, b) => b.quando - a.quando)
        .map(async ({ item, video, quando }) => {
          const lido = (await lerJson(join(this.raiz, LIXEIRA, item, 'video.json')).catch(() => null)) as { titulo?: unknown } | null;
          return { item, video, titulo: typeof lido?.titulo === 'string' ? lido.titulo : video, quando: new Date(quando).toISOString() };
        }),
    );
  }

  recuperar(item: string, autor: Autor): Promise<Video> {
    const [, id = ''] = ITEM.exec(item) ?? [];
    return this.#emOrdem(id, async () => {
      const origem = join(this.raiz, LIXEIRA, item);
      if (!id || !existsSync(origem)) throw new ErroDoPedido('nao_encontrado', 'Este vídeo não está na lixeira.', 'Use listar_lixeira para ver o que há nela.');
      if (existsSync(this.pasta(id))) {
        throw new ErroDoPedido('conflito', 'Já existe um vídeo com este mesmo id na lista. Nada foi trocado.', 'Mande o que está na lista para a lixeira antes, se quiser este de volta.');
      }
      await rename(origem, this.pasta(id));
      const video = await this.ler(id);
      this.eventos.emit('mudou', { video: id, versao: video.versao, autor, descricao: 'Voltou da lixeira' });
      return video;
    });
  }

  /** Tira o vídeo da lista sem apagar os arquivos. Devolve o nome dele na lixeira. */
  mandarParaLixeira(id: string): Promise<string> {
    return this.#emOrdem(id, async () => {
      await this.ler(id);
      const item = `${id}-${Date.now()}`;
      await mkdir(join(this.raiz, LIXEIRA), { recursive: true });
      await rename(this.pasta(id), join(this.raiz, LIXEIRA, item));
      return item;
    });
  }

  async #conferirVersao(video: Video, { versaoLida: lida, exata = false }: Pick<Pedido, 'versaoLida' | 'exata'>): Promise<void> {
    if (video.versao === lida) return;
    const novas = (await this.#mudancas(video.id)).filter((m) => m.versao > lida);
    // Voz e desenho que ficaram prontos não mudam nada do que alguém escreveu. Faltando um registro, não dá para saber.
    const soDoPrograma = novas.length === video.versao - lida && novas.every((m) => m.autor === 'programa' && soProducao(m.passos));
    if (!exata && novas.length > 0 && soDoPrograma) return;
    throw new ErroDoPedido(
      'versao_velha',
      `Você leu a versão ${lida}, mas o vídeo já está na ${video.versao}. Nada foi mudado.`,
      'Leia o vídeo de novo, confira o que mudou e repita o pedido com a versão atual.',
      {
        versaoAtual: video.versao,
        mudancas: novas.map((m) => ({ versao: m.versao, autor: m.autor, descricao: m.descricao })),
      },
    );
  }

  #arquivoDaMudanca = (id: string, versao: number) =>
    join(this.pasta(id), 'historico', `${String(versao).padStart(6, '0')}.json`);

  // A mudança é gravada antes do vídeo. Se o programa cair no meio, o vídeo continua na versão anterior
  // e a mudança que sobrou é ignorada (e depois substituída).
  async #gravar(video: Video, m: Omit<Mudanca, 'versao' | 'quando'>): Promise<void> {
    const mudanca: Mudanca = { versao: video.versao, quando: new Date().toISOString(), ...m };
    await gravarInteiro(this.#arquivoDaMudanca(video.id, video.versao), `${JSON.stringify(mudanca)}\n`);
    const texto = `${JSON.stringify(video, null, 2)}\n`;
    await gravarInteiro(join(this.pasta(video.id), 'video.json'), texto);
    // A mudança já está salva: falhar a cópia não pode virar "não salvou".
    await gravarInteiro(join(this.pasta(video.id), COPIA), texto).catch((erro: unknown) => console.error('[guarda] cópia:', erro));
    this.eventos.emit('mudou', { video: video.id, versao: video.versao, autor: m.autor, descricao: m.descricao });
  }

  async #mudancas(id: string): Promise<Mudanca[]> {
    const { versao } = await this.ler(id);
    const lidas = await Promise.all(
      Array.from({ length: versao }, async (_, i) => {
        // Uma mudança ilegível só não pode ser desfeita; as outras continuam valendo.
        const lida = await lerJson(this.#arquivoDaMudanca(id, i + 1)).catch((erro: unknown) => {
          if (erro instanceof SyntaxError) return null;
          throw erro;
        });
        return lida as Mudanca | null;
      }),
    );
    return lidas.filter((m) => m !== null);
  }

  /** Um pedido por vez em cada vídeo; vídeos diferentes andam juntos. */
  #emOrdem<T>(id: string, fazer: () => Promise<T>): Promise<T> {
    const anterior = this.#filas.get(id) ?? Promise.resolve();
    const minha = anterior.then(fazer, fazer);
    this.#filas.set(id, minha);
    const limpar = () => {
      if (this.#filas.get(id) === minha) this.#filas.delete(id);
    };
    minha.then(limpar, limpar);
    return minha;
  }
}

/** Uma mudança está desfeita se a mudança que a desfez ainda vale. */
function desfeitasDe(todas: Mudanca[]): Set<number> {
  const desfeitas = new Set<number>();
  for (const m of todas.toReversed()) if (m.desfez !== null && !desfeitas.has(m.versao)) desfeitas.add(m.desfez);
  return desfeitas;
}

/** Desfazer um "desfez" refaz; desfazer um "refez" desfaz de novo. */
function efeitosDe(todas: Mudanca[]): Map<number, Efeito> {
  const efeitos = new Map<number, Efeito>();
  for (const m of todas) efeitos.set(m.versao, m.desfez === null ? 'mudou' : efeitos.get(m.desfez) === 'desfez' ? 'refez' : 'desfez');
  return efeitos;
}

/** Que mudança os botões desfazer e refazer da tela devem pedir agora. */
export function botoes(lista: MudancaNaLista[]): { desfazer: number | null; refazer: number | null } {
  const maisNova = (efeito: Efeito) => lista.find((m) => m.daParaDesfazer && m.efeito === efeito)?.versao ?? null;
  return { desfazer: maisNova('mudou'), refazer: maisNova('desfez') };
}

const perdidas = (video: Video): Map<string, string> =>
  new Map(
    linhaDoTempo(video).cenas.flatMap((c) =>
      c.pecas.filter((p) => p.perdida).map((p) => [`${p.id}/${p.campo}`, p.nome] as const),
    ),
  );
