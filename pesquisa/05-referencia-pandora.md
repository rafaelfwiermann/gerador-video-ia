# Referência: como o PANDORA Studio funciona por dentro

Leitura feita em **22/12/2026**, versão **1.5.2** (commit `55c6677`, de 17/12/2026), copiada em `D:\novo-projeto\referencia\PANDORA-Studio`. **Nada foi executado nem instalado.** Tudo vem de leitura do código e das imagens do repositório.

Marcas: **[C]** = o código prova. **[D]** = dedução minha. **[R]** = só o README diz. **NC** = não confirmado. Caminhos são relativos à pasta do PANDORA; o número é a linha.

## Resumo

1. É um estúdio que roda no Windows: a pessoa dá um tema e ele pesquisa, escreve, narra, escolhe imagens, anima, legenda e entrega um MP4 de 1080p.
2. **Usa HTML, mas não "um vídeo em um único .html".** O vídeo comum é uma colagem de cenas: fotos e filmagens, mais cartões animados em HTML.
3. A IA quase sempre só **preenche moldes prontos** (título, número, lista...). Escrever cena nova é exceção: até 2 por vídeo.
4. Há um segundo modo, "100% animado", em que a IA **escreve o vídeo inteiro em código**, vê os quadros e se corrige. É o mais parecido com a ideia do Rafael.
5. **Já tem MCP**, com 28 ferramentas. Cobre produção e linha do tempo, mas não tudo o que a tela faz.
6. O editor é de verdade, porém trabalha com **cenas já gravadas em MP4**. Mudar um texto na cena obriga a regravá-la.
7. **Busca de nichos: não existe.** Há só um link para um produto pago de terceiros.
8. **Licença: usar e modificar, sim; vender qualquer parte, não.** Para um produto do Rafael, só inspiração.
9. A recomendação se mantém: HyperFrames, HTML editável até o fim, MP4 por último. O PANDORA confirma a técnica e mostra o custo de gravar antes de editar.
10. O que mais vale imitar: conferência automática das cenas, produção em etapas que retomam, e respostas do MCP que dizem o próximo passo.

---

## 1. O que faz, tela por tela

Base: imagens em `docs/readme/` e endereços em `interface/src/telas/indice.js`.

| Tela | Para que serve |
|---|---|
| Início | caixa "O que vamos criar hoje?", escolha da IA e "100% automático" ou "Passo a passo" |
| Projeto | trilha de 8 passos: Ideia, Referência, Tamanho, Motion, Material, Roteiro, Voz, Produção |
| Produção | etapas com tempo gasto, vídeo no centro, revisão automática ao lado |
| Linha do tempo | conversa à esquerda, vídeo no meio, propriedades à direita, trilhas embaixo |
| Conversa | chat sobre aquele vídeo. Sugere ações, que só rodam com clique (`pandora/nucleo/servidor/rotas_chat.py:35-43`) |
| Estilos | galeria com 18 estilos animados e demonstração |
| Vozes | 10 vozes prontas, clonagem e estúdio de narração |
| Mini Painel | vídeos verticais feitos conversando com a IA, em 3 motores |
| Oráculo | canais, calendário, briefing, notas e logins |
| Cidade | mapa em pixel art: cada canal é uma rua, cada etapa uma casa |
| Outras | Geração de IA, Fila e pendências, Ajustes, Ajuda |

Shorts "do zero", Cortes, Mímico (copiar estilo) e Turbo aparecem na tela, mas **não estão no código gratuito** (`beta_cortes.json`, `docs/ARQUITETURA.md`, seção 5).

### Caminho de um vídeo comum [C]

A ordem está em `pandora/nucleo/projeto.py:68`:

1. **Roteiro:** pesquisa fatos na internet, planeja e escreve (`producao/roteiro.py:513-557`). Grava `roteiro.json`.
2. **Voz:** narra, acerta o volume e encurta silêncios. Depois disso o áudio fica "congelado" (`voz/narracao.py:3-8`).
3. **Tempos:** descobre quando cada palavra é dita e alinha com o roteiro. O que não achou fica marcado como "estimado" (`voz/tempos.py:3-14`).
4. **Direção:** a IA decide o que aparece em cada trecho (`producao/direcao.py:769-877`). Grava `cenas.json`.
5. **Mídia:** busca em bancos ou gera imagem, e confere se combina com a fala.
6. **Legenda:** gera SRT, ASS e os dados para desenhar na imagem (`producao/legenda.py:45-110`).
7. **Render:** grava **um MP4 por cena**, já com a legenda desenhada.
8. **Montagem:** junta as cenas, mistura o som e valida (`producao/montagem.py:159-270`). Grava `saida/video_final.mp4`.
9. **Miniatura** e entrega.

