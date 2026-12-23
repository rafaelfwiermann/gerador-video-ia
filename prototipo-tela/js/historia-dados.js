/* Histórias animadas: listas gerais e as duas histórias originais do protótipo.
   A história do sino fica sozinha em historia-sino.js, para ser fácil de trocar.
   Os quadros saíram das nossas próprias animações; a origem está em midia/ORIGEM.md. */

/* s.., duelo e previa são da história do sino; os outros foram desenhados para o protótipo */
const arquivoQuadro = n => `midia/historias/${/^(s\d|duelo|previa)/.test(n) ? 'sino' : 'originais'}/${n}.webp`;
const CAMERAS = [
  { id: 'aberto', nome: 'Aberta', z: 1 }, { id: 'medio', nome: 'Média', z: 1.35 }, { id: 'perto', nome: 'Perto', z: 1.95 },
  { id: 'baixo', nome: 'De baixo', z: 1.4 }, { id: 'segue', nome: 'Seguindo', z: 1.4 },
];
const HORAS = [{ id: 'manha', nome: 'Manhã' }, { id: 'tarde', nome: 'Tarde' }, { id: 'noite', nome: 'Noite' }];
const CLIMAS = [{ id: 'limpo', nome: 'Limpo' }, { id: 'neve', nome: 'Neve' }, { id: 'vento', nome: 'Vento' }, { id: 'chuva', nome: 'Chuva' }];
const JEITOS = ['Atrapalhado e teimoso', 'Fofa e mandona', 'Calmo e lento', 'Agitado', 'Tímido', 'Guloso e esperto', 'Animada e brava'];
const ACOES = ['Leva um susto', 'Acena', 'Anda até o outro', 'Pula de alegria', 'Cruza os braços', 'Olha para trás', 'Aponta para longe', 'Dá risada', 'Fica parado'];

/* cor: a que já está nos quadros; caras: [quadro, centro x, centro y, largura], medidas em 960 x 540 */
const PERSONAGENS = {
  bento: { nome: 'Bento', papel: 'Cabrito da festa', roupa: 'Lenço no pescoço', peca: 'Lenço', cor: '#2173b8', jeito: JEITOS[5], voz: 'pipo', corpo: ['c3', 655, 330, 270],
    caras: { guloso: ['c2', 535, 205, 300], desconfiado: ['c6', 345, 232, 230], cantando: ['c4', 336, 235, 270] } },
  rita: { nome: 'Rita', papel: 'Sanfoneira', roupa: 'Vestido de bolinhas e chapéu de couro', peca: 'Vestido', cor: '#e64578', jeito: JEITOS[6], voz: 'nina', corpo: ['c1', 347, 312, 250],
    caras: { triste: ['c1', 349, 236, 170], assustada: ['c3', 333, 208, 230], alegre: ['c5', 316, 215, 210] } },
  faro: { nome: 'Faro', papel: 'Farol da ilha', roupa: 'Listras pintadas e telhadinho', peca: 'Listras', cor: '#d8323a', jeito: JEITOS[4], voz: 'otavio', corpo: ['f5', 360, 250, 320],
    caras: { medroso: ['f2', 472, 302, 290], dormindo: ['f1', 378, 280, 160], surpreso: ['f4', 358, 288, 200], alegre: ['f5', 360, 243, 180] } },
  pingo: { nome: 'Pingo', papel: 'Barquinho perdido', roupa: 'Casco pintado e bandeirinha', peca: 'Casco', cor: '#f08a24', jeito: JEITOS[4], voz: 'pipo', corpo: ['f3', 420, 270, 400],
    caras: { medroso: ['f3', 412, 252, 280], alegre: ['f5', 662, 425, 210] } },
};
const elencoDe = ids => ids.map(id => { const { corpo, caras, ...p } = PERSONAGENS[id]; return { id, ...p }; });
const LUGARES = { sino: ['Vila na neve', 'Alto da montanha', 'Dentro da padaria', 'Praça do coreto'], cabrito: ['Terreiro da festa', 'Dentro da casa', 'Estrada de terra', 'Feira da cidade'], farol: ['Ilha no mar', 'Porto', 'Praia', 'Fundo do mar'] };

