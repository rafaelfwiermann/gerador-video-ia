# Imagens e filmagens reais: como o PANDORA faz e como o nosso deve fazer

Consulta feita em **22/12/2026**. Nada foi executado nem instalado. Não usei serviço pago nem criei conta.

## Resumo

1. Dá para fazer. A IA lê a fala, busca em acervos com licença clara, olha a imagem, mostra opções e guarda a ficha de origem.
2. **Primeira versão:** Wikimedia Commons, Pexels e Openverse. Pixabay como quarta.
3. **Ficam fora:** Unsplash, Google Imagens, YouTube e tudo que só permite uso "não comercial".
4. Nenhuma fonte **garante** que a licença está certa nem que pessoas, marcas e obras na foto estão liberadas.
5. "Grátis" não é "sem regra": algumas pedem crédito, e várias limitam o uso automático.
6. A pessoa precisa conseguir trocar a imagem, e o padrão automático deve ser o mais cauteloso.
7. Se o produto for vendido: conferir os termos de novo, falar com Pexels e Pixabay e consultar um advogado.

## Tabela comparativa

**Como ler as marcas:** **[P]** li a página oficial. **[B]** o site recusou a leitura automática ou não a abri; a informação veio do resumo de uma busca, então confira antes de vender. **[C]** está no código do PANDORA. **[D]** dedução minha. **NC** = não confirmado.

| Fonte | Material | Chave ou conta | Limite | Uso comercial | Crédito | Baixar e guardar | Uso em gerador automático | Veredito |
|---|---|---|---|---|---|---|---|---|
| Wikimedia Commons | fotos, vídeos, mapas, obras | não; exige se identificar com contato | 200/min identificado, 10/min sem [P] | depende do arquivo; a maioria permite [P] | depende da licença [P] | sim [P] | sim, respeitando os limites [D] | **entra** |
| Openverse | fotos (reúne vários acervos) | não; chave grátis aumenta o limite | sem chave 20/min e 200/dia; com chave 100/min e 10 mil/dia [B] | filtrando a licença | conforme a licença | conforme o arquivo [D] | permitido; proíbe raspar o catálogo [P] | **entra** |
| Pexels | fotos e vídeos | sim, grátis | 200/hora e 20 mil/mês; aumento **suspenso** [P] | sim [B] | da foto não; do Pexels na tela do programa sim [P] | licença permite usar e alterar [B]; regra sobre guardar na API: NC | permitido se não copiar o Pexels [P] | **entra** |
| Pixabay | fotos e vídeos | sim, grátis | cerca de 100/min [P, C]; guardar a busca 24 h [P] | sim, com ressalvas para marcas [B] | mostrar de onde veio nos resultados [P] | **sim, manda baixar** [P] | **risco:** API "feita para pedidos de pessoas reais" [P] | 4ª, com cuidado |
| Unsplash | fotos | sim | 50/hora; 1.000 após aprovação [P] | sim [B] | autor e Unsplash [P] | **exige usar o link deles**, não cópia [P] | **não:** uso "não automatizado" [P] | fora |
| NASA | fotos e vídeos de espaço | não [C]; NC na documentação | NC | em geral sem direito autoral nos EUA [P] | citar a NASA [P] | sim [D] | sim, sem sugerir apoio da NASA [P] | 2ª versão |
| Internet Archive | filmes e fotos antigas | não [C] | NC | **incerto** [P, B] | conforme o item | conforme o item | termos falam em uso não comercial [B] | fora por enquanto |
| The Met (museu) | obras de arte | não [P] | 80/segundo [P] | sim nas obras em domínio público [P] | não obrigatório [D] | sim [P] | sim [D] | 2ª versão |
| Art Institute of Chicago | obras de arte | não [B] | 60/min [B] | sim nas marcadas CC0 [B] | pedido pelo museu [B] | sim [D] | sim [D] | 2ª versão |
| Smithsonian | museus: objetos, história | sim, grátis [B] | 1.000/hora (regra geral) [B] | sim no que é CC0 [B] | não obrigatório no CC0 [D] | sim [D] | sim [D] | 2ª versão |
| Rijksmuseum | obras de arte | NC | NC | maioria em domínio público [P] | NC | NC | NC | depois |
| Library of Congress | fotos e filmes históricos | não [B] | 20/min; bloqueio de 1 h [B] | item por item; NC | conforme o item | item por item | respeitando o limite [D] | 2ª versão |
| Europeana | museus europeus | sim, grátis [P] | pode limitar; NC o número [B] | filtro "open" [B, C] | conforme a licença | conforme o item | sim, com limites [B] | 2ª versão |
| Flickr (direto) | fotos | chave; comercial precisa pedir, pode cobrar [P] | NC | só com licença que permita [P] | autor e aviso do Flickr [P] | só por período razoável [P] | não copiar o Flickr [P] | usar via Openverse |
| Brasiliana Fotográfica | fotos antigas do Brasil | não para ver [P]; coleta por protocolo OAI-PMH [P] | NC | **cada instituição decide** [B] | à instituição dona [B] | pedir à instituição [B] | NC | escolha manual |
| Banco de imagens da Câmara | política no Brasil | não [D] | sem API confirmada | sim, CC BY [P] | "Fotógrafo/Câmara dos Deputados" [P] | sim [D] | sem API: NC | escolha manual |
| Agência Senado | política no Brasil | não [D] | sem API confirmada | livre com crédito [P]; **TV Senado proíbe uso comercial** [P] | autor e Agência Senado [P] | sim, sem descaracterizar [P] | NC | escolha manual |
| Agência Brasil | notícias do Brasil | não | NC | **não sem licença** [P] | sim [P] | NC | não | fora |
| Fiocruz Imagens | saúde e ciência | cadastro [P] | NC | licença por item; muitas "não comercial" [B] | autor [P] | veda redistribuir [B] | NC | escolha manual |