**Retomada:** cada etapa guarda uma "impressão digital" do que recebeu. Se nada mudou, é pulada; se algo mudou, refaz dali em diante (`projeto.py:235-302`). Vídeos longos são feitos em blocos, para refazer só um pedaço (`producao/blocos.py:27-29`).

---

## 2. Tecnologias e o que é local

| Parte | Tecnologia | Onde roda |
|---|---|---|
| Programa | Python, servidor próprio em `127.0.0.1:4330` | no PC |
| Telas | React + Vite | no PC |
| Cenas animadas | Node + Chrome sem janela (Puppeteer) + GSAP | no PC |
| Composição | PyTorch na placa de vídeo | no PC |
| Gravação | FFmpeg com codificador da placa (AMD ou NVIDIA) | no PC |
| Voz | OmniVoice | no PC |
| Tempo das palavras | Whisper | no PC |
| **Roteiro e direção** | Claude Code, Codex, Antigravity, OpenCode, API ou modelo local | **conta da pessoa** (ou local) |
| Imagens geradas | ChatGPT, Google Flow, Pollinations, OpenAI, Gemini | internet |
| Fotos e filmagens | Wikimedia, Pexels, Pixabay, YouTube e outros | internet, alguns com chave grátis |
| Música | Incompetech, com crédito obrigatório (`producao/musica_online.py:3`) | internet |
| Vozes opcionais | ElevenLabs, Fish Audio, Google, Edge | internet, algumas pagas |

Requisitos [R]: Windows 10/11, 16 GB de RAM, placa com 4 GB, 25 GB livres. Sem placa compatível, um vídeo de 10 minutos leva de 1 a 3 horas.

**README x código:** o selo "100% local" é exagero. O próprio README, na seção Privacidade, admite que texto vai para a IA escolhida e que há buscas na internet.

---

## 3. Como a cena é gerada

### Modo comum: moldes HTML

- **É HTML mesmo.** Cada estilo tem cerca de 8 cenas (`titulo`, `numero`, `lista`, `citacao`...) e uma ficha `pacote.json` com quando usar, campos e limite de letras. Exemplo: `motion_pacotes/code2mp4.tech/cenas/numero.html`.
- A IA **escolhe um molde da lista e preenche os campos**. Nome fora da lista é recusado (`motion/motor_html.py:67-115`).
- Cartões com dado claro na fala são criados por regra, sem gastar IA (`producao/direcao.py:778-792`).
- Quando um vídeo esgota as versões de um molde, a IA pode **escrever uma cena HTML nova**, no máximo 2 por vídeo (`motion/variacoes.py:12-27`).

### Modo "100% animado"

- A IA escreve arquivos de código em trechos de até 70 segundos, usando um motor pronto de bonecos de palito (`producao/animado.py:31, 138-196`). O desenho é em WebGL (Three.js), não em HTML comum.
- Só 16:9. O editor recusa esse tipo: "O vídeo 100% animado não tem linha do tempo" (`pandora/estudios/longo/rotas_linha.py:111`). O README diz que sai sem legenda e sem miniatura.

### Qual IA

Claude Code é o padrão, com Codex de reserva. Dá para escolher uma IA por função, com reservas (`pandora/nucleo/llm.py:127-162`). Usa a **assinatura** já logada no PC, chamando o programa por linha de comando (`llm.py:833-846`), sem chave de API.

### Como são as instruções

- Papel + tarefa + regras + catálogo + trechos da fala, com resposta obrigatória em formato fixo (JSON).
- Guias em texto ficam na pasta `guias/` e entram só quando são necessários (`direcao.py:32-46`).
- Há um **contrato da cena** muito bom em `motion/variacoes.py:31-46`: linha do tempo pausada, sem relógio, sem sorteio, sem internet, margens, área da legenda e tamanho mínimo de letra.
- Dado mostrado na tela precisa ter o trecho da fala como evidência (`direcao.py:10-12, 378, 485`).

