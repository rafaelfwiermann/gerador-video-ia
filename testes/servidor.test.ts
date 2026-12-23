import assert from 'node:assert/strict';
import { once } from 'node:events';
import { existsSync, unlinkSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { entregarArquivo, ligarServidor } from '../programa/servidor/servidor.ts';
import { pastaTemporaria, programaDeTeste } from './apoio.ts';

test('página fechada e arquivo que some no mesmo instante não derrubam o programa', async (t) => {
  const arquivo = join(await pastaTemporaria(t), 'foto.jpg');
  await writeFile(arquivo, 'foto');
  const feito = Promise.withResolvers<void>();
  const servidor = createServer(async (req, res) => {
    res.destroy();
    await once(res, 'close');
    // Some depois de o programa conferir que ele existe e antes de abrir.
    res.writeHead = () => (unlinkSync(arquivo), res);
    await entregarArquivo(req, res, arquivo);
    feito.resolve();
  });
  t.after(() => servidor.close());
  servidor.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  await fetch(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}/`).catch(() => null);
  await feito.promise;
  // Um erro solto aqui derruba o teste, como derrubaria o programa.
  await new Promise((ok) => setTimeout(ok, 100));
  assert.equal(existsSync(arquivo), false);
});

interface Volta {
  situacao: number;
  cabecalhos: Record<string, string | string[] | undefined>;
  texto: string;
}

async function ligar(t: TestContext) {
  const p = await programaDeTeste(t);
  const abertos: string[] = [];
  const tela = join(p.guarda.raiz, '_sem_tela');
  const s = await ligarServidor(p, { porta: 0, tela, abrirTela: (link) => abertos.push(link), desligar: () => {} });
  t.after(() => s.fechar());
  // fetch não deixa mentir o endereço (Host); http.request deixa.
  const pedir = (metodo: string, caminho: string, headers: Record<string, string> = {}, corpo?: string | Buffer) =>
    new Promise<Volta>((pronto, falhou) => {
      const r = request({ host: '127.0.0.1', port: s.porta, method: metodo, path: caminho, headers }, (res) => {
        const partes: Buffer[] = [];
        res.on('data', (d: Buffer) => partes.push(d));
        res.on('end', () => pronto({ situacao: res.statusCode ?? 0, cabecalhos: res.headers, texto: Buffer.concat(partes).toString('utf8') }));
      });
      r.on('error', falhou);
      r.end(corpo);
    });
  const entrar = async () => {
    const { pathname, search } = new URL(s.linkDaTela());
    const r = await pedir('GET', pathname + search);
    return { cookie: String(r.cabecalhos['set-cookie']).split(';')[0] ?? '', caminho: pathname + search };
  };
  const json = { 'content-type': 'application/json' };
  const ia = { ...json, authorization: `Bearer ${s.chaveDaIa}` };
  const { video } = (await p.ia('criar_video', { titulo: 'Teste', tipo: 'imagens_reais' })).dados as { video: string };
  return { ...p, s, pedir, entrar, json, ia: ia as Record<string, string>, video, abertos };
}

test('recusa quem não é a tela nem o MCP, e qualquer outro site', async (t) => {
  const { pedir, entrar, json, ia, s } = await ligar(t);
  const { cookie } = await entrar();
  const listar = (h: Record<string, string>) => pedir('POST', '/api/listar_videos', h, '{}').then((r) => r.situacao);
  assert.equal(await listar(ia), 200);
  assert.equal(await listar({ ...json, cookie }), 200);
  assert.equal(await listar({ ...json, cookie, origin: `http://127.0.0.1:${s.porta}` }), 200);
  assert.equal(await listar(json), 401);
  assert.equal(await listar({ ...json, authorization: 'Bearer errada' }), 401);
  assert.equal(await listar({ ...json, cookie: `gerador_${s.porta}=errado` }), 401);
  assert.equal(await listar({ ...json, cookie, origin: 'https://exemplo.com' }), 403);
  assert.equal(await listar({ ...json, cookie, origin: 'null' }), 403);
  assert.equal(await listar({ ...ia, host: `exemplo.com:${s.porta}` }), 403);
  assert.equal(await listar({ cookie, 'content-type': 'text/plain' }), 415);
  assert.equal((await pedir('GET', '/')).situacao, 401);
  assert.equal((await pedir('GET', '/', ia)).situacao, 403);
  assert.match((await pedir('GET', '/', { cookie })).texto, /programa está ligado/);
});

test('o link da tela vale uma vez, e a IA só consegue abrir a tela, nunca entrar nela', async (t) => {
  const { pedir, entrar, ia, abertos } = await ligar(t);
  const { cookie, caminho } = await entrar();
  assert.match(cookie, /^gerador_\d+=.{40,}/);
  assert.equal((await pedir('GET', caminho)).situacao, 401);
  const r = await pedir('POST', '/abrir-tela', ia, '{}');
  assert.equal(r.situacao, 200);
  assert.equal(abertos.length, 1);
  assert.ok(!r.texto.includes('codigo='));
});

test('a mesma operação responde igual aos dois; aprovar é só da pessoa', async (t) => {
  const { pedir, entrar, json, ia, video } = await ligar(t);
  const pessoa = { ...json, cookie: (await entrar()).cookie };
  const ler = (h: Record<string, string>) => pedir('POST', '/api/ler_video', h, JSON.stringify({ video })).then((r) => r.texto);
  assert.equal(await ler(ia), await ler(pessoa));
  const aprovar = (h: Record<string, string>) => pedir('POST', '/api/aprovar', h, JSON.stringify({ video, versaoLida: 1, oQue: 'video' }));
  const daIa = await aprovar(ia);
  assert.equal(daIa.situacao, 403);
  assert.match(daIa.texto, /nao_permitido/);
  assert.match((await aprovar(pessoa)).texto, /vazio/);
  const nomes = async (h: Record<string, string>) =>
    (JSON.parse((await pedir('GET', '/api', h)).texto) as { operacoes: { nome: string }[] }).operacoes.map((o) => o.nome);
  assert.ok((await nomes(pessoa)).includes('aprovar'));
  assert.ok(!(await nomes(ia)).includes('aprovar'));
  const velha = await pedir('POST', '/api/ajustar_video', ia, JSON.stringify({ video, versaoLida: 9, titulo: 'x' }));
  assert.equal(velha.situacao, 409);
  assert.match(velha.texto, /versao_velha/);
});

test('a prévia sai presa e só entrega mídia do próprio vídeo', async (t) => {
  const { pedir, entrar, video, guarda } = await ligar(t);
  const { cookie } = await entrar();
  const { previa } = JSON.parse((await pedir('GET', '/api', { cookie })).texto) as { previa: string };
  const pagina = await pedir('GET', `${previa}${video}/index.html`);
  assert.equal(pagina.situacao, 200);
  assert.match(String(pagina.cabecalhos['content-security-policy']), /^sandbox allow-scripts; default-src 'none'/);
  await writeFile(join(guarda.pasta(video), 'midia', 'a.wav'), '0123456789');
  const trecho = await pedir('GET', `${previa}${video}/midia/a.wav`, { range: 'bytes=2-4' });
  assert.deepEqual([trecho.situacao, trecho.texto, trecho.cabecalhos['content-range']], [206, '234', 'bytes 2-4/10']);
  for (const ruim of ['video.json', 'midia/../video.json', 'midia/%2e%2e/video.json', 'midia%2f..%2fvideo.json', 'midia/..%5cvideo.json']) {
    const r = await pedir('GET', `${previa}${video}/${ruim}`);
    assert.ok(r.situacao >= 400 && !r.texto.includes('esquema'), ruim);
  }
  assert.equal((await pedir('GET', `/previa/errada/${video}/index.html`)).situacao, 403);
});

test('a pessoa envia um arquivo; a IA e nomes maliciosos não passam', async (t) => {
  const { pedir, entrar, ia, video, guarda } = await ligar(t);
  const tipo = { 'content-type': 'application/octet-stream' };
  const pessoa = { ...tipo, cookie: (await entrar()).cookie };
  const enviar = (h: Record<string, string>, nome: string) =>
    pedir('POST', `/arquivos?video=${video}&nome=${encodeURIComponent(nome)}`, h, Buffer.from('dados'));
  const r = await enviar(pessoa, '../../../Minha foto é boa.jpg');
  const { arquivo } = (JSON.parse(r.texto) as { dados: { arquivo: string } }).dados;
  assert.match(arquivo, /^entrada\/[a-z0-9]+-[A-Za-z0-9._-]+\.jpg$/);
  assert.equal(await readFile(join(guarda.pasta(video), arquivo), 'utf8'), 'dados');
  assert.equal((await enviar({ ...ia, ...tipo }, 'a.jpg')).situacao, 403);
  assert.ok(!existsSync(join(guarda.raiz, 'a.jpg')));
});

test('a tela fica sabendo na hora do que a IA mudou', async (t) => {
  const { s, ia, video, entrar } = await ligar(t);
  const { cookie } = await entrar();
  const casa = `http://127.0.0.1:${s.porta}`;
  const r = await fetch(`${casa}/eventos`, { headers: { cookie } });
  const leitor = r.body?.pipeThrough(new TextDecoderStream()).getReader() ?? assert.fail();
  await leitor.read();
  await fetch(`${casa}/api/ajustar_video`, { method: 'POST', headers: ia, body: JSON.stringify({ video, versaoLida: 1, titulo: 'Novo' }) });
  assert.match((await leitor.read()).value ?? '', /event: video\ndata: .*"versao":2,"autor":"ia"/);
  await leitor.cancel();
});
