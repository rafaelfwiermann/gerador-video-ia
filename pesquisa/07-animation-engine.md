# animation-engine: o que é, teste nesta máquina e recomendação

Consulta e teste em **22/12/2026**. Código: https://github.com/nocodehack/animation-engine, versão `6f31782`, de 17/12/2026.
Marcas: **[T]** testei aqui. **[C]** está no código. **[D]** dedução minha. **[NC]** não confirmado.
Os caminhos `engine/...`, `docs/...` e `examples/...` ficam em `referencia/animation-engine/`.

## Resumo

1. É um gerador de **desenho animado 3D**: bonecos, vila, neve, câmera de cinema. A IA escreve a cena em Python e a placa de vídeo desenha.
2. **Funcionou no computador do Rafael.** Fiz uma história de 9,8 s em português, 1920×1080, com voz, legenda e som.
3. O visual é o ponto forte: parece desenho animado, não slide.
4. **Aceita narração pronta e o instante de cada palavra.** Medi 6 gatilhos: 5 apareceram a menos de 1 quadro da palavra.
5. **Não é editor.** Não tem tela, linha do tempo nem MCP, e a cena não é HTML.
6. **Não usa fotos nem filmagens reais.** Só faz vídeo em pé, a 30 quadros; precisei adaptar uma cópia para vídeo deitado.
7. A licença permite usar e vender.
8. É muito novo: uma única publicação, com cinco dias.
9. **Recomendação: usar como complemento**, para cenas de desenho animado. O HyperFrames continua como base.
10. Falta provar a junção dentro do HyperFrames. Num navegador comum, o personagem com fundo transparente funcionou.

**Para ver:** dois cliques em `D:\novo-projeto\teste-animation-engine\VER-ANIMACAO.bat`. Testei: abriu o vídeo no aplicativo Fotos.

## 1. O que promete e o que faz

| Promessa | O que o código faz |
|---|---|
| "Uma história entra, um Short sai" (`README.md:20`) | **Em parte.** O programa não escreve a história nem a cena. Quem faz isso é o Claude ou o Codex, seguindo instruções; o motor desenha e exporta |
| Diretor e desenvolvedor num agente só (`README.md:40`) | São instruções em texto, com paradas para aprovação (`.claude/skills/animation-engine/SKILL.md:34-86`) |
| Mede os próprios erros (`README.md:50-59`) | **Verdade [T].** Confere cabeça, luz, pés e câmera (`engine/checks/__init__.py:126`). Não avalia composição, texto coberto ou qualidade da história |
| Personagens próprios (`README.md:61-67`) | Ajusta cores, roupa, cabelo e rosto sobre o mesmo boneco. Não transforma foto em personagem (`docs/custom-characters.md:3`) |
| Três histórias prontas | São trechos curtos. O exemplo da avalanche avisa que não traz o filme inteiro (`examples/avalanche/brief.md`) |

## 2. Como funciona

| Ponto | Resposta |
|---|---|
| Formato | Python + ModernGL (3D na placa de vídeo). Não é HTML, canvas nem React [C] |
| Tempo | A cena recebe o instante e desenha aquele momento (`engine/scene.py:50-57`). Vai direto a qualquer quadro [T] |
| Tamanhos | Só em pé: 540×960, 1080×1920 e 2160×3840 (`engine/renderer/__init__.py:82-85`) |
| Quadros por segundo | Só 30; outro valor dá erro (`engine/scene.py:25-26`) |
| Exportação | MP4 H.264 com som AAC, pelo FFmpeg (`engine/export/__init__.py:70-110`) |
| Som | Nove efeitos e uma música simples feitos em código; ajuste para perto de −14 LUFS (`engine/audio/__init__.py:98-211`). Não há entrada para música ou efeito próprio |
| Legenda | Palavra por palavra, queimada na imagem, com fonte que aceita acento [T]. Sem arquivo de legenda separado [C] |
| Fotos e vídeos reais | **Não há função para isso** [C] |
| Transparência | Não vem pronta. Consegui numa cópia de teste (seção 6) [T] |
| Tela, linha do tempo, desfazer, MCP | **Não tem** [C]. É controlado por comandos |

**A cena continua editável?** Sim, mas como código. A IA muda facilmente; o Rafael não teria onde clicar.

## 3. Segurança e instalação

- Li o instalador, os scripts, as instruções e o motor. **Não achei** comando escondido, envio de dados nem download estranho. Também não achei chave gravada.
- A única conexão de internet é com a ElevenLabs, só nos comandos de voz (`engine/voice/__init__.py:18-35`). Ela exige conta e chave. **Não usei.**
- **Não rodei o instalador.** Ele grava uma skill na configuração do Claude e do Codex (`install.ps1:37-48`). Fiz só a parte segura, à mão. Conferi que nada foi criado nessas pastas.
- As cenas são programas em Python, sem isolamento. O próprio projeto diz para rodar só cenas confiáveis (`engine/SCENE_API.md:15`).
- Instalação em `teste-animation-engine`: **724 MB** com cache e vídeos. Versões exatas em `versoes-fixas.txt`. Não alterei o Python padrão nem o PATH.
- Não precisou de conta, pagamento ou administrador.

