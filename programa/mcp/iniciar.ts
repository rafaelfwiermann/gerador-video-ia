/**
 * MCP local do gerador de vídeo. Só repassa: cada ferramenta é uma operação do catálogo, executada pelo
 * servidor do programa. Assim a tela e a IA mexem sempre no mesmo lugar, e a fila continua se a conversa acabar.
 * A saída padrão é do protocolo; recados vão para a saída de erro.
 */
import { spawn } from 'node:child_process';
import { mkdir, open } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as esperar } from 'node:timers/promises';
import { fromJsonSchema, McpServer, type CallToolResult } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod';
import { operacoesPara } from '../operacoes/index.ts';
import { acharLigado, esperarLigado, pastaDosVideos, pedirComoIa, type Ligado } from '../servidor/estado.ts';

const INSTRUCOES = `Cria e edita vídeos neste computador. Responda à pessoa em português simples.
Caminho curto: criar_do_tema faz tudo a partir de um tema; a pessoa aprova o roteiro na tela e o resto segue sozinho.
Para escrever você mesmo, a ordem é: criar_video, salvar_roteiro, gerar vozes, a pessoa aprova a voz na tela, montar as cenas, gerar animações, conferir com folha_de_quadros e conferir_imagem, a pessoa aprova o vídeo na tela, gerar mp4.
Há dois tipos de cena, que podem se misturar: imagens_reais (fotos, vídeos, textos, gráficos, HTML) e historia_animada (personagens, cenário, ações e câmera).
Nada se marca em segundos: prenda cada peça a uma palavra da fala. Quando a voz muda, tudo acompanha.
Toda mudança pede versaoLida, que vem em cada resposta. Se for recusada por versão velha, leia de novo e veja o que a pessoa mudou antes de repetir.
Para voltar atrás, use desfazer com o número da mudança; o trabalho posterior fica. Conflito se mostra à pessoa.
Só a pessoa aprova, e só na tela. Toda resposta traz "proximo", com o passo seguinte.`;

const FALAM_COM_FORA = new Set(['buscar_imagens', 'usar_imagem', 'criar_do_tema', 'reescrever_roteiro', 'produzir']);

let ligando: Promise<Ligado> | null = null;

/** Acha o servidor ligado ou liga um, sem abrir a tela. */
async function garantirLigado(): Promise<Ligado> {
  const pasta = pastaDosVideos();
  const ja = await acharLigado(pasta);
  if (ja) return ja;
  await mkdir(pasta, { recursive: true });
  const registro = await open(join(pasta, '_servidor.log'), 'a');
  const programa = fileURLToPath(new URL('../servidor/ligar.ts', import.meta.url));
  spawn(process.execPath, [programa, '--sem-tela'], {
    detached: true,
    windowsHide: true,
    stdio: ['ignore', registro.fd, registro.fd],
  }).unref();
  await registro.close();
  const ligado = await esperarLigado(pasta);
  if (ligado) return ligado;
  throw new Error('O programa não ligou. Veja o arquivo _servidor.log na pasta de vídeos.');
}

const semConexao = (erro: unknown) =>
  ['ECONNREFUSED', 'ENOBUFS'].includes(((erro as Error).cause as NodeJS.ErrnoException | undefined)?.code ?? '');

async function chamar(nome: string, entrada: unknown, sinal: AbortSignal): Promise<Response> {
  const tentar = async () => {
    ligando ??= garantirLigado().finally(() => (ligando = null));
    return pedirComoIa(await ligando, `/api/${nome}`, entrada, sinal);
  };
  // Só repete quando a conexão nem abriu: aí é certo que o pedido não chegou.
  return tentar().catch((erro: unknown) => (semConexao(erro) ? esperar(300).then(tentar) : Promise.reject(erro)));
}

const Volta = z.object({
  ok: z.boolean(),
  dados: z.unknown().optional(),
  erro: z.unknown().optional(),
  proximo: z.string(),
  imagens: z.array(z.object({ nome: z.string(), tipo: z.string(), base64: z.string() })).default([]),
});

async function executar(nome: string, entrada: unknown, sinal: AbortSignal): Promise<CallToolResult> {
  try {
    const { ok, dados, erro, proximo, imagens } = Volta.parse(await (await chamar(nome, entrada, sinal)).json());
    const texto = JSON.stringify(ok ? { dados, proximo } : { erro, proximo });
    return {
      isError: !ok,
      content: [
        { type: 'text', text: texto },
        ...imagens.map((i) => ({ type: 'image' as const, data: i.base64, mimeType: i.tipo })),
      ],
    };
  } catch (erro) {
    console.error('[mcp]', erro);
    const mensagem = erro instanceof Error ? erro.message : String(erro);
    const proximo = 'Tente de novo. Se repetir, peça à pessoa para abrir o programa pelo atalho LIGAR.bat.';
    return { isError: true, content: [{ type: 'text', text: JSON.stringify({ erro: { codigo: 'falhou', mensagem }, proximo }) }] };
  }
}

// Quem confere a entrada é o servidor, que explica o erro em português e diz o próximo passo.
const semConferir: Parameters<typeof fromJsonSchema>[1] = {
  getValidator: () => (dado) => ({ valid: true, data: dado as never, errorMessage: undefined }),
};

serveStdio(() => {
  const servidor = new McpServer({ name: 'gerador-video', title: 'Gerador de vídeo', version: '0.1.0' }, { instructions: INSTRUCOES });
  for (const o of operacoesPara('ia')) {
    servidor.registerTool(
      o.nome,
      {
        title: o.titulo,
        description: o.descricao,
        inputSchema: fromJsonSchema<Record<string, unknown>>(z.toJSONSchema(o.entrada, { io: 'input' }) as Parameters<typeof fromJsonSchema>[0], semConferir),
        annotations: { readOnlyHint: o.so_leitura, destructiveHint: false, openWorldHint: FALAM_COM_FORA.has(o.nome) },
      },
      (entrada, ctx) => executar(o.nome, entrada, ctx.mcpReq.signal),
    );
  }
  return servidor;
}, { onerror: (erro) => console.error('[mcp]', erro.message) });
