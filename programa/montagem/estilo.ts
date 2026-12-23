/** Aparência aprovada no protótipo. Medidas em cqmin: 1% do menor lado da tela. */
import type { Elemento, Formato, Video } from '../modelo/esquema.ts';

type Papel = Extract<Elemento, { tipo: 'texto' }>['papel'] | 'passos' | 'comparar';
/** [esquerda, topo, largura] em %; topo negativo é a distância até embaixo. */
type Lugar = readonly [number, number, number];

const CHEIA: Record<Formato, Record<Papel, Lugar>> = {
  deitado: { chapeu: [6, 9, 60], titulo: [6, -24, 66], frase: [6, -24, 62], numero: [6, 20, 88], rotulo: [6, 49, 56], topico: [6, 10, 80], passos: [6, 32, 88], comparar: [6, 29, 80] },
  em_pe: { chapeu: [7, 10, 80], titulo: [7, -26, 86], frase: [7, -26, 84], numero: [7, 26, 88], rotulo: [7, 42, 78], topico: [7, 14, 86], passos: [8, 24, 84], comparar: [7, 27, 86] },
  quadrado: { chapeu: [7, 8, 80], titulo: [7, -24, 84], frase: [7, -24, 82], numero: [7, 24, 88], rotulo: [7, 48, 74], topico: [7, 10, 84], passos: [6, 32, 88], comparar: [7, 28, 84] },
};
const AO_LADO: typeof CHEIA = {
  deitado: { chapeu: [5, 10, 42], titulo: [5, 21, 46], frase: [5, 24, 44], numero: [5, 20, 48], rotulo: [5, 46, 40], topico: [5, 10, 44], passos: [5, 27, 46], comparar: [5, 27, 45] },
  em_pe: { chapeu: [7, 50, 80], titulo: [7, 54, 86], frase: [7, 54, 84], numero: [7, 53, 88], rotulo: [7, 67, 80], topico: [7, 50, 86], passos: [7, 56, 86], comparar: [7, 57, 86] },
  quadrado: { chapeu: [6, 41, 80], titulo: [6, 48, 88], frase: [6, 45, 86], numero: [6, 42, 88], rotulo: [6, 65, 84], topico: [6, 41, 86], passos: [6, 50, 88], comparar: [6, 51, 86] },
};

const fotoAoLado = (video: Video) => video.visual.estilo === 'cartaz' || video.visual.estilo === 'caderno';

/** Em cena animada o desenho ocupa a tela toda, qualquer que seja o estilo. */
export const lugarDe = (video: Video, papel: Papel, telaCheia: boolean): Lugar =>
  (fotoAoLado(video) && !telaCheia ? AO_LADO : CHEIA)[video.formato][papel];

/** Um número comprido diminui até caber na largura. */
export function tamanhoDoNumero(video: Video, texto: string): number {
  const { estilo } = video.visual;
  const largura = ((fotoAoLado(video) ? AO_LADO : CHEIA)[video.formato].numero[2] / 100) * (video.formato === 'deitado' ? 177 : 100);
  const base = estilo === 'cartaz' ? 25 : video.formato === 'em_pe' ? 20 : 23;
  return Math.min(base, largura / (texto.length * (fotoAoLado(video) ? 0.52 : 0.62)));
}

export const FONTES = ['archivo.woff2', 'youngserif.woff2', 'patrickhand.woff2'];

