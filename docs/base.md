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
| Criar | `opcoes`, `criar_video`, `salvar_roteiro`, `gerar` (`vozes`) |
| Meus vídeos | `listar_videos`, `apagar_video` (vai para a lixeira) |
| Trocar a fala | `alterar_cena` com `ajustes: [{"id":"f1","texto":"..."}]`, depois `gerar` (`vozes`) |
| Mudar texto, tamanho, cor ou lugar | `alterar_cena` com `ajustes` |
| Prender à palavra, com as palavras na linha do tempo | `linha_do_tempo`, `prender` |
| Dividir, duplicar, apagar, mudar a ordem | `dividir_cena`, `duplicar_cena`, `apagar_cena`, `mover_cena` |
| Trocar foto | `buscar_imagens`, `usar_imagem`, `alterar_cena` |
| Sons, visual, legenda | `alterar_cena` (sons da cena), `ajustar_video` (volumes, música, estilo, legenda) |
| Pontos para arrumar | `verificar` (na hora) e `conferir_imagem` (mede a imagem, alguns segundos) |
| Desfazer e histórico | `historico`, `desfazer` |
| Conferir e gerar MP4 | `aprovar` (`voz` ou `video`), `gerar` (`mp4`), `acompanhar_geracao`, `cancelar_geracao` |
| Mexer numa história animada | `alterar_cena` com `acoes`, `camera`, `cenario`; depois `gerar` (`animacoes`) |

Botões de desfazer e refazer: `historico` devolve `botoes: { desfazer, refazer }`, cada um com o número a mandar para `desfazer`, ou `null` se não há o que fazer.

`listar_videos` pode trazer `comProblema`: vídeos que não abriram, com o motivo. Mostre-os na lista; nunca os esconda.

Para ter o que mostrar: `criar_exemplo` com `sino_da_padaria` ou `de_onde_vem_a_chuva`.

## Imagens reais (já ligada)

`buscar_imagens` procura no Wikimedia Commons, no Pexels (só com chave) e no Openverse. `usar_imagem` baixa o arquivo para a pasta do vídeo. Só entra domínio público, CC0, CC BY e a licença do Pexels.

- **Texto da busca:** alternativas separadas por `|`, da específica à ampla: `Mercado Ver-o-Peso Belém | feira de peixe | fish market`.
- **Cada achado traz:** título, autor, licença com link, página, data, `credito` (linha pronta), `precisaDeCredito` e `avisos`. Os avisos gerais (fonte fora, sem chave) vêm no primeiro.
- **`miniatura`** é um link da fonte, só para a lista de escolha. A prévia e o vídeo usam sempre o arquivo baixado.
- **Créditos do vídeo:** `creditosDoVideo(mídias)`, em `programa/encaixes/imagens.ts`. Ainda falta uma operação que entregue esse texto à tela e à IA.
- **Vídeos curtos:** a peça já busca e baixa (`tipo: "video"`), mas `buscar_imagens` ainda não pede vídeo e `usar_imagem` ainda recusa.
- **Escolhas da pessoa:** em `videos/_imagens/config.json` (fora do Git): `{"pexelsChave": "...", "aceitarCompartilhaIgual": false}`. A chave também vale pela variável `PEXELS_API_KEY`.
- **Limites:** o Openverse sem chave aceita cerca de 10 buscas por dia; o programa só o usa quando falta resultado. O Wikimedia pede um contato na identificação; o programa manda uma genérica, e a fonte pode passar a recusar. As buscas ficam guardadas por 24 h.
- O programa não olha a imagem: confira antes de aprovar. A [prova com cinco assuntos](../programa/encaixes/imagens-prova.md) mostra o que esperar.

## O que ainda é de mentira

Os formatos estão em `programa/encaixes/tipos.ts`. Ligar uma peça real é escrever um objeto com aquele formato e trocar uma linha em `programa/encaixes/index.ts`.

| Peça | Hoje | A real recebe e devolve |
|---|---|---|
| Voz | apitos | texto, jeito, voz e velocidade; devolve um WAV |
| Instante das palavras | conta de letras | o WAV e as palavras; devolve início e fim de cada uma, na mesma ordem |
| Motor 3D | quadrados coloridos | a cena, com falas, ações e câmera já em segundos; devolve um bloco de vídeo sem voz, música ou legenda |
| MP4 final | desligado | a pasta montada; devolve o MP4 |

Voz ou animação feita por peça de mentira impede a aprovação do vídeo. O campo `codigo` da cena animada é programa: a peça real precisa rodá-lo isolado, sem internet e só na pasta do trabalho.

## Do protótipo, ainda falta na montagem

- a figura falante com boca que mexe, os efeitos "no ar" (vento, chuva, poeira, bolhas) e as entradas "digita" e "conta";
- aparar o áudio de uma fala e baixar a música sozinha durante a voz;
- pedir à IA dentro da tela: hoje a conversa é pelo Claude, com o MCP.

## Segurança

O servidor atende só este computador e recusa outros sites. Cena em HTML aceita só desenho, sem script nem internet. Nada é lido fora da pasta do vídeo. A trava da aprovação vale para as ferramentas do programa; uma IA com acesso livre aos arquivos do computador poderia mexer na pasta por fora.
