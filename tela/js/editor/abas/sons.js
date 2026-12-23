/** A aba Sons: volumes, quem narra, música e efeitos. E o painel de um som escolhido na linha do tempo. */
import { $, botao, el, emSegundos, esc } from '../../base.js';
import { recado } from '../../avisos.js';
import { atual } from '../../aberto.js';
import { nomeDoSom as semSom } from '../../descrever.js';
import { ico } from '../../icones.js';
import { tocarSons } from '../../ondas.js';
import { existe, pedir } from '../../servidor.js';
import { tocarAmostra, tocarDoVideo } from '../../som.js';
import { ajustarPeca, apagarSom, colocarSom, dividirSom, enviarSom, mudarTrilha, regravarFala, trocarMusica, trocarVoz } from '../acoes.js';
import { bloco, botaoOuvir, faixa, palavrasPara } from '../campos.js';
import { cenaNoTempo, ed } from '../estado.js';
import { sonsDaTrilha, tempoDoSom, trilhas } from '../trilhas.js';
import { blocoDaFala } from './fala.js';
import { voltarParaCena } from './fotos.js';

const porcento = (n) => `${Math.round(n * 100)}%`;

/** Vozes do programa: não mudam enquanto a tela está aberta, então são lidas uma vez. */
let vozes = null;
export async function lerVozes() {
  if (!vozes) {
    const r = await pedir('opcoes');
    if (r.ok) vozes = r.dados.vozes;
  }
  return vozes ?? [];
}

/** Toca só uma trilha, com a imagem andando junto e o resto calado. */
export function ouvirSo(trilha, aoTocar = () => {}) {
  return (fim) => {
    const sons = sonsDaTrilha(trilha.id).toSorted((a, b) => a.inicio - b.inicio);
    if (!sons.length) {
      recado(trilha.mudo ? 'Esta trilha está sem som. Ligue o som dela para ouvir.' : 'Esta trilha está vazia, ou a voz ainda não foi gravada.');
      return null;
    }
    const { previa } = ed;
    previa.parar();
    const tocaAgora = sons.some((s) => previa.tempo >= s.inicio && previa.tempo < s.inicio + s.duracao - 0.5);
    if (!tocaAgora) previa.ir((sons.find((s) => s.inicio >= previa.tempo) ?? sons[0]).inicio);
    const volume = previa.volume;
    previa.volume = 0;
    let calar = null;
    let acabou = false;
    const controle = new AbortController();
    const parar = () => {
      if (acabou) return;
      acabou = true;
      controle.abort();
      calar?.();
      previa.volume = volume;
      if (previa.tocando) previa.parar();
      fim();
    };
    void tocarSons(atual.id, sons, previa.tempo).then((f) => {
      calar = f;
      if (acabou) return void f();
      previa.tocar();
      aoTocar();
      previa.addEventListener('tempo', ({ detail }) => !detail.tocando && parar(), { signal: controle.signal });
    }, parar);
    return parar;
  };
}

function escolhaDeVoz(personagem) {
  const no = el('div', 'vozes-lista');
  void lerVozes().then((lista) => {
    for (const v of lista) {
      const escolhida = v.id === personagem.voz.id;
      const linha = el('div', `voz${escolhida ? ' on' : ''}`);
      if (existe('ouvir_voz')) linha.append(botaoOuvir(`Ouvir ${v.nome}`, (fim) => tocarAmostra(v.id, fim)));
      const b = botao('voz-n', `<b>${esc(v.nome)}</b><small>${esc(v.jeito)}</small>`, () => !escolhida && trocarVoz(personagem.id, v.id));
      b.setAttribute('aria-pressed', escolhida);
      linha.append(b);
      no.append(linha);
    }
  });
  return no;
}

function subirSom(nome, aoChegar) {
  const no = el('label', 'bt sobe', `${ico('pasta', 18)}${nome}<input type="file" accept="audio/*">`);
  const campo = $('input', no);
  campo.addEventListener('change', async () => {
    if (!campo.files[0]) return;
    no.setAttribute('aria-busy', 'true');
    const id = await enviarSom(campo.files[0]);
    no.removeAttribute('aria-busy');
    campo.value = '';
    if (id) aoChegar(id);
  });
  return no;
}

