/* Conteúdo de exemplo do protótipo: nichos, ideias, roteiros, vozes, músicas e efeitos.
   As fotos ficam em fotos.js (gerado a partir da ficha de origem). */

const VOZES = [
  { id: 'helena', nome: 'Helena', jeito: 'calma', base: 'maria', tom: 1.0, ritmo: 1.0, formante: 1.15 },
  { id: 'caio', nome: 'Caio', jeito: 'firme', base: 'daniel', tom: 0.95, ritmo: 1.0, formante: 0.9 },
  { id: 'lia', nome: 'Lia', jeito: 'animada', base: 'maria', tom: 1.3, ritmo: 1.12, formante: 1.3 },
  { id: 'otavio', nome: 'Otávio', jeito: 'grave, lento', base: 'daniel', tom: 0.6, ritmo: 0.9, formante: 0.78 },
  { id: 'pipo', nome: 'Pipo', jeito: 'voz de personagem', base: 'daniel', tom: 1.9, ritmo: 1.12, formante: 1.6, personagem: true },
  { id: 'nina', nome: 'Nina', jeito: 'voz de personagem', base: 'maria', tom: 1.8, ritmo: 1.08, formante: 1.75, personagem: true },
];
const FRASE_TESTE = 'Oi! É assim que eu vou contar a história do seu vídeo.';

const MUSICAS = [
  { id: 'calma', nome: 'Rede na varanda', jeito: 'calma', bpm: 72 },
  { id: 'curiosa', nome: 'Passo de gato', jeito: 'curiosa', bpm: 104 },
  { id: 'grande', nome: 'Linha do horizonte', jeito: 'grandiosa', bpm: 84 },
];

const EFEITOS = [
  { id: 'vento', nome: 'Vento', dur: 2.6 },
  { id: 'gota', nome: 'Gota', dur: 0.6 },
  { id: 'chuva', nome: 'Chuva', dur: 3.2 },
  { id: 'passagem', nome: 'Passagem', dur: 0.7 },
  { id: 'impacto', nome: 'Impacto', dur: 1.2 },
  { id: 'plim', nome: 'Plim', dur: 0.9 },
  { id: 'moeda', nome: 'Moeda', dur: 0.8 },
  { id: 'bolhas', nome: 'Bolhas', dur: 1.6 },
];

const ESTILOS = [
  { id: 'doc', nome: 'Documentário', jeito: 'foto na tela toda' },
  { id: 'cartaz', nome: 'Cartaz', jeito: 'letra enorme e cor chapada' },
  { id: 'caderno', nome: 'Caderno', jeito: 'papel, foto colada e letra de mão' },
  { id: 'noticia', nome: 'Noticiário', jeito: 'faixas e texto direto' },
];

const FORMATOS = [
  { id: 'h', nome: 'Deitado', uso: 'YouTube', prop: 16 / 9 },
  { id: 'v', nome: 'Em pé', uso: 'Shorts, TikTok', prop: 9 / 16 },
  { id: 'q', nome: 'Quadrado', uso: 'Feed', prop: 1 },
];

const DURACOES = [
  { id: 30, nome: '30 s' },
  { id: 45, nome: '45 s' },
  { id: 60, nome: '1 min' },
];

