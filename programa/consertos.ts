/** O conserto de um clique de cada aviso. Aviso que não está aqui pede uma escolha da pessoa. */
import type { Elemento, Video } from './modelo/esquema.ts';
import { localizar, posicoes, separar } from './modelo/palavras.ts';
import { presosDaCena } from './modelo/percorrer.ts';

/** Tamanho base de cada texto, em % do menor lado da tela. Igual ao da folha de estilo. */
const TAMANHO_BASE = { titulo: 13, frase: 8.6, numero: 23, rotulo: 6.4, topico: 6.4, chapeu: 4.4 };
const MENOR_LETRA = 4.1;
type Texto = Extract<Elemento, { tipo: 'texto' }>;
export const letraPequena = (e: Texto): boolean => TAMANHO_BASE[e.papel] * e.tamanho < MENOR_LETRA;

/** Quanto a música pode ter de volume perto da narração antes de encobrir a voz. */
const LIMITE_DA_MUSICA = 0.62;
const voz = (video: Video) => Math.max(video.mixagem.narracao.volume, 0.05);
export const musicaAlta = (video: Video): boolean => video.mixagem.musica.volume * video.musica.volume > LIMITE_DA_MUSICA * voz(video);

export interface OndeEsta {
  cena?: string;
  peca?: string;
  campo?: 'entra' | 'sai';
}
interface Conserto {
  /** O que o botão diz. */
  rotulo: string;
  /** Muda o vídeo na hora. */
  mudar?: (video: Video, onde: OndeEsta) => void;
  /** Precisa de um trabalho demorado. */
  gerar?: 'vozes' | 'tudo';
}

const cena = (video: Video, onde: OndeEsta) => video.cenas.find((c) => c.id === onde.cena);

/** A palavra saiu da fala: prende na que ficou mais perto do lugar dela. */
function prenderPerto(video: Video, onde: OndeEsta): void {
  const c = cena(video, onde);
  const preso = c && presosDaCena(c).find((p) => p.id === onde.peca && p.campo === onde.campo);
  if (preso?.ancora.em !== 'palavra') return;
  const { ancora } = preso;
  const soltas = separar(c?.falas.find((f) => f.id === ancora.fala)?.texto ?? '');
  const { indice } = localizar(soltas.join(' '), ancora);
  const palavra = soltas[indice]?.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').slice(0, 60) ?? '';
  const vez = posicoes(soltas, palavra).indexOf(indice) + 1;
  preso.trocar(vez > 0 ? { ...ancora, palavra, vez, indice } : { em: 'cena', ponto: onde.campo === 'sai' ? 'fim' : 'inicio' });
}

export const CONSERTOS: Partial<Record<string, Conserto>> = {
  sem_voz: { rotulo: 'Gravar a voz', gerar: 'vozes' },
  sem_animacao: { rotulo: 'Fazer o desenho', gerar: 'tudo' },
  sem_foto: { rotulo: 'Procurar a foto', gerar: 'tudo' },
  palavra_sumiu: { rotulo: 'Prender na palavra mais perto', mudar: prenderPerto },
  sai_antes: {
    rotulo: 'Deixar até o fim da cena',
    mudar(video, onde) {
      const c = cena(video, onde);
      const pecas: { id: string; sai?: unknown }[] = c ? [...c.elementos, ...(c.tipo === 'historia_animada' ? c.animacao.acoes : [])] : [];
      const peca = pecas.find((p) => p.id === onde.peca);
      if (peca) peca.sai = null;
    },
  },
  letra_pequena: {
    rotulo: 'Aumentar a letra',
    mudar(video, onde) {
      const e = cena(video, onde)?.elementos.find((x) => x.id === onde.peca);
      if (e?.tipo === 'texto') e.tamanho = Math.ceil((MENOR_LETRA / TAMANHO_BASE[e.papel]) * 100) / 100;
    },
  },
  cena_curta: {
    rotulo: 'Deixar com 2 segundos',
    mudar(video, onde) {
      const c = cena(video, onde);
      if (c) c.duracaoMinima = 2;
    },
  },
  narracao_muda: {
    rotulo: 'Ligar a narração',
    mudar({ mixagem, personagens }) {
      for (const t of [mixagem.narracao, ...personagens.filter((p) => p.papel === 'narrador')]) Object.assign(t, { mudo: false, volume: t.volume || 1 });
    },
  },
  musica_alta: {
    rotulo: 'Baixar a música',
    mudar(video) {
      video.mixagem.musica.volume = Math.floor(((0.4 * voz(video)) / Math.max(video.musica.volume, 0.01)) * 100) / 100;
    },
  },
  sem_legenda: {
    rotulo: 'Ligar a legenda',
    mudar(video) {
      video.legenda.ligada = true;
    },
  },
};
