# A base do programa

Para quem vai fazer a tela ou ligar uma peça real. A tela e a IA usam **as mesmas operações**, no mesmo servidor.

## Ligar

| Para | Faça |
|---|---|
| Usar | dois cliques em `LIGAR.bat` (abre a tela no Google Chrome); `DESLIGAR.bat` desliga |
| Desenvolver | `npm ci`, `npm run navegador` e `npm run ligar -- --sem-tela` |
| Conferir tudo | `npm run conferir` |
| Dar o MCP ao Claude Code | `claude mcp add gerador-video -- node CAMINHO/programa/mcp/iniciar.ts` |

Os vídeos ficam em `videos/`, fora do Git. A variável `GERADOR_PASTA` troca o lugar; use uma pasta temporária nos testes. Precisa de Node 24.12+, Google Chrome (só para mostrar a tela) e FFmpeg. Os quadros são desenhados por outro navegador, sem janela, que o `LIGAR.bat` baixa na primeira vez ([regra](../CONTRIBUTING.md#navegador)).

## As regras que sustentam o resto

1. **Um arquivo é a verdade:** `videos/<id>/video.json`. O HTML do HyperFrames é gerado dele a cada uso e nunca é editado, então remontar não apaga ajuste. Ao lado fica `video.copia.json`, usada sozinha se o primeiro ficar ilegível.
2. **Ninguém digita segundos.** Tudo entra no começo ou no fim da cena, ou preso a uma palavra: `{"em":"palavra","fala":"f1","palavra":"sino","vez":1}`. Os instantes saem da voz (`programa/modelo/tempo.ts`).
3. **Toda mudança leva `versaoLida`.** Se alguém mudou antes, ela é recusada (`versao_velha`) com a lista do que mudou. Voz ou desenho que ficou pronto não conta: quem edita durante a geração não é recusado. Só `aprovar` exige a versão exata.
4. **Desfazer tira só uma mudança.** Se alguém mexeu no mesmo ponto depois, nada é desfeito e vem `conflito`. Mostre à pessoa e, se ela quiser, repita com `emConflito: "manter_posteriores"`. Desfazer um "desfazer" refaz.
5. **Só a pessoa aprova.** A aprovação vale para aquele conteúdo; qualquer mudança a derruba. Sem ela não há MP4.
6. **Nada é feito duas vezes.** Cada voz e cada desenho fica guardado pelo pedido que o gerou (texto, voz, ações, câmera, cenário, tempos). Voltou ao mesmo pedido, por desfazer ou por escrever igual, ele volta na mesma hora.
7. **O desenho antigo fica na tela** até o novo ficar pronto, com um aviso na prévia. Só a aprovação e o MP4 exigem o novo.
8. **Toda resposta traz `proximo`:** o passo seguinte, em português, pronto para mostrar.

## Como a tela conversa com o servidor

Ponha os arquivos da tela em `tela/` (com `index.html`); o servidor os entrega em `/`. Ela entra por um link de uso único e vale como "pessoa".

| Pedido | Para quê |
|---|---|
| `GET /api` | lista das operações, com a descrição e os campos de cada uma, e o endereço da prévia |
| `POST /api/<operação>` | faz uma operação; o corpo é JSON |
| `GET /eventos` | avisos na hora (EventSource): `video` quando algo muda, `trabalho` quando a fila anda |
| `POST /arquivos?video=ID&nome=foto.jpg` | envia um arquivo (`application/octet-stream`); depois use `adicionar_midia` |
| `GET /exportados/ID/arquivo.mp4` | o MP4 pronto |

```js
async function pedir(operacao, corpo) {
  const r = await fetch(`/api/${operacao}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  return r.json(); // { ok, dados, proximo, imagens? } ou { ok: false, erro: { codigo, mensagem, dados }, proximo }
}
```

Em `ler_cena` e em `ler_video` com `completo`, cada fala traz `voz` e cada cena animada traz `desenho`: `pronta`, `antiga` (mudou depois; o desenho antigo segue tocando) ou `falta`.

Pedir `gerar` de novo durante um trabalho devolve o mesmo trabalho se ele já cobre tudo; se a cena mudou, entra outro na fila e vale o último pedido.

Quando chegar um aviso `video` com versão maior que a sua, leia o vídeo de novo: pode ter sido a IA ou o fim de uma gravação.

### Prévia tocando

```html
<script src="/motor/player.js"></script>
<hyperframes-player src="{previa}{video}/index.html"></hyperframes-player>
```

`{previa}` vem de `GET /api`. O player tem `play()`, `pause()`, `seek(segundos)`, `currentTime`, `duration` e o evento `ready`. Depois de uma mudança, troque o `src` (por exemplo, com `?v=12`) e volte ao mesmo ponto. A página roda presa, sem acesso à tela: para saber quando cada peça acontece, use `linha_do_tempo`; para saber **onde** ela está, pergunte à prévia por mensagem:

```js
const previa = player.shadowRoot.querySelector('iframe').contentWindow;
previa.postMessage({ para: 'previa', pedido: 'pecas', numero: 1 }, '*');
// volta em "message": { de: 'previa', numero: 1, cena, pecas: [{ id, dentroDe, x, y, largura, altura, aparece, letra }] }, em % da imagem
previa.postMessage({ para: 'previa', pedido: 'experimentar', peca: 't1', estilo: { left: '30%' } }, '*'); // só enquanto arrasta; nada é salvo
```

## Do protótipo para as operações

| Na tela | Operação |
|---|---|
| Criar | `opcoes`, `criar_do_tema`, `acompanhar_geracao`, `aprovar` (`roteiro`) |
| Escrever o próprio roteiro | `criar_video`, `salvar_roteiro`, `produzir` |
| Meus vídeos | `listar_videos`, `copiar_video`, `apagar_video` (vai para a lixeira), `listar_lixeira`, `recuperar_video` |
| Trocar a fala | `alterar_cena` com `ajustes: [{"id":"f1","texto":"..."}]`, depois `gerar` (`vozes`) |
| Mudar texto, tamanho, cor ou lugar | `alterar_cena` com `ajustes` |
| Prender à palavra, com as palavras na linha do tempo | `linha_do_tempo`, `prender` |
| Dividir, duplicar, apagar, mudar a ordem | `dividir_cena`, `duplicar_cena`, `apagar_cena`, `mover_cena` |
| Trocar foto | `buscar_imagens`, `usar_imagem`, `alterar_cena` |
| Sons, visual, legenda | `alterar_cena` (sons da cena), `aparar_som`, `dividir_som`, `ajustar_trilha` (volume e mudo), `ajustar_video` (música, estilo, legenda) |
| Elenco | `mudar_personagem` |
| Lugar, hora e clima | `mudar_cenario` |
| Pontos para arrumar | `verificar` (na hora) e `conferir_imagem` (mede a imagem, alguns segundos) |
| Desfazer e histórico | `historico`, `desfazer` |
| Conferir e gerar MP4 | `aprovar` (`voz` ou `video`), `gerar` (`mp4`), `acompanhar_geracao`, `cancelar_geracao` |
| Mexer numa história animada | `alterar_cena` com `acoes`, `camera`, `cenario`; depois `gerar` (`animacoes`) |

Botões de desfazer e refazer: `historico` devolve `botoes: { desfazer, refazer }`, cada um com o número a mandar para `desfazer`, ou `null` se não há o que fazer.

`listar_videos` pode trazer `comProblema`: vídeos que não abriram, com o motivo. Mostre-os na lista; nunca os esconda.

Para ter o que mostrar: `criar_exemplo` com `sino_da_padaria` ou `de_onde_vem_a_chuva`.

## Operações da tela aprovada (#36)

Contrato fechado. "Etapa" diz em que PR cada uma chega; `GET /api` mostra as que já existem no programa ligado. As que mudam o vídeo pedem também `video` e `versaoLida`; as marcadas com * pedem só `video`.

| Etapa | Operação | Campos | Volta em `dados` |
|---|---|---|---|
| 1 | `mudar_personagem` | `personagem` e o que muda: `nome`, `voz`, `velocidade`, `volume`, `mudo`, `roupa`, `cor`, `jeito`, `aparencia` | `personagem` |
| 1 | `ajustar_trilha` | `trilha` (`narracao`, `personagens`, `efeitos`, `musica` ou `personagem:ID`), `volume`, `mudo` | `mixagem` |
| 1 | `aparar_som` | `cena`, `som`, `corte`, `duracao` (segundos dentro do arquivo; `null` vai até o fim) | |
| 1 | `dividir_som` | `cena`, `som`, `em` (segundos desde o começo do trecho) | `somNovo` |
| 1 | `mudar_cenario` | `cenas` (sem ele, todas as animadas), `lugar`, `hora`, `clima`, `cenario` | |
| 1 | `corrigir_licenca` | `midia`, `licenca` (só o que muda) | `licenca` |
| 1 | `tirar_midia` | `midia` | |
| 2 | `criar_do_tema` (sem `video`) | `tema`, `tipo`, `duracao` (15 a 600 s), `formato`, `visual`, `narrador` (id de voz), `personagens`, `conferirRoteiro` (padrão `true`) | `video`, `trabalho`. Com `conferirRoteiro: false`, o resultado do trabalho traz `trabalhoSeguinte` |
| 2 | `reescrever_roteiro` | `pedido` (o que mudar, em texto), `duracao` | `trabalho` |
| 2 | `aprovar` com `oQue: "roteiro"` (só a pessoa) | | `aprovado`, `trabalho`: vozes, fotos e desenhos começam sozinhos |
| 2 | `produzir` * | | `trabalho`: faz tudo que falta, na ordem |
| 3 | `copiar_video` * | `titulo` | `video` (o novo) |
| 3 | `listar_lixeira` (sem `video`) | | `videos: [{ item, video, titulo, quando }]`. `apagar_video` também devolve o `item`, para um botão "desfazer" |
| 3 | `recuperar_video` (sem `video`) | `item` | `video` |
| 3 | `exportar_legenda` * | `formato` (`srt` ou `vtt`) | `nome`, `texto`, `medida` (`false`: falta voz, os tempos vão mudar) |
| 3 | `exportar_creditos` * | | `nome`, `texto`, `faltam` |
| 3 | `consertar_aviso` | `aviso` (o `id` que vem em `verificar`) ou `todos` | `feito`, `trabalho` se precisar gerar |
| 3 | `aceitar_aviso` (só a pessoa) | `aviso`, `aceito` (padrão `true`) | |
| 4 | `andamento` * | | `pecas: [{ tipo, cena, fala, estado, temAntiga, erro, faltaSegundos }]`, `faltaSegundos` |
| 4 | `voltar_para` | `mudanca` (número do histórico) | |
| 4 | `regravar_fala` * | `fala` | `trabalho` |
| 4 | `ouvir_voz` (sem `video`, só a pessoa) | `voz`, `velocidade`, `texto` | `som` (WAV em base64), `duracao` |

Campos novos em peças que já existiam, todos por `alterar_cena`:

- **Ação:** `expressao`, em texto livre (alegre, triste, surpreso...).
- **Câmera:** `plano: "de_baixo"`. "Seguindo" é `movimento: "acompanha"`.
- **Cenário da cena:** `lugar`, `hora` (`manha`, `tarde`, `noite`) e `clima` (`limpo`, `neve`, `vento`, `chuva`). `cenario` guarda o resto da descrição.
- **Som:** `corte`, `duracao` e `atraso`. O `atraso` é do programa: mantém junto um som dividido.
- **Cena de fotos:** `busca`, o texto que `produzir` usa para achar a foto (muda em `campos`).
- **Foto (etapa 4):** `zoom`, de 1 a 3.
- **Cena:** `ar` (`nenhum`, `vento`, `chuva`, `poeira`, `bolhas`), em `campos`. Vale nos dois tipos.
- **Texto:** `entrada` ganhou `digita` (letra por letra) e `conta` (o número sobe até o valor; texto sem número só aparece).

### O que está sendo refeito

`andamento` lista só o que falta: `tipo` (`voz`, `foto` ou `desenho`) e `estado` (`falta`, `na_fila`, `fazendo` ou `falhou`, com o motivo em `erro`). Lista vazia: tudo pronto. Os segundos são aproximados e se acertam com o uso. Leia de novo a cada aviso `trabalho`.

Uma peça que falha não para as outras; depois de três falhas seguidas o trabalho para, porque o problema é o motor. O que ficou pronto entra, e `produzir` refaz só o que falta.

### Avisos

`verificar` traz em cada problema: `id`, `nivel`, `texto`, `resolver`, `conserto` (o texto do botão, ou `null` se precisa de uma escolha) e `aceito`. Esconda os aceitos. `aceitar_aviso` só vale para `olhar`; se o motivo mudar, o aviso volta. Aceitar não derruba a aprovação do vídeo.

### Criar com um clique

1. `criar_do_tema` responde na hora, com o vídeo ainda vazio e o trabalho `roteiro` (cerca de 20 s para 30 s de vídeo).
2. O roteiro pronto fica esperando o OK: `aprovado.roteiro` é `null` e nenhuma fala tem voz.
3. `aprovar` com `oQue: "roteiro"` começa o trabalho `produzir`: vozes, fotos, desenhos. Mudar uma fala derruba o OK do roteiro, mas não para o que já anda.
4. Foto que não se acha não derruba o resto: vira o aviso `sem_foto`.

Se o roteiro falhar, o vídeo continua na lista, vazio; `reescrever_roteiro` tenta de novo. Se alguém mexer nas cenas enquanto ele é escrito, nada é trocado.

Quem escreve é o Claude Code instalado no computador, com a conta em que a pessoa já entrou. Ele recebe só texto e devolve só texto: sem ferramentas, arquivos, MCP ou chave de API, e a resposta é conferida pelo formato em `programa/modelo/roteiro.ts`. Usa o limite do plano da pessoa. `GERADOR_MODELO` troca o modelo (padrão: `sonnet`) e `GERADOR_CLAUDE`, o caminho do programa.

Em `ajustar_video`, um personagem enviado troca o antigo por inteiro. Para mudar um campo só, use `mudar_personagem`; para volume e mudo, `ajustar_trilha`.

## Imagens reais (já ligada)

`buscar_imagens` procura no Wikimedia Commons, no Pexels (só com chave) e no Openverse. `usar_imagem` baixa o arquivo para a pasta do vídeo. Só entra domínio público, CC0, CC BY e a licença do Pexels.

- **Texto da busca:** alternativas separadas por `|`, da específica à ampla: `Mercado Ver-o-Peso Belém | feira de peixe | fish market`.
- **Cada achado traz:** título, autor, licença com link, página, data, `credito` (linha pronta), `precisaDeCredito` e `avisos`. Os avisos gerais (fonte fora, sem chave) vêm no primeiro.
- **`miniatura`** é um link da fonte, só para a lista de escolha. A prévia e o vídeo usam sempre o arquivo baixado.
- **Créditos do vídeo:** `creditosDoVideo(mídias)`, em `programa/encaixes/imagens.ts`. A operação `exportar_creditos` entrega esse texto.
- **Vídeos curtos:** a peça já busca e baixa (`tipo: "video"`), mas `buscar_imagens` ainda não pede vídeo e `usar_imagem` ainda recusa.
- **Escolhas da pessoa:** chave do Pexels, fontes ligadas e compartilha-igual ficam nas [Configurações](#configurações-50). O que estava em `videos/_imagens/config.json` ou na variável `PEXELS_API_KEY` é trazido uma vez, ao ligar o programa, e a chave sai do arquivo antigo.
- **Limites:** o Openverse sem chave aceita cerca de 10 buscas por dia; o programa só o usa quando falta resultado. O Wikimedia pede um contato na identificação; o programa manda uma genérica, e a fonte pode passar a recusar. As buscas ficam guardadas por 24 h.
- **Quem escolhe a foto automática** é a IA que escreve (o Claude Code): para cada cena ela vê a fala, a busca e até 6 miniaturas, várias cenas em um pedido só, e diz quais servem, ou nenhuma. Ela recebe só texto e imagem, sem ferramentas nem arquivos (`programa/encaixes/olheiro-claude.ts`). Sem resposta, entra a primeira da lista. Se uma fonte pedir pausa de até 2 minutos, o programa completa as fotos no fim.
- A IA pode errar: confira antes de aprovar. A [prova com cinco assuntos](../programa/encaixes/imagens-prova.md) mostra o que esperar.

## Configurações (#50)

Nenhuma destas operações pede `video` ou `versaoLida`: valem para o programa todo e não entram no histórico dos vídeos.

| Operação | Quem | Campos | Volta em `dados` |
|---|---|---|---|
| `ler_configuracoes` | todos | | `conexoes`, `preferencias`, `padroes`, `voz`, `podeGuardarChave`, `avisos` |
| `salvar_chave` | só a pessoa | `conexao`, `chave` | `conexao` (já testada) |
| `testar_conexao` | só a pessoa | `conexao` | `conexao` |
| `apagar_chave` | só a pessoa | `conexao` | `conexao` |
| `ligar_conexao` | todos | `conexao`, `ligada` | `conexao` |
| `mudar_preferencias` | todos | só o que muda: `aceitarCompartilhaIgual`, `modeloDeEscrita` (`haiku`, `sonnet`, `opus`), `vozPadrao` (id de voz ou `null`) | `preferencias` |
| `mudar_padroes` | todos | só o que muda: `tipo`, `formato`, `duracao`, `estilo`, `conferirRoteiro` | `padroes` |
| `estado_do_programa` | todos | | `versao`, `espaco: { videos, lixeira, sobras }` em bytes, `navegadorDeDesenho` (`true` se instalado); para a tela, também `pasta` |
| `limpar_sobras` | só a pessoa | | `liberado` em bytes |

Cada conexão vem assim:

```json
{
  "id": "pexels",
  "nome": "Pexels",
  "grupo": "imagens",
  "paraQue": "Fotos e vídeos de banco, com licença livre.",
  "ligada": true,
  "usaChave": true,
  "chave": { "final": "x7Qa", "quando": "2026-12-23T12:00:00.000Z" },
  "ondePegar": "https://www.pexels.com/api/",
  "situacao": "funcionando",
  "mensagem": "Respondeu ao teste.",
  "testadaEm": "2026-12-23T12:00:05.000Z"
}
```

- `situacao`: `funcionando`, `sem_teste`, `sem_chave`, `no_limite`, `com_erro` ou `desligada`. Mostre `mensagem` junto.
- `grupo`: `imagens` ou `escrita`. Mostre os grupos que vierem: um serviço novo (outra fonte, imagem ou vídeo com IA) aparece na lista sem mudar a tela, e só entra nela quando funcionar.
- `chave` é `null` se não há chave. `final` são as 4 últimas letras e só vai para a tela, nunca para a IA. A chave inteira não volta em resposta nenhuma: o campo de colar começa sempre vazio.
- `avisos` é uma lista de frases prontas para mostrar no alto da tela. Hoje avisa quando um arquivo de configurações estava estragado e a cópia foi usada. Vale até o programa ser desligado.
- `podeGuardarChave: false` quer dizer que este computador não tem a proteção do Windows; esconda o campo da chave.
- O aviso `configuracoes`, em `/eventos`, chega quando algo muda. Ele vem vazio: leia de novo.
- As chaves ficam em `%LOCALAPPDATA%\GeradorDeVideo` (troque com `GERADOR_AJUSTES`; **use uma pasta provisória nos testes**), fechadas pela proteção do Windows para o usuário atual. Uma IA com acesso livre ao computador, rodando como o mesmo usuário, conseguiria abri-las por fora do programa.
- Serviço novo é mais um item em `programa/ajustes/conexoes.ts`, com um teste que fale de verdade com ele.
- Os padrões valem para `criar_do_tema` e `criar_video` quando o campo não é enviado.

## Motor 3D (já ligado, se instalado)

`npm run motor3d` instala o Python do motor em `.cache/motor3d`, dentro do projeto (cerca de 450 MB; precisa do Python 3.12). Sem ele, o programa usa os quadrados coloridos de teste. O motor vem do [animation-engine](../motor3d/MUDANCAS.md), com licença Apache 2.0.

- **A cena é só dados, e o que existe está num catálogo.** `motor3d/catalogo.json` lista ações, objetos, lugares, expressões e traços dos personagens. `programa/modelo/catalogo.ts` transforma o texto do vídeo ("entrega o pão para a Cida") em itens dessa lista; o motor confere o pedido com a mesma lista e nunca interpreta texto.
- **Toda ação nasce de uma palavra:** o corpo se prepara um pouco antes, o gesto bate na palavra e quem está perto reage. A boca forma os sons de cada palavra pela escrita.
- **Limites:** todo personagem é uma pessoa (não há bichos nem coisas que falam), os personagens só se tocam ao entregar um objeto, e ninguém senta, deita ou sobe em nada.
- **Pedido que não existe não trava.** O programa usa o mais parecido (`parecidas`, no catálogo; em último caso, uma pessoa conversando ou um campo) e `verificar` traz um aviso "olhar": `acao_parecida`, `objeto_parecido`, `lugar_parecido`, `personagem_parecido`, `acao_sem_personagem` ou `cena_lotada`. `opcoes` devolve a lista em `historiaAnimada`.
- **O escritor só escolhe da lista:** o formato do roteiro aceita apenas os nomes do catálogo. No vídeo eles ficam escritos em português comum ("entrega o pão"), para a pessoa ler e mudar.
- **Coisa nova no catálogo** é código nosso, revisado: a ação entra em `catalogo.json`, em `atuacao.py` e na lista `FRASES` de `catalogo.ts`; o lugar, em `lugares.py`; o objeto, em `objetos.py`. Para olhar: `python -I motor3d/folha.py PASTA nome`.
- **Código não entra.** `criar_cena` e `alterar_cena` recusam o campo `codigo`, e o motor recusa um pedido com qualquer campo ou valor que ele não conheça. Vídeo antigo que tenha código abre sem perder nada: o código não roda, e `verificar` traz o aviso `codigo_ignorado`. O campo continua no arquivo, vazio, para os vídeos já salvos abrirem.
- **Segunda proteção:** depois de tudo aberto, uma trava do Python tira do motor a internet, os outros programas e os arquivos de fora. Não é uma parede do sistema operacional, mas nada que venha do vídeo é executado.
- **Qualidade:** 1280 × 720 (`normal`). `GERADOR_3D=rascunho` desenha em 640 × 360. Trocar a qualidade não refaz o que já está pronto.
- **Placa de vídeo:** sem memória livre, o trabalho espera até 15 minutos e avisa.
- `GERADOR_PYTHON` usa outro Python que já tenha as peças.

## MP4 final (já ligado)

`gerar` com `oQue: "mp4"` só começa com a aprovação da pessoa para aquela versão exata, e confere tudo de novo quando sai da fila. O arquivo fica em `exportados/ID-vVERSAO.mp4`, dentro da pasta do vídeo: 1920 × 1080 (ou em pé, ou quadrado), 30 quadros por segundo, H.264 e AAC.

- **Volume:** vai para −14 LUFS, com pico abaixo de −1 dB. O equilíbrio entre voz, música e efeitos não muda.
- **Conferência:** se o arquivo sair com quadros a menos, outro tamanho ou sem som, ele não é entregue, e o erro diz o motivo.
- **Tempo:** nos testes, 12 s de vídeo levaram 85 s, com o computador em uso.
- **Teste de verdade:** `npm run testes:mp4` (cerca de um minuto) exporta duas vezes um vídeo do próprio teste e compara quadro a quadro. Ele não roda no GitHub.
- Enquanto a voz for a de teste, nenhum vídeo pode ser aprovado, então nenhum MP4 sai pela tela.

## O que ainda é de mentira

Os formatos estão em `programa/encaixes/tipos.ts`. Ligar uma peça real é escrever um objeto com aquele formato e trocar uma linha em `programa/encaixes/index.ts`.

| Peça | Hoje | A real recebe e devolve |
|---|---|---|
| Voz | apitos | texto, jeito, voz e velocidade; devolve um WAV |
| Instante das palavras | conta de letras | o WAV e as palavras; devolve início e fim de cada uma, na mesma ordem |

Voz ou animação feita por peça de mentira impede a aprovação do vídeo.

## Do protótipo, ainda falta na montagem

- a figura falante com boca que mexe;
- aparar o áudio de uma fala e baixar a música sozinha durante a voz;
- pedir à IA dentro da tela: hoje a conversa é pelo Claude, com o MCP.

## Segurança

O servidor atende só este computador e recusa outros sites. Cena em HTML aceita só desenho, sem script nem internet. Nada é lido fora da pasta do vídeo. A trava da aprovação vale para as ferramentas do programa; uma IA com acesso livre aos arquivos do computador poderia mexer na pasta por fora.
