// Roda lint, tipos e testes ao mesmo tempo. Uso: npm run conferir
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const bin = (nome) => join('node_modules', nome);
const partes = {
  lint: [bin('oxlint/bin/oxlint'), '--deny-warnings'],
  tipos: [bin('typescript/bin/tsc')],
  testes: ['--test', '--test-timeout=60000', '--test-force-exit', 'testes/**/*.test.ts'],
  repositorio: ['--test', 'scripts/verificar.test.mjs'],
};

const rodar = ([nome, args]) =>
  new Promise((pronto) => {
    const inicio = Date.now();
    let saida = '';
    const p = spawn(process.execPath, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: undefined },
    });
    p.stdout.on('data', (d) => (saida += d));
    p.stderr.on('data', (d) => (saida += d));
    p.on('error', (e) => (saida += e.message));
    p.on('close', (codigo) => pronto({ nome, codigo, saida, segundos: (Date.now() - inicio) / 1000 }));
  });

const resultados = await Promise.all(Object.entries(partes).map(rodar));
for (const r of resultados) {
  const mostrar = r.codigo !== 0 || process.argv.includes('--tudo');
  if (mostrar) console.log(r.saida.trim());
  const contagem = r.saida.match(/^\S+ (?:pass|fail|skipped) \d+/gm)?.map((l) => l.slice(2)).join(', ');
  console.log(`${r.codigo === 0 ? 'OK  ' : 'ERRO'} ${r.nome} (${r.segundos.toFixed(1)} s)${contagem ? ` ${contagem}` : ''}`);
}
process.exitCode = resultados.some((r) => r.codigo !== 0) ? 1 : 0;