/* interesse: 12 pontos de exemplo, um por mês */
const NICHOS = [
  {
    id: 'natureza', nome: 'Natureza do Brasil', foto: 'am_dossel', cor: '#1f6a4d', persona: { nome: 'Gota', forma: 'gota', cor: '#6fc3e6' },
    interesse: [42, 45, 44, 50, 53, 51, 58, 61, 60, 66, 70, 74], subiu: 'subindo o ano todo',
    facil: 'Dá para fazer só com foto livre, mapa e número.',
    cuidado: 'Confira números com fonte científica. Evite mostrar rosto de povos indígenas sem autorização.',
    busca: ['natureza', 'floresta', 'amazônia', 'animais', 'brasil', 'clima', 'chuva', 'rio', 'árvore', 'ambiente', 'céu', 'nuvem', 'vento'],
    ideias: ['rios', 'O que acontece na floresta à noite', 'Quantos anos tem a árvore mais velha do Brasil'],
  },
  {
    id: 'cotidiano', nome: 'Coisas do dia a dia', foto: 'mo_pilha', cor: '#8a4b22', persona: { nome: 'Tostão', forma: 'moeda', cor: '#d9a566' },
    interesse: [55, 54, 57, 56, 60, 58, 61, 59, 62, 63, 62, 65], subiu: 'firme, cresce devagar',
    facil: 'Um objeto por vídeo. Fotos de perto resolvem quase tudo.',
    cuidado: 'Marca famosa aparecendo na foto pode dar problema. Prefira objeto sem logotipo.',
    busca: ['objeto', 'dinheiro', 'moeda', 'casa', 'curiosidade', 'história', 'invenção', 'dia a dia', 'finanças'],
    ideias: ['moeda', 'Por que o botão da camisa muda de lado', 'De onde veio o nó da gravata'],
  },
  {
    id: 'espaco', nome: 'Espaço sem complicação', foto: 'es_venus', cor: '#b2442a', persona: { nome: 'Faísca', forma: 'estrela', cor: '#ffc466' },
    interesse: [60, 48, 52, 71, 58, 55, 63, 80, 66, 59, 72, 69], subiu: 'dá saltos quando há notícia',
    facil: 'As imagens da NASA costumam ser livres. Animações simples explicam bem.',
    cuidado: 'Não use o logotipo da NASA nem dê a entender que ela apoia o canal.',
    busca: ['espaço', 'planeta', 'vênus', 'sol', 'astronomia', 'lua', 'ciência', 'universo', 'estrela', 'marte'],
    ideias: ['venus', 'O que aconteceria sem a Lua', 'Quanto tempo leva para chegar a Marte'],
  },
  {
    id: 'historia', nome: 'Engenharia antiga', foto: 'ro_gard', cor: '#7b5a2e', persona: { nome: 'Tijolo', forma: 'tijolo', cor: '#d98a62' },
    interesse: [38, 40, 39, 41, 44, 47, 46, 49, 52, 50, 54, 57], subiu: 'subindo, com poucos canais em português',
    facil: 'Ruínas têm muita foto livre. Desenhos de linha mostram como funcionava.',
    cuidado: 'Estátua ou obra recente na foto pode ter dono. Prefira construções antigas.',
    busca: ['história', 'roma', 'construção', 'engenharia', 'aqueduto', 'antigo', 'cidade', 'ponte', 'pirâmide', 'viagem'],
    ideias: ['aqueduto', 'Como os romanos faziam concreto', 'Por que as pirâmides têm esse formato'],
  },
  {
    id: 'mar', nome: 'Bichos do mar', foto: 'ma_polvo', cor: '#17607a', persona: { nome: 'Tinta', forma: 'polvo', cor: '#e58f9d' },
    interesse: [47, 50, 49, 46, 52, 56, 55, 60, 58, 57, 61, 63], subiu: 'subindo aos poucos',
    facil: 'Há boas fotos livres. Vídeo submarino livre é mais raro.',
    cuidado: 'Cheque a espécie da foto: é o erro mais comum nesse tema.',
    busca: ['mar', 'oceano', 'polvo', 'peixe', 'animais', 'bicho', 'baleia', 'recife', 'biologia', 'praia'],
    ideias: ['polvo', 'Como as baleias conversam de longe', 'Por que o coral muda de cor'],
  },
  {
    id: 'cafe', nome: 'Ciência da cozinha', foto: 'ca_xicara', cor: '#5d3a26', persona: { nome: 'Grão', forma: 'grao', cor: '#b97a4b' },
    interesse: [64, 62, 66, 65, 69, 71, 70, 68, 73, 75, 74, 78], subiu: 'alto o ano inteiro',
    facil: 'Comida tem foto livre de sobra e todo mundo entende.',
    cuidado: 'Não prometa cura nem emagrecimento. Assunto de saúde pede fonte médica.',
    busca: ['café', 'comida', 'cozinha', 'receita', 'saúde', 'sono', 'ciência', 'bebida', 'cafeína', 'pão'],
    ideias: ['cafe', 'Por que a cebola faz chorar', 'O que deixa o pão com casca crocante'],
  },
];

