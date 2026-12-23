# A tela

JavaScript direto no navegador, sem biblioteca e sem etapa de montagem: salvou o arquivo, recarregou, está valendo. Quem entrega os arquivos é o programa (`LIGAR.bat`). O desenho é o do [protótipo aprovado](../prototipo-tela/LEIA-ME.txt).

## Regras

1. **A tela não guarda vídeo.** Ela lê e muda tudo pelas operações do programa ([docs/base.md](../docs/base.md)). O que aparece é sempre o que está salvo.
2. **Botão sem função não entra.** Controle de operação nova fica atrás de `existe('nome_da_operacao')`.
3. **A prévia roda presa.** A tela pergunta por mensagem onde está cada peça e desenha as marcas por cima.
4. **Texto digitado nunca se perde.** Se a IA mudou o mesmo ponto, a pessoa escolhe.

## Onde está cada coisa

| Arquivo | O que faz |
|---|---|
| `js/app.js` | começa a tela e troca de página pelo endereço (`#/criar`, `#/andamento/ID`, `#/meus`, `#/video/ID`) |
| `js/servidor.js` | pede operações e recebe os avisos do programa |
| `js/aberto.js` | o vídeo aberto: leitura, mudanças em fila, versão velha e conflito |
| `js/previa.js` | a prévia: prepara a versão nova atrás e troca sem piscar |
| `js/montado.js` | tira as miniaturas e os sons da página que o programa monta |
| `js/telas/` | uma página por arquivo |
| `js/editor/` | as partes do vídeo aberto; `conferir.js` é a conferência antes do MP4 |
| `js/pilula.js` | o andamento no alto, quando a pessoa sai da tela do vídeo |
| `css/` | `base`, `telas`, `editor` e `historia` vêm do protótipo; `real.css` é o que faltava |

Testes: `testes/tela-*.test.ts`, com o servidor de verdade e o navegador de desenho.
