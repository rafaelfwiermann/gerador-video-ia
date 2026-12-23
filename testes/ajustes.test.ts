import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { linhaDoTempo } from '../programa/modelo/tempo.ts';
import { montarHtml } from '../programa/montagem/html.ts';
import { onda, wav } from '../programa/som.ts';
import { programaDeTeste, recusa } from './apoio.ts';

/** Uma cena de história com João falando e um som de 4 s, tudo com voz. */
async function comJoao(t: Parameters<typeof programaDeTeste>[0]) {
  const p = await programaDeTeste(t);
  const video = (await p.ia('criar_video', { titulo: 'Vila', tipo: 'historia_animada' })).dados['video'] as string;
  const versao = async () => (await p.guarda.ler(video)).versao;
  /** Toda mudança destes testes: lê a versão e pede. */
  const pedir = async (nome: string, mais: Record<string, unknown>) => p.pessoa(nome, { video, versaoLida: await versao(), ...mais });
  await writeFile(join(p.guarda.pasta(video), 'entrada', 'sino.wav'), wav(onda(4, () => 0.1)));
  await pedir('adicionar_midia', { arquivo: 'entrada/sino.wav', id: 'sino', nome: 'Sino', licenca: { nome: '?', uso: 'desconhecido', autor: '', fonte: '' } });
  await pedir('ajustar_video', { personagens: [{ id: 'joao', nome: 'João', papel: 'personagem', voz: { id: 'animada' } }] });
  const cena = (id: string, fala: string) => ({
    id,
    tipo: 'historia_animada',
    falas: [{ id: fala, personagem: 'joao', texto: 'O sino da vila toca bem alto hoje.' }, { id: `${fala}n`, personagem: 'narrador', texto: 'E parou.' }],
  });
  await pedir('criar_cena', { cena: { ...cena('a', 'f1'), sons: [{ id: 's1', midia: 'sino', entra: { em: 'palavra', fala: 'f1', palavra: 'sino' } }] } });
  // Outro lugar: cenas iguais dividiriam um desenho só.
  await pedir('criar_cena', { cena: { ...cena('b', 'f2'), animacao: { lugar: 'praia' } } });
  await p.gerar(video, 'vozes');
  const html = async () => montarHtml(await p.guarda.ler(video)).html;
  const audio = async (id: string) => new RegExp(`<audio id="x-${id}"[^>]*>`).exec(await html())?.[0] ?? null;
  return { ...p, video, pedir, audio, ler: () => p.guarda.ler(video) };
}
const numero = (etiqueta: string | null, campo: string) => Number(new RegExp(`${campo}="([\\d.]+)"`).exec(etiqueta ?? '')?.[1]);

test('volume e mudo de um personagem só, sem gravar de novo nem mexer nos outros', async (t) => {
  const p = await comJoao(t);
  await p.pedir('ajustar_trilha', { trilha: 'personagem:joao', volume: 0.5 });
  await p.pedir('ajustar_trilha', { trilha: 'personagens', volume: 0.8 });
  assert.equal(numero(await p.audio('voz-f1'), 'data-volume'), 0.4);
  assert.equal(numero(await p.audio('voz-f1n'), 'data-volume'), 1);
  await p.pedir('ajustar_trilha', { trilha: 'personagem:joao', mudo: true });
  assert.equal(await p.audio('voz-f1'), null);
  assert.ok(await p.audio('voz-f1n'));
  await p.pedir('ajustar_trilha', { trilha: 'personagem:joao', mudo: false });
  assert.equal(numero(await p.audio('voz-f1'), 'data-volume'), 0.4, 'o volume escolhido continua lá');
  await assert.rejects(p.pedir('ajustar_trilha', { trilha: 'joao', mudo: true }), recusa('nao_encontrado', /trilha/));
  await assert.rejects(p.pedir('ajustar_trilha', { trilha: 'musica' }), recusa('invalido'));
});

test('mudar o personagem muda só o campo pedido; nome não refaz nada, roupa refaz as cenas dele', async (t) => {
  const p = await comJoao(t);
  await p.gerar(p.video, 'animacoes');
  await p.pedir('mudar_personagem', { personagem: 'joao', nome: 'Seu João', volume: 0.7 });
  await assert.rejects(p.ia('gerar', { video: p.video, oQue: 'animacoes' }), recusa('invalido', /Não há animação/));
  await p.pedir('mudar_personagem', { personagem: 'joao', roupa: 'avental branco', cor: '#ff0000' });
  const joao = (await p.ler()).personagens.find((x) => x.id === 'joao');
  assert.deepEqual([joao?.nome, joao?.volume, joao?.roupa, joao?.voz.id], ['Seu João', 0.7, 'avental branco', 'animada']);
  assert.equal((await p.gerar(p.video, 'animacoes')).resultado?.['animadas'], 2);
  await p.pedir('mudar_personagem', { personagem: 'joao', voz: 'calma' });
  assert.equal((await p.gerar(p.video, 'vozes')).resultado?.['gravadas'], 2, 'só as falas dele');
  await assert.rejects(p.pedir('mudar_personagem', { personagem: 'joao', voz: 'nenhuma' }), recusa('nao_encontrado', /voz/));
});

