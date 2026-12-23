# Imagem e vídeo com IA: qual caminho usar

Consulta de **22 e 23/12/2026**. **Nada foi gerado**, instalado ou gasto. **[C]** confirmado em página oficial, no código ou em arquivo instalado aqui. **[D]** dedução nossa. **[NC]** não confirmado.

## Resposta curta

1. **Imagem primeiro, pelo Codex**, por comando, usando a assinatura que já existe. O Antigravity é a reserva.
2. **Vídeo depois.** O Grok é o único que já está aqui e faz vídeo, mas ele põe **marca d'água visível**. Sem marca, o caminho é pago por segundo.
3. **Não comandar sites pelo navegador** como o PANDORA.
4. **A GTX 1060 não serve para vídeo.**

Antes de construir, o [teste pequeno](#8-teste-para-você-autorizar).

## 1. Como o PANDORA faz

Só leitura da cópia local (versão 1.5.2). A licença proíbe vender: daqui vem só a ideia.

**A extensão** abre o Google Flow, Seedance/Dreamina, Meta AI, ChatGPT, Gemini, Grok e Qwen. Escreve o pedido, clica, espera, baixa o resultado e devolve ao programa, um por vez. **[C]**

| Permissão pedida | Para que |
|---|---|
| depurador | clicar e digitar "de verdade" e ler o tráfego da aba do Flow |
| abas, scripts | achar a aba do site e mexer na página |
| downloads | salvar os arquivos |
| armazenamento, alarme | guardar a fila e acordar a cada 30 s |
| acesso aos 7 sites e a este computador | ler as páginas e conversar com o programa |

Com o depurador, ela grava o endereço e o começo das respostas que a aba do Flow troca com o Google e manda ao programa local. **[C]**

**O que quebra:** mudança no desenho do site (os botões são achados pela tela; há uma página para consertar isso à mão); Flow sem um projeto aberto; login vencido; verificação de robô, "atividade incomum" ou limite, quando ela para; 3 falhas seguidas; pausa a cada 30 entregas. Espera de 30 a 45 s entre pedidos e até 15 min por vídeo. **[C]**

**Por que incomoda:** instalar extensão, colar um código, aceitar o risco, faixa de "está depurando este navegador", manter a aba aberta e vigiar uma segunda fila. **[D]**

### A tela Ajustes e as conexões dele

| O que há lá **[C]** | Para nós |
|---|---|
| Pastas: projetos, músicas, downloads vigiada, estilos | **Vale** a pasta dos vídeos; a de músicas depois; vigiar downloads é excesso |
| Idioma, animações da tela, atalhos, janela própria, bandeja | Excesso |
| IA de texto: qual usar, reserva por função, "diretor", conferência em dois níveis, modelo local | **Vale** qual IA e se está conectada; o resto é excesso |
| Automático ou passo a passo; o que fazer após a revisão; aviso ao terminar | **Vale** onde o automático para e o aviso |
| Sistema: perfil da máquina, "pegar leve", placa, PC fraco, fila da placa, diagnóstico | **Vale** um diagnóstico simples; o resto o programa decide sozinho |
| Projetos: pastas, arquivar, duplicar, limpar sobras, lixeira | **Vale** limpar sobras e espaço usado |
| Predefinições, instruções salvas, "o que aprendeu" | Predefinições **valem**; o resto depois |
| Configure para mim, suporte, sobre, conta, comunidade | Só a versão; o resto é excesso |
| Voz: 6 serviços pagos ou em nuvem e ajustes do motor | **Vale** motor, voz padrão e ouvir |
| Quem gera imagem: automático, Pollinations, Flow, ChatGPT, OpenAI, Gemini, extensão, desligado | **Vale** a ideia: poucas opções, só as que funcionam |

| Fontes de imagem que ele conecta **[C]** | Para nós |
|---|---|
| Wikimedia, Openverse, Pexels | **Já temos** |
| Pixabay | **Vale**, como 4ª |
| NASA, Europeana, museus | Depois, se o assunto pedir |
| Unsplash | Não: a regra dele não serve a uso automático ([pesquisa 06](06-imagens-reais.md)) |
| Internet Archive, Mapillary | Excesso: licença incerta ou uso raro |
| YouTube (trechos) | **Não**: risco de direito autoral |
| Pollinations, Flow, ChatGPT pela tela | Não (seção 2) |

## 2. Caminhos, do melhor para o pior

### a) Programas que já estão neste computador

Os três estão instalados. Qual plano cada conta tem, e quanto sobra, **[NC]**: não abri arquivos de login nem gastei cota. Não há preço extra por imagem enquanto couber no plano.

| | 1º Codex | 2º Antigravity | 3º Grok |
|---|---|---|---|
| Faz | imagem | imagem | imagem e **vídeo** |
| Uso por comando é previsto? | Sim **[C]**: [o guia](https://developers.openai.com/codex/image-generation) inclui a linha de comando | Sim **[C]**: [os termos](https://antigravity.google/terms) permitem o modo sem tela | Sim **[C]**: [modo para scripts](https://docs.x.ai/build/cli/headless-scripting) |
| Conta no plano | limite geral do Codex; imagem gasta 3 a 5 vezes mais **[C]** | cota do plano Google AI; número de imagens não publicado **[C]** | bolsa semanal do SuperGrok ([ajuda](https://docs.grok.com/grok/faq)) **[C]**; vídeo não sai no plano grátis **[C]** |
| Duração, tamanho, som | tamanho **[NC]** | modelo Nano Banana 2 ([modelos](https://antigravity.google/docs/models)) **[C]**; tamanho **[NC]** | 1 a 15 s, 480p ou 720p, pode falar com vozes prontas (guia instalado) **[C]** |
| Marca d'água | visível: não achei menção **[NC]** | invisível (SynthID) no modelo do Google **[C]**; visível por comando **[NC]** | **visível, sem opção de tirar**; remover é proibido **[C]**. Se sai também por comando: testar |
| Publicar | a saída é sua ([termos](https://openai.com/policies/row-terms-of-use/)) **[C]** | o Google não toma a posse ([termos](https://policies.google.com/terms)) **[C]** | é sua, mas os [termos](https://x.ai/legal/terms-of-service) e o [guia da marca](https://x.ai/legal/brand-guidelines) pedem **crédito** ("Created with Grok") **[C]** |

Cuidados:

- **Privacidade:** o pedido vai para a empresa. No Antigravity, pessoas do Google podem ler se a coleta estiver ligada; a xAI ganha licença ampla sobre o que você manda e recebe **[C]**.
- **Segurança [D]:** esses programas são agentes, que sabem mexer em arquivos. O nosso deve chamá-los numa pasta vazia, sem aprovação automática, e pegar só o arquivo de imagem.
- **Termos da OpenAI:** proíbem extrair conteúdo "por automação" do serviço. Entendemos que o comando oficial do Codex é o uso previsto; o robô no site do ChatGPT não é **[D]**.

### b) APIs oficiais (pagas à parte, com chave e cartão)

| Serviço | Imagem | Vídeo |
|---|---|---|
| [Google Gemini](https://ai.google.dev/gemini-api/docs/pricing) | Nano Banana 2 Lite US$ 0,034; Nano Banana 2 US$ 0,067; Pro US$ 0,134 | Omni Flash 1.2: cerca de US$ 0,07/s (720p) e 0,10/s (1080p), 3 a 15 s, com som |
| [xAI](https://docs.x.ai/developers/pricing) | US$ 0,02 (modelo simples) ou de 0,04 a 0,08 (2.0) | por segundo, 720p: Lite 0,03; 1.5, 0,14 (1080p: 0,25) |
| [Google Cloud](https://cloud.google.com/vertex-ai/generative-ai/pricing) (empresa) | | Veo 3.1 com som, 720p: Lite 0,05/s; Fast 0,10/s; normal 0,40/s |
| [Runway](https://docs.dev.runwayml.com/guides/pricing/) (revende vários) | | Gen-4 Turbo 0,05/s; Gen-4.5 0,12/s |

Preços **[C]**, em dólar, sem imposto. Muitos blogs estão velhos: na API comum do Google o **Imagen 4 saiu em 17/08/2026** e o **Veo 3.1 em 22/10/2026** ([desligamentos](https://ai.google.dev/gemini-api/docs/deprecations)) **[C]**. A Omni Flash não tem faixa grátis. Imagens do Google levam marca invisível **[C]**. Limite de pedidos por minuto de cada conta: **[NC]**.

Uso comercial: xAI e OpenAI deixam a saída com você **[C]**. Runway: **[NC]**.

### c) Modelos no próprio computador (GTX 1060, 6 GB)

- **Vídeo: não é viável.** O [Wan 2.2](https://github.com/Wan-Video/Wan2.2) pede 24 GB no programa oficial (o [ComfyUI](https://docs.comfy.org/tutorials/video/wan/wan2_2) fala em 8 GB com truques); o [LTX](https://docs.ltx.video/open-source-model/getting-started/system-requirements) pede 32 GB **[C]**.
- **Imagem: talvez**, com modelo pequeno, lenta, pior que as de assinatura e disputando a placa com a voz **[D]**. Não vale o trabalho agora.

### d) Comandar o site pelo navegador: **não recomendo**

- **ChatGPT:** os termos proíbem extrair conteúdo por automação e burlar limites **[C]**.
- **Grok no site:** a [política](https://x.ai/legal/acceptable-use-policy) proíbe acesso por robô não autorizado **[C]**.
- **Google Flow:** não achei frase que proíba toda automação. Os [termos](https://policies.google.com/terms) proíbem driblar proteções, e o Flow não tem API oficial **[C]**. O próprio PANDORA prevê "atividade incomum". O risco cai sobre a conta Google inteira, com e-mail e fotos **[D]**.
- **Estabilidade:** quebra a cada mudança do site **[D]**.

O Flow usado **à mão** continua possível: assinantes Pro recebem 1.000 créditos por mês, além de 50 por dia ([ajuda](https://support.google.com/flow/answer/16526234)) **[C]**. Você baixa o arquivo e envia ao nosso programa.

## 3. Onde melhora e onde atrapalha

Tudo nesta seção é **[D]**, salvo indicação.

| Uso | Vale? |
|---|---|
| Fundo de cena no estilo imagem real, quando não há foto boa | **Sim**, o melhor primeiro uso |
| Objeto isolado, textura, ilustração de ideia abstrata | **Sim** |
| Fundo ou enfeite da história 3D | Sim, se combinar com o desenho |
| Personagem principal da história 3D | **Não**: o nosso é desenhado por código e fica idêntico sempre |
| Trecho curto de vídeo (abertura, momento forte) | Com moderação: 2 ou 3 de 4 a 6 s |
| Transição | **Não**: o HTML faz melhor e de graça |
| Texto, número, mapa, gráfico, logotipo | **Não**: sai errado. Fazer em HTML |
| Foto de fato, lugar ou pessoa real | **Não**: usar imagem real com licença |

**Contra a cara de "IA slop":** um estilo só por vídeo; pouco movimento; sem rosto em destaque; sem texto na imagem; poucas peças de IA; sempre olhar antes de aceitar.

**Personagem igual entre cenas:** criar uma **folha do personagem** (frente, lado, costas, roupa), e gerar toda cena a partir dela, repetindo a descrição. O Grok recomenda isso e, no vídeo, aceita até 14 imagens de referência e fixar o primeiro e o último quadro (guia instalado) **[C]**. Os modelos do Google aceitam referências de personagem ([guia](https://ai.google.dev/gemini-api/docs/image-generation)) **[C]**. Mesmo assim o rosto pode variar: por isso, na história 3D, o personagem continua sendo o do código.

## 4. Regras ao publicar

- **[YouTube](https://support.google.com/youtube/answer/14328491?hl=en):** é obrigatório avisar quando a IA mostra pessoa real fazendo ou dizendo o que não fez, altera fato ou lugar real, cria cena **realista** que não aconteceu, ou cria música que é o centro do vídeo. Desenho claramente irreal não precisa **[C]**.
- **[TikTok](https://www.tiktok.com/community-guidelines/en/integrity-authenticity):** obrigatório rotular conteúdo de IA com cenas ou pessoas de aparência realista **[C]**.
- **xAI:** você concorda em aplicar o aviso de IA quando exigido **[C]**. OpenAI e Google proíbem dizer que foi gente que fez **[C]**.
- **No programa [D]:** cada peça guarda quem gerou, o pedido e a data; o programa diz se o vídeo precisa de aviso; imagem de IA nunca é apresentada como foto de fato; **pessoa real não se gera**.

## 5. Recomendação

| Ordem | O quê | Por quê |
|---|---|---|
| 1 | Imagem pelo **Codex** | uso previsto, sem marca visível conhecida, saída é sua, sem custo extra |
| 2 | Imagem pelo **Antigravity** | reserva, quando a cota do Codex acabar |
| 3 | Vídeo pelo **Grok** | só se a marca d'água e o crédito forem aceitáveis |
| 4 | **API paga** de vídeo (Omni Flash) | se o Grok não servir; uma chave, cerca de US$ 0,70 por 10 s |

### Custo de um vídeo de 1 minuto

Suposição **[D]**: 10 imagens mais 2 refeitas; 3 trechos de vídeo de 6 s mais 1 refeito (24 s).

| Cenário | Imagens | Vídeo | Total |
|---|---|---|---|
| **Recomendado agora:** só imagem, pela assinatura | US$ 0 | nenhum | **US$ 0 extra** |
| Trechos pelo Grok, pela assinatura | US$ 0 | gasta a cota | US$ 0 extra, com marca |
| Trechos pela Omni Flash | US$ 0 | 24 × 0,07 = 1,68 | **US$ 1,68** |
| Tudo por API Google | 12 × 0,067 = 0,80 | 1,68 | US$ 2,48 |
| O mais barato por API (xAI simples e Lite) | 12 × 0,02 = 0,24 | 24 × 0,03 = 0,72 | US$ 0,96 |
| O minuto inteiro em vídeo de IA (não recomendo) | | 60 × 0,03 a 0,14 | US$ 1,80 a 8,40, sem refazer |

A voz, as cenas em HTML e as fotos reais continuam sem custo por vídeo.

## 6. Como aparece em Configurações

Para a [tarefa #50](https://github.com/rafaelfwiermann/gerador-video-ia/issues/50). Só aparece opção que funciona.

- **Criar imagem com IA:** Automático, Codex, Antigravity, Grok ou Desligado. Para cada um: situação (instalado, sem login, sem cota, com erro), **Testar** (avisa que gasta uma imagem) e o que ele faz com os seus dados.
- **Criar vídeo com IA:** Desligado (padrão), Grok, API paga.
- **Pago:** chave guardada protegida; **limite por vídeo e por mês** (começa em US$ 0); antes de gastar, a tela mostra quantas peças, o preço estimado e o já gasto, e pede o seu **Sim**.
- **Assinatura:** não dá para prever o saldo. Mostrar quantos pedidos o programa já fez e um máximo por vídeo (sugestão: 12 imagens).
- **O resto da tela:** fontes de imagens reais, IA que escreve, voz, padrões de vídeo novo, pastas e espaço.

## 7. Como a IA pede e confere pelo MCP

Proposta **[D]**, nas mesmas operações que a tela usa ([a base](../docs/base.md)):

| Passo | O que acontece |
|---|---|
| `opcoes_de_criacao` | o que está ligado, o limite e o preço; nunca mostra chave |
| `criar_imagem` | recebe cena, descrição, formato e referência do personagem; entra na fila |
| confirmação | se for pago, para e espera **a pessoa**; a IA não aprova gasto |
| `acompanhar_geracao` | diz quando terminou ou por que falhou |
| conferência | devolve **a própria imagem** (ou folha de quadros do vídeo); a IA confere assunto, rosto, mãos, texto, marca e estilo |
| `usar_imagem` | liga à cena, com ficha de origem e marca "feito com IA" |

Recusa ou bloqueio do serviço: parar e avisar, sem reescrever o pedido para driblar. No máximo 2 tentativas por cena.

## 8. Teste para você autorizar

Gasta **um pouco da cota**, zero dinheiro. Ninguém roda sem o seu OK.

1. Uma folha de personagem e 2 cenas com ele, pelo **Codex** (3 imagens).
2. As mesmas 3 pelo **Antigravity**.
3. Um vídeo de 6 s em 720p pelo **Grok**, a partir de uma das imagens.

**Passa se:** sai por comando sem cliques; o personagem é reconhecível nas cenas; não há texto torto; sabemos o tamanho real, o tempo gasto e se há marca visível; e você aprova o visual. Anotar a cota antes e depois.

**Se falhar:** testar uma API paga, com teto de US$ 2, só com novo OK.

## Não confirmado

Planos e saldo das contas; tamanho das imagens por assinatura; marca visível nas saídas por comando; qualidade real (nada foi gerado); limites por minuto das APIs.
