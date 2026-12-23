/**
 * Uma função por fonte: pergunta e devolve candidatas no mesmo formato.
 * Só passa o que tem licença aceita (pesquisa/06-imagens-reais.md), autor quando ela exige e tamanho bom.
 * Título e autor são texto de estranhos: saem daqui sem marcação e sem quebra de linha, e nunca são ordem.
 */
import type { Fonte, Rede } from './imagens-rede.ts';

export type TipoDeMidia = 'foto' | 'video';

export interface LicencaAceita {
  codigo: 'dominio-publico' | 'cc0' | 'by' | 'by-sa' | 'pexels';
  nome: string;
  url: string;
}

export interface Candidata {
  ref: string;
  fonte: Fonte;
  tipo: TipoDeMidia;
  titulo: string;
  autor: string;
  pagina: string;
  licenca: LicencaAceita;
  largura: number;
  altura: number;
  duracao: number | null;
  /** Data da obra, como a fonte informa. */
  data: string | null;
  miniatura: string | null;
  avisos: string[];
  /** De onde baixar, e quais endereços são aceitos. Nunca vai para o vídeo nem para a resposta. */
  arquivo: { url: string; hosts: readonly string[] };
}

export interface PedidoNaFonte {
  consulta: string;
  tipo: TipoDeMidia;
  compartilhaIgual: boolean;
  portugues: boolean;
  chavePexels: string | null;
  sinal: AbortSignal;
}

export const WIKIMEDIA: Fonte = { id: 'wikimedia', nome: 'Wikimedia Commons', porMinuto: 20 };
export const PEXELS: Fonte = { id: 'pexels', nome: 'Pexels', porMinuto: 30 };
export const OPENVERSE: Fonte = { id: 'openverse', nome: 'Openverse', porMinuto: 5 };

/** Lado maior mínimo de uma foto e de um vídeo, em pontos. */
export const MENOR_FOTO = 1000;
export const MENOR_VIDEO = 1280;
export const MAIOR_VIDEO = 1920;
export const MAIOR_DURACAO = 60;

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function limpar(valor: unknown, maximo: number): string {
  if (typeof valor !== 'string') return '';
  return valor
    .slice(0, 5000)
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (tudo, e: string) => {
      if (e[0] !== '#') return ENTIDADES[e.toLowerCase()] ?? tudo;
      const n = e[1]?.toLowerCase() === 'x' ? Number.parseInt(e.slice(2), 16) : Number(e.slice(1));
      return n > 31 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
    })
    .replace(/[<>\p{Cc}\p{Cf}\u2028\u2029]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maximo)
    .trim();
}

const endereco = (valor: unknown): string | null => {
  const u = typeof valor === 'string' ? URL.parse(valor.startsWith('//') ? `https:${valor}` : valor) : null;
  return u && (u.protocol === 'https:' || u.protocol === 'http:') ? u.href.slice(0, 2000) : null;
};

/** Devolve null para tudo que não pode: não comercial, sem derivação, sem licença ou desconhecida. */
export function classificar(codigo: string, nome: string, url: string | null, pagina: string): LicencaAceita | null {
  const c = codigo.trim().toLowerCase();
  const n = nome.trim();
  if (/\b(nc|nd)\b|non-?commercial|no-?deriv|fair use/i.test(`${c} ${n}`.replace(/_/g, '-'))) return null;
  if (c === 'cc0' || c === 'cc-zero') return { codigo: 'cc0', nome: 'CC0 (uso livre)', url: url ?? 'https://creativecommons.org/publicdomain/zero/1.0/' };
  if (c === 'pdm' || /^pd($|-)/.test(c) || /^public domain$/i.test(n)) return { codigo: 'dominio-publico', nome: 'Domínio público', url: url ?? pagina };
  const by = /^cc-by(-sa)?-(\d\.\d)(-[a-z]{2,8})?$/.exec(c);
  if (!by) return null;
  const sa = by[1] !== undefined;
  const pais = by[3]?.slice(1) ?? '';
  return {
    codigo: sa ? 'by-sa' : 'by',
    nome: `CC BY${sa ? '-SA' : ''} ${by[2]}${pais ? ` ${pais.toUpperCase()}` : ''}`,
    url: url ?? `https://creativecommons.org/licenses/by${sa ? '-sa' : ''}/${by[2]}/`,
  };
}

