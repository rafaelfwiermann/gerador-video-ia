"""Monta uma cena sozinho, a partir das falas, acoes, camera e lugar. Tudo comeca no instante da palavra."""
import re
import unicodedata
from math import pi, sin

import numpy as np
from engine.animation import walk
from engine.camera import Shot
from engine.characters import CharacterSpec, pose
from engine.core import V, ease, lerp, rot, sat
from engine.scene import Scene
from lugares import Lugar, balancar_sino


def simples(texto):
    """Sem acento e em minusculas, para comparar palavras."""
    return "".join(c for c in unicodedata.normalize("NFD", str(texto).lower()) if unicodedata.category(c) != "Mn")


# Do mais especifico para o mais geral: vale o primeiro que aparecer no texto da acao.
GESTOS = (
    ("sai", r"\bsai\b|vai embora|foge|\bparte\b"),
    ("chega", r"\bentra\b|chega|\bvem\b|\bvolta\b|\banda|\bcorre|caminha|aproxima|passeia"),
    ("susto", r"susto|assusta|espanta|surpre|\bpula para tras|arregala"),
    ("festa", r"\bpula|comemora|danca|festeja|vibra|de alegria"),
    ("medo", r"\btreme|medo|\bfrio|apavora|esconde"),
    ("ri", r"\bri\b|risada|gargalha|sorri"),
    ("triste", r"chora|triste|abaixa a cabeca|desanima|suspira"),
    ("acena", r"acena|\bcumprimenta|da tchau|\bchama\b"),
    ("aponta", r"aponta|mostra|indica"),
    ("toca", r"\btoca|\bpuxa|empurra|\bpega|cutuca|aperta|abre|bate|segura|acende|liga\b"),
    ("bravo", r"\bbrav|irrita|cruza os bracos|reclama|briga"),
    ("pensa", r"\bpensa|\bcoca|duvida|desconfia"),
    ("dorme", r"dorme|cochila|fecha os olhos|boceja"),
    ("olha", r"\bolha|encara|observa|procura|espia|\bve\b"),
)
CARAS = (
    ("surprised", r"surpres|susto|assust|espant|pasm|admirad"),
    ("sad", r"trist|medo|medros|preocup|chor|apavor|desesper"),
    ("determined", r"brav|irrita|determin|corajos|confiant|firme"),
    ("squint", r"desconfi|esforc|dor\b"),
    ("blink", r"dormi|sono|olhos fechados|calm[ao] demais"),
    ("smile", r"alegr|feliz|sorr|contente|risonh|curios|orgulh|satisfeit"),
)
CARA_DO_GESTO = dict(susto="surprised", festa="smile", medo="sad", ri="smile", triste="sad", bravo="determined", pensa="squint", dorme="blink", acena="smile")
DURACAO = dict(chega=2.0, sai=2.0, susto=1.1, acena=1.6, aponta=1.8, toca=1.4)

ROUPAS = ("#2f7f9e", "#c8553d", "#6b8f3f", "#8a5a9e", "#d08a2e")
ESTILOS = ("swept", "knit")
LUZ = dict(manha="dawn", tarde="noon", noite="night")


def achar(tabela, texto, senao=None):
    texto = simples(texto)
    return next((nome for nome, regra in tabela if re.search(regra, texto)), senao)


def _numero(texto):
    return sum(ord(c) * (i + 3) for i, c in enumerate(texto))


