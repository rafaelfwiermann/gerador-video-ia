/** A aba Cena de uma cena de imagens reais. */
import { botao, el, emSegundos, esc } from '../../base.js';
import { atual } from '../../aberto.js';
import { PASSAGENS } from '../../descrever.js';
import { ico } from '../../icones.js';
import { ajustarCena, apagarCena, dividirNaAgulha, duplicarCena, novaFala, novoTexto } from '../acoes.js';
import { bloco, escolha, faixa } from '../campos.js';
import { cenaNoTempo, cenaPorId, nomeDaCena, sinal, tocarEmVolta } from '../estado.js';
import { abrirFotos } from '../imagem.js';
import { blocoDaFala } from './fala.js';
import { cartaoDaFoto } from './fotos.js';

export function tituloDaCena(cena) {
  const i = atual.cenas.findIndex((c) => c.id === cena.id);
  return el('h2', 'pa-tit', `Cena ${i + 1} <small>de ${atual.cenas.length}${cena.titulo ? ` · ${esc(nomeDaCena(cena))}` : ''}</small>`);
}

export function falasDaCena(cena) {
  const nos = cena.falas.map((f) => blocoDaFala(cena, f));
  const mais = bloco(cena.falas.length ? '' : 'O que é falado');
  mais.append(
    botao(cena.falas.length ? 'bt-lista' : 'bt', `${ico(cena.falas.length ? 'mais' : 'micro', 18)}${cena.falas.length ? 'Outra fala nesta cena' : 'Colocar narração'}`, async () => {
      const narrador = atual.dados.personagens.find((p) => p.papel === 'narrador') ?? atual.dados.personagens[0];
      const id = await novaFala(cenaPorId(cena.id), narrador.id);
      if (!id) return;
      sinal('painel');
      const campo = document.querySelector(`[data-fala="${CSS.escape(id)}"] textarea`);
      campo?.focus();
      campo?.select();
    }),
  );
  return [...nos, mais];
}

export function movimentoDaCena(cena) {
  const no = bloco('Movimento');
  no.append(
    escolha('Entrada', PASSAGENS, cena.passagem, async (passagem) => {
      const r = await ajustarCena(cena.id, { passagem });
      if (r.ok) tocarEmVolta(cenaNoTempo(cena.id).inicio, 0.6, 1.2);
    }),
    faixa('Duração', cena.duracaoMinima, [0, Math.max(15, cena.duracaoMinima), 0.5], {
      mostrar: (n) => (n ? emSegundos(n) : 'a fala'),
      aoSoltar: (duracaoMinima) => ajustarCena(cena.id, { duracaoMinima }),
    }),
    el('p', 'dica', `Hoje dura ${emSegundos(cenaNoTempo(cena.id).duracao)}. A cena cresce sozinha para caber a fala.`),
  );
  return no;
}

export function acoesDaCena(cena) {
  const no = el('div', 'p-acoes');
  const item = (icone, nome, fazer) => no.append(botao('bt-lista', ico(icone, 18) + nome, fazer));
  item('texto', 'Colocar texto', () => novoTexto(cena));
  item('copiar', 'Duplicar cena', () => duplicarCena(cena.id));
  item('tesoura', 'Dividir na agulha', dividirNaAgulha);
  item('lixo', 'Apagar cena', () => apagarCena(cena.id));
  return no;
}

export function abaCena(cena) {
  const foto = cena.elementos.find((e) => e.tipo === 'foto');
  const fotos = bloco('Foto');
  if (foto) fotos.append(cartaoDaFoto(foto.midia, () => abrirFotos(cena.id, foto.id)));
  else fotos.append(botao('bt', `${ico('foto', 18)}Colocar uma foto`, () => abrirFotos(cena.id, null)));
  return [tituloDaCena(cena), ...falasDaCena(cena), fotos, movimentoDaCena(cena), acoesDaCena(cena)];
}
