/**
 * Transforma o vídeo na página que o HyperFrames entende. Só leitura: a página é sempre refeita do zero
 * e ninguém a edita. O movimento é todo em CSS, com o atraso contado desde o começo da cena.
 */
import { QUADROS_POR_SEGUNDO, TAMANHOS, type Cena, type Elemento, type Video } from '../modelo/esquema.ts';
import { arquivosDoHtml } from '../modelo/html-seguro.ts';
import { gravacaoVale } from '../modelo/impressao.ts';
import { legendas } from '../modelo/legenda.ts';
import { blocoVale } from '../modelo/producao.ts';
import { instanteDe, linhaDoTempo, type CenaNoTempo } from '../modelo/tempo.ts';
import { contagem, noAr } from './movimento.ts';
import { CSS, FONTES, lugarDe, tamanhoDoNumero } from './estilo.ts';

/** Nada de fora entra na página, mesmo que um código de cena consiga pedir. */
export const REGRA_DE_CONTEUDO =
  "default-src 'none'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; " +
  "style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; connect-src 'self' data: blob:; " +
  "form-action 'none'; base-uri 'none'";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n3 = (n: number) => String(Math.round(n * 1000) / 1000);
const anima = (nome: string, dura: number, atraso: number, curva = 'cubic-bezier(.22,.61,.36,1)') =>
  `animation:${nome} ${n3(dura)}s ${curva} ${n3(atraso)}s both`;

interface Ajuda {
  video: Video;
  cena: CenaNoTempo;
  arquivo: (midia: string) => string;
  /** segundos desde o começo da cena */
  entra: (id: string) => number;
}

/** Cada palavra fica inteira em uma linha, para o texto não pular enquanto as letras chegam. */
function letraPorLetra(texto: string, atraso: number): string {
  let n = 0;
  const passo = Math.min(0.045, 2.5 / texto.length);
  return texto
    .split(/(\s+)/)
    .map((p) => (/^\s*$/.test(p) ? p : `<span class="inteira">${[...p].map((l) => `<span style="${anima('aparece', 0.001, atraso + n++ * passo, 'linear')}">${esc(l)}</span>`).join('')}</span>`))
    .join('');
}

/** Um valor por vez, no mesmo lugar. O último guarda o espaço e fica. */
function contar(texto: string, atraso: number): string {
  const valores = contagem(texto);
  const passo = 1.2 / valores.length;
  const quadros = valores.map((v, i) => {
    const entra = anima('aparece', 0.001, atraso + i * passo, 'linear');
    if (i === valores.length - 1) return `<span style="${entra}">${esc(v)}</span>`;
    return `<span class="valor" aria-hidden="true" style="${entra},${anima('some', 0.001, atraso + (i + 1) * passo, 'linear').replace('animation:', '')}">${esc(v)}</span>`;
  });
  return `<span class="contagem">${quadros.join('')}</span>`;
}

