# Motor 3D: de onde veio e o que mudou

A pasta `engine/` vem do [animation-engine](https://github.com/nocodehack/animation-engine), versão `6f31782`, de NoCodeHack, sob a licença Apache 2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). A fonte Fredoka tem licença própria ([OFL](engine/fonts/OFL.txt)).

## Arquivos alterados em `engine/`

| Arquivo | Mudança |
|---|---|
| `camera/__init__.py`, `renderer/__init__.py`, `shaders/common.glsl`, `shaders/finish.frag.glsl` | Qualquer proporção de tela, não só em pé |
| `renderer/__init__.py` | Escolha de quantas amostras por quadro; saíram a legenda e as conferências |
| `characters/__init__.py`, `shaders/costume.glsl` | Boca que abre e fecha durante a fala |
| `characters/__init__.py`, `characters/presets.py`, `shaders/atores.glsl`, `shaders/model.frag.glsl` | Rosto contínuo, roupas do catálogo e materiais de qualquer cor |
| `shaders/model.frag.glsl` | Chão e objetos coloridos recebem a sombra dos personagens |
| `lighting/__init__.py` | Luzes a mais |
| `environments/__init__.py` | Placa da loja um pouco à frente |

Não vieram: voz (falava com a ElevenLabs), som, exportação, conferências, comandos de terminal, exemplos e as vozes dos exemplos.

## O que é nosso

| Arquivo | Para quê |
|---|---|
| `catalogo.json`, `catalogo.py` | A lista do que existe, e a conferência do pedido contra ela |
| `cena_pronta.py` | Quem fica onde, o que passa de mão em mão, sino, bola de neve, clima e câmera |
| `atuacao.py` | Como cada ação é representada: preparo, gesto na palavra e reação de quem está perto |
| `bonecos.py`, `cabecas.py`, `boca.py` | Corpo, rosto, cabelo, chapéu e a boca que forma os sons |
| `lugares.py`, `objetos.py`, `formas.py` | Cenários, objetos e as formas simples de que são feitos |
| `folha.py` | Folha de quadros para olhar cada ação; não entra em vídeo |
| `desenhar.py`, `isolamento.py` | A entrada do motor e a trava |

Corpos, rostos, mãos, sino, pão, sineta e bola de neve saíram do nosso filme de teste "O sino da padaria", aprovado pelo Rafael.
