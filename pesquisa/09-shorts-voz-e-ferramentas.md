# 9. Dois shorts: ferramentas, dicas e jeito de contar

Feito em 22/12/2026. **[Medido]** saiu de teste ou contagem nossa. **[Dedução]** é conclusão nossa. **Ninguém aqui ouviu o áudio:** o texto vem da legenda automática do YouTube e as imagens, de quadros da página.

## Os vídeos

| | A | B |
|---|---|---|
| Título | Claude Not Giving Pro-Level Edits? Give It These 5 Tools | The Burglar Who Only Moved Furniture |
| Canal | UsmanWithAi | Ricks Clips |
| Data e duração | 12/12/2026, 1:55 | 20/10/2026, 0:58 |
| Link | <https://www.youtube.com/shorts/UrZHGETINlM> | <https://www.youtube.com/shorts/nzbkkEZFM8g> |

- **Comentário fixado do autor:** não apareceu nenhum, em nenhum dos dois.
- **Voz usada:** B não diz (a descrição é só o título). A indica o Kokoro para narração, mas não diz se é a voz do próprio vídeo.
- **Descrição de A:** repete a lista abaixo, o comando de instalação, o pedido para analisar uma referência e as três dicas. Diz que é preciso ter Claude Pro e o app de computador.
- **Propaganda e promessa sem prova em A:** não vi link de afiliado. "Edição profissional", "o Claude instala tudo" e "segue o arquivo toda vez" são afirmações sem prova. Pede inscrição e comentário.

## Ferramentas (vídeo A)

Todas aparecem **faladas, escritas na tela e na descrição**. Os endereços são os oficiais, conferidos no GitHub; nenhum é cópia.

