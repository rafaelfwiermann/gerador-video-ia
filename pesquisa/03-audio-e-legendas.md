# Áudio e legendas para o gerador de vídeo com IA

Consulta feita em **22/12/2026**. Todos os links abaixo foram abertos ou buscados nessa data. Nada foi instalado, nenhum áudio foi gerado e nada foi pago.

## Resumo

1. **Dá para fazer de graça no seu computador:** voz Kokoro ou Chatterbox, tempos das palavras com WhisperX, sons CC0 e sons feitos em código.
2. **Paga de melhor qualidade:** ElevenLabs (voz, diálogo, efeitos), por cerca de **US$ 0,30 a 0,70 por minuto** de vídeo.
3. **Paga barata:** Google Gemini TTS + música Lyria, cerca de **US$ 0,12 por minuto**.
4. **Armadilha 1:** vários modelos grátis têm código livre, mas o "cérebro" do modelo (os pesos) proíbe uso comercial.
5. **Armadilha 2:** a música da ElevenLabs, nos planos até US$ 99/mês, é só para uso **individual**, não de empresa.
6. **Armadilha 3:** a OpenAI vai desligar os modelos de voz em janeiro de 2027. Não construir em cima deles.
7. **Regra de ouro:** primeiro se gera a fala, mede-se a duração, e só então se define o tempo das cenas.
8. **Ainda falta:** ouvir amostras em português do Brasil. Nenhum ranking que achei resolve isso.

## Tabela comparativa (vozes)

| Opção | Preço | Uso comercial | Placa de vídeo | pt-BR | Clona voz | Observação |
|---|---|---|---|---|---|---|
| Kokoro-82M (local) | grátis | sim (Apache 2.0) | não precisa (dedução) | 3 vozes | não | leve, pouca emoção (dedução) |
| Piper (local) | grátis | programa GPL; vozes cadu, jeff e faber são CC0 | não precisa (dedução) | sim | não | mais "robótica" (dedução) |
| Chatterbox pt-BR (local) | grátis | sim (MIT) | ~3,5 GB | modelo próprio | sim | projeto aposentado em 08/2026 |
| Qwen3-TTS (local) | grátis | sim (Apache 2.0) | recomendada; memória não confirmada | "português" (sotaque não confirmado) | sim | cria voz a partir de descrição |
| XTTS-v2, F5-TTS | grátis | **não usar** | sim | — | sim | licença restritiva / não comercial |
| ElevenLabs v4 | US$ 0,08 por mil letras | sim, plano pago | não | sim | sim | emoção e diálogo |
| Gemini 3.8 Flash TTS | ~US$ 0,027/min a partir de 01/2027 | sim (termos do Google) | não | sim | sim, com consentimento | ainda em "preview" |
| Azure Speech | US$ 15 (normal) ou 22 (HD) por milhão de letras | sim (termos da Microsoft) | não | muitas vozes | só com aprovação | entrega o desenho da boca (visemas) |
| Google Chirp 3 HD | US$ 30 por milhão de letras | sim (termos do Google) | não | sim | não aceita novos pedidos | alternativa |
| OpenAI TTS | — | — | não | sim | só clientes aprovados | **desligamento em 01/2027** |

---

## 1. Narração em português do Brasil

