/** Conta em português o que mudou no vídeo, comparando o antes e o depois. Usado em "A IA mudou" e no histórico. */
import { FORMATOS, TIPOS, emSegundos } from './base.js';
import { limpa } from './palavras.js';

export const PAPEIS = { titulo: 'Título', frase: 'Frase', numero: 'Número', rotulo: 'Legenda do número', topico: 'Assunto', chapeu: 'Chapéu' };
export const ESTILOS = { documentario: 'Documentário', cartaz: 'Cartaz', caderno: 'Caderno', noticiario: 'Noticiário' };
export const PASSAGENS = { corte: 'Corte seco', escurece: 'Escurece', desliza: 'Desliza' };
export const ENTRADAS = { sobe: 'Sobe', aparece: 'Aparece', cresce: 'Cresce', digita: 'Letra por letra', conta: 'Número que conta', nenhuma: 'Já está lá' };
export const CAMERAS_DA_FOTO = {
  aproxima: 'Aproxima devagar',
  afasta: 'Afasta devagar',
  direita: 'Anda para a direita',
  esquerda: 'Anda para a esquerda',
  parada: 'Parada',
};
export const PLANOS = { geral: 'Aberta', medio: 'Média', perto: 'Perto', detalhe: 'Detalhe', de_baixo: 'De baixo' };
export const MOVIMENTOS = { parada: 'Parada', aproxima: 'Aproxima', afasta: 'Afasta', acompanha: 'Seguindo', gira: 'Gira' };
export const HORAS = { manha: 'Manhã', tarde: 'Tarde', entardecer: 'Entardecer', noite: 'Noite' };
export const CLIMAS = { limpo: 'Limpo', neve: 'Neve', vento: 'Vento', chuva: 'Chuva' };
export const TRILHAS = { narracao: 'Narração', personagens: 'Falas', efeitos: 'Efeitos', musica: 'Música' };
export const NOMES_DE_COR = { '#ffffff': 'branco', '#1c2321': 'preto', '#f2c84b': 'amarelo', '#ff6f4e': 'laranja', '#8ed0a4': 'verde', '#8fc7ea': 'azul' };
const TAMANHOS = { P: 'Menor', M: 'Médio', G: 'Maior' };
const LUGARES = { baixo: 'Baixo', meio: 'Meio', topo: 'Topo' };

const curto = (t, n = 90) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
const entre = (t) => `“${curto(String(t))}”`;
const porcento = (n) => `${Math.round(n * 100)}%`;
const simNao = (b) => (b ? 'sim' : 'não');
const de = (mapa) => (v) => mapa[v] ?? String(v ?? 'nada');

export function nomeDaAncora(a) {
  if (!a) return 'até o fim da cena';
  if (a.em === 'palavra') return `na palavra “${limpa(a.palavra)}”`;
  return a.ponto === 'fim' ? 'no fim da cena' : 'no começo da cena';
}

/** "Som: sino" vira "Sino". */
export function nomeDoSom(nome) {
  const limpo = nome.replace(/^Som: /, '');
  return limpo.charAt(0).toUpperCase() + limpo.slice(1);
}

/** Nome que a pessoa reconhece para qualquer peça da cena. */
export function nomeDaPeca(peca, midias = []) {
  const midia = () => midias.find((m) => m.id === peca.midia)?.nome.replace(/^Som: /, '');
  if (peca.plano) return `Câmera ${PLANOS[peca.plano]?.toLowerCase() ?? ''}`.trim();
  if (typeof peca.acao === 'string') return entre(peca.acao);
  switch (peca.tipo) {
    case 'texto':
      return entre(peca.texto);
    case 'foto':
      return `Foto ${midia() ? entre(midia()) : ''}`.trim();
    case 'video':
      return `Vídeo ${midia() ? entre(midia()) : ''}`.trim();
    case 'passos':
      return 'Passos';
    case 'comparar':
      return 'Comparação';
    case 'html':
      return 'Desenho da IA';
    default:
      return peca.midia ? `Som ${midia() ?? ''}`.trim() : entre(peca.texto ?? peca.rotulo ?? peca.nome ?? 'peça');
  }
}