def _clarear(tinta, k):
    n = [int(tinta[i : i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(c + (255 - c) * k):02x}" for c in n)


def vestir(p, n):
    """Escolhe pele, cabelo e roupa pelo que o texto diz; o que ele nao diz e sempre igual para o mesmo personagem."""
    texto = simples(f"{p['aparencia']} {p['roupa']}")
    sorte = _numero(p["id"])
    roupa = p["cor"] or ROUPAS[(n + sorte) % len(ROUPAS)]
    if re.search(r"negr[ao]|pele escura", texto):
        pele = "#8a5236"
    elif re.search(r"moren[ao]|parda", texto):
        pele = "#c98d62"
    else:
        pele = ("#ffd9b8", "#e0a87c", "#c98d62")[sorte % 3]
    cabelo = next(
        (c for regra, c in ((r"loir", "#e8bd59"), (r"ruiv", "#c4552b"), (r"branc[ao]s? |grisalh|idos[ao]|velh|avo\b", "#dcd8e2"), (r"cabelos? pret", "#251a22")) if re.search(regra, texto + " ")),
        ("#3b2430", "#5a3421", "#251a22")[sorte % 3],
    )
    if re.search(r"gorro|touca|boina|chapeu|bone", texto):
        estilo = "knit"
    elif re.search(r"careca|sem cabelo", texto):
        estilo = "plain"
    elif re.search(r"cabelo|cacho|tranca|menina|mulher|\bela\b", texto):
        estilo = "swept"
    else:
        estilo = ESTILOS[(n + sorte) % len(ESTILOS)]
    return CharacterSpec(p["id"], estilo, skin=pele, body=roupa, clothes=_clarear(roupa, 0.72), hair=cabelo, hat=_clarear(roupa, 0.18), cheek="#ef8b78")


class Ator:
    def __init__(self, p, n, total, pedido):
        self.id = p["id"]
        self.spec = vestir(p, n)
        self.x = (n - (total - 1) / 2) * 2.15
        self.lugar = V(self.x, 0, 0.25 * abs(n - (total - 1) / 2))
        self.fase = _numero(self.id) % 7
        self.falas = [f for f in pedido["falas"] if f["personagem"] == self.id]
        minhas = sorted((a for a in pedido["acoes"] if a["personagem"] == self.id), key=lambda a: a["entra"])
        self.acoes = []
        for i, a in enumerate(minhas):
            gesto = achar(GESTOS, a["acao"], "gesto")
            texto = f"{a['acao']} {a['detalhe']}"
            depois = minhas[i + 1]["entra"] if i + 1 < len(minhas) else pedido["duracao"] + 1
            fim = a["sai"] if a["sai"] is not None else min(a["entra"] + DURACAO.get(gesto, 2.4), max(depois, a["entra"] + 0.6))
            cara = achar(CARAS, a["expressao"]) or CARA_DO_GESTO.get(gesto)
            # A cara fica ate a proxima acao; o gesto acaba antes.
            self.acoes.append(dict(gesto=gesto, texto=simples(texto), de=a["entra"], ate=fim, cara=cara, cara_ate=depois))

    def boca(self, t):
        for f in self.falas:
            for w in f["palavras"]:
                if w["inicio"] <= t < w["fim"]:
                    silabas = max(1, len(re.findall(r"[aeiou]+", simples(w["texto"]))))
                    k = (t - w["inicio"]) / max(0.05, w["fim"] - w["inicio"])
                    # Passos fixos: poucas bocas diferentes por quadro, e o contorno nao treme.
                    return round(abs(sin(pi * silabas * k)) * 5) / 5
        return 0.0

    def cara(self, t):
        atual = [a for a in self.acoes if a["de"] <= t < a["cara_ate"] and a["cara"]]
        base = atual[-1]["cara"] if atual else "smile" if self.fase % 2 else "neutral"
        if base not in ("blink", "squint") and (t + self.fase * 0.61) % 3.4 < 0.12:
            base = "blink"
        return base, self.boca(t)


def forca(a, t, chega=0.2, solta=0.3):
    """0 a 1: comeca exatamente na palavra e se desfaz no fim do gesto."""
    return ease(0, chega, t - a["de"]) * (1 - ease(a["ate"] - solta, a["ate"], t))


def mao(o, A, x, y, z):
    return o + A @ V(x, y, z)


def atuar(m, t, ator, cena):
    """Desenha um personagem no instante t."""
    o = ator.lugar.copy()
    lado = -1 if ator.x < 0 or (ator.x == 0 and ator.fase % 2) else 1
    cara = ator.cara(t)
    for a in ator.acoes:
        if a["gesto"] not in ("chega", "sai"):
            continue
        corre = "corre" in a["texto"] or "foge" in a["texto"]
        ritmo, passo = (3.6, 1.05) if corre else (2.5, 0.85)
        dura = a["ate"] - a["de"]
        percurso = ritmo * passo * dura
        if a["gesto"] == "chega":
            primeira = a is ator.acoes[0] and not any(f["inicio"] < a["de"] for f in ator.falas)
            if t < a["de"]:
                if primeira:
                    return
                continue
            if t < a["ate"]:
                inicio = o + V(lado * percurso, 0, 0) if primeira else o
                if primeira:
                    walk(m, t - a["de"], ator.spec, inicio, -lado * pi / 2, passo, ritmo, corre, expression=cara)
                else:
                    # Ja esta em cena: anda sem sair do quadro.
                    pose(m, t, ator.spec, o, yaw=0.5 * sin(4 * t), bob=0.08 * abs(sin(6 * t)), lean=0.08, expression=cara)
                return
        elif t >= a["de"]:
            if t < a["ate"]:
                walk(m, t - a["de"], ator.spec, o, lado * pi / 2, passo, ritmo, corre, expression=cara)
            return

    yaw = -0.13 * ator.x
    chegou = [a for a in ator.acoes if a["gesto"] == "chega" and a is ator.acoes[0] and t >= a["ate"]]
    if chegou:
        yaw = lerp(-lado * pi / 2, yaw, ease(0, 0.35, t - chegou[0]["ate"]))
    virar, baixar, inclinar, pender = 0.07 * sin(0.9 * t + ator.fase), 0.02 * sin(1.3 * t), 0.0, 0.0
    # Olha para quem esta falando.
    for outro in cena.atores:
        if outro is not ator and any(f["inicio"] - 0.1 <= t < f["fim"] for f in outro.falas):
            virar += 0.42 * np.sign(outro.x - ator.x)
    if cara[1]:
        baixar += 0.05 * sin(9 * t)
    alvo = [None, None]

    def levar(i, x, y, z, k):
        A = rot(yaw)
        d = (-1, 1)[i]
        descanso = mao(o, A, d * 0.5, 1.4, 0.1)
        atual = descanso if alvo[i] is None else alvo[i]
        alvo[i] = lerp(atual, mao(o, A, x, y, z), k)

    for a in ator.acoes:
        if not a["de"] <= t < a["ate"]:
            continue
        k, g, s = forca(a, t), a["gesto"], t - a["de"]
        if g == "acena":
            levar(1, 0.78 + 0.16 * sin(15 * s), 2.85, 0.35, k)
        elif g == "aponta":
            levar(1, 1.12, 2.35, 0.55, k)
            virar += 0.35 * k
        elif g == "festa":
            o[1] += 0.5 * abs(sin(2 * pi * s * 0.95)) * k
            for i, d in enumerate((-1, 1)):
                levar(i, d * (0.72 + 0.08 * sin(12 * s)), 3.0, 0.2, k)
        elif g == "susto":
            o[1] += 0.42 * sin(pi * sat(s / 0.32))
            inclinar -= 0.2 * k
            for i, d in enumerate((-1, 1)):
                levar(i, d * 0.62, 2.7, 0.45, ease(0, 0.12, s) * k)
        elif g == "medo":
            o[0] += 0.03 * sin(46 * t) * k
            baixar += 0.12 * k
            for i, d in enumerate((-1, 1)):
                levar(i, d * 0.25, 2.3, 0.62, k)
        elif g == "ri":
            o[1] += 0.05 * abs(sin(13 * s)) * k
            baixar -= 0.16 * k
            levar(1, 0.2, 1.75, 0.5, k)
        elif g == "triste":
            baixar += 0.34 * k
            inclinar += 0.12 * k
        elif g == "toca":
            if cena.lugar.sino is not None and "sino" in a["texto"]:
                virar += 0.5 * k
                levar(1, 1.0, 2.75 - 0.35 * abs(sin(5 * s)), 0.5, k)
            else:
                levar(1, 0.42, 1.95 + 0.12 * sin(8 * s), 0.85, k)
                baixar += 0.12 * k
        elif g == "bravo":
            inclinar += 0.09 * k
            pender += 0.03 * sin(20 * s) * k
            for i, d in enumerate((-1, 1)):
                levar(i, d * 0.56, 1.55, 0.3, k)
        elif g == "pensa":
            levar(1, 0.2, 2.3, 0.62, k)
            virar += 0.2 * k
            pender += 0.05 * k
        elif g == "dorme":
            baixar += 0.3 * k
            inclinar += 0.05 * sin(2 * s) * k
        elif g == "olha":
            para = 0.0
            if re.search(r"tras|lado|direita|padaria|porta", a["texto"]):
                para = 0.85
            elif "esquerda" in a["texto"]:
                para = -0.85
            sobe = re.search(r"cima|ceu|alto|montanha|lua|estrela|sol\b", a["texto"])
            desce = re.search(r"baixo|chao|relogio|papel|livro", a["texto"])
            if "lados" in a["texto"] or "procura" in a["texto"]:
                para = 0.8 * sin(3.2 * s)
            virar += (para or (0 if sobe or desce else 0.45 * -lado)) * k
            baixar += (-0.32 if sobe else 0.32 if desce else 0) * k
        else:
            for i, d in enumerate((-1, 1)):
                levar(i, d * 0.72, 1.95 + 0.06 * sin(5 * s), 0.6, k * 0.9)
            baixar += 0.06 * sin(6 * s) * k
    pose(m, t, ator.spec, o, yaw=yaw, turn=virar, nod=baixar, lean=inclinar, bank=pender, hands=alvo, expression=cara, id=ator.id)


# Altura do centro da imagem e metade da altura vista, por enquadramento.
PLANOS = dict(geral=(2.15, 2.75), medio=(2.35, 1.75), perto=(2.75, 1.08), detalhe=(2.85, 0.72), de_baixo=(2.5, 1.95))


def filmar(pedido, cena, aspecto):
    """Uma tomada para cada mudanca de camera. Em tela em pe, a camera recua ate os personagens caberem."""
    n = pedido["quadros"]
    fps = pedido["quadrosPorSegundo"]
    tomadas = {}
    for c in sorted(pedido["camera"], key=lambda c: c["entra"]):
        tomadas[min(round(c["entra"] * fps), n - 2)] = c
    if 0 not in tomadas:
        # Mudanca que chega antes de meio segundo vale desde o comeco: um plano de poucos quadros so pisca.
        primeira = min(tomadas, default=n)
        tomadas[0] = tomadas.pop(primeira) if primeira < fps / 2 else dict(plano="geral", movimento="aproxima", alvo="")
    inicios = sorted(tomadas)
    metade = (len(cena.atores) - 1) * 1.075 + 1.0
    planos = []
    for i, f in enumerate(inicios):
        c = tomadas[f]
        de, ate = f / fps, (inicios[i + 1] if i + 1 < len(inicios) else n) / fps
        altura, meia = PLANOS[c["plano"]]
        texto = simples(c["alvo"])
        alvo = next((a for a in cena.atores if texto and texto == simples(a.id)), None)
        fechado = c["plano"] in ("perto", "detalhe")
        if alvo is None and fechado and cena.atores:
            # Sem alvo, o plano fechado procura quem fala ou age primeiro nele.
            alvo = next((a for a in cena.atores if any(x["fim"] > de and x["inicio"] < ate for x in a.falas) or any(de <= x["de"] < ate for x in a.acoes)), cena.atores[0])
        x = alvo.x if alvo else 0.0
        largura = 0.95 if alvo and c["plano"] != "geral" else metade
        if "sino" in texto and cena.lugar.sino is not None:
            x, altura, largura = cena.lugar.sino[0] - (0 if fechado else 1.2), 3.1, 1.5
            meia = max(meia, 1.6)
        elif cena.lugar.sino is not None and c["plano"] == "geral":
            x, largura = 1.1, metade + 2.0
        fov = 38
        distancia = max(meia, largura / aspecto) / np.tan(np.deg2rad(fov / 2))
        olho_y = 0.45 if c["plano"] == "de_baixo" else altura + 0.35
        perto, longe = dict(aproxima=(1.1, 0.93), afasta=(0.93, 1.12)).get(c["movimento"], (1.0, 0.98))
        gira = dict(gira=(-0.42, 0.42), acompanha=(-0.12, 0.12)).get(c["movimento"], (-0.05, 0.03))
        chaves = []
        for t, k, a in ((de - 0.4, perto, gira[0]), (ate + 0.4, longe, gira[1])):
            d = distancia * k
            chaves.append((t, (x + d * sin(a), olho_y, d * np.cos(a)), (x, altura, 0), fov))
        planos.append(Shot(f"plano{i}", de, chaves, light=cena.luz, shadow=((0, 0, -4), 20)))
    return planos


class CenaPronta:
    def __init__(self, pedido):
        self.pedido = pedido
        agem = {a["personagem"] for a in pedido["acoes"]}
        # O narrador so aparece se tiver uma acao.
        elenco = [p for p in pedido["personagens"] if p["papel"] != "narrador" or p["id"] in agem][:6]
        # O sino fica a direita: quem mexe nele fica por ultimo, ao lado.
        elenco.sort(key=lambda p: any(a["personagem"] == p["id"] and "sino" in simples(a["acao"]) for a in pedido["acoes"]))
        self.atores = [Ator(p, i, len(elenco), pedido) for i, p in enumerate(elenco)]
        textos = " ".join([pedido["lugar"], pedido["cenario"], *(a["acao"] for a in pedido["acoes"])])
        self.lugar = Lugar(textos.lower(), pedido["clima"])
        self.luz = LUZ.get(pedido["hora"], "noon")
        if pedido["clima"] == "chuva" and self.luz != "night":
            self.luz = "gelo"
        self.toques = [a["entra"] for a in pedido["acoes"] if "sino" in simples(a["acao"]) and re.search(r"toca|puxa|balanca|bate", simples(a["acao"]))]

    def mundo(self, m):
        self.lugar.montar(m)

    def animar(self, m, t):
        for ator in self.atores:
            atuar(m, t, ator, self)
        if self.lugar.sino is not None:
            angulo = sum(0.42 * sin(7.5 * (t - q)) * np.exp(-1.1 * (t - q)) for q in self.toques if t >= q)
            balancar_sino(m, self.lugar.sino, angulo)
        clima = self.pedido["clima"]
        if clima == "neve" or (self.lugar.neve and clima is None and not self.lugar.dentro):
            m.air.snow(m.eye, t)
        elif clima in ("chuva", "vento") and not self.lugar.dentro:
            self._no_ar(m, t, clima)

    @staticmethod
    def _no_ar(m, t, clima):
        chuva = clima == "chuva"
        a, b, c, d = np.random.default_rng(77).random((4, 420 if chuva else 90))
        lado = 15.0
        anda = V(-1.5, -19, 0) if chuva else V(7.5, -0.6 , 0.4)
        base = np.stack((a, b, c), 1) * lado + t * anda
        if not chuva:
            base[:, 1] += 0.5 * np.sin(3 * t + 9 * d)
        # Cada gota e um risco de cinco pontos.
        for j in range(5 if chuva else 1):
            p = base + anda * 0.0035 * j
            m.air.emit(m.eye + (p - m.eye) % lado - lado / 2, 0.011 if chuva else 0.03 + 0.03 * d, 0.42 if chuva else 0.7, 0, d)


def montar(pedido, aspecto):
    cena = CenaPronta(pedido)
    return Scene(
        length=pedido["quadros"] / pedido["quadrosPorSegundo"],
        shots=filmar(pedido, cena, aspecto),
        world=cena.mundo,
        animate=cena.animar,
        cast=tuple(a.spec for a in cena.atores),
        signs=("", "PADARIA" if cena.lugar.padaria else "", ""),
    )
