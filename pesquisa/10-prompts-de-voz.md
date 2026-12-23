# 10. Como pedir vozes naturais a cada modelo

Pesquisado em 22/12/2026. **Nenhum áudio foi gerado nem ouvido nesta pesquisa.**

- **[Oficial]** está na documentação de quem faz o modelo ou o programa.
- **[Relato]** foi dito por usuário ou comunidade.
- **[Dedução]** é conclusão nossa e precisa de teste.

## O que mais muda a naturalidade

1. **Falar em blocos de 2 frases ou mais, não em pedaços soltos.** Texto muito curto sai fraco [Oficial], e o motor daqui não refaz sozinho quando a frase curta estica ou repete palavras [Oficial]. "Duas. Nada." sozinho é o pior caso.
2. **Uma voz de referência já animada**, usada em todas as falas. A voz e o sotaque vêm dela [Oficial para voz; Dedução para o jeito].
3. **Direção que pede conversa e energia.** Os pedidos atuais usam muito "devagar" e "sem pressa" (`unhurried`, `slowing down`). O vídeo de referência medido é rápido: cerca de 228 palavras por minuto (em inglês; serve de pista, não de meta). [Dedução]
4. **Texto escrito para ser falado**, com pontuação que marque o ritmo.
5. **Gerar várias tentativas e escolher.** O mesmo pedido sai diferente a cada vez [Oficial].

## O que roda aqui

O programa em teste usa o `llama.cpp` versão b13638. Isso limita o que dá para pedir.

| Modelo | Cria voz por descrição? | Aceita direção de emoção? | No programa daqui |
|---|---|---|---|
| VoxCPM2 | Sim, entre parênteses | Sim, entre parênteses | Funciona. É o principal |
| Qwen3-TTS **Base** (o baixado) | Não | **Não** | Só copia uma voz de referência |
| Qwen3-TTS VoiceDesign (não baixado) | Sim | Na própria descrição | O motor não tem campo para descrição |
| Chatterbox | Não, só copia referência | Só por ajustes | Versão multilíngue; a `pt-BR` não vem pronta |
| OmniVoice | Só lista fixa de atributos | Só `whisper` | Não roda no motor atual |
| ElevenLabs (paga) | Sim | Sim, com marcações | Só para comparar |

