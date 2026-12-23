/** Transforma palavras em segundos. Nada aqui é guardado: é sempre recalculado a partir da voz. */
import { QUADROS_POR_SEGUNDO, type Ancora, type Cena, type Palavra, type Video } from './esquema.ts';
import { gravacaoVale } from './impressao.ts';
import { estimar, localizar } from './palavras.ts';
import { presosDaCena } from './percorrer.ts';

const DURACAO_SEM_FALA = 3;

export interface FalaNoTempo {
  id: string;
  personagem: string;
  texto: string;
  inicio: number;
  fim: number;
  /** true: medido no áudio. false: aproximado, porque falta gravar. */
  medida: boolean;
  palavras: Palavra[];
}
export interface PecaNoTempo {
  id: string;
  nome: string;
  campo: 'entra' | 'sai';
  instante: number;
  preso: Ancora;
  /** A palavra saiu da fala; o instante é só o ponto mais próximo. */
  perdida: boolean;
}
export interface CenaNoTempo {
  id: string;
  titulo: string;
  tipo: Cena['tipo'];
  inicio: number;
  fim: number;
  duracao: number;
  falas: FalaNoTempo[];
  pecas: PecaNoTempo[];
}
export interface LinhaDoTempo {
  duracao: number;
  quadros: number;
  medida: boolean;
  cenas: CenaNoTempo[];
}

const mil = (n: number) => Math.round(n * 1000) / 1000;
/** A folga é o erro de guardar em milésimos: sem ela, 65 quadros (2,1667 s) virariam 66. */
const paraQuadroCheio = (s: number) => Math.ceil(mil(s) * QUADROS_POR_SEGUNDO - 0.016) / QUADROS_POR_SEGUNDO;

function montarCena(video: Video, cena: Cena, inicio: number): CenaNoTempo {
  let t = inicio + cena.respiroAntes;
  const falas = cena.falas.map((fala): FalaNoTempo => {
    const medida = gravacaoVale(video, fala);
    const velocidade = video.personagens.find((p) => p.id === fala.personagem)?.voz.velocidade ?? 1;
    const som = medida && fala.gravacao ? fala.gravacao : estimar(fala.texto, velocidade);
    const comeco = t + fala.pausaAntes;
    t = comeco + som.duracao;
    return {
      id: fala.id,
      personagem: fala.personagem,
      texto: fala.texto,
      inicio: mil(comeco),
      fim: mil(t),
      medida,
      palavras: som.palavras.map((p) => ({ texto: p.texto, inicio: mil(comeco + p.inicio), fim: mil(comeco + p.fim) })),
    };
  });
  const precisa = falas.length ? t + cena.respiroDepois - inicio : cena.duracaoMinima || DURACAO_SEM_FALA;
  const duracao = paraQuadroCheio(Math.max(precisa, cena.duracaoMinima));
  const fim = mil(inicio + duracao);

  const pecas = presosDaCena(cena).map(({ id, nome, campo, ancora, atraso }): PecaNoTempo => {
    if (ancora.em === 'cena') {
      return { id, nome, campo, instante: mil((ancora.ponto === 'inicio' ? inicio : fim) + atraso), preso: ancora, perdida: false };
    }
    const fala = falas.find((f) => f.id === ancora.fala);
    if (!fala) return { id, nome, campo, instante: mil(inicio), preso: ancora, perdida: true };
    const { indice, achou } = localizar(fala.texto, ancora);
    return { id, nome, campo, instante: mil((fala.palavras[indice]?.[ancora.ponto] ?? fala.inicio) + atraso), preso: ancora, perdida: !achou };
  });
  return { id: cena.id, titulo: cena.titulo, tipo: cena.tipo, inicio: mil(inicio), fim, duracao: mil(duracao), falas, pecas };
}

export function linhaDoTempo(video: Video): LinhaDoTempo {
  let t = 0;
  const cenas = video.cenas.map((cena) => {
    const pronta = montarCena(video, cena, t);
    // Conta em quadros para o erro de arredondamento não se acumular.
    t = Math.round((t + pronta.duracao) * QUADROS_POR_SEGUNDO) / QUADROS_POR_SEGUNDO;
    return pronta;
  });
  return {
    duracao: mil(t),
    quadros: Math.round(t * QUADROS_POR_SEGUNDO),
    medida: cenas.every((c) => c.falas.every((f) => f.medida)),
    cenas,
  };
}

/** A cena sozinha, contada a partir do zero: não muda quando ela troca de lugar no vídeo. */
export const tempoDaCena = (video: Video, cena: Cena): CenaNoTempo => montarCena(video, cena, 0);

export const instanteDe = (cena: CenaNoTempo, id: string, campo: 'entra' | 'sai' = 'entra'): number | null =>
  cena.pecas.find((p) => p.id === id && p.campo === campo)?.instante ?? null;