/* Roteiros completos. d = a partir de qual duração a cena entra. */
const ROTEIROS = {
  rios: {
    titulo: 'Os rios que voam sobre o Brasil', nicho: 'natureza', musica: 'calma',
    resumo: 'Como a floresta manda chuva para longe',
    cenas: [
      { k: 'abertura', d: 30, foto: 'am_dossel', kicker: 'Amazônia', titulo: 'Rios que voam', w: ['rios'], ar: 'vento', ef: [['vento', 0.2]], narr: 'Um dos maiores rios do Brasil não corre no chão. Ele passa pelo céu.' },
      { k: 'foto', d: 45, foto: 'am_mar', frase: 'Tudo começa no mar', w: ['oceano'], narr: 'O vento traz a umidade do oceano Atlântico para dentro da floresta.' },
      { k: 'numero', d: 30, foto: 'am_arvore', numero: '1.000 litros', w: ['mil', 'vapor'], rotulo: 'de água por dia, em uma única árvore grande', ef: [['plim', 1.5]], narr: 'Uma árvore grande pode soltar até mil litros de água por dia, em forma de vapor.' },
      { k: 'fala', d: 30, foto: 'am_nevoa', fala: 'Eu subo da raiz até a folha e saio voando!', ef: [['gota', 0.3]] },
      { k: 'passos', d: 60, foto: 'am_bosque', titulo: 'O caminho da água', itens: ['Raiz', 'Folha', 'Nuvem'], w: ['raiz', 'folha', 'nuvem'], narr: 'A raiz puxa, a folha solta e o vapor vira nuvem.' },
      { k: 'comparar', d: 45, foto: 'am_rio', titulo: 'Água por dia', w: ['amazonas', 'ar'], itens: [['Rio Amazonas', 17, '17 bilhões de toneladas'], ['Rios voadores', 20, '20 bilhões de toneladas']], narr: 'Por dia, sobe para o ar mais água do que o rio Amazonas despeja no mar.' },
      { k: 'foto', d: 60, foto: 'am_andes', frase: 'Os Andes fazem a curva', w: ['desvia'], ar: 'vento', ef: [['vento', 0]], narr: 'A cordilheira dos Andes barra o caminho e desvia a umidade para o sul.' },
      { k: 'final', d: 30, foto: 'am_chuva', frase: 'A chuva da sua janela pode ter nascido lá.', w: ['lembre'], ar: 'chuva', ef: [['chuva', 0]], narr: 'Da próxima vez que chover aí, lembre: essa água pode ter vindo da floresta.' },
    ],
  },
  moeda: {
    titulo: 'Por que a moeda tem risquinhos?', nicho: 'cotidiano', musica: 'curiosa',
    resumo: 'Um truque antigo contra ladrão',
    cenas: [
      { k: 'abertura', d: 30, foto: 'mo_borda', kicker: 'Coisas do dia a dia', titulo: 'O segredo da borda', w: ['borda'], ef: [['moeda', 0.3]], narr: 'Passe o dedo na borda de uma moeda. Esses risquinhos não são enfeite.' },
      { k: 'foto', d: 30, foto: 'mo_antiga', frase: 'Moeda já foi prata de verdade', w: ['metal'], narr: 'Antigamente, a moeda valia o metal que tinha dentro.' },
      { k: 'passos', d: 45, foto: 'mo_prata', titulo: 'O golpe', itens: ['Raspar', 'Juntar', 'Derreter'], w: ['raspava', 'juntava', 'derretia'], narr: 'Gente esperta raspava a borda, juntava o pó e derretia tudo.' },
      { k: 'fala', d: 30, foto: 'mo_pilha', fala: 'Ei! Devolve o meu pedaço!', ef: [['moeda', 0.2]] },
      { k: 'foto', d: 45, foto: 'mo_newton', frase: 'Isaac Newton entrou na briga', w: ['newton'], narr: 'O cientista Isaac Newton cuidou da casa da moeda inglesa e caçou falsificadores.' },
      { k: 'comparar', d: 60, foto: 'mo_pilha', titulo: 'Riscos na borda', w: ['moeda', 'dezenove'], itens: [['Moeda de 10 centavos de dólar', 118, '118'], ['Moeda de 25 centavos de dólar', 119, '119']], narr: 'Nos Estados Unidos, a moeda de vinte e cinco centavos tem cento e dezenove riscos.' },
      { k: 'numero', d: 60, foto: 'mo_borda', numero: '1 olhada', w: ['raspagem', 'hora'], rotulo: 'bastava para ver se alguém tinha raspado', ef: [['plim', 1.4]], narr: 'Com a borda riscada, qualquer raspagem aparecia na hora.' },
      { k: 'final', d: 30, foto: 'mo_pilha', frase: 'O truque ficou. O ladrão, não.', w: ['risquinho'], narr: 'A prata foi embora, mas o risquinho continua no seu bolso.' },
    ],
  },
  venus: {
    titulo: 'O planeta mais quente não é o mais perto do Sol', nicho: 'espaco', musica: 'grande',
    resumo: 'Vênus ganha de Mercúrio, e a culpa é do ar',
    cenas: [
      { k: 'abertura', d: 30, foto: 'es_venus', kicker: 'Sistema solar', titulo: 'Quente demais', w: ['quente'], ar: 'poeira', ef: [['impacto', 0.3]], narr: 'O planeta mais quente do sistema solar não é o que fica mais perto do Sol.' },
      { k: 'foto', d: 30, foto: 'es_mercurio', frase: 'Mercúrio quase não tem ar', w: ['ar'], narr: 'Mercúrio é o vizinho do Sol. Mas, sem ar, o calor dele escapa toda noite.' },
      { k: 'numero', d: 30, foto: 'es_venus2', numero: '465 °C', w: ['quatrocentos', 'tempo'], rotulo: 'em Vênus, de dia e de noite', ef: [['plim', 1.4]], narr: 'Em Vênus faz cerca de quatrocentos e sessenta e cinco graus, o tempo todo.' },
      { k: 'fala', d: 45, foto: 'es_sol2', fala: 'Eu só mando a luz. Quem prende o calor é ele!', ef: [['passagem', 0]] },
      { k: 'passos', d: 45, foto: 'es_venus2', titulo: 'A armadilha', itens: ['A luz entra', 'O chão esquenta', 'O calor não sai'], w: ['luz', 'chão', 'calor'], narr: 'A luz entra, o chão esquenta, e o ar grosso não deixa o calor sair.' },
      { k: 'comparar', d: 60, foto: 'es_mercurio2', titulo: 'Temperatura máxima', w: ['mercúrio', 'vênus'], itens: [['Mercúrio', 430, '430 °C'], ['Vênus', 465, '465 °C']], narr: 'Mercúrio chega a quatrocentos e trinta graus. Vênus passa disso sem descanso.' },
      { k: 'foto', d: 60, foto: 'es_terra', frase: 'Aqui, o ar está na medida', w: ['medida'], narr: 'Na Terra, esse mesmo efeito existe, só que na medida certa para a vida.' },
      { k: 'final', d: 30, foto: 'es_terra2', frase: 'Um pouco de ar muda um planeta inteiro.', w: ['cobertor'], ar: 'poeira', narr: 'Às vezes, o que decide não é a distância. É o cobertor.' },
    ],
  },
  aqueduto: {
    titulo: 'A água que andava sem bomba', nicho: 'historia', musica: 'grande',
    resumo: 'Como Roma levava água por dezenas de quilômetros',
    cenas: [
      { k: 'abertura', d: 30, foto: 'ro_gard', kicker: 'Engenharia antiga', titulo: 'Água sem bomba', w: ['água'], ef: [['passagem', 0.1]], narr: 'Há dois mil anos, Roma levava água por dezenas de quilômetros sem nenhum motor.' },
      { k: 'passos', d: 30, foto: 'ro_gard2', titulo: 'O caminho', itens: ['Nascente', 'Canal inclinado', 'Fonte'], w: ['alto', 'devagar', 'cidade'], narr: 'O segredo era começar no alto e descer bem devagar, até a cidade.' },
      { k: 'numero', d: 30, foto: 'ro_gard2', numero: '50 km', w: ['cinquenta', 'quilômetros'], rotulo: 'de canal até a cidade de Nîmes, na França', ef: [['plim', 1.3]], narr: 'Este aqueduto, no sul da França, tinha cerca de cinquenta quilômetros.' },
      { k: 'fala', d: 45, foto: 'ro_pedra', fala: 'E ninguém passou cimento entre a gente, viu?', ef: [['impacto', 0.1]] },
      { k: 'foto', d: 45, foto: 'ro_pedra', frase: 'Pedra apoiada em pedra', w: ['blocos'], narr: 'Nos arcos de baixo, os blocos ficam de pé só com o próprio peso.' },
      { k: 'comparar', d: 60, foto: 'ro_gard', titulo: 'Altura', w: ['cristo', 'ponte'], itens: [['Cristo Redentor, com a base', 38, '38 m'], ['Pont du Gard', 49, '49 m']], narr: 'A ponte principal é mais alta que o Cristo Redentor com a base.' },
      { k: 'foto', d: 60, foto: 'ro_fonte', frase: 'Uma fonte famosa ainda recebe essa água', w: ['trevi'], narr: 'A Fontana di Trevi, em Roma, marca o fim de um desses caminhos.' },
      { k: 'final', d: 30, foto: 'ro_forum', frase: 'Uma ladeira bem pensada resolve muita coisa.', w: ['ladeira'], narr: 'Sem motor e sem pressa: só uma ladeira muito bem calculada.' },
    ],
  },
  polvo: {
    titulo: 'Por que o polvo tem três corações?', nicho: 'mar', musica: 'curiosa',
    resumo: 'E sangue azul, e braço que pensa',
    cenas: [
      { k: 'abertura', d: 30, foto: 'ma_polvo', kicker: 'Bichos do mar', titulo: 'Três corações', w: ['três'], ar: 'bolhas', ef: [['bolhas', 0.2]], narr: 'O polvo tem três corações. E nenhum deles está sobrando.' },
      { k: 'passos', d: 30, foto: 'ma_coral', titulo: 'Quem faz o quê', itens: ['Brânquia esquerda', 'Brânquia direita', 'Resto do corpo'], w: ['dois', 'sangue', 'terceiro'], narr: 'Dois empurram o sangue pelas brânquias. O terceiro cuida do resto do corpo.' },
      { k: 'foto', d: 45, foto: 'ma_azul', frase: 'O sangue dele é azul', w: ['azul'], ar: 'bolhas', narr: 'O sangue é azul porque carrega cobre, e não ferro como o nosso.' },
      { k: 'fala', d: 30, foto: 'ma_recife', fala: 'Quando eu nado, um dos corações para. Por isso prefiro andar!', ef: [['bolhas', 0]] },
      { k: 'numero', d: 30, foto: 'ma_polvo2', numero: '500 milhões', w: ['quinhentos', 'maioria'], rotulo: 'de neurônios, a maior parte nos braços', ef: [['plim', 1.6]], narr: 'São cerca de quinhentos milhões de neurônios, e a maioria fica nos braços.' },
      { k: 'comparar', d: 60, foto: 'ma_recife', titulo: 'Neurônios', w: ['rato', 'dobro'], itens: [['Rato', 200, '200 milhões'], ['Polvo', 500, '500 milhões']], narr: 'É mais que o dobro de um rato. Bastante, para um parente do caramujo.' },
      { k: 'foto', d: 60, foto: 'ma_polvo', frase: 'Cada braço decide um pouco', w: ['braço'], narr: 'Cada braço sente, prova e reage sem esperar ordem da cabeça.' },
      { k: 'final', d: 30, foto: 'ma_coral', frase: 'Um bicho, três corações, oito opiniões.', w: ['três'], ar: 'bolhas', narr: 'Um bicho só, três corações e oito braços cheios de opinião.' },
    ],
  },
  cafe: {
    titulo: 'O café não dá energia', nicho: 'cafe', musica: 'curiosa',
    resumo: 'Ele só esconde o cansaço, e por algumas horas',
    cenas: [
      { k: 'abertura', d: 30, foto: 'ca_xicara', kicker: 'Ciência da cozinha', titulo: 'O café engana', w: ['café'], ef: [['passagem', 0.1]], narr: 'O café não dá energia. Ele esconde o seu cansaço.' },
      { k: 'foto', d: 30, foto: 'ca_noite', frase: 'O cérebro tem um aviso de sono', w: ['adenosina'], narr: 'Durante o dia, o cérebro junta adenosina, uma substância que avisa: hora de dormir.' },
      { k: 'fala', d: 30, foto: 'ca_graos', fala: 'Com licença, esse lugar agora é meu!', ef: [['plim', 0.2]] },
      { k: 'passos', d: 45, foto: 'ca_torra', titulo: 'O truque', itens: ['A cafeína chega', 'Ocupa a vaga', 'O aviso não passa'], w: ['cafeína', 'cadeira', 'aviso'], narr: 'A cafeína senta na cadeira da adenosina. O aviso chega e não encontra lugar.' },
      { k: 'numero', d: 45, foto: 'ca_mesa', numero: '5 horas', w: ['cinco', 'metade'], rotulo: 'para sair do corpo só a metade da cafeína', ef: [['gota', 1.2]], narr: 'Em média, cinco horas depois, metade da cafeína ainda está no corpo.' },
      { k: 'comparar', d: 60, foto: 'ca_espresso', titulo: 'Cafeína por dose', w: ['espresso', 'coado'], itens: [['Espresso', 63, '63 mg'], ['Xícara grande de coado', 95, '95 mg']], narr: 'E uma xícara grande de coado costuma ter mais cafeína que um espresso.' },
      { k: 'foto', d: 60, foto: 'ca_fruto', frase: 'A cafeína nasceu como defesa', w: ['proteção'], narr: 'Para a planta, a cafeína é proteção: ela espanta os insetos.' },
      { k: 'final', d: 30, foto: 'ca_janelas', frase: 'O último café do dia é a que horas?', w: ['culpado'], narr: 'Se o sono não vem, talvez o culpado tenha passado aí às cinco da tarde.' },
    ],
  },
};

