// Conferências do repositório. Uso: node scripts/verificar.mjs
// Olha só os arquivos acompanhados pelo Git. Não precisa instalar nada.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { posix } from 'node:path';
import { pathToFileURL } from 'node:url';

export const LIMITE_BYTES = 1024 * 1024;

const PROIBIDOS = [
  [/(^|\/)(node_modules|venv|\.venv|__pycache__|\.overclock-app)\//, 'dependências, ambiente ou dados locais'],
  [/^(referencia|teste-30s|teste-animation-engine)\//, 'material de terceiros ou de teste'],
  [/^pesquisa\/08-transcricao\.txt$/, 'transcrição de vídeo de terceiros'],
  [/\.(mp4|mov|webm|mkv|avi|mp3|wav|m4a|ogg|flac|aac)$/i, 'vídeo ou áudio'],
  [/\.(onnx|bin|pt|pth|safetensors|gguf|ckpt)$/i, 'modelo de IA'],
  [/(^|\/)\.env(?!\.example$)(\.|$)/, 'arquivo de senhas (.env)'],
  [/\.(pem|key|p12|pfx|db)$/i, 'chave ou banco de dados'],
];

const DADOS_PESSOAIS = [
  [/[\w.+-]+@(?!users\.noreply\.github\.com|anthropic\.com|example\.)[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}/i, 'endereço de e-mail'],
  [/\b[a-z]:[\\/]+users[\\/]+(?!<)[^\\/\s"'`)]+/i, 'caminho com nome de usuário do computador'],
  [/(^|[\s"'`(])\/(c\/users|home)\/(?!<|runner\b)[^/\s"'`)]+/i, 'caminho com nome de usuário do computador'],
];

// Licença de letra precisa ficar inteira, e algumas trazem o e-mail público do autor. Só estes arquivos.
const LICENCA_DE_LETRA = /^programa\/montagem\/fontes\/OFL-[a-z]+\.txt$/;

const TEXTO = /\.(md|mjs|js|ts|json|ya?ml|txt|html|css|py|ps1|sh)$|(^|\/)(\.gitignore|\.gitattributes|pre-push)$/i;

export function proibido(caminho) {
  return PROIBIDOS.find(([regra]) => regra.test(caminho))?.[1] ?? null;
}

// Tira blocos e trechos de código, para não ler exemplos como se fossem links.
function semCodigo(texto) {
  let cerca = null;
  const linhas = texto.split('\n').map((linha) => {
    const marca = linha.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (cerca) {
      if (marca && marca[0] === cerca[0] && marca.length >= cerca.length) cerca = null;
      return '';
    }
    if (marca) {
      cerca = marca;
      return '';
    }
    return linha.replace(/`[^`]*`/g, '');
  });
  return { linhas, abertaSemFechar: cerca !== null };
}

export function ancoras(texto) {
  const vistas = new Map();
  const saida = new Set();
  let cerca = false;
  for (const linha of texto.split('\n')) {
    if (/^\s*(```|~~~)/.test(linha)) cerca = !cerca;
    const titulo = !cerca && linha.match(/^#{1,6}\s+(.*?)\s*#*\s*$/)?.[1];
    if (!titulo) continue;
    const base = titulo
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .replace(/\s/g, '-');
    const n = vistas.get(base) ?? 0;
    vistas.set(base, n + 1);
    saida.add(n ? `${base}-${n}` : base);
  }
  return saida;
}

// arquivos: Map de caminho (com "/") para { tamanho, texto? }
export function verificar(arquivos) {
  const erros = [];
  const erro = (caminho, linha, mensagem) => erros.push({ caminho, linha, mensagem });

  for (const [caminho, { tamanho, texto }] of arquivos) {
    const motivo = proibido(caminho);
    if (motivo) erro(caminho, 1, `arquivo proibido: ${motivo}`);
    if (tamanho > LIMITE_BYTES) erro(caminho, 1, `arquivo grande demais (${tamanho} bytes, limite ${LIMITE_BYTES})`);
    if (texto === undefined) continue;

    const linhas = texto.split('\n');
    linhas.forEach((linha, i) => {
      if (/^(<{7}|>{7})( |$)/.test(linha)) erro(caminho, i + 1, 'marca de conflito esquecida');
      for (const [regra, nome] of LICENCA_DE_LETRA.test(caminho) ? [] : DADOS_PESSOAIS) {
        if (regra.test(linha)) erro(caminho, i + 1, `dado pessoal: ${nome}`);
      }
    });
    if (texto && !texto.endsWith('\n')) erro(caminho, linhas.length, 'falta a quebra de linha no fim do arquivo');

    if (!caminho.endsWith('.md')) continue;
    const md = semCodigo(texto);
    if (md.abertaSemFechar) erro(caminho, linhas.length, 'bloco de código aberto e não fechado');
    md.linhas.forEach((linha, i) => {
      for (const [, destino] of linha.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(destino)) continue; // endereço externo
        const [parte, ancora] = destino.split('#');
        const alvo = parte
          ? posix.normalize(posix.join(parte.startsWith('/') ? '.' : posix.dirname(caminho), decodeURIComponent(parte))).replace(/\/$/, '')
          : caminho;
        const pasta = [...arquivos.keys()].some((c) => c.startsWith(`${alvo}/`));
        if (!arquivos.has(alvo) && !pasta) {
          erro(caminho, i + 1, `link interno quebrado: ${destino}`);
        } else if (ancora && alvo.endsWith('.md') && !ancoras(arquivos.get(alvo).texto ?? '').has(decodeURIComponent(ancora))) {
          erro(caminho, i + 1, `título não encontrado: ${destino}`);
        }
      }
    });
  }
  return erros;
}

export function lerRepositorio() {
  const lista = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const arquivos = new Map();
  for (const caminho of lista) {
    if (!existsSync(caminho)) continue;
    const tamanho = statSync(caminho).size;
    const ler = TEXTO.test(caminho) && tamanho <= LIMITE_BYTES;
    arquivos.set(caminho, { tamanho, texto: ler ? readFileSync(caminho, 'utf8').replace(/\r\n/g, '\n') : undefined });
  }
  return arquivos;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const arquivos = lerRepositorio();
  const erros = verificar(arquivos);
  for (const e of erros) {
    console.log(`::error file=${e.caminho},line=${e.linha}::${e.mensagem}`);
  }
  console.log(`${arquivos.size} arquivos conferidos, ${erros.length} problema(s).`);
  process.exitCode = erros.length ? 1 : 0;
}
