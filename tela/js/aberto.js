/**
 * O vídeo aberto. Guarda a última leitura do programa e faz as mudanças, uma de cada vez.
 * Nada muda aqui antes de o programa salvar: o que a tela mostra é sempre o que está gravado.
 */
import { lerMontado } from './montado.js';
import { ouvir, pedir } from './servidor.js';

const avisar = new EventTarget();
/** eventos: "mudou" ({ antes, agora, novas }), "trabalho" (o trabalho que andou) e "salvando" (true ou false) */
export function aoMudar(nome, fazer) {
  const receber = (e) => fazer(e.detail);
  avisar.addEventListener(nome, receber);
  return () => avisar.removeEventListener(nome, receber);
}
const soltar = (nome, detail) => avisar.dispatchEvent(new CustomEvent(nome, { detail }));

/** @type {null | { id: string, versao: number, dados: any, cenas: any[], linha: any, historico: any, montado: any, trabalhos: any[] }} */
export let atual = null;
let pedidoAberto = 0;
let lendo = null;

/** A última versão avisada de cada vídeo, para quem está abrindo não ficar com uma velha. */
const versoes = new Map();
/**
 * O último aviso de cada trabalho. Uma leitura demora; se um trabalho termina no meio dela, a lista lida ainda diz
 * "fazendo", e a tela ficaria presa em "gravando". Trabalho terminado não volta a andar, então o fim sempre vale.
 */
const avisados = new Map();
const acabou = (t) => t !== undefined && !['esperando', 'fazendo'].includes(t.estado);
function comAvisos(id, lidos) {
  const novos = [...avisados.values()].filter((t) => t.video === id && !lidos.some((x) => x.id === t.id));
  return [...lidos.map((t) => (acabou(avisados.get(t.id)) ? avisados.get(t.id) : t)), ...novos];
}

async function ler(id) {
  // As leituras são separadas; se o vídeo mudar no meio, as versões não batem e lê de novo.
  for (let vez = 0; vez < 6; vez++) {
    const [video, linha, historico, trabalhos] = await Promise.all([
      pedir('ler_video', { video: id, completo: true }),
      pedir('linha_do_tempo', { video: id }),
      pedir('historico', { video: id, quantas: 200 }),
      pedir('acompanhar_geracao', { video: id }),
    ]);
    const falhou = [video, linha, historico].find((r) => !r.ok);
    if (falhou) return { falhou };
    const { versao } = video.dados;
    if (linha.dados.versao !== versao || historico.dados.versao !== versao) continue;
    const montado = await lerMontado(id, video.dados.formato).catch(() => ({ cenas: new Map(), sons: [], legendas: [] }));
    return {
      lido: {
        id,
        versao,
        dados: video.dados,
        cenas: video.dados.cenasCompletas,
        linha: linha.dados,
        historico: historico.dados,
        proximo: video.proximo,
        trabalhos: comAvisos(id, trabalhos.ok ? trabalhos.dados.trabalhos : []),
        montado,
      },
    };
  }
  return { falhou: { erro: { mensagem: 'O vídeo está mudando sem parar. Tente de novo em alguns segundos.' } } };
}

/** Abre um vídeo. Devolve null, ou o motivo de não ter aberto. */
export async function abrir(id) {
  const meu = ++pedidoAberto;
  const { lido, falhou } = await ler(id);
  if (meu !== pedidoAberto) return null;
  if (falhou) return falhou.erro.mensagem;
  atual = lido;
  // Mudou enquanto abria: o aviso chegou antes de haver vídeo aberto.
  void alcancar(id, versoes.get(id) ?? 0);
  return null;
}
export function fechar() {
  pedidoAberto++;
  atual = null;
}

/** Lê de novo e avisa a tela. Pedidos juntos viram uma leitura só. */
export function atualizar() {
  if (!atual) return Promise.resolve();
  lendo ??= (async () => {
    const { id } = atual;
    const meu = pedidoAberto;
    const { lido } = await ler(id);
    lendo = null;
    if (!lido || meu !== pedidoAberto || !atual || lido.versao < atual.versao) return;
    const antes = atual;
    atual = lido;
    const novas = lido.historico.mudancas.filter((m) => m.versao > antes.versao);
    soltar('mudou', { antes, agora: lido, novas });
  })();
  return lendo;
}

