# Proposta: gerador e editor de vídeo controlado por IA

Atualizada em 22/12/2026. **[Fato]** conferido na fonte ou nesta máquina. **[Dedução]** proposta ou conclusão nossa. **[NC]** não confirmado.

## 1. O que vamos fazer

Você dá um tema; o programa escreve o roteiro, grava a voz, monta as cenas, põe imagens, falas, efeitos, música e legendas, e entrega o MP4.

- **Mais simples e mais automático que o PANDORA Studio.** Poucas telas; o automático é o padrão.
- **A IA ajuda em todo lugar.** O que se faz na tela também se pede conversando.
- **Editor visual**, para cortar e ajustar quando você quiser.
- **Nenhuma função bloqueada.**
- **Uso próprio**, talvez passando depois para um amigo.

O PANDORA é só inspiração: código, textos, telas e arte dele não entram.

## 2. Como um vídeo é feito

A voz vem antes da imagem.

1. **Tema.** Você diz o assunto, ou usa o fluxo para postar (seção 5).
2. **Roteiro.** A IA escreve as falas, divididas em cenas. Há vários formatos de história, para não repetir um molde.
3. **Voz.** Você ouve, aprova, e ela fica travada. Mudar uma fala refaz o que depende dela.
4. **Tempos.** O programa mede o instante de cada palavra no áudio final.
5. **Cenas e efeitos**, presos a palavras ("o sino toca em *sino*"), não a segundos digitados.
6. **Som:** efeitos e música, sem encobrir a fala.
7. **Legenda**, com o texto aprovado e os tempos medidos.
8. **Rascunho.** Você vê e ouve, e corrige pela tela ou por conversa.
9. **MP4 final**, só depois do seu OK.

No automático, o programa avança sozinho e para na voz, no rascunho e antes de qualquer gasto. A primeira versão **não publica** em rede social.

### Como a IA trabalha as cenas

- **A cena mais difícil primeiro**, em rascunho, antes das outras.
- **Plano de câmera por palavra:** onde começa, quem segue e onde está em cada palavra importante.
- **Folha de um quadro por segundo**, para a IA revisar o vídeo inteiro.
- **Correção com medidas** (texto cortado, tamanho na tela, contraste), em vez de "melhora aí".
- **Rascunho antes do final.**

## 3. As peças

