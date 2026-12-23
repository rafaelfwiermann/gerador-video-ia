/** Os trabalhos demorados: gravar vozes, achar fotos e animar cenas. Cada um pode ser pedido só ou em sequência. */
import { readFile } from 'node:fs/promises';
import type { ContextoDoTrabalho, ImagemAchada, PedidoDeAnimacao } from '../encaixes/tipos.ts';
import { ErroDoPedido } from '../erros.ts';
import type { Fila, Trabalho } from '../fila.ts';
import { novoId } from '../guarda/ids.ts';
import { copiarParaMidia } from '../guarda/midias.ts';
import { acharPronta, guardarPronta } from '../guarda/prontas.ts';
import type { Bloco, CenaAnimada, Gravacao, Midia, Video } from '../modelo/esquema.ts';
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

/* ---------- voz ---------- */

async function gravarFala(ctx: Contexto, pasta: string, pedido: ReturnType<typeof pedidoDeVoz>, trabalho: ContextoDoTrabalho): Promise<Gravacao> {
  const { voz, palavras } = ctx.encaixes;
  const marca = impressao(pedido);
  const motor = `${voz.nome} + ${palavras.nome}`;
  const pronta = await acharPronta(pasta, 'vozes', marca);
  if (pronta?.motor === motor) return pronta;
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
    pedido: marca,
    motor,
    deMentira: voz.deMentira || palavras.deMentira,
  };
  await guardarPronta(pasta, 'vozes', gravacao);
  return gravacao;
}

/** Com o motor real ligado, a voz de teste conta como falta. */
function vozesQueFaltam({ encaixes }: Contexto, video: Video) {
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
  // Pode ter esperado na fila: vale o que falta agora, não o que faltava no pedido.
  const agora = vozesQueFaltam(ctx, await ctx.guarda.ler(id));
  for (const [n, { fala: { id: idDaFala } }] of agora.entries()) {
    trabalho.sinal.throwIfAborted();
    trabalho.progresso(n / agora.length, `Gravando a fala ${n + 1} de ${agora.length}`);
    const hoje = await ctx.guarda.ler(id);
    const fala = falas(hoje).find((f) => f.fala.id === idDaFala)?.fala;
    if (fala) prontas.set(idDaFala, await gravarFala(ctx, ctx.guarda.pasta(id), pedidoDeVoz(hoje, fala), trabalho));
  }
  trabalho.sinal.throwIfAborted();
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
  return { gravadas: entraram, mudaramNoMeio: prontas.size - entraram, versao: depois.versao, duracao: linhaDoTempo(depois).duracao };
}

/* ---------- animação 3D ---------- */

function cenasQueFaltam({ encaixes }: Contexto, video: Video): CenaAnimada[] {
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
  const feito = await motor3d.animar(pedido, trabalho);
  if (Math.abs(feito.duracao - pedido.duracao) > 1 / pedido.quadrosPorSegundo) {
    throw new Error(`O motor 3D devolveu ${feito.duracao} s; a cena tem ${pedido.duracao} s.`);
  }
  const { arquivo, sha256, tipo } = await copiarParaMidia(pasta, feito.arquivo, 'blocos');
  if (tipo !== 'video') throw new Error('O motor 3D não devolveu um vídeo.');
  const bloco: Bloco = { arquivo, sha256, duracao: feito.duracao, pedido: marca, motor: motor3d.nome, deMentira: motor3d.deMentira };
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
  const agora = cenasQueFaltam(ctx, await ctx.guarda.ler(video));
  for (const [n, { id }] of agora.entries()) {
    trabalho.sinal.throwIfAborted();
    const parte = (f: number, texto: string) => trabalho.progresso((n + f) / agora.length, texto);
    parte(0, `Animando a cena ${n + 1} de ${agora.length}`);
    // Vale o último pedido: a cena pode ter mudado enquanto as outras eram feitas.
    const hoje = await ctx.guarda.ler(video);
    const cena = cenasQueFaltam(ctx, hoje).find((c) => c.id === id);
    if (!cena || !temVoz(hoje, cena)) {
      mudaramNoMeio++;
      continue;
    }
    const bloco = await desenharCena(ctx, ctx.guarda.pasta(video), pedidoDeAnimacao(hoje, cena), { ...trabalho, progresso: parte });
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
  return { animadas: entraram, mudaramNoMeio };
}

/* ---------- fotos ---------- */

const MOVIMENTOS = ['aproxima', 'direita', 'afasta', 'esquerda'] as const;

/** Procura e baixa a primeira imagem que serve e que o vídeo ainda não usa. */
async function acharFoto(ctx: Contexto, video: string, busca: string, usadas: Set<string>, trabalho: ContextoDoTrabalho): Promise<Omit<Midia, 'id'> | null> {
  const achadas = await ctx.encaixes.imagens.buscar({ texto: busca, quantos: 6 }, trabalho.sinal);
  const servem = achadas.filter((i: ImagemAchada) => i.licenca.uso !== 'desconhecido' && !usadas.has(i.ref));
  for (const imagem of servem.slice(0, 3)) {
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

/** Põe uma foto em cada cena que pediu uma. Entra tudo em uma mudança só, para um desfazer tirar todas. */
export async function porFotos(ctx: Contexto, id: string, trabalho: ContextoDoTrabalho) {
  const faltam = semFoto(await ctx.guarda.ler(id));
  const achadas = new Map<string, Omit<Midia, 'id'>>();
  const usadas = new Set<string>();
  for (const [n, cena] of faltam.entries()) {
    trabalho.sinal.throwIfAborted();
    trabalho.progresso(n / faltam.length, `Procurando a foto ${n + 1} de ${faltam.length}`);
    // Uma busca que falha não derruba as outras; a cena fica apontada em verificar.
    const foto = await acharFoto(ctx, id, cena.tipo === 'imagens_reais' ? cena.busca : '', usadas, trabalho).catch((erro: unknown) => {
      trabalho.sinal.throwIfAborted();
      console.error('[fotos]', erro);
      return null;
    });
    if (foto) achadas.set(cena.id, foto);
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
        cena.elementos.unshift({ id: novoId('peca'), tipo: 'foto', midia, camera, foco: { x: 50, y: 50 }, entra: { em: 'cena', ponto: 'inicio' }, sai: null });
        entraram++;
      }
    });
  }
  return { fotos: entraram, semFoto: faltam.filter((c) => !achadas.has(c.id)).map((c) => c.id) };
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
    const vozes = await gravarVozes(ctx, video.id, fatia(t, 0, 0.4));
    const fotos = await porFotos(ctx, video.id, fatia(t, 0.4, 0.6));
    const desenhos = await animarCenas(ctx, video.id, fatia(t, 0.6, 1));
    return { gravadas: vozes.gravadas, ...fotos, animadas: desenhos.animadas };
  }).trabalho;
}
