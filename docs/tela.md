# A tela: o que construir

Desenho de referência: [protótipo](../prototipo-tela/LEIA-ME.txt). Abra `prototipo-tela/index.html` no Chrome.
Cada ação abaixo deve virar **uma operação** do programa, com o mesmo efeito quando pedida pela tela ou pela IA. Os nomes são sugestão.

## Regras que valem para tudo

- **Um clique até o vídeo.** O automático é o padrão; ajustar é opcional.
- **Efeitos e ações se prendem a palavras**, não a segundos.
- **Na hora:** texto, voz, legenda, som, ordem e corte.
- **Refaz a cena em segundo plano:** personagem, ação, expressão, câmera, cenário, palavra que dispara ou voz que mudou o tempo da ação. A versão antiga continua tocando e nada trava.
- **Uma versão já desenhada volta na hora** (desfazer não redesenha).
- **Tudo que a IA muda** mostra antes e depois e pode ser desfeito sem perder o que a pessoa mexeu depois.
- **Um vídeo pode misturar** cenas dos dois tipos.

## Telas

| Tela | O que tem | Estados |
|---|---|---|
| **Criar** | Tema, tipo de vídeo com prévia em movimento, ideias dos dois tipos, nichos, formato, duração, narrador. Imagens reais: estilo. História: personagens | Sem tema, com tema, ideia escolhida, nichos abertos |
| **Andamento** | Uma cena por quadro, com voz e palavras marcadas | Na fila, fazendo, esperando o OK do roteiro, pronto |
| **Editor** | Prévia, tira de cenas ou linha do tempo, painel com abas | Editando, tocando, cena sendo refeita, vendo como era |
| **Conferir** | Mesma tela do editor, com lista do que falta | Falta algo, aprovado, gerando, MP4 pronto |
| **Meus vídeos** | Lista com procura | Sendo feito, pronto para ver, em edição, MP4 gerado |

Fases do andamento:

- **Imagens reais:** roteiro, voz, tempo das palavras, imagens e cenas, sons e legenda.
- **História animada:** história, vozes, tempo das palavras, personagens e cenário, cenas em rascunho (a mais difícil primeiro), sons e legenda.

## Componentes do editor

| Componente | Imagens reais | História animada |
|---|---|---|
| Prévia | Texto, foto e personagem editáveis na imagem | Clique abre câmera, expressão e palavra |
| Aba Cena | Fala, foto, entrada, efeito no ar, duração | Falas, ações, expressão, câmera, lugar, hora, clima, duração |
| Aba Elenco | Não aparece | Nome, roupa, cor, jeito, voz e ouvir |
| Aba Sons | Volumes, narrador, música, efeitos | Igual, com um volume por personagem |
| Aba Visual | Estilo, cor, legenda, formato | Lugar, hora e clima de todas as cenas, legenda, formato |
| Aba Pedir à IA | Conversa | Conversa |
| Linha do tempo | Cenas, narração, falas, efeitos, música, legenda | Igual, com **uma trilha de fala por personagem** |
| Aviso "Refazendo a cena 3" | Só se houver cena animada | Quantas faltam, tempo e lista |

## Ações dos dois tipos

