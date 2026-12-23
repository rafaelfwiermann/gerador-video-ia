import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { Encaixes } from '../programa/encaixes/tipos.ts';
import { vozDeMentira } from '../programa/encaixes/mentira.ts';
import { encaixesDeTeste } from './apoio.ts';
import { abrirTela, ate, clicar, clicarEm, digitar } from './tela-apoio.ts';

/** Um vídeo curto, com voz, uma letra pequena demais e a legenda desligada, aberto na conferência. */
async function abrirConferencia(t: TestContext, mudar: Partial<Encaixes> = {}) {
  const x = await abrirTela(t, { encaixes: encaixesDeTeste(mudar) });
  const { video } = (await x.ia('criar_video', { titulo: 'Curto', tipo: 'imagens_reais' })).dados as { video: string };
  const cena = (id: string, texto: string, tamanho: number) => ({
    id,
    tipo: 'imagens_reais',
    falas: [{ id: `f-${id}`, personagem: 'narrador', texto }],
    elementos: [{ id: `t-${id}`, tipo: 'texto', papel: 'frase', texto, tamanho }],
  });
  await x.ia('criar_cena', { video, versaoLida: 1, cena: cena('um', 'O sol nasce cedo.', 1) });
  await x.ia('criar_cena', { video, versaoLida: 2, cena: cena('dois', 'A lua chega tarde.', 0.4) });
  await x.ia('ajustar_video', { video, versaoLida: 3, legenda: { ligada: false } });
  await x.gerar(video, 'vozes');
  await x.pagina.evaluate(`location.hash = '#/video/${video}'`);
  await ate(x.pagina, "document.querySelector('.area')", 'a imagem aceitar cliques');
  await ate(x.pagina, "document.querySelector('.alerta-bt')?.textContent === '1 ponto para arrumar'", 'o alerta na imagem');
  await clicar(x.pagina, 'Conferir e gerar MP4');
  await ate(x.pagina, "document.querySelectorAll('.conf-rola .c-aviso').length === 2", 'os dois avisos');
  const dica = (trecho: string) => ate(x.pagina, `document.querySelector('.conf-fim .dica')?.textContent.includes(${JSON.stringify(trecho)})`, trecho);
  const aprovado = async () => ((await x.ia('ler_video', { video })).dados as { aprovado: { video: string | null } }).aprovado.video;
  return { ...x, video, dica, aprovado };
}
/** Arruma, aceita, diz que assistiu e escuta: tudo o que libera a aprovação. */
async function conferirTudo({ pagina }: Awaited<ReturnType<typeof abrirConferencia>>) {
  await clicar(pagina, 'Aumentar a letra');
  await ate(pagina, "document.querySelectorAll('.conf-rola .c-aviso').length === 1", 'o aviso sumir');
  await clicar(pagina, 'Tudo bem assim');
  await ate(pagina, "document.querySelector('.conf-rola').textContent.includes('Nenhum problema encontrado')", 'nenhum aviso');
  await clicar(pagina, 'Já assisti no editor');
  await clicar(pagina, 'Ouvir só: Narração');
  await ate(pagina, "document.querySelector('.conf-fim input')?.disabled === false", 'liberar a aprovação');
}

/** Gera um arquivo de mentira, no tempo que o teste mandar. */
const exportador = (soltar: Promise<void>): NonNullable<Encaixes['exportador']> => ({
  nome: 'MP4 de teste',
  deMentira: false,
  async exportar(_pedido, ctx) {
    ctx.progresso(0.4, 'Gerando o MP4: 40%');
    await Promise.race([soltar, new Promise((_, falhou) => ctx.sinal.addEventListener('abort', () => falhou(ctx.sinal.reason as Error)))]);
    const arquivo = join(ctx.pasta, 'final.mp4');
    await writeFile(arquivo, 'mp4 de teste');
    return { arquivo };
  },
});