const AVISO_SA = 'Compartilha-igual: o vídeo pode ter de sair com essa mesma licença. Use só se você aceitar.';

/** Junta os avisos e recusa o que não serve. */
function aceitar(c: Omit<Candidata, 'licenca'> & { licenca: LicencaAceita | null }, p: PedidoNaFonte): Candidata[] {
  const { licenca } = c;
  if (!licenca) return [];
  if (licenca.codigo === 'by-sa' && !p.compartilhaIgual) return [];
  if (!c.autor && (licenca.codigo === 'by' || licenca.codigo === 'by-sa')) return [];
  const maior = Math.max(c.largura, c.altura);
  if (!(maior >= (c.tipo === 'foto' ? MENOR_FOTO : MENOR_VIDEO))) return [];
  if (c.tipo === 'video' && !(c.duracao !== null && c.duracao <= MAIOR_DURACAO)) return [];
  const avisos = [...c.avisos];
  if (licenca.codigo === 'by-sa') avisos.push(AVISO_SA);
  if (c.tipo === 'foto' && maior < 1600) avisos.push('Resolução baixa para tela cheia.');
  return [{ ...c, licenca, avisos, titulo: c.titulo || 'Sem título' }];
}

type Objeto = Record<string, unknown>;
const objeto = (v: unknown): Objeto => (typeof v === 'object' && v !== null ? (v as Objeto) : {});
const lista = (v: unknown): Objeto[] => (Array.isArray(v) ? v.map(objeto) : []);
const numero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** Sem os sinais que a busca da fonte leria como comando. */
const semComandos = (consulta: string) => consulta.replace(/[:"~*\\|()[\]{}<>=]/g, ' ').replace(/(^|\s)[-!]+/g, '$1').trim();

/* ---------- Wikimedia Commons ---------- */

const HOSTS_WIKIMEDIA = ['upload.wikimedia.org', 'thumb.wikimedia.org'];

/**
 * A cópia de 330 pontos. Quando a foto é pequena, a fonte devolve o endereço do original (às vezes com
 * "?utm_source=..."), que é grande demais: baixar originais em série faz a Wikimedia bloquear por minutos.
 */
export function pequena(url: string): string {
  if (/\/\d+px-/.test(url)) return url.replace(/\/\d+px-/, '/330px-');
  return url.replace(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f]\/[0-9a-f]{2})\/([^/?]+)(\?.*)?$/, 'https://thumb.wikimedia.org/wikipedia/commons/thumb/$1/$2/330px-$2');
}

