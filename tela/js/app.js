/** Começo da tela: liga no programa e troca de página conforme o endereço. */
import { $, el, esc } from './base.js';
import { fechar, terminarFila } from './aberto.js';
import { fecharJanelinha } from './avisos.js';
import { conectar } from './servidor.js';
import { definirMenu } from './topo.js';
import { telaAjustes } from './telas/ajustes.js';
import { telaAndamento } from './telas/andamento.js';
import { telaCriar } from './telas/criar.js';
import { telaEditor } from './telas/editor.js';
import { telaMeus } from './telas/meus.js';

definirMenu([
  { id: 'criar', nome: 'Criar', endereco: '#/criar' },
  { id: 'meus', nome: 'Meus vídeos', endereco: '#/meus' },
]);

/** Cada tela recebe o lugar onde se desenha e devolve (ou não) o que fazer ao sair. */
const ROTAS = [
  [/^#\/video\/([\w-]+)$/, 'editor', telaEditor],
  [/^#\/andamento\/([\w-]+)$/, 'andamento', telaAndamento],
  [/^#\/configuracoes$/, 'ajustes', telaAjustes],
  [/^#\/meus$/, 'meus', telaMeus],
  [/^/, 'criar', telaCriar],
];

let sair = null;
let vez = 0;

async function navegar() {
  const minha = ++vez;
  fecharJanelinha(false);
  // O botão "voltar" do navegador não tira o cursor do campo. Sair dele salva o que foi digitado, antes de o vídeo fechar.
  document.activeElement?.blur();
  await terminarFila();
  if (minha !== vez) return;
  sair?.();
  sair = null;
  // Um vídeo que ainda estava abrindo não tem o que fazer ao sair: desiste dele aqui.
  fechar();
  const [regra, nome, tela] = ROTAS.find(([r]) => r.test(location.hash));
  // Cada tela ganha um lugar só dela: uma que ficou esperando resposta não desenha por cima da seguinte.
  const lugar = $('#tela').cloneNode(false);
  lugar.className = `tela-${nome}`;
  $('#tela').replaceWith(lugar);
  const aoSair = await tela(lugar, ...(regra.exec(location.hash) ?? []).slice(1));
  if (minha === vez) sair = aoSair ?? null;
  else aoSair?.();
  if (minha === vez && document.activeElement === document.body) lugar.focus({ preventScroll: true });
}

try {
  await conectar();
  addEventListener('hashchange', navegar);
  await navegar();
} catch (erro) {
  console.warn(erro);
  const semEntrada = String(erro?.message) === '401';
  $('#tela').replaceChildren(
    el('div', 'vazio', `<h1>${semEntrada ? 'Abra pelo LIGAR.bat' : 'O programa não respondeu'}</h1><p>${esc(semEntrada ? 'Esta página só entra pelo atalho do programa. Feche esta aba e dê dois cliques em LIGAR.bat.' : 'Feche esta aba e dê dois cliques em LIGAR.bat para abrir de novo.')}</p>`),
  );
}