| Tempo | Ferramenta | Para quê | Preço e licença | Situação aqui | Decisão |
|---|---|---|---|---|---|
| 0:18 | Claude Pro e app | A IA que monta | [US$ 20 por mês](https://claude.com/pricing) | Já usamos o Claude Code | Já temos |
| 0:25 | [FFmpeg](https://ffmpeg.org/legal.html) | Cortar, juntar, exportar | Grátis; LGPL, e GPL na versão desta máquina | Instalado | Já temos |
| 0:30 | [Node.js](https://github.com/nodejs/node) | Base das outras | Grátis; MIT | Instalado | Já temos |
| 0:34 | [HyperFrames](https://github.com/heygen-com/hyperframes) 0.10.63 | Cenas em HTML | Grátis; Apache 2.0 | Em teste, é a versão mais nova | Já temos |
| 0:40 | [Three.js](https://github.com/mrdoob/three.js) 0.188.0 | 3D com câmera | Grátis; MIT | Testado agora | **Adotar** para cenas que pedem profundidade |
| 0:44 | [Whisper](https://github.com/openai/whisper), via [faster-whisper](https://github.com/SYSTRAN/faster-whisper) 1.2.1 | Tempo de cada palavra | Grátis; código MIT, modelo `small` MIT | Testado agora | **Adotar como segundo conferidor**; o Parakeet continua o principal |
| 0:52 | [Kokoro](https://github.com/hexgrad/kokoro) | Narração local | Grátis; código e [modelo](https://huggingface.co/hexgrad/Kokoro-82M) Apache 2.0; 3 vozes em português do Brasil | Instalado | Já temos; você achou a voz robótica |
| 0:57 | [yt-dlp](https://github.com/yt-dlp/yt-dlp) 2026.12.12 | Estudar vídeo de referência | Grátis; Unlicense | Testado só com legenda e comentários | **Adotar com limite** |

Todas rodam neste computador sem precisar da placa de vídeo, podem ser usadas comercialmente dentro das licenças acima e são controladas por comando (o nosso MCP pode chamá-las). Em português: Whisper e Kokoro atendem; nas outras o idioma não importa.

**Claude Pro** é a única paga e com conta. **Vozes novas:** nenhum dos vídeos traz candidata além do Kokoro. A escolha de voz segue na [pesquisa 10](10-prompts-de-voz.md).

### O que ficou de fora, e por quê

| Item | Motivo | Ganho e custo | Alternativa grátis |
|---|---|---|---|
| Receitas oficiais "refazer este vídeo" (`reverse-any-video`) e "no estilo de" (`style-sampling`) | Pagas e com conta; enviam aviso de uso; a primeira refaz as pessoas num serviço externo | Copiaria um estilo quase pronto; [US$ 25 por mês](https://help.heygen.com/en/articles/19016846-hyperframes-plans-pricing-and-credits) | O guia grátis do HyperFrames ("a partir de uma referência") e o nosso arquivo de estilo |
| Baixar vídeo de terceiros com yt-dlp | Os [termos do YouTube](https://www.youtube.com/t/terms) não permitem sem autorização | Ver todos os quadros | Legenda, comentários e quadros na própria página |
| Instalação "global" mostrada na tela | Mexe no computador inteiro | Nenhum | Instalar dentro do projeto, com versão fixa |

## Testes [Medido]

Tudo em `teste-ferramentas`, fora do GitHub, sobre uma cópia da história do trovão. Pasta com 2,6 GB (limite 3 GB). Nada global, sem conta e sem gasto. Antes de instalar conferi origem, licença e se havia comando automático de instalação (não havia). **Não** li o código inteiro das bibliotecas.

### Three.js: antes e depois

Em cima, como estava; embaixo, com ar quente e ondas em 3D.

![Seis quadros antes e seis depois](09-imagens/3d-antes-depois.jpg)

- **Melhorou:** o ar esquentando agora aparece (pontos que mudam de azul para laranja e giram), as ondas têm profundidade, a câmera se mexe e a explosão continua presa à palavra "explode". As ondas não cobrem mais o número.
- **Limite:** o ganho é discreto em foto parada; os pontos são finos para tela de celular. Só vi quadros, não o movimento.
- **Aviso:** a verificação do HyperFrames **reprova** esta cópia com dois alertas sobre funções de relógio que estão dentro da própria biblioteca. O original passa. Os mesmos quadros repetidos saíram iguais ou quase iguais (PSNR de 43 dB para cima). Resolver antes de usar em vídeo de verdade.
- É visual novo: **precisa do seu OK** antes de virar padrão.

### Whisper

Narração de 21 segundos em português, comparada com os tempos que já tínhamos conferido no desenho do som.

| Modelo | Pontos a até 0,1 s | Erro típico por palavra | Tempo de processamento |
|---|---|---|---|
| `small` | **14 de 16** | 0,07 s | 40 s |
| `medium` | 5 de 17 | 0,085 s | 276 s |

- Usar o `small`. O maior não compensa.
- Ele escreve "28" onde o roteiro diz "vinte e oito". A legenda continua vindo **do roteiro**.
- Os tempos de comparação partiram do Parakeet, então o teste favorece o Parakeet. Não prova qual dos dois é melhor.

### yt-dlp

Trouxe título, data, comentários e legenda do vídeo A sem baixar vídeo nem áudio. No B, o YouTube recusou a legenda por excesso de pedidos; não insisti. Não liguei a opção que baixa código extra da internet.

### Referência lado a lado

O HyperFrames que já temos gera o par "nosso | referência" no mesmo instante (`snapshot --against`). Testado com a animação do sino: funciona, de graça.

## Dicas e regras para o gerador

| Dica do vídeo A | Onde apareceu | Avaliação |
|---|---|---|
| Dar ferramentas certas, não só "faça um vídeo" (0:08 a 0:17) | fala, tela, descrição | Já temos o caminho em etapas |
| Instalar e conferir as versões (1:05) | fala, tela, descrição | Útil; dentro do projeto |
| Dar um vídeo de referência e analisar quadro a quadro (1:17) | fala, tela, descrição | Útil |
| Transformar o estilo num arquivo de instruções (1:28) | fala, tela, descrição | Útil |
| Regras de estilo do exemplo: palavra principal no centro, cor de destaque fixa, cortar na batida e nunca no meio da palavra, logo por 2 s ou mais, sem zoom em foto (1:30) | só tela | Cortar sem partir palavra é útil; as demais são gosto do autor |
| Testar 10 segundos primeiro (1:36) | fala, tela, descrição | Útil |
| Consertar uma coisa por vez (1:40) | fala, tela, descrição | Útil |
| Comparar lado a lado com a referência (1:42) | fala, tela, descrição | Útil |

Regras prontas para a PROPOSTA.md:

1. **Versões fixas:** toda ferramenta é instalada dentro do projeto com número de versão; o programa confere antes de rodar.
2. **Referência vira ficha:** antes de imitar um estilo, anotar duração dos planos, entradas de texto, cores e fontes, separando medido de deduzido. Nunca copiar conteúdo, rosto, voz ou marca.
3. **Um estilo, um arquivo:** cada estilo tem um arquivo de regras que a IA lê antes de montar.
4. **Rascunho de 10 segundos** aprovado antes do resto.
5. **Uma correção por rodada**, com quadro antes e depois.
6. **Lado a lado:** com referência, a revisão mostra os pares no mesmo instante.
7. **Corte nunca no meio de uma palavra.**
8. **Dois ouvidos:** quando o Whisper e o Parakeet discordarem em mais de 0,1 s num ponto de animação, conferir no desenho do som.
9. **Legenda do roteiro**, nunca da transcrição.
10. **Vídeo de terceiros:** só legenda, dados e quadros; baixar apenas vídeo próprio ou autorizado.

## Jeito de contar: A e B

| [Medido pela legenda] | A | B |
|---|---|---|
| Palavras por minuto | 162 | **247** |
| Frases | 39, média de 8 palavras | 13, média de 18 |
| Intervalos acima de 0,8 s entre o começo de duas palavras | 28 | 0 |
| Legenda na tela | palavra destacada | uma ou poucas palavras, no centro |

| [Visto nos quadros; contagem aproximada] | A | B |
|---|---|---|
| Troca de assunto ou plano | cerca de 15 blocos (um a cada 7 s), com animação dentro | cerca de 27 planos (um a cada 2 s), câmera quase sempre em movimento |
| Abertura | pergunta sobre um problema de quem assiste | fato absurdo já na primeira frase |
| Viradas | lista numerada | 0:15 o policial ri; 0:30 a filha ouve; 0:39 o sofá anda com o pai em cima; 0:47 vende a casa; 0:51 era o antigo dono |
| Fim | pede comentário | revelação e acabou |

**[Dedução]** B prende por história: fala corrida, sem respiro, cada frase piora a situação e a resposta só vem no fim. A é aula em lista. Para as nossas histórias, B é o modelo de ritmo (em inglês; os números não valem direto para o português). Não propomos imitar a voz de ninguém.

## Onde instalar no projeto (proposta)

- `three` e `faster-whisper`: dependências do programa, com versão fixa, quando o código entrar.
- Arquivo de estilo em `.claude/skills/estilo-de-video/` dentro do projeto, escrito por nós com as regras acima. Ainda não foi criado nem testado como skill.
- Guia grátis do HyperFrames: copiar a pasta `skills/hyperframes` da versão 0.10.63 para o projeto, **sem** o aviso de uso que ela manda enviar e com a telemetria desligada.

## Cinco ações, por ordem de impacto

1. Escrever roteiro no ritmo de B: fato absurdo na abertura, uma virada a cada 8 a 10 segundos, revelação no fim.
2. Colocar as 10 regras na PROPOSTA.md.
3. Testar 10 segundos da história com um plano novo a cada 2 ou 3 segundos.
4. Ligar o Whisper `small` como segundo conferidor dos tempos.
5. Você decidir sobre a cena 3D; se gostar, resolver o alerta da verificação.
