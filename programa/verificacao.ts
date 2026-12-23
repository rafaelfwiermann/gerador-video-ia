/** Procura problemas no vídeo e diz como resolver cada um. */
import type { Guarda } from './guarda/guarda.ts';
import { caminhoSeguro } from './guarda/caminhos.ts';
import { impressaoDoArquivo } from './guarda/midias.ts';
import type { Video } from './modelo/esquema.ts';
import { arquivosDoHtml } from './modelo/html-seguro.ts';
import { gravacaoVale } from './modelo/impressao.ts';
import { falas, semFoto } from './modelo/percorrer.ts';
import { blocoVale } from './modelo/producao.ts';
import { linhaDoTempo } from './modelo/tempo.ts';

export interface Problema {
  /** arrumar: impede o MP4. olhar: vale conferir, mas não impede. */
  nivel: 'arrumar' | 'olhar';
  codigo: string;
  texto: string;
  resolver: string;
  cena?: string;
  peca?: string;
}

/** Tamanho base de cada texto, em % do menor lado da tela. Igual ao da folha de estilo. */
const TAMANHO_BASE = { titulo: 13, frase: 8.6, numero: 23, rotulo: 6.4, topico: 6.4, chapeu: 4.4 };
const MENOR_LETRA = 4.1;

export function problemas(video: Video): Problema[] {
  const lista: Problema[] = [];
  const linha = linhaDoTempo(video);
  const novo = (nivel: Problema['nivel'], codigo: string, texto: string, resolver: string, onde: { cena?: string; peca?: string } = {}) =>
    lista.push({ nivel, codigo, texto, resolver, ...onde });

  if (!video.cenas.length) novo('arrumar', 'sem_cenas', 'O vídeo está vazio.', 'Use salvar_roteiro ou criar_cena.');

  const semVoz = falas(video).filter(({ fala }) => !gravacaoVale(video, fala));
  for (const { cena, fala } of semVoz) {
    const texto = fala.gravacao ? 'A fala mudou depois de gravada' : 'Falta gravar a fala';
    novo('arrumar', 'sem_voz', `${texto}: "${fala.texto.slice(0, 60)}"`, 'Use gerar com oQue "vozes".', { cena: cena.id, peca: fala.id });
  }
  if (falas(video).some(({ fala }) => fala.gravacao?.deMentira)) {
    novo('arrumar', 'voz_de_teste', 'A voz ainda é a de teste (apitos).', 'Ligue o motor de voz real e grave de novo.');
  }

  const cenasSemFoto = semFoto(video);
  video.cenas.forEach((cena, n) => {
    const noTempo = linha.cenas[n];
    if (!noTempo) return;
    const nome = `cena ${n + 1}`;
    if (cena.tipo === 'historia_animada') {
      const { bloco } = cena.animacao;
      if (!blocoVale(video, cena)) {
        const texto = bloco ? 'A animação ficou velha: a cena ou a voz mudou' : 'Falta fazer a animação';
        novo('arrumar', 'sem_animacao', `${texto} (${nome}).`, 'Use gerar com oQue "animacoes", depois das vozes.', { cena: cena.id });
      } else if (bloco?.deMentira) {
        novo('arrumar', 'animacao_de_teste', `A animação da ${nome} é a de teste.`, 'Ligue o motor 3D real e gere de novo.', { cena: cena.id });
      }
    } else if (!cena.elementos.length) {
      novo('arrumar', 'cena_vazia', `Não aparece nada na ${nome}.`, 'Coloque uma foto, um texto ou outro elemento com alterar_cena.', { cena: cena.id });
    }
    if (cenasSemFoto.includes(cena)) {
      novo('olhar', 'sem_foto', `A ${nome} ainda não tem a foto pedida: "${cena.tipo === 'imagens_reais' ? cena.busca.split('|')[0]?.trim() : ''}".`, 'Use produzir para o programa procurar, ou escolha uma com buscar_imagens.', { cena: cena.id });
    }
    if (noTempo.duracao < 1.2) {
      novo('olhar', 'cena_curta', `A ${nome} dura só ${noTempo.duracao} s.`, 'Aumente duracaoMinima.', { cena: cena.id });
    }
    for (const p of noTempo.pecas) {
      if (p.perdida) {
        const palavra = p.preso.em === 'palavra' ? p.preso.palavra : '';
        novo('arrumar', 'palavra_sumiu', `${p.nome} estava preso à palavra "${palavra}", que saiu da fala.`, 'Use prender para escolher outra palavra.', { cena: cena.id, peca: p.id });
      }
      const entra = noTempo.pecas.find((q) => q.id === p.id && q.campo === 'entra');
      if (p.campo === 'sai' && entra && p.instante <= entra.instante) {
        novo('arrumar', 'sai_antes', `${p.nome} sai antes de entrar.`, 'Use prender no campo "sai" com uma palavra posterior.', { cena: cena.id, peca: p.id });
      }
    }
    for (const e of cena.elementos) {
      if (e.tipo === 'texto' && TAMANHO_BASE[e.papel] * e.tamanho < MENOR_LETRA) {
        novo('arrumar', 'letra_pequena', `Letra pequena na ${nome}: "${e.texto.slice(0, 40)}".`, 'Aumente o tamanho; 1 é o normal.', { cena: cena.id, peca: e.id });
      }
    }
  });

  const noHtml = new Set(video.cenas.flatMap((c) => c.elementos.flatMap((e) => (e.tipo === 'html' ? arquivosDoHtml(e.codigo) : []))));
  const usadas = new Set([
    ...video.midias.filter((m) => noHtml.has(m.arquivo)).map((m) => m.id),
    ...video.cenas.flatMap((c) => [...c.elementos.flatMap((e) => ('midia' in e ? [e.midia] : [])), ...c.sons.map((s) => s.midia)]),
    ...(video.musica.midia ? [video.musica.midia] : []),
  ]);
  for (const m of video.midias.filter((x) => usadas.has(x.id))) {
    if (m.licenca.uso === 'desconhecido') {
      novo('arrumar', 'sem_licenca', `"${m.nome}" está sem licença conhecida.`, 'Escreva a licença certa com corrigir_licenca, troque o arquivo ou use tirar_midia.', { peca: m.id });
    }
    if (m.licenca.uso === 'com_credito') {
      novo('olhar', 'pede_credito', `"${m.nome}" pede crédito a ${m.licenca.autor}.`, 'O crédito precisa ir na descrição do vídeo.', { peca: m.id });
    }
  }
  const { narracao, musica } = video.mixagem;
  const calado = (t: { volume: number; mudo: boolean }) => t.mudo || t.volume === 0;
  const narra = video.personagens.filter((p) => p.papel === 'narrador' && falas(video).some(({ fala }) => fala.personagem === p.id));
  if (falas(video).length && (calado(narracao) || narra.some(calado))) {
    novo('olhar', 'narracao_muda', 'A narração está sem som.', 'Ligue a narração em ajustar_video.');
  }
  if (video.musica.midia && !musica.mudo && musica.volume * video.musica.volume > 0.62 * Math.max(narracao.volume, 0.05)) {
    novo('olhar', 'musica_alta', 'A música pode encobrir a voz.', 'Baixe o volume da música em ajustar_video.');
  }
  if (!video.legenda.ligada) novo('olhar', 'sem_legenda', 'A legenda está desligada.', 'Muita gente assiste sem som; ligue em ajustar_video.');
  return lista;
}

/** Confere se os arquivos usados existem e são os mesmos que foram aprovados. Lê tudo do disco. */
export async function arquivosTrocados(guarda: Guarda, video: Video): Promise<Problema[]> {
  const usados = [
    ...video.midias.map((m) => ({ arquivo: m.arquivo, sha256: m.sha256 })),
    ...falas(video).flatMap(({ fala }) => (fala.gravacao ? [fala.gravacao] : [])),
    ...video.cenas.flatMap((c) => (c.tipo === 'historia_animada' && c.animacao.bloco ? [c.animacao.bloco] : [])),
  ];
  const conferidos = await Promise.all(
    usados.map(async ({ arquivo, sha256 }): Promise<Problema[]> => {
      const caminho = await caminhoSeguro(guarda.pasta(video.id), arquivo);
      const agora = await impressaoDoArquivo(caminho).catch(() => null);
      if (agora === sha256) return [];
      const texto = agora === null ? `Falta o arquivo ${arquivo}.` : `O arquivo ${arquivo} foi trocado por fora do programa.`;
      return [{ nivel: 'arrumar', codigo: 'arquivo_trocado', texto, resolver: 'Adicione a mídia de novo ou gere outra vez.' }];
    }),
  );
  return conferidos.flat();
}