### Como corrige erro

| Falha | O que faz | Prova |
|---|---|---|
| IA não responde no formato | até 3 tentativas; depois, outra IA | `llm.py:387-475` |
| Texto cortado, pequeno, na borda ou palavra partida | mede na página e lê a imagem com OCR | `motor_html/render.mjs` (trecho `conferir`), `motion/pacotes.py:216-310` |
| Cena HTML nova reprovada | 1 correção; se falhar, vai para "reprovadas" | `variacoes.py:168-184` |
| Cena do modo animado com erro | até 2 voltas de conserto | `animado.py:300-309` |
| Erro que só se vê na imagem | a IA olha até 30 quadros por trecho e conserta | `animado.py:212-247` |
| O conserto piorou a cena | volta para a versão que funcionava | `animado.py:367-370` |
| IA mexeu em arquivo que não devia | desfaz; se alterou o motor, para tudo | `animado.py:285-297` |

Esta é a parte mais madura do projeto.

---

## 4. Como vira vídeo

- **Tempo:** para cada quadro, calcula `tempo = quadro ÷ 30`, posiciona a animação ali e captura. Não grava em tempo real (`render.mjs:315-322` e o laço de gravação no fim do arquivo).
- **Formatos de relógio aceitos:** o do HyperFrames/GSAP e mais dois (`render.mjs:236-246`).
- **Dois caminhos:** (a) foto JPEG de cada quadro enviada ao FFmpeg; (b) modo rápido, em que o Chrome codifica direto na placa. O rápido compara 3 quadros com a página real e **volta ao caminho lento se sair diferente** (`render.mjs:325-450`).
- **O modo rápido usa um recurso experimental do Chrome** (`CanvasDrawElement`, linha 59). Os comentários registram quebras quando o Chrome mudou.
- **Resolução:** 1920×1080, 30 quadros por segundo, cerca de 16 Mbps, H.264 (`gpu/render_gpu.py:59, 125-136`; `util.py:53`). Não achei opção de 4K ou 60 fps no vídeo comum.
- **Som:** narração em -14 LUFS, música que abaixa sob a voz, áudio AAC 192k (`gpu/audio_gpu.py:10-12, 201-220`; `montagem.py:228-230`).
- **Validação:** confere resolução, número de quadros, duração e som. Só então substitui o vídeo anterior, que fica guardado: as 3 últimas versões (`montagem.py:107-156, 232-242`).

---

## 5. Editor

**Funciona [C]:** mover, aparar, dividir, apagar, duplicar, volume, velocidade, entrada e saída suave, criar e trancar trilhas, cortar trecho, tirar pausas e vícios de fala (`producao/linha.py:409-994`).

- **Edição pelo texto:** apagar uma palavra da transcrição corta o vídeo (`linha.py:806, 942`).
- **Formato:** `linha_do_tempo.json`, com trilhas e clipes contados em quadros (`linha.py:25-39, 107-185`).
- **Desfazer:** 120 passos, **só na memória**: some ao fechar o servidor (`linha.py:27, 47`). Em disco ficam versões: automáticas a cada 5 minutos e manuais sem limite.
- **Tela e IA usam as mesmas operações** (`linha.py:7, 1025-1045`).
- **Proposta da IA:** no modo Passo a passo, a edição da IA vira rascunho para a pessoa aprovar. Se o vídeo mudou no meio, a proposta vence (`linha.py:1146-1198`).

**O limite principal:** cada clipe de vídeo aponta para um MP4 já gravado (`linha.py:132-141`), com a legenda dentro da imagem. Trocar um cartão ou legenda exige regravar a cena. Trecho cortado é recomprimido (`linha.py:1323-1359`). O botão "Regravar só o que mudou" ainda está marcado **"em breve"** (`interface/src/telas/linha/Ferramentas.jsx:35`), e a prévia da tela se declara "aproximada" (`Previa.jsx:25`).

---

## 6. Voz, personagens, boca, efeitos e música

