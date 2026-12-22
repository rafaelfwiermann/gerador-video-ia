# Vídeo: fluxo de ideias e montagem de animação feita por código

| | |
|---|---|
| Título | OPUS 5.6 FAZ ANIMAÇÕES PROFISSIONAIS (SKILL GRÁTIS) |
| Canal | BRUXO DO ALGORITMO |
| Duração | 10:16 |
| Publicado | 22/12/2026 |
| Link | https://www.youtube.com/watch?v=QMrpIFGF_60 |
| Origem do texto | Legenda **automática** do YouTube, em português. Sem login, sem baixar vídeo ou áudio |

A transcrição com tempos fica fora do GitHub. Eu **não assisti** ao vídeo: tudo aqui vem da legenda e da descrição. As frases entre aspas podem ter pequenos erros da legenda. **"Ele diz"** = afirmação do autor. **[Dedução]** = conclusão minha.

## Resumo

1. O autor mostra um minuto de animação 3D (um snowboarder e uma avalanche) que, segundo ele, é todo feito por código escrito pelo Claude.
2. Não usa gerador de vídeo por IA: a IA escreve um programa que desenha os quadros.
3. A vantagem apontada: o personagem fica igual em todas as cenas e dá para mudar um detalhe sem refazer o resto.
4. O fluxo é: fato verdadeiro → história em 8 batidas → personagens simples → voz → cena mais difícil → revisão com medidas → som e legenda → versão final.
5. A regra mais importante: a voz vem antes da imagem.
6. Na revisão, pedir correções com números, não com "melhora aí".
7. O motor é o NoCodeHack Animation Engine (grátis); o Claude Code exige plano pago.
8. Ele avisa que "não é um clique": é preciso olhar, reclamar e pedir de novo.

## Índice