### Pagas
- **ElevenLabs.** Na API: v4 e v3 a US$ 0,08 por mil caracteres; v4 Turbo e Flash a US$ 0,04 ([preços da API](https://elevenlabs.io/pricing/api)). Planos: Grátis (10 mil créditos), Starter US$ 6 (30 mil), Creator US$ 22 (121 mil), Pro US$ 99 (600 mil) ([preços](https://elevenlabs.io/pricing)). No plano grátis o uso é **só não comercial**; no pago é comercial ([termos](https://elevenlabs.io/terms-of-use)). Você concede à empresa uma licença ampla sobre o que envia, inclusive sua voz, também para melhorar os serviços deles (mesmos termos).
- **Gemini TTS (Google).** US$ 9 por milhão de "tokens" de áudio até 31/12/2026 e **US$ 18 a partir de 01/01/2027** (Flash); Flash-Lite US$ 6 e depois US$ 12. 25 tokens = 1 segundo ([preços](https://cloud.google.com/text-to-speech/pricing)). Na camada grátis da API, o Google usa o conteúdo para melhorar produtos ([preços Gemini](https://ai.google.dev/gemini-api/docs/pricing)).
- **Azure Speech (Microsoft).** US$ 15 por milhão de caracteres (neural) e US$ 22 (HD), região East US ([API pública de preços](https://prices.azure.com/api/retail/prices)). Há 500 mil caracteres grátis por mês ([página de preços](https://azure.microsoft.com/en-us/pricing/details/cognitive-services/speech-services/)). Tem várias vozes pt-BR (Francisca, Antônio, Thalita etc.) ([idiomas](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=tts)).
- **Google Chirp 3 HD.** US$ 30 por milhão de caracteres ([preços](https://cloud.google.com/text-to-speech/pricing)).
- **OpenAI.** A página de descontinuação marca o desligamento de `tts-1`, `tts-1-hd` e `gpt-4o-mini-tts` para janeiro de 2027, com troca sugerida por outro tipo de serviço, que pode não ler o texto palavra por palavra ([descontinuações](https://developers.openai.com/api/docs/deprecations)).

### Grátis, no seu computador
- **Kokoro-82M:** pesos e código Apache 2.0 ([modelo](https://huggingface.co/hexgrad/Kokoro-82M), [código](https://github.com/hexgrad/kokoro/blob/main/LICENSE)). Em pt-BR há `pf_dora`, `pm_alex` e `pm_santa` ([vozes](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)).
- **Piper:** o programa é GPL-3.0 e não dá licença sobre as vozes ([licenças](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md)). As vozes pt-BR `cadu`, `jeff` e `faber` aparecem como CC0 em toda a cadeia de treino ([uso comercial](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md)). Baixar a versão atual, pois vozes foram retreinadas em 2026.
- **Chatterbox pt-BR:** MIT, feito para português do Brasil ([modelo](https://huggingface.co/ResembleAI/Chatterbox-Multilingual-pt-br)). O repositório avisa que está **aposentado e sem manutenção desde agosto de 2026** e que todo áudio leva marca d'água invisível ([repositório](https://github.com/resemble-ai/chatterbox)). Memória de vídeo ~3,5 GB segundo a NVIDIA ([ficha](https://docs.nvidia.com/ace-for-games/chatterbox-tts/nvigi-chatterbox-model-card.html), visto só no resultado de busca).
- **Qwen3-TTS:** código e pesos Apache 2.0 ([código](https://github.com/QwenLM/Qwen3-TTS), [pesos](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base)). Cobre "português", sem dizer qual sotaque.
- **Não usar em vídeo comercial:** XTTS-v2 (licença própria da Coqui, restritiva, [modelo](https://huggingface.co/coqui/XTTS-v2)); F5-TTS (código MIT, mas **pesos não comerciais**, [repositório](https://github.com/SWivid/F5-TTS)).

### Qualidade relatada
- No ranking geral de votos cegos da [Artificial Analysis](https://artificialanalysis.ai/text-to-speech/leaderboard) (todos os sotaques, vozes do próprio serviço): Qwen-Audio-3.1-TTS-Plus 1365, Eleven v4 Turbo 1347, Eleven v4 1345, ..., Gemini 3.8 Flash TTS 1289. **Não é um ranking de português do Brasil.** (O Qwen-Audio pago é outro produto, não o Qwen3-TTS local.)
- Qual soa melhor em pt-BR: **não confirmado**. Fazer um teste cego com o mesmo roteiro antes de decidir.

## 2. Vozes de vários personagens

**Como manter cada personagem igual (dedução):** criar uma "ficha de elenco" no projeto (personagem → serviço, modelo, código da voz, semente, estilo) e a IA sempre usar essa ficha. Guardar o áudio já aprovado e só regerar a frase que mudou.

- **ElevenLabs:** diálogo com vozes diferentes em v3 e v4, sem limite de falantes, emoção por marcações como `[whispering]`, até 2.000 caracteres por pedido; o resultado varia a cada geração (há "seed" para ajudar) ([diálogo](https://elevenlabs.io/docs/overview/capabilities/text-to-dialogue)).
- **Gemini TTS:** um pedido aceita **até 2 falantes** com vozes prontas; com vozes criadas ou clonadas, gerar fala por fala e juntar. 30 vozes prontas, biblioteca extra e criação de voz por descrição ([geração de fala](https://ai.google.dev/gemini-api/docs/speech-generation)).
- **Grátis:** Kokoro dá só 3 vozes pt-BR. Para mais personagens: Qwen3-TTS cria uma voz por descrição e a reutiliza ([repositório](https://github.com/QwenLM/Qwen3-TTS)), sem clonar ninguém. Essa é a saída que recomendo testar.

### Clonagem de voz: só com consentimento

| Serviço | O que exige |
|---|---|
| ElevenLabs, clone rápido (Starter+) | você declara que tem o direito e o consentimento ([guia](https://elevenlabs.io/docs/eleven-creative/voices/voice-cloning/instant-voice-cloning)) |
| ElevenLabs, clone profissional (Creator+) | **só a própria voz**, com verificação falada; outra pessoa clona na conta dela e compartilha ([guia](https://elevenlabs.io/docs/product-guides/voices/voice-cloning/professional-voice-cloning)) |
| Gemini | gravação da voz + gravação da mesma pessoa adulta lendo a frase de consentimento; todo áudio leva marca SynthID ([guia](https://ai.google.dev/gemini-api/docs/voice-replication)) |
| Azure | acesso limitado, com cadastro e aprovação; só clientes atendidos por equipe de contas da Microsoft na voz personalizada ([regras](https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/speech-service/text-to-speech/limited-access)) |
| Google Chirp 3 | frase fixa de consentimento, mas a página avisa que **não aceita mais pedidos de acesso** ([guia](https://cloud.google.com/text-to-speech/docs/chirp3-instant-custom-voice)) |
| OpenAI | só clientes elegíveis; gravação de consentimento + amostra ([guia](https://developers.openai.com/api/docs/guides/custom-voices)) |
| Chatterbox / Qwen3 (local) | não há trava técnica; a responsabilidade é sua |

Para o produto (dedução): só liberar clonagem se houver um arquivo de consentimento gravado junto da voz.

**YouTube:** exige marcar "uso de IA" quando o conteúdo parece real ou quando a música gerada é o foco; clonar a própria voz para narração não precisa ([ajuda](https://support.google.com/youtube/answer/14328491)).

## 3. Sincronia da boca (HTML, SVG, Canvas)

**Visema** = o desenho da boca para um grupo de sons. O personagem precisa de umas 6 a 9 bocas desenhadas e de uma lista "em tal instante, tal boca".

| Caminho | Como | Licença | Bom para |
|---|---|---|---|
| **Azure** | a própria voz devolve visema e instante; pt-BR tem visema e formas 3D, **SVG pronto só em inglês**; vozes HD não dão visema ([visemas](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-speech-synthesis-viseme), [HD](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/high-definition-voices)) | pago | pronto e preciso |
| **ElevenLabs** | devolve o instante de cada caractere ([tempos](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps)), também no diálogo | pago | converter letras em bocas (regra nossa) |
| **Rhubarb Lip Sync** | lê o áudio e devolve 6 a 9 bocas; em português usar o modo `phonetic`, menos preciso ([repositório](https://github.com/DanielSWolf/rhubarb-lip-sync)) | MIT | **mais simples para desenho 2D** |
| **Montreal Forced Aligner** | áudio + texto → instante de cada fonema; há modelo português, puxando para o do Brasil ([modelo](https://huggingface.co/MontrealCorpusTools/portuguese_mfa)) | modelo CC BY 4.0 (exige crédito); programa MIT | maior precisão |
| **TalkingHead** | tem módulo de sincronia para português do Brasil, a partir do texto ([repositório](https://github.com/met4citizen/TalkingHead)) | MIT | aproveitar as regras |
| **HeadAudio / wawa-lipsync** | analisam o áudio ao vivo no navegador ([HeadAudio](https://github.com/met4citizen/HeadAudio), [wawa](https://github.com/wass08/wawa-lipsync)) | HeadAudio MIT; wawa não confirmada | ao vivo, não para render |

**Recomendação (dedução):** calcular as bocas **antes** e gravar num arquivo de tempos que o HTML lê. Assim cada quadro do vídeo sai sempre igual. Começar com Rhubarb; se ficar ruim, passar para MFA.

## 4. Efeitos sonoros e música

### Gerados por IA
- **ElevenLabs efeitos:** até 30 s, com repetição contínua ([guia](https://elevenlabs.io/docs/overview/capabilities/sound-effects)); US$ 0,12 por minuto na API ([preços](https://elevenlabs.io/pricing/api)).
- **ElevenLabs música:** US$ 0,15 por minuto. **Atenção** ([termos de música](https://elevenlabs.io/music-terms)): Grátis, Starter, Creator e Pro são **só para uso individual**; Scale é para empresas com menos de 10 pessoas e Business com menos de 50. Não vale para filme, TV, rádio e jogos de estúdio. Proíbe montar biblioteca de músicas. Grátis exige crédito e não permite baixar; Starter limita a 30 min baixados por mês.
- **Google Lyria 3.5:** US$ 0,08 por música ([preços](https://ai.google.dev/gemini-api/docs/pricing)). Direitos: ler os termos do Google antes (não analisei).
- **ACE-Step 1.5 (local):** repositório MIT, roda com menos de 4 GB nos modelos menores ([repositório](https://github.com/ace-step/ACE-Step-1.5)). Licença específica dos pesos: **não confirmada**.
- **Stable Audio:** grátis para quem fatura menos de US$ 1 milhão por ano, **com cadastro** para uso comercial ([licença](https://stability.ai/community-license-agreement)).
- **Não usar comercialmente:** MusicGen/AudioCraft ([pesos CC BY-NC](https://github.com/facebookresearch/audiocraft)) e MMAudio ([pesos CC BY-NC](https://github.com/hkchengrex/MMAudio)).

### Bancos gratuitos

| Banco | Licença | Cuidado |
|---|---|---|
| [Kenney](https://kenney.nl/support) | CC0, sem crédito | poucos sons, mais de jogo |
| [Freesound](https://freesound.org/help/faq/) | varia por som: CC0, CC BY (crédito), CC BY-NC (não comercial) | filtrar CC0. **Uso comercial da API é negociado caso a caso** ([termos da API](https://freesound.org/help/tos_api/)) |
| [Sonniss GDC](https://sonniss.com/gdc-bundle-license/) | grátis, comercial, sem crédito | proibido usar para treinar IA; não revender os sons |
| [Mixkit](https://mixkit.co/license/) | licença própria, com termos separados para música e efeitos | ler o termo de cada tipo (não confirmei os detalhes) |
| [Incompetech](https://incompetech.com/music/royalty-free/faq.html) | CC BY 4.0 | crédito obrigatório |
| [YouTube Audio Library](https://support.google.com/youtube/answer/3376882) | segura no YouTube; algumas faixas pedem crédito | o uso fora do YouTube não confirmei |
| [Pixabay](https://pixabay.com/service/faq/) | permite uso comercial (visto na busca; a página bloqueou leitura) | pode haver reclamação de Content ID |

### Som feito em código
- **Web Audio** gera sons no próprio navegador; o modo [OfflineAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext) gera o arquivo sem tocar.
- [ZzFX](https://github.com/KilledByAPixel/ZzFX) (MIT), [Tone.js](https://github.com/Tonejs/Tone.js) e [jsfxr](https://github.com/chr15m/jsfxr) (conferir a licença dos dois últimos: não confirmada aqui).
- Ótimo para cliques, "whoosh" e alertas; ruim para som realista (dedução). Não há licença de terceiros sobre o som que você sintetiza (dedução).

## 5. Legendas

**Quando já se sabe o texto (o nosso caso), não precisa transcrever: precisa alinhar** (dizer quando cada palavra é dita).

| Ferramenta | O que faz | Licença | Placa |
|---|---|---|---|
| [WhisperX](https://github.com/m-bain/whisperX) | transcreve e alinha palavra a palavra; usa um [modelo próprio para português](https://huggingface.co/jonatasgrosman/wav2vec2-large-xlsr-53-portuguese) | BSD; modelo Apache 2.0 | menos de 8 GB no modelo grande; roda no processador |
| [faster-whisper](https://github.com/SYSTRAN/faster-whisper) | transcreve com tempo por palavra | MIT | ~3 GB (int8); roda no processador |
| [Whisper](https://github.com/openai/whisper) / [whisper.cpp](https://github.com/ggml-org/whisper.cpp) | base dos anteriores | MIT | turbo ~6 GB |
| Montreal Forced Aligner | alinhamento preciso | CC BY 4.0 | não precisa (dedução) |
| [ElevenLabs alinhamento](https://elevenlabs.io/docs/overview/capabilities/forced-alignment) / Scribe | alinhamento ou transcrição pagos (Scribe US$ 0,20/hora) | pago | não |

- **Legenda animada palavra a palavra (dedução):** como o vídeo já é HTML, desenhar a legenda no próprio HTML, lendo o arquivo de tempos. Grupos de 2 a 5 palavras, destacando a palavra atual.
- **Formatos:** **SRT** = simples, serve para enviar ao YouTube. **VTT** = o padrão da web, com algum estilo. **ASS** = estilos e efeitos (karaokê), queimado no vídeo com a biblioteca [libass](https://github.com/libass/libass). Guardar os tempos num JSON e exportar os três (dedução).
- **Qualidade em português:** o Whisper é multilíngue, mas não achei medição confiável em pt-BR: **não confirmado**. Como temos o roteiro, a legenda deve usar **o texto do roteiro** e tirar só os tempos do áudio; assim não há erro de escrita (dedução). Nomes próprios, números e siglas são onde o alinhamento mais erra (dedução).

## 6. Mixagem e tempo das cenas

### Volume
- **Baixar a música na fala:** o filtro [sidechaincompress do FFmpeg](https://ffmpeg.org/ffmpeg-filters.html) faz isso sozinho. Como sabemos o instante de cada fala, também dá para programar a descida (dedução, mais previsível).
- **Ponto de partida (dedução, ajustar de ouvido):** música 15 a 20 dB abaixo da fala durante a fala; descer em ~0,2 s e subir em ~0,5 s.
- **Volume final:** **−14 LUFS** e pico máximo **−1 dBTP**. É a recomendação oficial do [Spotify](https://support.spotify.com/us/artists/article/loudness-normalization/). Para YouTube, TikTok e Instagram **não achei documento oficial**; fontes de terceiros indicam o mesmo ([exemplo](https://youlean.co/?p=26839)).
- **Evitar estouro:** passar o filtro [loudnorm](https://ffmpeg.org/ffmpeg-filters.html) no fim, de preferência em duas passagens, e conferir o resultado.

### A fala comanda o tempo (dedução)
1. A IA escreve o roteiro dividido em cenas e falas.
2. Gera cada fala em um arquivo separado.
3. Mede a duração real de cada arquivo.
4. Duração da cena = soma das falas + pausas (ex.: 0,3 s antes e 0,5 s depois) ou o mínimo da animação, o que for maior.
5. Grava um **arquivo de tempos** (cenas, falas, palavras, bocas, efeitos).
6. O HTML lê esse arquivo; nenhuma cena tem tempo fixo escrito à mão.
7. Depois: efeitos, música, mistura e render. Mudou uma fala → refaz só ela e recalcula.

Isso precisa ser combinado com quem pesquisa a renderização e o editor: o arquivo de tempos é o ponto de encontro dos três.

## 7. Servidores MCP

| Servidor | Situação |
|---|---|
| [ElevenLabs hospedado](https://elevenlabs.io/docs/agents-platform/operate/hosted-mcp) (`https://api.elevenlabs.io/v1/mcp`) | **oficial**, login pela conta, gera fala, música, imagem e vídeo, além de agentes. A lista exata de ferramentas não confirmei |
| [elevenlabs-mcp local](https://github.com/elevenlabs/elevenlabs-mcp) | oficial, porém **descontinuado** |
| [Google genmedia](https://github.com/GoogleCloudPlatform/vertex-ai-creative-studio/blob/main/experiments/mcp-genmedia/README.md) | do Google, em pasta "experiments": Gemini TTS, Chirp, Lyria, transcrição |
| [Azure MCP Server – Speech](https://learn.microsoft.com/en-us/azure/developer/azure-mcp-server/tools/ai-services-speech) | **oficial**, fala e transcrição; se devolve visemas: não confirmado |
| [freesound-mcp](https://github.com/MuShan-bit/freesound-mcp) | **de terceiro** (MIT), registrado no diretório MCP; revisar o código antes |
| Kokoro, Chatterbox, WhisperX, Rhubarb | não achei MCP oficial |

**Recomendação (dedução):** criar **um MCP próprio de áudio**, pequeno, com ações como "gerar fala", "alinhar", "gerar bocas", "buscar efeito", "misturar". Por dentro ele usa o motor local ou o pago. Assim trocar de fornecedor não muda o resto do sistema, e a ficha de elenco e a checagem de licença ficam num lugar só.

## 8. Duas montagens recomendadas

### A) Gratuita, no computador
| Parte | Escolha |
|---|---|
| Narração | Kokoro (`pf_dora` / `pm_alex`) |
| Personagens | Qwen3-TTS (voz criada por descrição); Chatterbox pt-BR como teste |
| Tempos e legenda | WhisperX + texto do roteiro |
| Boca | Rhubarb, modo `phonetic` |
| Efeitos | Kenney, Sonniss, Freesound só CC0 (baixado pelo site), ZzFX |
| Música | Audio Library / CC BY com crédito; ACE-Step depois de conferir os pesos |
| Mistura | FFmpeg |

**Custo por minuto:** US$ 0 de serviço (só energia). **Exige:** placa NVIDIA, de preferência com 8 GB ou mais (dedução). Não sei qual placa o seu computador tem; conferir antes. Instalar no Windows 11 dá trabalho e não foi testado.

### B) Paga, melhor qualidade
ElevenLabs v4 para narração e diálogo, efeitos ElevenLabs + bancos CC0, música conforme a licença, tempos devolvidos junto com a fala, mesma parte de boca, legenda e mistura da montagem A. (Os tempos em modelo v4 especificamente: testar; a documentação mostra o recurso, sem eu ter confirmado por modelo.)

**Cálculo por 1 minuto de vídeo.** Premissas (dedução): fala o minuto inteiro ≈ 1.000 caracteres ([a ficha do Kokoro usa essa relação](https://huggingface.co/hexgrad/Kokoro-82M), em inglês); 30% de regravação; 30 s de efeitos gerados; 2 tentativas de música.

| Item | Conta | US$ |
|---|---|---|
| Fala | 1.300 caracteres × 0,08 / 1.000 | 0,10 |
| Música | 2 min × 0,15 | 0,30 |
| Efeitos | 0,5 min × 0,12 | 0,06 |
| Tempos | vêm com a fala | 0,00 |
| **Total pela API** | | **≈ 0,46** |

- Uma só tentativa de música: ≈ US$ 0,31. Regravando tudo 3 vezes: ≈ US$ 0,95.
- **Por assinatura** (créditos: 1 por caractere, ~900 por minuto de música, 40 por segundo de efeito, [preços](https://elevenlabs.io/pricing)): 1.300 + 900 (uma música) + 1.200 = 3.400 créditos. Creator: 121.000 ÷ 3.400 ≈ **35 min por mês**, ≈ US$ 0,62 por minuto.
- Se for **em nome de empresa**, a música não pode sair dos planos até Pro: usar Lyria ou banco de músicas.

### Paga barata (e plano B da B)
| Item | Conta | US$ |
|---|---|---|
| Fala Gemini Flash (preço de 2027) | 60 s × 25 tokens × 1,3 = 1.950 × 18 / 1.000.000 | 0,035 |
| Música Lyria 3.5 | 1 música | 0,08 |
| Efeitos | bancos CC0 / código | 0,00 |
| **Total** | (texto de entrada é desprezível) | **≈ 0,12** |

O Gemini TTS não mostrou, no que li, tempo por palavra: usar WhisperX por cima (dedução).

### Plano B
- ElevenLabs fora ou caro → Gemini TTS; ou Azure (mais barato e com visema).
- Gemini "preview" muda → Azure.
- Sem placa de vídeo → Kokoro ou Piper no processador, ou usar o pago.
- Chatterbox quebrar (sem manutenção) → Qwen3-TTS.

### Riscos
1. **Licença:** misturar som sem anotar a origem. O sistema deve guardar, para cada arquivo, origem e licença.
2. **Preço e modelos mudam rápido:** Gemini dobra em 01/2027; a ElevenLabs remove modelos antigos de música (31/01/2027) e de efeitos (01/03/2027); a OpenAI desliga as vozes em 01/2027.
3. **Sotaque:** modelos grátis podem soar como português de Portugal ou estrangeiro. Só ouvindo.
4. **Voz de pessoa real:** sem consentimento gravado, não clonar.
5. **Aviso de IA** nas redes quando o conteúdo parecer real.
6. **Boca em português** sai menos precisa no Rhubarb.
7. **Computador:** placa desconhecida; instalação local no Windows não testada.

## Próximo teste sugerido (quando for permitido instalar)
Um roteiro de 30 s com narrador e 2 personagens, gerado em Kokoro, Qwen3, Chatterbox e (se houver conta) ElevenLabs e Gemini. Você ouve sem saber qual é qual e escolhe.

## O que ficou não confirmado
- Qual voz soa melhor em pt-BR, e a precisão das legendas em pt-BR.
- Padrão oficial de volume do YouTube, TikTok e Instagram.
- Licença dos pesos do ACE-Step; termos de direitos do Lyria; detalhes do Mixkit e do Pixabay.
- Memória de vídeo do Qwen3-TTS; ferramentas exatas do MCP da ElevenLabs.
- Os termos comerciais da Azure e do Google não foram lidos linha a linha ("sim" na tabela é dedução a partir de serem serviços pagos para produção).
