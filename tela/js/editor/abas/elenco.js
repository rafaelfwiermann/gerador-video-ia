/** A aba Elenco: quem são os personagens, como se vestem, como são e com que voz falam. */
import { $, botao, el, esc, plural } from '../../base.js';
import { atual } from '../../aberto.js';
import { ico } from '../../icones.js';
import { existe } from '../../servidor.js';
import { tocarAmostra } from '../../som.js';
import { mudarPersonagem, novoPersonagem, tirarPersonagem, trocarVoz } from '../acoes.js';
import { botaoOuvir, campoDeTexto, cores } from '../campos.js';
import { retrato } from './historia.js';
import { lerVozes } from './sons.js';

const ROUPAS = ['#c8452f', '#e0a02f', '#3f8f5a', '#3a72b0', '#7a4a9c', '#f1ece0', '#3a3f3d'];

function cenasDe(id) {
  return atual.cenas.filter((c) => c.falas.some((f) => f.personagem === id) || c.animacao?.acoes.some((a) => a.personagem === id)).length;
}

function pessoa(p) {
  const no = el('article', 'pers');
  no.dataset.personagem = p.id;
  const campo = (nome, chave, linhas = 1, podeVazio = true) =>
    campoDeTexto({
      nome: `${nome} de ${p.nome}`,
      linhas,
      podeVazio,
      enterSalva: true,
      ler: () => atual.dados.personagens.find((x) => x.id === p.id)?.[chave] ?? null,
      salvar: async (v) => (await mudarPersonagem(p.id, { [chave]: v }, v)).ok,
    });
  const linha = (nome, controle) => {
    const l = el('div', 'escolha', `<span>${nome}</span>`);
    l.append(controle);
    return l;
  };
  const cabeca = el('div', 'pers-h');
  const dados = el('div', 'pers-d');
  const nome = campo('Nome', 'nome', 1, false);
  nome.classList.add('pers-nome');
  const n = cenasDe(p.id);
  dados.append(nome, el('small', '', n ? `Está em ${plural(n, 'cena', 'cenas')}` : 'Ainda não aparece em nenhuma cena'));
  cabeca.append(retrato(p), dados);

  const voz = el('div', 'fala-ac');
  void lerVozes().then((lista) => {
    const escolha = el('select');
    escolha.setAttribute('aria-label', `Voz de ${p.nome}`);
    for (const v of lista) escolha.append(new Option(`${v.nome}, ${v.jeito}`, v.id, false, v.id === p.voz.id));
    escolha.addEventListener('change', () => trocarVoz(p.id, escolha.value));
    if (existe('ouvir_voz')) voz.append(botaoOuvir(`Ouvir a voz de ${p.nome}`, (fim) => tocarAmostra(escolha.value, fim)));
    voz.append(escolha);
  });

  no.append(
    cabeca,
    linha('Roupa', campo('Roupa', 'roupa')),
    linha('Cor', cores(p.cor, { opcoes: ROUPAS, aoEscolher: (cor) => mudarPersonagem(p.id, { cor }), padrao: p.cor ? 'Sem cor certa' : undefined })),
    linha('Jeito', campo('Jeito', 'jeito')),
    linha('Aparência', campo('Aparência', 'aparencia', 2)),
    linha('Voz', voz),
  );
  no.append(botao('bt-lista', `${ico('lixo', 18)}Tirar ${esc(p.nome)}`, () => tirarPersonagem(p)));
  return no;
}

export function abaElenco() {
  const elenco = atual.dados.personagens.filter((p) => p.papel !== 'narrador');
  const nos = [el('h2', 'pa-tit', 'Elenco'), el('p', 'dica', 'Mudar roupa, cor ou jeito refaz as cenas em que a pessoa aparece. Trocar só o nome não refaz nada.')];
  nos.push(...elenco.map(pessoa));
  nos.push(
    botao('bt', `${ico('mais', 18)}Personagem novo`, async () => {
      const [voz] = await lerVozes();
      const id = await novoPersonagem(voz?.id ?? 'padrao');
      if (!id) return;
      const campo = $(`[data-personagem="${CSS.escape(id)}"] .pers-nome`);
      campo?.focus();
      campo?.select();
    }),
  );
  return nos;
}