| Tempo | Assunto |
|---|---|
| [00:00](https://www.youtube.com/watch?v=QMrpIFGF_60&t=0s) | Demonstração |
| [00:35](https://www.youtube.com/watch?v=QMrpIFGF_60&t=35s) | Meta de curtidas para liberar a "skill" (um roteiro de instruções pronto para a IA) |
| [00:50](https://www.youtube.com/watch?v=QMrpIFGF_60&t=50s) | O que o Opus 5.6 faz |
| [01:27](https://www.youtube.com/watch?v=QMrpIFGF_60&t=87s) | Vídeos feitos por código |
| [01:52](https://www.youtube.com/watch?v=QMrpIFGF_60&t=112s) | Jogos criados por outras pessoas |
| [02:06](https://www.youtube.com/watch?v=QMrpIFGF_60&t=126s) | Onde o modelo não ganha |
| [02:27](https://www.youtube.com/watch?v=QMrpIFGF_60&t=147s) | Por que animar em código |
| [02:46](https://www.youtube.com/watch?v=QMrpIFGF_60&t=166s) | O que você precisa |
| [02:57](https://www.youtube.com/watch?v=QMrpIFGF_60&t=177s) | Instalar o motor |
| [03:26](https://www.youtube.com/watch?v=QMrpIFGF_60&t=206s) | Passo 1: a história |
| [04:29](https://www.youtube.com/watch?v=QMrpIFGF_60&t=269s) | Os personagens |
| [05:05](https://www.youtube.com/watch?v=QMrpIFGF_60&t=305s) | Passo 2: a voz |
| [05:33](https://www.youtube.com/watch?v=QMrpIFGF_60&t=333s) | Passo 3: a cena mais difícil |
| [06:12](https://www.youtube.com/watch?v=QMrpIFGF_60&t=372s) | Passo 4: revisar e medir |
| [06:55](https://www.youtube.com/watch?v=QMrpIFGF_60&t=415s) | A simulação das castanhas |
| [07:28](https://www.youtube.com/watch?v=QMrpIFGF_60&t=448s) | Som, legenda e versão final |
| [07:52](https://www.youtube.com/watch?v=QMrpIFGF_60&t=472s) | Quanto custou |
| [08:26](https://www.youtube.com/watch?v=QMrpIFGF_60&t=506s) | Os shorts prontos |
| [09:50](https://www.youtube.com/watch?v=QMrpIFGF_60&t=590s) | Encerramento |

---

# PARTE PRINCIPAL: do tema ao vídeo

## Ordem do trabalho

1. Preparar o computador (uma vez).
2. Achar um fato verdadeiro.
3. Montar a história em 8 batidas e **parar para ler**.
4. Definir os personagens.
5. Gerar a voz, marcar o tempo de cada palavra e travar.
6. Fazer só a cena mais difícil, em rascunho.
7. Revisar quadro a quadro e corrigir com medidas.
8. Fazer o restante, pôr som e legenda.
9. Só então gerar a versão em alta qualidade.

## 0. Preparar

- [02:46](https://www.youtube.com/watch?v=QMrpIFGF_60&t=166s) Três itens: Claude Code, Python e uma placa de vídeo comum (a dele é uma RTX 4050 de notebook).
- [03:02](https://www.youtube.com/watch?v=QMrpIFGF_60&t=182s) Abrir uma pasta vazia, abrir o Claude Code nela e pedir: "Instala esse motor e confere o meu computador."
- [03:13](https://www.youtube.com/watch?v=QMrpIFGF_60&t=193s) Em notebook com duas placas, conferir qual está em uso: "O meu começou na placa fraca".

## 1. A ideia e o roteiro

- [03:29](https://www.youtube.com/watch?v=QMrpIFGF_60&t=209s) A história importa mais que a beleza: "animação bonita com história chata ninguém assiste".
- [03:31](https://www.youtube.com/watch?v=QMrpIFGF_60&t=211s) Começar por um **fato verdadeiro**. O dele: a mochila de avalanche infla um balão e "não funciona como boia".
- [03:40](https://www.youtube.com/watch?v=QMrpIFGF_60&t=220s) Encaixar o fato em **oito batidas**:

| # | Batida | Exemplo dele |
|---|---|---|
| 1 | Alguém faz algo que parece maluco | Entra na corrida com um balão nas costas |
| 2 | O que está em jogo | Quem desce mais leve ganha |
| 3 | Alguém duvida com uma piada | "Isso é corrida ou festa de aniversário?" |
| 4 | Um rival que parece muito mais esperto | O campeão que cortou a escova de dente ao meio |
| 5 | A coisa piora | O campeão dispara |
| 6 | O desastre | A montanha quebra |
| 7 | A virada e a explicação, com um objeto de casa | O balão; o pote de castanhas |
| 8 | A última frase volta ao começo | |

- [04:21](https://www.youtube.com/watch?v=QMrpIFGF_60&t=261s) Ele mostra um pedido pronto para a IA: trocar só o fato e mandar parar na história para você ler. **Ver no vídeo aos 04:21**: o texto do pedido não é falado.
- [07:24](https://www.youtube.com/watch?v=QMrpIFGF_60&t=444s) A mesma ideia deve explicar a piada e o fato.

## Personagens

- [04:29](https://www.youtube.com/watch?v=QMrpIFGF_60&t=269s) Simplicidade: "uma bola pra cabeça, uma cápsula pro corpo e dois risquinhos" para cada braço e perna.
- [04:39](https://www.youtube.com/watch?v=QMrpIFGF_60&t=279s) O que diferencia é a roupa e a cor. "Na tela do celular é a cor que conta a história."
- [04:50](https://www.youtube.com/watch?v=QMrpIFGF_60&t=290s) Teste: apertar os olhos; se ainda der para saber quem é quem, está pronto. **Ver no vídeo aos 04:41** (como ficaram o herói e o campeão).
- [04:58](https://www.youtube.com/watch?v=QMrpIFGF_60&t=298s) No pedido, uma linha por personagem: papel na história, roupa e cores. [05:03](https://www.youtube.com/watch?v=QMrpIFGF_60&t=303s) Se tiver um desenho seu, mandar a imagem junto.
- [08:21](https://www.youtube.com/watch?v=QMrpIFGF_60&t=501s) "Crie os seus personagens. Não copie o boneco de outro canal."

## 2. Narração antes do vídeo e sincronia

- [05:05](https://www.youtube.com/watch?v=QMrpIFGF_60&t=305s) "Ela vem antes da imagem. Muita gente faz ao contrário e se dá mal."
- [05:13](https://www.youtube.com/watch?v=QMrpIFGF_60&t=313s) Exemplo: aos 3,5 segundos o narrador fala "balão" e o balão infla nesse instante. Se a voz mudar depois, a piada se perde.
- [05:20](https://www.youtube.com/watch?v=QMrpIFGF_60&t=320s) Gerar ou gravar a voz e **pedir o tempo de cada palavra** (quando começa e termina).
- [05:27](https://www.youtube.com/watch?v=QMrpIFGF_60&t=327s) A voz pode ser paga ou grátis; a do teste foi grátis. **Ele não diz qual.**
- [05:29](https://www.youtube.com/watch?v=QMrpIFGF_60&t=329s) "Conferiu? Trancou. Daqui pra frente a imagem obedece a voz."

## 3. A cena mais difícil primeiro

- [05:34](https://www.youtube.com/watch?v=QMrpIFGF_60&t=334s) "Não peça o filme inteiro, peça o plano mais difícil." No caso: a avalanche, 7 segundos sem corte.
- [05:49](https://www.youtube.com/watch?v=QMrpIFGF_60&t=349s) Escrever um **plano de câmera** com três coisas: onde começa, quem ela segue e onde deve estar em cada palavra.
- [05:56](https://www.youtube.com/watch?v=QMrpIFGF_60&t=356s) Exemplo: em "pulou" a câmera está embaixo dele; em "caiu" bate no chão junto; em "quebrou" mostra a montanha abrindo ao fundo. **Ver no vídeo aos 05:51** (o plano escrito).
- [06:05](https://www.youtube.com/watch?v=QMrpIFGF_60&t=365s) Pedir só esse trecho em rascunho e olhar. [06:09](https://www.youtube.com/watch?v=QMrpIFGF_60&t=369s) Segundo ele, o minuto inteiro em rascunho levou 3 minutos e meio de máquina (na dele).

## 4. Revisar

- [06:16](https://www.youtube.com/watch?v=QMrpIFGF_60&t=376s) Não confiar só no vídeo rodando. Pedir **uma folha com um quadro por segundo**.
- [06:20](https://www.youtube.com/watch?v=QMrpIFGF_60&t=380s) Perguntar: "onde a imagem para de acompanhar a história?"
- [06:26](https://www.youtube.com/watch?v=QMrpIFGF_60&t=386s) Erros do primeiro rascunho dele: abertura quase só céu; campeão fora da tela na hora da montanha quebrar; castanha atravessando a tampa. **Ver no vídeo aos 06:18**.
- [06:35](https://www.youtube.com/watch?v=QMrpIFGF_60&t=395s) "O truque mais importante": **dar um número**.

| Em vez de | Pedir |
|---|---|
| "A cabeça está larga" | Medir a largura contra a altura ([06:42](https://www.youtube.com/watch?v=QMrpIFGF_60&t=402s)) |
| "A luz está fraca" | Borda 20% mais clara que a bochecha ([06:44](https://www.youtube.com/watch?v=QMrpIFGF_60&t=404s)) |
| "O pé está escorregando" | Escorregar menos de 2 pixels ([06:49](https://www.youtube.com/watch?v=QMrpIFGF_60&t=409s)) |

[06:52](https://www.youtube.com/watch?v=QMrpIFGF_60&t=412s) "Quando a inteligência artificial consegue medir o erro, ela consegue consertar."

## Movimento

- [06:55](https://www.youtube.com/watch?v=QMrpIFGF_60&t=415s) Para muitas peças (260 castanhas), a IA escreveu uma **simulação** em vez de desenhar uma por uma.
- [07:04](https://www.youtube.com/watch?v=QMrpIFGF_60&t=424s) Só o que importa para a história tem hora marcada: a castanha grande sobe na palavra "sobe".

## Som, legenda e versão final

- [07:28](https://www.youtube.com/watch?v=QMrpIFGF_60&t=448s) Os efeitos também saem do código: estouro do balão, tombo, ronco da avalanche. Cada um com tempo marcado. **Ouvir no vídeo aos 07:31**.
- [07:38](https://www.youtube.com/watch?v=QMrpIFGF_60&t=458s) A legenda usa os mesmos tempos da voz, palavra por palavra.
- [07:44](https://www.youtube.com/watch?v=QMrpIFGF_60&t=464s) "Rascunho primeiro, final por último."

## Custo e reaproveitamento

- [07:54](https://www.youtube.com/watch?v=QMrpIFGF_60&t=474s) Motor grátis, voz do teste grátis, imagem gerada na placa dele. O gasto é o plano do Claude, "bem mais do que numa conversa normal".
- [08:08](https://www.youtube.com/watch?v=QMrpIFGF_60&t=488s) Testar pequeno e olhar o medidor de uso antes de pedir o resto.
- [08:14](https://www.youtube.com/watch?v=QMrpIFGF_60&t=494s) O segundo vídeo aproveita cenário e personagens do primeiro.

## O que ele **não** ensina

Música, cortes e transições, ritmo (além das 8 batidas), imagens reais da internet, formato vertical e como descobrir nichos. Sobre texto na tela, só a legenda. Nesses pontos o vídeo não ajuda.

## Ver no vídeo

| Tempo | O que olhar |
|---|---|
| [01:03](https://www.youtube.com/watch?v=QMrpIFGF_60&t=63s) a [02:06](https://www.youtube.com/watch?v=QMrpIFGF_60&t=126s) | Demonstrações e comparações |
| [03:09](https://www.youtube.com/watch?v=QMrpIFGF_60&t=189s) | A conferência do computador, linha por linha |
| [04:21](https://www.youtube.com/watch?v=QMrpIFGF_60&t=261s) | **O pedido pronto da história** (o mais útil para copiar a ideia) |
| [04:41](https://www.youtube.com/watch?v=QMrpIFGF_60&t=281s) | Desenho dos personagens |
| [05:51](https://www.youtube.com/watch?v=QMrpIFGF_60&t=351s) | O plano de câmera |
| [06:18](https://www.youtube.com/watch?v=QMrpIFGF_60&t=378s) | A folha de quadros e os erros |
| [08:26](https://www.youtube.com/watch?v=QMrpIFGF_60&t=506s) | Os shorts prontos: ritmo, legenda, enquadramento e música, se houver |

## Ferramentas e links citados

Os links são os da descrição do vídeo. **Não os abri nem conferi.**

| Item | Custo ou aviso |
|---|---|
| [NoCodeHack Animation Engine](https://github.com/nocodehack/animation-engine) | Grátis; o autor diz que a licença é Apache 2.0 |
| [Claude Code](https://claude.com/product/claude-code) | **Pago** (plano do Claude); animação gasta bastante |
| Claude Opus 5.6 ([anúncio](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6)) | Incluído no plano; os números de desempenho são do fabricante |
| Python e placa de vídeo | Python é grátis |
| Blender ([01:16](https://www.youtube.com/watch?v=QMrpIFGF_60&t=76s) e descrição) | Grátis; usado em demonstrações e na edição do vídeo dele. Os shorts, segundo ele, são só código |
| Skill "animacao-em-codigo" | **Isca de engajamento:** prometida só se bater 500 curtidas, 100 comentários e 100 compartilhamentos. Não temos acesso a ela |
| [Jogo de surfe](https://x.com/Leo_Elory/status/2135137966590984366), [voo do pássaro](https://x.com/dfeinition/status/2135103027962908938) | Exemplos de terceiros |
| Fatos dos shorts: [balão de avalanche](https://www.scientificamerican.com/article/survive-an-avalanche-skier-air-bag), [estudo](https://pubmed.ncbi.nlm.nih.gov/24909367/), [fogo de escape](https://en.wikipedia.org/wiki/Escape_fire), [avião e Wald](https://en.wikipedia.org/wiki/Survivorship_bias) | Fontes para conferir os fatos |
| "Até o dobro de uso até 3 de janeiro" ([08:04](https://www.youtube.com/watch?v=QMrpIFGF_60&t=484s)) | Promoção citada por ele; conferir na sua conta |

Não vi anúncio de patrocinador na fala nem na descrição.

## Dica → nosso gerador → já está na proposta?

"Onde entra" é sugestão minha **[Dedução]**. Comparei com [PROPOSTA.md](../PROPOSTA.md) e [04-busca-de-nichos.md](04-busca-de-nichos.md). Nenhum dos dois foi alterado.

| Dica | Como entra no nosso | Já está? |
|---|---|---|
| Voz antes da imagem | Regra fixa | **Sim** (proposta, seção 2) |
| Tempo de cada palavra | Cenas presas a palavras, não a segundos digitados | **Em parte:** há os tempos (seções 3 e 8); o vínculo cena–palavra precisa ficar explícito |
| Travar a voz aprovada | Botão "voz aprovada"; mudar fala refaz o que depende dela | **Em parte:** refazer está; a trava não |
| Começar por fato verdadeiro | Ideia só passa com fato e fonte | **Em parte** (nichos pede fontes) |
| 8 batidas | Um dos vários formatos de roteiro | **Não** |
| Parar para ler a história | Aprovação do roteiro | **Sim** |
| Ficha simples de personagem | Papel, roupa, cores e desenho opcional; teste de tela pequena | **Em parte:** há elenco (etapa 6), voltado a voz e boca |
| Cena mais difícil primeiro | No modo automático, testar a cena crítica antes das outras | **Não** (há só o teste de 30 s do programa) |
| Plano de câmera por palavra | Campo em cada cena: começo, quem segue, posição por palavra | **Não** |
| Folha de um quadro por segundo | Ferramenta MCP "folha de quadros"; a IA revisa sozinha | **Em parte** (`quadro_ver`, `video_verificar`) |
| Corrigir com medidas | Checagens numéricas: texto cortado, tamanho na tela, contraste, pé escorregando | **Em parte** |
| Simulação para muitas peças | Molde de partículas, com resultado sempre igual | **Não** |
| Efeitos com tempo marcado | Efeito preso à palavra | **Em parte** (etapa 5) |
| Legenda com os tempos da voz | Igual | **Sim** |
| Rascunho antes do final | Botões "rascunho" e "final" | **Em parte** (há prévias) |
| Reaproveitar cenário e elenco | Biblioteca do canal | **Em parte** |
| Medidor de gasto da IA | Avisar antes de tarefa pesada | **Não:** o custo da proposta cobre voz e música |
| Conferir qual placa está em uso | Checagem na primeira abertura | **Não** |
| Última frase volta ao começo | Opção no formato de roteiro | **Não** |

**O que mais muda no nosso [Dedução]:** (1) cena presa à palavra, com plano de câmera; (2) revisão automática por folha de quadros e medidas; (3) testar a cena difícil antes de gastar no resto. A proposta ainda descreve o HyperFrames como base e não cita o motor deste vídeo; como o Rafael já autorizou testar esse motor, a escolha da base precisa ser revista depois do teste.

## O que não seguir

| O quê | Motivo |
|---|---|
| Usar as 8 batidas em todo vídeo | Molde repetido pode perder a monetização no YouTube (relatório de nichos, seção 7). Variar |
| Trocar favor por curtidas e compartilhamentos | Pode esbarrar nas regras de engajamento do YouTube (não conferi) e não ajuda o produto |
| Prometer "sem saber programar" como se fosse um clique | Ele mesmo diz que não é ([08:19](https://www.youtube.com/watch?v=QMrpIFGF_60&t=499s)) |
| Tratar os números do modelo como prova | São do fabricante, repetidos no vídeo; não testei |
| Esperar os mesmos tempos de máquina | A placa dele (RTX 4050) é diferente da nossa (GTX 1060) |
| Usar "a voz grátis" sem saber qual é | Sem nome, não há como conferir a licença |
| Copiar histórias, personagens ou a arte dele e dos jogos mostrados | Risco de direitos e conteúdo não original |
| Publicar "fatos" sem conferir | Os shorts misturam fato e ficção (ele avisa que a cena do general é inventada). O do fósforo é perigoso de imitar: ele avisa para não tentar |

O vídeo **não promete ganho em dinheiro**.
