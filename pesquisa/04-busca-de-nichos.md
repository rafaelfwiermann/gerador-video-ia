# Busca de nichos: como montar o fluxo

Consulta feita em **22/12/2026**. Marcas usadas no texto: **[F]** = a fonte oficial confirma. **[S]** = só fonte de terceiros. **[D]** = dedução ou proposta minha. **NC** = não confirmado.

## Resumo
1. Dá para fazer, de graça, um fluxo que junta evidências com link e sugere ideias de vídeo.
2. Há uma trava importante: os termos do YouTube **proíbem criar notas ou métricas próprias e somar dados de vários canais** com a API, salvo autorização pedida por formulário.
3. Guardar números do YouTube por mais de 30 dias também exige essa autorização.
4. Por isso a versão 1 mostra dados oficiais crus e deixa o julgamento com a pessoa. A nota automática entra se o YouTube aprovar.
5. Google Trends não tem API aberta (só teste fechado). TikTok não libera pesquisa para uso comercial.
6. Vídeo feito em molde e repetido não ganha dinheiro no YouTube. Isso é o maior risco de um gerador automático.
7. Ninguém consegue ver quanto outro canal ganha por mil visualizações. Todo número desse tipo é estimativa.
8. Recomendação: começar pequeno, com um nicho por vez, em português do Brasil, e aprovação humana antes de gerar.

## Tabela comparativa das fontes

| Fonte | Acesso oficial | Custo | Limite principal | Serve para | Uso na versão 1 |
|---|---|---|---|---|---|
| YouTube Data API | Sim | Grátis | 100 buscas/dia + 10.000 unidades/dia | Vídeos, canais, visualizações | **Sim**, sem nota automática |
| YouTube Studio, aba Tendências | Sim, na tela | Grátis | Manual; varia por país | O que o público procura | **Sim**, a pessoa consulta |
| Google Trends (site) | Sim, na tela | Grátis | Manual; dá para baixar CSV | Interesse ao longo do tempo | **Sim**, a pessoa baixa o arquivo |
| Google Trends API | Teste fechado | Preço não publicado | Precisa ser aceito | O mesmo, automático | Pedir acesso |
| Wikipedia (acessos por página) | Sim | Grátis | Limites por identificação | Sinal de interesse num tema | **Sim**, automático |
| TikTok Research API | Só pesquisa sem fim comercial | Grátis | Não nos enquadra | Vídeos públicos | **Não** |
| Instagram (API da Meta) | Sim, conta profissional e revisão do app | Grátis | 30 hashtags em 7 dias | Contas e hashtags | Depois |
| Reddit | Com aprovação | Pago se comercial | ~100 chamadas/min [S] | Dúvidas reais das pessoas | **Não** sem aprovação |

---

## 1. Como avaliar um nicho