- **Narração:** OmniVoice local, 10 vozes em português, clonagem e voz por descrição. As vozes prontas vêm do conjunto FLEURS, do Google, com crédito obrigatório (`LICENCAS.md`).
- **Falas de vários personagens com vozes diferentes:** não encontrei no caminho principal; a narração usa um perfil de voz por projeto. **Isto falta para o que o Rafael quer.**
- **Personagens:** bonecos de palito com poses, expressões e objetos (`motores/palito-historia/`). Os outros elencos são da versão paga ou do Mini Painel.
- **Boca:** só no palito, e simples: um "O" que abre a cada sílaba, usando o tempo das palavras (`motor/lib/anim.js:1127-1150`). Não desenha formatos de boca por som.
- **Efeitos:** gerados por fórmula, sem banco nem licença (`gpu/sons_gpu.py:3`). Entram por regra, com limite para não cansar (`producao/sons.py`). Ótima ideia.
- **Música:** escolhida por clima e baixada com o crédito.

---

## 7. Busca de nichos

**Não existe no código.** "Nicho" é só um campo de texto que entra no pedido do roteiro (`producao/roteiro.py:359`) e na ficha do canal.

O menu tem "Marlene", descrita como buscador de nichos. É um **link para um site de terceiros, pago à parte (R$ 20)** (`interface/src/telas/Marlene.jsx:7-24`). "Análise do canal" aparece como futura e paga [R]. Aqui o produto do Rafael pode se diferenciar.

---

## 8. O que a IA já controla

**MCP local próprio**, com 28 ferramentas (`pandora/nucleo/servidor/mcp.py:347-415`). Há também linha de comando (`pandora/__main__.py:243-300`) e a API interna usada pela tela.

| Área | Pela IA (MCP) | Só pela tela ou API interna |
|---|---|---|
| Projeto | criar, listar, ver, configurar, produzir, aguardar | apagar e organizar em pastas |
| Roteiro | ler, editar, aprovar | comparar alterações |
| Voz | listar e escolher | clonar, criar por descrição, refazer só um bloco |
| Linha do tempo | ler, editar, cortar por frase, desfazer, versões, gravar | trocar a mídia ou o cartão de uma cena, prévia de 10 s, aprovar proposta |
| Conferir | folha com até 8 quadros | revisão completa da produção |
| Animação | consultar o catálogo | **criar ou editar a cena em HTML** |
| Som | volume e posição dos clipes | acervo e mixagem detalhada |
| Outros | estimar gasto | Shorts, Oráculo, miniatura, traduções |

A coluna da direita foi deduzida pela ausência na lista do MCP. `configurar_projeto` aceita campos livres, então alguns ajustes talvez passem por ali (**NC** quais).

**Ideias muito boas do MCP:**
- Toda resposta termina com **PRÓXIMO PASSO** e **ARMADILHAS** (`mcp.py:418-481`). Ajuda modelos mais simples a não se perderem.
- "IA guia escreve": o programa para, entrega a tarefa de texto à IA conectada e espera a resposta (`ia_guia.py`).
- Avisos de progresso durante tarefas longas (`mcp.py:197-204`).
- A linha do tempo pode ser editada como texto, com conferência antes de aplicar (`mcp.py:389-393`).

**Fraquezas:**
- `linha_ver_quadros` devolve o **caminho** da imagem, não a imagem (`mcp.py:316-318, 528`). Uma IA sem acesso ao disco não vê nada.
- `linha_editar` não pede a versão que a IA leu (`mcp.py:386-388`). Há trava de gravação, mas a IA pode editar com informação velha.
- Leitura em segundos e edição em quadros: convite ao erro, e o próprio código avisa (`mcp.py:447-448`).

---

## 9. Visual e experiência

Vi 9 imagens do repositório: início, roteiro, produção, linha do tempo, conversa, estilos, vozes, Oráculo e Cidade.

- **Clima:** escuro, roxo profundo, com brilho dourado. Cartões arredondados e translúcidos.
- **Cores** (`interface/src/estilo/base-v2.css:23-58`): fundo `#0b0810`, texto `#f2ecf7`, lilás `#cba3ff`, âmbar `#efaa45`, verde `#6fdc9b`, coral `#ff8f6b`. Existe um tema escuro neutro (`tema.css`).
- **Letras:** Plus Jakarta Sans no geral e Pinyon Script (cursiva) nos títulos.
- **Disposição:** menu fixo de 232 px à esquerda, trilha de passos no topo, botão de conversa flutuante.

**Funciona bem [D]:** uma única caixa para começar; escolha clara entre automático e passo a passo; faixa "O que esta tela faz"; estado da placa sempre visível; conversa ao lado do vídeo.