/* Outras versões da mesma fala, já escritas: [mais curta, em forma de pergunta]. */
const OUTRAS_FALAS = {
 "Um dos maiores rios do Brasil não corre no chão. Ele passa pelo céu.": [
  "Um rio enorme passa pelo céu do Brasil.",
  "E se eu disser que um dos maiores rios do Brasil passa pelo céu?"
 ],
 "O vento traz a umidade do oceano Atlântico para dentro da floresta.": [
  "O vento traz água do oceano até a floresta.",
  "Sabe de onde vem essa água? Do oceano, trazida pelo vento."
 ],
 "Uma árvore grande pode soltar até mil litros de água por dia, em forma de vapor.": [
  "Uma árvore grande solta até mil litros de vapor por dia.",
  "Quanto uma árvore solta por dia? Até mil litros, em forma de vapor."
 ],
 "A raiz puxa, a folha solta e o vapor vira nuvem.": [
  "A raiz puxa, a folha solta e vira nuvem.",
  "E como sobe? A raiz puxa, a folha solta e o vapor vira nuvem."
 ],
 "Por dia, sobe para o ar mais água do que o rio Amazonas despeja no mar.": [
  "Sobe para o ar mais água que a do rio Amazonas.",
  "Qual leva mais água por dia: o rio Amazonas ou o ar? O ar."
 ],
 "A cordilheira dos Andes barra o caminho e desvia a umidade para o sul.": [
  "Os Andes barram e a umidade vai para o sul.",
  "Por que ela não segue reto? A cordilheira desvia tudo para o sul."
 ],
 "Da próxima vez que chover aí, lembre: essa água pode ter vindo da floresta.": [
  "Essa chuva pode ter vindo da floresta.",
  "E a chuva daí? Lembre: ela pode ter vindo da floresta."
 ],
 "Passe o dedo na borda de uma moeda. Esses risquinhos não são enfeite.": [
  "Os risquinhos na borda da moeda não são enfeite.",
  "Já reparou nos risquinhos na borda da moeda?"
 ],
 "O planeta mais quente do sistema solar não é o que fica mais perto do Sol.": [
  "O planeta mais quente não é o mais perto do Sol.",
  "Qual é o planeta mais quente? Não é o mais perto do Sol."
 ],
 "Há dois mil anos, Roma levava água por dezenas de quilômetros sem nenhum motor.": [
  "Roma levava água por quilômetros sem motor.",
  "Como levar água por quilômetros sem nenhum motor?"
 ],
 "O polvo tem três corações. E nenhum deles está sobrando.": [
  "O polvo tem três corações, e usa todos.",
  "Para que alguém precisa de três corações?"
 ],
 "O café não dá energia. Ele esconde o seu cansaço.": [
  "O café só esconde o seu cansaço.",
  "E se o café não desse energia nenhuma, só escondesse o cansaço?"
 ]
};