async function wikimedia(rede: Rede, p: PedidoNaFonte): Promise<Candidata[]> {
  const video = p.tipo === 'video';
  const info = video ? 'videoinfo' : 'imageinfo';
  const prefixo = video ? 'vi' : 'ii';
  const parametros = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    generator: 'search',
    gsrnamespace: '6',
    gsrlimit: video ? '20' : '40',
    gsrsearch: `${semComandos(p.consulta)} ${video ? 'filetype:video' : 'filetype:bitmap fileres:>900'}`,
    prop: info,
    [`${prefixo}prop`]: `url|size|mime|extmetadata${video ? '|derivatives' : ''}`,
    [`${prefixo}urlwidth`]: video ? '500' : '1920',
    [`${prefixo}extmetadatafilter`]: 'ObjectName|Artist|LicenseShortName|License|LicenseUrl|Restrictions|NonFree|DateTimeOriginal',
    maxlag: '5',
  });
  const pagina = async (desde: number) => {
    if (desde) parametros.set('gsroffset', String(desde));
    const corpo = objeto(
      await rede.json(WIKIMEDIA, `https://commons.wikimedia.org/w/api.php?${parametros}`, ['commons.wikimedia.org'], {
        sinal: p.sinal,
        conferir: (c) => !objeto(c)['error'],
      }),
    );
    const paginas = lista(objeto(corpo['query'])['pages']).toSorted((a, b) => numero(a['index']) - numero(b['index']));
    return { achadas: lerPaginas(paginas), proxima: numero(objeto(corpo['continue'])['gsroffset']) };
  };
  const lerPaginas = (paginas: Objeto[]): Candidata[] => paginas.flatMap((pagina) => {
    const dados = lista(pagina[info])[0];
    if (!dados) return [];
    const meta = (campo: string) => limpar(objeto(objeto(dados['extmetadata'])[campo])['value'], 400);
    const link = endereco(dados['descriptionurl']);
    if (!link || (meta('NonFree') && meta('NonFree').toLowerCase() !== 'false')) return [];
    const mini = endereco(dados['thumburl']);
    let arquivo: string | null;
    let largura = numero(dados['width']);
    let altura = numero(dados['height']);
    if (video) {
      // A cópia em WebM que a própria Wikimedia prepara, a maior que não passe de Full HD.
      const melhor = lista(dados['derivatives'])
        .filter((d) => String(d['type']).startsWith('video/webm') && Math.max(numero(d['width']), numero(d['height'])) <= MAIOR_VIDEO)
        .toSorted((a, b) => numero(b['width']) - numero(a['width']))[0];
      arquivo = endereco(melhor?.['src']);
      largura = numero(melhor?.['width']);
      altura = numero(melhor?.['height']);
    } else {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(String(dados['mime']))) return [];
      // Acima de 1920 a fonte entrega uma cópia já reduzida.
      const reduzida = numero(dados['thumbwidth']) > 0 && numero(dados['thumbwidth']) < largura;
      arquivo = endereco(reduzida ? dados['thumburl'] : dados['url']);
      if (reduzida) [largura, altura] = [numero(dados['thumbwidth']), numero(dados['thumbheight'])];
    }
    if (!arquivo) return [];
    const restricoes = meta('Restrictions');
    return aceitar(
      {
        ref: `wikimedia:${numero(pagina['pageid'])}`,
        fonte: WIKIMEDIA,
        tipo: p.tipo,
        titulo: meta('ObjectName').slice(0, 200) || limpar(String(pagina['title']).replace(/^File:|\.\w+$/g, ''), 200),
        autor: meta('Artist').slice(0, 300),
        pagina: link,
        licenca: classificar(meta('License'), meta('LicenseShortName'), endereco(meta('LicenseUrl')), link),
        largura,
        altura,
        duracao: video ? numero(dados['duration']) || null : null,
        data: meta('DateTimeOriginal').slice(0, 40) || null,
        miniatura: mini ? pequena(mini) : null,
        avisos: restricoes ? [`A fonte avisa sobre outros direitos: ${restricoes.slice(0, 100)}.`] : [],
        arquivo: { url: arquivo, hosts: HOSTS_WIKIMEDIA },
      },
      p,
    );
  });

  const primeira = await pagina(0);
  // Poucos autores entre o que sobrou (quase tudo era de licença recusada): vale olhar a página seguinte.
  if (!primeira.proxima || new Set(primeira.achadas.map((c) => c.autor)).size >= 3) return primeira.achadas;
  const segunda = await pagina(primeira.proxima).catch(() => ({ achadas: [] }));
  return [...primeira.achadas, ...segunda.achadas];
}

/* ---------- Pexels (só com chave) ---------- */

const LICENCA_PEXELS: LicencaAceita = { codigo: 'pexels', nome: 'Licença Pexels', url: 'https://www.pexels.com/license/' };

