/* "O sino da padaria": TUDO o que é desta história está neste arquivo e em midia/historias/sino.
   A história e o visual ainda esperam a aprovação do Rafael. Para trocar:
   1. rode ferramentas/trazer-historia.py apontando para a pasta nova (ele refaz os quadros);
   2. ajuste abaixo as falas, as ações e onde fica cada rosto. Nenhum outro arquivo precisa mudar. */

/* cor: a que já está nos quadros; caras e corpo: [quadro, centro x, centro y, largura], em 960 x 540 */
Object.assign(PERSONAGENS, {
  joao: { nome: 'João', papel: 'Padeiro da vila', roupa: 'Avental, chapéu de padeiro e lenço amarelo', peca: 'Avental', cor: '#c8281e', jeito: JEITOS[0], voz: 'tonho', corpo: ['s14', 402, 392, 236],
    caras: { alegre: ['s05', 462, 326, 140], assustado: ['s10s', 527, 345, 300], surpreso: ['s07', 352, 370, 300], bravo: ['s10', 552, 225, 190], desconfiado: ['s06', 300, 405, 240], cansado: ['s14', 411, 326, 180] } },
  cida: { nome: 'Dona Cida', papel: 'Freguesa que mora atrás do morro', roupa: 'Casaco, lenço de bolinhas e óculos', peca: 'Casaco', cor: '#7b3fa0', jeito: JEITOS[1], voz: 'zilda', corpo: ['s15b', 450, 300, 400],
    caras: { alegre: ['s15b', 455, 185, 270], risonha: ['s14b', 320, 300, 310], preocupada: ['s16b', 520, 130, 260], desconfiada: ['s18', 622, 352, 200], atenta: ['s16', 452, 150, 230] } },
});
/* cam e hora: como o quadro já é. foco: onde está o rosto (0 a 1). depois: segundo plano da cena, que entra na ação de número "corte". */
Object.assign(ANIMS, {
  s01: { cam: 'medio', hora: 'manha', foco: [0.42, 0.52], masc: ['joao'] }, s02: { cam: 'medio', hora: 'manha', foco: [0.3, 0.6] },
  s03: { cam: 'aberto', hora: 'tarde', foco: [0.68, 0.62], masc: ['joao'], depois: 's04', corte: 1 }, s04: { cam: 'aberto', hora: 'tarde', foco: [0.35, 0.55] }, s05: { cam: 'aberto', hora: 'tarde', foco: [0.48, 0.62], masc: ['joao'] },
  s06: { cam: 'medio', hora: 'manha', foco: [0.34, 0.7], masc: ['joao'] }, s07: { cam: 'perto', hora: 'manha', foco: [0.37, 0.65], masc: ['joao'] }, s08: { cam: 'aberto', hora: 'noite', foco: [0.5, 0.7], masc: ['joao'] }, s09: { cam: 'aberto', hora: 'noite', foco: [0.72, 0.5] },
  s10: { cam: 'medio', hora: 'noite', foco: [0.58, 0.42], masc: ['joao'], clipe: { de: 0, n: 46, marcas: [0.45, 2.25] }, mini: 'duelo_a', cara_: { 'joao:assustado': 's10s' } }, s10s: { cam: 'perto', hora: 'noite', foco: [0.54, 0.6], masc: ['joao'] },
  s11: { cam: 'aberto', hora: 'manha', foco: [0.5, 0.5], masc: ['joao', 'cida'], clipe: { de: 48, n: 72, marcas: [2.72, 4.15] }, mini: 'duelo_b' },
  s14: { cam: 'medio', hora: 'manha', foco: [0.52, 0.65], masc: ['joao', 'cida'], depois: 's14b', corte: 1 }, s14b: { cam: 'perto', hora: 'manha', foco: [0.34, 0.58], masc: ['cida'] },
  s15: { cam: 'aberto', hora: 'tarde', foco: [0.33, 0.45], masc: ['cida'], depois: 's15b', corte: 1 }, s15b: { cam: 'medio', hora: 'tarde', foco: [0.46, 0.4], masc: ['cida'] },
  s16: { cam: 'medio', hora: 'noite', foco: [0.48, 0.38], masc: ['cida'], depois: 's16b', corte: 1 }, s16b: { cam: 'perto', hora: 'noite', foco: [0.53, 0.35], masc: ['cida'] },
  s17: { cam: 'aberto', hora: 'manha', foco: [0.52, 0.68], masc: ['joao', 'cida'], depois: 's17b', corte: 1 }, s17b: { cam: 'medio', hora: 'manha', foco: [0.45, 0.45], masc: ['joao', 'cida'] }, s18: { cam: 'medio', hora: 'manha', foco: [0.48, 0.55], masc: ['joao', 'cida'] },
});
/* falas: [quem, texto, pausa antes]. acoes: [quem, o que faz, expressão, palavra que dispara]. d = a partir de qual duração a cena entra. */
ROTEIROS.sino = {
  titulo: 'O sino da padaria', nicho: 'contos', tipo: 'historia', musica: 'curiosa', elenco: ['joao', 'cida'], mundo: 'sino', capa: 's14', foto: 'am_andes',
  resumo: 'O sino não tocou, mas a montanha respondeu',
  cenas: [
    { k: 'anim', d: 30, q: 's01', nome: 'O sino não toca', falas: [['narr', 'Hoje o sino da padaria não tocou...']], acoes: [['joao', 'Puxa a corda com o peso todo', 'bravo', 'sino']], ef: [['impacto', 'não']] },
    { k: 'anim', d: 30, q: 's02', nome: 'A montanha responde', falas: [['narr', 'mas a montanha respondeu.']], acoes: [['joao', 'Leva um susto e o chapéu pula', 'assustado', 'respondeu']], ef: [['sino', 'respondeu']] },
    { k: 'anim', d: 45, q: 's03', nome: 'O João toca, a montanha faz eco', falas: [['narr', 'E olha, faz vinte anos que é assim: o João toca,'], ['narr', 'a montanha faz eco,']], acoes: [['joao', 'Toca o sino sorrindo', 'alegre', 'toca'], ['joao', 'Escuta o som voltar do morro', 'alegre', 'montanha']], ef: [['sino', 'toca']] },
    { k: 'anim', d: 60, q: 's05', nome: 'A vila corre', falas: [['narr', 'e a vila inteira corre pra comprar pão.']], acoes: [['joao', 'Entrega dois pães', 'alegre', 'corre']], ef: [] },
    { k: 'anim', d: 30, q: 's06', nome: 'Sino congelado', falas: [['narr', 'Só que hoje o sino amanheceu congelado.']], acoes: [['joao', 'Bate no gelo com um pão', 'desconfiado', 'congelado']], ef: [['plim', 'congelado']] },
    { k: 'anim', d: 30, q: 's07', nome: 'De quem é o eco?', falas: [['narr', 'Peraí... se ninguém tocou, esse eco é de quem?']], acoes: [['joao', 'Ergue o dedo e pensa', 'surpreso', 'Peraí']], ef: [['sino', 'quem']] },
    { k: 'anim', d: 60, q: 's08', nome: 'Mais perto', falas: [['narr', 'E lá vem de novo... mais perto.']], acoes: [['joao', 'Olha para cima, sozinho na neve', 'surpreso', 'novo'], ['camera', 'medio', '', 'perto']], ef: [['vento', 0]] },
    { k: 'anim', d: 60, q: 's09', nome: 'A neve desce', falas: [['narr', 'Aí a neve começa a descer...']], acoes: [['camera', 'segue', '', 'descer']], ef: [['ronco', 'neve']] },
    { k: 'anim', d: 30, q: 's10', nome: 'João armado', falas: [['joao', 'Ó! Eu tô armado, hein!'], ['narr', 'Com um pão.', 0.3]], acoes: [['joao', 'Saca o pão como espada', 'bravo', 'armado'], ['joao', 'Confere a arma e sua frio', 'desconfiado', 'pão']], ef: [['passagem', 'armado']] },
    { k: 'anim', d: 30, q: 's11', nome: 'A bola de neve', dificil: true, falas: [['cida', 'Cadê o meu pão?', 2.7]], acoes: [['cida', 'Estoura a bola de neve', 'preocupada', 'Cadê'], ['joao', 'Entrega o pão murcho', 'cansado', 'pão']], ef: [['ronco', 0], ['estouro', 'Cadê']] },
    { k: 'anim', d: 30, q: 's14', nome: 'Era a freguesa', falas: [['narr', 'Vinte anos achando que era eco...'], ['narr', 'e era a freguesa.', 0.1]], acoes: [['joao', 'Olha para nós, vencido', 'cansado', 'Vinte'], ['cida', 'Come a arma de olhos fechados', 'risonha', 'freguesa']], ef: [['plim', 'freguesa']] },
    { k: 'anim', d: 45, q: 's15', nome: 'Atrás do morro', falas: [['narr', 'Ela mora atrás do morro, e tocava de volta só pra dizer:'], ['cida', 'Guarda o meu!']], acoes: [['cida', 'Toca o sininho de volta', 'alegre', 'tocava'], ['cida', 'Grita, feliz da vida', 'alegre', 'Guarda']], ef: [['sino', 'tocava']] },
    { k: 'anim', d: 60, q: 's16', nome: 'Preocupada com o pão', falas: [['narr', 'Hoje não ouviu nada, e ficou preocupada...'], ['narr', 'com o pão.', 0.1]], acoes: [['cida', 'Escuta com a mão no ouvido', 'atenta', 'ouviu'], ['cida', 'Vira o cesto e cai uma migalha', 'preocupada', 'com']], ef: [['gota', 'pão']] },
    { k: 'anim', d: 60, q: 's17', nome: 'Os dois tocam', falas: [['narr', 'Agora o João toca, e a Dona Cida responde.']], acoes: [['joao', 'Toca o sino de cachecol', 'alegre', 'toca'], ['cida', 'Balança o sininho, orgulhosa', 'alegre', 'responde']], ef: [['sino', 'toca'], ['sino', 'responde']] },
    { k: 'anim', d: 30, q: 's18', nome: 'E esse aí, é quem?', falas: [['joao', 'Ué. E esse aí, é quem?', 0.6]], acoes: [['cida', 'Olha para a montanha', 'desconfiada', 'Ué'], ['joao', 'Desconfia de outro eco', 'desconfiado', 'quem']], ef: [['sino', 0]] },
  ],
};
/* [mais curta, em forma de pergunta] */
Object.assign(OUTRAS_FALAS, {
  'Hoje o sino da padaria não tocou...': ['O sino da padaria não tocou...', 'Por que o sino da padaria não tocou?'],
  'mas a montanha respondeu.': ['e a montanha respondeu.', 'e quem foi que respondeu?'],
  'E olha, faz vinte anos que é assim: o João toca,': ['Há vinte anos o João toca,', 'Sabe desde quando? Há vinte anos o João toca,'],
  'e a vila inteira corre pra comprar pão.': ['e a vila corre pro pão.', 'e quem corre pra comprar pão? A vila inteira.'],
  'Só que hoje o sino amanheceu congelado.': ['Hoje ele amanheceu congelado.', 'E hoje? O sino amanheceu congelado.'],
  'Peraí... se ninguém tocou, esse eco é de quem?': ['Peraí... esse eco é de quem?', 'Se ninguém tocou, quem respondeu?'],
  'Com um pão.': ['Pão.', 'Com o quê? Com um pão.'],
  'Vinte anos achando que era eco...': ['Vinte anos de eco...', 'Sabe o eco de vinte anos?'],
  'Hoje não ouviu nada, e ficou preocupada...': ['Hoje ficou preocupada...', 'E hoje, que não ouviu nada? Ficou preocupada...'],
});
