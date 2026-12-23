/** O que o escritor devolve e como isso vira cenas. Os ids e as posições são sempre do programa. */
import * as z from 'zod';
import { DIRECOES, escreverAcao, escreverLugar, EXPRESSOES, nomesDe } from './catalogo.ts';
import { Personagem, type Ancora, type Cena, type Personagem as UmPersonagem, type TipoDeVideo, type Video } from './esquema.ts';
import { posicoes, separar } from './palavras.ts';

const Curto = z.string().max(200);
const Palavra = z.string().max(60).describe('uma palavra copiada de uma fala desta cena, a que dispara; vazio é o começo da cena');
const Falas = z
  .array(
    z.strictObject({
      quem: z.string().min(1).max(80).describe('"narrador" ou o nome de um personagem da lista'),
      texto: z.string().trim().min(1).max(600),
      jeito: Curto.describe('como falar: calmo, assustado, rindo...'),
    }),
  )
  .min(1)
  .max(6);

const CenaDeFotos = z.strictObject({
  titulo: Curto,
  falas: Falas,
  foto: z.string().trim().min(2).max(200).describe('o que procurar no banco de fotos: de 2 a 4 alternativas separadas por |, da específica à ampla. Escreva em inglês, a língua dos bancos de fotos (nome próprio fica como é), e só a última em português. Exemplo: Ver-o-Peso market Belém | fish market | feira de peixe'),
  textoNaTela: z
    .strictObject({ papel: z.enum(['titulo', 'frase', 'numero', 'topico']), texto: z.string().trim().min(1).max(80), palavra: Palavra })
    .nullable()
    .describe('texto curto para reforçar a fala; null se não precisar'),
});
const CenaDeHistoria = z.strictObject({
  titulo: Curto,
  falas: Falas,
  lugar: z.enum(nomesDe('lugares')),
  hora: z.enum(['manha', 'tarde', 'entardecer', 'noite']),
  clima: z.enum(['limpo', 'neve', 'vento', 'chuva']).describe('neve também cobre o chão'),
  sino: z.enum(['nao', 'normal', 'congelado']).describe('se há um sino grande no lugar'),
  acoes: z
    .array(
      z.strictObject({
        quem: z.string().max(80).describe('nome do personagem; vazio só na bola de neve de que ninguém sai'),
        faz: z.enum(nomesDe('acoes')),
        objeto: z.enum(nomesDe('objetos').filter((o) => o !== 'sino')).nullable().describe('o que segura ou entrega; null nas outras ações'),
        para: z.string().max(80).describe(`para quem (nome de outro personagem da cena) ou para onde (${DIRECOES.join(', ')}); vazio se tanto faz`),
        expressao: z.enum(EXPRESSOES),
        palavra: Palavra,
      }),
    )
    .min(1)
    .max(6),
  camera: z.strictObject({ plano: z.enum(['geral', 'medio', 'perto', 'de_baixo']), movimento: z.enum(['parada', 'aproxima', 'afasta', 'acompanha']) }),
});
const Elenco = z
  .array(
    z.strictObject({
      nome: z.string().trim().min(1).max(80),
      roupa: Curto.describe('avental, camisa, camisa listrada, vestido ou casaco; e, se tiver, chapéu, gorro, boné, chapéu de padeiro, lenço na cabeça ou cachecol'),
      cor: z.string().regex(/^#[0-9a-fA-F]{6}$/).describe('cor principal da roupa, como #b5532a'),
      jeito: Curto,
      aparencia: z.string().max(400).describe('comece por homem, mulher, idoso, idosa, menino ou menina; depois pele, cabelo (curto, longo, cacheado, coque, tranças, careca) e, se tiver, bigode, barba, óculos'),
    }),
  )
  .max(6);

const base = { titulo: z.string().trim().min(1).max(100) };
export const ROTEIROS = {
  imagens_reais: z.strictObject({ ...base, cenas: z.array(CenaDeFotos).min(1).max(80) }),
  historia_animada: z.strictObject({ ...base, personagens: Elenco, cenas: z.array(CenaDeHistoria).min(1).max(80) }),
};
export type TipoDeRoteiro = z.infer<typeof TipoDeVideo>;
export type Roteiro = z.infer<(typeof ROTEIROS)[TipoDeRoteiro]>;

/** Quase duas palavras por segundo, já com as pausas e o respiro entre as cenas (conferido com um roteiro real). */
export const palavrasPara = (segundos: number): number => Math.round(segundos * 1.8);
export const contarPalavras = (r: Roteiro): number => r.cenas.reduce((n, c) => n + c.falas.reduce((m, f) => m + separar(f.texto).length, 0), 0);

/** "Narrador", "narradora" e "narrador(a)" são a mesma pessoa. */
const apelido = (nome: string) => (/^\s*narrador/i.test(nome) ? 'narrador' : semAcento(nome));
const semAcento = (nome: string) =>
  nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

/** Quem já existe no vídeo fica como a pessoa deixou; quem é novo ganha uma voz ainda não usada, se houver. */
function elenco(video: Video, roteiro: Roteiro, vozes: string[]): Map<string, UmPersonagem> {
  const porNome = new Map(video.personagens.flatMap((p) => [[apelido(p.nome), p], [p.id, p]] as const));
  const novos = [
    ...('personagens' in roteiro ? roteiro.personagens : []),
    ...roteiro.cenas.flatMap((c) => c.falas.map((f) => ({ nome: f.quem }))),
  ];
  for (const novo of novos) {
    const chave = apelido(novo.nome);
    if (porNome.has(chave)) continue;
    const usadas = new Set([...porNome.values()].map((p) => p.voz.id));
    const voz = vozes.find((v) => !usadas.has(v)) ?? vozes[porNome.size % Math.max(1, vozes.length)] ?? 'padrao';
    porNome.set(chave, Personagem.parse({ ...novo, id: `p-${chave || porNome.size}`, papel: chave === 'narrador' ? 'narrador' : 'personagem', voz: { id: voz } }));
  }
  return porNome;
}

/** Escreve o roteiro no vídeo, no lugar das cenas que havia. */
export function aplicarRoteiro(video: Video, roteiro: Roteiro, vozes: string[]): void {
  const pessoas = elenco(video, roteiro, vozes);
  const narrador = video.personagens.find((p) => p.papel === 'narrador');
  if (narrador) pessoas.set('narrador', narrador);
  const quem = (nome: string) => pessoas.get(apelido(nome))?.id ?? null;
  let n = 0;
  const id = (tipo: string) => `${tipo}${++n}`;

  video.cenas = roteiro.cenas.map((c): Cena => {
    const falas = c.falas.map((f) => ({ id: id('f'), personagem: quem(f.quem) ?? '', texto: f.texto, jeito: f.jeito, pausaAntes: 0, gravacao: null }));
    // Palavra que a cena não diz não derruba o roteiro: a peça entra no começo da cena.
    const na = (palavra: string): Ancora => {
      const fala = falas.find((f) => posicoes(separar(f.texto), palavra).length > 0);
      return fala ? { em: 'palavra', fala: fala.id, palavra, vez: 1, ponto: 'inicio' } : { em: 'cena', ponto: 'inicio' };
    };
    const comum = { id: id('c'), titulo: c.titulo, falas, elementos: [], sons: [], passagem: 'corte', ar: 'nenhum', respiroAntes: 0.35, respiroDepois: 0.55, duracaoMinima: 0 } as const;
    if ('foto' in c) {
      const texto = c.textoNaTela;
      const elementos: Cena['elementos'] = texto
        ? [{ id: id('t'), tipo: 'texto', papel: texto.papel, texto: texto.texto, entra: na(texto.palavra), sai: null, tamanho: 1, cor: null, fundo: false, lugar: null, entrada: 'sobe' }]
        : [];
      return { ...comum, elementos, sons: [], tipo: 'imagens_reais', busca: c.foto };
    }
    return {
      ...comum,
      elementos: [],
      sons: [],
      tipo: 'historia_animada',
      animacao: {
        lugar: escreverLugar(c.lugar),
        hora: c.hora,
        clima: c.clima,
        cenario: { nao: '', normal: 'Tem um sino.', congelado: 'O sino está congelado.' }[c.sino],
        acoes: c.acoes.map((a) => ({ id: id('a'), personagem: a.quem ? quem(a.quem) : null, ...escreverAcao(a.faz, a.objeto, a.para), expressao: a.expressao, entra: na(a.palavra), sai: null })),
        camera: [{ id: id('k'), ...c.camera, alvo: '', entra: { em: 'cena', ponto: 'inicio' } }],
        codigo: null,
        bloco: null,
      },
    };
  });
  const usados = new Set(video.cenas.flatMap((c) => c.falas.map((f) => f.personagem)));
  const jaEstavam = new Set(video.personagens.map((p) => p.id));
  const doElenco = new Set('personagens' in roteiro ? roteiro.personagens.map((p) => quem(p.nome)) : []);
  for (const p of new Set(pessoas.values())) if (!jaEstavam.has(p.id) && (usados.has(p.id) || doElenco.has(p.id))) video.personagens.push(p);
}
