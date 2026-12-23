import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { programaDeTeste, recusa } from './apoio.ts';

type Teste = Awaited<ReturnType<typeof programaDeTeste>>;
type Aviso = { id: string; codigo: string; nivel: string; conserto: string | null; aceito: boolean };

async function comChuva(t: Parameters<typeof programaDeTeste>[0]) {
  const p = await programaDeTeste(t);
  const video = (await p.ia('criar_exemplo', { qual: 'de_onde_vem_a_chuva' })).dados['video'] as string;
  const pedir = async (nome: string, mais: Record<string, unknown> = {}, id = video) => p.pessoa(nome, { video: id, versaoLida: (await p.guarda.ler(id)).versao, ...mais });
  return { ...p, video, pedir };
}
const avisos = async (p: Teste, video: string) => (await p.ia('verificar', { video })).dados['problemas'] as Aviso[];

test('copiar faz um vídeo independente, com as mesmas mídias e sem a aprovação', async (t) => {
  const p = await comChuva(t);
  await p.gerar(p.video, 'vozes');
  await p.pedir('aprovar', { oQue: 'voz' });
  const { dados } = await p.pessoa('copiar_video', { video: p.video });
  const copia = dados['video'] as string;
  const [a, b] = [await p.guarda.ler(p.video), await p.guarda.ler(copia)];
  assert.deepEqual({ ...b, id: a.id, versao: a.versao, titulo: a.titulo }, a);
  assert.deepEqual([b.titulo, b.versao], ['De onde vem a chuva (cópia)', 1]);
  assert.deepEqual((await avisos(p, copia)).filter((x) => x.codigo === 'arquivo_trocado'), []);
  const { aprovado } = (await p.ia('ler_video', { video: copia })).dados as { aprovado: Record<string, unknown> };
  assert.equal(aprovado['voz'], null);
  await p.pedir('ajustar_video', { titulo: 'Outro' }, copia);
  assert.equal((await p.guarda.ler(p.video)).titulo, a.titulo);
});

test('lixeira: apagar, ver, trazer de volta com histórico, e nunca passar por cima de outro', async (t) => {
  const p = await comChuva(t);
  const antes = await p.guarda.ler(p.video);
  const { item } = (await p.pessoa('apagar_video', { video: p.video })).dados as { item: string };
  const { videos } = (await p.ia('listar_lixeira')).dados as { videos: { item: string; titulo: string; quando: string }[] };
  assert.deepEqual(videos.map((v) => [v.item, v.titulo]), [[item, antes.titulo]]);
  assert.ok(Math.abs(Date.parse(videos[0]?.quando ?? '') - Date.now()) < 60_000);
  assert.deepEqual((await p.ia('listar_videos')).dados['videos'], []);
  await p.pessoa('recuperar_video', { item });
  assert.deepEqual(await p.guarda.ler(p.video), antes);
  assert.equal((await p.guarda.historico(p.video)).length, antes.versao);
  for (const ruim of [item, '../x-1234567890123', 'x', '..']) await assert.rejects(p.ia('recuperar_video', { item: ruim }), recusa('nao_encontrado'), ruim);
});

test('legenda em SRT e VTT, com os tempos da voz', async (t) => {
  const p = await comChuva(t);
  assert.equal((await p.ia('exportar_legenda', { video: p.video })).dados['medida'], false);
  await p.gerar(p.video, 'vozes');
  const { nome, texto, medida } = (await p.ia('exportar_legenda', { video: p.video })).dados as { nome: string; texto: string; medida: boolean };
  assert.deepEqual([nome, medida], [`${p.video}.srt`, true]);
  const blocos = texto.trim().split('\n\n');
  blocos.forEach((b, i) => assert.match(b, new RegExp(`^${i + 1}\\n\\d\\d:\\d\\d:\\d\\d,\\d{3} --> \\d\\d:\\d\\d:\\d\\d,\\d{3}\\n.+$`)));
  const falado = blocos.map((b) => b.split('\n')[2]).join(' ');
  assert.match(falado, /^Boa parte da chuva começa aqui, no mar\. O sol/);
  const cena = (await p.guarda.ler(p.video)).cenas[0];
  await p.pedir('alterar_cena', { cena: cena?.id, ajustes: [{ id: 'f1', texto: 'Água <b> & sal.' }] });
  const vtt = (await p.ia('exportar_legenda', { video: p.video, formato: 'vtt' })).dados['texto'] as string;
  assert.match(vtt, /^WEBVTT\n\n1\n00:00:00\.\d{3} --> /);
  assert.match(vtt, /Água &lt;b> &amp; sal\./);
});

