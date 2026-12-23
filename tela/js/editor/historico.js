/** O que mudou no vídeo, quem mudou, e voltar atrás em qualquer ponto. */
import { botao, el, esc } from '../base.js';
import { abrirJanelinha, fecharJanelinha, perguntar, recado } from '../avisos.js';
import { atual, mudar } from '../aberto.js';
import { frase } from '../descrever.js';
import { existe } from '../servidor.js';
import { desfazer, desfazerMudanca } from './acoes.js';

const QUEM = { pessoa: ['', 'Você'], ia: ['ia', 'IA'], programa: ['', 'Prog.'] };
const hora = (quando) => {
  const d = new Date(quando);
  const hoje = new Date().toDateString() === d.toDateString();
  return hoje ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
};

export function abrirHistorico(dono) {
  const { mudancas } = atual.historico;
  const no = el('div', '', '<h3>O que mudou</h3>');
  const lista = el('div', 'hist-lista');
  const volta = existe('voltar_para');
  mudancas.forEach((m, i) => {
    const [classe, nome] = QUEM[m.autor];
    const texto = frase(m, atual, mudancas);
    const servem = volta ? i > 0 : m.daParaDesfazer;
    const b = botao(
      `hist${i === 0 ? ' aqui' : ''}${m.desfeita ? ' futuro' : ''}`,
      `<span class="quem ${classe}">${nome}</span><span>${esc(texto)}${m.desfeita ? ' <small>(desfeita)</small>' : ''}</span><time>${hora(m.quando)}</time>`,
      async () => {
        fecharJanelinha();
        if (volta) {
          const certeza = await perguntar('Voltar o vídeo até aqui?', `Tudo o que veio depois de “${texto}” é desfeito. Dá para refazer.`, [
            { nome: 'Cancelar', valor: false },
            { nome: 'Voltar até aqui', valor: true, principal: true },
          ]);
          if (!certeza) return;
          const r = await mudar('voltar_para', { mudanca: m.versao });
          if (r.ok) recado('O vídeo voltou até ali.', 'Desfazer', desfazer);
          else recado(r.erro.mensagem);
          return;
        }
        if (await desfazerMudanca(m.versao)) recado('Só essa mudança foi desfeita.', 'Desfazer', desfazer);
      },
    );
    b.disabled = !servem;
    lista.append(b);
  });
  no.append(lista, el('p', 'dica', volta ? 'Clique em um ponto para voltar o vídeo até ele.' : 'Clique em uma mudança para desfazer só ela. As outras ficam.'));
  abrirJanelinha(dono, no, { classe: 'pop-hist', nome: 'O que mudou' });
}
