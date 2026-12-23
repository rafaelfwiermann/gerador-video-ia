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
    const daParaVoltar = volta && i > 0;
    const b = botao(
      `hist${i === 0 ? ' aqui' : ''}${m.desfeita ? ' futuro' : ''}`,
      `<span class="quem ${classe}">${nome}</span><span>${esc(texto)}${m.desfeita ? ' <small>(desfeita)</small>' : ''}</span><time>${hora(m.quando)}</time>`,
      async () => {
        fecharJanelinha();
        if (daParaVoltar) {
          const saidas = [
            { nome: 'Cancelar', valor: null },
            { nome: 'Voltar até aqui', valor: 'voltar', principal: !m.daParaDesfazer },
            ...(m.daParaDesfazer ? [{ nome: 'Desfazer só esta', valor: 'so-esta', principal: true }] : []),
          ];
          const escolha = await perguntar(texto, 'Desfazer só esta mantém o que veio depois. Voltar até aqui tira tudo o que veio depois. Nos dois casos dá para voltar atrás.', saidas);
          if (escolha === null) return;
          if (escolha === 'so-esta') {
            if (await desfazerMudanca(m.versao)) recado('Só essa mudança foi desfeita.', 'Desfazer', desfazer);
            return;
          }
          const r = await mudar('voltar_para', { mudanca: m.versao });
          if (r.ok) recado('O vídeo voltou até ali.', 'Desfazer', desfazer);
          else recado(r.erro.mensagem);
          return;
        }
        if (await desfazerMudanca(m.versao)) recado('Só essa mudança foi desfeita.', 'Desfazer', desfazer);
      },
    );
    b.disabled = !daParaVoltar && !m.daParaDesfazer;
    lista.append(b);
  });
  no.append(lista, el('p', 'dica', volta ? 'Clique em uma mudança para desfazer só ela ou voltar o vídeo até ali.' : 'Clique em uma mudança para desfazer só ela. As outras ficam.'));
  abrirJanelinha(dono, no, { classe: 'pop-hist', nome: 'O que mudou' });
}
