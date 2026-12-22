# Como transformar um vídeo em HTML em MP4 com qualidade

Consulta feita em **22/12/2026**. Nada foi instalado nem testado: tudo aqui vem de leitura de documentação.

## Resumo

1. Dá para fazer. O caminho seguro é o navegador "sem tela" desenhar um quadro por vez e o FFmpeg juntar tudo em MP4.
2. **Recomendação: HyperFrames** (HeyGen): gratuito também para uso comercial (Apache 2.0), feito para IA, atualizado no dia da consulta.
3. **Plano B:** um renderizador próprio pequeno (Playwright + FFmpeg) que respeite o mesmo formato de HTML.
4. **Remotion** é maduro, mas não usa um HTML solto e pode ser pago.
5. Ressalvas: no Windows o HyperFrames usa por padrão o modo de captura por "foto da tela"; ainda é versão 0.x; envia estatísticas de uso (dá para desligar).
6. Atenção à licença da biblioteca de animação GSAP num editor visual (ver seção 5).
7. Próximo passo: um teste real nesta máquina (30 s, 1080p, com fonte, vídeo, áudio e transparência).

## Tabela comparativa

| Ferramenta | Entrada | Licença / uso comercial | Atividade | Windows | Ajuda para IA | Veredito |
|---|---|---|---|---|---|---|
| [HyperFrames](https://github.com/heygen-com/hyperframes) | HTML puro | Apache 2.0, livre | 22/12/2026 | Sim | Skills, plugin, MCP hospedado | **Recomendado** |
| [Remotion](https://github.com/remotion-dev/remotion) | React | Grátis até 3 pessoas; acima, pago | 22/12/2026 | Sim (x64) | Skills; o MCP é só de licença | Forte, mas outro formato |
| [Revideo](https://github.com/midrender/revideo) | TypeScript | MIT, livre | 15/07/2026 | Não confirmado | Sem MCP/skill confirmados | Alternativa secundária |
| [Motion Canvas](https://github.com/motion-canvas/motion-canvas) | TypeScript | MIT, livre | Último pacote 14/12/2024 | Não confirmado | Não confirmado | Não usar como base |
| [puppeteer-capture](https://github.com/alexey-pelykh/puppeteer-capture) | Qualquer página | MIT | 19/12/2026 | Declara que sim | Não | Peça para o plano B |
| [html-animation-to-mp4](https://github.com/AZR-Software-Solutions/html-animation-to-mp4) | HTML | MIT | 11/12/2026 | Não confirmado | Skill do Claude | Referência; projeto pequeno (8 estrelas) |
| [timecut](https://github.com/tungs/timecut) / [WebVideoCreator](https://github.com/Vinlic/WebVideoCreator) | HTML | BSD / Apache | 07/2023 e 01/2024 | Não confirmado | Não | Parados |

Atividade = último envio ao repositório segundo a API pública do GitHub ou data do pacote no [npm](https://www.npmjs.com/), em 22/12/2026.

---

## 1. Como são feitos os vídeos em um único .html

A página é uma "tela" de tamanho fixo (ex.: 1920×1080) e uma linha do tempo diz o que aparece em cada segundo.

| Técnica | Serve para | Cuidado para virar MP4 |
|---|---|---|
| HTML + CSS | textos, cartões, transições | a ferramenta precisa conseguir "congelar" a animação no tempo certo |
| SVG | ícones, gráficos, logos, traços | igual ao CSS; fica nítido em 4K |
| Canvas 2D | desenho livre, partículas | desenhar a partir do tempo, nunca do relógio do computador |
| WebGL / [Three.js](https://github.com/mrdoob/three.js) (MIT) | 3D e efeitos | idem; exige placa de vídeo ou fica lento |
| [GSAP](https://gsap.com/) | linha do tempo de animação, a mais usada | criar pausada; ver licença na seção 5 |
| [anime.js](https://www.npmjs.com/package/animejs) (MIT), [Lottie](https://www.npmjs.com/package/lottie-web) (MIT) | alternativas e animações prontas | precisam permitir ir a um tempo exato |

O HyperFrames aceita GSAP, CSS, Lottie, Three.js, Anime.js e Web Animations ([README](https://github.com/heygen-com/hyperframes#readme), [adaptadores](https://github.com/heygen-com/hyperframes/blob/main/docs/concepts/frame-adapters.mdx)).

**Exemplos reais** (li a descrição; não executei nenhum):

- [Vitrine do HyperFrames](https://github.com/heygen-com/hyperframes#readme): vídeos prontos para assistir, feitos a partir de HTML (material do próprio fabricante).
- [drewharvey/claude-html-animation-skill](https://github.com/drewharvey/claude-html-animation-skill): o Claude gera um .html sem dependências (MIT, atualizado em 21/10/2026).
- [beriki770-ship-it/code-animations](https://github.com/beriki770-ship-it/code-animations): um HTML com canvas, linha do tempo e trilha (MIT, 09/12/2026).
- [acelera-agency/html-animation](https://github.com/acelera-agency/html-animation): logos e texto animado em 1:1, 4:5 e 9:16 (MIT, 12/08/2026).
- [cth9191/animate](https://github.com/cth9191/animate): vídeos curtos em um único index.html (MIT, 05/10/2026).
- [Cray5TP/html-to-video-skill](https://github.com/Cray5TP/html-to-video-skill): skill + programa pequeno com Playwright e FFmpeg (MIT, 16/12/2026).

## 2. Formas de transformar em MP4

| Forma | Como funciona | Avaliação (minha, deduzida) |
|---|---|---|
| **Quadro a quadro + FFmpeg** | navegador sem tela vai ao tempo do quadro, fotografa, repete; o FFmpeg monta o MP4 e mistura o áudio | **Melhor.** Não perde quadros mesmo em máquina lenta |
| **Dentro do navegador ([WebCodecs](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API))** | a própria página codifica; [Mediabunny](https://github.com/Vanilagy/mediabunny) (MPL 2.0, ativo em 16/12/2026) monta o MP4 | Ótimo quando tudo é canvas. Para HTML/CSS comum, o navegador precisa redesenhar a página em canvas e não cobre todo o CSS ([limitações no Remotion](https://www.remotion.dev/docs/client-side-rendering/limitations)) |
| **Gravação em tempo real** ([MediaRecorder](https://developer.mozilla.org/en-US/docs/Web/API/MediaStream_Recording_API), gravar a tela) | grava enquanto toca | **Evitar.** Perde quadros e não repete igual |
| **Ferramenta pronta** | HyperFrames, Remotion, Revideo | Menos trabalho |

Sobre as prontas:

- **HyperFrames:** o renderizador "pede" cada quadro e o FFmpeg codifica; exige Node.js 22.19+ e FFmpeg ([README](https://github.com/heygen-com/hyperframes#readme), [determinismo](https://github.com/heygen-com/hyperframes/blob/main/docs/concepts/determinism.mdx)).
- **Remotion:** vídeo escrito em React; baixa um Chrome próprio, com suporte a Windows x64 ([doc](https://www.remotion.dev/docs/miscellaneous/chrome-headless-shell)).
- **Revideo:** motor em TypeScript com renderização sem tela, pacote 0.11.0 de 10/07/2026 ([README](https://github.com/midrender/revideo#readme)).
- **Motion Canvas:** biblioteca + editor para animações explicativas ([README](https://github.com/motion-canvas/motion-canvas#readme)). Fontes secundárias dizem que não há renderização oficial sem tela ([comparativo](https://www.fluos.io/blog/motion-canvas-vs-remotion)); **não confirmado** em fonte primária. O repositório recebeu envio em 02/07/2026, mas não sai pacote desde 12/2024.

## 3. Como garantir quadros exatos

| Ponto | O que fazer | O que a fonte confirma |
|---|---|---|
| Tempo | tempo = número do quadro ÷ fps; nada de `Date.now()`, `requestAnimationFrame` próprio ou sorteio sem semente | O HyperFrames usa relógio virtual e tem um verificador (`lint`) para isso ([determinismo](https://github.com/heygen-com/hyperframes/blob/main/docs/concepts/determinism.mdx)) |
| Fontes e imagens | arquivos locais; só começar depois de tudo carregado | HyperFrames: tudo carrega antes do 1º quadro. Remotion: [`delayRender()`](https://www.remotion.dev/docs/delay-render). Em 3D, redesenhar quando a textura chegar, senão o 1º quadro pode sair preto ([adaptadores](https://github.com/heygen-com/hyperframes/blob/main/docs/concepts/frame-adapters.mdx)) |
| Vídeo embutido | não deixar o navegador "tocar" o vídeo | O HyperFrames extrai os quadros com FFmpeg e troca o vídeo por imagens ([determinismo](https://github.com/heygen-com/hyperframes/blob/main/docs/concepts/determinism.mdx)) |
| Áudio | declarar início, duração e volume; a mistura é feita pelo FFmpeg | [Formato do HyperFrames](https://github.com/heygen-com/hyperframes/blob/main/docs/reference/html-schema.mdx) |
| Transparência | não pintar o fundo. **Para o editor, usar MOV ProRes 4444**; WebM transparente só funciona bem em navegador (editores mostram fundo preto); MP4 não tem transparência | [Guia de renderização](https://github.com/heygen-com/hyperframes/blob/main/docs/guides/rendering.mdx) |
| 1080p / 4K | padrão 1920×1080; 4K com `--resolution 4k`. Vídeo, foto e canvas pequenos não ganham detalhe. 4K cerca de 4× mais lento por quadro | [Guia 4K](https://github.com/heygen-com/hyperframes/blob/main/docs/guides/4k-rendering.mdx) |
| 30 / 60 fps | padrão 30; `--fps 60` dobra os quadros | [Guia de renderização](https://github.com/heygen-com/hyperframes/blob/main/docs/guides/rendering.mdx) |
| Cores de texto fino | MP4 comum pode borrar texto colorido; há opção 4:4:4 para o arquivo mestre (não abre em vários players) | idem |
| Mesmo resultado em outra máquina | fontes e versão do Chrome mudam pixels; o modo Docker fixa tudo | [determinismo](https://github.com/heygen-com/hyperframes/blob/main/docs/concepts/determinism.mdx) |

**Windows, em detalhe.** O modo de captura mais rigoroso do Chrome (`beginFrame`) é um [recurso experimental](https://chromedevtools.github.io/devtools-protocol/tot/HeadlessExperimental/). No HyperFrames ele é padrão no Linux; no Windows só com a variável `PRODUCER_WINDOWS_BEGINFRAME=true`; por padrão o Windows usa captura por screenshot, que a documentação diz não depender dos quadros anteriores (testado por eles em cena simples) ([determinismo](https://github.com/heygen-com/hyperframes/blob/main/docs/concepts/determinism.mdx)). Há relatos abertos de problemas no Windows: janelas de terminal abrindo e fechando, queda do app de estúdio e render abortado por engano ([issues](https://github.com/heygen-com/hyperframes/issues?q=is%3Aissue+is%3Aopen+windows), vi só os títulos).

## 4. Contrato que o HTML da IA deve seguir

**Proposta (dedução minha):** adotar o [formato do HyperFrames](https://github.com/heygen-com/hyperframes/blob/main/docs/reference/html-schema.mdx) e acrescentar poucas regras nossas. Assim o mesmo arquivo serve para renderizar, para o editor mexer e para o plano B.

Já existe no HyperFrames (confirmado):

- Raiz com `data-composition-id`, `data-start="0"`, `data-width`, `data-height`, `data-duration`.
- Cada cena ou elemento com `id`, `class="clip"`, `data-start`, `data-duration` (pode ser relativo: "intro + 0.5"). `data-track-index` é só a faixa no editor; a ordem na frente/atrás é o `z-index`.
- Mídia com `data-volume`, `data-fade-in/out`, `data-media-start` (corte do início).
- Parâmetros editáveis em `data-composition-variables` (texto, número, cor, fonte, imagem etc.) ([variáveis](https://github.com/heygen-com/hyperframes/blob/main/docs/concepts/variables.mdx)).
- "Ir para o tempo X": linha do tempo GSAP pausada em `window.__timelines[id]`; para canvas/3D, escutar o evento `hf-seek`.

Regras nossas a acrescentar:

1. Cenas = blocos de primeiro nível com `id` legível e um nome (`data-label="Abertura"`).
2. Tudo que o usuário possa querer mudar (texto, cor, imagem) vira parâmetro.
3. Duração finita; nada de repetição infinita.
4. Sem internet durante o render: bibliotecas, fontes e mídia em pasta local.
5. Sem `play()`, `pause()` ou `currentTime` no código.
6. Passar por `lint` e `check` antes de renderizar.

**"Um único arquivo" tem um limite.** O HyperFrames recusa HTML maior que 16 MB e manda deixar imagens, fontes e dados em arquivos separados ([guia](https://github.com/heygen-com/hyperframes/blob/main/docs/guides/rendering.mdx)). Na prática: **um .html + uma pasta de recursos**.

## 5. Ferramenta por ferramenta

### HyperFrames
- **Licença:** [Apache 2.0](https://github.com/heygen-com/hyperframes/blob/main/LICENSE), sem taxa por vídeo nem limite de tamanho de empresa ([README](https://github.com/heygen-com/hyperframes#readme)).
- **Atividade:** envio e pacote (0.10.63) em 22/12/2026; cerca de 112 mil estrelas.
- **Windows:** há instruções próprias; ressalvas na seção 3.
- **IA:** [skills e plugin para Claude Code e outros](https://github.com/heygen-com/hyperframes#readme); [MCP hospedado](https://github.com/heygen-com/hyperframes/blob/main/docs/guides/mcp.mdx) (beta, exige conta HeyGen, renderiza nos servidores deles, só ajustes padrão); o estúdio local expõe [ferramentas WebMCP](https://github.com/heygen-com/hyperframes/blob/main/docs/guides/webmcp.mdx) para agente dentro do navegador (ainda experimental nos navegadores). **Não encontrei um MCP local oficial para renderizar**; dedução: o nosso MCP chamaria o programa de linha de comando.
- **Fortes:** HTML puro, sem etapa de montagem; determinismo; transparência, 4K, HDR; catálogo de blocos prontos; editor no navegador.
- **Fracos:** versão 0.x (pode mudar); empresa vende serviços pagos ao redor (estúdio Pro US$ 25/mês); algumas skills podem usar recursos pagos da HeyGen.
- **Privacidade:** o programa envia [estatísticas de uso](https://github.com/heygen-com/hyperframes/blob/main/docs/packages/cli.mdx) (não o conteúdo do vídeo). Desligar: `npx hyperframes telemetry disable`. A primeira execução só mostra o aviso.
- O MP4 leva uma etiqueta interna com o nome da ferramenta (removível) ([guia](https://github.com/heygen-com/hyperframes/blob/main/docs/guides/rendering.mdx)).

### Remotion
- **Licença:** própria, não é código aberto comum. Grátis, inclusive comercial, para pessoa física, ONG e empresa com até 3 empregados ([LICENSE](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md)). Acima: US$ 25/mês por pessoa (criação manual) ou US$ 0,01 por render com mínimo de US$ 100/mês (automação) ([preços](https://www.remotion.dev/docs/license/pricing)). Na versão 5.0, terceirizados e sócios contam no limite, e editores de vídeo e ferramentas "prompt para vídeo" caem na categoria de automação ([mudanças 5.0](https://www.remotion.dev/docs/license/5-0-changes)).
- **Atividade:** 22/12/2026. **Windows:** x64.
- **IA:** [skills oficiais](https://www.remotion.dev/docs/ai/skills). O [MCP oficial](https://www.remotion.dev/docs/ai/mcp) serve para comprar e gerir licença, não para criar vídeo.
- **Fortes:** maduro, muita documentação. **Fracos:** exige React, não roda um HTML solto, custo se a empresa crescer.

### Revideo
- **Licença:** [MIT](https://github.com/midrender/revideo/blob/main/LICENSE). **Atividade:** 15/07/2026 (5 meses parado).
- **IA:** o README diz que Claude ou Codex conseguem escrever cenas; MCP/skill não confirmados. **Windows:** não confirmado.
- **Fortes:** feito para renderizar por programa. **Fracos:** TypeScript próprio, não é HTML; envia contagem anônima de renders (`DISABLE_TELEMETRY=true`) ([README](https://github.com/midrender/revideo#readme)).

### Motion Canvas
- MIT. Bom para explicativos feitos à mão com narração ([README](https://github.com/motion-canvas/motion-canvas#readme)). Fraco para automação; sem pacote novo há 2 anos. Windows e MCP: não confirmados.

### Peças para um renderizador próprio
- [Puppeteer](https://github.com/puppeteer/puppeteer) e [Playwright](https://github.com/microsoft/playwright): Apache 2.0, ativos em 22/12/2026. O [relógio do Playwright](https://playwright.dev/docs/clock) controla o tempo do JavaScript; dedução: animações CSS precisam ser posicionadas à parte.
- [FFmpeg](https://ffmpeg.org/legal.html): LGPL, mas vira GPL se compilado com partes GPL (o codificador H.264 comum, x264, é uma delas). Usar em casa não é problema (dedução). **Se o produto for distribuído com FFmpeg junto, pedir revisão jurídica.** Patentes do H.264: não pesquisado.

### Licença da GSAP (importante)
A [licença padrão](https://gsap.com/standard-license) é gratuita, inclusive comercial, e diz que código GSAP gerado por IA é permitido. Mas **proíbe** usá-la em ferramentas que deixem o usuário criar animações visualmente, sem código, de forma que concorra com o construtor visual da Webflow (dona da GSAP). Um editor de vídeo com motion graphics pode ficar numa zona cinzenta (**não confirmado**). Antes de vender o produto: perguntar à Webflow, ou padronizar CSS / anime.js, que o HyperFrames também aceita.

## 6. Recomendação

**Usar o HyperFrames como motor de render**, rodando localmente, e envolver num MCP nosso com funções como: validar, pré-visualizar um quadro, renderizar, consultar andamento. Para o editor, entregar **MP4** (vídeo final) ou **MOV ProRes 4444** (camadas transparentes).

**Teste antes de decidir (nesta máquina):**
1. 30 s em 1080p 30 fps com texto, fonte local, imagem, vídeo, áudio e 3D.
2. Renderizar duas vezes e comparar quadro a quadro.
3. Repetir em 60 fps, 4K e transparente.
4. Medir o tempo (não há medição nossa ainda).

**Plano B:** renderizador próprio com Playwright ou Puppeteer + FFmpeg, lendo o mesmo contrato. Referências: [html-animation-to-mp4](https://github.com/AZR-Software-Solutions/html-animation-to-mp4), [puppeteer-capture](https://github.com/alexey-pelykh/puppeteer-capture), [html2mp4](https://github.com/TerryG907/html2mp4). Dá mais trabalho: vídeo embutido, áudio e transparência ficam por nossa conta. **Se** o projeto de referência já usar React, reavaliar o Remotion.

**Riscos:**

| Risco | O que fazer |
|---|---|
| Ferramenta 0.x muda e quebra | fixar a versão; atualizar só após testar |
| Falhas no Windows | fazer o teste acima; se preciso, usar Docker ou ligar o modo `beginFrame` |
| Dependência da HeyGen | usar só o local; Apache 2.0 permite manter uma cópia |
| IA gera HTML fora das regras | validar com `lint` e `check` e devolver o erro para a IA corrigir |
| HTML de terceiros executa código na máquina | renderizar só HTML nosso; sem acesso à internet (dedução) |
| Licença GSAP / FFmpeg | resolver antes de vender o produto |

## O que ficou sem confirmação
- Funcionamento real no Windows 11 desta máquina e tempo de render (nada foi executado).
- Windows e MCP/skill no Revideo e no Motion Canvas.
- Se o nosso editor se enquadra na proibição da GSAP.
- Patentes de codecs.