export function abaSons() {
  const { musica } = atual.dados.ajustes;
  const sons = atual.dados.midias.filter((m) => m.tipo === 'som');

  const volumes = bloco('Volumes');
  for (const t of trilhas().filter((x) => !x.vazia)) {
    const linha = el('div', `volume ${t.classe}`);
    linha.append(
      botaoOuvir(`Ouvir só: ${t.nome}`, ouvirSo(t)),
      faixa(t.nome, t.mudo ? 0 : t.volume, [0, Math.max(1, t.volume), 0.02], {
        mostrar: porcento,
        aoSoltar: (volume) => mudarTrilha(t.id, { volume, ...(t.mudo && volume > 0 ? { mudo: false } : {}) }),
      }),
    );
    volumes.append(linha);
  }

  const nos = [volumes];
  const narrador = atual.dados.personagens.find((p) => p.papel === 'narrador');
  if (narrador) {
    const quem = bloco('Quem narra');
    quem.append(escolhaDeVoz(narrador));
    nos.push(quem);
  }

  const lista = bloco('Música');
  const opcao = (id, nome, arquivo) => {
    const linha = el('div', `voz${musica.midia === id ? ' on' : ''}`);
    if (arquivo) linha.append(botaoOuvir(`Ouvir ${nome}`, (fim) => tocarDoVideo(atual.id, arquivo, fim)));
    const b = botao('voz-n', `<b>${esc(nome)}</b>`, () => musica.midia !== id && trocarMusica(id));
    b.setAttribute('aria-pressed', musica.midia === id);
    linha.append(b);
    return linha;
  };
  // Som curto é efeito; para servir de música precisa ter alguma duração.
  const comoMusica = sons.filter((m) => m.id === musica.midia || (m.duracao ?? 0) >= 8);
  lista.append(opcao(null, 'Sem música'), ...comoMusica.map((m) => opcao(m.id, semSom(m.nome), m.arquivo)), subirSom('Usar música do computador', trocarMusica));
  nos.push(lista);

  const efeitos = bloco('Colocar um efeito');
  efeitos.append(el('p', 'dica', 'Entra na palavra mais perto da agulha.'));
  const grade = el('div', 'efeitos');
  for (const m of sons.filter((x) => x.id !== musica.midia)) {
    const linha = el('div', 'efeito');
    linha.append(
      botaoOuvir(`Ouvir ${semSom(m.nome)}`, (fim) => tocarDoVideo(atual.id, m.arquivo, fim)),
      botao('', `${esc(semSom(m.nome))}${ico('mais', 16)}`, () => colocarSom(m.id, semSom(m.nome)), `Colocar efeito ${semSom(m.nome)}`),
    );
    grade.append(linha);
  }
  efeitos.append(
    grade,
    subirSom('Usar som do computador', (id) => {
      const m = atual.dados.midias.find((x) => x.id === id);
      void colocarSom(id, m?.nome ?? 'O som');
    }),
  );
  nos.push(efeitos);
  return nos;
}

/** O som escolhido na linha do tempo. */
export function abaSom(cena, som) {
  const noTempo = cenaNoTempo(cena.id);
  const { inicio, duracao, preso } = tempoDoSom(noTempo, som);
  const midia = atual.dados.midias.find((m) => m.id === som.midia);
  const no = bloco();
  const linha = el('div', 'fala-ac');
  linha.append(
    botaoOuvir('Ouvir este som', (fim) => tocarDoVideo(atual.id, midia.arquivo, fim)),
    el('span', '', `<b>${esc(semSom(midia?.nome ?? 'Som'))}</b><br><small>Toca por ${emSegundos(duracao)}</small>`),
  );
  no.append(
    linha,
    faixa('Volume', som.volume, [0, Math.max(1.5, som.volume), 0.05], { mostrar: porcento, aoSoltar: (volume) => ajustarPeca(cena.id, som.id, { volume }) }),
  );
  const quando = bloco('Quando toca');
  quando.append(palavrasPara(cena.id, [{ id: som.id, nome: '' }], { acontece: 'toca' }));
  if (preso?.em === 'cena' && preso.ponto === 'fim') quando.append(el('p', 'dica', 'Hoje toca no fim da cena.'));
  const acoes = el('div', 'p-acoes');
  const { tempo } = ed.previa;
  if (existe('dividir_som') && tempo > inicio + 0.1 && tempo < inicio + duracao - 0.1) {
    acoes.append(botao('bt-lista', `${ico('tesoura', 18)}Dividir na agulha`, () => dividirSom(cena.id, som.id, Math.round((ed.previa.tempo - inicio) * 1000) / 1000)));
  }
  acoes.append(botao('bt-lista', `${ico('lixo', 18)}Apagar este som`, () => apagarSom(cena.id, som.id)));
  return [voltarParaCena(cena.id), el('h2', 'pa-tit', 'Efeito sonoro'), no, quando, acoes];
}

/** A fala escolhida na linha do tempo. */
export function abaFala(cena, fala) {
  const nos = [voltarParaCena(cena.id), blocoDaFala(cena, fala)];
  const no = bloco('Tempo');
  no.append(
    faixa('Pausa antes', fala.pausaAntes, [0, Math.max(5, fala.pausaAntes), 0.1], { mostrar: emSegundos, aoSoltar: (pausaAntes) => ajustarPeca(cena.id, fala.id, { pausaAntes }) }),
  );
  if (existe('regravar_fala') && fala.voz === 'pronta') {
    no.append(botao('bt-lista', `${ico('micro', 18)}Gravar de novo, com o mesmo texto`, () => regravarFala(fala.id)));
  }
  nos.push(no);
  return nos;
}