| Critério | Como observar | Tipo de dado |
|---|---|---|
| Demanda | Visualizações dos vídeos recentes do tema; aba Tendências; Google Trends; acessos na Wikipedia | Visualizações são **medidas**. Trends é índice relativo de 0 a 100, não volume. "Volume de busca" mostrado por ferramentas é **estimativa** |
| Concorrência | Quantos canais publicaram sobre o tema nos últimos 90 dias e o tamanho deles | Canais da amostra são medidos. O total de resultados da busca é aproximado. A "nota de concorrência" das ferramentas é estimativa |
| Crescimento | Comparar o interesse dos últimos 3 meses com os 3 anteriores | Trends e Wikipedia permitem olhar o passado. A API do YouTube dá só o número de agora |
| Vídeo fora da curva (outlier) | Visualizações do vídeo ÷ mediana dos últimos 20 vídeos do mesmo canal e formato; 3x ou mais chama atenção | Cálculo nosso sobre dado medido. **É métrica derivada** (ver seção 3) |
| Canal pequeno com resultado grande | Canal com menos de 10 mil inscritos e vídeo com mais de 50 mil visualizações | Dado medido; os cortes (10 mil e 50 mil) são proposta minha [D] |
| Retorno por mil visualizações (RPM) | Só no painel do **seu próprio** canal [F] | De outros canais é sempre **estimativa** ([RPM no YouTube](https://support.google.com/youtube/answer/9314357?hl=en)) |
| Facilidade de produzir em HTML | Pergunta simples: dá para explicar com texto, formas, gráficos, mapas e ícones, sem filmagem, rosto ou imagem de terceiros? | Julgamento [D] |

**Cuidado ao comparar datas [F]:** em 2026 o YouTube passou a contar visualização pública assim que o vídeo começa a tocar, e desde 16/11/2026 conta também várias pessoas na mesma TV ([histórico da API](https://developers.google.com/youtube/v3/revision_history)). Números de antes e depois não são iguais.

**RPM:** nos Shorts, o criador fica com 45% da parte que lhe cabe de um bolo comum ([política de Shorts](https://support.google.com/youtube/answer/12504220?hl=en)) [F]. Tabelas de "RPM por nicho" que circulam na internet são NC.

## 2. Ferramentas que já fazem isso

Preços em dólar, vistos em 22/12/2026. Podem mudar e variar por país. Nada foi contratado.

| Ferramenta | Preço visto | O que aprender |
|---|---|---|
| [vidIQ](https://vidiq.com/pricing/) | Grátis; Boost US$ 16,58/mês no plano anual; Max US$ 39/mês no anual [F] | Ideias prontas junto da pesquisa; sistema de créditos |
| [TubeBuddy](https://www.tubebuddy.com/pricing/) | Pro US$ 3,60/mês no anual (cerca de R$ 20); Legend US$ 23,19/mês no anual [F] | Análise de tema ligada ao próprio canal |
| [1of10](https://1of10.com/pricing) | Grátis (60 créditos/mês); Basic US$ 19/mês (15 no anual); Pro US$ 89 (69 no anual) [F] | Foco em vídeos fora da curva: simples de entender |
| [OutlierKit](https://outlierkit.com/pricing) | US$ 29, 49 e 199/mês; já oferece acesso por MCP nos planos pagos [F] | Prova de que o fluxo por MCP faz sentido |
| [ViewStats](https://www.viewstats.com/pro) | Preço do Pro não apareceu na página (NC); US$ 49,99 segundo a tabela de um concorrente [S] | Histórico de canais |
| [TubeLab](https://tubelab.net/pricing) | Cobra por créditos (US$ 0,10 a 0,15); mensalidade NC | Busca de nichos e canais sem rosto |
| [NexLev](https://www.nexlev.io/pricing) | NC (a página recusou a consulta) | Lista de nichos prontos |

**Lições [D]:** mostrar os vídeos que provam a ideia vale mais que uma nota solta; limitar o gasto por créditos ou cotas; entregar a ideia já pronta para virar roteiro. Como essas empresas cumprem as regras do YouTube eu não sei (NC). Não copiar o método delas sem checar.

## 3. Fontes de dados

### YouTube Data API
- **Cotas [F]:** por dia, 100 chamadas de busca (`search.list`), 100 envios de vídeo e 10.000 unidades para o resto. Cada busca ou página extra gasta 1 do balde de busca. Consultar vídeos, canais e listas custa 1 unidade ([tabela de custos](https://developers.google.com/youtube/v3/determine_quota_cost)). Há também `videos.batchGetStats` com balde próprio de 10.000 ([histórico](https://developers.google.com/youtube/v3/revision_history)).
- **Conta prática [D]:** com 5 buscas por nicho, dá para estudar cerca de 20 nichos por dia. A busca é o gargalo.
- **"Em alta" [F]:** a lista `mostPopular` hoje mostra só música, filmes e jogos. Não serve para descobrir temas em geral.
- **Aumentar cota:** exige auditoria por formulário ([como funciona](https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits)) [F].
- **O que os termos proíbem [F]** ([Políticas do desenvolvedor](https://developers.google.com/youtube/terms/developer-policies)):
  - substituir os dados da API por cálculo próprio ou **criar métricas derivadas**;
  - **somar ou agregar** dados de canais (salvo canais do mesmo dono de conteúdo) e usar os dados para tirar conclusões sobre uso ou receita do YouTube;
  - guardar dados de canais que não autorizaram por **mais de 30 dias** (depois: apagar ou atualizar);
  - raspar páginas do YouTube; baixar vídeos ou áudios.
- **A exceção [F]** ([métricas derivadas](https://developers.google.com/youtube/terms/derived-metrics-policy)): quem passa pela auditoria e aceita o adendo, com uso de "análise", pode criar notas próprias (médias, proporções), estimar receita com aviso claro, classificar temas e guardar **números** por até 36 meses. Títulos, nomes, descrições e comentários continuam com prazo de 30 dias.
- **Dúvidas que ficam (NC):** se a exceção permite nota **por nicho** (soma de vários canais); se vale para programa pessoal no próprio computador; se posso passar os dados para uma IA resumir. Perguntar isso no próprio formulário.
- **Minha leitura [D]:** sem a aprovação, a nota de outlier e a nota do nicho calculadas com dados da API descumprem os termos, mesmo em uso pessoal. Não é parecer jurídico.

### Google Trends
- API oficial ainda em **teste (alpha) com inscrição**, com 5 anos de dados, por dia, semana, mês ou ano, e por região [F] ([página oficial](https://developers.google.com/search/apis/trends)). Preço e limites não publicados (NC).
- No site dá para **baixar CSV** e usar os dados citando o Google, dentro dos termos [F] ([ajuda](https://support.google.com/trends/answer/4365538?hl=en)).
- Bibliotecas e serviços que raspam o Trends: não recomendo.

### YouTube Studio, aba Tendências
Mostra buscas principais do seu público, vídeos que estouraram em canais parecidos e lacunas em Shorts; parte só existe em alguns países e idiomas [F] ([ajuda](https://support.google.com/youtube/answer/11962757?hl=en)). Precisa de canal. Uso manual.

### TikTok
- **Research API:** exige pesquisador independente de interesse comercial, em instituição elegível; no Brasil, só estudo de segurança online de jovens [F] ([página](https://developers.tiktok.com/products/research-api)). **Não serve.**
- **Commercial Content API:** é sobre anúncios, por enquanto com dados da União Europeia [F] ([página](https://developers.tiktok.com/products/commercial-content-api)). Não serve.
- **Creative Center:** site gratuito de tendências ([ajuda](https://ads.tiktok.com/help/article/creative-center?lang=en)); não achei API oficial (NC). Consulta manual.
- Os termos proíbem raspar ou coletar, à mão ou por robô, sem método aprovado por escrito [F] ([termos](https://www.tiktok.com/legal/page/row/terms-of-service/en)). Na prática: olhar e anotar ideias com as próprias palavras, sem copiar dados em massa [D].

### Instagram
- **Business Discovery:** seguidores, quantidade e lista de publicações de outras contas profissionais, a partir da sua conta profissional [F] ([documentação](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/business-discovery)).
- **Hashtags:** 30 diferentes em 7 dias por conta; exige revisão do app e a permissão de acesso a conteúdo público; a partir de 16/02/2027, no máximo 200 resultados em "top" [F] ([documentação](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/hashtag-search)).
- Custo: não vi cobrança (NC). Regras de armazenamento da Meta: não pesquisei (NC).

### Reddit
- Os termos da API exigem acordo separado para uso comercial, permitem cobrar, mandam apagar dados fora do uso aprovado e proíbem treinar IA com o conteúdo sem permissão [F] ([Data API Terms](https://redditinc.com/policies/data-api-terms)).
- Aprovação prévia e cerca de 100 chamadas por minuto no grátis [S] ([resumo de terceiros](https://data365.co/blog/reddit-api-pricing)). As páginas de ajuda do Reddit recusaram a consulta, então é NC.

### Outras
- **Wikipedia:** acessos por página desde julho de 2015, dados livres (CC0), exige identificar o programa [F] ([dados](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/reference/page-views.html), [regras](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/documentation/access-policy.html)). Números de limite: NC. É a fonte mais tranquila para automatizar, mas mede curiosidade, não audiência de vídeo [D]. Identificar o programa com um contato genérico, nunca o do Rafael.

## 4. Servidores MCP

**Não achei MCP oficial do Google para YouTube ou Trends** (a [lista oficial de MCPs do Google Cloud](https://docs.cloud.google.com/mcp/supported-products) não cita YouTube) [F]. Também não achei oficial de Reddit ou TikTok (NC). Estrelas e datas abaixo vêm do GitHub; **não revisei o código** de nenhum.

| Servidor | Situação | Opinião [D] |
|---|---|---|
| [kirbah/mcp-youtube](https://github.com/kirbah/mcp-youtube) | 40 estrelas, ativo em 12/2026, MIT | Ler o código antes; bom exemplo |
| [ZubeidHendricks/youtube-mcp-server](https://github.com/ZubeidHendricks/youtube-mcp-server) | 634 estrelas, atualizado em 08/2026, MIT | Idem |
| [cyanheads/wikipedia-mcp-server](https://github.com/cyanheads/wikipedia-mcp-server) | 7 estrelas, ativo | Pouco usado; fácil fazer o nosso |
| [meka-im/google-trends-for-agent](https://github.com/meka-im/google-trends-for-agent) | 792 estrelas, ativo | Não é oficial; origem dos dados não conferida. Evitar |
| [karanb192/reddit-mcp-buddy](https://github.com/karanb192/reddit-mcp-buddy) | 934 estrelas, ativo | Não conferi se respeita a aprovação do Reddit. Evitar |
| OutlierKit MCP | Pago | Plano B pago, só com autorização do Rafael |

**Recomendação [D]:** escrever o nosso MCP, pequeno, só com APIs oficiais. Assim controlamos cota, prazo de 30 dias e o que é calculado.

## 5. Fluxo proposto [D]

1. **Entrada:** tema ou interesses; país **Brasil** e idioma **português do Brasil** por padrão (dá para trocar); formato (curto ou longo); o que a pessoa não quer.
2. **Temas candidatos:** a IA sugere de 5 a 10 recortes (ex.: "história do dinheiro em animação").
3. **Coleta automática:** YouTube (poucas buscas, filtro de país, idioma e últimos 90 dias) e Wikipedia.
4. **Coleta manual, opcional:** a pessoa anexa o CSV do Trends e anota o que viu na aba Tendências ou no Creative Center.
5. **Ficha do nicho:** lista de evidências, cada uma com link, data e a fonte. Na versão 1, números crus, sem somar nem ranquear.
6. **Nota:** ver abaixo.
7. **Ideias:** 10 ideias, cada uma dizendo qual pergunta responde, o que traz de novo e como seria animada. Proibido copiar título ou roteiro de outro canal.
8. **Aprovação:** a pessoa escolhe e edita. Nada segue sozinho.
9. **Envio ao gerador:** um pacote com tema, público, idioma, formato, duração, pontos a cobrir, fontes e aviso de IA necessário.

### Fórmula da nota (de 0 a 100)
Cada item recebe de 0 a 5. Os pesos e cortes são **ponto de partida, sem teste**.

`Nota = Demanda×5 + Pequenos conseguem×4 + Crescimento×3 + Pouca concorrência×3 + Fácil de animar×3 + Retorno×2`

| Item | Nota 0 | Nota 3 | Nota 5 | Fonte |
|---|---|---|---|---|
| Demanda (mediana de visualizações da amostra, 90 dias) | < 1 mil | 10 mil | > 100 mil | YouTube* |
| Pequenos conseguem (canais < 10 mil inscritos com vídeo 3x acima do normal) | nenhum | 2 | 4 ou mais | YouTube* |
| Crescimento (últimos 3 meses contra os 3 anteriores) | queda > 20% | estável | alta > 30% | Trends, Wikipedia |
| Pouca concorrência (canais grandes entre os 20 primeiros) | quase todos | metade | poucos | YouTube* |
| Fácil de animar | precisa filmar | misto | só texto e gráficos | julgamento |
| Retorno (estimativa) | muito baixo | médio | alto | palpite, sempre marcado |

\* Só ligar estes itens **depois da aprovação do YouTube**. Antes disso, a tela mostra "sem nota" para eles e **não** calcula uma nota parcial enganosa.

**Trava de risco (antes da nota):** reprova o nicho se depender de molde repetido, material de terceiros, "especialista" falso de IA em saúde, lei, dinheiro ou política, ou conteúdo infantil automático.

## 6. Ferramentas MCP e dados guardados [D]

| Ferramenta | Faz |
|---|---|
| `nicho_criar_pesquisa` | Registra tema, país, idioma, formato |
| `youtube_buscar` | Busca, mostrando a cota restante |
| `youtube_detalhar` | Dados de vídeos e canais em lote |
| `wikipedia_interesse` | Série de acessos |
| `trends_importar_csv` | Lê o arquivo baixado pela pessoa |
| `evidencia_adicionar` | Guarda link e anotação manual |
| `risco_checar` | Aplica a trava de risco |
| `nicho_pontuar` | Calcula a nota (desligada para dados do YouTube até aprovação) |
| `ideias_gerar` | Cria a lista de ideias |
| `ideia_aprovar` | Só com confirmação da pessoa |
| `gerador_enviar` | Entrega o pacote ao gerador |
| `dados_limpar_vencidos` | Atualiza ou apaga o que passou de 30 dias |
| `dados_apagar` | Apaga a pedido |

**O que guardar:**
- Pesquisa: tema, país, idioma, formato, datas.
- Evidência: fonte, link, identificador do vídeo ou canal, data da coleta, data de vencimento, números crus.
- Nota: itens, pesos, versão da fórmula.
- Ideia e aprovação: texto, fontes, quem aprovou, quando.
- Resultado depois de publicar (do próprio canal, com autorização), para ajustar os pesos.
- Não guardar: vídeos, áudios, miniaturas copiadas, dados pessoais de comentaristas. Chaves de API fora do projeto e nunca no banco.

## 7. Regras de monetização e aviso de IA

### YouTube
- **Conteúdo "inautêntico" não monetiza [F]** ([políticas](https://support.google.com/youtube/answer/1311392?hl=en)): feito em molde, repetitivo, pouca variação entre vídeos, slides ou texto rolando sem narrativa, ou IA com modelo genérico sem visão própria. A regra olha o canal.
- **Personagem de IA como "especialista"** em saúde, lei, finanças ou política não monetiza [F] (mesma página).
- **Pode [F]:** IA para ilustrar história ou personagem que você criou, ou para ajudar numa narrativa bem pesquisada.
- **Conteúdo reaproveitado** sem comentário ou mudança relevante também não monetiza [F].
- **Aviso de IA [F]** ([ajuda](https://support.google.com/youtube/answer/14328491?hl=en)): obrigatório quando parece real (pessoa, lugar, evento) e quando a música feita por IA é o foco. Animação claramente irreal, ajuda no roteiro e clonar a própria voz não exigem. O YouTube também pode rotular sozinho. O aviso, por si só, não reduz alcance nem ganho.
- **Para ganhar com anúncios [F]:** 1.000 inscritos e 4.000 horas em 12 meses ou 10 milhões de visualizações de Shorts em 90 dias ([programa](https://support.google.com/youtube/answer/72851?hl=en)). **A partir de 01/02/2027**, para receber a parte dos anúncios e do Premium nos Shorts é preciso ter 10 milhões de visualizações qualificadas em 90 dias, mês a mês ([Shorts](https://support.google.com/youtube/answer/12504220?hl=en)). Para canal novo, contar com Shorts para dinheiro é arriscado [D].

### TikTok
- Rótulo de IA obrigatório em cenas ou pessoas realistas; sem ele o vídeo pode ser removido, limitado ou rotulado [F] ([diretrizes](https://www.tiktok.com/community-guidelines/en/integrity-authenticity)).
- Conteúdo não original, sem algo novo, fica fora da aba "Para Você" [F] (mesma página).
- Programa de recompensas: inclui o Brasil, vídeos de 1 minuto ou mais, conteúdo original [S]; mínimos de 10 mil seguidores e 100 mil visualizações em 30 dias [S] ([resumo](https://creatorpolicylog.com/platforms/tiktok/)). Se vídeo 100% IA é aceito: **NC** (as fontes discordam e a página oficial não abriu).

### O que isso muda na escolha do nicho [D]
- **Melhores:** explicações com pesquisa própria (ciência, história, como as coisas funcionam, dados em gráficos), em série com ângulo diferente a cada vídeo.
- **Evitar:** listas e curiosidades genéricas, "frases motivacionais", narração de texto alheio, mesma historinha trocando o personagem, conselho médico, jurídico ou financeiro por "especialista" de IA.
- O gerador deve **variar roteiro e visual** e exigir fontes. Um molde HTML único repetido é exatamente o que a regra pega.

## 8. Recomendação, plano B e riscos

### Versão 1 (grátis)
1. Um MCP próprio com: Wikipedia automática, YouTube para coletar evidências (sem nota), importação do CSV do Trends e anotações manuais.
2. Trava de risco, lista de ideias, aprovação e envio ao gerador.
3. Em paralelo, e **só com o OK do Rafael** (envolve criar conta e informar dados): chave da API no Google Cloud, formulário de auditoria pedindo "métricas derivadas" e inscrição no teste do Trends.
4. Versão 1.1, se aprovado: nota automática e histórico.

Observação: a chave do YouTube é grátis, mas precisa de um projeto em conta Google, além de avisos de privacidade e termos que a política exige [F]. Nada disso foi criado.

### Plano B
- Se o YouTube negar ou demorar: fluxo manual (aba Tendências, Trends, Wikipedia), com a nota dada pela própria pessoa a partir do que ela viu, sem cálculo automático sobre dados da API.
- Ou assinar uma ferramenta pronta (1of10 ou OutlierKit), mediante aprovação do Rafael. Isso transfere a coleta para a empresa, mas convém ler os termos dela antes.

### Riscos
| Risco | Efeito | Como reduzir |
|---|---|---|
| Termos do YouTube sobre nota, soma e prazo | Perder a chave | Não calcular antes da aprovação; apagar em 30 dias |
| Auditoria negada ou lenta (prazo NC) | Sem nota automática | Plano B já pronto |
| Vídeos em molde | Canal sem dinheiro | Trava de risco, variação, pesquisa própria |
| Nota parecer certeza | Decisão ruim | Mostrar evidências e marcar estimativas |
| Amostra pequena (100 buscas/dia) | Conclusão errada | Dizer quantos vídeos foram vistos |
| Regras e preços mudam | Fluxo desatualizado | Revisar a cada 3 meses; próxima data crítica: 01/02/2027 |
| MCP de terceiros | Vazar chave ou violar termos | Fazer o nosso |

### Falta confirmar
Regras do Reddit na página oficial; critérios atuais do programa do TikTok; limites da Wikipedia; armazenamento de dados da Meta; alcance exato da exceção de métricas do YouTube; como os pesos da nota se comportam na prática.
