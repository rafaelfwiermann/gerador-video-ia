# Proposta: gerador e editor de vídeo controlado por IA

**PROVISÓRIA.** Escrita em 22/12/2026. Já considera a primeira análise do projeto de referência (PANDORA Studio), mas depende das decisões do Rafael e do teste real. Nada foi instalado, testado ou pago.

Marcas usadas: **[Fato]** conferido na fonte ou nesta máquina. **[Dedução]** conclusão ou proposta minha. **[NC]** não confirmado. Um "**[Pesquisa]**" indica fato que veio dos relatórios da pasta `pesquisa` e que eu não reabri na fonte.

## 1. Resumo

1. Você conversa com a IA; ela escreve o roteiro, monta as cenas, põe voz e legenda, e mostra o resultado.
2. Você pode ajustar tudo à mão numa tela com linha do tempo. A IA e você mexem no mesmo projeto.
3. O vídeo continua editável até o fim. O MP4 é gerado só na hora de exportar. **Isso muda sua ideia original e depende do seu OK.**
4. A base sugerida é o HyperFrames: gratuito, permite uso comercial e já tem editor, corte, voz, legenda e exportação.
5. Nós construímos o que falta: o controle completo por IA (MCP), a ligação entre as partes e a busca de nichos. O PANDORA serve de inspiração, sem copiar código ou arte.
6. Seu computador deve dar conta de vídeos em 1080p com voz e legendas grátis. Falta provar com um teste.
7. A placa de vídeo é antiga e tem 6 GB: criar vozes de personagens de graça nela é incerto.
8. A busca de nichos mostra evidências com link. Nota automática com dados do YouTube, só se ele autorizar.
9. O primeiro passo é um vídeo real de 30 segundos, com regra clara de aprovado ou reprovado.
10. Esse teste baixa cerca de 1,3 GB, não custa nada e não exige criar conta.

## 2. Como a pessoa usa

1. **Escolher o tema.** Você diz um assunto ou pede ideias. O programa reúne evidências com link; a IA sugere ideias.
2. **Aprovar a ideia.** Nada segue sem o seu sim.
3. **Aprovar o roteiro.** A IA escreve as falas, divididas em cenas. Você corrige em texto.
4. **Ouvir a voz.** A IA gera cada fala e mede a duração real dela.
5. **Ver as cenas.** A IA cria textos, desenhos e animações já no tempo da fala, olha imagens do resultado e corrige erros. Ela parte de moldes editáveis ou cria uma cena livre.
6. **Editar.** Você corta, move e troca texto na tela, ou pede: "encurte a abertura", "baixe a música".
7. **Acrescentar som.** Efeitos, música e falas de personagens, com origem e licença anotadas.
8. **Exportar.** O programa verifica o projeto e gera o MP4. Você assiste antes de publicar.

Você escolhe entre **passo a passo**, com aprovação em cada etapa, e **automático**, que só para na ideia, no roteiro e antes de qualquer gasto. A primeira versão entrega um arquivo pronto. Ela **não publica** em rede social.

## 3. As partes e como conversam

```
        Você                         IA (Claude Code ou outra)
          |                                    |
   Editor na tela                        Nosso MCP
   (HyperFrames)                (ferramentas com nome e limite)
          |                                    |
          +-------------> PASTA DO PROJETO <---+
                   index.html + cenas = o vídeo
                                |
              +-----------------+------------------+
              |                 |                  |
         verificar         ver quadros        gerar o MP4
```

A busca de nichos fica separada e entrega ao gerador só a ideia aprovada.

### Quem manda em cada informação [Dedução]

