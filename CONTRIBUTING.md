# Como trabalhamos

Cada mudança segue o mesmo caminho: **tarefa → branch → PR → verificação → revisão → merge**.

- **Tarefa (issue):** diz o objetivo e como provar que ficou pronto.
- **Branch:** uma cópia separada para trabalhar sem afetar a versão principal (`main`).
- **Worktree:** uma pasta separada para essa branch, fora da pasta do projeto.
- **PR:** o pedido para juntar a mudança à `main`.
- **Verificação (CI):** conferência que o GitHub roda sozinho em cada PR.

## Passo a passo

```sh
gh issue list                       # escolher a tarefa (ou criar uma)
git fetch origin
git worktree add ../novo-projeto-worktrees/12-nome -b tarefa/12-nome origin/main
cd ../novo-projeto-worktrees/12-nome
# ... trabalhar ...
npm ci                              # só na primeira vez em cada pasta
npm run conferir                    # lint, tipos e testes, ao mesmo tempo
node scripts/verificar.mjs          # olha os arquivos já adicionados ao Git
git status
git add -- caminho/do/arquivo       # um a um; nunca "git add ." nem "-A"
git diff --cached --name-only       # conferir a lista exata
git commit -m "O que mudou (#12)"
git push -u origin tarefa/12-nome
gh pr create --fill                 # preencher o modelo, com "Closes #12"
gh pr checks --watch
```

Os nomes de pasta acima valem a partir da pasta principal do projeto.

## Regras

- Uma tarefa, uma issue, uma branch, uma worktree, um PR.
- Nunca enviar direto para a `main` e nunca forçar envio (`--force`).
- Nunca publicar senhas, chaves, e-mail ou caminhos com nome de usuário.
- Vídeos, áudios, modelos, caches e material de terceiros ficam fora do Git.
- Todo PR traz a prova do teste.
- O repositório é privado e assim continua.

## Quem pode juntar um PR

O **piloto** (quem coordena os ajudantes) pode juntar um PR sem perguntar quando as três condições valem:

1. a verificação está verde;
2. a prova do teste está no PR;
3. alguém que **não é o autor** revisou, e a revisão está registrada no PR.

O ajudante que fez a mudança **nunca** junta o próprio PR.

Continua exigindo o OK do Rafael:

- gastar dinheiro;
- tornar algo público;
- publicar um vídeo;
- apagar trabalho;
- mudar uma decisão do Rafael;
- gerar o MP4 final de um vídeo;
- aprovar um visual novo.

O merge não pode gravar e-mail pessoal na `main`: a conta do GitHub precisa estar com **Keep my email addresses private** ligado.

## Proteção da `main`

O plano gratuito do GitHub **não permite** proteger a `main` de um repositório privado. A regra vale por combinado, ajudada por uma trava local. Instale uma vez em cada computador:

```sh
cp .githooks/pre-push "$(git rev-parse --git-common-dir)/hooks/pre-push"
```

A trava não impede o botão de juntar no site nem quem a desligar. Antes de juntar um PR, confira se a verificação está verde.

## Verificação automática

Roda em cada PR e na `main`, em um único trabalho no Linux:

- senhas e chaves em todo o histórico da branch (gitleaks, com versão e soma fixas);
- arquivos proibidos ou maiores que 1 MB;
- e-mail e caminhos com nome de usuário;
- formato dos textos e links internos;
- lint, tipos e testes do programa;
- testes das próprias conferências.

Cada execução conta 1 minuto da cota (o GitHub arredonda para cima). O plano gratuito inclui o equivalente a cerca de 2.000 minutos de Linux por mês em repositórios privados.

## O programa

- Node 24.12 ou mais novo roda o TypeScript direto; não há etapa de montagem.
- Versões das bibliotecas são fixas, e nenhuma roda comando ao ser instalada (`.npmrc`).
- `npm run navegador` baixa o navegador de desenho para dentro do projeto (uma vez).
- Teste novo fica em `testes/`, termina em `.test.ts` e deve durar poucos segundos.

## Navegador

O Chrome, o Edge e o Chromium completos, abertos com perfil novo, fazem o Windows contar uma senha errada. Com 10 em 10 minutos, a conta do computador é bloqueada.

- **Quadros, folhas, medições e testes** usam só o `chrome-headless-shell`, por `navegadorDeDesenho()` em `programa/chrome.ts`. Se ele faltar, o programa recusa e explica; nunca usa outro no lugar.
- **Mostrar a tela** usa o Chrome da pessoa, por `mostrarParaPessoa()`, só com o endereço: sem perfil novo e sem modo automático.
- `GERADOR_CHROME` troca só o navegador de desenho.

`testes/navegador.test.ts` falha se alguém misturar os dois.