function elemento(e: Elemento, animada: boolean, { video, cena, arquivo, entra }: Ajuda): string {
  const atraso = entra(e.id);
  const sai = instanteDe(cena, e.id, 'sai');
  const saida = sai === null ? '' : anima('some', 0.3, sai - cena.inicio, 'linear');
  const id = `id="x-${e.id}"`;
  const surge = (nome: string) => (nome === 'nenhuma' ? anima('aparece', 0.001, atraso, 'linear') : anima(nome === 'digita' || nome === 'conta' ? 'aparece' : nome, 0.55, atraso));

  if (e.tipo === 'foto') {
    const camera = e.camera === 'parada' ? '' : anima(e.camera, cena.duracao, 0, 'linear');
    // `scale` se soma ao movimento, que usa `transform`.
    const zoom = e.zoom === 1 ? '' : `scale:${n3(e.zoom)};transform-origin:${e.foco.x}% ${e.foco.y}%;`;
    const chega = atraso > 0 ? anima('aparece', 0.4, atraso, 'linear') : '';
    return `<div ${id} class="foto" style="${saida}"><div class="quadro" style="${chega}"><img src="${esc(arquivo(e.midia))}" alt="" style="object-position:${e.foco.x}% ${e.foco.y}%;${zoom}${camera}"></div></div>`;
  }
  if (e.tipo === 'html') {
    const marcas = e.itens.map((i) => `--${i.nome}:${n3(entra(i.id))}s`).join(';');
    // O CSS da cena só enxerga a própria caixa.
    const codigo = e.codigo.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (_t, css: string) => `<style>@scope (#x-${e.id}) {${css}}</style>`);
    return `<div ${id} class="livre" style="--entra:${n3(atraso)}s;--fim:${n3(cena.duracao)}s;${marcas};${saida}">${codigo}</div>`;
  }
  if (e.tipo === 'video') return ''; // vídeos ficam fora da cena; ver montarHtml

  const papel = e.tipo === 'texto' ? e.papel : e.tipo;
  const [x, y, largura] = lugarDe(video, papel, animada);
  const lugar =
    e.tipo === 'texto' && e.lugar
      ? `left:${e.lugar.x}%;top:${e.lugar.y}%;width:${e.lugar.largura}%`
      : `left:${x}%;${y < 0 ? `bottom:${-y}%` : `top:${y}%`};${e.tipo === 'texto' ? `max-width:${largura}%` : `width:${largura}%`}`;
  const abre = (classe: string, mais = '') => `<div ${id} class="pc ${classe}" style="${lugar};--tam:${e.tamanho};${mais}${saida}">`;

  if (e.tipo === 'texto') {
    const cor = e.cor ? `--cor:${e.cor};` : '';
    const cabe = e.papel === 'numero' ? `--b:${n3(tamanhoDoNumero(video, e.texto))};` : '';
    if (e.entrada === 'digita' || (e.entrada === 'conta' && /\d/.test(e.texto))) {
      const dentro = e.entrada === 'digita' ? letraPorLetra(e.texto, atraso) : contar(e.texto, atraso);
      return `${abre(`texto ${e.papel}${e.fundo ? ' com-fundo' : ''}`, cor + cabe)}<div style="${e.fundo ? anima('aparece', 0.001, atraso, 'linear') : ''}"><span>${dentro}</span></div></div>`;
    }
    return `${abre(`texto ${e.papel}${e.fundo ? ' com-fundo' : ''}`, cor + cabe)}<div style="${surge(e.entrada)}"><span>${esc(e.texto)}</span></div></div>`;
  }
  if (e.tipo === 'passos') {
    const itens = e.itens.map((i, k) => `<div id="x-${i.id}" class="passo" style="${anima('sobe', 0.5, entra(i.id))}"><b>${k + 1}</b><span>${esc(i.texto)}</span></div>`);
    return `${abre('passos')}<div>${itens.join('')}</div></div>`;
  }
  const maior = Math.max(...e.itens.map((i) => i.valor), 1e-9);
  const barras = e.itens.map(
    (i) =>
      `<div id="x-${i.id}" class="barra"><span>${esc(i.rotulo)}</span><span class="val">${esc(i.mostra)}</span>` +
      `<div class="trilho"><i style="width:${n3(Math.max(4, (i.valor / maior) * 100))}%;${anima('estica', 0.9, entra(i.id))}"></i></div></div>`,
  );
  return `${abre('comparar')}<div style="${surge('aparece')}">${barras.join('')}</div></div>`;
}

/** Enquanto a animação não existe, a cena mostra o que vai acontecer e quando. */
function porFazer(cena: Extract<Cena, { tipo: 'historia_animada' }>, entra: Ajuda['entra'], desde: number): string {
  const acoes = cena.animacao.acoes.slice(0, 8).map((a) => `<li style="${anima('aparece', 0.2, entra(a.id), 'linear')}">${esc(a.acao)}</li>`);
  return `<div class="falta" style="${desde > 0 ? anima('aparece', 0.001, desde, 'linear') : ''}"><b>Animação por fazer</b><span>${esc([cena.animacao.lugar, cena.animacao.cenario].filter(Boolean).join('. ').slice(0, 160))}</span><ol>${acoes.join('')}</ol></div>`;
}

export interface Montagem {
  html: string;
  /** Arquivos da pasta do vídeo que a página usa. */
  arquivos: string[];
}