/* cam, hora e clima: como o quadro já é. foco: onde está o rosto (0 a 1). cara_: quadro com outra expressão. */
const ANIMS = {
  c1: { cam: 'aberto', hora: 'tarde', foco: [0.52, 0.5], masc: ['rita', 'bento'] }, c2: { cam: 'perto', hora: 'tarde', foco: [0.55, 0.42], masc: ['bento'] }, c3: { cam: 'medio', hora: 'tarde', foco: [0.5, 0.45], masc: ['rita', 'bento'] },
  c4: { cam: 'medio', hora: 'noite', foco: [0.38, 0.45], masc: ['bento'] }, c5: { cam: 'aberto', hora: 'noite', foco: [0.45, 0.45], masc: ['rita', 'bento'] }, c6: { cam: 'medio', hora: 'noite', foco: [0.37, 0.43], masc: ['bento'] },
  f1: { cam: 'aberto', hora: 'noite', foco: [0.39, 0.45], masc: ['faro'] }, f2: { cam: 'perto', hora: 'noite', foco: [0.49, 0.55], masc: ['faro'] }, f3: { cam: 'medio', hora: 'noite', foco: [0.43, 0.5], masc: ['pingo'] },
  f4: { cam: 'medio', hora: 'noite', foco: [0.37, 0.5], masc: ['faro'] }, f5: { cam: 'medio', hora: 'noite', foco: [0.5, 0.6], masc: ['faro', 'pingo'] }, f6: { cam: 'aberto', hora: 'noite', foco: [0.36, 0.5], masc: ['faro', 'pingo'] },
};

