/** O que é falado: trocar o texto, ouvir, escolher quem fala. A voz é gravada sozinha. */
import { $, botao, el, esc, plural } from '../../base.js';
import { atual } from '../../aberto.js';
import { ico } from '../../icones.js';
import { pararSom, tocarDoVideo } from '../../som.js';
import { apagarFala, gravarVozes, trocarFala, trocarQuemFala } from '../acoes.js';
import { bloco, botaoOuvir, campoDeTexto } from '../campos.js';
import { cenaNoTempo, cenaPorId, pecasDaCena, selecionar } from '../estado.js';
import { nomeDaPeca } from '../../descrever.js';

const andando = (tipos) => atual.trabalhos.find((t) => tipos.includes(t.tipo) && ['esperando', 'fazendo'].includes(t.estado));
const gravandoVozes = () => andando(['vozes', 'produzir']);

/** A fala que acabou de ser trocada, para contar quem acompanhou a voz nova. */
let recente = { id: '', quando: 0 };

export function blocoDaFala(cena, fala) {
  const quem = atual.dados.personagens.find((p) => p.id === fala.personagem);
  const narra = quem?.papel === 'narrador';
  const no = bloco(narra ? 'O que é falado' : `${quem?.nome ?? 'Personagem'} fala`, 'b-fala');
  no.dataset.fala = fala.id;
  const hoje = () => cenaPorId(cena.id)?.falas.find((f) => f.id === fala.id)?.texto ?? null;
  const campo = campoDeTexto({
    nome: 'Texto falado',
    linhas: Math.min(5, Math.max(2, Math.ceil(fala.texto.length / 38))),
    ler: hoje,
    enterSalva: false,
    aoDigitar: (texto) => (gravar.hidden = !texto.trim() || texto.trim() === hoje()),
    salvar: (texto) => {
      recente = { id: fala.id, quando: Date.now() };
      return trocarFala(cena.id, fala.id, texto);
    },
  });
  const gravar = botao('bt bt-1 pq', 'Gravar esta fala', () => campo.blur());
  gravar.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    campo.blur();
  });
  gravar.hidden = true;

  const linha = el('div', 'fala-ac');
  const audio = atual.montado.sons.find((s) => s.id === `voz-${fala.id}`);
  const situacao = fala.voz ?? (audio ? 'pronta' : 'falta');
  const ouvir = botaoOuvir('Ouvir esta fala', (fim) => tocarDoVideo(atual.id, audio.arquivo, fim));
  ouvir.disabled = !audio;
  linha.append(ouvir);
  const lista = el('select');
  lista.setAttribute('aria-label', 'Quem fala');
  for (const p of atual.dados.personagens) lista.append(new Option(p.nome, p.id, false, p.id === fala.personagem));
  lista.addEventListener('change', () => {
    pararSom();
    void trocarQuemFala(cena.id, fala.id, lista.value);
  });
  linha.append(lista);
  const tirar = botao('bt-ico pq', ico('lixo', 18), () => apagarFala(cenaPorId(cena.id), fala.id), 'Tirar esta fala');
  linha.append(tirar);
  no.append(campo, linha, gravar);

  const avisos = el('div', 'fala-res');
  const trabalho = gravandoVozes();
  if (situacao !== 'pronta' && !audio) {
    if (trabalho) avisos.append(el('p', 'dica', 'Gravando a voz…'));
    else avisos.append(botao('bt pq', `${ico('micro', 16)}Gravar a voz`, gravarVozes));
  }
  const noTempo = cenaNoTempo(cena.id);
  const presas = noTempo.pecas.filter((p) => p.preso.em === 'palavra' && p.preso.fala === fala.id);
  const boas = presas.filter((p) => !p.perdida).length;
  if (boas && recente.id === fala.id && Date.now() - recente.quando < 15_000) {
    avisos.append(el('p', 'segue', `${ico('pino', 16)}${plural(boas, 'elemento acompanhou', 'elementos acompanharam')} a nova voz`));
  }
  for (const p of presas.filter((x) => x.perdida)) {
    const peca = pecasDaCena(cena).find((x) => x.peca.id === p.id)?.peca;
    const dono = cena.elementos.find((e) => e.id === p.id || e.itens?.some((i) => i.id === p.id));
    avisos.append(
      botao(
        'conferir-bt',
        `${ico('pino', 16)}<span>Confira ${esc(peca ? nomeDaPeca(peca, atual.dados.midias) : p.nome)}: a palavra “${esc(p.preso.palavra)}” saiu da fala</span>`,
        () => dono && selecionar({ tipo: 'peca', cena: cena.id, id: dono.id }),
      ),
    );
  }
  no.append(avisos);
  return no;
}

/** O que o programa está fazendo agora neste vídeo, no alto do painel. */
export function avisoDeTrabalho() {
  const t = andando(['roteiro', 'vozes', 'produzir', 'animacoes', 'mp4']);
  if (!t) return null;
  const no = el('div', 'trabalho', `<span></span><div class="barra-visto"><i></i></div>`);
  $('span', no).textContent = t.texto;
  $('i', no).style.transform = `scaleX(${Math.max(0.04, t.progresso)})`;
  no.dataset.trabalho = t.id;
  return no;
}