| Informação | Onde mora | Quem pode mudar |
|---|---|---|
| **O que aparece e quando** | `index.html` e as cenas | Você no editor; a IA pelo MCP |
| **O que é falado** e por qual voz | `roteiro.json`, sem horários do vídeo | Você e a IA |
| Duração da fala e instante de cada palavra **dentro do áudio** | `tempos/*.json`, medidos do áudio | Só o programa; refeito quando a fala muda |
| Origem e licença de cada mídia | `licencas.json` | O programa, ao importar |
| Prévias, MP4 e legendas exportadas | `previas/` e `exportados/` | Ninguém edita; são cópias geradas |

Isso resolve a principal diferença entre os relatórios. O 02 diz que o HTML manda; o 03 pede que o HTML leia os tempos de outro arquivo. **O HTML manda.** O arquivo de tempos informa só "esta fala dura 4,2 s"; nossa ferramenta usa isso para propor a mudança e, se aceita, **grava** o tempo no HTML.

Há também um motivo técnico: o HyperFrames lê a duração total antes de rodar os programas da página, então ela [precisa estar escrita no HTML](https://github.com/heygen-com/hyperframes/blob/main/docs/reference/html-schema.mdx) **[Fato]**.

**E o "vídeo em um único .html"?** O roteiro visual cabe em um `index.html`, mas fotos, vozes e vídeos ficam ao lado, em pastas. O programa [recusa HTML acima de 16 MB](https://github.com/heygen-com/hyperframes/blob/main/docs/guides/rendering.mdx) **[Fato]**. Cenas longas ficam em arquivos próprios para uma mudança não estragar as outras.

### MP4 antes ou depois do editor?

| | MP4 antes do editor (ideia original) | MP4 só no fim (sugestão) |
|---|---|---|
| Trocar uma palavra ou cor | Refaz a cena e importa de novo | Muda direto |
| A IA entende o que está na tela | Só vê imagem pronta | Vê cada elemento |
| Qualidade | Pode comprimir duas vezes | Comprime uma vez |
| Vantagem | Funciona em qualquer editor; prévia leve | Tudo continua editável |

O PANDORA grava cada cena em MP4 antes de editar. Funciona para cortes, mas trocar o texto de um cartão exige gravar a cena de novo **[Pesquisa]**.

**Meio-termo sugerido:** guardar uma cópia MP4 escondida de cada cena, só para a prévia ficar leve. Ela é refeita quando a cena muda e nunca vira o original.

**Decisão pendente do Rafael.** Se escolher a ideia original, o plano muda para um editor como WeftCut ou CutVoke. Exportar um MP4 para outro editor continua possível nos dois casos.

## 4. O que vem pronto e o que será construído

### Conferido na fonte do HyperFrames, versão 0.10.63

| Ponto | Resultado |
|---|---|
| Licença | **[Fato]** [Apache 2.0](https://github.com/heygen-com/hyperframes/blob/main/LICENSE). Uso comercial permitido; a mídia que você põe mantém a licença dela ([perguntas frequentes](https://github.com/heygen-com/hyperframes/blob/main/docs/faq.mdx)) |
| Editor | **[Fato]** Existe, [no navegador](https://github.com/heygen-com/hyperframes/blob/main/docs/studio/index.mdx), com [linha do tempo](https://github.com/heygen-com/hyperframes/blob/main/docs/studio/timeline.mdx): mover, aparar, dividir, desfazer |
| Requisitos | **[Fato]** [Node 22.19 ou mais novo e FFmpeg](https://github.com/heygen-com/hyperframes#readme). Roda no Windows |
| Conta | **[Fato]** Não precisa para criar e exportar no próprio computador |
| MCP oficial | **[Fato]** O oficial é [hospedado, em teste, exige conta HeyGen](https://github.com/heygen-com/hyperframes/blob/main/docs/guides/mcp.mdx) e perde a pasta local |
| MCP local | **Não encontrei** na documentação nem na lista de arquivos do repositório. Há [ferramentas para uma IA dentro do navegador](https://github.com/heygen-com/hyperframes/blob/main/docs/guides/webmcp.mdx), que dependem de recurso experimental |
| Comandos para automatizar | **[Fato]** [Linha do tempo, histórico, fotos de quadros, voz, transcrição e exportação](https://github.com/heygen-com/hyperframes/blob/main/docs/packages/cli.mdx). Reduz bastante o que precisamos fazer |

### Divisão do trabalho [Dedução]

| Parte | Aproveitar | Construir |
|---|---|---|
| Tela e linha do tempo | Editor do HyperFrames | Nada na primeira versão |
| Exportação, verificação e fotos | HyperFrames + FFmpeg | Fila, andamento e mensagens claras |
| Controle por IA | Comandos do HyperFrames | **MCP local próprio** |
| Criação das cenas | Animações do navegador | Moldes próprios, regras da cena e conferência automática |
| Voz e legenda | Kokoro e Parakeet, já ligados ao HyperFrames | Ligação entre fala, texto do roteiro e tempo da cena |
| Desfazer | Histórico do HyperFrames | Regra para você e a IA não se atropelarem |
| Personagens e boca | Rhubarb e um motor de voz, depois | Ficha de elenco e desenhos de boca |
| Nichos | Fontes oficiais | Coleta, ficha, trava de risco e aprovação |

**Por que não fazer o editor do zero?** Corte, prévia, som e exportação já existem. O diferencial do seu produto é a IA controlar tudo.

**Por que não usar só o aplicativo pronto da HeyGen?** O [Studio app](https://github.com/heygen-com/hyperframes/blob/main/docs/studio-app/index.mdx) é gratuito e parecido com a ideia, mas exige conta HeyGen **[Fato]**. Não encontrei nele um MCP local ou busca de nichos **[NC]**. Vale conhecer como comparação.

**Plano B:** [WeftCut](https://github.com/WeftCut/WeftCut), licença MIT, Windows e **MCP local pronto** **[Fato, segundo a página do projeto]**. Nele, as animações precisam seguir outro formato.

## 5. O que este computador aguenta

Medido em 22/12/2026, só com leitura **[Fato]**:

| Item | Encontrado | Situação |
|---|---|---|
| Processador | AMD Ryzen 7 3800X, 8 núcleos | Bom |
| Memória | 16 GB; 5,4 GB livres na hora | Suficiente; fechar programas pesados ao exportar |
| Placa de vídeo | NVIDIA GTX 1060, 6 GB; 4,4 GB livres na hora | Antiga; limita vozes avançadas |
| Disco | C: 110 GB, D: 388 GB, E: 455 GB livres | Bom |
| Windows | 11 Pro, 64 bits | Atende |
| Node | 26.13.1 | Atende |
| FFmpeg | 9.1, completo | Atende |
| Python | 3.15 (padrão), 3.13 e 3.12 | Usar **3.12** na voz |
| Git / Docker | 2.56.1 / 29.9.3 | Prontos; o Docker está desligado |

**Leitura prática [Dedução]:**

- **Deve aguentar:** 1080p a 30 quadros, voz Kokoro e legenda, sem depender da placa.
- **Talvez, mais lento:** 60 quadros, 4K e cenas 3D. Não prometer antes de medir.
- **Incerto:** criar personagens com Qwen3-TTS. Só os arquivos do [modelo que cria voz por descrição](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign/tree/main) somam cerca de 4,5 GB **[Fato]**, quase tudo que estava livre na placa.
- **Cuidado com versões:** o PyTorch, usado por essas vozes, [retirou placas desta geração](https://github.com/pytorch/pytorch/releases/tag/v2.8.0) das versões CUDA 12.8 e 12.9. Há [versão CUDA 12.6 para Windows](https://download.pytorch.org/whl/cu126/torch/) **[Fato]**, que é a candidata aqui; funcionamento **[NC]**.

## 6. Pasta de um projeto de vídeo

```
meu-video/
  index.html          o vídeo: ordem, tempos, trilhas e volumes
  compositions/       uma cena por arquivo
  roteiro.json        falas e personagens
  projeto.json        nome, idioma, formato e versão do HyperFrames
  licencas.json       origem e licença de cada mídia
  midia/
    imagens/  videos/  fontes/  bibliotecas/
    vozes/  musicas/  efeitos/
  tempos/             medidos do áudio; não editar à mão
  previas/            cópias leves das cenas; podem ser apagadas
  exportados/         MP4 e legendas; podem ser gerados de novo
```

Regras: cada elemento tem um nome fixo; tudo fica dentro da pasta; nenhuma cena usa relógio do computador ou sorteio. Assim o mesmo instante gera sempre a mesma imagem, como pede o [HyperFrames](https://github.com/heygen-com/hyperframes/blob/main/docs/concepts/determinism.mdx).

A legenda na tela também é uma cena, preenchida a partir do roteiro e dos tempos. Correção de palavra é feita no roteiro e a legenda é refeita, para não haver dois textos diferentes.

## 7. Ferramentas MCP

### Primeira versão

| Ferramenta | O que faz |
|---|---|
| `projeto_criar`, `projeto_listar`, `projeto_ler` | Cria, lista e resume, com o número da versão atual |
| `roteiro_salvar` | Guarda falas por cena |
| `cena_ler`, `cena_salvar` | Lê ou grava uma cena e já verifica erros |
| `linha_alterar` | Move, apara, divide, apaga ou muda volume; mostra o efeito antes |
| `midia_importar` | Copia mídia e exige origem e licença |
| `fala_gerar` | Gera uma fala e mede a duração |
| `tempos_ajustar` | Propõe novos tempos quando a fala muda |
| `legendas_gerar` | Alinha as palavras e cria a legenda |
| `molde_listar` | Mostra os moldes de cena e o que cada um aceita |
| `video_verificar`, `quadro_ver` | Procura texto cortado, letra pequena e outros erros; devolve a própria imagem para a IA olhar |
| `historico_ver`, `desfazer` | Mostra quem mudou o quê e desfaz |
| `exportar_iniciar`, `exportar_status`, `exportar_cancelar` | Gera o MP4 sem travar a conversa |

Cada resposta dirá o próximo passo e os cuidados. Os tempos serão sempre em segundos. Se uma correção piorar a cena, a IA volta à versão anterior.

### Depois

- Som: música, efeitos, mistura, volume final e bocas de personagens.
- Edição: cortar o vídeo apagando palavras do texto, quadros-chave, transições, modelos visuais e comparação antes/depois.
- Nichos: `nicho_pesquisar`, `evidencia_adicionar`, `risco_checar`, `ideias_salvar`, `ideia_aprovar`.
- Nota automática de nicho, só após autorização do YouTube.
- Publicação nas redes, se um dia for pedida, sempre com confirmação.

**Meta de "tudo por IA" [Dedução]:** cada ação que a pessoa fizer no editor deverá ter uma ferramenta equivalente. A primeira versão cobre o essencial, **não tudo**. Uma lista de ações da tela servirá para medir o que falta.

**Você e a IA ao mesmo tempo:** toda mudança da IA informa a versão que ela leu. Se você mudou algo depois, o pedido é recusado e ela relê. Atenção: enquanto o editor está aberto, ele guarda o histórico e [recusa alguns comandos de desfazer vindos de fora](https://github.com/heygen-com/hyperframes/blob/main/docs/packages/cli.mdx) **[Fato]**. Existe um pedido próprio para desfazer um passo; precisamos provar que ele serve.

## 8. Áudio e legendas

| Parte | Grátis, nesta máquina | Pago |
|---|---|---|
| Narração | [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0, [três vozes brasileiras](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) | ElevenLabs ou Gemini |
| Personagens | Começar com as três vozes; depois testar OmniVoice, usado pelo PANDORA, e Qwen3-TTS | ElevenLabs |
| Legenda | [Parakeet](https://github.com/heygen-com/hyperframes/blob/main/docs/packages/cli.mdx), que inclui português; reserva: WhisperX no processador | Tempos entregues com a voz |
| Efeitos | Sons livres (CC0) e sons feitos em código | ElevenLabs |
| Música | Banco com licença anotada | Lyria ou ElevenLabs |
| Mistura | FFmpeg, já instalado | O mesmo |

- **Por que Parakeet e não WhisperX primeiro?** O HyperFrames instala o Parakeet direto no Windows. É menos uma instalação separada. A precisão em português do Brasil é **[NC]**.
- **Texto da legenda:** usar o roteiro aprovado e tirar do áudio só o instante das palavras. Nomes e números ainda precisam ser conferidos.
- **OmniVoice:** o PANDORA a usa em português no próprio computador; a licença indicada é Apache 2.0 **[Pesquisa]**. Funcionamento nesta placa: **[NC]**.
- **Volume final:** começar em −14 LUFS, com pico máximo de −1 dBTP. É a [recomendação do Spotify](https://support.spotify.com/us/artists/article/loudness-normalization/) **[Pesquisa]**; não é regra confirmada do YouTube.
- **Boca dos personagens:** fica para depois. Rhubarb é a primeira opção; em português é menos preciso **[Pesquisa]**.

### Custo por minuto de vídeo pronto, refeito

O relatório 03 diz US$ 0,30 a 0,70 no resumo, mas o cálculo dele vai de 0,31 a 0,95. Não é erro de preço: são situações diferentes. Preços por uso conferidos na [ElevenLabs](https://elevenlabs.io/pricing/api), no [Google TTS](https://cloud.google.com/text-to-speech/pricing) e no [Lyria](https://ai.google.dev/gemini-api/docs/pricing); as quantidades são **[Dedução]**.

| Situação | US$ por minuto |
|---|---|
| Tudo local | 0 |
| Só voz ElevenLabs, com 30% de regravação | cerca de 0,10 |
| Gemini (preço de 2027) + uma música Lyria | cerca de 0,12 |
| ElevenLabs: voz, efeitos e uma tentativa de música | cerca de 0,31 |
| Igual, com duas tentativas de música | cerca de 0,46 |
| Refazendo tudo três vezes | até cerca de 0,95 |

Assinatura tem conta diferente: no plano Creator, usando a cota inteira, seriam cerca de US$ 0,62 por minuto; usando pouco, sai mais caro. Música da ElevenLabs até o plano Pro é [só para uso individual](https://elevenlabs.io/music-terms), não de empresa **[Fato]**.

## 9. Busca de nichos

**Ainda preciso confirmar:** estou entendendo "nichos" como **temas para canais e vídeos**.

1. Você informa interesses, país, idioma e o que não quer.
2. A IA sugere recortes. O programa coleta sinais da Wikipedia e, com uma chave autorizada por você, dados do YouTube.
3. Você pode incluir um arquivo do Google Trends ou o que viu no YouTube Studio.
4. A ficha mostra evidências com link e data, sem nota do programa e sem somar canais.
5. Uma trava alerta para temas de risco. A IA sugere ideias e você escolhe.

**Limites das regras:**

- O YouTube [proíbe criar métricas próprias, juntar dados de vários donos e raspar páginas](https://developers.google.com/youtube/terms/developer-policies). Dados de canais que não autorizaram só podem ficar guardados por 30 dias **[Fato]**.
- Há uma [exceção para análise](https://developers.google.com/youtube/terms/derived-metrics-policy), mediante pedido, auditoria e aceite **[Fato]**. Se cobre nota por nicho e resumo por IA: **[NC]**. Até esclarecer, dados do YouTube aparecem crus na tela e não são enviados à IA **[Dedução]**.
- TikTok e Reddit ficam fora da coleta automática; Instagram, para depois **[Pesquisa]**.
- Vídeos que parecem feitos em molde e repetidos [não podem ser monetizados no YouTube](https://support.google.com/youtube/answer/1311392?hl=en) **[Fato]**. Os moldes de cena são ponto de partida: o gerador deve pedir pesquisa e fontes, e variar roteiro e visual.
- Ganho por mil visualizações de outro canal é sempre estimativa.

## 10. Segurança e licenças

**Segurança [Dedução, salvo indicação]**

- HTML feito por IA é código. Aceitar só cenas do próprio projeto, sem endereço da internet e sem arquivo de fora da pasta.
- Essa checagem **não é isolamento completo**. Se o HyperFrames bloqueia a internet ao exportar: **[NC]**. Não abrir projeto de desconhecidos até haver isolamento comprovado.
- O MCP só funciona neste computador e não aceita comando livre. Apagar, gastar, enviar para fora ou publicar pede confirmação.
- Texto de sites e legendas importadas é informação, nunca ordem para a IA.
- Senhas e chaves ficam fora da pasta do vídeo.
- As estatísticas de uso do HyperFrames serão [desligadas](https://github.com/heygen-com/hyperframes/blob/main/docs/packages/cli.mdx) antes do primeiro uso.
- Versões fixas; atualização só depois de repetir o teste de 30 segundos.

**Licenças (não é parecer jurídico)**

| Item | Situação |
|---|---|
| HyperFrames | Livre para uso comercial, mantendo os avisos da licença |
| **GSAP** (animações) | [Gratuita, inclusive comercial](https://gsap.com/standard-license), e aceita código feito por IA. **Proíbe** uso em ferramenta visual sem código que concorra com a Webflow **[Fato]**. Se nosso editor se encaixa: **[NC]** |
| FFmpeg instalado | A versão desta máquina inclui partes GPL **[Fato]**. Se um dia for distribuída com o produto, revisar as obrigações |
| Voz Kokoro | O modelo é livre, mas uma peça usada para rodá-lo, o [phonemizer](https://pypi.org/project/phonemizer/), é GPL 3 **[Fato]**. Em uso próprio, sem distribuir, não deve atrapalhar **[Dedução]**; revisar antes de distribuir |
| Parakeet | CC BY 4.0: guardar o crédito |
| Vozes, músicas e imagens | Conferir uma a uma. Sem licença anotada, não exporta |
| Voz de pessoa real | Não clonar sem consentimento gravado |
| **PANDORA** | Licença própria: permite uso e mudança pessoal, mas **proíbe vender qualquer parte** **[Pesquisa]**. Não copiar código, textos, telas ou arte |

Para reduzir o risco da GSAP, nossas cenas usarão animação CSS ou anime.js. **Isso não elimina o problema:** o próprio editor [acrescenta GSAP](https://github.com/heygen-com/hyperframes/blob/main/docs/packages/studio-server.mdx) quando você edita movimento nele **[Fato]**. Antes de vender ou distribuir o produto, é preciso perguntar à Webflow ou trocar essa parte.

## 11. Etapas de construção

Cada etapa só começa quando a prova da anterior passar.

| Etapa | Entrega | Prova de que ficou pronta |
|---|---|---|
| **1. Teste de 30 s** | Um vídeo real, sem construir o produto | Lista de critérios abaixo |
| **2. MCP mínimo** | Criar, ler, alterar, conferir, ver quadro e exportar; três moldes | Só conversando, a IA cria um vídeo, corrige um texto cortado de propósito e entrega o MP4 |
| **3. Edição a dois** | Versão, histórico e desfazer | Com o editor aberto, mudança antiga é recusada; desfazer a IA mantém a sua mudança |
| **4. Voz e legenda** | Roteiro, falas e ajuste de tempos | Trocar uma frase refaz só aquela fala, a cena e a legenda |
| **5. Som completo** | Música, efeitos, mistura e licenças | Vídeo de 1 minuto com fala clara; mídia sem licença impede a exportação |
| **6. Personagens** | Teste de vozes, elenco fixo e boca | Diálogo com dois personagens; cada um mantém a voz em duas cenas |
| **7. Nichos** | Evidências, ideias e aprovação | Uma ideia aprovada vira roteiro; dado vencido é apagado ou atualizado |
| **8. Cobertura total** | Ferramentas que faltam | Cada ação da lista do editor é repetida pela IA |

### Etapa 1: o teste

**Conteúdo:** 30 segundos, 1920×1080, 30 quadros por segundo, com três cenas, fonte local com acentos, uma imagem, um trecho de vídeo, narração brasileira, legenda e um efeito sonoro. Tudo criado por nós ou com licença livre. Sem GSAP nas cenas.

Os números abaixo são metas minhas, não promessas do fabricante.

| O que conferir | Aprovado | Reprovado: o que fazer |
|---|---|---|
| Exportação | Duas vezes seguidas, sem travar; 900 quadros e som completo | Repetir com um processo; depois outro modo de captura; depois Docker |
| Imagem | Sem quadro preto, fonte trocada ou acento quebrado | Corrigir a cena e repetir uma vez; se continuar, próximo modo de captura |
| Repetição | As duas exportações têm quadros iguais, conferidos por programa | Achar o primeiro quadro diferente; testar Docker |
| Tempo | Até 5 minutos por exportação | Até 10: aceitar com aviso. Acima: simplificar, medir de novo e considerar o plano B |
| Memória | Termina sem erro e o Windows continua respondendo | Um processo e menos programas abertos |
| Editor | Rafael corta uma cena, move outra e troca um texto; o MP4 mostra as três mudanças | Testar o WeftCut com o mesmo vídeo |
| Controle por comando | A IA move uma cena, vê o quadro e desfaz só essa mudança, com o editor aberto | Se só o desfazer falhar, prever histórico próprio; se a edição falhar, plano B |
| Voz | Rafael entende tudo e aceita o sotaque para uso | Testar outra voz local; depois propor teste pago |
| Legenda | Texto igual ao roteiro; palavras a até 0,3 s da fala | Testar WhisperX no processador |
| Internet | Exporta com a internet bloqueada para o teste e sem enviar estatísticas | Achar o que depende da rede e trazer para a pasta |

**Decisão final do teste**

- **Aprovado:** tudo passou, ou só o tempo ficou entre 5 e 10 minutos.
- **Aprovado em parte:** só voz ou legenda falhou. Troca-se essa peça; a base continua.
- **Reprovado:** exportação, imagem ou edição continuam falhando depois das tentativas acima. Não construir sobre o HyperFrames; repetir com o WeftCut.

O resultado será um relatório curto com os dois MP4, os tempos medidos e a lista marcada.

## 12. O que instalar na etapa 1

**Nada será instalado sem o OK do Rafael.** Node, FFmpeg, Python 3.12 e Git já existem.

| Item | Para quê | Fonte oficial | Tamanho aproximado |
|---|---|---|---|
| HyperFrames 0.10.63 | Editor e exportação | [npm](https://www.npmjs.com/package/hyperframes) | 28,5 MB aberto; peças que o acompanham, até 150 MB (estimativa) |
| Chrome sem tela | Desenhar os quadros | [Google](https://googlechromelabs.github.io/chrome-for-testing/) | 130 MB |
| kokoro-onnx e soundfile | Rodar a voz | [PyPI](https://pypi.org/project/kokoro-onnx/) | cerca de 40 MB, mais peças pequenas |
| Modelo de voz Kokoro | Narração | [Versão usada pelo HyperFrames](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) | 338 MB |
| Parakeet | Tempos da legenda | [Instalado pelo HyperFrames](https://github.com/heygen-com/hyperframes/blob/main/docs/packages/cli.mdx) | 640 MB |
| Fonte com licença livre | Texto do vídeo | [Google Fonts](https://fonts.google.com/) | menos de 5 MB (estimativa) |

**Total: cerca de 1,3 GB para baixar.** Reservar 20 GB em D: durante o teste, porque os quadros temporários podem ocupar muito espaço.

- Tudo ficará numa pasta de teste em D:, com um Python separado. O Python 3.15 da máquina não será alterado: a [voz exige versão menor que 3.14](https://pypi.org/project/kokoro-onnx/) **[Fato]**.
- Não precisa de conta, cartão, placa nova ou Docker. O Docker só será ligado se o teste normal falhar.

## 13. Decisões que só o Rafael pode tomar

1. **Podemos instalar os itens da seção 12 e fazer o teste?** Recomendo **sim**: é grátis e responde às maiores dúvidas.
2. **O MP4 pode ser gerado só no fim?** Recomendo **sim**, para tudo continuar editável.
3. **O programa é só para você ou será vendido/distribuído?** Recomendo **começar para uso próprio** e resolver GSAP, FFmpeg, peças da voz e demais licenças antes de distribuir.
4. **Voz grátis ou paga?** Recomendo **ouvir a grátis no teste**. Se não agradar, você aprova um limite de gasto para comparar.
5. **"Nichos" são temas para canais e vídeos?** Recomendo **confirmar isso e começar sem conta nem nota automática**. A chave do YouTube fica para a etapa 7, com nova autorização.

## 14. O que muda com o PANDORA Studio

A análise foi feita por leitura, sem executar o programa. Os pontos desta seção vêm do [relatório 05](pesquisa/05-referencia-pandora.md) **[Pesquisa]**.

| Escolha | Resultado até aqui |
|---|---|
| Base HyperFrames | **Mantida.** O PANDORA usa a mesma ideia de desenhar quadro a quadro, com renderizador próprio |
| HTML vivo e MP4 no fim | **Mantido como sugestão.** Entrou a cópia leve por cena |
| Reaproveitar o PANDORA | **Não.** A licença impede vender qualquer parte. Usar só ideias, refeitas do zero |
| Cenas | **Mudou.** Começar com moldes editáveis e conferência automática |
| MCP | **Melhorou.** Entram próximo passo, imagem direta e versão obrigatória. O PANDORA já tem 28 ferramentas, mas não cria ou edita a cena HTML por elas |
| Vozes | **Entrou OmniVoice** no teste de personagens |
| Nichos | **Mantido.** O PANDORA não tem essa busca; pode ser um diferencial seu |

**O que ainda pode mudar após você comparar os dois:**

- **Visual:** a ideia é ter uma caixa única para começar, passos claros e conversa ao lado do vídeo, com identidade própria. O editor pronto do HyperFrames não entrega tudo isso; uma tela própria pode virar uma etapa a mais.
- **Tipo de vídeo:** o PANDORA mistura fotos, filmagens e cartões. Se você quer isso, busca de mídia e licenças precisam vir antes.
- **Ordem das etapas:** se personagens ou nichos forem o mais importante, eles sobem na lista.

## 15. O que continua em aberto

- Funcionamento e velocidade nesta máquina.
- Qualidade da voz e da legenda em português do Brasil.
- Edição e desfazer com você e a IA ao mesmo tempo.
- Isolamento da internet durante a exportação.
- GSAP num produto distribuído.
- Alcance da autorização do YouTube.
- Personagens de graça em uma placa de 6 GB.
- Quais funções e qual visual do PANDORA são indispensáveis para o Rafael.

Detalhes e fontes adicionais: [HTML para MP4](pesquisa/01-html-para-mp4.md), [editor e MCP](pesquisa/02-editor-e-mcp.md), [áudio e legendas](pesquisa/03-audio-e-legendas.md), [nichos](pesquisa/04-busca-de-nichos.md), [PANDORA](pesquisa/05-referencia-pandora.md).
