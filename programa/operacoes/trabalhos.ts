/** Os trabalhos demorados: gravar vozes, achar fotos e animar cenas. Cada um pode ser pedido só ou em sequência. */
import { readFile } from 'node:fs/promises';
import { setTimeout as esperar } from 'node:timers/promises';
import type { CenaParaEscolher, ContextoDoTrabalho, ImagemAchada, PedidoDeAnimacao } from '../encaixes/tipos.ts';
import { ErroDoPedido } from '../erros.ts';
import type { Fila, Trabalho } from '../fila.ts';
import { novoId } from '../guarda/ids.ts';
import { copiarParaMidia } from '../guarda/midias.ts';
import { acharPronta, guardarPronta } from '../guarda/prontas.ts';
import type { Bloco, Cena, CenaAnimada, Gravacao, Midia, Video } from '../modelo/esquema.ts';
import { gravacaoVale, impressao, pedidoDeVoz } from '../modelo/impressao.ts';
import { separar } from '../modelo/palavras.ts';
import { falas, semFoto } from '../modelo/percorrer.ts';
import { blocoVale, pedidoDeAnimacao } from '../modelo/producao.ts';
import { linhaDoTempo } from '../modelo/tempo.ts';
import { duracaoDoWav } from '../som.ts';
import type { Contexto } from './tipos.ts';

export type Pedida = { trabalho: Trabalho; jaIndo: boolean };

/** Reaproveita o trabalho em andamento só se ele já vai fazer tudo que foi pedido agora. */
export function emUmTrabalho(ctx: Contexto, pedido: Parameters<Fila['adicionar']>[0], fazer: Parameters<Fila['adicionar']>[1]): Pedida {
  const jaIndo = ctx.fila.quemFaz(pedido.video, pedido.tipo, pedido.cobre);
  return { trabalho: jaIndo ?? ctx.fila.adicionar(pedido, fazer), jaIndo: jaIndo !== undefined };
}

/** Uma peça que falha não impede as outras. Três seguidas mostram que o problema é o motor, e aí para. */
class Falhas {
  readonly #mensagens: string[] = [];
  #seguidas = 0;