/** Como mostrar cada campo: [nome, formato do valor]. Campo fora da lista aparece só como "mudou". */
const CAMPOS = {
  texto: ['Texto', entre],
  tamanho: ['Tamanho', porcento],
  cor: ['Cor', (c) => (c === null ? 'a do estilo' : (NOMES_DE_COR[c.toLowerCase()] ?? c))],
  fundo: ['Faixa atrás', simNao],
  entrada: ['Jeito de entrar', de(ENTRADAS)],
  entra: ['Quando aparece', nomeDaAncora],
  sai: ['Quando some', nomeDaAncora],
  camera: ['Movimento da foto', de(CAMERAS_DA_FOTO)],
  zoom: ['Aproximação', porcento],
  volume: ['Volume', porcento],
  titulo: ['Nome da cena', entre],
  passagem: ['Entrada da cena', de(PASSAGENS)],
  duracaoMinima: ['Dura pelo menos', emSegundos],
  respiroAntes: ['Silêncio antes', emSegundos],
  respiroDepois: ['Silêncio depois', emSegundos],
  pausaAntes: ['Pausa antes', emSegundos],
  jeito: ['Jeito de falar', entre],
  cenario: ['Cenário', entre],
  lugar: ['Lugar', (v) => (typeof v === 'string' ? entre(v) : null)],
  hora: ['Hora', de(HORAS)],
  clima: ['Clima', de(CLIMAS)],
  acao: ['Ação', entre],
  expressao: ['Expressão', entre],
  detalhe: ['Detalhe', entre],
  plano: ['Câmera', de(PLANOS)],
  movimento: ['Movimento da câmera', de(MOVIMENTOS)],
  rotulo: ['Nome', entre],
  mostra: ['Valor mostrado', entre],
  valor: ['Tamanho da barra', String],
  nome: ['Nome', entre],
  roupa: ['Roupa', entre],
  aparencia: ['Aparência', entre],
  corte: ['Começo do trecho', emSegundos],
  duracao: ['Duração', (v) => (v === null ? 'até o fim' : emSegundos(v))],
};
const CALADOS = new Set(['id', 'tipo', 'gravada', 'gravacao', 'voz', 'desenho', 'animada', 'bloco', 'atraso', 'itens', 'falas', 'elementos', 'sons', 'animacao', 'acoes']);
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Lista { onde, de, para, cena } de tudo o que mudou entre duas leituras do vídeo.
 * `de` e `para` faltam quando não cabem em palavras (uma peça arrastada, por exemplo).
 */