## 4. Resultados do teste [T]

Placa GTX 1060 de 6 GB. **Outros dois ajudantes usavam a máquina**, então os tempos podem estar piores que o normal.

| Medida | Resultado |
|---|---|
| Exemplo original, 6 s, 540×960 | 12,9 s; as conferências passaram |
| Testes do projeto | 4 de 4 passaram |
| Ver 2 imagens soltas da cena | 2,5 s |
| Nossa história, rascunho 960×540 | 19,9 s |
| **Nossa história, 1920×1080, 1ª vez** | **54,7 s** (processador em 100% antes de começar) |
| **2ª vez** | **67,4 s** |
| Memória | até 623 MB |
| Placa de vídeo | de 0,4 a 1,1 GB a mais; inclui o uso dos outros ajudantes |
| Arquivo final | 9,8 s, 294 quadros, 30 por segundo, 21,4 MB, sem quadro preto |
| Repetição | **Os dois arquivos são idênticos, byte a byte** |
| Conferências do motor | Todas passaram na nossa história |

**Prévia:** não existe tela de prévia. Só há imagens soltas ou vídeo de rascunho. O desenho em qualidade mínima fez de 24 a 44 quadros por segundo em 960×540; uma prévia ao vivo ficaria no limite e poderia engasgar.

**Trocar um texto:** mudei a placa para "PADARIA DA CONCEIÇÃO" em uma linha. A imagem nova saiu em 2,5 s. Refazer só uma tomada de 83 quadros em 1080p levou 14,8 s. O motor **não junta** a tomada nova ao vídeo antigo; para o MP4 final, é preciso exportar tudo ou criar essa junção.

**Qualidade, olhando os quadros:** luz, profundidade e movimento de câmera são bons. A câmera e a neve dão cara de vídeo. Defeitos: o aceno do João fica quase escondido atrás do corpo, e o poste cobre parte da placa em alguns momentos. As conferências automáticas não pegaram isso. Não avaliei o som ouvindo; só medi volume e sincronia.

## 5. Narração antes do vídeo [T]

**Aceita áudio pronto e lista de palavras?** Sim: `voice.mp3` e `words.json`, com palavra, início e fim (`engine/SCENE_API.md:52`). O próprio método manda travar a voz antes de dirigir a cena (`SKILL.md:44-54`).

**Dispara elementos nas palavras?** Sim, mas a ligação não vem pronta. Só a legenda acompanha a lista sozinha. Nos exemplos, os tempos foram digitados à mão (`examples/quick-test/scene.py:59-94`). Escrevi uma função pequena, `quando("sino")`, que busca o instante na lista.

Usei a voz do próprio Windows, local e grátis, que informa o tempo das palavras. Medi no rascunho exportado em que quadro cada efeito apareceu:

| Palavra | O que acontece | Voz normal: diferença | Voz lenta: diferença |
|---|---|---:|---:|
| "João" | começa a acenar | +0,8 quadro | +2,5 quadros |
| "sino" | o sino balança | +0,5 | +0,8 |
| "Mas" | corte de câmera | +0,1 | −0,3 |
| "tocou" | cara de susto | +0,3 | +0,1 |
| "Foi" | corte de câmera | +0,2 | −0,1 |
| "neve" | avalanche | 0,0 | +0,8 |

Um quadro dura 0,033 s. O aceno atrasa mais porque começa devagar e fica meio escondido.

**Se os tempos mudarem:** refiz a voz mais lenta sem tocar na cena. O vídeo passou de 294 para 398 quadros e tudo acompanhou. Com tempos digitados, como nos exemplos, o sino erraria cerca de 35 quadros e a avalanche cerca de 90. Depois da mudança é preciso exportar de novo.

**Dois cuidados:**
- A tabela compara a imagem com a **lista**, não com o ouvido. Nas pausas que conferi, o som começou de 9 a 100 ms depois do tempo marcado pela voz do Windows.
- Minha conversão da voz para MP3 somou 33 ms, um quadro. Somando os dois, a imagem pode sair de 1 a 4 quadros antes do som. No produto, convém medir as palavras no arquivo final de áudio.

Na primeira medição, a avalanche deu −5 quadros. Era erro do meu medidor; corrigi e repeti as duas vozes.

## 6. Dá para usar junto com o HyperFrames?

| Caminho | Situação |
|---|---|
| Cena inteira como vídeo dentro da composição | Deve funcionar, porque é um MP4 comum [D]. Falta testar no HyperFrames |
| Só o personagem, com fundo transparente, sobre uma cena HTML | **Funcionou no navegador Edge** [T]: `ponte-hyperframes/prova.png`. Falta testar na exportação do HyperFrames |
| Colar o código da animação dentro do HTML | Não dá. Seria preciso reescrever o motor para o navegador [D] |

