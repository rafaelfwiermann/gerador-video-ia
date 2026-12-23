/** No alto de qualquer tela: o que o programa está fazendo agora, em que vídeo, e o caminho até lá. */
import { $, botao, esc } from './base.js';
import { recado } from './avisos.js';
import { ouvir, pedir } from './servidor.js';

const CONTAM = new Set(['roteiro', 'vozes', 'produzir', 'animacoes', 'mp4']);
const vivos = new Map();
const titulos = new Map();

async function tituloDe(video) {
  if (!titulos.has(video)) {
    const r = await pedir('listar_videos');
    if (r.ok) for (const v of r.dados.videos) titulos.set(v.video, v.titulo);
  }
  return titulos.get(video) ?? 'Vídeo';
}
/** A pessoa já está olhando este vídeo? Então a própria tela mostra o andamento. */
const estaNele = (video) => location.hash.endsWith(`/${video}`);

export async function pintarPilula() {
  const t = [...vivos.values()].findLast((x) => !estaNele(x.video));
  const titulo = t && (await tituloDe(t.video));
  const lugar = $('#pilula');
  if (!lugar) return;
  if (!t || !vivos.has(t.id)) return void lugar.replaceChildren();
  let b = $('.pilula', lugar);
  if (!b || b.dataset.trabalho !== t.id) {
    b = botao('pilula', '<i></i><span></span>', () => (location.hash = `#/${t.tipo === 'mp4' ? 'video' : 'andamento'}/${t.video}`));
    b.dataset.trabalho = t.id;
    lugar.replaceChildren(b);
  }
  const mais = vivos.size - 1;
  $('i', b).style.transform = `scaleX(${t.progresso})`;
  $('span', b).innerHTML = `${Math.round(t.progresso * 100)}%${mais ? ` (mais ${mais} na fila)` : ''} · ${esc(titulo)}`;
}

ouvir('trabalho', async (t) => {
  if (!CONTAM.has(t.tipo)) return;
  if (t.estado === 'esperando' || t.estado === 'fazendo') vivos.set(t.id, t);
  else {
    const tinha = vivos.delete(t.id);
    if (tinha && !estaNele(t.video) && t.estado !== 'cancelado') {
      titulos.delete(t.video);
      const nome = await tituloDe(t.video);
      const texto = { roteiro: `O roteiro de “${nome}” está pronto para você ler.`, produzir: `“${nome}” está pronto para ver.`, mp4: `O MP4 de “${nome}” está pronto.` }[t.tipo];
      if (t.estado === 'falhou') recado(`“${nome}” parou: ${t.erro}`, 'Ver', () => (location.hash = `#/${t.tipo === 'mp4' ? 'video' : 'andamento'}/${t.video}`), 9000);
      else if (texto) recado(texto, 'Abrir', () => (location.hash = `#/${t.tipo === 'roteiro' ? 'andamento' : 'video'}/${t.video}`), 9000);
    }
  }
  void pintarPilula();
});