export function diferencas(antes, agora) {
  const lista = [];
  const somar = (onde, a, b, cena = null) => {
    // Mudou só por dentro (a posição da mesma palavra, por exemplo): para a pessoa, nada mudou.
    if (a !== undefined && a === b) return;
    lista.push({ onde, de: a, para: b, cena });
  };
  const [x, y] = [antes.dados, agora.dados];
  const [ax, ay] = [x.ajustes, y.ajustes];
  const valor = (onde, a, b, mostrar = String) => !igual(a, b) && somar(onde, mostrar(a), mostrar(b));

  valor('Nome do vídeo', x.titulo, y.titulo, entre);
  valor('Tema', ax.tema, ay.tema, entre);
  valor('Formato', x.formato, y.formato, (f) => FORMATOS[f].nome);
  valor('Estilo', ax.visual.estilo, ay.visual.estilo, de(ESTILOS));
  valor('Cor do tema', ax.visual.cor, ay.visual.cor);
  valor('Legenda', ax.legenda.ligada, ay.legenda.ligada, (v) => (v ? 'ligada' : 'desligada'));
  valor('Tamanho da legenda', ax.legenda.tamanho, ay.legenda.tamanho, de(TAMANHOS));
  valor('Lugar da legenda', ax.legenda.posicao, ay.legenda.posicao, de(LUGARES));
  valor('Destaque da palavra falada', ax.legenda.destaque, ay.legenda.destaque, simNao);
  const nomeDaMusica = (v) => (id) => (id ? (v.midias.find((m) => m.id === id)?.nome ?? id) : 'nenhuma');
  if (ax.musica.midia !== ay.musica.midia) somar('Música', nomeDaMusica(x)(ax.musica.midia), nomeDaMusica(y)(ay.musica.midia));
  valor('Volume da música', ax.musica.volume, ay.musica.volume, porcento);
  for (const [k, nome] of Object.entries(TRILHAS)) {
    valor(`Volume: ${nome.toLowerCase()}`, ax.mixagem[k], ay.mixagem[k], (t) => (t.mudo ? 'sem som' : porcento(t.volume)));
  }

  function campos(a, b, prefixo, cena) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (CALADOS.has(k) || igual(a[k], b[k])) continue;
      const [nome, mostrar] = CAMPOS[k] ?? [];
      if (k === 'midia') {
        somar(`${prefixo}Arquivo`, nomeDaPeca(a, x.midias), nomeDaPeca(b, y.midias), cena);
      } else if (k === 'personagem') {
        const quem = (v, id) => v.personagens.find((p) => p.id === id)?.nome ?? 'ninguém';
        somar(`${prefixo}Quem`, quem(x, a[k]), quem(y, b[k]), cena);
      } else if (!nome || mostrar(b[k] ?? null) === null) somar(`${prefixo}${k === 'lugar' ? 'Lugar na tela' : k === 'foco' ? 'Enquadramento' : (nome ?? 'Ajuste')}`, undefined, undefined, cena);
      else somar(`${prefixo}${nome}`, a[k] === undefined ? 'nada' : mostrar(a[k]), mostrar(b[k]), cena);
    }
  }
  function pecas(a, b, prefixo, cena, nova) {
    const velhas = new Map(a.map((p) => [p.id, p]));
    const ficou = new Set(b.map((p) => p.id));
    for (const p of a) if (!ficou.has(p.id)) somar(`${prefixo}tirou`, nomeDaPeca(p, x.midias), undefined, cena);
    for (const p of b) {
      const velha = velhas.get(p.id);
      if (!velha) somar(`${prefixo}${nova}`, undefined, nomeDaPeca(p, y.midias), cena);
      else {
        campos(velha, p, `${prefixo}${nomeDaPeca(p, y.midias)}: `, cena);
        if (p.itens) pecas(velha.itens ?? [], p.itens, prefixo, cena, 'item novo');
      }
    }
  }

  for (const p of y.personagens) {
    const velho = x.personagens.find((q) => q.id === p.id);
    if (!velho) somar('Personagem novo', undefined, p.nome);
    else {
      campos(velho, p, `${p.nome}: `, null);
      valor(`${p.nome}: Voz`, velho.voz, p.voz, (v) => (v.velocidade === 1 ? v.id : `${v.id}, velocidade ${porcento(v.velocidade)}`));
    }
  }
  for (const p of x.personagens) if (!y.personagens.some((q) => q.id === p.id)) somar('Personagem tirado', p.nome, undefined);

  const antigas = new Map(antes.cenas.map((c, i) => [c.id, { c, i }]));
  agora.cenas.forEach((c, i) => {
    const velha = antigas.get(c.id)?.c;
    const nome = `Cena ${i + 1}`;
    if (!velha) return void somar(nome, undefined, `cena nova (${TIPOS[c.tipo].toLowerCase()})`, c.id);
    const p = `${nome} · `;
    campos(velha, c, p, c.id);
    pecas(velha.falas, c.falas, `${p}Fala `, c.id, 'nova');
    pecas(velha.elementos, c.elementos, p, c.id, 'colocou');
    pecas(velha.sons, c.sons, p, c.id, 'colocou');
    if (c.animacao && velha.animacao) {
      const { camera: k1, ...resto1 } = velha.animacao;
      const { camera: k2, ...resto2 } = c.animacao;
      campos(resto1, resto2, p, c.id);
      pecas(resto1.acoes, resto2.acoes, `${p}Ação `, c.id, 'nova');
      pecas(k1, k2, p, c.id, 'colocou');
    }
    return undefined;
  });
  const hoje = new Set(agora.cenas.map((c) => c.id));
  for (const { c, i } of antigas.values()) if (!hoje.has(c.id)) somar(`Cena ${i + 1}`, c.titulo || c.falas[0]?.texto || 'cena', 'apagada');
  const ordem = (v, w) => v.cenas.filter((c) => w.cenas.some((d) => d.id === c.id)).map((c) => c.id);
  if (!igual(ordem(antes, agora), ordem(agora, antes))) somar('Ordem das cenas', undefined, undefined);
  return lista;
}

