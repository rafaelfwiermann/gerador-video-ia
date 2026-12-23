/** Conversa com o programa. A tela não guarda nada: tudo vem daqui e volta para cá. */

const avisar = new EventTarget();
let previa = '';
let operacoes = new Set();
/** O programa responde? Muda sozinho quando a ligação cai e volta. */
export let ligado = true;

/**
 * Faz uma operação. Nunca estoura: devolve { ok: true, dados, proximo } ou { ok: false, erro: { codigo, mensagem, dados } }.
 */
export async function pedir(operacao, corpo = {}) {
  try {
    const r = await fetch(`/api/${operacao}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(corpo),
    });
    return await r.json();
  } catch {
    const mensagem = 'O programa não respondeu. Veja se a janela dele continua aberta.';
    return { ok: false, erro: { codigo: 'sem_resposta', mensagem, dados: {} }, proximo: '' };
  }
}

/** Um controle só entra na tela se a operação dele existir. */
export const existe = (operacao) => operacoes.has(operacao);

/** Endereço de um arquivo da prévia: a página do vídeo, uma foto ou uma voz. */
export const naPrevia = (video, arquivo = 'index.html') => `${previa}${video}/${arquivo}`;

/** nome: "video" (algo mudou), "trabalho" (a fila andou), "configuracoes" ou "ligacao" (o programa caiu ou voltou). */
export function ouvir(nome, fazer) {
  const receber = (e) => fazer(e.detail);
  avisar.addEventListener(nome, receber);
  return () => avisar.removeEventListener(nome, receber);
}

async function apresentar() {
  const r = await fetch('/api');
  if (!r.ok) throw new Error(String(r.status));
  const dados = await r.json();
  previa = dados.previa;
  operacoes = new Set(dados.operacoes.map((o) => o.nome));
}

export async function conectar() {
  await apresentar();
  const fluxo = new EventSource('/eventos');
  const repassar = (nome) =>
    fluxo.addEventListener(nome, (e) => avisar.dispatchEvent(new CustomEvent(nome, { detail: JSON.parse(e.data) })));
  repassar('video');
  repassar('trabalho');
  repassar('configuracoes');
  const mudarLigacao = (agora) => {
    if (ligado === agora) return;
    ligado = agora;
    avisar.dispatchEvent(new CustomEvent('ligacao', { detail: agora }));
  };
  fluxo.addEventListener('error', () => mudarLigacao(false));
  // Quando volta, pode ter perdido avisos no meio: quem escuta "ligacao" lê tudo de novo.
  fluxo.addEventListener('open', () => mudarLigacao(true));
}