test('aparar e dividir um som: o corte não muda o que se ouve e o som segue a palavra', async (t) => {
  const p = await comJoao(t);
  const sino = async () => linhaDoTempo(await p.ler()).cenas[0]?.falas[0]?.palavras[1]?.inicio ?? assert.fail();
  await p.pedir('aparar_som', { cena: 'a', som: 's1', corte: 0.5, duracao: 1.2 });
  const { somNovo } = (await p.pedir('dividir_som', { cena: 'a', som: 's1', em: 0.4 })).dados as { somNovo: string };
  const partes = async () => {
    const [um, dois] = [await p.audio('s1'), await p.audio(somNovo)];
    return [um, dois].flatMap((x) => [numero(x, 'data-start'), numero(x, 'data-duration'), numero(x, 'data-media-start')]);
  };
  const perto = (a: number[], b: number[]) => a.forEach((x, i) => assert.ok(Math.abs(x - (b[i] ?? NaN)) < 0.002, `${a.join()} x ${b.join()}`));
  const antes = await sino();
  perto(await partes(), [antes, 0.4, 0.5, antes + 0.4, 0.8, 0.9]);
  await p.pedir('alterar_cena', { cena: 'a', ajustes: [{ id: 'f1', texto: 'Lá longe, o sino da vila toca bem alto.' }] });
  const depois = linhaDoTempo(await p.ler()).cenas[0]?.falas[0]?.palavras.find((w) => w.texto === 'sino')?.inicio ?? 0;
  assert.ok(depois > antes);
  perto(await partes(), [depois, 0.4, 0.5, depois + 0.4, 0.8, 0.9]);
  await assert.rejects(p.pedir('aparar_som', { cena: 'a', som: 's1', corte: 3.9 }), recusa('invalido', /passa do fim/));
  await assert.rejects(p.pedir('dividir_som', { cena: 'a', som: 's1', em: 2 }), recusa('invalido', /fora dele/));
});

test('pedaço de som: preso ao fim da cena continua em seguida, e preso a outra palavra toca nela', async (t) => {
  const p = await comJoao(t);
  const entraEm = async (id: string) => linhaDoTempo(await p.ler()).cenas[0]?.pecas.find((x) => x.id === id)?.instante ?? assert.fail(id);
  await p.pedir('prender', { cena: 'a', peca: 's1', em: { em: 'cena', ponto: 'fim' } });
  const { somNovo } = (await p.pedir('dividir_som', { cena: 'a', som: 's1', em: 0.5 })).dados as { somNovo: string };
  assert.ok(Math.abs((await entraEm(somNovo)) - (await entraEm('s1')) - 0.5) < 0.002, 'os dois pedaços tocariam ao mesmo tempo');

  await p.pedir('prender', { cena: 'a', peca: somNovo, em: { em: 'palavra', fala: 'f1', palavra: 'alto' } });
  const alto = linhaDoTempo(await p.ler()).cenas[0]?.falas[0]?.palavras.find((w) => w.texto === 'alto')?.inicio;
  assert.equal(await entraEm(somNovo), alto, 'o pedaço tocaria depois da palavra escolhida');
});

test('lugar, hora e clima mudam em todas as cenas de uma vez e chegam ao motor', async (t) => {
  const p = await comJoao(t);
  await p.pedir('mudar_cenario', { lugar: 'praça', hora: 'noite' });
  await p.pedir('mudar_cenario', { cenas: ['b'], clima: 'neve' });
  await p.pedir('alterar_cena', {
    cena: 'a',
    clima: 'chuva',
    acoes: [{ id: 'x1', personagem: 'joao', acao: 'acena', expressao: 'alegre' }],
    camera: [{ id: 'k1', plano: 'de_baixo' }],
  });
  const cenas = (await p.ler()).cenas.map((c) => (c.tipo === 'historia_animada' ? c.animacao : assert.fail()));
  assert.deepEqual(cenas.map((c) => [c.lugar, c.hora, c.clima]), [['praça', 'noite', 'chuva'], ['praça', 'noite', 'neve']]);
  assert.deepEqual([cenas[0]?.acoes[0]?.expressao, cenas[0]?.camera[0]?.plano], ['alegre', 'de_baixo']);
  await p.pedir('criar_cena', { cena: { id: 'foto', tipo: 'imagens_reais' } });
  await assert.rejects(p.pedir('mudar_cenario', { cenas: ['foto'], hora: 'tarde' }), recusa('invalido', /não tem cenário/));
  await p.pedir('mudar_cenario', { hora: 'tarde' });
});

test('licença se corrige no lugar; tirar a mídia tira de todas as cenas e se desfaz', async (t) => {
  const p = await comJoao(t);
  const codigos = async () => ((await p.ia('verificar', { video: p.video })).dados['problemas'] as { codigo: string }[]).map((x) => x.codigo);
  assert.ok((await codigos()).includes('sem_licenca'));
  await p.pedir('corrigir_licenca', { midia: 'sino', licenca: { uso: 'com_credito', autor: 'Ana', nome: 'CC BY 4.0' } });
  assert.ok(!(await codigos()).includes('sem_licenca'));
  const antes = await p.ler();
  assert.equal(antes.midias[0]?.licenca.pagina, null, 'o que não foi enviado fica como estava');
  await p.pedir('tirar_midia', { midia: 'sino' });
  assert.deepEqual([(await p.ler()).midias.length, (await p.ler()).cenas[0]?.sons.length], [0, 0]);
  await p.pedir('desfazer', { mudanca: antes.versao + 1 });
  assert.deepEqual({ ...(await p.ler()), versao: 0 }, { ...antes, versao: 0 });
});
