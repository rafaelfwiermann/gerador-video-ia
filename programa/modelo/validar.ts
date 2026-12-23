/** Confere o vídeo inteiro antes de salvar: forma dos dados, ligações entre as peças e código de cena. */
import * as z from 'zod';
import { ErroDoPedido } from '../erros.ts';
import { Video } from './esquema.ts';
import { problemasDoHtml } from './html-seguro.ts';
import { posicoes, seguirPalavra, separar } from './palavras.ts';
import { falas, ids, presos } from './percorrer.ts';

function problemasDeLigacao(video: Video): string[] {
  const erros: string[] = [];
  const vistos = new Set<string>();
  for (const id of ids(video)) {
    if (vistos.has(id)) erros.push(`o id "${id}" aparece duas vezes`);
    vistos.add(id);
  }
  const personagens = new Set(video.personagens.map((p) => p.id));
  const midias = new Map(video.midias.map((m) => [m.id, m.tipo]));
  const pedeMidia = (id: string, tipo: string, onde: string) => {
    if (midias.get(id) !== tipo) erros.push(`${onde}: não existe ${tipo} com o id "${id}"`);
  };
  for (const { cena, fala } of falas(video)) {
    if (!personagens.has(fala.personagem)) erros.push(`cena ${cena.id}: não existe o personagem "${fala.personagem}"`);
  }
  for (const cena of video.cenas) {
    for (const e of cena.elementos) {
      if (e.tipo === 'foto') pedeMidia(e.midia, 'imagem', `cena ${cena.id}`);
      if (e.tipo === 'video') pedeMidia(e.midia, 'video', `cena ${cena.id}`);
      if (e.tipo === 'html') erros.push(...problemasDoHtml(e.codigo).map((p) => `cena ${cena.id}, elemento ${e.id}: ${p}`));
    }
    for (const s of cena.sons) pedeMidia(s.midia, 'som', `cena ${cena.id}`);
    if (cena.tipo === 'historia_animada') {
      for (const a of cena.animacao.acoes) {
        if (a.personagem !== null && !personagens.has(a.personagem)) {
          erros.push(`cena ${cena.id}: a ação ${a.id} usa o personagem "${a.personagem}", que não existe`);
        }
      }
    }
  }
  if (video.musica.midia !== null) pedeMidia(video.musica.midia, 'som', 'música');
  for (const p of presos(video)) {
    const { ancora } = p;
    if (ancora.em === 'palavra' && !p.cena.falas.some((f) => f.id === ancora.fala)) {
      erros.push(`${p.nome} (${p.id}) está preso à fala "${ancora.fala}", que não é da cena ${p.cena.id}`);
    }
  }
  return erros;
}

/** Âncora nova recebe a posição da palavra. Palavra que não existe é recusada na hora. */
function completarAncoras(video: Video): string[] {
  const erros: string[] = [];
  for (const p of presos(video)) {
    const { ancora } = p;
    if (ancora.em !== 'palavra' || ancora.indice !== undefined) continue;
    const fala = p.cena.falas.find((f) => f.id === ancora.fala);
    if (!fala) continue; // a conferência das ligações explica este caso
    const soltas = separar(fala.texto);
    const indice = posicoes(soltas, ancora.palavra)[ancora.vez - 1];
    if (indice === undefined) {
      const vez = ancora.vez > 1 ? ` pela ${ancora.vez}ª vez` : '';
      erros.push(`a fala ${fala.id} não diz "${ancora.palavra}"${vez}. Ela diz: ${soltas.join(' ')}`);
    } else p.trocar({ ...ancora, indice });
  }
  return erros;
}

/** Quem estava preso a uma fala que mudou de texto segue a mesma palavra. */
export function seguirFalas(antes: Video, depois: Video): void {
  const textos = new Map(falas(antes).map(({ fala }) => [fala.id, fala.texto]));
  for (const p of presos(depois)) {
    const { ancora } = p;
    if (ancora.em !== 'palavra' || ancora.indice === undefined) continue;
    const velho = textos.get(ancora.fala);
    const novo = p.cena.falas.find((f) => f.id === ancora.fala)?.texto;
    if (velho !== undefined && novo !== undefined && velho !== novo) p.trocar(seguirPalavra(velho, novo, ancora));
  }
}

export function validar(bruto: unknown): Video {
  const lido = Video.safeParse(bruto);
  const erros = lido.success ? [] : [z.prettifyError(lido.error)];
  if (lido.success) erros.push(...completarAncoras(lido.data), ...problemasDeLigacao(lido.data));
  if (!lido.success || erros.length) {
    throw new ErroDoPedido('invalido', erros.join('\n'), 'Corrija os pontos acima e envie de novo. Nada foi salvo.', {
      problemas: erros,
    });
  }
  return lido.data;
}