export function montarHtml(video: Video): Montagem {
  const { largura, altura } = TAMANHOS[video.formato];
  const linha = linhaDoTempo(video);
  const arquivos = new Set<string>();
  const usar = (caminho: string) => (arquivos.add(caminho), caminho);
  const caminhos = new Map(video.midias.map((m) => [m.id, m]));
  const arquivo = (id: string) => usar(caminhos.get(id)?.arquivo ?? '');
  const clipe = (inicio: number, fim: number, trilha: number) =>
    `data-start="${n3(inicio)}" data-duration="${n3(fim - inicio)}" data-track-index="${trilha}"`;

  const partes: string[] = [];
  const som = (id: string, origem: string, inicio: number, fim: number, trilha: number, volume: number, mais = '') => {
    const ate = Math.min(fim, linha.duracao);
    if (volume <= 0 || ate - inicio < 0.02) return;
    partes.push(`<audio id="x-${id}" class="clip" src="${esc(usar(origem))}" ${clipe(inicio, ate, trilha)} data-volume="${n3(volume)}"${mais}></audio>`);
  };
  const volume = (t: { volume: number; mudo: boolean }) => (t.mudo ? 0 : t.volume);

  video.cenas.forEach((cena, i) => {
    const noTempo = linha.cenas[i];
    if (!noTempo) return;
    const { inicio, fim } = noTempo;
    const entra = (id: string) => (instanteDe(noTempo, id) ?? inicio) - inicio;
    const ajuda = { video, cena: noTempo, arquivo, entra };
    const animada = cena.tipo === 'historia_animada';
    const passagem = cena.passagem === 'desliza' ? anima('desliza', 0.45, 0) : '';
    const filme = (id: string, origem: string, de: number, ate: number, mais = '') =>
      partes.push(`<video id="x-${id}" class="clip bloco" src="${esc(usar(origem))}" ${clipe(de, ate, 0)}${mais} muted playsinline preload="auto" style="${passagem}"></video>`);

    let dentro = '';
    if (animada) {
      const { bloco } = cena.animacao;
      const vale = blocoVale(video, cena);
      const ate = bloco && !vale ? Math.min(fim, inicio + bloco.duracao) : fim;
      if (bloco) filme(`bloco-${cena.id}`, bloco.arquivo, inicio, ate);
      // O desenho antigo segue na tela até o novo ficar pronto. Se a cena cresceu, o resto dela mostra o que falta.
      if (!bloco || ate < fim) dentro += porFazer(cena, entra, ate < fim ? ate - inicio : 0);
      if (bloco && !vale) dentro += '<div class="antigo">Desenho antigo, falta refazer</div>';
    }
    for (const e of cena.elementos) {
      if (e.tipo === 'html') arquivosDoHtml(e.codigo).forEach(usar);
      if (e.tipo !== 'video') continue;
      const sai = instanteDe(noTempo, e.id, 'sai') ?? fim;
      const dura = caminhos.get(e.midia)?.duracao;
      const ate = Math.min(sai, dura ? inicio + entra(e.id) + Math.max(0.1, dura - e.corte) : sai);
      filme(e.id, arquivo(e.midia), inicio + entra(e.id), ate, ` data-media-start="${n3(e.corte)}"`);
    }
    const pecas = cena.elementos.map((e) => elemento(e, animada, ajuda));
    // Por cima das fotos e por baixo dos textos.
    const fundos = cena.elementos.findLastIndex((e) => e.tipo === 'foto' || e.tipo === 'video') + 1;
    pecas.splice(fundos, 0, noAr(cena.ar, noTempo.duracao));
    dentro += pecas.filter(Boolean).join('\n');
    if (cena.passagem === 'escurece') dentro += `<div class="veu" style="${anima('some', 0.45, 0, 'linear')}"></div>`;
    const forte = cena.elementos.some((e) => e.tipo === 'passos' || e.tipo === 'comparar' || (e.tipo === 'texto' && e.papel === 'numero'));
    const classes = `clip cena${forte ? ' forte' : ''}${animada ? ' animada' : ''}`;
    partes.push(`<section id="x-${cena.id}" class="${classes}" ${clipe(inicio, fim, 1)} style="${passagem}">\n${dentro}\n</section>`);

    for (const f of noTempo.falas) {
      const fala = cena.falas.find((x) => x.id === f.id);
      const quem = video.personagens.find((p) => p.id === f.personagem);
      const trilha = quem?.papel === 'narrador' ? 'narracao' : 'personagens';
      const altura = volume(video.mixagem[trilha]) * (quem ? volume(quem) : 1);
      if (fala?.gravacao && gravacaoVale(video, fala)) {
        som(`voz-${f.id}`, fala.gravacao.arquivo, f.inicio, f.fim, trilha === 'narracao' ? 3 : 4, altura);
      }
    }
    for (const s of cena.sons) {
      const de = inicio + entra(s.id);
      const inteiro = caminhos.get(s.midia)?.duracao;
      const dura = s.duracao ?? (inteiro ? inteiro - s.corte : fim - de);
      som(s.id, arquivo(s.midia), de, de + dura, 5, s.volume * volume(video.mixagem.efeitos), s.corte ? ` data-media-start="${n3(s.corte)}"` : '');
    }
  });

  if (video.musica.midia) {
    const dura = caminhos.get(video.musica.midia)?.duracao ?? linha.duracao;
    som('musica', arquivo(video.musica.midia), 0, dura, 6, video.musica.volume * volume(video.mixagem.musica), ' data-fade-out="1"');
  }
  if (video.legenda.ligada) {
    const { tamanho, posicao, destaque } = video.legenda;
    legendas(video, linha).forEach((p, i) => {
      const palavras = p.palavras.map((w) => {
        const pinta = destaque ? ` style="${anima('dita', Math.max(0.08, w.fim - w.inicio), w.inicio - p.inicio, 'linear')}"` : '';
        return `<span${pinta}>${esc(w.texto)}</span>`;
      });
      partes.push(`<p id="x-legenda-${i}" class="clip legenda t-${tamanho} em-${posicao}" ${clipe(p.inicio, p.fim, 2)}><span>${palavras.join(' ')}</span></p>`);
    });
  }

  const { estilo, cor } = video.visual;
  const lado = estilo === 'cartaz' || estilo === 'caderno' ? ' lado' : '';
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${REGRA_DE_CONTEUDO}">
<title>${esc(video.titulo)}</title>
<style>html, body, #root { width: ${largura}px; height: ${altura}px; }${CSS}</style>
</head>
<body>
<div id="root" class="st-${estilo} f-${video.formato}${lado}" style="--tema:${cor}" data-composition-id="video" data-start="0" data-duration="${n3(Math.max(linha.duracao, 0.1))}" data-fps="${QUADROS_POR_SEGUNDO}" data-width="${largura}" data-height="${altura}" data-no-timeline>
${partes.join('\n')}
</div>
</body>
</html>
`;
  return { html, arquivos: [...arquivos].filter(Boolean) };
}

export { FONTES };
