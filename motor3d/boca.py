"""Boca que forma os sons. Cada palavra vira uma fila de sons pela escrita do portugues, dentro do tempo medido dela.

Vale para qualquer voz: so precisa do inicio e do fim de cada palavra.
"""
import re
import unicodedata

import numpy as np

# som: (abertura 0..1, largura 1 = normal). Labios juntos em m, b, p; dentes no labio em f, v; bico em o, u.
FORMA = dict(
    a=(0.95, 1.08), e=(0.58, 1.24), i=(0.25, 1.36), o=(0.62, 0.66), u=(0.32, 0.48),
    m=(0, 0.86), p=(0, 0.86), b=(0, 0.86), f=(0.14, 1.02), v=(0.14, 1.02),
    s=(0.18, 1.18), z=(0.18, 1.18), x=(0.24, 0.68), t=(0.20, 1.05), d=(0.22, 1.05), n=(0.22, 1.05), l=(0.32, 1.05), r=(0.34, 1.0), k=(0.30, 1.0),
)  # fmt: skip
FECHA, VOGAIS = set("mpb"), set("aeiou")
# Do mais comprido para o mais curto. Um som pode ser mais de uma letra; "h" sozinho nao soa.
LETRAS = (
    (r"ch|sh", "x"), (r"lh", "l"), (r"nh", "n"), (r"rr", "r"), (r"ss|sc(?=[ei])|xc(?=[ei])", "s"), (r"qu(?=[ei])", "k"), (r"gu(?=[ei])", "k"),
    (r"qu", "ku"), (r"[gj](?=[ei])|j", "x"), (r"c(?=[ei])|ç", "s"), (r"[cqg]", "k"), (r"[mn](?=[^aeiou]|$)", "n"), (r"y", "i"), (r"w", "u"), (r"h", ""),
)  # fmt: skip


def sons(palavra):
    """'chuva' -> x u v a."""
    texto = str(palavra).lower().replace("ç", "\0")
    texto = "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn").replace("\0", "ç")
    texto = re.sub(r"[^a-zç]", "", texto)
    saida = ""
    while texto:
        for regra, som in LETRAS:
            achou = re.match(regra, texto)
            # Antes de p e b, o m e o n sao labios juntos do mesmo jeito.
            if achou:
                saida += "m" if som == "n" and texto[1:2] in ("p", "b") else som
                texto = texto[achou.end() :]
                break
        else:
            saida += texto[0]
            texto = texto[1:]
    # No fim da palavra, "o" e "e" fracos soam "u" e "i".
    if len(saida) > 2 and saida[-1] in "oe" and saida[-2] not in VOGAIS:
        saida = saida[:-1] + ("u" if saida[-1] == "o" else "i")
    return saida


class Boca:
    """Toda a fala de um personagem numa cena: `em(t)` da (abertura, largura)."""

    def __init__(self, falas):
        chaves, self.juntos, antes = [(-1.0, 0.0, 1.0)], [], None
        for w in sorted((w for f in falas for w in f["palavras"]), key=lambda w: w["inicio"]):
            fila = sons(w["texto"]) or "a"
            de, ate = w["inicio"], max(w["fim"], w["inicio"] + 0.06)
            if antes is None or de - antes > 0.12:      # silencio: a boca repousa e abre pouco antes do som
                if antes is not None:
                    chaves.append((antes + 0.07, 0.0, 1.0))
                chaves.append((de - 0.07, 0.0, 1.0))
            pesos = np.array([1.8 if s in VOGAIS else 1.0 for s in fila])
            cortes = de + np.r_[0, np.cumsum(pesos)] / pesos.sum() * (ate - de)
            for s, u, v in zip(fila, cortes, cortes[1:]):
                abre, larg = FORMA[s]
                if s in FECHA:      # pelo menos um quadro inteiro de labios juntos
                    meio, meia = u + (v - u) * 0.4, max((v - u) * 0.38, 1 / 58)
                    self.juntos.append((meio - meia, meio + meia))
                    chaves += [(meio - meia, 0.0, larg), (meio + meia, 0.0, larg)]
                else:
                    chaves.append((u + (v - u) * 0.45, abre, larg))
            antes = ate
        chaves.append(((antes or 0) + 0.10, 0.0, 1.0))
        k = np.array(sorted(chaves))
        self.k = k[np.r_[True, np.diff(k[:, 0]) > 1e-4]]

    def em(self, t):
        k = self.k
        if any(a <= t <= b for a, b in self.juntos):
            return 0.0, 0.86
        if t >= k[-1, 0]:
            return 0.0, 1.0
        j = int(np.clip(np.searchsorted(k[:, 0], t) - 1, 0, len(k) - 2))
        a, b = k[j], k[j + 1]
        x = np.clip((t - a[0]) / (b[0] - a[0]), 0, 1)
        x = x * x * (3 - 2 * x)
        return float(a[1] + (b[1] - a[1]) * x), float(a[2] + (b[2] - a[2]) * x)