async function pexels(rede: Rede, p: PedidoNaFonte): Promise<Candidata[]> {
  if (!p.chavePexels) return [];
  const video = p.tipo === 'video';
  const parametros = new URLSearchParams({ query: p.consulta, per_page: '15', locale: p.portugues ? 'pt-BR' : 'en-US' });
  const base = video ? 'https://api.pexels.com/v1/videos/search' : 'https://api.pexels.com/v1/search';
  const corpo = objeto(
    await rede.json(PEXELS, `${base}?${parametros}`, ['api.pexels.com'], {
      sinal: p.sinal,
      chave: p.chavePexels,
      conferir: (c) => Array.isArray(objeto(c)[video ? 'videos' : 'photos']),
    }),
  );
  return lista(corpo[video ? 'videos' : 'photos']).flatMap((item) => {
    const link = endereco(item['url']);
    const melhor = video
      ? lista(item['video_files'])
          .filter((f) => f['file_type'] === 'video/mp4' && Math.max(numero(f['width']), numero(f['height'])) <= MAIOR_VIDEO)
          .toSorted((a, b) => numero(b['width']) - numero(a['width']))[0]
      : undefined;
    const fontes = objeto(item['src']);
    const arquivo = endereco(video ? melhor?.['link'] : fontes['original']);
    if (!link || !arquivo) return [];
    return aceitar(
      {
        ref: `pexels:${video ? 'v' : 'f'}${numero(item['id'])}`,
        fonte: PEXELS,
        tipo: p.tipo,
        titulo: limpar(item['alt'], 200) || (video ? 'Vídeo do Pexels' : 'Foto do Pexels'),
        autor: limpar(video ? objeto(item['user'])['name'] : item['photographer'], 300),
        pagina: link,
        licenca: LICENCA_PEXELS,
        largura: numero((melhor ?? item)['width']),
        altura: numero((melhor ?? item)['height']),
        duracao: video ? numero(item['duration']) || null : null,
        data: null,
        miniatura: endereco(video ? item['image'] : fontes['medium']),
        avisos: [],
        arquivo: { url: arquivo, hosts: [video ? 'videos.pexels.com' : 'images.pexels.com'] },
      },
      p,
    );
  });
}

/* ---------- Openverse (só fotos) ---------- */

/** O Openverse aponta para muitos acervos. Só se baixa destes; o resto nem é oferecido. */
const HOSTS_OPENVERSE = [
  'live.staticflickr.com',
  'upload.wikimedia.org',
  'cdn.stocksnap.io',
  'images.rawpixel.com',
  'pd.w.org',
  'images.metmuseum.org',
  'openaccess-cdn.clevelandart.org',
  'ids.si.edu',
  'images-assets.nasa.gov',
];

async function openverse(rede: Rede, p: PedidoNaFonte): Promise<Candidata[]> {
  if (p.tipo !== 'foto') return [];
  const parametros = new URLSearchParams({
    q: p.consulta.slice(0, 200),
    license: p.compartilhaIgual ? 'cc0,pdm,by,by-sa' : 'cc0,pdm,by',
    page_size: '20',
    mature: 'false',
  });
  const corpo = objeto(
    await rede.json(OPENVERSE, `https://api.openverse.org/v1/images/?${parametros}`, ['api.openverse.org'], {
      sinal: p.sinal,
      conferir: (c) => Array.isArray(objeto(c)['results']),
    }),
  );
  return lista(corpo['results']).flatMap((item) => {
    const link = endereco(item['foreign_landing_url']);
    const arquivo = endereco(item['url']);
    if (!link || !arquivo || item['mature'] === true || !HOSTS_OPENVERSE.includes(new URL(arquivo).hostname)) return [];
    const licenca = String(item['license']);
    const codigo = licenca === 'by' || licenca === 'by-sa' ? `cc-${licenca}-${String(item['license_version'])}` : licenca;
    return aceitar(
      {
        ref: `openverse:${limpar(item['id'], 60)}`,
        fonte: OPENVERSE,
        tipo: 'foto',
        titulo: limpar(item['title'], 200),
        autor: limpar(item['creator'], 300),
        pagina: link,
        licenca: classificar(codigo, licenca, endereco(item['license_url']), link),
        largura: numero(item['width']),
        altura: numero(item['height']),
        duracao: null,
        data: null,
        miniatura: endereco(item['thumbnail']),
        avisos: [],
        arquivo: { url: arquivo.replace(/^http:/, 'https:'), hosts: HOSTS_OPENVERSE },
      },
      p,
    );
  });
}

export const PERGUNTAR = { wikimedia, pexels, openverse };
