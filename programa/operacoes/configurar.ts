/** Configurações do programa. Chave é assunto só da pessoa: a IA não lê, não troca, não testa e não apaga. */
import { readFile, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import * as z from 'zod';
import { Padroes, Preferencias } from '../ajustes/ajustes.ts';
import { CONEXOES, FalhaDaConexao, type Conexao } from '../ajustes/conexoes.ts';
import { navegadorDeDesenho } from '../chrome.ts';
import { ErroDoPedido } from '../erros.ts';
import { operacao, type Contexto } from './tipos.ts';

const pessoa = { quem: 'pessoa', so_leitura: false } as const;
const todos = { quem: 'todos', so_leitura: false } as const;
const QUAL = { conexao: z.string().max(40).describe('id que vem em ler_configuracoes') };

function achar(id: string): Conexao {
  const achada = CONEXOES.find((c) => c.id === id);
  if (achada) return achada;
  throw new ErroDoPedido('nao_encontrado', 'Esta conexão não existe.', `Conexões: ${CONEXOES.map((c) => c.id).join(', ')}.`);
}
function acharComChave(id: string): Conexao & { chave: NonNullable<Conexao['chave']> } {
  const { chave, ...resto } = achar(id);
  if (chave) return { ...resto, chave };
  throw new ErroDoPedido('invalido', `${resto.nome} não usa chave.`, 'Use testar_conexao para ver se está funcionando.');
}

async function mostrar(ctx: Contexto, c: Conexao) {
  const { situacoes, desligadas } = await ctx.ajustes.ler();
  const resumo = c.chave ? await ctx.ajustes.resumoDaChave(c.id) : null;
  const doAmbiente = c.chave && !ctx.ajustes.podeGuardarChave ? ctx.ajustes.doAmbiente(c.id) !== null : false;
  const ultima = situacoes[c.id];
  const ligada = !desligadas.includes(c.id);
  const agora = !ligada
    ? { situacao: 'desligada', mensagem: 'Desligada por escolha.' }
    : c.chave && !resumo && !doAmbiente
      ? { situacao: 'sem_chave', mensagem: 'Falta colar a chave.' }
      : (ultima ?? { situacao: 'sem_teste', mensagem: 'Ainda não foi usada.' });
  return {
    id: c.id,
    nome: c.nome,
    grupo: c.grupo,
    paraQue: c.paraQue,
    ligada,
    usaChave: c.chave !== undefined,
    // Para a IA, basta saber que existe.
    chave: resumo && (ctx.autor === 'pessoa' ? resumo : { quando: resumo.quando }),
    ondePegar: c.chave?.ondePegar ?? null,
    situacao: agora.situacao,
    mensagem: agora.mensagem,
    testadaEm: ultima?.quando ?? null,
  };
}

async function testar(ctx: Contexto, c: Conexao): Promise<void> {
  try {
    if (c.chave && !(await ctx.ajustes.chave(c.id))) return;
    await c.testar(ctx.encaixes, AbortSignal.timeout(20_000));
    await ctx.ajustes.anotar(c.id, null, true);
  } catch (erro) {
    // Só mensagem escrita por nós é mostrada: a de uma biblioteca poderia trazer o pedido inteiro.
    const falha = erro instanceof FalhaDaConexao ? { mensagem: erro.message, limite: erro.limite } : { mensagem: 'Não respondeu. Confira a internet e teste de novo.', limite: false };
    await ctx.ajustes.anotar(c.id, falha, true);
  }
}

async function responder(ctx: Contexto, c: Conexao) {
  const conexao = await mostrar(ctx, c);
  return { dados: { conexao }, proximo: `${c.nome}: ${conexao.mensagem}` };
}

async function tamanho(caminho: string): Promise<number> {
  const itens = await readdir(caminho, { withFileTypes: true, recursive: true }).catch(() => []);
  const partes = await Promise.all(itens.filter((i) => i.isFile()).map((i) => stat(join(i.parentPath, i.name)).then((s) => s.size, () => 0)));
  return partes.reduce((a, b) => a + b, 0);
}
/** O HyperFrames refaz isto sozinho quando precisa. */
const pastaDeSobras = (ctx: Contexto) => join(ctx.guarda.raiz, '_hyperframes', 'cache');

export const operacoesDeConfigurar = [
  operacao({
    quem: 'todos',
    so_leitura: true,
    nome: 'ler_configuracoes',
    titulo: 'Ver as configurações',
    descricao: 'Mostra as conexões (fontes de fotos e IA que escreve) com a situação de cada uma, as preferências e os padrões de vídeo novo. Chaves nunca aparecem.',
    entrada: z.strictObject({}),
    async fazer(ctx) {
      const { preferencias, padroes } = await ctx.ajustes.ler();
      const conexoes = await Promise.all(CONEXOES.map((c) => mostrar(ctx, c)));
      const { voz } = ctx.encaixes;
      return {
        dados: { conexoes, preferencias, padroes, voz: { motor: voz.nome, deTeste: voz.deMentira, vozes: await voz.vozes() }, podeGuardarChave: ctx.ajustes.podeGuardarChave, avisos: ctx.ajustes.avisos },
        proximo: ctx.ajustes.avisos.length ? `Mostre à pessoa: ${ctx.ajustes.avisos.join(' ')}` :'Preferências e padrões mudam com mudar_preferencias e mudar_padroes. Chave, só a pessoa coloca, na tela de Configurações.',
      };
    },
  }),
  operacao({
    ...pessoa,
    nome: 'salvar_chave',
    titulo: 'Salvar uma chave',
    descricao: 'Guarda a chave de uma conexão com a proteção do Windows e faz um teste. Só a tela pode pedir.',
    entrada: z.strictObject({ ...QUAL, chave: z.string().max(500) }),
    async fazer(ctx, { conexao, chave }) {
      const c = acharComChave(conexao);
      const limpa = chave.trim();
      if (!c.chave.formato.test(limpa)) {
        throw new ErroDoPedido('invalido', `Isto não parece uma chave do ${c.nome}. Nada foi salvo.`, `Copie a chave inteira em ${c.chave.ondePegar} e cole de novo.`);
      }
      if (!ctx.ajustes.podeGuardarChave) {
        throw new ErroDoPedido('falhou', 'Este computador não tem a proteção do Windows, e sem ela a chave não é guardada.', `Neste computador, use a variável ${c.chave.variavel}.`);
      }
      await ctx.ajustes.guardarChave(c.id, limpa).catch(() => {
        throw new ErroDoPedido('falhou', 'A proteção do Windows não respondeu. A chave não foi salva.', 'Tente de novo.');
      });
      await ctx.ajustes.mudar((g) => {
        g.desligadas = g.desligadas.filter((id) => id !== c.id);
        delete g.situacoes[c.id];
      });
      await testar(ctx, c);
      return responder(ctx, c);
    },
  }),
  operacao({
    ...pessoa,
    nome: 'testar_conexao',
    titulo: 'Testar uma conexão',
    descricao: 'Fala de verdade com o serviço e diz se está funcionando. Só a tela pode pedir.',
    entrada: z.strictObject(QUAL),
    async fazer(ctx, { conexao }) {
      const c = achar(conexao);
      await testar(ctx, c);
      return responder(ctx, c);
    },
  }),
  operacao({
    ...pessoa,
    nome: 'apagar_chave',
    titulo: 'Apagar uma chave',
    descricao: 'Tira a chave deste computador. Só a tela pode pedir.',
    entrada: z.strictObject(QUAL),
    async fazer(ctx, { conexao }) {
      const c = acharComChave(conexao);
      await ctx.ajustes.apagarChave(c.id);
      await ctx.ajustes.mudar((g) => void delete g.situacoes[c.id]);
      return responder(ctx, c);
    },
  }),
  operacao({
    ...todos,
    nome: 'ligar_conexao',
    titulo: 'Ligar ou desligar uma conexão',
    descricao: 'Desligada, a conexão não é usada nem consultada. A chave dela, se houver, continua guardada.',
    entrada: z.strictObject({ ...QUAL, ligada: z.boolean() }),
    async fazer(ctx, { conexao, ligada }) {
      const c = achar(conexao);
      await ctx.ajustes.mudar((g) => {
        g.desligadas = [...g.desligadas.filter((id) => id !== c.id), ...(ligada ? [] : [c.id])];
      });
      return responder(ctx, c);
    },
  }),
  operacao({
    ...todos,
    nome: 'mudar_preferencias',
    titulo: 'Mudar as preferências',
    descricao: 'Muda se aceita fotos com licença compartilha-igual, que modelo escreve os roteiros e a voz padrão. Envie só o que muda.',
    entrada: z.strictObject({
      aceitarCompartilhaIgual: Preferencias.shape.aceitarCompartilhaIgual.unwrap().optional(),
      modeloDeEscrita: Preferencias.shape.modeloDeEscrita.unwrap().optional(),
      vozPadrao: Preferencias.shape.vozPadrao.unwrap().optional(),
    }),
    async fazer(ctx, novas) {
      if (novas.vozPadrao && !(await ctx.encaixes.voz.vozes()).some((v) => v.id === novas.vozPadrao)) {
        throw new ErroDoPedido('nao_encontrado', 'Esta voz não existe.', 'Use opcoes para ver as vozes.');
      }
      const { preferencias } = await ctx.ajustes.mudar((g) => void Object.assign(g.preferencias, novas));
      return { dados: { preferencias }, proximo: 'Vale a partir de agora. Os vídeos que já existem não mudam.' };
    },
  }),
  operacao({
    ...todos,
    nome: 'mudar_padroes',
    titulo: 'Mudar os padrões de vídeo novo',
    descricao: 'Muda como nascem os vídeos novos: tipo, formato, duração, estilo e se o automático para no roteiro. Envie só o que muda.',
    entrada: z.strictObject({
      tipo: Padroes.shape.tipo.unwrap().optional(),
      formato: Padroes.shape.formato.unwrap().optional(),
      duracao: Padroes.shape.duracao.unwrap().optional(),
      estilo: Padroes.shape.estilo.unwrap().optional(),
      conferirRoteiro: Padroes.shape.conferirRoteiro.unwrap().optional(),
    }),
    async fazer(ctx, novos) {
      const { padroes } = await ctx.ajustes.mudar((g) => void Object.assign(g.padroes, novos));
      return { dados: { padroes }, proximo: 'Vale para os próximos vídeos.' };
    },
  }),
  operacao({
    quem: 'todos',
    so_leitura: true,
    nome: 'estado_do_programa',
    titulo: 'Ver o estado do programa',
    descricao: 'Mostra a versão, o espaço usado pelos vídeos, pela lixeira e pelas sobras, e se o navegador de desenho está instalado.',
    entrada: z.strictObject({}),
    async fazer(ctx) {
      const pacote = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string };
      const { raiz } = ctx.guarda;
      const [tudo, lixeira, sobras, internas] = await Promise.all([tamanho(raiz), tamanho(join(raiz, '_lixeira')), tamanho(pastaDeSobras(ctx)), tamanho(join(raiz, '_hyperframes'))]);
      let desenho = true;
      try {
        navegadorDeDesenho();
      } catch {
        desenho = false;
      }
      return {
        dados: {
          versao: pacote.version,
          espaco: { videos: tudo - lixeira - internas, lixeira, sobras },
          navegadorDeDesenho: desenho,
          // O caminho tem o nome do usuário do computador: não vai para a IA.
          ...(ctx.autor === 'pessoa' ? { pasta: raiz } : {}),
        },
        proximo: desenho ? 'Tudo no lugar.' : 'Falta o navegador de desenho: feche o programa e abra de novo pelo LIGAR.bat, com internet.',
      };
    },
  }),
  operacao({
    ...pessoa,
    nome: 'limpar_sobras',
    titulo: 'Limpar as sobras',
    descricao: 'Apaga arquivos provisórios que o programa refaz sozinho. Não toca em vídeo, lixeira, foto, voz ou desenho. Só a tela pode pedir.',
    entrada: z.strictObject({}),
    async fazer(ctx) {
      if (ctx.fila.listar().some((t) => t.estado === 'fazendo' || t.estado === 'esperando')) {
        throw new ErroDoPedido('invalido', 'Há um trabalho em andamento, e ele pode estar usando esses arquivos.', 'Espere terminar e tente de novo.');
      }
      const liberado = await tamanho(pastaDeSobras(ctx));
      await rm(pastaDeSobras(ctx), { recursive: true, force: true, maxRetries: 3 });
      return { dados: { liberado }, proximo: 'As sobras foram apagadas.' };
    },
  }),
];
