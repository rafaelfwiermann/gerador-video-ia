/** Guarda os vídeos em disco: uma pasta por vídeo, uma versão por mudança e o histórico de quem mudou o quê. */
import { randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { mkdir, readdir, rename } from 'node:fs/promises';
import { join } from 'node:path';
import type * as z from 'zod';
import { ErroDoPedido } from '../erros.ts';
import { desfazerPassos, diferenca, nomeDoLugar, soProducao, tocaEm, type Passo } from '../modelo/diferenca.ts';
import { Video } from '../modelo/esquema.ts';
import { linhaDoTempo } from '../modelo/tempo.ts';
import { seguirFalas, validar } from '../modelo/validar.ts';
import { gravarInteiro, lerJson } from './arquivos.ts';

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
}
export interface Pedido {
  versaoLida: number;
  autor: Autor;
  descricao: string;
}
/** O que precisa vir de fora para nascer um vídeo; o resto tem valor padrão. */
export type VideoNovo = Omit<z.input<typeof Video>, 'id' | 'versao' | 'esquema'>;
export type EmConflito = 'avisar' | 'manter_posteriores';

const ID = /^[a-z0-9][a-z0-9-]{0,47}$/;

export const novoId = (prefixo: string): string => `${prefixo}-${randomBytes(4).toString('hex')}`;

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
    await mkdir(this.raiz, { recursive: true });
    const nomes = (await readdir(this.raiz, { withFileTypes: true })).filter((d) => d.isDirectory() && ID.test(d.name));
    const lidos = await Promise.all(nomes.map((d) => this.ler(d.name).catch(() => null)));
    return lidos.filter((v) => v !== null);
  }

  async ler(id: string): Promise<Video> {
    const bruto = await lerJson(join(this.pasta(id), 'video.json'));
    if (bruto === null) {
      throw new ErroDoPedido('nao_encontrado', `O vídeo "${id}" não existe.`, 'Use listar_videos para ver os ids.');
    }
    return Video.parse(bruto);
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
      await this.#conferirVersao(antes, pedido.versaoLida);
      return this.#aplicar(antes, pedido, mudar);
    });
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

  async #aplicar(antes: Video, { autor, descricao }: Omit<Pedido, 'versaoLida'>, mudar: (v: Video) => void): Promise<Video> {
    const rascunho = structuredClone(antes);
    mudar(rascunho);
    rascunho.id = antes.id;
    rascunho.versao = antes.versao + 1;
    seguirFalas(antes, rascunho);
    const depois = validar(rascunho);
    const passos = diferenca(antes, depois);
    if (!passos.length) return antes;
    await this.#gravar(depois, { autor, descricao, passos, desfez: null });
    return depois;
  }

  async historico(id: string): Promise<MudancaNaLista[]> {
    const todas = await this.#mudancas(id);
    const desfeitas = desfeitasDe(todas);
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
      await this.#conferirVersao(hoje, pedido.versaoLida);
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

  /** Tira o vídeo da lista sem apagar os arquivos. */
  mandarParaLixeira(id: string): Promise<string> {
    return this.#emOrdem(id, async () => {
      await this.ler(id);
      const destino = join(this.raiz, '_lixeira', `${id}-${Date.now()}`);
      await mkdir(join(this.raiz, '_lixeira'), { recursive: true });
      await rename(this.pasta(id), destino);
      return destino;
    });
  }

  async #conferirVersao(video: Video, lida: number): Promise<void> {
    if (video.versao === lida) return;
    const novas = (await this.#mudancas(video.id)).filter((m) => m.versao > lida);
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
    await gravarInteiro(join(this.pasta(video.id), 'video.json'), `${JSON.stringify(video, null, 2)}\n`);
    this.eventos.emit('mudou', { video: video.id, versao: video.versao, autor: m.autor, descricao: m.descricao });
  }

  async #mudancas(id: string): Promise<Mudanca[]> {
    const { versao } = await this.ler(id);
    const lidas = await Promise.all(
      Array.from({ length: versao }, (_, i) => lerJson(this.#arquivoDaMudanca(id, i + 1)) as Promise<Mudanca | null>),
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

const perdidas = (video: Video): Map<string, string> =>
  new Map(
    linhaDoTempo(video).cenas.flatMap((c) =>
      c.pecas.filter((p) => p.perdida).map((p) => [`${p.id}/${p.campo}`, p.nome] as const),
    ),
  );