/* ---------- histórico ---------- */

const PONTOS = {
  titulo: 'o nome',
  tema: 'o tema',
  formato: 'o formato',
  visual: 'o visual',
  legenda: 'a legenda',
  musica: 'a música',
  mixagem: 'os volumes',
  personagens: 'os personagens',
  midias: 'as mídias',
};
const PARTES = { falas: 'a fala', elementos: 'o que aparece', sons: 'os sons', animacao: 'a animação', passagem: 'a entrada', titulo: 'o nome', duracaoMinima: 'a duração' };
/** O que mudou dentro de uma peça: "o texto", "a cor". */
const DETALHES = {
  texto: 'o texto',
  tamanho: 'o tamanho',
  cor: 'a cor',
  lugar: 'o lugar de um texto',
  foco: 'o enquadramento da foto',
  zoom: 'o enquadramento da foto',
  midia: 'a foto',
  fundo: 'a faixa do texto',
  camera: 'o movimento da foto',
  entrada: 'o jeito de entrar',
  entra: 'quando aparece',
  sai: 'quando some',
  volume: 'o volume',
};
const juntar = (l) => (l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);

/** Uma linha do histórico, sem nomes internos. `todas`: a lista inteira, para explicar o que foi desfeito. */
export function frase(mudanca, video, todas = []) {
  const { descricao } = mudanca;
  const desfez = /^Desfez a mudança (\d+)/.exec(descricao);
  if (desfez) {
    const alvo = todas.find((m) => m.versao === Number(desfez[1]));
    const oQue = alvo ? frase(alvo, video, todas) : `a mudança ${desfez[1]}`;
    if (mudanca.efeito === 'refez') return `Refez: ${oQue.replace(/^(Desfez|Refez): /, '')}`;
    return `Desfez: ${oQue.replace(/^(Desfez|Refez): /, '')}`;
  }
  const numero = (id) => {
    const i = video.cenas.findIndex((c) => c.id === id);
    return i < 0 ? 'uma cena que saiu' : `a cena ${i + 1}`;
  };
  const daCena = /^(Moveu|Dividiu|Duplicou|Apagou) a cena ([\w-]+)(?: para a posição (\d+))?/.exec(descricao);
  if (daCena) {
    const [, verbo, id, posicao] = daCena;
    if (posicao) return `Levou uma cena para a posição ${posicao}`;
    return verbo === 'Apagou' ? 'Apagou uma cena' : `${verbo} ${numero(id)}`;
  }
  if (descricao.startsWith('Criou a cena')) return 'Colocou uma cena nova';
  if (descricao.startsWith('Voltou ao ponto')) return 'Voltou a um ponto anterior';
  if (/^(Alterou|Ajustou|Prendeu|Animou|Mudou|Aparou|Dividiu o som|Trilha|Corrigiu|Tirou|Salvou)/.test(descricao)) {
    const cenas = new Map();
    const geral = new Set();
    for (const o of mudanca.onde) {
      const [lista, id, parte, , campo, , doItem] = o.split(' > ');
      if (lista !== 'cenas') geral.add(PONTOS[lista] ?? 'um ajuste');
      else cenas.set(id, (cenas.get(id) ?? new Set()).add((parte === 'elementos' && (DETALHES[doItem] ?? DETALHES[campo])) || (PARTES[parte] ?? 'um ajuste')));
    }
    const verbo = descricao.startsWith('Prendeu') ? 'Mudou quando aparece' : descricao.startsWith('Animou') ? 'Desenhou' : 'Mudou';
    const partes = [...geral];
    if (cenas.size === 1) {
      const [[id, oQue]] = cenas;
      const onde = numero(id).replace(/^a cena/, 'na cena').replace(/^uma/, 'em uma');
      if (verbo === 'Desenhou') return `Desenhou ${numero(id)}`;
      if (verbo !== 'Mudou') return `${verbo}, ${onde}`;
      partes.push(`${juntar([...oQue])} ${onde}`);
    } else if (cenas.size) partes.push(`${cenas.size} cenas`);
    return partes.length ? `Mudou ${juntar(partes)}` : descricao;
  }
  return descricao;
}
