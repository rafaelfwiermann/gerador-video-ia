/** Procura problemas no vídeo e diz como resolver cada um. */
import { CONSERTOS, letraPequena, musicaAlta, type OndeEsta } from './consertos.ts';
import type { Guarda } from './guarda/guarda.ts';
import { caminhoSeguro } from './guarda/caminhos.ts';
import { impressaoDoArquivo } from './guarda/midias.ts';
import { trocasDaCena, type Troca } from './modelo/catalogo.ts';
import type { Video } from './modelo/esquema.ts';
import { gravacaoVale, impressao } from './modelo/impressao.ts';
import { falas, midiasUsadas, semFoto } from './modelo/percorrer.ts';
import { blocoVale, elencoDaCena } from './modelo/producao.ts';
import { linhaDoTempo } from './modelo/tempo.ts';

export interface Problema {
  /** arrumar: impede o MP4. olhar: vale conferir, mas não impede. */
  nivel: 'arrumar' | 'olhar';
  codigo: string;
  texto: string;
  resolver: string;
  cena?: string;
  peca?: string;
  campo?: 'entra' | 'sai';
  /** Igual enquanto for o mesmo aviso no mesmo lugar. */
  id: string;
  /** O que o conserto de um clique faz; null se precisa de uma escolha. */
  conserto: string | null;
  /** A pessoa viu e deixou como está. */
  aceito: boolean;
}

const TROCAR = 'Troque por algo que o desenho sabe mostrar (a lista está em opcoes), ou deixe assim.';
/** O desenho nunca para por causa de um pedido que ele não conhece: faz o mais parecido e conta. */
const AVISO_DA_TROCA: Record<Troca['oQue'], (t: Troca) => { codigo: string; texto: string; resolver: string }> = {
  acao: (t) => ({ codigo: 'acao_parecida', texto: `O desenho não sabe mostrar "${t.pedido}". No lugar: ${t.aparece}.`, resolver: TROCAR }),
  objeto: (t) => ({ codigo: 'objeto_parecido', texto: `O desenho não tem o objeto de "${t.pedido}". Na mão vai aparecer: ${t.aparece}.`, resolver: TROCAR }),
  lugar: (t) => ({ codigo: 'lugar_parecido', texto: `O desenho não tem o lugar "${t.pedido.slice(0, 80)}". No lugar: ${t.aparece}.`, resolver: TROCAR }),
  personagem: (t) => ({ codigo: 'personagem_parecido', texto: `O desenho só tem pessoas. "${t.pedido}" vai aparecer como ${t.aparece}.`, resolver: 'Mude a descrição do personagem, ou deixe assim.' }),
  ninguem: (t) => ({ codigo: 'acao_sem_personagem', texto: `Ninguém faz "${t.pedido}", então isso não aparece.`, resolver: 'Escolha quem faz a ação, ou tire a ação.' }),
  lotado: (t) => ({ codigo: 'cena_lotada', texto: `São ${t.pedido} na cena; aparecem ${t.aparece}.`, resolver: 'Divida a cena em duas.' }),
};

export function problemas(video: Video): Problema[] {
  const lista: Problema[] = [];
  const linha = linhaDoTempo(video);
  const novo = (nivel: Problema['nivel'], codigo: string, texto: string, resolver: string, onde: OndeEsta = {}) => {
    const id = [codigo, onde.peca ?? onde.cena ?? 'video', ...(onde.campo ? [onde.campo] : [])].join(':');
    const aceito = nivel === 'olhar' && video.avisosAceitos.some((a) => a.aviso === id && a.marca === impressao(texto));
    lista.push({ nivel, codigo, texto, resolver, ...onde, id, conserto: CONSERTOS[codigo]?.rotulo ?? null, aceito });
  };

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
      for (const t of trocasDaCena(cena.animacao, elencoDaCena(video, cena))) {
        const { codigo, texto, resolver } = AVISO_DA_TROCA[t.oQue](t);
        // O personagem é o mesmo no vídeo inteiro: um aviso basta.
        if (t.oQue === 'personagem' && lista.some((p) => p.codigo === codigo && p.peca === t.peca)) continue;
        novo('olhar', codigo, t.oQue === 'personagem' ? texto : `${texto} (${nome})`, resolver, { cena: cena.id, ...(t.peca ? { peca: t.peca } : {}) });
      }
      if (cena.animacao.codigo) {
        novo('olhar', 'codigo_ignorado', `A ${nome} foi feita com código, que o programa não usa mais. O desenho é montado pelas ações, câmera e lugar.`, 'Confira se a cena continua como você quer; mude as ações se precisar.', { cena: cena.id });
      }
    } else if (!cena.elementos.length && !cenasSemFoto.includes(cena)) {
      novo('arrumar', 'cena_vazia', `Não aparece nada na ${nome}.`, 'Coloque uma foto, um texto ou outro elemento com alterar_cena.', { cena: cena.id });
    }
    if (cenasSemFoto.includes(cena)) {
      // Um aviso só. Sem mais nada na tela, a falta da foto impede o MP4; com texto, é só para olhar.
      novo(cena.elementos.length ? 'olhar' : 'arrumar', 'sem_foto', `A ${nome} ainda não tem a foto pedida: "${cena.tipo === 'imagens_reais' ? cena.busca.split('|').at(-1)?.trim() : ''}".`, 'Use produzir para o programa procurar, ou escolha uma com buscar_imagens.', { cena: cena.id });
    }
    if (noTempo.duracao < 1.2) {
      novo('olhar', 'cena_curta', `A ${nome} dura só ${noTempo.duracao} s.`, 'Aumente duracaoMinima.', { cena: cena.id });
    }
    for (const p of noTempo.pecas) {
      if (p.perdida) {
        const palavra = p.preso.em === 'palavra' ? p.preso.palavra : '';
        novo('arrumar', 'palavra_sumiu', `${p.nome} estava preso à palavra "${palavra}", que saiu da fala.`, 'Use prender para escolher outra palavra.', { cena: cena.id, peca: p.id, campo: p.campo });
      }
      const entra = noTempo.pecas.find((q) => q.id === p.id && q.campo === 'entra');
      if (p.campo === 'sai' && entra && p.instante <= entra.instante) {
        novo('arrumar', 'sai_antes', `${p.nome} sai antes de entrar.`, 'Use prender no campo "sai" com uma palavra posterior.', { cena: cena.id, peca: p.id });
      }
    }
    for (const e of cena.elementos) {
      if (e.tipo === 'texto' && letraPequena(e)) {
        novo('arrumar', 'letra_pequena', `Letra pequena na ${nome}: "${e.texto.slice(0, 40)}".`, 'Aumente o tamanho; 1 é o normal.', { cena: cena.id, peca: e.id });
      }
    }
  });

  for (const m of midiasUsadas(video)) {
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
  if (video.musica.midia && !musica.mudo && musicaAlta(video)) {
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
      return [{ nivel: 'arrumar', codigo: 'arquivo_trocado', texto, resolver: 'Adicione a mídia de novo ou gere outra vez.', id: `arquivo_trocado:${arquivo}`, conserto: null, aceito: false }];
    }),
  );
  return conferidos.flat();
}
