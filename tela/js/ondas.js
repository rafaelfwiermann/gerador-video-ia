/** Lê os sons do vídeo: o desenho da onda na linha do tempo e "ouvir só esta trilha". */
import { naPrevia } from './servidor.js';

const POR_SEGUNDO = 60;
let contexto = null;
const audio = () => (contexto ??= new AudioContext());

/** Arquivo do vídeo nunca muda de conteúdo (o nome sai dele), então cada um é lido uma vez só. */
const lidos = new Map();
export function lerSom(video, arquivo) {
  const chave = `${video}/${arquivo}`;
  if (!lidos.has(chave)) {
    const leitura = fetch(naPrevia(video, arquivo))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => audio().decodeAudioData(b));
    leitura.catch(() => lidos.delete(chave));
    lidos.set(chave, leitura);
    if (lidos.size > 300) lidos.delete(lidos.keys().next().value);
  }
  return lidos.get(chave);
}

const picos = new WeakMap();
function picosDe(som) {
  let lista = picos.get(som);
  if (lista) return lista;
  const amostras = som.getChannelData(0);
  const passo = Math.floor(som.sampleRate / POR_SEGUNDO);
  lista = new Float32Array(Math.ceil(amostras.length / passo));
  let maior = 0.05;
  for (let i = 0; i < lista.length; i++) {
    let pico = 0;
    // Uma amostra a cada oito basta para o desenho.
    for (let j = i * passo; j < Math.min(amostras.length, (i + 1) * passo); j += 8) pico = Math.max(pico, Math.abs(amostras[j]));
    lista[i] = pico;
    maior = Math.max(maior, pico);
  }
  for (let i = 0; i < lista.length; i++) lista[i] /= maior;
  picos.set(som, lista);
  return lista;
}

/** Desenha no canvas o trecho que toca. `altura` de 0 a 1 acompanha o volume da trilha. */
export async function desenharOnda(tela, video, { arquivo, corte = 0, duracao }, { cor, altura = 1 }) {
  const som = await lerSom(video, arquivo).catch(() => null);
  if (!som || !tela.isConnected) return;
  const lista = picosDe(som);
  // Trecho muito comprido não precisa de um ponto por pixel, e canvas largo demais o navegador recusa.
  const largura = Math.min(4000, Math.max(1, Math.round(tela.clientWidth)));
  const alto = Math.max(1, Math.round(tela.clientHeight));
  tela.width = largura;
  tela.height = alto;
  const g = tela.getContext('2d');
  g.fillStyle = cor;
  for (let x = 0; x < largura; x += 3) {
    const t = corte + (x / largura) * duracao;
    const h = Math.max(1, (lista[Math.floor(t * POR_SEGUNDO)] ?? 0) * alto * 0.92 * Math.min(1, 0.25 + altura * 0.75));
    g.fillRect(x, (alto - h) / 2, 2, h);
  }
}

/** Toca só estes sons, a partir de um instante do vídeo. Devolve como parar. */
export async function tocarSons(video, sons, instante) {
  const c = audio();
  await c.resume();
  const vivos = sons.filter((s) => s.inicio + s.duracao > instante);
  const prontos = await Promise.all(vivos.map((s) => lerSom(video, s.arquivo).catch(() => null)));
  const comeco = c.currentTime + 0.05;
  const fontes = vivos.flatMap((s, i) => {
    if (!prontos[i]) return [];
    const fonte = c.createBufferSource();
    const volume = c.createGain();
    volume.gain.value = s.volume;
    fonte.buffer = prontos[i];
    fonte.connect(volume).connect(c.destination);
    const jaPassou = Math.max(0, instante - s.inicio);
    fonte.start(comeco + Math.max(0, s.inicio - instante), s.corte + jaPassou, s.duracao - jaPassou);
    return [fonte];
  });
  return () => fontes.forEach((f) => f.stop());
}