/** Uma leitura já em andamento pode ter começado antes desta versão existir; por isso confere e repete. */
async function alcancar(id, versao) {
  for (let vez = 0; vez < 3 && atual?.id === id && atual.versao < versao; vez++) await atualizar();
}
ouvir('video', ({ video, versao }) => {
  versoes.set(video, versao);
  void alcancar(video, versao);
});
/** O andamento da fila não muda o vídeo: só atualiza a lista de trabalhos. */
ouvir('trabalho', (t) => {
  if (t.tipo === 'quadros' || t.tipo === 'imagem') return;
  avisados.set(t.id, t);
  if (avisados.size > 200) avisados.delete(avisados.keys().next().value);
  if (!atual || atual.id !== t.video) return;
  const outros = atual.trabalhos.filter((x) => x.id !== t.id);
  atual.trabalhos = [...outros, t];
  soltar('trabalho', t);
});
ouvir('ligacao', (ligado) => {
  if (ligado) void atualizar();
});

/* ---------- mudanças, uma de cada vez ---------- */

let fila = Promise.resolve();
let naFila = 0;

/** Espera as mudanças já pedidas terminarem. Um Ctrl+Z rápido precisa saber qual foi a última. */
export const terminarFila = () => fila;

const encosta = (a, b) => a === b || a.startsWith(`${b} > `) || b.startsWith(`${a} > `);

/** Como a tela pergunta quando a IA mexeu no mesmo ponto. Quem responde é a tela do editor. */
let decidirConflito = async () => false;
export const aoConflitar = (fazer) => (decidirConflito = fazer);

/**
 * Faz uma mudança. `onde` são os pontos do vídeo que ela troca, como no histórico ("cenas > c1 > falas > f1 > texto").
 * Se alguém mudou outra parte do vídeo, a mudança segue sozinha; se foi o mesmo ponto, a pessoa decide.
 */
export function mudar(operacao, corpo = {}, { onde = [], minha = '' } = {}) {
  const id = atual?.id;
  naFila++;
  soltar('salvando', true);
  const fazer = async () => {
    let r = { ok: false, erro: { codigo: 'fechado', mensagem: 'O vídeo foi fechado.', dados: {} } };
    for (let vez = 0; vez < 5 && atual?.id === id; vez++) {
      r = await pedir(operacao, { video: id, versaoLida: atual.versao, ...corpo });
      if (r.ok || r.erro.codigo !== 'versao_velha') break;
      const lida = atual.versao;
      await atualizar();
      // Aprovar vale só para o que a pessoa viu: nunca é repetido sozinho sobre uma versão nova.
      if (operacao === 'aprovar') {
        return { ok: false, erro: { codigo: 'mudou', mensagem: 'O vídeo mudou enquanto você lia. Confira o que mudou e aprove de novo.', dados: {} } };
      }
      const deOutros = atual.historico.mudancas.filter((m) => m.versao > lida && m.autor !== 'programa');
      // O histórico corta listas longas em 12 pontos; nesse caso, na dúvida, pergunta.
      const noMesmo = deOutros.filter((m) => m.onde.length >= 12 || m.onde.some((o) => onde.some((x) => encosta(o, x))));
      if (noMesmo.length && !(await decidirConflito({ minha, mudancas: noMesmo }))) {
        return { ok: false, erro: { codigo: 'desistiu', mensagem: 'Ficou como a IA deixou.', dados: {} } };
      }
    }
    if (r.ok) await alcancar(id, r.dados.versao);
    return r;
  };
  const minhaVez = fila.then(fazer, fazer);
  fila = minhaVez.catch(() => {});
  return minhaVez.finally(() => {
    naFila--;
    if (!naFila) soltar('salvando', false);
  });
}
