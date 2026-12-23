/** A barra de cima: marca, menu, nome do vídeo e o aviso das peças de teste. */
import { $, $$, botao, el, esc } from './base.js';
import { abrirJanelinha } from './avisos.js';
import { ico } from './icones.js';
import { pintarPilula } from './pilula.js';
import { existe, ligado, ouvir, pedir } from './servidor.js';

const MARCA =
  '<svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#f3efe1"/><g fill="#232b28"><circle cx="16" cy="8" r="3.600"/><circle cx="23" cy="20" r="3.600"/><circle cx="9" cy="20" r="3.600"/></g><circle cx="16" cy="16" r="2" fill="#ff6f4e"/></svg><b>Carretel</b>';

const PECAS = {
  voz: ['Voz', 'faz apitos no lugar da fala', 'ainda não ligada'],
  instanteDasPalavras: ['Tempo das palavras', 'aproximado', 'ainda não ligado'],
  imagens: ['Busca de imagens', 'mostra desenhos de exemplo', 'ainda não ligada'],
  motor3d: ['Desenho animado', 'mostra quadrados coloridos', 'ainda não ligado'],
  mp4: ['Arquivo MP4', 'de exemplo', 'ainda não ligado'],
};

const CURTOS = { voz: 'voz', imagens: 'fotos', motor3d: 'desenho' };

/** O que ainda é de teste no programa ligado. Lista vazia quando tudo for de verdade. */
export async function pecasDeTeste() {
  const r = await pedir('opcoes');
  if (!r.ok) return [];
  return Object.entries(PECAS).flatMap(([id, [nome, deTeste, falta]]) => {
    const peca = r.dados.pecas[id];
    if (peca && !peca.deTeste) return [];
    return [{ id, nome, situacao: peca ? deTeste : falta, curto: peca ? CURTOS[id] : undefined }];
  });
}

let paginas = [];
/** As telas que existem, na ordem do menu. */
export const definirMenu = (lista) => (paginas = lista);

/** `aqui`: a tela atual. `meio` e `fim`: o que a tela quiser pôr na barra. */
export function topo(aqui, { meio = [], fim = [] } = {}) {
  const barra = $('#topo');
  barra.className = meio.length ? 'topo com-video' : 'topo';
  const marca = botao('marca', MARCA, () => (location.hash = paginas[0].endereco));
  marca.setAttribute('aria-label', `Carretel, ir para ${paginas[0].nome}`);
  const menu = el('nav');
  menu.setAttribute('aria-label', 'Principal');
  for (const p of paginas) {
    const b = botao(p.id === aqui ? 'aqui' : '', esc(p.nome), () => (location.hash = p.endereco));
    if (p.id === aqui) b.setAttribute('aria-current', 'page');
    menu.append(b);
  }
  const teste = botao('tag-proto', 'Peças de teste', mostrarPecas);
  teste.setAttribute('aria-haspopup', 'dialog');
  teste.hidden = true;
  void pecasDeTeste().then((lista) => {
    teste.hidden = !lista.length;
    // Diz de cara o que não é de verdade; o clique explica cada um.
    const nomes = lista.filter((p) => p.curto).map((p) => p.curto);
    if (nomes.length) teste.textContent = `De teste: ${nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0]}`;
  });
  // Configurações fica à vista em toda tela: é onde se liga o que o programa usa de fora.
  const ajustes = existe('ler_configuracoes')
    ? [botao(`bt-ajustes${aqui === 'ajustes' ? ' aqui' : ''}`, `${ico('ajustes', 18)}<span>Configurações</span>`, () => (location.hash = '#/configuracoes'))]
    : [];
  const andamento = el('span');
  andamento.id = 'pilula';
  barra.replaceChildren(marca, menu, ...meio, el('span', 'vao'), andamento, teste, ...ajustes, ...fim);
  mostrarLigacao();
  void pintarPilula();
}

async function mostrarPecas(e) {
  const dono = e.currentTarget;
  const lista = await pecasDeTeste();
  const no = el('div', '', '<h3>O que ainda é de teste</h3><p class="dica">O programa está sendo construído. Estas peças ainda não são as de verdade:</p>');
  no.append(el('ul', '', lista.map((p) => `<li><b>${esc(p.nome)}</b><span>${esc(p.situacao)}</span></li>`).join('')));
  no.append(el('p', 'dica', 'Tudo o mais que aparece na tela funciona e fica salvo. O nome Carretel é provisório.'));
  abrirJanelinha(dono, no, { classe: 'pop-pecas', nome: 'Peças de teste' });
}

function mostrarLigacao() {
  $$('.desligado').forEach((n) => n.remove());
  if (ligado) return;
  const aviso = el('div', 'desligado', '<b>O programa foi desligado.</b> Nada do que você fizer agora será salvo. Abra de novo pelo LIGAR.bat.');
  aviso.setAttribute('role', 'alert');
  document.body.append(aviso);
}
ouvir('ligacao', mostrarLigacao);
