/** Os dois vídeos de exemplo, escritos com as mesmas entradas que a tela e a IA usam. */
import type { VideoNovo } from '../guarda/guarda.ts';
import type { SONS } from './sons.ts';

type CenaDoExemplo = NonNullable<VideoNovo['cenas']>[number];
export interface Exemplo {
  video: Omit<VideoNovo, 'cenas' | 'midias' | 'musica'>;
  sons: (keyof typeof SONS)[];
  fotos: { id: string; arquivo: string; nome: string; autor: string; pagina: string }[];
  musica: keyof typeof SONS;
  cenas: CenaDoExemplo[];
}

const na = (fala: string, palavra: string, vez = 1) => ({ em: 'palavra', fala, palavra, vez }) as const;
const narrador = { id: 'narrador', nome: 'Narrador', papel: 'narrador', voz: { id: 'calma' } } as const;

const sinoDaPadaria: Exemplo = {
  video: {
    titulo: 'O sino da padaria',
    tema: 'Um padeiro toca o sino toda manhã. Hoje o sino não tocou, e a neve respondeu.',
    tipo: 'historia_animada',
    formato: 'deitado',
    visual: { estilo: 'documentario', cor: '#b5532a' },
    personagens: [
      { ...narrador, voz: { ...narrador.voz } },
      { id: 'joao', nome: 'João', papel: 'personagem', voz: { id: 'animada' }, aparencia: 'Padeiro, avental branco, gorro vermelho e bigode.' },
    ],
  },
  sons: ['sino', 'vento', 'estrondo', 'musica'],
  fotos: [],
  musica: 'musica',
  cenas: [
    {
      id: 'manha',
      tipo: 'historia_animada',
      titulo: 'Toda manhã',
      falas: [{ id: 'f1', personagem: 'narrador', texto: 'Toda manhã, a padaria do João acorda com o sino.', jeito: 'Calmo, contando história.' }],
      elementos: [{ id: 'lugar', tipo: 'texto', papel: 'chapeu', texto: 'Padaria do João', entrada: 'aparece', entra: na('f1', 'padaria') }],
      sons: [{ id: 'toque', midia: 'sino', entra: na('f1', 'sino') }],
      animacao: {
        lugar: 'padaria',
        cenario: 'Vila na montanha ao amanhecer, com neve. Padaria no centro, sino de bronze ao lado da porta e pinheiros ao fundo.',
        acoes: [
          { id: 'acena', personagem: 'joao', acao: 'acena para a vila', entra: na('f1', 'João') },
          { id: 'toca', personagem: 'joao', acao: 'toca o sino', detalhe: 'O sino balança três vezes.', entra: na('f1', 'sino') },
        ],
        camera: [
          { id: 'k1', plano: 'geral', movimento: 'aproxima', alvo: 'padaria' },
          { id: 'k2', plano: 'medio', movimento: 'acompanha', alvo: 'joao', entra: na('f1', 'João') },
        ],
      },
    },
    {
      id: 'silencio',
      tipo: 'historia_animada',
      titulo: 'O silêncio',
      falas: [
        { id: 'f2', personagem: 'narrador', texto: 'Mas hoje o sino não tocou!', jeito: 'Surpreso.' },
        { id: 'f3', personagem: 'joao', texto: 'Ué, congelou?', jeito: 'Desconfiado.', pausaAntes: 0.3 },
      ],
      sons: [{ id: 'sopro', midia: 'vento' }],
      animacao: {
        lugar: 'padaria',
        cenario: 'A mesma vila, mais perto, com neve. O sino está coberto de gelo.',
        acoes: [
          { id: 'puxa', personagem: 'joao', acao: 'puxa a corda e nada acontece', entra: na('f2', 'sino') },
          { id: 'susto', personagem: 'joao', acao: 'faz cara de susto', entra: na('f2', 'tocou') },
          { id: 'cutuca', personagem: 'joao', acao: 'cutuca o gelo', entra: na('f3', 'congelou') },
        ],
        camera: [{ id: 'k3', plano: 'perto', movimento: 'aproxima', alvo: 'sino' }],
      },
    },
    {
      id: 'resposta',
      tipo: 'historia_animada',
      titulo: 'A resposta',
      falas: [{ id: 'f4', personagem: 'narrador', texto: 'Foi aí que a neve respondeu.', jeito: 'Baixo e devagar.' }],
      respiroDepois: 1.4,
      sons: [{ id: 'queda', midia: 'estrondo', entra: na('f4', 'neve') }],
      animacao: {
        lugar: 'padaria',
        cenario: 'A montanha atrás da padaria. A neve começa a descer.',
        acoes: [
          { id: 'olha', personagem: 'joao', acao: 'olha para a montanha', entra: na('f4', 'aí') },
          { id: 'desce', acao: 'a neve desce a montanha', entra: na('f4', 'neve') },
        ],
        camera: [{ id: 'k4', plano: 'geral', movimento: 'afasta', alvo: 'montanha' }],
      },
    },
  ],
};