**Atrapalha [D]:** título cursivo grande e difícil de ler; telas carregadas; muitos selos "em breve" e "só na Pro" (a expressão "em breve" aparece 221 vezes no código das telas); textos pequenos e apagados; botões cortados na linha do tempo.

Para o nosso: manter a caixa única, a conversa ao lado e os passos. Usar identidade própria, menos itens por tela e nenhum botão que não funciona.

---

## 10. Licença

Há arquivo de licença (`LICENSE.md`), **própria e restritiva**. O README chama de "open source", mas ela proíbe venda, o que foge da definição usual do termo.

| Pergunta | Resposta |
|---|---|
| Instalar, usar e publicar vídeos, com monetização? | **Sim** (item 1) |
| Estudar e modificar para uso próprio? | **Sim** (item 1) |
| Compartilhar de graça? | Só com a licença, o crédito e **depois de publicar um vídeo** explicando o projeto e marcando o canal do autor (item 2) |
| Vender, cobrar acesso ou assinatura, mesmo de uma parte? | **Não** (item 3) |
| Usar nome, logotipo ou mascote? | **Não** como se fosse oficial (item 6) |
| E se descumprir? | Perde o direito de uso na hora (item 8) |

**Conclusão (leitura minha, não é parecer jurídico):** no produto do Rafael, **não copiar código, textos dos guias, telas ou arte**. Ideias e jeitos de resolver servem de inspiração, reescritos do zero. Se for só uso pessoal, adaptar é permitido.

**Peças de terceiros** têm licença própria e devem ser buscadas **na fonte original**, não na cópia adaptada: estilos do HyperFrames e do code2mp4 (Apache 2.0), mg-styles-15 e lemo-opuscar (MIT), OmniVoice (Apache 2.0), segundo o `LICENCAS.md`. Atenção:
- **GSAP:** a mesma restrição já apontada na pesquisa 01. O PANDORA não a distribui; o instalador baixa (`licencas/GSAP.md`).
- **Mundo de cubos:** não pode ser vendido nem publicado fora do GitHub.
- **Remotion:** usado em dois motores; pago para empresa com mais de 3 pessoas.

---

## 11. Atividade, qualidade, segurança e Windows

**Atividade:** muito ativo e muito novo. Nos 50 envios que baixei, de 10 a 17/12/2026, há um único autor, com até 11 envios num dia. A página do GitHub mostra 82 envios. Estrelas e relatos de problemas: **NC** (a consulta ao GitHub foi recusada por limite de uso).

**Qualidade**
- A favor: comentários explicam o motivo de quase tudo; falhas viram avisos visíveis; regras separadas da tela.
- Contra: só **15 testes automáticos** na cópia pública, sobre placa e separação gratuito/Pro, nenhum sobre o editor ou o render. Cerca de 72 mil linhas de Python (incluindo motores de terceiros) mantidas por uma pessoa. Arquivos enormes, como `web.py`, com 2.107 linhas.

**Segurança**

| Ponto | Avaliação |
|---|---|
| Servidor só no próprio PC, com credencial e bloqueio de outros sites | **Bom** (`servidor/web.py:1405-1425`, `credencial.py`) |
| Senhas dos canais guardadas **sem trava** no navegador | **Ruim** (`oraculo/README.md`) |
| Mini Painel roda a IA com permissão ampla, em alguns casos sem nenhuma barreira | **Arriscado** (`producao/mini_conversa.py:124-138`) |
| "Importar estilo": um ZIP de terceiros passa a orientar essa IA | **Arriscado** [D] |
| Cena HTML: o endereço é local, mas não achei bloqueio de internet no render comum | **Falta isolamento** (`render.mjs`); a página do palito tem bloqueio |
| Extensão do navegador com permissão de depuração em vários sites de IA | **Muito poder** (`extensao/manifest.json`) |
| Chaves em `config.json` como texto comum | Aceitável em uso pessoal, fraco para produto |
| Chaves ou senhas reais esquecidas no código | Não achei, em busca simples por formatos conhecidos |

**Riscos de conteúdo:** automatiza sites como Flow e ChatGPT pela conta da pessoa, o que pode ferir os termos deles (**NC**). O modo padrão do YouTube prefere Creative Commons, mas existe um modo "fair_use" apoiado numa regra de "7 segundos" (`midia/youtube.py:5-14`). Que eu saiba, não há tempo mínimo que garanta uso livre. **Não copiar essa regra.**