Fontes: [notas de voz do llama.cpp](https://github.com/ggml-org/llama.cpp/blob/b13638/docs/multimodal/tts.md), [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS).

## 1. Criar a voz por descrição

| Modelo | O que entende | Idioma da descrição | Forma |
|---|---|---|---|
| VoxCPM2 | idade, gênero, papel, altura do tom, textura (rouca, magnética), ritmo, emoção, cena [Oficial] | inglês ou chinês [Oficial] | identidade, depois textura, depois cena [Oficial]; 15 a 35 palavras [Dedução] |
| Qwen VoiceDesign | frase livre: gênero, idade, registro, emoção, ritmo [Oficial] | inglês ou chinês na [API oficial](https://www.alibabacloud.com/help/en/model-studio/qwen-tts-voice-design), até 2.048 caracteres | palavras concretas; evitar "bonita", "normal" [Oficial] |
| OmniVoice | gênero; idade (criança a idoso); tom (muito grave a muito agudo); `whisper` [Oficial] | inglês ou chinês | palavras separadas por vírgula, uma por categoria [Oficial] |
| ElevenLabs | tudo acima, sotaque, qualidade de gravação [Oficial] | idioma e variante na 1ª frase [Oficial] | `Native <idioma>. <gênero>, <idade>. Persona. Emoção. Timbre e ritmo` |

- **Sotaque brasileiro:** nenhum dos modelos locais documenta uma garantia. No VoxCPM2, pedir `native Brazilian Portuguese speaker, Brazilian accent` [Dedução] e conferir no áudio o "dj/tch" de "dia" e "noite" (`medir.py` já faz).
- **OmniVoice:** os sotaques só valem para texto em inglês; `portuguese accent` é inglês com sotaque, não português do Brasil [Oficial]. Há um [ajuste da comunidade para pt-BR](https://huggingface.co/edwixx/omnivoice-brpt-v15) que usa essa palavra [Relato].
- **Microfone e ambiente:** "close to the microphone" pode ajudar [Dedução]. Evitar `reverb`, `echo`, `phone`, `tape`: a [ElevenLabs avisa](https://elevenlabs.io/docs/eleven-creative/voices/voice-design) que pioram o áudio [Oficial só para ela].
- **Atrapalha:** pedidos que brigam ("calmo" com texto de susto) e texto de teste que não combina com a voz [Oficial, ElevenLabs].

## 2. Dirigir a fala

| Modelo | Instrução | Marcações dentro do texto | Cuidado |
|---|---|---|---|
| VoxCPM2 | `(warm, excited, lively pace)` antes do texto, em inglês | `[laughing]`, `[sigh]`, `[Uhm]`, `[Shh]`, `[Question-oh]`, `[Surprise-wa]`; usar poucas [Oficial] | Não há lista de sussurro ou pausa. Os sons podem soar estrangeiros em português [Dedução] |
| Qwen Base | nenhuma | nenhuma | Marcação ou parênteses **serão lidos ou estragam** [Dedução] |
| Chatterbox multilíngue | ajustes numéricos | nenhuma (`[laugh]` é só do Turbo, em inglês) [Oficial] | Não colar marcação de outro modelo |
| OmniVoice | `instruct` | `[laughter]`, `[sigh]`, `[surprise-ah]`, `[question-oh]` [Oficial] | `[laughter]` aqui, `[laughing]` no VoxCPM2 |
| ElevenLabs v4/v3 | marcações no texto | `[whispers]`, `[laughs]`, `[sighs]`, `[curious]`, `[excited]` [Oficial] | Não aceitam `<break>` |

**Pontuação** [Oficial no VoxCPM2]: ponto e interrogação dão pausa clara; vírgula, pausa curta; reticências, hesitação. Para uma pausa forte, gerar dois trechos e juntar com silêncio. MAIÚSCULAS dão ênfase na ElevenLabs [Oficial]; nos locais, não usar: podem ser soletradas [Dedução].

**Tamanho:** 2 a 3 frases, de 4 a 15 segundos [Dedução]. Texto longo acelera, chia ou não para [Oficial, VoxCPM2].

## 3. Preparar o texto

A legenda usa o texto aprovado. O texto enviado à voz pode mudar **pontuação e grafia do som**, nunca as palavras. [Dedução]

| Caso | Escrever | Em vez de |
|---|---|---|
| Números | "vinte e três", "mil novecentos e noventa" | "23", "1990" |
| Dinheiro e hora | "cinco reais", "seis e meia" | "R$ 5", "6h30" |
| Siglas soletradas | "i á", "cê pê éfe" | "IA", "CPF" |
| Estrangeirismos | "iutúbi", "uai-fai", só se errar | "YouTube", "Wi-Fi" |
| Nomes difíceis | testar com acento ou grafia do som | |
| Fala de personagem | "tá", "pra", "cê" se o roteiro aprovado for assim | |

- Escrever tudo por extenso: não há garantia de que o motor daqui converta números [Dedução].
- Sempre com acentos e cedilha.
- Palavra errada: trocar a semente; persistindo, trocar a grafia e anotar num dicionário de pronúncia do projeto.

## 4. Ajustes e valores de partida

| Modelo | Ajuste | Partida | Testar | Fonte |
|---|---|---|---|---|
| VoxCPM2 | `cfg_scale` (quanto obedece) | 2.0 | 1.5 e 2.5. Menor soa mais solto; se chiar, 1.5 | [guia](https://voxcpm.readthedocs.io/en/latest/usage_guide.html) |
| VoxCPM2 | `flow_steps` (passos) | 10 | 20 (mais lento) | idem |
| VoxCPM2 | `temperature` (variação) | 1.0 | 0.8 e 1.2 | [llama.cpp](https://github.com/ggml-org/llama.cpp/blob/b13638/docs/multimodal/tts.md) |
| Qwen Base | `temperature` | 0.9 | 0.7 e 1.0 | [configuração](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base/blob/main/generation_config.json) |
| Qwen Base | `lang` | `pt` | | llama.cpp |
| Chatterbox | `exaggeration` / `cfg_weight` | 0.5 / 0.5 | 0.7 / 0.3 para dramático | [dicas oficiais](https://github.com/resemble-ai/chatterbox) (modelo em inglês) |
| OmniVoice | `num_step` / `guidance_scale` | 32 / 2.0 | | [parâmetros](https://github.com/k2-fsa/OmniVoice/blob/master/docs/generation-parameters.md) |

- **Semente:** fixa repete o resultado; anotar a da tentativa escolhida.
- **Velocidade:** VoxCPM2 e Qwen não têm botão aqui. Pedir na direção (só VoxCPM2) ou acelerar depois até uns 8% [Dedução].
- A página geral do servidor diz que `cfg_scale` e `flow_steps` valem só para modelos de música; a seção do VoxCPM2 diz que valem para ele. Testar; se der erro 400, não vale.
- No `llama-server`, o Chatterbox multilíngue ainda não tem `cfg` [Oficial]: se for testado, usar o `llama-tts`. `exaggeration` não aparece no llama.cpp.

## 5. Voz de referência

Só usar voz **criada por descrição** ou com licença. Nunca a dos vídeos de referência.

| Modelo | Referência | Transcrição |
|---|---|---|
| VoxCPM2 | 5 a 30 s, limpa [Oficial] | não usa neste motor [Oficial] |
| Qwen Base | a partir de 3 s, máximo 30 s [Oficial] | mandar `speaker_ref_text`: copia melhor [Oficial]; conferir no registro se o arquivo baixado permite |
| Chatterbox | curta e limpa, no mesmo idioma [Oficial] | não usa |

**Para a voz sair igual:**

1. Criar 6 a 10 candidatas por descrição, lendo um texto **já animado**, de 8 a 12 s.
2. Rafael escolhe uma.
3. Guardar o arquivo, a descrição, a semente e o texto. Esse arquivo não muda mais.
4. Toda fala usa **o mesmo arquivo original** (nunca uma fala gerada como referência da próxima, para a voz não ir derivando [Dedução]).
5. No VoxCPM2, a direção entre parênteses continua valendo com referência [Oficial].

O Qwen Base pode receber a voz criada no VoxCPM2 como referência; a Qwen recomenda esse caminho "criar e depois copiar" com o modelo dela [Oficial]. Entre modelos diferentes é [Dedução].

## 6. Escolher entre tentativas

Gerar **3 por bloco** (o VoxCPM2 indica 1 a 3) e **5** na abertura e na fala do João.

**Descartar pela medida** (nomes do `medir.py`):

1. `diferencas` com palavra trocada, faltando ou repetida.
2. `estouros` acima de zero, ou duração muito fora das outras.
3. Poucos "dj/tch" em frase que deveria ter.
4. Semelhança de locutor claramente menor que a das outras.
5. Entre as que sobrarem, comparar **entre si**: tirar as de menor `variacao_tom_st`, `faixa_tom_st` e `variacao_volume_db` (voz chapada) e as de `silabas_s_falando` muito baixa.

Não há nota de corte oficial para "robótico". Variação alta também pode ser exagero. **Só o ouvido decide** graça, emoção, sotaque, se parece gente contando e se a voz combina com o personagem. Mostrar as 2 ou 3 melhores para o Rafael.

## 7. Erros que deixam robótico

| Sintoma | Causa provável | O que mudar |
|---|---|---|
| Todas as frases com a mesma melodia | frases geradas soltas, mesma direção | blocos de 2 ou 3 frases; direção diferente por bloco |
| Lento, "de locutor" | `unhurried`, `slowing down`, `dramatic pauses` | pedir `lively, conversational, like telling a friend` |
| Chapado, sem energia | referência calma; `cfg` alto | referência animada; `cfg_scale` 1.5 |
| Teatral demais | muitos adjetivos de emoção | uma emoção por bloco |
| Chiado ou zumbido | `cfg` alto ou texto longo | 1.5 e trecho menor |
| Repete ou estica palavra curta | texto muito curto | juntar com a frase vizinha; outra semente |
| Sotaque de Portugal ou estrangeiro | referência sem sotaque claro | refazer a referência; conferir "dj/tch" |
| Lê a instrução em voz alta | marcação de outro modelo | limpar o texto para aquele modelo |
| Voz muda de uma fala para outra | sem referência | mesma referência em todas |

## 8. Prompts prontos

### VoxCPM2: criar as vozes (usar como texto de criação)

```text
CONTADOR ANIMADO
(A Brazilian man in his thirties, warm bright voice, lively storyteller, smiling, expressive melody, brisk conversational pace, close to the microphone, native Brazilian Portuguese speaker)Cê não vai acreditar no que aconteceu nessa vila! Todo mundo dormindo, e de repente... silêncio. Silêncio demais, minha gente.

CONVERSA DE AMIGO COM HUMOR
(A young Brazilian man, casual natural voice, chatting with a close friend, playful and funny, slight laugh in the voice, quick relaxed rhythm, native Brazilian Portuguese speaker)Olha, eu vou te contar, mas cê promete que não ri? O João acordou cedo, todo animado, e o sino... nada!

SUSPENSE
(A Brazilian man in his forties, low soft voice, telling a mystery to someone nearby, curious and tense, keeps the story moving, close to the microphone, native Brazilian Portuguese speaker)Era cedo, ainda escuro. Ninguém na rua. E foi aí que ele ouviu uma coisa... que não devia estar ali.

JOÃO, PADEIRO
(A cheerful Brazilian baker in his fifties, round friendly voice, a bit rustic, easily startled, high energy, native Brazilian Portuguese speaker)Bom dia, bom dia! O pão tá quentinho, pode chegar! Ué... que barulho foi esse? Ai, meu Deus do céu!
```

### A história, preparada frase a frase

Gerar nos blocos marcados (A, B, C, J). A direção vale para o bloco; a coluna "frase" explica a intenção de cada uma.

| Bloco | Frase (texto a enviar) | Intenção da frase |
|---|---|---|
| A | Toda manhã, a vila inteira acordava com o sino da padaria do João. | abrir sorrindo, rotina gostosa |
| A | Mas naquele dia... o sino não tocou. | virar o tom; pausa antes da surpresa |
| B | João puxou a corda uma vez... Duas... Nada. | três batidas, cada uma mais preocupada |
| C | E então, lá do alto da montanha, alguma coisa respondeu. | baixar a voz, segredo e espanto |
| J | Ué! Quem foi que tocou aí em cima? | susto engraçado, sobe no fim |

Direção por bloco no VoxCPM2 (colar antes do texto, com a referência do narrador):

| Bloco | Contador animado | Amigo com humor | Suspense |
|---|---|---|---|
| A | `(bright storytelling, smiling, then surprised)` | `(casual, amused, like sharing gossip)` | `(low and curious, then worried)` |
| B | `(building up, more anxious with each try)` | `(comic disappointment, half laughing)` | `(tense, short and tight)` |
| C | `(hushed excitement, amazed)` | `(wide-eyed, playful mystery)` | `(almost whispering, in awe)` |

João: `(startled, comic, loud then puzzled, pitch rising at the end)Ué! Quem foi que tocou aí em cima?`

### Qwen3-TTS Base

Sem direção: mandar só o texto dos blocos, com `speaker_ref_b64` da voz escolhida, `speaker_ref_text` igual ao que ela diz, e `lang: "pt"`. Para mudar a emoção, trocar de referência (uma animada, uma baixa e tensa, uma assustada para o João, todas da mesma voz) [Dedução].

### Qwen VoiceDesign (se um dia for instalado)

```text
Contador: Male, early thirties, native Brazilian Portuguese. Warm bright tenor, lively storyteller, smiling, wide pitch variation, brisk conversational pace.
Amigo: Young man, native Brazilian Portuguese. Casual relaxed voice, chatting with a friend, playful, a laugh behind the words, quick uneven rhythm.
Suspense: Man in his forties, native Brazilian Portuguese. Low soft voice, curious and tense, speaks close and quiet but keeps the story moving.
João: Man in his fifties, native Brazilian Portuguese. Cheerful baker, round rustic voice, higher pitch when startled, comic and endearing.
```

### Chatterbox

Referência: a voz escolhida. Idioma `pt`. Mandar os blocos sem marcação.

| Perfil | `exaggeration` | `cfg_weight` |
|---|---|---|
| Contador animado | 0.7 | 0.3 |
| Amigo com humor | 0.6 | 0.4 |
| Suspense | 0.5 | 0.3 |
| João assustado | 0.8 | 0.3 |

Os valores de 0.6 e 0.4 são [Dedução]; a [versão pt-BR](https://huggingface.co/ResembleAI/Chatterbox-Multilingual-pt-br) tem página de teste no navegador.

### OmniVoice

Sem garantia de sotaque brasileiro. `instruct`:

- Contador: `male, young adult, moderate pitch`
- Amigo: `male, young adult, high pitch`
- Suspense: `male, middle-aged, low pitch`
- João: `male, middle-aged, high pitch`

Texto do João: `[surprise-oh] Ué! Quem foi que tocou aí em cima?`

### ElevenLabs (comparação paga; não gastar sem OK)

Descrição:

```text
Native Brazilian Portuguese. Male, 30-40. Excellent quality.
Persona: friendly storyteller. Emotion: warm, lively, curious.
Bright warm timbre, natural conversational pacing with expressive melody, like telling a story to a friend.
```

Amigo: trocar persona por `funny close friend` e emoção por `playful, amused`. Suspense: `mystery narrator`, `tense, intimate, low voice`. João: `Male, 50-60. Persona: cheerful village baker. Emotion: startled, endearing.`

```text
[excited] Toda manhã, a vila inteira acordava com o sino da padaria do João. [curious] Mas naquele dia... o sino não tocou.
[nervously] João puxou a corda uma vez... Duas... [sighs] Nada.
[whispers] E então, lá do alto da montanha, alguma coisa respondeu.
João: [surprised] Ué! Quem foi que tocou aí em cima?
```

## 9. Molde para a IA do gerador preencher

```json
{
  "perfil": {
    "id": "narrador",
    "papel": "contador de histórias animado",
    "descricao_en": "A Brazilian man in his thirties, warm bright voice, lively storyteller, native Brazilian Portuguese speaker",
    "referencia": "vozes/narrador.wav",
    "texto_da_referencia": "...",
    "semente_da_criacao": 1
  },
  "modelo": { "nome": "voxcpm2", "cfg_scale": 2.0, "flow_steps": 10, "temperature": 1.0 },
  "blocos": [
    {
      "id": "A",
      "direcao_en": "bright storytelling, smiling, then surprised",
      "frases": [
        { "id": "n1", "aprovado": "Toda manhã, a vila inteira acordava com o sino da padaria do João.", "para_voz": "Toda manhã, a vila inteira acordava com o sino da padaria do João.", "intencao": "rotina gostosa" },
        { "id": "n2", "aprovado": "Mas naquele dia... o sino não tocou.", "para_voz": "Mas naquele dia... o sino não tocou.", "intencao": "virada" }
      ],
      "pausa_depois_s": 0.5,
      "tentativas": 3,
      "escolhida": null
    }
  ]
}
```

Regras para a IA preencher:

1. `aprovado` é copiado do roteiro; nunca reescrever.
2. `para_voz` só muda pontuação, números por extenso e grafia do som.
3. `direcao_en`: até 10 palavras, uma emoção e um ritmo.
4. Bloco com pelo menos uma frase longa; nunca bloco só com 1 ou 2 palavras.
5. Para modelo sem direção, apagar `direcao_en` e escolher outra referência.

## 10. Plano de teste pequeno

Uma coisa por vez, mesma voz, mesmas 3 sementes, blocos A e C. Guardar as medidas de cada um.

| Passo | Muda só | Compara |
|---|---|---|
| 1 | frases soltas contra blocos | melodia e palavras certas |
| 2 | direção atual contra a deste documento | energia e ritmo |
| 3 | referência calma contra animada | o que mais deve pesar |
| 4 | `cfg_scale` 2.0 contra 1.5 | solto contra fiel |
| 5 | `temperature` 1.0 contra 1.2 | variação sem erro |
| 6 | Qwen Base com a melhor referência, com e sem `speaker_ref_text` | qual soa mais gente |

Depois de cada passo, ficar com o vencedor e mostrar 2 amostras ao Rafael. Começar por **1, 2 e 3**.

## Fontes

Lidas em 22/12/2026.

- VoxCPM2: [receitas](https://voxcpm.readthedocs.io/en/latest/cookbook.html), [guia de uso](https://voxcpm.readthedocs.io/en/latest/usage_guide.html), [cartão do modelo](https://huggingface.co/openbmb/VoxCPM2), [relato de sotaque ao copiar voz](https://huggingface.co/openbmb/VoxCPM2/discussions/14) (visto só pelo resumo da busca).
- llama.cpp b13638: [modelos de voz](https://github.com/ggml-org/llama.cpp/blob/b13638/docs/multimodal/tts.md), [servidor](https://github.com/ggml-org/llama.cpp/blob/b13638/tools/server/README.md).
- [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS), [criação de voz na Alibaba](https://www.alibabacloud.com/help/en/model-studio/qwen-tts-voice-design) (visto pelo resumo da busca).
- [Chatterbox](https://github.com/resemble-ai/chatterbox), [Chatterbox pt-BR](https://huggingface.co/ResembleAI/Chatterbox-Multilingual-pt-br).
- OmniVoice: [criação de voz](https://github.com/k2-fsa/OmniVoice/blob/master/docs/voice-design.md), [parâmetros](https://github.com/k2-fsa/OmniVoice/blob/master/docs/generation-parameters.md), [ajuste pt-BR da comunidade](https://huggingface.co/edwixx/omnivoice-brpt-v15).
- ElevenLabs: [criar voz](https://elevenlabs.io/docs/eleven-creative/voices/voice-design), [falar](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices).

Não achei relato confiável de usuários comparando pedidos em português do Brasil nesses modelos. Os prompts são ponto de partida, não resultado provado.