const deOndeVemAChuva: Exemplo = {
  video: {
    titulo: 'De onde vem a chuva',
    tema: 'O caminho da água, do mar até a janela.',
    tipo: 'imagens_reais',
    formato: 'deitado',
    visual: { estilo: 'documentario', cor: '#1f6f8c' },
    personagens: [narrador],
  },
  sons: ['musica'],
  fotos: [
    { id: 'entardecer', arquivo: 'entardecer.jpg', nome: 'Pôr do sol no mar', autor: 'JJ Skys the Limit', pagina: 'https://stocksnap.io/photo/ocean-sunset-31IDV8XLUX' },
    { id: 'mar', arquivo: 'mar.jpg', nome: 'Água do mar', autor: 'Matt Bango', pagina: 'https://stocksnap.io/photo/ocean-water-1WUOLZEU6J' },
    { id: 'gotas', arquivo: 'gotas.jpg', nome: 'Gotas de água', autor: 'Mary', pagina: 'https://stocksnap.io/photo/water-droplets-19Z4FEJEJD' },
  ],
  musica: 'musica',
  cenas: [
    {
      id: 'mar-aberto',
      tipo: 'imagens_reais',
      titulo: 'No mar',
      falas: [{ id: 'f1', personagem: 'narrador', texto: 'Boa parte da chuva começa aqui, no mar.' }],
      elementos: [
        { id: 'foto-1', tipo: 'foto', midia: 'entardecer' },
        { id: 'titulo', tipo: 'texto', papel: 'titulo', texto: 'De onde vem a chuva', entra: na('f1', 'chuva') },
      ],
    },
    {
      id: 'caminho',
      tipo: 'imagens_reais',
      titulo: 'O caminho',
      passagem: 'desliza',
      falas: [{ id: 'f2', personagem: 'narrador', texto: 'O sol aquece a água, ela vira vapor, o vapor vira nuvem, e a nuvem vira chuva.' }],
      elementos: [
        { id: 'foto-2', tipo: 'foto', midia: 'mar', camera: 'direita' },
        { id: 'assunto', tipo: 'texto', papel: 'topico', texto: 'O caminho da água' },
        {
          id: 'passos',
          tipo: 'passos',
          itens: [
            { id: 'p1', texto: 'Vapor', entra: na('f2', 'vapor') },
            { id: 'p2', texto: 'Nuvem', entra: na('f2', 'nuvem') },
            { id: 'p3', texto: 'Chuva', entra: na('f2', 'chuva') },
          ],
        },
      ],
    },
    {
      id: 'janela',
      tipo: 'imagens_reais',
      titulo: 'Na janela',
      passagem: 'escurece',
      falas: [{ id: 'f3', personagem: 'narrador', texto: 'A gota da sua janela já pode ter sido onda.' }],
      elementos: [
        { id: 'foto-3', tipo: 'foto', midia: 'gotas', camera: 'afasta' },
        { id: 'fecho', tipo: 'texto', papel: 'frase', texto: 'Ela já pode ter sido onda.', entra: na('f3', 'onda') },
      ],
    },
  ],
};

export const EXEMPLOS = { sino_da_padaria: sinoDaPadaria, de_onde_vem_a_chuva: deOndeVemAChuva };