/* Tema livre: o protótipo não escreve de verdade, então monta um esqueleto claro com o tema da pessoa. */
function roteiroLivre(tema, nicho) {
  const f = FOTOS_LISTA.filter(x => x.nicho === nicho.id).map(x => x.id);
  const p = i => f[i % f.length];
  const curto = tema.length > 46 ? tema.slice(0, 44).replace(/\s+\S*$/, '').replace(/(\s+\S{1,3})+$/, '') + '…' : tema;
  return {
    titulo: tema, nicho: nicho.id, musica: 'curiosa', livre: true,
    cenas: [
      { k: 'abertura', d: 30, foto: p(0), kicker: nicho.nome, titulo: curto, ef: [['passagem', 0.1]], narr: 'Hoje a conversa é sobre este tema: ' + tema.replace(/[?.!]+$/, '') + '.' },
      { k: 'foto', d: 30, foto: p(1), frase: 'Por que isso importa', narr: 'Aqui entra o motivo para a pessoa continuar assistindo.' },
      { k: 'passos', d: 45, foto: p(2), titulo: 'Como funciona', itens: ['Começo', 'Meio', 'Fim'], w: ['explicação', 'três', 'passos'], narr: 'Aqui a explicação aparece em três passos curtos.' },
      { k: 'numero', d: 30, foto: p(3), numero: '3 fatos', w: ['número', 'fonte'], rotulo: 'com fonte, escolhidos pela IA', ef: [['plim', 1.2]], narr: 'Aqui entra um número forte, sempre com a fonte conferida.' },
      { k: 'fala', d: 45, foto: p(1), fala: 'Essa parte eu conto do meu jeito!', ef: [['gota', 0.2]] },
      { k: 'comparar', d: 60, foto: p(4), titulo: 'Comparando', itens: [['Antes', 40, 'menos'], ['Depois', 75, 'mais']], narr: 'Aqui duas coisas são colocadas lado a lado.' },
      { k: 'foto', d: 60, foto: p(2), frase: 'O detalhe que quase ninguém vê', narr: 'Aqui entra a curiosidade que faz a pessoa comentar.' },
      { k: 'final', d: 30, foto: p(0), frase: 'E você, já sabia disso?', narr: 'Aqui o vídeo fecha com uma pergunta para quem assistiu.' },
    ],
  };
}