| Ação na tela | Operação sugerida | Efeito |
|---|---|---|
| Criar vídeo | `video_criar(tipo, tema ou ideia, formato, duração, narrador, estilo)` | Entra na fila |
| Aprovar o roteiro | `roteiro_aprovar` | Libera a voz |
| Cancelar | `producao_cancelar` | Descarta |
| Abrir, renomear, copiar, apagar vídeo | `video_abrir`, `video_renomear`, `video_copiar`, `video_apagar` | Apagar pede confirmação ou permite desfazer |
| Mudar a fala | `fala_mudar(fala, texto)` | Regrava e acha as palavras presas |
| Mudar a voz de uma fala ou do narrador | `fala_voz`, `narrador_mudar` | Recalcula tempos |
| Prender ou soltar de uma palavra | `prender(alvo, fala, palavra)`, `soltar(alvo)` | História: refaz a cena |
| Nova cena, duplicar, dividir, apagar, mover | `cena_criar(tipo)`, `cena_duplicar`, `cena_dividir`, `cena_apagar`, `cena_mover` | Cena animada nova começa em esboço |
| Duração e entrada da cena | `cena_duracao`, `cena_entrada` | Esticar uma animada refaz a cena |
| Colocar, mudar ou apagar texto na tela | `texto_criar`, `texto_mudar`, `texto_apagar` | Na hora |
| Volume e mudo de cada trilha | `trilha_volume(trilha, valor)`, `trilha_mudo` | Trilha: `narr`, `fala:pessoa`, `efeito`, `musica` |
| Colocar, mover, aparar, dividir, apagar som | `som_criar`, `som_mover`, `som_aparar`, `som_dividir`, `som_apagar` | Na hora |
| Trocar a música | `musica_trocar` | Na hora |
| Legenda | `legenda_mudar(ligada, destaque, tamanho, lugar)` | Na hora |
| Formato | `formato_mudar` | História: refaz todas |
| Desfazer, refazer, voltar a um ponto | `desfazer`, `refazer`, `historico_ir` | Na hora |
| Desfazer só o que a IA mudou | `mudanca_desfazer(mudança)` | Mantém o resto |
| Ver avisos e consertar | `avisos_listar`, `aviso_consertar`, `aviso_aceitar` | |
| Marcar que viu, ouviu e aprovou | `conferencia_marcar` | Só a pessoa aprova |
| Gerar MP4 | `mp4_gerar` | Exige aprovação e nenhuma cena sendo refeita |
| Baixar legenda e créditos | `legenda_exportar`, `creditos_exportar` | |

## Só de imagens reais

| Ação na tela | Operação sugerida |
|---|---|
| Procurar e trocar foto, usar foto do computador | `foto_procurar`, `foto_trocar`, `foto_enviar` |
| Enquadrar e mover a foto | `foto_enquadrar(zoom, ponto, movimento)` |
| Estilo, cor do tema, efeito no ar | `estilo_mudar`, `cor_mudar`, `cena_ar` |
| Itens de passos e comparação | `item_mudar` |

## Só de história animada

| Ação na tela | Operação sugerida | Refaz |
|---|---|---|
| Nome do personagem | `personagem_mudar(id, nome)` | Não |
| Voz do personagem | `personagem_mudar(id, voz)` | Só cenas em que o tempo da ação mudou |
| Roupa, cor, jeito | `personagem_mudar(id, roupa, cor, jeito)` | Cenas em que aparece |
| Quem faz, o que faz, expressão | `acao_mudar(cena, ação, quem, faz, expressão)` | A cena |
| Colocar ou tirar ação | `acao_criar`, `acao_apagar` | A cena |
| Câmera: aberta, média, perto, de baixo, seguindo | `camera_mudar(cena, câmera)` | A cena |
| Câmera muda em uma palavra | `camera_mudar(cena, câmera, fala, palavra)` | A cena |
| Lugar, hora, clima (uma cena ou todas) | `cenario_mudar(cenas, lugar, hora, clima)` | As cenas citadas |
| Ver o que está sendo refeito | `refazer_listar` | Não |

## Estados de uma cena animada

`esboço` → `desenhando` → `pronta` → (mudou) `refazendo, com a antiga na tela` → `pronta`

- Guardar por versão: ações, câmera, cenário, elenco, formato, tempos das palavras e duração. Pedido igual a uma versão guardada não redesenha.
- Se a pessoa mudar de novo durante o trabalho, vale o último pedido.
- Tempo estimado: no [teste do motor](../pesquisa/07-animation-engine.md), o rascunho levou cerca de 2 s de máquina por segundo de vídeo.
- **Falta desenhar:** o que mostrar quando uma cena falha ao ser refeita. O protótipo não simula falha.

## Trocar a história de exemplo

"O sino da padaria" ainda espera a aprovação do Rafael. Falas, ações, elenco e enquadramentos ficam só em `prototipo-tela/js/historia-sino.js`; os quadros, em `prototipo-tela/midia/historias/sino`, refeitos por `prototipo-tela/ferramentas/trazer-historia.py`.