test('créditos: só o que é usado e de fora; licença que falta é apontada', async (t) => {
  const p = await comChuva(t);
  const pedir = async () => (await p.ia('exportar_creditos', { video: p.video })).dados as { texto: string; faltam: string[] };
  assert.match((await pedir()).texto, /Matt Bango/);
  assert.doesNotMatch((await pedir()).texto, /Sons:/, 'a música do exemplo é nossa');
  await p.pedir('corrigir_licenca', { midia: 'musica', licenca: { uso: 'com_credito', autor: 'Ana', nome: 'CC BY 4.0', fonte: 'site' } });
  await p.pedir('corrigir_licenca', { midia: 'gotas', licenca: { uso: 'desconhecido' } });
  const c = await pedir();
  assert.match(c.texto, /Sons:\n.*Ana/);
  assert.deepEqual(c.faltam, ['gotas']);
  await p.pedir('apagar_cena', { cena: 'caminho' });
  assert.doesNotMatch((await pedir()).texto, /Matt Bango/);
});

test('conserto de um clique: letra, legenda, música, palavra que sumiu; tudo junto se desfaz de uma vez', async (t) => {
  const p = await comChuva(t);
  await p.gerar(p.video, 'vozes');
  await p.pedir('ajustar_video', { legenda: { ligada: false } });
  await p.pedir('ajustar_trilha', { trilha: 'musica', volume: 2 });
  await p.pedir('alterar_cena', { cena: 'mar-aberto', ajustes: [{ id: 'titulo', tamanho: 0.3 }, { id: 'f1', texto: 'Boa parte da água começa aqui, no mar.' }] });
  const achar = async (codigo: string) => (await avisos(p, p.video)).find((a) => a.codigo === codigo);
  for (const codigo of ['sem_legenda', 'musica_alta']) {
    const aviso = await achar(codigo);
    assert.ok(aviso?.conserto);
    await p.pedir('consertar_aviso', { aviso: aviso.id });
    assert.equal(await achar(codigo), undefined, codigo);
  }
  assert.ok((await achar('letra_pequena')) && (await achar('palavra_sumiu')) && (await achar('sem_voz')));
  const antes = await p.guarda.ler(p.video);
  const { dados } = await p.pedir('consertar_aviso', { aviso: 'todos' });
  await p.fila.esperar((dados['trabalho'] as { id: string }).id, 10_000);
  assert.deepEqual((await avisos(p, p.video)).filter((a) => a.nivel === 'arrumar'), []);
  const titulo = (await p.guarda.ler(p.video)).cenas[0]?.elementos.find((e) => e.id === 'titulo');
  assert.ok(titulo?.entra.em === 'palavra' && titulo.entra.palavra === 'água', 'foi para a palavra no lugar da que saiu');
  await p.pedir('desfazer', { mudanca: antes.versao + 1 });
  assert.deepEqual((await p.guarda.ler(p.video)).cenas[0]?.elementos, antes.cenas[0]?.elementos);
  await assert.rejects(p.pedir('consertar_aviso', { aviso: 'nada:x' }), recusa('nao_encontrado'));
});

test('aceitar um aviso: só a pessoa, só os que não impedem, e volta se o motivo mudar', async (t) => {
  const p = await comChuva(t);
  await p.gerar(p.video, 'vozes');
  await p.pedir('corrigir_licenca', { midia: 'gotas', licenca: { uso: 'com_credito', autor: 'Mary' } });
  await p.pedir('aprovar', { oQue: 'video' });
  const credito = async () => (await avisos(p, p.video)).find((a) => a.codigo === 'pede_credito') ?? assert.fail();
  const { id } = await credito();
  const { versao } = await p.guarda.ler(p.video);
  await assert.rejects(p.ia('aceitar_aviso', { video: p.video, versaoLida: versao, aviso: id }), recusa('nao_permitido'));
  await p.pedir('aceitar_aviso', { aviso: id });
  assert.ok((await credito()).aceito);
  const { aprovado } = (await p.ia('ler_video', { video: p.video })).dados as { aprovado: Record<string, unknown> };
  assert.ok(aprovado['video'], 'aceitar um aviso não derruba a aprovação');
  await p.pedir('corrigir_licenca', { midia: 'gotas', licenca: { autor: 'Outra pessoa' } });
  assert.ok(!(await credito()).aceito);
  await p.pedir('corrigir_licenca', { midia: 'gotas', licenca: { uso: 'desconhecido' } });
  await assert.rejects(p.pedir('aceitar_aviso', { aviso: 'sem_licenca:gotas' }), recusa('invalido', /impede o MP4/));
  assert.ok((await readFile(join(p.guarda.pasta(p.video), 'video.json'), 'utf8')).includes('avisosAceitos'));
});