export const CSS = `
@font-face { font-family: Archivo; src: url(fontes/archivo.woff2); font-weight: 100 900; font-stretch: 62% 125%; }
@font-face { font-family: "Young Serif"; src: url(fontes/youngserif.woff2); }
@font-face { font-family: "Patrick Hand"; src: url(fontes/patrickhand.woff2); }
html, body { margin: 0; overflow: hidden; background: #000; }
#root { position: relative; overflow: hidden; container-type: size; }
:where(#root) { background: #14181a; color: #fff; line-height: 1.08; font-family: "Young Serif", Georgia, serif; --tema-c: color-mix(in oklab, var(--tema) 45%, #ffe9b8); }
.cena, .foto, .quadro, .veu, .bloco, .livre, .falta { position: absolute; inset: 0; }
.bloco { width: 100%; height: 100%; object-fit: cover; z-index: 1; } .cena { z-index: 2; } .legenda { z-index: 5; }
.quadro { overflow: hidden; } .quadro img { width: 100%; height: 100%; object-fit: cover; display: block; }
.veu { background: #0a0c0c; pointer-events: none; }
.pc { position: absolute; --tam: 1; }
.texto { white-space: pre-line; text-wrap: balance; overflow-wrap: break-word; color: var(--cor, inherit); font-size: calc(var(--tam) * var(--b, 6) * 1cqmin); }
.texto > div { transform-origin: left bottom; }
.titulo { --b: 13; } .frase { --b: 8.6; } .numero { --b: 23; white-space: nowrap; line-height: .95; font-variant-numeric: tabular-nums; } .rotulo { --b: 6.4; line-height: 1.18; } .topico { --b: 6.4; } .chapeu { --b: 4.4; }
.f-em_pe .titulo { --b: 15; } .f-em_pe .frase { --b: 10; } .f-em_pe .rotulo { --b: 7; } .f-em_pe .topico { --b: 7.6; } .f-em_pe .chapeu { --b: 5; }
.passos > div { display: flex; gap: 3cqmin; font-size: calc(var(--tam) * 6.2cqmin); }
.passo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2.2cqmin; padding: 4cqmin; background: rgb(12 18 17 / .62); border-top: .9cqmin solid var(--tema-c); } .passo b { font: 700 .72em Archivo; color: var(--tema-c); }
.f-em_pe .passos > div, .f-quadrado .passos > div, .lado .passos > div { flex-direction: column; } .f-em_pe .passo, .f-quadrado .passo, .lado .passo { flex-direction: row; align-items: baseline; padding: 2.6cqmin 3.6cqmin; border-top: 0; border-left: .9cqmin solid var(--tema-c); } .lado .passos > div { gap: 2cqmin; }
.comparar > div { display: grid; gap: 4.5cqmin; font-size: calc(var(--tam) * 5.8cqmin); } .barra { display: grid; grid-template-columns: 1fr auto; gap: 1.4cqmin 3cqmin; align-items: baseline; } .trilho { grid-column: 1/-1; grid-row: 2; height: 7cqmin; background: rgb(255 255 255 / .2); } .trilho i { display: block; height: 100%; background: #f4efe0; transform-origin: left; } .barra:nth-child(2n) i { background: var(--tema-c); } .val { font-size: .85em; text-align: right; }
.com-fundo > div > span { background: rgb(14 20 19 / .82); box-decoration-break: clone; -webkit-box-decoration-break: clone; padding: .06em .22em; }
.falta { display: grid; place-content: center; gap: 3cqmin; padding: 8cqmin; background: #24313a; font: 500 4.6cqmin/1.3 Archivo; } .falta b { font-size: 1.3em; } .falta ol { margin: 0; padding-left: 1.2em; }
.ar { position: absolute; inset: 0; overflow: hidden; pointer-events: none; } .ar i { position: absolute; }
.inteira { white-space: nowrap; } .contagem { position: relative; display: inline-block; } .valor { position: absolute; inset: 0; }
.antigo { position: absolute; top: 3cqmin; right: 3cqmin; padding: 1cqmin 2cqmin; background: #17201d; color: #ffe08a; font: 600 3.4cqmin/1.2 Archivo; }

.st-documentario .foto::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, rgb(8 12 12 / .82), rgb(8 12 12 / .12) 58%, rgb(8 12 12 / .3)); }
.st-documentario .forte .foto::after { background: rgb(8 14 13 / .58); } .st-documentario .texto { text-shadow: 0 .02em .3em #0007; } .st-documentario .chapeu, .st-documentario .topico { font-family: Archivo; font-weight: 600; } .st-documentario .chapeu > div { padding-left: .7em; border-left: .22em solid var(--tema-c); }

.st-cartaz { background: var(--tema); color: #fff6e2; font-family: Archivo; font-weight: 850; font-stretch: 66%; line-height: .94; } .st-cartaz .foto { left: 53%; } .f-em_pe.st-cartaz .foto { left: 0; bottom: 53%; } .f-quadrado.st-cartaz .foto { left: 0; bottom: 63%; } .st-cartaz .quadro { background: color-mix(in oklab, var(--tema) 25%, #fff3d6); } .st-cartaz .quadro img { filter: grayscale(1) contrast(1.25); mix-blend-mode: multiply; } .st-cartaz .titulo, .st-cartaz .frase, .st-cartaz .numero { text-transform: uppercase; } .st-cartaz .titulo { --b: 19; } .st-cartaz .frase { --b: 11.5; } .st-cartaz .numero { color: var(--cor, #ffe08a); } .st-cartaz .rotulo, .st-cartaz .chapeu, .st-cartaz .topico { font-weight: 650; font-stretch: 88%; line-height: 1.12; } .st-cartaz .passo { background: rgb(0 0 0 / .18); } .f-em_pe.st-cartaz .titulo { --b: 18; } .f-em_pe.st-cartaz .frase { --b: 12.8; } .f-quadrado.st-cartaz .titulo { --b: 15.5; }

.st-caderno { background: #f6f1e1 repeating-linear-gradient(0deg, transparent 0 7.2cqh, #bfd0dc 7.2cqh calc(7.2cqh + .3cqh)); color: #22324b; font-family: "Patrick Hand", cursive; line-height: 1.06; } .st-caderno .foto { inset: 9% 5% 21% 54%; rotate: 1.8deg; background: #fffef9; padding: 2cqmin 2cqmin 6cqmin; box-shadow: 0 .8cqmin 2.5cqmin #0004; } .f-em_pe.st-caderno .foto { inset: 4% 9% 54% 9%; } .f-quadrado.st-caderno .foto { inset: 3% 14% 64% 14%; } .st-caderno .quadro { position: relative; height: 100%; inset: auto; } .st-caderno .titulo { --b: 15.5; } .st-caderno .frase { --b: 11; } .st-caderno .rotulo { --b: 7.4; } .st-caderno .numero { color: var(--cor, var(--tema)); } .st-caderno .chapeu { color: var(--cor, var(--tema)); --b: 5.6; } .st-caderno .topico { --b: 8; } .st-caderno .passo { background: none; padding: 1cqmin 2cqmin; border-left-color: var(--tema); font-size: 1.2em; } .st-caderno .passo b { color: var(--tema); } .st-caderno .trilho { background: #22324b1f; } .st-caderno .trilho i { background: #22324b; } .st-caderno .barra:nth-child(2n) i { background: var(--tema); }
.st-caderno .animada { color: #fff; }

.st-noticiario { font-family: Archivo; font-weight: 750; font-stretch: 92%; } .st-noticiario .foto::after { content: ""; position: absolute; inset: 0; background: rgb(10 16 15 / .16); } .st-noticiario .forte .foto::after { background: rgb(10 16 15 / .6); } .st-noticiario .titulo > div > span, .st-noticiario .frase > div > span { background: #f7f4ea; color: var(--cor, #17201d); box-decoration-break: clone; -webkit-box-decoration-break: clone; padding: .02em .24em .05em; } .st-noticiario .titulo, .st-noticiario .frase { line-height: 1.22; --b: 9; } .st-noticiario .titulo { --b: 12; } .st-noticiario .chapeu > div > span, .st-noticiario .topico > div > span { background: var(--tema); padding: .22em .55em; box-decoration-break: clone; -webkit-box-decoration-break: clone; } .st-noticiario .passo { background: #f7f4ea; color: #17201d; border-color: var(--tema); } .st-noticiario .passo b { color: var(--tema); } .st-noticiario .trilho { height: 9cqmin; }

.legenda { position: absolute; left: 6%; right: 6%; bottom: 5.5%; margin: 0; text-align: center; font: 700 calc(var(--lg, 5.1) * 1cqmin)/1.2 Archivo; font-stretch: 100%; color: #fff; } .legenda > span { background: rgb(8 12 12 / .74); padding: .1em .42em .16em; box-decoration-break: clone; -webkit-box-decoration-break: clone; } .t-P { --lg: 4.2; } .t-G { --lg: 6.6; } .f-em_pe .legenda { --lg: 6.6; bottom: 13%; } .f-em_pe .t-P { --lg: 5.4; } .f-em_pe .t-G { --lg: 8.2; } #root .em-meio { bottom: auto; top: 46%; } #root .em-topo { bottom: auto; top: 5%; }

@keyframes sobe { from { opacity: 0; transform: translateY(26%); } } @keyframes aparece { from { opacity: 0; } } @keyframes cresce { from { opacity: 0; transform: scale(.7); } } @keyframes some { to { opacity: 0; } } @keyframes estica { from { transform: scaleX(0); } } @keyframes desliza { from { transform: translateX(100%); } }
@keyframes aproxima { from { transform: scale(1.05); } to { transform: scale(1.14); } } @keyframes afasta { from { transform: scale(1.14); } to { transform: scale(1.05); } } @keyframes direita { from { transform: translateX(2.5%) scale(1.1); } to { transform: translateX(-2.5%) scale(1.1); } } @keyframes esquerda { from { transform: translateX(-2.5%) scale(1.1); } to { transform: translateX(2.5%) scale(1.1); } }
@keyframes passa { to { transform: translate(var(--ax), var(--ay)); } }
@keyframes dita { 0%, 100% { color: #fff; } 1%, 99% { color: #ffd95e; } }
`;
