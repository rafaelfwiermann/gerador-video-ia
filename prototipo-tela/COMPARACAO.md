# Protótipo comparado com o PANDORA Studio

Feita em 22/12/2026. A imagem lado a lado tem telas do PANDORA e por isso fica fora do repositório. Esta comparação trata do tipo "Imagens reais"; as histórias animadas vieram depois.

**Como contei.** No nosso, cliques reais num teste automático. No PANDORA, só leitura do código das telas (versão 1.5.2) e das imagens; o programa não foi executado, então o número dele pode variar.

## Do tema ao vídeo pronto

| | PANDORA, "100% automático", aceitando tudo | Nosso protótipo |
|---|---|---|
| Cliques depois de ter o tema | **6** (7 se o automático não estiver ligado) | **1** |
| Telas em que é preciso clicar | **6**: Início, Ideia, Tamanho, Motion, Material, Roteiro | **1**: Criar |
| Itens no menu | 12 ou mais | 2 |
| Funções marcadas "em breve" ou "só na Pro" | várias por tela | nenhuma |

Caminho no PANDORA: Enviar, "Não" (referência), Seguir para o Motion, Seguir para o Material, Seguir para o Roteiro, Escrever o roteiro. Fontes: `Inicio.jsx` (função `enviar`), `Ideia.jsx`, `Tamanho.jsx`, `Motion.jsx`, `Material.jsx`, `RoteiroSem.jsx`, `dadosRoteiro.js`.

## Onde ficou mais simples

- **Três lugares:** Criar, o vídeo e Meus vídeos. O vídeo nasce, é editado e conferido no mesmo ponto.
- **A IA vem até a pessoa:** sugestões na fala, na cena, no texto, na foto, na linha do tempo e no tema. Um clique aplica, mostra o antes e pode ser desfeito sem perder o que a pessoa mexeu depois.
- **Problemas aparecem sozinhos**, com o conserto ao lado.
- **Edição na própria imagem.** No PANDORA, mudar o texto de um cartão exige gravar a cena de novo.
- **Voz e imagem amarradas por palavra**, visível e fácil de trocar.
- **Nichos** dentro de Criar. O PANDORA não tem essa busca.

## Onde ficou pior

- **Antes do MP4 há mais passos** (assistir, ouvir cada som, resolver avisos, aprovar), cerca de 9 cliques. O PANDORA automático entrega sem parar. Foi pedido do Rafael; "Já assisti no editor" encurta.
- **Menos estilos e vozes:** 4 estilos e 6 vozes, feitas de só 2 vozes do Windows, com som de robô. O PANDORA mostra 18 estilos e 10 vozes.
- **Menos ferramentas finas:** faltam cortar o vídeo apagando palavras, criar trilhas, trancar trilha, clonar voz e guardar versões com nome.
- **Vídeos curtos:** o exemplo vai até 1 minuto. Com 60 cenas, a tira simples precisaria de agrupamento, e isso não foi testado.
- **O PANDORA funciona de verdade.** O nosso, por enquanto, é desenho.

## O que corrigi depois de comparar

1. Procurar nichos e Conferir eram telas separadas; viraram partes de Criar e do editor.
2. A ajuda da IA estava só na conversa, como no PANDORA; foi para cada lugar da tela.
3. A ideia pronta pedia 2 cliques; ganhou "Criar já".
4. Recados tampavam a legenda e as trilhas; mudaram de lugar.
5. As vozes ficavam escondidas em tela pequena.
6. Textos batiam na legenda em alguns estilos. Medi 576 cenas e zerei.