### Restrições e links por fonte

- **Wikimedia:** limites novos em 2026, no máximo 3 pedidos juntos e respeitar o tempo de espera ([limites](https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits)). Exige nome do programa e contato ([política](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy)). Uso comercial em grande volume é direcionado ao serviço Wikimedia Enterprise. A Wikimedia **não garante** a licença e avisa sobre marcas e direito de imagem ([reuso](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia)).
- **Openverse:** não confere a licença do que lista; a conferência é sua. Proíbe raspar e burlar limites, e pode passar a cobrar uso comercial da API ([termos](https://docs.openverse.org/terms_of_service.html)). Limites: [discussão no projeto](https://github.com/WordPress/openverse/issues/5613), que relata chave verificada ainda limitada como anônima.
- **Pexels:** proíbe copiar a função principal dele (app de papéis de parede, banco de fotos) e exige mostrar o crédito ([aumento de limite, atualizada em 21/12/2026](https://help.pexels.com/hc/en-us/articles/900005852323)). Pessoas não podem aparecer de forma ofensiva, não se vende o arquivo sem alteração nem se sugere apoio de pessoa ou marca ([licença](https://www.pexels.com/license/), [termos](https://www.pexels.com/terms-of-service/)).
- **Pixabay:** guardar buscas 24 h, sem download em massa, sem muitas consultas automáticas, baixar a imagem em vez de usar o link; sem aprovação especial a foto vem com no máximo 1280 px ([API](https://pixabay.com/api/docs/)). Marcas reconhecíveis não podem ser usadas comercialmente ligadas a produtos ([licença](https://pixabay.com/service/license-summary/)).
- **Unsplash:** [regras da API](https://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines), [documentação](https://unsplash.com/documentation). A licença não cobre marcas, pessoas reconhecíveis nem obras retratadas ([licença](https://unsplash.com/license)).
- **NASA:** logotipos não são livres; pessoa identificável em uso comercial pede permissão; material de terceiros vem marcado ([regras](https://www.nasa.gov/nasa-brand-center/images-and-media/)).
- **Internet Archive:** não garante a situação de direitos; quem envia escolhe a licença ([direitos](https://help.archive.org/help/rights/)).
- **Museus:** [Met](https://metmuseum.github.io/) (a página avisa que a busca antiga sairia do ar em 01/10/2026; usar a v1.1), [Art Institute](https://api.artic.edu/docs/), [Smithsonian](https://www.si.edu/openaccess/faq) (o CC0 não cobre direito de imagem), [limite do api.data.gov](https://api.data.gov/docs/developer-manual/), [Rijksmuseum](https://data.rijksmuseum.nl/).
- **Outros:** [Library of Congress](https://www.loc.gov/apis/json-and-yaml/working-within-limits/), [Europeana chave](https://apis.europeana.eu/api/record) e [termos](https://www.europeana.eu/en/rights/terms-of-use), [Flickr](https://www.flickr.com/services/api/tos/).
- **Brasil:** [Brasiliana Fotográfica](https://brasilianafotografica.bn.gov.br/?page_id=5), [Câmara](https://www.camara.leg.br/banco-imagens), [Senado](https://www12.senado.leg.br/assessoria-de-imprensa/politica-de-uso), [Agência Brasil](https://agenciabrasil.ebc.com.br/sobre), [Fiocruz](https://www.fiocruzimagens.fiocruz.br/s/fiocruzimagens/page/licencas).
- **Não pesquisados a fundo (NC):** Arquivo Nacional, museus do Ibram, IBGE.

## 1. Como o PANDORA faz

Só leitura. A licença dele proíbe vender qualquer parte, então **é só inspiração: nada de copiar código ou texto**. Caminhos a partir de `referencia/PANDORA-Studio/pandora/`.

### Fontes e chaves

| Fonte | Chave | Onde |
|---|---|---|
| Wikimedia Commons | não (contato opcional) | `nucleo/midia/bancos.py:270` |
| Openverse (só CC0, domínio público, BY, BY-SA) | opcional | `bancos.py:396` |
| Pexels | sim | `bancos.py:451` |
| Pixabay | sim | `bancos.py:477` |
| Unsplash | sim | `bancos.py:508` |
| Europeana | sim | `bancos.py:534` |
| NASA (só assunto de espaço) | não | `bancos.py:571` |
| Internet Archive | não | `bancos.py:626` |
| Mapillary (foto de rua) | sim | `nucleo/midia/geografia.py:654-687` |
| YouTube | ligado por padrão | `nucleo/config.py`, `nucleo/midia/youtube.py:208` |

As chaves ficam em `nucleo/config.py:22-31`.

### Como a IA monta a busca

- Para cada trecho de fala escreve **2 ou 3 buscas curtas em inglês**, da específica à ampla (`nucleo/producao/direcao.py:142`, `:822`).
- Diz o que **não pode aparecer**, e marca pessoa citada, lugar e frases que ligam duas coisas (`direcao.py:143-150`, `:177-190`).
- O código limpa palavras como "photo" e datas (`nucleo/midia/julgamento.py:169`).
- A busca percorre os bancos, alterna as fontes e leva no máximo 8 candidatas ao juiz (`bancos.py:762-798`). Um banco que falha 2 vezes sai por alguns minutos (`bancos.py:719`).

### Como escolhe e confere

1. Um modelo na placa de vídeo dá nota de semelhança a cada miniatura (`julgamento.py:127`, `:391`).
2. Filtro automático barra marca d'água, texto, captura de tela, barras pretas (`julgamento.py:259`).
3. Nos casos duvidosos, a IA **olha uma folha com as candidatas numeradas** e responde "certo", "genérico" ou "errado" (`julgamento.py:483`, `:599`).
4. A escolha evita repetição e imagem de outro lugar (`julgamento.py:823`).
5. Rosto de quem não é comprovadamente a pessoa citada é recusado (`julgamento.py:483-496`).

### Autor, licença e créditos

- Cada item traz autor, licença e página (exemplo: `bancos.py:249-250`), gravados na ficha da cena (`nucleo/midia/etapa.py:296`).
- Gera `saida/creditos.txt` (`nucleo/producao/montagem.py:247-256`).
- Se a licença pede crédito e falta dado, **avisa, mas não impede** (`nucleo/producao/micro_entrega.py:32-52`).
- Não achei registro da **data do download** nas fichas (busca simples no código).
- A exigência de licença preenchida é uma opção, ligada por padrão só na versão beta (`etapa.py:911-913`).

### Quando não acha

Tenta as próximas candidatas (até 3 downloads, `etapa.py:364-387`), aceita uma genérica, reaproveita material, gera imagem por IA, mostra mapa do lugar ou a frase na tela (`etapa.py:390`, `:705-828`).

### O que copiar como ideia, e o que não

- **Boas ideias:** busca do específico ao amplo; IA olhar a imagem; lista do que não pode aparecer; respeitar limites e guardar buscas; aviso quando falta crédito; nunca pôr foto genérica como se fosse do lugar citado.
- **Evitar:** YouTube; o modo "fair_use" e a reserva que usa trecho de outros canais (`youtube.py:5-14`, `:218`); aceitar "No Copyright" escrito no título como prova (`youtube.py:216`); só avisar quando falta licença.

## 2. Riscos, em palavras simples

| Risco | O que é | O que o nosso faz |
|---|---|---|
| Licença errada | Quem enviou a foto pode não ser o dono. Wikimedia, Openverse e Internet Archive não garantem nada | Guardar link e data; preferir fonte com curadoria; troca fácil |
| Pessoas reconhecíveis | No Brasil, o uso da imagem de alguém pode ser proibido e gerar indenização se ferir a honra **ou tiver fim comercial** ([Código Civil, art. 20](https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm); há exceções julgadas pelo STF). A licença da foto **não** libera o rosto | Por padrão, evitar rosto em destaque; pedir confirmação |
| Marcas e logotipos | Podem sugerir apoio da empresa | Avisar; nunca em anúncio sem autorização |
| Obras fotografadas | Quadro, escultura ou grafite têm dono. A lei permite fotografar obras fixas em locais públicos ([Lei 9.610, art. 48](https://www.planalto.gov.br/ccivil_03/leis/l9610.htm)), mas há decisão limitando o uso comercial ([comentário sobre o STJ](https://www.migalhas.com.br/depeso/445184/stj-grafite-e-direitos-autorais), [B]) | Avisar quando a obra é o assunto |
| Foto de notícia | Costuma ser de agência, mesmo quando circula livre | Não usar; só acervo que permita |
| "Uso justo" | Não existe número seguro de segundos ([YouTube](https://support.google.com/youtube/answer/2797449?hl=en), [B]) | Não oferecer como opção |
| Content ID | O YouTube pode marcar um trecho por engano ou não, mesmo de acervo livre [D]. Dar crédito não basta para contestar ([YouTube](https://support.google.com/youtube/answer/2797454?hl=en), [B]) | Guardar a prova da licença de cada arquivo |
| Monetização | Apresentação de imagens com pouca narração e vídeo em série, igual ao outro, **não são monetizáveis** ([YouTube](https://support.google.com/youtube/answer/1311392?hl=en), [P]) | Roteiro próprio, narração com opinião ou explicação, variar as cenas |
| Licença "compartilha igual" (BY-SA) | Pode obrigar a publicar a adaptação com a mesma licença ([texto](https://creativecommons.org/licenses/by-sa/4.0/)). Se um vídeo inteiro conta como adaptação: NC | Fora da escolha automática; só com aviso |
| "Sem derivações" (ND) | Não permite distribuir versão modificada ([texto](https://creativecommons.org/licenses/by-nd/4.0/)). Zoom e recorte podem contar [D] | Recusar |
| "Não comercial" (NC) | Canal monetizado é uso comercial [D] | Recusar |
| Crédito | CC BY pede autor, link da licença e aviso de alteração ([texto](https://creativecommons.org/licenses/by/4.0/)). A lei brasileira pede o nome do fotógrafo (Lei 9.610, art. 79) | Lista de créditos automática |
| Foto antiga | No Brasil, fotografia cai em domínio público 70 anos após a divulgação (Lei 9.610, art. 44). A pessoa retratada e o acervo podem ter outras regras | Não presumir; usar a marca do acervo |

**Não recomendo** raspar o Google Imagens (o Google não dá licença de nada do que mostra [D]) nem baixar vídeos do YouTube.

Isto não é parecer jurídico.

## 3. Fluxo proposto para o nosso

O automático é o padrão. A pessoa só entra quando quiser ou quando houver risco.

1. **Ler a fala.** A IA decide: imagem real (lugar, pessoa histórica, objeto, fato) ou animação (número, ideia abstrata, processo, comparação). Se uma foto pudesse enganar, escolhe animação.
2. **Montar o pedido:** 2 ou 3 buscas da específica à ampla (em inglês e, para assunto brasileiro, também em português), o que não pode aparecer, foto ou vídeo, formato deitado ou em pé.
3. **Buscar em ordem:**
   - nome próprio, lugar, história: Wikimedia, depois Openverse;
   - cena genérica ou clima: Pexels, depois Pixabay;
   - arte, espaço, época (2ª versão): museus, NASA, bibliotecas.
4. **Filtrar antes de olhar:** fora NC, ND, sem licença, sem autor quando ela exige, e imagem pequena (abaixo de 1600 px no lado maior [D]).
5. **A IA olha a imagem**, junto com título e descrição da fonte: combina com a fala? é do lugar e da época? tem rosto, marca, texto, obra, marca d'água? Responde "certa", "genérica" ou "errada", com o motivo.
6. **Mostrar 3 opções** com fonte, autor, licença e um selo simples: verde (livre), amarelo (pede crédito ou atenção), vermelho (não usar).
7. **Escolher.** No automático, a IA pega a melhor verde, ou amarela só por crédito. Rosto, marca, obra ou BY-SA pedem confirmação. Esses avisos aparecem juntos no fim, sem travar o vídeo: enquanto isso a cena usa a alternativa segura.
8. **Baixar para a pasta do projeto**, com ficha ao lado:

   | Campo | Exemplo do conteúdo |
   |---|---|
   | fonte e código do item | Wikimedia, número do arquivo |
   | link da página | onde a licença pode ser conferida |
   | autor e título | como a fonte informa |
   | licença e link da licença | CC BY 4.0 |
   | data e hora do download | 22/12/2026 |
   | busca usada e fala | por que foi escolhida |
   | alterações | recorte, zoom, cor |
   | avisos aceitos | quem aceitou (pessoa ou IA) |
   | impressão digital do arquivo | prova de que é o mesmo |

9. **Gerar os créditos:** texto pronto para a descrição do vídeo, no modelo `"Título", de Autor, licença (link), via Fonte (link); recortada`. Também salvar como arquivo e oferecer uma tela final. Se faltar dado obrigatório, **trocar a imagem** em vez de só avisar.

### Quando nada servir

Na ordem: (1) reescrever a busca uma vez, mais ampla; (2) mudar de foto para vídeo ou o contrário; (3) animação em HTML (mapa, número, linha do tempo, frase); (4) imagem gerada por IA, **marcada como ilustração** e nunca como foto de pessoa, lugar ou fato real; (5) pedir à pessoa um arquivo dela, guardando a origem informada. Nunca usar imagem genérica fingindo ser o lugar citado.

### Movimento na cena em HTML

A foto continua sendo um arquivo; o movimento fica escrito na cena e é editável.

| Efeito | Como |
|---|---|
| Zoom lento | a imagem cresce de 100% a 108% durante a fala, rumo a um ponto de interesse |
| Passeio | desliza de um lado a outro em foto larga |
| Recorte | a IA marca o ponto de interesse; o mesmo arquivo serve para deitado e em pé |
| Camadas | fundo desfocado, foto em moldura na frente, legenda por cima, cada uma num ritmo |
| Profundidade | recortar a figura do fundo e mover os dois em velocidades diferentes (2ª versão; precisa de recorte local) |
| Destaque | escurecer o resto e circular o detalhe citado |
| Comparação | duas fotos lado a lado ou cortina deslizante |

Regras: não ampliar além do tamanho real do arquivo, não cortar cabeça, e o movimento deve depender só do tempo do vídeo, para sair igual na gravação.

## 4. Ferramentas MCP (o que a IA conectada pode mandar fazer)

| Ferramenta | O que faz |
|---|---|
| `midia_fontes` | lista fontes ligadas, limites restantes e se a chave está certa (sem mostrar a chave) |
| `midia_planejar` | por cena: real ou animação, buscas e o que evitar |
| `midia_buscar` | busca e devolve candidatas com autor, licença, tamanho e selo |
| `midia_ver` | devolve **a própria imagem** (folha numerada ou quadros do vídeo), não só o caminho |
| `midia_avaliar` | grava o veredito e o motivo |
| `midia_escolher` | baixa, cria a ficha e liga à cena; exige confirmar os avisos |
| `midia_importar` | entra um arquivo da pessoa, com origem declarada |
| `midia_trocar` / `midia_remover` | troca ou tira, sem apagar a ficha do histórico |
| `midia_ficha` | lê a ficha de origem |
| `cena_movimento` | define zoom, recorte, camadas e tempo |
| `creditos_gerar` | lista pronta para a descrição |
| `projeto_conferir_direitos` | antes do MP4: aponta cena sem ficha, sem crédito ou com aviso pendente |

A conferência `projeto_conferir_direitos` deve **barrar** a exportação automática quando faltar licença, e apenas avisar nos demais casos.

## 5. O que entra na primeira versão

| Fonte | Motivo |
|---|---|
| **Wikimedia Commons** | melhor para nomes, lugares e história, inclusive do Brasil; fotos e vídeos; sem chave; informa autor e licença arquivo por arquivo |
| **Pexels** | melhor para cenas genéricas, sobretudo em vídeo; licença única e simples |
| **Openverse** (só CC0, domínio público e CC BY) | amplia muito as fotos, começa sem chave e já filtra por licença |
| **Pixabay** (4ª) | segundo banco de vídeos, para quando o Pexels não tiver; manda baixar o arquivo. Usar pouco, guardar buscas 24 h e perguntar a eles antes de vender |

Mais o envio de arquivo da própria pessoa. **Segunda versão:** NASA, Met, Library of Congress, Europeana e acervos brasileiros.

### Antes de vender (pendências)

- Perguntar a Pexels e Pixabay se um gerador automático de vídeos é aceito. Não confirmei resposta em fonte oficial.
- Decidir se cada usuário usa a própria chave ou o produto usa uma só. Os limites de uma chave só ficam apertados (Pexels: 200/hora, sem aumento no momento).
- Reler os termos marcados [B] e consultar um advogado sobre direito de imagem, BY-SA e o texto de responsabilidade para o usuário.