| Peça | Escolha | Situação |
|---|---|---|
| Base: cenas em HTML, linha do tempo e MP4 | [HyperFrames](https://github.com/heygen-com/hyperframes) | **Depende do teste de 30 segundos**, em andamento |
| Estilo desenho animado 3D | [animation-engine](pesquisa/07-animation-engine.md), um dos estilos de cena | Testado sozinho; você gostou do estilo |
| Voz e tempos das palavras | Kokoro e Parakeet, no computador | Em teste |
| Controle por IA | MCP local nosso | A construir |
| Tela | Uma entrada simples nossa, com o editor do HyperFrames para o ajuste fino **[Dedução]** | A construir; visual novo passa por você |
| Imagens reais | [Wikimedia Commons, Openverse e Pexels](pesquisa/06-imagens-reais.md) primeiro | A construir |

- O animation-engine entrega um **bloco de vídeo sem legenda, voz ou música**. O bloco pode ser movido e cortado; mudar o personagem exige refazê-lo. **A junção com o HyperFrames ainda não foi provada.**
- Ele só faz vídeo em pé, a 30 quadros; o deitado depende de adaptação nossa **[Fato]**.
- Se o HyperFrames reprovar no teste, o plano B é o [WeftCut](https://github.com/WeftCut/WeftCut).
- O vídeo continua editável até o fim; o MP4 é a cópia exportada.

### Onde cada informação mora **[Dedução]**

| Informação | Onde |
|---|---|
| O que aparece e quando | `index.html` e uma cena por arquivo |
| O que é falado e por quem | `roteiro.json` |
| Instante de cada palavra | `tempos/`, medido do áudio; não se edita à mão |
| Origem e licença de cada mídia | `licencas.json`; sem licença, não exporta |

Toda mudança da IA informa a versão que leu; se você mudou depois, ela é recusada e relida. Há histórico e desfazer.

## 4. Exemplo oficial

**"O sino da padaria"** é a história usada nos testes e na demonstração. Ela permite comparar resultados de uma versão para outra.

## 5. Fluxo para postar

Quando formos fazer algo para publicar, usamos este caminho para achar o nicho e montar uma história com **potencial** de se espalhar. Ninguém pode prometer que um vídeo viraliza: cada ideia diz em que evidência se apoia.

1. **Nicho com evidências:** links e datas, pelas fontes e regras da [pesquisa de nichos](pesquisa/04-busca-de-nichos.md).
2. **Cinco ideias**, cada uma com um fato verdadeiro e a fonte.
3. **Gancho** dos primeiros segundos.
4. **Três versões de abertura.**
5. **Estrutura** com tensão e virada.
6. **Título e miniatura** coerentes com o conteúdo.
7. **Revisão crítica:** onde a pessoa abandonaria o vídeo, e por quê. É opinião da IA, não medida.
8. **Sua aprovação.**
9. **Produção**, pelos passos da seção 2.
10. **Aprendizado** depois de publicar, com os números do próprio canal.

Sem gancho enganoso, sem copiar história alheia e sem molde repetido: vídeo feito em molde [não monetiza no YouTube](https://support.google.com/youtube/answer/1311392?hl=en).

Sobre os dados do YouTube: sem autorização dele, o programa não cria nota, não soma canais e guarda dados alheios por no máximo 30 dias ([políticas](https://developers.google.com/youtube/terms/developer-policies)). Até isso ser esclarecido, esses dados aparecem crus na tela e não vão para a IA.

## 6. Licenças e segurança

Não é parecer jurídico.

| Item | Só para você | Ao passar para um amigo |
|---|---|---|
| HyperFrames e animation-engine (Apache 2.0) | Livre | Manter os avisos de licença |
| GSAP (animações, usada pelo editor) | Gratuita | [Proíbe certos editores visuais](https://gsap.com/standard-license); se o nosso se encaixa é **[NC]**. Resolver antes |
| FFmpeg desta máquina (inclui partes GPL) | Livre | Entregar uma cópia traz obrigações; o mais simples é o amigo instalar o dele **[Dedução]** |
| Peça da voz Kokoro (phonemizer, GPL 3) | Sem problema **[Dedução]** | Mesma revisão do FFmpeg |
| Chaves e contas (Pexels, voz paga) | As suas | Cada um usa as próprias |

- Vozes, músicas e imagens: conferir uma a uma e guardar o crédito. Não clonar voz de pessoa real sem consentimento.
- Cena feita por IA é código: só abrir projetos nossos, sem recursos da internet. O MCP funciona só neste computador; apagar, gastar, enviar ou publicar pede confirmação.

## 7. Ordem de construção

A lista viva está nas [tarefas do GitHub](https://github.com/rafaelfwiermann/gerador-video-ia/issues). Cada uma só começa quando as que ela depende têm prova.

**Primeira versão usável** (marco no GitHub):

| Ordem | Tarefa | Depende de |
|---|---|---|
| 1 | [#7 Teste de 30 segundos](https://github.com/rafaelfwiermann/gerador-video-ia/issues/7) | |
| 2 | [#19 Juntar os dois motores](https://github.com/rafaelfwiermann/gerador-video-ia/issues/19) | #7 |
| 3 | [#10 MCP mínimo](https://github.com/rafaelfwiermann/gerador-video-ia/issues/10) | #7 |
| 4 | [#11 Voz, tempos e legenda](https://github.com/rafaelfwiermann/gerador-video-ia/issues/11) | #10 |
| 5 | [#12 Imagens reais](https://github.com/rafaelfwiermann/gerador-video-ia/issues/12) | #10 |
| 6 | [#13 Versões e desfazer](https://github.com/rafaelfwiermann/gerador-video-ia/issues/13) | #10 |
| 7 | [#9 Tela e editor visual](https://github.com/rafaelfwiermann/gerador-video-ia/issues/9) | #10, #11, #13 |
| 8 | [#14 Música e efeitos](https://github.com/rafaelfwiermann/gerador-video-ia/issues/14) | #11 |

**Depois:** [#17 tudo por IA](https://github.com/rafaelfwiermann/gerador-video-ia/issues/17), [#16 busca de nichos](https://github.com/rafaelfwiermann/gerador-video-ia/issues/16), [#20 fluxo para postar](https://github.com/rafaelfwiermann/gerador-video-ia/issues/20) e [#15 personagens](https://github.com/rafaelfwiermann/gerador-video-ia/issues/15). Enquanto #16 e #20 não existem no programa, o fluxo para postar pode ser feito conversando com a IA.

## 8. O que falta decidir ou provar

**Decisões suas, quando chegar a hora:**

- A voz grátis agrada, ou vale testar uma paga (com limite de gasto)?
- Criar a chave gratuita do Pexels, e depois a do YouTube?
- Personagens e nichos ficam mesmo depois da primeira versão?

**A provar:** o HyperFrames nesta máquina; a junção dos dois motores; a qualidade da voz e da legenda em português; a edição sua e da IA ao mesmo tempo; vozes de personagens numa placa de 6 GB.

## Fontes

[HTML para MP4](pesquisa/01-html-para-mp4.md), [editor e MCP](pesquisa/02-editor-e-mcp.md), [áudio e legendas](pesquisa/03-audio-e-legendas.md), [nichos](pesquisa/04-busca-de-nichos.md), [PANDORA](pesquisa/05-referencia-pandora.md), [imagens reais](pesquisa/06-imagens-reais.md), [animation-engine](pesquisa/07-animation-engine.md) e [vídeo estudado](pesquisa/08-video-fluxo-e-montagem.md). Os relatórios retratam o dia em que foram escritos; onde divergirem, vale esta proposta.
