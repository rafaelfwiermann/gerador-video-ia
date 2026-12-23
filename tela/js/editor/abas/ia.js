/**
 * Pedir à IA. Hoje a conversa é no Claude, ligado a este programa: aqui a pessoa escreve o pedido, a tela junta
 * de qual vídeo e de qual cena ela fala, e o que a IA muda aparece neste mesmo lugar.
 */
import { $, el, esc } from '../../base.js';
import { atual } from '../../aberto.js';
import { recado } from '../../avisos.js';
import { frase, nomeDaPeca } from '../../descrever.js';
import { ico } from '../../icones.js';
import { cenaAtual, pecaEscolhida } from '../estado.js';

/** O que já foi digitado e ainda não foi copiado, por vídeo. */
const rascunhos = new Map();

function pedidoCompleto(texto) {
  const cena = cenaAtual();
  const peca = pecaEscolhida();
  const partes = [`No vídeo “${atual.dados.titulo}” (id ${atual.id})`];
  if (cena) partes.push(`cena ${atual.cenas.indexOf(cena) + 1} (id ${cena.id})`);
  if (peca) partes.push(`${nomeDaPeca(peca, atual.dados.midias)} (id ${peca.id})`);
  return `${partes.join(', ')}: ${texto}\nUse as ferramentas do gerador-video.`;
}

export function abaIa() {
  const cena = cenaAtual();
  const peca = pecaEscolhida();
  const onde = peca ? `em ${nomeDaPeca(peca, atual.dados.midias)}` : cena ? `na cena ${atual.cenas.indexOf(cena) + 1}` : 'no vídeo inteiro';
  const form = el(
    'form',
    'bloco',
    `<h3>Escreva o pedido</h3><textarea rows="3" aria-label="Pedido para a IA" placeholder="Ex.: troque a foto por uma de chuva"></textarea>
    <p class="dica">Você está ${esc(onde)}. Isso vai junto no pedido.</p><button class="bt bt-1">${ico('copiar', 18)}Copiar pedido</button>
    <p class="dica">Cole na conversa com o Claude. O que ele mudar aparece aqui na hora, com botão para desfazer.</p>`,
  );
  const campo = $('textarea', form);
  campo.value = rascunhos.get(atual.id) ?? '';
  campo.addEventListener('input', () => rascunhos.set(atual.id, campo.value));
  campo.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const texto = campo.value.trim();
    if (!texto) return void campo.focus();
    const pedido = pedidoCompleto(texto);
    try {
      await navigator.clipboard.writeText(pedido);
      recado('Pedido copiado. Cole na conversa com o Claude.');
    } catch {
      // Sem permissão para copiar: mostra o texto pronto para a pessoa copiar.
      $('.pedido-pronto', form)?.remove();
      form.append(el('pre', 'pedido-pronto', esc(pedido)));
    }
  });
  const nos = [el('h2', 'pa-tit', 'Pedir à IA'), form];
  const feitas = atual.historico.mudancas.filter((m) => m.autor === 'ia').slice(0, 8);
  if (feitas.length) {
    const no = el('section', 'bloco', '<h3>O que a IA já fez aqui</h3>');
    no.append(el('ul', 'feitas', feitas.map((m) => `<li>${esc(frase(m, atual, atual.historico.mudancas))}${m.desfeita ? ' <small>(desfeita)</small>' : ''}</li>`).join('')));
    nos.push(no);
  }
  return nos;
}