/* falas: [quem, texto, pausa antes]. acoes: [quem, o que faz, expressão, palavra]. d = a partir de qual duração a cena entra. */
Object.assign(ROTEIROS, {
  cabrito: {
    titulo: 'O cabrito que comeu a música', nicho: 'contos', tipo: 'historia', musica: 'curiosa', elenco: ['bento', 'rita'], mundo: 'cabrito', dura: 30, capa: 'c2', foto: 'ca_noite',
    resumo: 'Na noite da festa, a partitura sumiu',
    cenas: [
      { k: 'anim', d: 30, q: 'c1', nome: 'A partitura sumiu', falas: [['narr', 'Na noite da festa, a partitura da Rita sumiu.']], acoes: [['rita', 'Procura com as mãos na cintura', 'triste', 'sumiu']], ef: [['passagem', 0.1]] },
      { k: 'anim', d: 30, q: 'c2', nome: 'Foi jantada', falas: [['narr', 'Quer dizer, sumiu não. Foi jantada.']], acoes: [['bento', 'Mastiga a partitura', 'guloso', 'jantada']], ef: [['plim', 'jantada']] },
      { k: 'anim', d: 30, q: 'c3', nome: 'O forró inteiro', falas: [['rita', 'Bento! Isso era o forró inteiro!']], acoes: [['rita', 'Joga os braços para cima', 'assustada', 'Bento'], ['bento', 'Finge que não é com ele', 'desconfiado', 'inteiro']], ef: [] },
      { k: 'anim', d: 30, q: 'c4', nome: 'Saiu música', dificil: true, falas: [['narr', 'Aí ele abriu a boca para berrar, e saiu música.'], ['bento', 'Bé, bé, bééé!', 0.1]], acoes: [['bento', 'Canta e as notas saem voando', 'cantando', 'música']], ef: [['plim', 'música']] },
      { k: 'anim', d: 30, q: 'c5', nome: 'Forró do Bento', falas: [['narr', 'A Rita foi atrás na sanfona, e o terreiro inteiro dançou.']], acoes: [['rita', 'Abre a sanfona', 'alegre', 'sanfona'], ['bento', 'Canta junto', 'cantando', 'dançou']], ef: [] },
      { k: 'anim', d: 30, q: 'c6', nome: 'Com sal', falas: [['narr', 'No outro ano, ela já trouxe a partitura com sal.']], acoes: [['bento', 'Olha de lado para o papel', 'desconfiado', 'sal']], ef: [['plim', 'sal']] },
    ],
  },
  farol: {
    titulo: 'O farol com medo do escuro', nicho: 'contos', tipo: 'historia', musica: 'calma', elenco: ['faro', 'pingo'], mundo: 'farol', dura: 30, capa: 'f5', foto: 'am_mar2',
    resumo: 'Até a noite em que alguém precisou dele',
    cenas: [
      { k: 'anim', d: 30, q: 'f1', nome: 'Olhos fechados', falas: [['narr', 'Toda noite, às seis em ponto, o farol fechava os olhos.']], acoes: [['faro', 'Fecha os olhos bem apertado', 'dormindo', 'fechava']], ef: [['vento', 0.1]] },
      { k: 'anim', d: 30, q: 'f2', nome: 'Medo do escuro', falas: [['narr', 'Trinta metros de altura, e medo do escuro.']], acoes: [['faro', 'Treme e olha para os lados', 'medroso', 'medo']], ef: [] },
      { k: 'anim', d: 30, q: 'f3', nome: 'Um barquinho perdido', falas: [['pingo', 'Ô de casa! Tem alguém aí?']], acoes: [['pingo', 'Balança e procura', 'medroso', 'alguém']], ef: [['bolhas', 0]] },
      { k: 'anim', d: 30, q: 'f4', nome: 'Acendeu', dificil: true, falas: [['narr', 'Ele abriu um olho só. E, de susto, acendeu.']], acoes: [['faro', 'Acende a luz', 'surpreso', 'acendeu']], ef: [['plim', 'acendeu']] },
      { k: 'anim', d: 30, q: 'f5', nome: 'Perto da luz', falas: [['pingo', 'Eu também tenho medo. Por isso vim pra perto da luz.']], acoes: [['pingo', 'Chega mais perto', 'alegre', 'perto'], ['faro', 'Sorri', 'alegre', 'luz']], ef: [] },
      { k: 'anim', d: 30, q: 'f6', nome: 'Nunca mais no escuro', falas: [['narr', 'Desde então, nenhum dos dois passou a noite no escuro.']], acoes: [['camera', 'aberto', '', 'noite']], ef: [['vento', 0]] },
    ],
  },
});
NICHOS.push({
  id: 'contos', nome: 'Contos curtos e engraçados', foto: 's14', cor: '#a8472f', persona: { nome: 'Estrela', forma: 'estrela', cor: '#ffc466' },
  interesse: [44, 47, 49, 52, 50, 57, 60, 62, 61, 67, 71, 76], subiu: 'subindo, com muita criança e avó assistindo',
  facil: 'Desenho animado com personagens seus. Não precisa de foto nem de filmagem.',
  cuidado: 'Crie personagens próprios. Não copie desenho, nome ou jeito de personagem famoso.',
  busca: ['história', 'conto', 'desenho', 'animado', 'animação', 'personagem', 'infantil', 'criança', 'engraçado', 'piada', 'fábula'],
  ideias: ['sino', 'cabrito', 'farol'],
});
VOZES.push(
  { id: 'tonho', nome: 'Tonho', jeito: 'voz de personagem', base: 'daniel', tom: 0.75, ritmo: 1.08, formante: 0.85, personagem: true },
  { id: 'zilda', nome: 'Zilda', jeito: 'voz de personagem', base: 'maria', tom: 0.7, ritmo: 0.95, formante: 1.2, personagem: true },
);
EFEITOS.push({ hist: true, id: 'sino', nome: 'Sino', dur: 2 }, { hist: true, id: 'ronco', nome: 'Ronco de neve', dur: 2.6 }, { hist: true, id: 'estouro', nome: 'Estouro', dur: 0.9 });
Object.assign(OUTRAS_FALAS, {
  'Quer dizer, sumiu não. Foi jantada.': ['Sumiu não. Foi jantada.', 'Sumiu mesmo? Não: foi jantada.'],
  'No outro ano, ela já trouxe a partitura com sal.': ['No outro ano, já veio com sal.', 'E no outro ano? A partitura veio com sal.'],
  'Trinta metros de altura, e medo do escuro.': ['Tão alto, e com medo do escuro.', 'Quem tem medo do escuro com trinta metros?'],
});
/* tema livre: esqueleto com personagens de exemplo, porque o protótipo não desenha gente nova */
function historiaLivre(tema) {
  const t = tema.replace(/[?.!]+$/, ''), c = (q, nome, texto, a, x = {}) => ({ k: 'anim', d: 30, q, nome, falas: [['narr', texto]], acoes: a, ef: [], ...x });
  return { titulo: tema, nicho: 'contos', tipo: 'historia', musica: 'curiosa', livre: true, elenco: ['joao', 'cida'], mundo: 'sino', foto: 'am_andes', cenas: [
    c('s03', 'Quem é ele', `Esta é uma história sobre ${t[0].toLowerCase() + t.slice(1)}.`, [['joao', 'Aparece sorrindo', 'alegre', 'história']]),
    c('s06', 'O problema', 'Aqui aparece um problema que ninguém esperava.', [['joao', 'Encara o problema', 'desconfiado', 'problema']], { d: 45 }),
    c('s07', 'A dúvida', 'Aqui ele descobre que entendeu tudo errado.', [['joao', 'Leva um susto', 'surpreso', 'errado']]),
    { k: 'anim', d: 30, q: 's11', nome: 'A virada', dificil: true, falas: [['cida', 'Aqui eu entro e mudo tudo!', 2.5]], acoes: [['cida', 'Chega de surpresa', 'preocupada', 'entro'], ['joao', 'Aceita a derrota', 'cansado', 'tudo']], ef: [['estouro', 'entro']] },
    c('s14', 'A explicação', 'Aqui os dois se entendem, com uma piada curta.', [['cida', 'Dá risada', 'risonha', 'piada']]),
    c('s17', 'O final', 'E o final volta ao começo da história.', [['joao', 'Acena para quem assiste', 'alegre', 'final']]),
  ] };
}
