# Editor de vídeo e controle por IA (MCP)

Consulta feita em **22/12/2026**. Vale para todos os links abaixo. Nada foi instalado nem testado na máquina: tudo vem de documentação, repositórios e licenças.

## Resumo
1. Já existem editores abertos que a IA controla por MCP. Não vale a pena construir do zero.
2. **Recomendação:** usar o [HyperFrames](https://github.com/heygen-com/hyperframes) (HeyGen, Apache 2.0, roda no Windows). Nele o vídeo **é** HTML e há um editor com linha do tempo.
3. Criar por cima um servidor MCP próprio e pequeno. O MCP da HeyGen é [hospedado e exige conta](https://hyperframes.heygen.com/guides/mcp).
4. **Não** converter para MP4 antes de editar: manter as cenas em HTML e renderizar no fim.
5. **Plano B:** [WeftCut](https://github.com/WeftCut/WeftCut) (MIT), editor de computador pronto, com MCP local.
6. **Maiores riscos:** projetos muito novos, mudança rápida de versão e HTML escrito por IA rodando na máquina.
7. Antes de decidir de vez: um teste curto (um vídeo de 30 s) nos dois.

## Tabela comparativa

| Base | O que é | Linha do tempo | IA controla | HTML editável | Licença / uso comercial | Última atividade | Windows |
|---|---|---|---|---|---|---|---|
| [HyperFrames](https://github.com/heygen-com/hyperframes) | Motor HTML→MP4 + editor no navegador | Sim | Por comandos (CLI); MCP local não encontrado | **Sim, é o formato** | Apache 2.0, livre | 22/12/2026 | [Sim](https://hyperframes.heygen.com/faq#does-hyperframes-work-on-windows) |
| [WeftCut](https://github.com/WeftCut/WeftCut) | Editor de computador | Sim, várias trilhas | **MCP local** | Sim, como peças ("Motifs") | [MIT](https://github.com/WeftCut/WeftCut/blob/main/LICENSE); inclui [FFmpeg GPL/LGPL](https://github.com/WeftCut/WeftCut/blob/main/docs/licensing.md) | 22/12/2026 (versão 0.9.3, de 21/12) | Sim (10 e 11) |
| [CutVoke](https://github.com/frankShan001/CutVoke) | Editor de computador (FFmpeg) | Sim | **MCP local** | Não (importa o vídeo já gerado) | MIT | 22/12/2026 (versões de teste) | Sim |
| [OpenChatCut](https://github.com/0xsline/OpenChatCut) | Editor no navegador/computador | Sim | **MCP local** | Não confirmado | [AGPL-3.0](https://github.com/0xsline/OpenChatCut/blob/main/LICENSE) + usa [Remotion](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md) | 21/12/2026 | Sim |
| [Omniclip](https://github.com/omni-media/omniclip) | Editor no navegador | Sim | Não | Não | MIT | Código em 22/12; última versão em 08/2025; 2.0 em obras | Navegador (não confirmado) |
| [OpenCut](https://github.com/OpenCut-app/OpenCut) | Editor web/computador | Versão antiga sim | MCP só **prometido** | Não | MIT | Sendo reescrito; [versão antiga arquivada](https://github.com/OpenCut-app/OpenCut-classic) em 17/05/2026 | Não confirmado |
| [Shotcut](https://github.com/mltframework/shotcut) / [Kdenlive](https://github.com/KDE/kdenlive) / [OpenShot](https://github.com/OpenShot/openshot-qt) | Editores tradicionais | Sim | Não de fábrica (não confirmado) | Não | GPL-3.0 | 22/12/2026 | Sim (conhecimento geral, não verificado hoje) |

"Última atividade" é a data do último envio de código informada pelo GitHub. Atividade não garante qualidade.

## 1. Projetos parecidos

### Editores feitos para IA
- **[HyperFrames](https://github.com/heygen-com/hyperframes):** transforma HTML, CSS e JavaScript em MP4 de forma repetível. Funciona com Claude Code, Codex e Cursor. O [editor no navegador](https://hyperframes.heygen.com/studio/index.md) abre qualquer projeto com um comando e grava as mudanças nos próprios arquivos. Há também um [aplicativo pronto](https://hyperframes.heygen.com/studio-app/index.md), grátis com conta HeyGen e com plano pago; **não precisamos dele**.
- **[WeftCut](https://github.com/WeftCut/WeftCut):** a IA usa o editor inteiro (cortes, quadros-chave, legendas, mixagem, exportação). Tem desfazer, ponto de restauração e tela mostrando o que a IA mudou. Ainda antes da versão 1.0.
- **[CutVoke](https://github.com/frankShan001/CutVoke):** MCP local, linha do tempo compartilhada, legendas, transcrição e prévia em imagem. O próprio projeto lista [falhas conhecidas](https://github.com/frankShan001/CutVoke#readme) nas versões de teste.
- **[OpenChatCut](https://github.com/0xsline/OpenChatCut):** a IA edita um [rascunho separado](https://github.com/0xsline/OpenChatCut#readme) e a pessoa aprova antes de aplicar. Exportação e geração ficam fora desse modo.
- **[MakeMyClip](https://github.com/MakeMyClip/editor)** (MIT): corta silêncios, edita pela transcrição, legenda e exporta para Premiere, Resolve e Final Cut. Voltado a vídeo gravado, não a animação.
- **[Cutline](https://github.com/Aaqib-OSS/cutline)** (MIT): editor no navegador com MCP, projeto em JSON. Praticamente sem usuários.
- **[ViralSpin](https://github.com/AI-Product-Allen-Yu/viralspin-mcp)** (MIT): sem atividade desde 06/2026; renderização e publicação em nuvem são pagas (segundo a [busca](https://github.com/AI-Product-Allen-Yu/viralspin-mcp), não verificado em detalhe).

### Pontes para programas conhecidos
- **DaVinci Resolve:** [davinci-resolve-mcp](https://github.com/samuelgursky/davinci-resolve-mcp) (MIT, ativo). O caminho normal exige o **Resolve Studio, pago**; na versão grátis há uma ponte alternativa com limitações por versão.
- **Premiere:** [hetpatel-11](https://github.com/hetpatel-11/Adobe_Premiere_Pro_MCP) e [leancoderkavy](https://github.com/leancoderkavy/premiere-pro-mcp) (MIT, ativos). Precisam do Premiere instalado (2020 ou mais novo), que é pago por assinatura. Não são da Adobe.
- **CapCut:** [VectCutAPI](https://github.com/sun-guannan/VectCutAPI) (Apache 2.0) monta rascunhos que o CapCut abre, e oferece prévia e render **na nuvem** deles. MCP oficial do CapCut: não encontrado.

### Ferramentas de FFmpeg e Remotion
- [video-audio-mcp](https://github.com/misbahsy/video-audio-mcp) (parado desde 05/2025), [ffmpeg-mcp](https://github.com/video-creator/ffmpeg-mcp) e [Kinocut](https://github.com/KyaniteLabs/kinocut) (Apache 2.0, ativo): fazem operações em arquivos (cortar, juntar, sobrepor). Não são um editor com projeto compartilhado.
- **Remotion:** o [MCP oficial](https://www.remotion.dev/docs/ai/mcp) serve **para administrar licença**, não para fazer vídeo.

## 2. Pronto, adaptado ou do zero?

| Caminho | A favor | Contra |
|---|---|---|
| Usar pronto (WeftCut) | Funciona hoje, quase sem programar | O HTML precisa seguir as regras dele; o produto é "o app de outro" |
| **Adaptar um motor (HyperFrames + MCP próprio)** | HTML continua editável; produto nosso; licença livre | Precisa programar; editor mais simples que um profissional |
| Construir do zero | Controle total | Linha do tempo, prévia, áudio e exportação são meses de trabalho (estimativa minha) |

Outras peças avaliadas:
- [react-timeline-editor](https://github.com/xzdarcy/react-timeline-editor) (MIT, ativo): só o componente da linha do tempo.
- [OpenVideo, antigo DesignCombo](https://github.com/openvideodev/react-video-editor) e [Remotion](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md): grátis para pessoa física ou empresa com **até 3 funcionários**; acima disso, licença paga.
- [Diffusion Studio core](https://github.com/diffusionstudio/core) (MPL-2.0, parado desde 11/2025), [Revideo](https://github.com/midrender/revideo) e [Motion Canvas](https://github.com/motion-canvas/motion-canvas) (MIT, sem envios desde 07/2026): não são editores completos.

**Sobre as licenças (leitura minha, não é parecer jurídico):** MIT e Apache permitem uso comercial. GPL também, mas quem **distribuir** o programa modificado precisa abrir o código. AGPL estende isso a quem oferece o programa **pela internet**. Os vídeos produzidos não herdam essas licenças.

## 3. Como guardar o projeto

**Recomendação: o próprio HTML é a fonte única.** O HyperFrames já define isso: cada elemento tem [identificador, início, duração e trilha](https://hyperframes.heygen.com/concepts/data-attributes) no HTML, e há cenas dentro de cenas.

```
meu-video/
  index.html        linha do tempo (cenas, trilhas, legendas, áudios)
  cenas/*.html      cada cena animada, editável
  midia/            imagens, vozes, músicas, efeitos
  projeto.json      só metadados (formato, fps, idioma). Sem repetir a linha do tempo
  renders/
```

O "vídeo em um único .html" continua possível: é o `index.html`, com as cenas dentro ou ao lado.

- **Por que não um JSON próprio:** teríamos duas versões da verdade (JSON e HTML) para manter iguais.
- **[OpenTimelineIO](https://github.com/AcademySoftwareFoundation/OpenTimelineIO)** (Apache 2.0, maduro): formato de **troca** de cortes entre editores; [aponta para as mídias, não as contém](https://github.com/AcademySoftwareFoundation/OpenTimelineIO#readme). Usar só para exportar a outro editor, se um dia precisar. Que ele não guardaria nossas animações HTML é dedução minha.

**Desfazer e histórico.** O HyperFrames já registra [histórico com autor](https://hyperframes.heygen.com/packages/cli.md): quem mudou, quais arquivos, desfazer a vez de um autor, restaurar um momento. O [editor](https://hyperframes.heygen.com/studio/index.md) tem Ctrl+Z, e o servidor dele guarda [cópias antes de gravar](https://hyperframes.heygen.com/packages/studio-server.md) (10 por arquivo).

**Edições ao mesmo tempo.** O que o HyperFrames faz quando a pessoa e a IA gravam o mesmo trecho no mesmo instante: **não confirmado**. Proposta nossa:
1. Um só "porteiro" grava (o servidor); tela e IA passam por ele.
2. Todo projeto tem um número de versão. A IA diz sobre qual versão está editando; se mudou, o pedido é recusado e ela relê.
3. Edições apontam para o identificador do elemento, nunca "o terceiro clipe".
4. Cada mudança registra quem fez; botão "desfazer o que a IA fez".

Referências que já fazem parecido: WeftCut tem [um único escritor](https://github.com/WeftCut/WeftCut/blob/main/docs/data-model.md#concurrency-single-writer-actor) e [trava o desfazer durante a sessão da IA](https://github.com/WeftCut/WeftCut/blob/main/docs/mcp.md#multi-agent-semantics); CutVoke usa [versão esperada e reserva de edição](https://github.com/frankShan001/CutVoke#readme).

## 4. Converter em MP4 antes do editor?

| | MP4 antes de editar | HTML vivo, render no fim |
|---|---|---|
| Mudar texto, cor, tempo | Refazer a cena e reimportar | Direto |
| Qualidade | Pode recomprimir duas vezes | Uma compressão só |
| Editor | Serve qualquer um | Precisa entender HTML |
| Prévia em cena pesada | Leve | Pode engasgar |
| Resultado | Fixo | Prévia e render podem divergir se o HTML usar relógio ou sorteio |

**Recomendação: HTML vivo.** Para cena pesada, gerar um MP4 provisório escondido só para a prévia, mantendo o HTML como original. O render precisa que cada quadro dependa apenas do tempo (ver [regras do WeftCut](https://github.com/WeftCut/WeftCut/blob/main/docs/motif-authoring.md) e a [repetibilidade do HyperFrames](https://github.com/heygen-com/hyperframes#readme)).

Isso muda o fluxo imaginado (HTML → MP4 → editor): o MP4 passa a ser a **última** etapa. Se Rafael preferir o fluxo original, qualquer editor da tabela serve, mas perde-se a edição das cenas.

## 5. Ferramentas MCP do produto

| Grupo | Ferramentas |
|---|---|
| Projeto | `criar_projeto`, `listar_projetos`, `ler_projeto` (resumo + versão), `duplicar_projeto` |
| Cenas | `criar_cena` (HTML), `ler_cena`, `alterar_cena`, `validar_cena`, `apagar_cena` |
| Linha do tempo | `adicionar_clipe`, `mover`, `aparar`, `dividir`, `cortar_trecho`, `apagar_clipe`, `alterar_propriedade` |
| Legendas | `gerar_legendas`, `editar_legenda`, `estilo_legendas` |
| Áudio | `importar_midia`, `adicionar_audio` (narração, fala, efeito, música), `ajustar_volume`, `baixar_musica_na_fala` |
| Ver | `ver_quadro` (tempo), `ver_folha_de_quadros`, `comparar_antes_depois`, `verificar_problemas`, `medir_audio` |
| Histórico | `desfazer`, `refazer`, `criar_ponto_de_restauracao`, `restaurar`, `ver_mudancas` |
| Render | `iniciar_render`, `status_render`, `cancelar_render`, `listar_renders` |

**Como a IA se corrige:** o MCP permite devolver [imagens no resultado](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), e o HyperFrames já [tira quadros PNG](https://hyperframes.heygen.com/packages/cli.md) sem renderizar tudo. Ciclo: alterar → verificar → ver quadros → ajustar → renderizar. A IA não "ouve": para o áudio, devolver volume, duração e transcrição (dedução).

**Tarefas longas (conferido na especificação [2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28)):**
- Tarefas longas são hoje uma **extensão**, [Tasks](https://modelcontextprotocol.io/extensions/tasks/overview.md) (`io.modelcontextprotocol/tasks`): o servidor devolve um número de tarefa; o programa consulta com `tasks/get`, responde com `tasks/update`, cancela com `tasks/cancel`.
- Existe também o [aviso de progresso](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress), opcional.
- O Claude Code informa [suporte a Tasks a partir da versão 2.1.304](https://code.claude.com/docs/en/mcp), com servidor nessa revisão. A [tabela do site do MCP](https://modelcontextprotocol.io/extensions/client-matrix.md) ainda não marca isso, e não marca a maioria dos outros programas.
- **Por isso:** `iniciar_render` devolve um número na hora e `status_render` consulta (funciona em qualquer programa). Tasks entra como melhoria.

**Segurança:**
- HTML escrito pela IA é **código rodando na máquina**. Rodar isolado, sem acesso à internet e sem ler fora da pasta do projeto; bibliotecas copiadas para o projeto. O WeftCut [faz assim](https://github.com/WeftCut/WeftCut/blob/main/docs/motif-authoring.md). Se o HyperFrames bloqueia a internet no render: não confirmado.
- Servidor só na própria máquina, com chave (ver [servidor do HyperFrames](https://hyperframes.heygen.com/packages/studio-server.md): a API sozinha não autentica).
- Nenhuma ferramenta que aceite comando livre de terminal ou de FFmpeg.
- Pedir confirmação para apagar, publicar ou gastar. A especificação recomenda que [uma pessoa possa negar chamadas](https://modelcontextprotocol.io/specification/2026-07-28/server/tools).
- Texto vindo de fora (site, transcrição, legenda importada) é dado, nunca ordem para a IA.
- Fixar versões e desconfiar de servidores MCP de terceiros ([guia oficial](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/local-server-security)).
- O HyperFrames envia estatísticas de uso; [dá para desligar](https://hyperframes.heygen.com/packages/cli.md) (`hyperframes telemetry disable` ou `DO_NOT_TRACK`). Desligar.

## 6. Licença, atividade e Windows
Estão na tabela comparativa e nas notas das seções 1 e 2. Resumo do que **não** foi confirmado: Windows no Omniclip e no OpenCut novo; MCP nos editores tradicionais; número de mantenedores de cada projeto; qualquer funcionamento real na máquina do Rafael.

## 7. Recomendação

**Plano A: HyperFrames + servidor MCP próprio.**
1. Testar (1 vídeo de 30 s): IA escreve a cena, pessoa ajusta no editor, IA vê o quadro, renderiza no Windows.
2. Criar o MCP com o mínimo: projeto, cena, mover/cortar, ver quadro, render, status.
3. Acrescentar legendas e áudio.
4. Acrescentar proteção contra edição simultânea e isolamento do HTML.

Precisa de Node 22.19+ e FFmpeg ([requisitos](https://github.com/heygen-com/hyperframes#readme)). Para programar, há um [kit de edição](https://hyperframes.heygen.com/sdk/guides/undo-redo-and-patches) e as [peças do editor](https://hyperframes.heygen.com/packages/studio.md).

**Plano B: WeftCut como editor**, se o editor do HyperFrames for fraco para cortes e áudio no teste. Vantagem: MCP, legendas e mixagem prontos. Custo: as cenas precisam virar "Motifs".

**Plano C:** renderizar cada cena em MP4 e editar no CutVoke.

**Riscos**

| Risco | O que fazer |
|---|---|
| HyperFrames muda muito (três versões só em 22/12) | Fixar uma versão; atualizar com teste |
| Projeto de uma empresa que vende o serviço; pode empurrar para o pago | Apache 2.0 permite continuar com a versão fixada |
| Editor pode ser fraco para edição longa e áudio | Teste do passo 1; plano B |
| Edições simultâneas se atropelarem | Porteiro único e número de versão |
| HTML malicioso ou com erro | Isolamento sem internet |
| Projetos alternativos muito novos | Não depender de um só; guardar os arquivos originais |

O projeto de referência ainda não foi recebido; quando chegar, rever esta recomendação.