test('assistir inteiro, escutar, arrumar, aprovar e gerar o MP4', async (t) => {
  const { promise, resolve } = Promise.withResolvers<void>();
  const x = await abrirConferencia(t, { exportador: exportador(promise) });
  const { pagina, erros, dica, aprovado, video, guarda } = x;
  await dica('Falta assistir inteiro, escutar 1 som e resolver 1 aviso.');
  assert.equal(await pagina.evaluate("document.querySelector('.conf-fim input').disabled"), true, 'não aprova antes da hora');

  await conferirTudo(x);
  assert.equal(await aprovado(), null, 'nada é aprovado sozinho');
  await clicarEm(pagina, '.conf-fim .marca-op');
  await dica('Tudo certo');
  assert.ok(await aprovado());

  await clicar(pagina, 'Gerar MP4');
  await ate(pagina, "document.querySelector('.conf-fim')?.textContent.includes('Gerando o MP4: 40%')", 'o andamento');
  await clicar(pagina, 'Cancelar', '.conf-fim');
  await dica('Tudo certo');
  resolve();
  await clicar(pagina, 'Gerar MP4');
  await ate(pagina, "document.querySelector('.conf-fim .feito')", 'o MP4 pronto');
  const baixado = await pagina.evaluate("fetch(document.querySelector('.conf-fim a[download]').href).then((r) => r.text())");
  assert.equal(baixado, 'mp4 de teste');
  assert.equal((await guarda.ler(video)).avisosAceitos.length, 1);
  await clicar(pagina, 'Meus vídeos');
  await ate(pagina, "document.querySelector('.situ')?.textContent === 'MP4 pronto'", 'a lista dizer que está pronto');
  assert.deepEqual(erros, []);
});

test('assistir de verdade enche a barra; ouvir uma trilha só não conta como assistir', async (t) => {
  const { pagina, erros } = await abrirConferencia(t);
  await clicar(pagina, 'Ouvir só: Narração');
  await ate(pagina, "document.querySelector('.c-audio.ouvido')", 'marcar como ouvido');
  await ate(pagina, "!document.querySelector('.c-audio .bt-ouvir.on')", 'a trilha acabar');
  assert.equal(await pagina.evaluate("document.querySelector('#c-visto').style.transform"), 'scaleX(0)');
  await pagina.keyboard.press('Home');
  await clicar(pagina, 'Tocar');
  await ate(pagina, "document.querySelector('.conf-rola .passo-c').classList.contains('ok')", 'contar como assistido');
  assert.deepEqual(erros, []);
});

test('a IA muda o vídeo depois da aprovação: a aprovação cai e pede para ver de novo', async (t) => {
  const x = await abrirConferencia(t);
  const { pagina, erros, dica, aprovado, ia, guarda, video } = x;
  await conferirTudo(x);
  await clicarEm(pagina, '.conf-fim .marca-op');
  await ate(pagina, "document.querySelector('.conf-fim input').checked", 'aprovar');
  await dica('ainda não está ligado');
  assert.ok(await aprovado());
  await ia('alterar_cena', { video, versaoLida: (await guarda.ler(video)).versao, cena: 'um', ajustes: [{ id: 't-um', texto: 'Outro texto' }] });
  await dica('Falta assistir inteiro');
  assert.equal(await aprovado(), null);
  assert.equal(await pagina.evaluate("document.querySelector('.conf-fim input').checked"), false);
  assert.deepEqual(erros, []);
});

test('voz de teste impede a aprovação com palavras simples; "Ver" leva ao ponto', async (t) => {
  const { pagina, erros, dica } = await abrirConferencia(t, {
    quadros: { ...encaixesDeTeste().quadros, conferir: async () => [{ codigo: 'text_clipped', texto: 'Text is clipped', seletor: '#x-t-um', instante: 0.5 }] },
  });
  await clicar(pagina, 'Procurar texto cortado ou coberto');
  await ate(pagina, "document.querySelector('.c-medir .c-aviso')?.textContent.includes('cortado ou fora da tela')", 'achar o texto cortado');
  assert.equal(await pagina.evaluate("document.querySelector('.conf-rola').textContent.includes('clipped')"), false, 'nada em inglês');
  await clicar(pagina, 'Ver', '.conf-rola .c-aviso.arrumar');
  await ate(pagina, "!document.querySelector('.conferindo') && document.querySelector('.area.on')?.dataset.id === 't-dois'", 'escolher a peça do aviso');
  await clicar(pagina, 'Conferir e gerar MP4');
  await dica('Falta');

  const y = await abrirTela(t, { encaixes: encaixesDeTeste({ voz: vozDeMentira }) });
  const { video } = (await y.ia('criar_exemplo', { qual: 'de_onde_vem_a_chuva' })).dados as { video: string };
  await y.gerar(video, 'vozes');
  await y.pagina.evaluate(`location.hash = '#/video/${video}'`);
  await clicar(y.pagina, 'Conferir e gerar MP4');
  await ate(y.pagina, "document.querySelector('.conf-rola')?.textContent.includes('São apitos no lugar da fala')", 'explicar a voz de teste');
  assert.equal(await y.pagina.evaluate("document.querySelector('.conf-fim input').disabled"), true);
  await clicar(y.pagina, 'Voltar a editar');
  await digitar(y.pagina, '.b-fala textarea', 'Volta a editar.');
  assert.deepEqual([...erros, ...y.erros], []);
});