  async tentar<T>(sinal: AbortSignal, fazer: () => Promise<T>): Promise<T | null> {
    if (this.#seguidas >= 3) return null;
    try {
      const feito = await fazer();
      this.#seguidas = 0;
      return feito;
    } catch (erro) {
      sinal.throwIfAborted();
      console.error('[trabalho]', erro);
      this.#mensagens.push(erro instanceof Error ? erro.message : String(erro));
      this.#seguidas++;
      return null;
    }
  }

  /** No fim de tudo: o que ficou pronto já está salvo, e a pessoa fica sabendo do que faltou. */
  contar(total: number, nome: string): void {
    const [primeira] = this.#mensagens;
    if (!primeira) return;
    throw new ErroDoPedido('falhou', `${this.#mensagens.length} de ${total} ${nome} falharam. ${primeira}`, 'O resto ficou pronto. Veja quais em andamento e peça de novo: só o que falta é refeito.');
  }
}

/* ---------- voz ---------- */

async function gravarFala(ctx: Contexto, pasta: string, pedido: ReturnType<typeof pedidoDeVoz>, trabalho: ContextoDoTrabalho, deNovo = false): Promise<Gravacao> {
  const { voz, palavras } = ctx.encaixes;
  const marca = impressao(pedido);
  const motor = `${voz.nome} + ${palavras.nome}`;
  const pronta = await acharPronta(pasta, 'vozes', marca);
  if (pronta?.motor === motor && !deNovo) return pronta;
  return ctx.fila.peca('voz', marca, trabalho.sinal, () => gravarDeFato(ctx, pasta, pedido, trabalho));
}

async function gravarDeFato(ctx: Contexto, pasta: string, pedido: ReturnType<typeof pedidoDeVoz>, trabalho: ContextoDoTrabalho): Promise<Gravacao> {
  const { voz, palavras } = ctx.encaixes;
  const { arquivo } = await voz.gravar(
    { texto: pedido.texto, jeito: pedido.jeito, voz: pedido.voz?.id ?? '', velocidade: pedido.voz?.velocidade ?? 1 },
    trabalho,
  );
  const duracao = duracaoDoWav(await readFile(arquivo));
  if (!duracao) throw new Error('O motor de voz não devolveu um WAV válido.');
  const soltas = separar(pedido.texto);
  const medidas = await palavras.medir({ arquivo, texto: pedido.texto, palavras: soltas, duracao }, trabalho);
  const emOrdem = medidas.every((p, i) => p.fim >= p.inicio && p.inicio >= (medidas[i - 1]?.inicio ?? 0) && p.fim <= duracao + 0.05);
  if (medidas.length !== soltas.length || !emOrdem) {
    throw new Error(`O medidor devolveu ${medidas.length} palavra(s) para ${soltas.length}, ou fora de ordem.`);
  }
  const copia = await copiarParaMidia(pasta, arquivo, 'vozes');
  const gravacao: Gravacao = {
    arquivo: copia.arquivo,
    sha256: copia.sha256,
    duracao,
    palavras: medidas.map((p, i) => ({ texto: soltas[i] ?? p.texto, inicio: p.inicio, fim: p.fim })),
    pedido: impressao(pedido),
    motor: `${voz.nome} + ${palavras.nome}`,
    deMentira: voz.deMentira || palavras.deMentira,
  };
  await guardarPronta(pasta, 'vozes', gravacao);
  return gravacao;
}

/** Com o motor real ligado, a voz de teste conta como falta. */
export function vozesQueFaltam({ encaixes }: Contexto, video: Video) {
  const deVerdade = !encaixes.voz.deMentira && !encaixes.palavras.deMentira;
  return falas(video).filter(({ fala }) => !gravacaoVale(video, fala) || (deVerdade && fala.gravacao?.deMentira));
}

export function gerarVozes(ctx: Contexto, video: Video): Pedida {
  const faltam = vozesQueFaltam(ctx, video);
  if (!faltam.length) throw new ErroDoPedido('invalido', 'Todas as vozes já estão gravadas.', 'Siga para as cenas ou use verificar.');
  const cobre = faltam.map(({ fala }) => impressao(pedidoDeVoz(video, fala)));
  return emUmTrabalho(ctx, { video: video.id, tipo: 'vozes', faixa: 'pesada', cobre }, (trabalho) => gravarVozes(ctx, video.id, trabalho));
}

export async function gravarVozes(ctx: Contexto, id: string, trabalho: ContextoDoTrabalho) {
  const prontas = new Map<string, Gravacao>();
  const falhas = new Falhas();
  // Pode ter esperado na fila: vale o que falta agora, não o que faltava no pedido.
  const agora = vozesQueFaltam(ctx, await ctx.guarda.ler(id));
  for (const [n, { fala: { id: idDaFala } }] of agora.entries()) {
    trabalho.sinal.throwIfAborted();
    trabalho.progresso(n / agora.length, `Gravando a fala ${n + 1} de ${agora.length}`);
    const hoje = await ctx.guarda.ler(id);
    const fala = falas(hoje).find((f) => f.fala.id === idDaFala)?.fala;
    if (!fala) continue;
    const pronta = await falhas.tentar(trabalho.sinal, () => gravarFala(ctx, ctx.guarda.pasta(id), pedidoDeVoz(hoje, fala), trabalho));
    if (pronta) prontas.set(idDaFala, pronta);
  }
  trabalho.sinal.throwIfAborted();
  const { depois, entraram } = await porVozes(ctx, id, prontas);
  falhas.contar(agora.length, 'fala(s)');
  return { gravadas: entraram, mudaramNoMeio: prontas.size - entraram, versao: depois.versao, duracao: linhaDoTempo(depois).duracao };
}

async function porVozes(ctx: Contexto, id: string, prontas: Map<string, Gravacao>): Promise<{ depois: Video; entraram: number }> {
  let entraram = 0;
  const depois = await ctx.guarda.guardarProducao(id, `Gravou ${prontas.size} fala(s)`, (v) => {
    for (const { fala } of falas(v)) {
      const nova = prontas.get(fala.id);
      // Se o texto mudou enquanto gravava, esta gravação não serve mais.
      if (nova && nova.pedido === impressao(pedidoDeVoz(v, fala))) {
        fala.gravacao = nova;
        entraram++;
      }
    }
  });
  return { depois, entraram };
}

/** Grava outra vez a mesma fala, sem aproveitar a gravação guardada. */
export function regravarFala(ctx: Contexto, video: Video, idDaFala: string): Trabalho {
  const achar = (v: Video) => falas(v).find(({ fala }) => fala.id === idDaFala)?.fala;
  if (!achar(video)) throw new ErroDoPedido('nao_encontrado', `Não existe a fala "${idDaFala}".`, 'Use ler_cena para ver as falas.');
  const cobre = [`regravar ${idDaFala}`];
  return emUmTrabalho(ctx, { video: video.id, tipo: 'vozes', faixa: 'pesada', cobre }, async (trabalho) => {
    const hoje = await ctx.guarda.ler(video.id);
    const fala = achar(hoje);
    if (!fala) return { gravadas: 0, mudaramNoMeio: 1 };
    trabalho.progresso(0.1, 'Gravando a fala de novo');
    const nova = await gravarFala(ctx, ctx.guarda.pasta(video.id), pedidoDeVoz(hoje, fala), trabalho, true);
    trabalho.sinal.throwIfAborted();
    const { depois, entraram } = await porVozes(ctx, video.id, new Map([[idDaFala, nova]]));
    return { gravadas: entraram, mudaramNoMeio: 1 - entraram, versao: depois.versao };
  }).trabalho;
}

/* ---------- animação 3D ---------- */

export function cenasQueFaltam({ encaixes }: Contexto, video: Video): CenaAnimada[] {
  return video.cenas
    .filter((c) => c.tipo === 'historia_animada')
    .filter((c) => !blocoVale(video, c) || (!encaixes.motor3d.deMentira && c.animacao.bloco?.deMentira));
}
const temVoz = (video: Video, cena: CenaAnimada) => cena.falas.every((f) => gravacaoVale(video, f));

async function desenharCena(ctx: Contexto, pasta: string, pedido: PedidoDeAnimacao, trabalho: ContextoDoTrabalho): Promise<Bloco> {
  const { motor3d } = ctx.encaixes;
  const marca = impressao(pedido);
  const pronto = await acharPronta(pasta, 'blocos', marca);
  if (pronto?.motor === motor3d.nome) return pronto;
  return ctx.fila.peca('desenho', marca, trabalho.sinal, () => desenharDeFato(ctx, pasta, pedido, trabalho));
}

async function desenharDeFato(ctx: Contexto, pasta: string, pedido: PedidoDeAnimacao, trabalho: ContextoDoTrabalho): Promise<Bloco> {
  const { motor3d } = ctx.encaixes;
  const feito = await motor3d.animar(pedido, trabalho);
  if (Math.abs(feito.duracao - pedido.duracao) > 1 / pedido.quadrosPorSegundo) {
    throw new Error(`O motor 3D devolveu ${feito.duracao} s; a cena tem ${pedido.duracao} s.`);
  }
  const { arquivo, sha256, tipo } = await copiarParaMidia(pasta, feito.arquivo, 'blocos');
  if (tipo !== 'video') throw new Error('O motor 3D não devolveu um vídeo.');
  const bloco: Bloco = { arquivo, sha256, duracao: feito.duracao, pedido: impressao(pedido), motor: motor3d.nome, deMentira: motor3d.deMentira };
  await guardarPronta(pasta, 'blocos', bloco);
  return bloco;
}

export function gerarAnimacoes(ctx: Contexto, video: Video): Pedida {
  const faltam = cenasQueFaltam(ctx, video);
  if (!faltam.length) throw new ErroDoPedido('invalido', 'Não há animação para fazer.', 'Use verificar para ver o que falta.');
  const semVoz = faltam.find((c) => !temVoz(video, c));
  if (semVoz) {
    throw new ErroDoPedido('invalido', `A cena ${semVoz.id} ainda não tem a voz gravada, e a animação obedece à voz.`, 'Use gerar com oQue "vozes" primeiro.');
  }
  const cobre = faltam.map((c) => impressao(pedidoDeAnimacao(video, c)));
  return emUmTrabalho(ctx, { video: video.id, tipo: 'animacoes', faixa: 'pesada', cobre }, (trabalho) => animarCenas(ctx, video.id, trabalho));
}

export async function animarCenas(ctx: Contexto, video: string, trabalho: ContextoDoTrabalho) {
  let entraram = 0;
  let mudaramNoMeio = 0;
  const falhas = new Falhas();
  const agora = cenasQueFaltam(ctx, await ctx.guarda.ler(video));
  for (const [n, { id }] of agora.entries()) {
    trabalho.sinal.throwIfAborted();
    // Vale o último pedido: a cena pode ter mudado enquanto as outras eram feitas.
    const hoje = await ctx.guarda.ler(video);
    // O mesmo recado do editor: qual cena, quantas depois dela e quanto falta.
    const numero = hoje.cenas.findIndex((c) => c.id === id) + 1;
    const duracoes = new Map(linhaDoTempo(hoje).cenas.map((c) => [c.id, c.duracao]));
    const depois = agora.length - n - 1;
    const parte = (f: number) => {
      const falta = agora.slice(n).reduce((s, c, i) => s + (duracoes.get(c.id) ?? 0) * (i ? 1 : 1 - f), 0) * ctx.fila.ritmo.desenho;
      const quanto = falta < 90 ? `${Math.max(1, Math.round(falta))} s` : `${Math.round(falta / 60)} min`;
      trabalho.progresso((n + f) / agora.length, `Desenhando a cena ${numero}${depois ? ` e mais ${depois}` : ''} · ${quanto}`);
    };
    parte(0);
    const cena = cenasQueFaltam(ctx, hoje).find((c) => c.id === id);
    if (!cena || !temVoz(hoje, cena)) {
      mudaramNoMeio++;
      continue;
    }
    const bloco = await falhas.tentar(trabalho.sinal, () => desenharCena(ctx, ctx.guarda.pasta(video), pedidoDeAnimacao(hoje, cena), { ...trabalho, progresso: parte }));
    if (!bloco) continue;
    trabalho.sinal.throwIfAborted();
    // Salva cena por cena: se parar no meio, o que ficou pronto fica.
    let entrou = false;
    await ctx.guarda.guardarProducao(video, `Animou a cena ${cena.titulo || id}`, (v) => {
      const atual = v.cenas.find((c) => c.id === id);
      if (atual?.tipo !== 'historia_animada' || impressao(pedidoDeAnimacao(v, atual)) !== bloco.pedido) return;
      atual.animacao.bloco = bloco;
      entrou = true;
    });
    if (entrou) entraram++;
    else mudaramNoMeio++;
  }
  falhas.contar(agora.length, 'cena(s)');
  return { animadas: entraram, mudaramNoMeio };
}

/* ---------- fotos ---------- */

const MOVIMENTOS = ['aproxima', 'direita', 'afasta', 'esquerda'] as const;

/** Quantas cenas vão em cada pergunta à IA: junta para gastar pouco do plano. */
const CENAS_POR_PERGUNTA = 6;

interface Procurada {
  cena: Cena;
  busca: string;
  candidatas: ImagemAchada[];
  /** Os índices que a IA aceitou, do melhor ao pior. null: sem resposta, vale a ordem da busca. */
  servem: number[] | null;
}

/** A IA olha as candidatas, várias cenas de uma vez. Se ela falhar, fica tudo sem resposta. */
async function julgar(ctx: Contexto, procuradas: Procurada[], trabalho: ContextoDoTrabalho): Promise<void> {
  const { olheiro, imagens } = ctx.encaixes;
  const comCandidatas = procuradas.filter((p) => p.candidatas.length);
  if (!olheiro) return;
  for (let i = 0; i < comCandidatas.length; i += CENAS_POR_PERGUNTA) {
    const lote = comCandidatas.slice(i, i + CENAS_POR_PERGUNTA);
    trabalho.progresso(0.5 + (0.3 * i) / comCandidatas.length, 'A IA está olhando as fotos');
    const perguntas: CenaParaEscolher[] = [];
    for (const { cena, busca, candidatas } of lote) {
      const olhadas: CenaParaEscolher['candidatas'] = [];
      for (const c of candidatas) {
        trabalho.sinal.throwIfAborted();
        olhadas.push({ titulo: c.titulo, fonte: c.licenca.fonte, miniatura: (await imagens.miniatura?.(c, trabalho)) ?? null });
      }
      perguntas.push({ fala: cena.falas.map((f) => f.texto).join(' '), busca, candidatas: olhadas });
    }
    try {
      const respostas = await olheiro.escolher(perguntas, trabalho);
      lote.forEach((p, n) => (p.servem = respostas[n] ?? null));
    } catch (erro) {
      trabalho.sinal.throwIfAborted();
      console.error('[fotos] a IA não respondeu', erro);
      // Uma pergunta que falha costuma ser conta ou limite: as outras falhariam igual.
      return;
    }
  }
}

/** Baixa a primeira da ordem que o vídeo ainda não usa. */
async function baixarFoto(ctx: Contexto, video: string, { busca, candidatas, servem }: Procurada, usadas: Set<string>, trabalho: ContextoDoTrabalho): Promise<Omit<Midia, 'id'> | null> {
  const ordem = servem ? servem.flatMap((i) => candidatas[i] ?? []) : candidatas;
  for (const imagem of ordem.filter((i) => !usadas.has(i.ref)).slice(0, 3)) {
    try {
      const { arquivo } = await ctx.encaixes.imagens.baixar(imagem, trabalho);
      const copia = await copiarParaMidia(ctx.guarda.pasta(video), arquivo);
      if (copia.tipo !== 'imagem') continue;
      usadas.add(imagem.ref);
      return { nome: imagem.titulo.slice(0, 200) || busca, licenca: imagem.licenca, duracao: null, ...copia };
    } catch (erro) {
      trabalho.sinal.throwIfAborted();
      console.error('[fotos]', erro);
    }
  }
  return null;
}

/**
 * Põe uma foto em cada cena que pediu uma. Entra tudo em uma mudança só, para um desfazer tirar todas.
 * `recusadas` lembra o que a IA já não quis, para não perguntar de novo. `so` limita às cenas dadas.
 */
export async function porFotos(ctx: Contexto, id: string, trabalho: ContextoDoTrabalho, recusadas = new Set<string>(), so?: readonly string[]) {
  const faltam = semFoto(await ctx.guarda.ler(id)).filter((c) => !so || so.includes(c.id));
  const achadas = new Map<string, Omit<Midia, 'id'>>();
  const usadas = new Set<string>();
  const naPausa = new Set<string>();
  /** A primeira falha da busca, para a tela contar por que faltaram fotos. */
  let motivo: string | null = null;
  let aIaRecusou = false;

  // Na segunda volta, quem ficou sem foto procura pelas alternativas mais amplas da busca.
  for (const volta of [0, 1]) {
    const procuradas: Procurada[] = [];
    for (const cena of faltam.filter((c) => !achadas.has(c.id))) {
      const busca = cena.tipo === 'imagens_reais' ? cena.busca.split('|').slice(volta).join('|').trim() : '';
      if (!busca) continue;
      trabalho.sinal.throwIfAborted();
      trabalho.progresso((0.5 * procuradas.length) / faltam.length, `Procurando a foto ${faltam.indexOf(cena) + 1} de ${faltam.length}`);
      // Uma busca que falha não derruba as outras; a cena fica apontada em verificar.
      const lista = await ctx.encaixes.imagens.buscar({ texto: busca, quantos: 6 }, trabalho.sinal).catch((erro: unknown) => {
        trabalho.sinal.throwIfAborted();
        console.error('[fotos]', erro);
        motivo ??= erro instanceof ErroDoPedido ? erro.message : 'A busca de fotos falhou.';
        return [] as ImagemAchada[];
      });
      if ((await ctx.encaixes.imagens.pausa?.()) ?? 0) naPausa.add(cena.id);
      const candidatas = lista.filter((i) => i.licenca.uso !== 'desconhecido' && !usadas.has(i.ref) && !recusadas.has(`${cena.id} ${i.ref}`));
      procuradas.push({ cena, busca, candidatas, servem: null });
    }
    await julgar(ctx, procuradas, trabalho);
    for (const p of procuradas) {
      const foto = await baixarFoto(ctx, id, p, usadas, trabalho);
      if (foto) achadas.set(p.cena.id, foto);
      p.candidatas.forEach((c, i) => {
        if (p.servem && !p.servem.includes(i)) recusadas.add(`${p.cena.id} ${c.ref}`);
      });
      if (!foto && p.servem && p.candidatas.length) aIaRecusou = true;
    }
    // Sem a IA, a segunda volta não muda nada: a busca já vai da específica à ampla.
    if (!ctx.encaixes.olheiro) break;
  }

  let entraram = 0;
  if (achadas.size) {
    await ctx.guarda.alterarAgora(id, { autor: 'programa', descricao: `Achou ${achadas.size} foto(s)` }, (v) => {
      for (const cena of semFoto(v)) {
        const foto = achadas.get(cena.id);
        if (!foto) continue;
        const igual = v.midias.find((m) => m.sha256 === foto.sha256);
        const midia = igual?.id ?? novoId('foto');
        if (!igual) v.midias.push({ id: midia, ...foto });
        const camera = MOVIMENTOS[entraram % MOVIMENTOS.length] ?? 'aproxima';
        cena.elementos.unshift({ id: novoId('peca'), tipo: 'foto', midia, camera, zoom: 1, foco: { x: 50, y: 50 }, entra: { em: 'cena', ponto: 'inicio' }, sai: null });
        entraram++;
      }
    });
  }
  const sobraram = faltam.filter((c) => !achadas.has(c.id)).map((c) => c.id);
  if (sobraram.length && aIaRecusou) motivo ??= 'A IA olhou as fotos achadas e nenhuma combinava com a cena.';
  return { fotos: entraram, semFoto: sobraram, porqueSemFoto: motivo, naPausa: sobraram.filter((c) => naPausa.has(c)), recusadas };
}

type Fotos = Awaited<ReturnType<typeof porFotos>>;

/** Espera a pausa que a fonte pediu (até 2 minutos, no máximo três vezes) e procura só o que ela deixou faltando. */
async function completarFotos(ctx: Contexto, id: string, fotos: Fotos, trabalho: ContextoDoTrabalho): Promise<void> {
  for (let vez = 0; vez < 3 && fotos.naPausa.length; vez++) {
    const ms = (await ctx.encaixes.imagens.pausa?.()) ?? 0;
    if (ms) {
      trabalho.progresso(0, `A fonte de fotos pediu uma pausa: esperando ${Math.ceil(ms / 1000)} s para completar`);
      await esperar(ms + 500, undefined, { signal: trabalho.sinal });
    }
    const mais = await porFotos(ctx, id, trabalho, fotos.recusadas, fotos.naPausa);
    fotos.fotos += mais.fotos;
    fotos.semFoto = fotos.semFoto.filter((c) => !fotos.naPausa.includes(c) || mais.semFoto.includes(c));
    fotos.porqueSemFoto = fotos.semFoto.length ? (mais.porqueSemFoto ?? fotos.porqueSemFoto) : null;
    fotos.naPausa = mais.naPausa;
  }
}

/* ---------- tudo, na ordem ---------- */

/** Um pedaço da barra de progresso do trabalho inteiro. */
const fatia = (t: ContextoDoTrabalho, de: number, ate: number): ContextoDoTrabalho => ({
  ...t,
  progresso: (f, texto) => t.progresso(de + (ate - de) * f, texto),
});

/** Vozes, depois fotos, depois desenhos: a voz vem antes porque tudo se prende às palavras dela. */
export function produzirTudo(ctx: Contexto, video: Video): Trabalho {
  // A impressão do vídeo inteiro: se ele mudar durante o trabalho, um pedido novo entra na fila.
  const pedido = { video: video.id, tipo: 'produzir', faixa: 'pesada', cobre: [impressao({ ...video, versao: 0 })] } as const;
  return emUmTrabalho(ctx, { ...pedido, cobre: [...pedido.cobre] }, async (t) => {
    // Uma etapa com falha não impede as seguintes; a falha aparece no fim.
    let falha: unknown = null;
    const etapa = <T>(fazer: Promise<T>) =>
      fazer.catch((erro: unknown) => {
        t.sinal.throwIfAborted();
        falha ??= erro;
        return null;
      });
    const vozes = await etapa(gravarVozes(ctx, video.id, fatia(t, 0, 0.4)));
    const fotos = await etapa(porFotos(ctx, video.id, fatia(t, 0.4, 0.6)));
    const desenhos = await etapa(animarCenas(ctx, video.id, fatia(t, 0.6, 1)));
    // As fotos que ficaram para depois de uma pausa da fonte entram no fim, sem ter segurado o resto.
    if (fotos) await etapa(completarFotos(ctx, video.id, fotos, fatia(t, 0.99, 1)));
    if (falha) throw falha;
    const { naPausa: _, recusadas: __, ...dasFotos } = fotos ?? { fotos: 0, semFoto: [], porqueSemFoto: null, naPausa: [], recusadas: null };
    return { gravadas: vozes?.gravadas ?? 0, ...dasFotos, animadas: desenhos?.animadas ?? 0 };
  }).trabalho;
}
