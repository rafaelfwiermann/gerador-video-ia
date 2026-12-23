/** O que está escolhido na imagem: texto, foto, passos, comparação ou desenho da IA. */
import { botao, el, esc } from '../../base.js';
import { atual } from '../../aberto.js';
import { CAMERAS_DA_FOTO, ENTRADAS, nomeDaPeca } from '../../descrever.js';
import { ico } from '../../icones.js';
import { semEnfeite, prenderEm } from '../../palavras.js';
import { ajustarPeca, apagarPeca, prender } from '../acoes.js';
import { bloco, campoDeTexto, escolha, faixa, marcar, palavrasPara } from '../campos.js';
import { acharPeca, cenaNoTempo, cenaPorId, ed, tocarEmVolta } from '../estado.js';
import { abrirFotos, coresDaPeca, partesDe } from '../imagem.js';
import { cartaoDaFoto, voltarParaCena } from './fotos.js';

const NOMES = { texto: 'Texto', foto: 'Foto', video: 'Vídeo', passos: 'Passos', comparar: 'Comparação', html: 'Desenho da IA' };
const porcento = (n) => `${Math.round(n * 100)}%`;
/** Tamanho de cada texto em % do menor lado da imagem; abaixo de 4,6 fica difícil ler no celular. */
const BASE = { titulo: 13, frase: 8.6, numero: 23, rotulo: 6.4, topico: 6.4, chapeu: 4.4 };

/** Sugestões que saem de regra simples, sem IA: por isso o nome é só "Sugestão". */
function sugestoes(cena, peca) {
  const lista = [];
  const noTempo = cenaNoTempo(cena.id);
  const solta = noTempo.pecas.find((p) => p.id === peca.id && p.campo === 'entra')?.preso.em !== 'palavra';
  if (peca.tipo === 'texto' && solta) {
    const minhas = peca.texto.split(/\s+/).map(semEnfeite).filter((p) => p.length > 3);
    for (const fala of noTempo.falas) {
      const i = fala.palavras.findIndex((p) => minhas.includes(semEnfeite(p.texto)));
      if (i < 0) continue;
      const alvo = prenderEm(fala, i);
      lista.push([`Aparecer quando a voz diz “${alvo.palavra}”`, () => prender(cena.id, peca.id, alvo)]);
      break;
    }
  }
  if (peca.tipo === 'texto' && BASE[peca.papel] * peca.tamanho < 4.6) {
    lista.push(['Aumentar para ler no celular', () => ajustarPeca(cena.id, peca.id, { tamanho: Math.max(1, Math.ceil((4.8 / BASE[peca.papel]) * 20) / 20) })]);
  }
  if (!lista.length) return [];
  const no = el('div', 'ia-sug', '<span class="ia-nome">Sugestão</span>');
  for (const [nome, fazer] of lista) no.append(botao('sug', esc(nome), fazer));
  return [no];
}

function itens(cena, peca) {
  const no = bloco();
  const campo = (item, chave, nome, numero = false) => {
    const c = campoDeTexto({
      nome,
      ler: () => {
        const v = acharPeca(cenaPorId(cena.id), item.id)?.peca[chave];
        return v === undefined ? null : String(v);
      },
      salvar: async (v) => {
        const valor = numero ? Math.max(0, Number(v.replace(',', '.'))) : v;
        if (Number.isNaN(valor)) return false;
        return (await ajustarPeca(cena.id, item.id, { [chave]: valor }, { minha: v })).ok;
      },
    });
    return c;
  };
  peca.itens.forEach((item, n) => {
    const linha = el('div', 'linha-it');
    if (peca.tipo === 'passos') linha.append(campo(item, 'texto', `Passo ${n + 1}`));
    else {
      const valor = campo(item, 'valor', 'Tamanho da barra', true);
      valor.inputMode = 'decimal';
      linha.append(campo(item, 'rotulo', 'Nome da barra'), campo(item, 'mostra', 'Valor mostrado'), valor);
    }
    no.append(linha);
  });
  return no;
}

export function abaPeca(cena, peca) {
  const nos = [voltarParaCena(cena.id), el('h2', 'pa-tit', NOMES[peca.tipo] ?? 'Peça')];
  if (peca.tipo === 'foto') {
    const no = bloco();
    no.append(
      cartaoDaFoto(peca.midia, null, true),
      botao('bt', `${ico('foto', 18)}Trocar foto`, () => abrirFotos(cena.id, peca.id)),
      escolha('Movimento', CAMERAS_DA_FOTO, peca.camera, async (camera) => {
        const r = await ajustarPeca(cena.id, peca.id, { camera });
        if (r.ok) tocarEmVolta(cenaNoTempo(cena.id).inicio, 0, 2.5);
      }),
      el('p', 'dica', 'Arraste a foto na imagem para escolher o pedaço que aparece.'),
    );
    if ('zoom' in peca) {
      no.lastChild.before(
        faixa('Aproximar', peca.zoom, [1, 3, 0.05], { mostrar: porcento, aoSoltar: (zoom) => ajustarPeca(cena.id, peca.id, { zoom }) }),
      );
    }
    nos.push(no);
  } else if (peca.tipo !== 'video') {
    nos.push(...sugestoes(cena, peca));
    if (peca.itens?.length && peca.tipo !== 'html') nos.push(itens(cena, peca));
    const no = bloco();
    if (peca.tipo === 'html') no.append(el('p', 'dica', 'A IA desenhou esta parte. Para mudar o desenho, peça a ela na aba Pedir à IA.'));
    if (peca.tipo === 'texto') {
      no.append(
        campoDeTexto({
          nome: 'Texto na tela',
          linhas: 2,
          enterSalva: true,
          ler: () => acharPeca(cenaPorId(cena.id), peca.id)?.peca.texto ?? null,
          salvar: async (texto) => (await ajustarPeca(cena.id, peca.id, { texto }, { minha: texto })).ok,
        }),
      );
    }
    if ('tamanho' in peca) {
      no.append(
        faixa('Tamanho', peca.tamanho, [0.3, 3, 0.05], {
          mostrar: porcento,
          aoMexer: (n) => ed.previa.experimentar(peca.id, { '--tam': String(n) }),
          aoSoltar: (tamanho) => ajustarPeca(cena.id, peca.id, { tamanho }),
        }),
      );
    }
    if (peca.tipo === 'texto') {
      no.append(coresDaPeca(cena.id, peca), marcar('Faixa atrás do texto', peca.fundo, (fundo) => ajustarPeca(cena.id, peca.id, { fundo })));
    }
    if (no.children.length) nos.push(no);
    const quando = bloco('Quando aparece');
    quando.append(palavrasPara(cena.id, partesDe(peca)));
    if (peca.tipo === 'texto') {
      quando.append(
        escolha('Jeito', ENTRADAS, peca.entrada, async (entrada) => {
          const r = await ajustarPeca(cena.id, peca.id, { entrada });
          const instante = cenaNoTempo(cena.id)?.pecas.find((p) => p.id === peca.id && p.campo === 'entra')?.instante;
          if (r.ok && instante !== undefined) tocarEmVolta(instante, 0.4, 1.6);
        }),
      );
    }
    nos.push(quando);
  }
  nos.push(botao('bt-lista', `${ico('lixo', 18)}Apagar`, () => apagarPeca(cena.id, peca.id, nomeDaPeca(peca, atual.dados.midias))));
  return nos;
}