**O que muda para o usuário:** título, legenda e fotos em HTML continuam editáveis. O desenho animado entra como um bloco: pode ser movido e cortado, mas mudar o personagem exige refazer o bloco.

O vídeo transparente de 3 s, em 1080p, levou 46,5 s; esse caminho ainda é lento.

**Como provar depois:** quando o teste do HyperFrames terminar, copiar `ponte-hyperframes` para um projeto dele, ajustar ao formato exigido, exportar 3 s duas vezes e conferir fundo, bordas, a mudança de rosto em 2,2 s e quadros iguais.

## 7. Comparação

HyperFrames: dados da `PROPOSTA.md` e dos relatórios 01 e 02; não medi aqui.

| O produto precisa | animation-engine | HyperFrames |
|---|---|---|
| Cena em HTML, editável até o fim | Não; é Python | **Sim** |
| Editor visual com linha do tempo | Não | **Sim** |
| Fotos e vídeos reais | Não | **Sim** |
| Vídeo deitado | Só com adaptação (22 trocas em 8 arquivos) | **Sim** |
| 60 quadros por segundo | Não | Previsto; não testado aqui |
| Desenho animado 3D com personagens | **Sim, pronto** | Teria de ser construído |
| Seguir as palavras da narração | Sim, com função pequena | Sim, com ferramenta nossa; não testado aqui |
| Boca acompanhando a fala | Não encontrei | Não vem pronta |
| Conferência automática | Boneco, luz, pés e câmera | Texto, tela e outros erros |
| Controle por IA | Instruções e comandos | Muitos comandos |
| MCP local | Não | Não encontrado; será nosso |
| Repetição idêntica | **Sim, provado** | Depende do outro teste |
| Maturidade | Uma publicação, 5 dias | Projeto maior |

## 8. Licença

- **Apache 2.0** (`LICENSE`): permite usar, mudar e vender, inclusive em produto. É preciso manter a licença e o arquivo `NOTICE` ao redistribuir e indicar os arquivos alterados.
- Os vídeos feitos são de quem os fez, sem crédito obrigatório (`NOTICE`).
- Fonte Fredoka: licença aberta OFL, com uso comercial (`engine/fonts/OFL.txt`).
- Bibliotecas: MIT, BSD, Apache e semelhantes, conforme os pacotes instalados. O FFmpeg embutido precisa de revisão antes de distribuir o produto.
- As vozes em MP3 dos exemplos não têm origem detalhada no repositório: **não usar no produto**.
- A voz do Windows serviu só para o teste. Uso comercial dela: **[NC]**.

Não é parecer jurídico.

## 9. Riscos

- **Futuro incerto:** uma única publicação. Estrelas, problemas relatados e contribuidores: **[NC]**, a consulta ao GitHub foi limitada.
- **Estilo único:** o mesmo tipo de boneco e muitos elementos de neve. Repetir isso em todo vídeo deixa tudo parecido. Outros ambientes exigem criação.
- **Adaptação nossa:** a versão deitada precisa ser mantida por nós.
- **Poucos testes:** quatro, e nenhum verifica a exportação.
- **Outros computadores:** precisa de placa com OpenGL 3.3. Só testei nesta.

## 10. Recomendação

**Manter o HyperFrames como base e usar o animation-engine como complemento opcional.** Ele resolve bem a cena de desenho animado, mas não substitui o editor, as fotos reais nem a edição visual que o Rafael pediu.

Trocar a base só faria sentido se o produto fosse apenas de desenhos animados e sem edição visual.

**Mudanças sugeridas na proposta:**

| Etapa | Ajuste |
|---|---|
| 1. Teste de 30 s | Sem mudança. Acrescentar depois a prova de 3 s da seção 6 |
| 2. MCP mínimo | Prever um tipo de cena "desenho animado", que gera um bloco de vídeo |
| 4. Voz e legenda | Vir antes das cenas. Todo efeito aponta para a **palavra**, nunca para um número digitado |
| 6. Personagens | Avaliar este motor como primeira opção de visual. A boca sincronizada continua por fazer |

**Regra para não duplicar:** a legenda e os textos ficam no HyperFrames. O animation-engine entrega só imagem, sem legenda, voz ou música.

**Decisão do Rafael:** ele gosta desse estilo de boneco? Se não gostar, o motor perde a maior parte da vantagem.

## Arquivos do teste

Tudo em `D:\novo-projeto\teste-animation-engine`:

- `VER-ANIMACAO.bat` e `animacao-o-sino-da-padaria.mp4`: o resultado.
- `historia-do-sino`: cena, voz, tempos, as duas exportações e `out/sincronia.json`.
- `teste-voz-lenta` e `teste-texto`: as duas mudanças.
- `motor`: original, sem alteração no código. `motor-horizontal`: cópia adaptada; mudanças em `adaptacao-horizontal.diff`.
- `ponte-hyperframes`: prova do fundo transparente.
- `medir.py` e `medir-sincronia.py`: medidores usados.