**Windows:** é feito só para ele, com instalador e diagnóstico. As novidades mostram consertos recentes para nome de usuário com acento e placas GTX 16xx. Funcionamento nesta máquina: **NC**.

---

## 12. Compara com as nossas pesquisas

| Nossa recomendação | O PANDORA... | Leitura |
|---|---|---|
| Quadro a quadro + FFmpeg (01) | **confirma** | mesma técnica, no Windows |
| HTML com tempo controlado e regras (01) | **confirma** | contrato quase igual ao que propusemos |
| Usar HyperFrames (01 e 02) | **confirma em parte** | aceita o formato e traz 2 estilos dele, mas usa **renderizador próprio**; o pacote HyperFrames não está nas dependências (`motor_html/package.json`) |
| HTML editável até o fim (02) | **faz o contrário** | grava cada cena em MP4 e edita os MP4 |
| MP4 só no final (02) | **faz o contrário** | funciona para cortes, mas dificulta mudar a cena |
| MCP próprio (02) | **confirma** | prova que dá certo; falta cobrir as cenas |
| Voz primeiro, cenas depois (03) | **confirma** | mede as palavras antes de dirigir |
| Voz local em português (03) | **acrescenta** | OmniVoice não estava na pesquisa; vale um teste |
| Busca de nichos (04) | **não ajuda** | não tem |

**Isso derruba a recomendação? Não.** O PANDORA junta fotos e filmagens pesadas, por isso MP4 por cena faz sentido para ele [D]. Nas animações do Rafael, perder o HTML cedo tiraria a principal vantagem: pedir "troque esta frase" e ver a mudança.

**O que muda na recomendação:**
1. Manter HyperFrames e HTML vivo. **Acrescentar uma cópia MP4 escondida por cena**, só para prévia leve e para não regravar o que não mudou.
2. Pôr a **conferência automática** (texto cortado, letra pequena, quadros vistos pela IA) já na primeira versão.
3. Começar com **moldes prontos e editáveis**, e deixar a IA criar cenas livres quando precisar. É mais rápido, barato e estável.
4. Incluir OmniVoice no teste cego de vozes.
5. O plano B (renderizador próprio) ficou mais crível, mas o código do PANDORA mostra quanto detalhe ele exige.

---

## 13. Tabela final

| Aproveitar como ideia | Fazer melhor | Falta para "tudo por IA via MCP" | Evitar |
|---|---|---|---|
| Etapas que retomam e só refazem o que mudou | Clipe continua HTML, com texto e cor editáveis | Criar, ler e alterar a cena | Copiar código, guias ou arte |
| Próximo passo e armadilhas em cada resposta | Devolver a **imagem** à IA, não o caminho | Trocar mídia e cartão de uma cena | Gravar tudo em MP4 antes de editar |
| Contrato da cena e validador | Exigir a versão lida antes de editar | Clonar voz, refazer uma fala, elenco | IA com permissão total no PC |
| IA olha os quadros e volta atrás se piorar | Desfazer guardado em disco | Prévia de um trecho | Senhas sem trava |
| Proposta da IA para a pessoa aprovar | Uma só unidade de tempo: segundos | Música, efeitos e mixagem | Robô em sites de terceiros |
| Cortar vídeo apagando texto | Vozes diferentes por personagem e boca melhor | Miniatura, exportação e formatos | Regra dos "7 segundos" |
| Efeitos sonoros por fórmula | 9:16, 4K e 60 fps desde o projeto | Busca de nichos | Depender de recurso experimental do Chrome |
| Automático ou passo a passo | Telas mais limpas, sem "em breve" | Animado com linha do tempo e legenda | Exigir placa forte para tudo |

---

## 14. O que ficou sem confirmação

- Se instala e funciona nesta máquina, e a qualidade real dos vídeos (nada foi executado; não assisti às demonstrações).
- Tempo e custo por vídeo; os números do README são do autor.
- Recursos da versão Pro: o código não está aqui.
- Estrelas, relatos de problemas e histórico anterior a 10/12/2026.
- Quais ajustes extras passam por `configurar_projeto`.
- Validade jurídica das licenças para um caso concreto: se o produto for vendido, consultar um advogado.
