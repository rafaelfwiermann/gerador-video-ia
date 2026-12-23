"""Como cada acao do catalogo e representada.

Toda acao nasce de uma palavra: `s` e o tempo desde ela. Antes dela (s < 0) o corpo se prepara; no fim, assenta.
As posicoes locais sao de um adulto alto (ombro em 1,54, queixo em 1,64, alcance de 1,10); `Corpo` ajusta aos outros.
"""
from dataclasses import replace
from math import cos, exp, pi, sin

import numpy as np
from boca import Boca
from bonecos import FELIZ_ABERTO, ROSTOS, Pose, boneco, mistura, vestir
from engine.animation import steps
from engine.core import V, ease, lerp, rot, unit, up
from formas import base_mao, mola, pega, salto, tranco

ANTES, DEPOIS = 0.34, 0.40
# acao: (quanto dura sem "sai", cara durante, cara depois)
ACOES = dict(
    chega=(1.7, None, None), sai=(1.9, None, None), conversa=(2.2, None, None), acena=(1.6, "feliz", None), aponta=(1.7, None, None), olha=(2.0, None, None),
    pensa=(2.4, "desconfiado", None), susto=(1.0, "susto", "pasmo"), medo=(2.2, "medo", None), ri=(1.8, "feliz", None), triste=(2.4, "triste", None),
    bravo=(2.0, "bravo", None), festa=(1.9, "feliz", None), dorme=(3.0, "dormindo", None), escuta=(2.0, "curioso", None), grita=(1.3, "feliz", None),
    segura=(2.0, None, None), entrega=(1.1, "feliz", None), recebe=(1.1, "feliz", None), morde=(1.9, "doce", "feliz"), toca_sineta=(1.6, "feliz", None),
    toca_sino=(2.0, "feliz", "feliz"), sino_preso=(1.6, "esforco", "pasmo"), bola_chega=(1.0, "medo", None), bola_estoura=(1.2, "bravo", None),
)  # fmt: skip
# Quem esta por perto reage: olhar, ou levar um pequeno susto.
FORTES = {"susto", "bola_chega", "bola_estoura", "toca_sino", "grita"}
PARADAS = {"conversa", "olha", "pensa", "dorme", "recebe", "sai", "triste", "escuta"}


def janela(t, a, b, sobe=0.10, desce=0.14):
    """1 entre a e b, com entrada e saida suaves."""
    return ease(a, a + sobe, t) * (1 - ease(b, b + desce, t))


def numero(texto):
    return sum(ord(c) * (i + 3) for i, c in enumerate(texto))


class Corpo:
    """O estado do corpo num instante. As acoes somam em cima dele."""

    def __init__(self, ator, t):
        self.t, self.ator = t, ator
        self.medida = (V(1, 1, 1) if ator.alto else V(0.86, 0.75, 0.88)) * ator.visual.escala
        self.o = ator.lugar.copy()
        self.yaw = -0.05 * ator.x
        self.agacha = self.incl = self.lado = self.vira = self.baixa = self.tomba = self.pulo = 0.0
        self.estica = 1.0
        self.olhar = np.zeros(2)
        self.chapeu = np.zeros(2)
        self.maos, self.gestos, self.base, self.polo, self.pes = [None, None], ["relaxa", "relaxa"], [None, None], [None, None], (None, None)
        self.eixo = None             # para onde aponta o que esta na mao
        self.boca = None             # boca aberta por conta da acao

    def mundo(self, x, y, z):
        return self.o + rot(self.yaw) @ (V(x, y, z) * self.medida)

    def levar(self, i, p, k, gesto=None, dedos=None, palma=None, polo=None):
        """Leva a mao i (0 esquerda da tela, 1 direita) ao ponto local p, com forca k."""
        self.levar_ao_mundo(i, self.mundo(*p), k, gesto)
        if k > 0.5:
            A = rot(self.yaw)
            if dedos is not None:
                self.base[i] = base_mao(A @ V(*dedos), A @ V(*palma))
            if polo is not None:
                self.polo[i] = A @ V(*polo)

    def levar_ao_mundo(self, i, alvo, k, gesto=None, base=None):
        d = (-1, 1)[i]
        atual = self.mundo(0.61 * d, 0.92, 0.14) if self.maos[i] is None else self.maos[i]
        self.maos[i] = lerp(atual, alvo, k)
        if k > 0.5:
            self.gestos[i] = gesto or self.gestos[i]
            self.base[i] = base


class Ator:
    def __init__(self, p, x, pedido):
        self.id, self.visual, self.x = p["id"], vestir(p), x
        self.alto = p["corpo"] == "alto"
        self.cabeca = (2.14 if self.alto else 1.60) * p["escala"]
        self.lugar = V(x, 0, 0.10 * abs(x))
        self.fase = numero(self.id) % 7
        self.falas = [f for f in pedido["falas"] if f["personagem"] == self.id]
        self.boca = Boca(self.falas)
        self.acoes, self.posse, self.caras = [], [], []

    def agendar(self, minhas, fim):
        """`minhas`: as acoes deste ator em ordem. Cada uma acaba quando a proxima comeca, no maximo."""
        for i, a in enumerate(minhas):
            depois = minhas[i + 1]["entra"] if i + 1 < len(minhas) else fim + 1
            dura = ACOES[a["nome"]][0]
            ate = a["sai"] if a["sai"] is not None else a["entra"] + dura
            self.acoes.append(dict(a, de=a["entra"], ate=max(a["entra"] + 0.35, min(ate, max(depois - 0.10, a["entra"] + 0.5)))))

    def ensaiar_caras(self, outros, bola):
        """Linha do tempo das expressoes: as minhas ficam ate a proxima; as reacoes passam."""
        proprias = [(-9.0, "calmo")]
        if bola and bola["quem"] is not self:      # ninguem fica calmo ao lado de uma bola daquelas
            proprias.append((bola["parou"] - 0.55, "medo"))
            if bola["estoura"] is not None:
                proprias += [(bola["estoura"] + 0.04, "susto"), (bola["estoura"] + 0.9, "pasmo")]
        for a in self.acoes:
            _, durante, depois = ACOES[a["nome"]]
            durante, depois = a["expressao"] or durante, a["expressao"] or depois
            if durante:
                proprias.append((a["de"] - 0.06, durante))
            if depois:
                proprias.append((a["ate"], depois))
        proprias.sort(key=lambda c: c[0])
        self.caras = proprias[:]
        for r in self.reacoes(outros):
            if bola and r["de"] > bola["parou"] - 0.6:
                continue
            antes = [c for i, c in proprias if i <= r["de"]][-1]
            self.caras += [(r["de"], "susto" if r["forte"] else "curioso"), (r["de"] + (0.55 if r["forte"] else 1.0), antes)]
        self.caras.sort(key=lambda c: c[0])

    def reacoes(self, outros):
        lista = []
        for o in outros:
            if o is self:
                continue
            for a in o.acoes:
                de = a["de"] + 0.16
                # Quem faz ou fala alguma coisa nessa hora nao larga tudo para reagir.
                ocupado = any(m["de"] - ANTES < de + 0.5 and m["ate"] > de - 0.1 for m in self.acoes) or any(f["inicio"] < de + 0.3 and f["fim"] > de for f in self.falas)
                if a["nome"] not in PARADAS and not ocupado:
                    lista.append(dict(de=de, forte=a["nome"] in FORTES, x=o.x))
        return lista

    def rosto(self, t, c):
        i = max(j for j, (de, _) in enumerate(self.caras) if de <= t)
        r = ROSTOS[self.caras[i][1]]
        if i:
            r = mistura(ROSTOS[self.caras[i - 1][1]], r, ease(0, 0.15, t - self.caras[i][0]))
        abre, larg = self.boca.em(t)
        if any(f["inicio"] - 0.05 <= t <= f["fim"] + 0.05 for f in self.falas):
            r = replace(r, boca=round(abre, 3) if abre > 0.055 else 0.0, larg=round(max(r.larg, 0.095) * larg, 4), curva=round(r.curva * (0.35 if abre < 0.055 else 1.0), 3))
        elif c.boca is not None:
            r = mistura(r, FELIZ_ABERTO, c.boca)
        pisca = abs((t + self.fase * 0.61) % 3.1 - 0.08)
        olhar = tuple(round(float(np.clip(a + b, -1, 1)), 3) for a, b in zip(r.olhar, c.olhar))
        return replace(r, olhar=olhar, abre=round(r.abre * pisca / 0.08, 3) if pisca < 0.08 and r.abre < 1.15 else r.abre)

    def tem(self, t):
        """O que esta na mao agora: (objeto, mordido) ou None."""
        atual = None
        for quando, objeto, mordido in self.posse:
            if t >= quando:
                atual = (objeto, mordido) if objeto else None
        return atual

    @property
    def mao_ocupada(self):
        # Quem puxa a corda usa a mao direita; o resto fica na esquerda.
        return 0 if any(a["nome"] in ("toca_sino", "sino_preso") for a in self.acoes) else 1


# ---------- as acoes: f(c, a, s, k, p, cena); k = forca do gesto, p = preparo antes da palavra ----------
def _livre(c):
    return 1 - c.ator.mao_ocupada if c.ator.tem(c.t) else 1


def _lado_de(c, a, cena):
    """-1 a 1: para que lado da tela fica quem ou o que a acao cita."""
    para = a["para"]
    outro = next((o for o in cena.atores if o.id == para), None)
    if outro:
        return float(np.sign(outro.x - c.ator.x))
    if para == "sino" and cena.sino is not None:
        return 1.0
    return dict(esquerda=-1.0, direita=1.0).get(para, 0.0)


def acena(c, a, s, k, p, cena):
    i = _livre(c)
    d = (-1, 1)[i]
    c.levar(i, (0.70 * d, 0.80, 0.25), p)
    b = sin(14 * s)
    c.levar(i, ((1.02 + 0.15 * b) * d, 2.28, 0.34), k, "aberta", (0.25 * b * d, 1, 0.05), (0, 0, 1))
    c.tomba += 0.07 * b * k
    c.lado -= 0.06 * d * k
    c.estica += 0.03 * k - 0.05 * p
    c.vira += 0.30 * _lado_de(c, a, cena) * k


def aponta(c, a, s, k, p, cena):
    lado = _lado_de(c, a, cena)
    i = _livre(c) if not lado or c.ator.tem(c.t) else (0 if lado < 0 else 1)
    d = (-1, 1)[i]
    dire = {"cima": (0.35 * d, 1.0, 0.15), "baixo": (0.45 * d, -0.6, 0.6), "tras": (0.75 * d, 0.35, -0.55), "sino": (0.8, 0.75, 0.1)}.get(a["para"], (0.95 * d, 0.22, 0.30))
    n = unit(V(*dire))
    c.levar(i, (0.30 * d, 1.25, 0.55), p, "punho")
    c.levar(i, tuple(V(0.40 * d, 1.50, 0.05) + n * (0.98 + 0.04 * sin(9 * s))), k, "aponta", tuple(n), (0, -1, 0.2))
    c.vira += 0.42 * n[0] * k
    c.baixa -= 0.22 * n[1] * k
    c.olhar += V(0.7 * n[0], 0.6 * n[1]) * k
    c.lado -= 0.07 * d * k
    c.incl -= 0.05 * p


def olha(c, a, s, k, p, cena):
    para, lado = a["para"], _lado_de(c, a, cena)
    vira, baixa = lado * 0.75, 0.0
    if para == "cima":
        vira, baixa = 0.25, -0.34
    elif para == "baixo":
        baixa = 0.34
    elif para == "tras":
        vira = 1.15 if c.ator.x <= 0 else -1.15
        c.yaw += 0.5 * np.sign(vira) * k
    elif para == "lados":
        vira = 0.75 * sin(3.4 * s)
    elif not lado:
        vira = 0.55 if c.ator.x <= 0 else -0.55
    c.vira += vira * k - 0.18 * np.sign(vira) * p
    c.baixa += baixa * k - 0.10 * p
    c.olhar += V(np.sign(vira) * min(1, abs(vira)) * 0.8, -baixa * 1.8) * max(k, p)
    c.incl += 0.05 * k


def pensa(c, a, s, k, p, cena):
    i = _livre(c)
    d = (-1, 1)[i]
    c.levar(i, (0.55 * d, 1.05, 0.55), p)
    c.levar(i, (0.21 * d, 1.55 + 0.03 * sin(9 * s), 0.64), k, "aponta", (-0.25 * d, 1, 0.0), (0, 0, -1), (d, -0.7, 0.2))
    if c.ator.tem(c.t) is None:
        c.levar(1 - i, (0.12 * d, 1.08, 0.58), k, "relaxa", (d, 0.1, 0.1), (0, 0.4, -1))
    olho = -1 if s > 0.95 else 1
    c.tomba += 0.13 * d * k
    c.vira += 0.12 * olho * k
    c.olhar += V(0.65 * olho, 0.65) * k
    c.baixa -= 0.07 * k


def susto(c, a, s, k, p, cena):
    c.agacha += 0.16 * p
    c.estica += -0.10 * p + 0.09 * salto(s, 0, 0.30) - 0.09 * mola(s - 0.34, 2.6, 7.0)
    c.o[1] += 0.46 * salto(s, 0, 0.34)
    c.o[2] -= 0.22 * ease(0, 0.3, s) * (1 - ease(a["ate"] - a["de"], a["ate"] - a["de"] + DEPOIS, s))
    c.pulo += 0.50 * salto(s, 0.02, 0.50)
    c.chapeu += V(-0.25 * mola(s, 2.0, 3), 0.1) * (s > 0)
    c.incl -= 0.18 * k
    treme = 0.02 * sin(75 * s) * k
    for i, d in enumerate((-1, 1)):
        if i == c.ator.mao_ocupada and c.ator.tem(c.t):
            continue
        c.levar(i, (0.45 * d, 1.20, 0.50), p, "punho")
        c.levar(i, ((0.88 + treme) * d, 2.02, 0.40), k, "aberta", (0.45 * d, 1, 0.1), (0.2 * d, 0.1, 1))


def festa(c, a, s, k, p, cena):
    q = (s % 0.52) / 0.52
    c.agacha += 0.16 * p + 0.10 * k * (1 - min(1, q * 6))
    c.o[1] += 0.40 * 4 * q * (1 - q) * k * (s > 0)
    c.estica += 0.05 * k * sin(2 * pi * q) - 0.07 * p
    c.pulo += 0.10 * k * max(0, sin(2 * pi * q - 0.8))
    for i, d in enumerate((-1, 1)):
        c.levar(i, (0.70 * d, 0.75, 0.10), p, "punho")
        c.levar(i, ((0.70 + 0.10 * sin(12 * s)) * d, 2.50, 0.22), k, None if c.ator.tem(c.t) else "aberta", (0.3 * d, 1, 0), (0, 0, 1))
    c.boca = 0.8 * k


def medo(c, a, s, k, p, cena):
    c.o[0] += 0.018 * sin(80 * s) * k
    c.agacha += 0.10 * k + 0.04 * p
    c.incl -= 0.12 * k
    c.baixa += 0.06 * k
    c.olhar[0] += 0.6 * np.sign(sin(3.1 * s)) * k
    for i, d in enumerate((-1, 1)):
        c.levar(i, (0.26 * d, 1.42 + 0.02 * sin(70 * s + i), 0.62), k, "punho", (-0.2 * d, 1, 0.1), (0, 0, -1), (d, -0.6, 0))


def ri(c, a, s, k, p, cena):
    b = abs(sin(11 * s))
    c.incl += 0.10 * k - 0.16 * p
    c.o[1] += 0.03 * b * k
    c.estica += 0.03 * (b - 0.5) * k
    c.baixa -= 0.16 * b * k
    c.levar(_livre(c), (0.16 * (-1, 1)[_livre(c)], 0.98 + 0.04 * b, 0.62), k, "aberta", (-0.8, 0.3, 0), (0, 0, -1))
    c.boca = (0.35 + 0.5 * b) * k
    c.chapeu += V(0.10 * sin(11 * s), 0) * k


def triste(c, a, s, k, p, cena):
    suspiro = sin(min(1, max(0, s - 0.2) / 1.1) * pi)
    c.estica += 0.05 * p + 0.04 * suspiro * k - 0.05 * k
    c.baixa += 0.34 * k - 0.14 * p
    c.incl += 0.14 * k
    c.tomba += 0.06 * sin(1.7 * s) * k
    c.chapeu += V(0.05, 0.35) * k


def bravo(c, a, s, k, p, cena):
    c.incl += 0.13 * k - 0.10 * p
    c.vira += 0.12 * sin(13 * s) * k
    c.agacha += 0.05 * abs(sin(6.5 * s)) * k
    for i, d in enumerate((-1, 1)):
        if i == c.ator.mao_ocupada and c.ator.tem(c.t):
            continue
        c.levar(i, (0.66 * d, 1.00, 0.22), k, "punho", (-0.6 * d, -0.5, 0.4), (-d, 0, -0.2), (d, 0.1, -0.4))


def dorme(c, a, s, k, p, cena):
    cai = (s * 0.42) % 1
    c.baixa += (0.12 + 0.34 * ease(0, 0.8, cai) * (1 - ease(0.88, 0.96, cai))) * k - 0.16 * p
    c.tomba += 0.16 * k
    c.incl += 0.04 * sin(1.6 * s) * k
    c.estica += 0.02 * sin(1.9 * s) * k


def escuta(c, a, s, k, p, cena):
    lado = _lado_de(c, a, cena)
    i = _livre(c) if not lado or c.ator.tem(c.t) else (0 if lado < 0 else 1)
    d = (-1, 1)[i]
    c.levar(i, (0.75 * d, 1.30, 0.40), p, "aberta")
    c.levar(i, (0.68 * d, 1.98, 0.16), k, "aberta", (0.05 * d, 1, 0.15), (-0.4 * d, 0, 1))
    c.vira -= 0.42 * d * k
    c.tomba -= 0.16 * d * k
    c.lado -= 0.14 * d * k
    c.olhar += V(0.75 * d, 0.45) * k


def grita(c, a, s, k, p, cena):
    c.incl += 0.16 * k - 0.16 * p
    c.estica += 0.07 * p - 0.03 * k
    c.baixa -= 0.10 * k
    c.o[0] += 0.010 * sin(60 * s) * k
    for i, d in enumerate((-1, 1)):
        c.levar(i, (0.36 * d, 1.74, 0.56), max(k, 0.8 * p), "aberta", (-0.15 * d, 0.9, 0.5), (-d, 0, 0.1))
    c.boca = k


def conversa(c, a, s, k, p, cena):
    c.vira += 0.35 * _lado_de(c, a, cena) * k
    c.tomba += 0.05 * sin(5 * s) * k
    for i, d in enumerate((-1, 1)):
        if i == c.ator.mao_ocupada and c.ator.tem(c.t):
            continue
        b = sin(5.4 * s + 1.7 * i)
        c.levar(i, ((0.64 + 0.08 * b) * d, 1.26 + 0.11 * b, 0.62), 0.92 * k, "aberta", (0.65 * d, 0.75, 0.2), (-0.1 * d, 0.3, 0.95))


def segura(c, a, s, k, p, cena):
    i = c.ator.mao_ocupada
    d = (-1, 1)[i]
    c.levar(i, (0.60 * d, 0.72, 0.35), p, "segura")
    c.levar(i, (0.72 * d, 1.92 + 0.03 * sin(6 * s), 0.52), k, "segura")
    c.estica += 0.05 * k * exp(-2 * max(0, s)) - 0.06 * p
    c.vira += 0.28 * d * k
    c.olhar += V(0.7 * d, 0.4) * k
    c.eixo = (V(0.25 * d, 1, 0.25), k)


def _troca(c, cena, outro):
    """Ponto entre as duas pessoas, a altura das maos, e quanto este corpo precisa andar ate la."""
    alto = min(c.ator.cabeca, outro.cabeca) * 0.60
    p = V((c.ator.x + outro.x) / 2, alto, 0.55)
    falta = abs(p[0] - c.ator.x) - (0.90 if c.ator.alto else 0.72) * c.ator.visual.escala
    return p, max(0.0, falta) * np.sign(outro.x - c.ator.x)


def _passar(c, a, s, k, p, cena, recebe):
    outro = next((o for o in cena.atores if o.id == a["para"]), None)
    i = c.ator.mao_ocupada
    if outro is None:
        return segura(c, a, s, k, p, cena)      # sozinho em cena: oferece para quem assiste
    ponto, passo = _troca(c, cena, outro)
    lado = np.sign(outro.x - c.ator.x)
    # Quem da estende na palavra; quem recebe chega um pouco depois e puxa para si.
    estende = tranco(s, -0.10, 0.12) if -0.10 < s else 0.0
    estende *= 1 - ease(0.40, 0.72, s)
    if recebe:
        estende = ease(-0.02, 0.18, s) * (1 - ease(0.30, 0.60, s))
    c.o[0] += passo * estende
    c.lado -= 0.10 * lado * estende
    c.vira += 0.55 * lado * max(k, p)
    c.olhar += V(0.7 * lado, -0.3) * max(k, p)
    if not recebe:
        c.levar(i, (0.45 * (-1, 1)[i], 1.05, 0.35), p, "segura")
    c.levar_ao_mundo(i, ponto, estende, "segura" if not recebe or s > 0.2 else "aberta")
    c.eixo = (V(0.80 * (-lado if recebe else lado), 0.18, 0.45), estende)      # deitado: nao tampa o rosto de ninguem
    if recebe:
        c.estica += 0.05 * salto(s, 0.45, 0.3)


def entrega(c, a, s, k, p, cena):
    _passar(c, a, s, k, p, cena, False)


def recebe(c, a, s, k, p, cena):
    _passar(c, a, s, k, p, cena, True)


def morde(c, a, s, k, p, cena):
    i = c.ator.mao_ocupada
    d = (-1, 1)[i]
    perto = ease(-ANTES, -0.06, s) * (1 - ease(0.16, 0.42, s))
    c.levar(i, (0.40 * d, 1.20, 0.98), perto, "segura")
    c.eixo = (V(-0.40 * d, 0.62, -0.42), perto)
    c.boca = janela(s, -0.28, -0.03, 0.16, 0.05)
    nhac = janela(s, -0.05, 0.05, 0.05, 0.10)
    mastiga = sin(2 * pi * 3.2 * s) * k * (s > 0.15)
    c.baixa += 0.14 * nhac - 0.10 * janela(s, -0.3, -0.08)
    c.estica += 0.025 * mastiga
    c.tomba += 0.07 * sin(2 * pi * 1.6 * s) * k * (s > 0.15)


def toca_sineta(c, a, s, k, p, cena):
    i = c.ator.mao_ocupada
    d = (-1, 1)[i]
    b = balanco_da_sineta(a, c.t)
    c.levar(i, (0.66 * d, 0.90, 0.42), p, "segura")
    c.levar(i, ((0.76 + 0.10 * b) * d, 1.98 + 0.05 * abs(b), 0.40), k, "segura")
    c.eixo = (V(0.35 * b, 1, 0.1), k)
    c.tomba += 0.09 * b * k
    c.o[1] += 0.08 * abs(sin(2 * pi * 1.15 * s)) * k
    c.agacha += 0.07 * p


def balanco_da_sineta(a, t):
    s = t - a["de"]
    return sin(2 * pi * 2.3 * s) * (1 - ease(a["ate"] - a["de"] - 0.3, a["ate"] - a["de"], s)) if s > 0 else 0.0


def toca_sino(c, a, s, k, p, cena):
    alcanca = ease(-0.55, -0.20, s) * (1 - ease(a["ate"] - a["de"], a["ate"] - a["de"] + 0.3, s))
    puxa = tranco(s, -0.06, 0.12) if s > -0.06 else 0.0
    volta = sin(2 * pi * 0.85 * max(0, s)) * exp(-0.5 * max(0, s))
    c.yaw += 0.16 * alcanca
    c.levar_ao_mundo(1, V(cena.corda[0], c.mundo(0, 2.62 - 0.62 * puxa - 0.18 * volta * (s > 0.2), 0)[1], cena.corda[2]), alcanca, "segura", pega(up, V(-0.5, 0, 1)))
    c.levar(0, (-0.84, 1.02, 0.28), alcanca, None if c.ator.tem(c.t) else "punho")
    c.estica += 0.05 * alcanca * (1 - puxa)
    c.agacha += 0.12 * puxa * exp(-1.4 * max(0, s)) * alcanca
    c.lado -= (0.04 + 0.08 * puxa) * alcanca
    c.vira += 0.22 * alcanca * (1 - 0.7 * ease(0.5, 0.9, s))
    c.baixa -= 0.16 * alcanca * (1 - ease(0.5, 0.9, s))
    c.olhar += V(0.6, 0.55) * alcanca * (1 - ease(0.5, 0.9, s))
    c.chapeu += V(0.25 * volta + 0.12 * puxa, 0) * alcanca


def sino_preso(c, a, s, k, p, cena):
    """Agacha, pula na corda com o peso todo, treme e escorrega."""
    dura = a["ate"] - a["de"]
    alcanca = ease(-0.45, -0.12, s) * (1 - ease(dura, dura + 0.2, s))
    cai = ease(dura - 0.10, dura + 0.12, s)
    sobe = (tranco(s, 0, 0.20) if s > 0 else 0.0) * (1 - cai)
    forca_ = janela(s, 0.10, dura - 0.25, 0.1, 0.15)
    treme = sin(2 * pi * 13 * s) * forca_
    c.o[1] += 0.50 * sobe * c.medida[1]
    c.agacha += 0.22 * janela(s, -0.32, -0.04) - 0.06 * sobe
    c.incl -= 0.10 * sobe
    c.lado -= 0.14 * sobe
    c.estica += 0.05 * sobe + 0.03 * treme
    c.yaw += 0.26 * alcanca
    c.baixa -= 0.15 * alcanca
    c.chapeu += V(0.25 * sobe + 0.08 * treme, 0)
    y = c.mundo(0, 2.28, 0)[1]
    for i, dy in ((0, -0.30), (1, 0.0)):
        if i == 0 and c.ator.tem(c.t):
            continue
        c.levar_ao_mundo(i, V(cena.corda[0], y + dy * c.medida[1] + 0.02 * treme, cena.corda[2]), alcanca, "segura", pega(up, V(1 - 1.6 * i, 0, 0.4)))


def bola_estoura(c, a, s, k, p, cena):
    """So para quem sai de dentro da bola: salta para fora, cai e se sacode."""
    c.o[1] += 0.62 * max(0.0, 1 - (s / 0.34) ** 2) if s < 0.34 else 0.0
    c.estica += 0.10 * (s < 0.34) - 0.14 * mola(s - 0.34, 2.6, 6)
    sacode = sin(26 * s) * janela(s, 0.55, 1.0)
    c.vira += 0.22 * sacode
    c.lado += 0.05 * sacode
    abre = (1 - ease(0.35, 0.7, s)) * (s >= 0)
    for i, d in enumerate((-1, 1)):
        c.levar(i, (0.80 * d, 2.05, 0.35), abre, "aberta", (0.4 * d, 1, 0), (0, 0, 1))


def bola_chega(c, a, s, k, p, cena):
    """Quem anuncia a bola se protege dela."""
    encolher(c, max(k, 0.7 * p), -1)


def encolher(c, k, lado):
    c.incl -= 0.10 * k
    c.lado -= 0.20 * lado * k
    c.agacha += 0.10 * k
    c.vira += 0.35 * lado * k
    c.chapeu += V(-0.5 * lado, 0) * k
    for i, d in enumerate((-1, 1)):
        c.levar(i, (0.34 * d + 0.25 * lado, 1.66 + 0.1 * i, 0.58), k, "aberta", (0.1 * d, 1, 0), (lado, 0, 0.5))


FAZER = {f.__name__: f for f in (acena, aponta, olha, pensa, susto, festa, medo, ri, triste, bravo, dorme, escuta, grita, conversa, segura, entrega, recebe, morde, toca_sineta, toca_sino, sino_preso, bola_estoura, bola_chega)}


# ---------- andar ----------
def andar(c, a, de, para, t):
    """De um ponto a outro no tempo da acao, com o pe preso no chao enquanto apoia."""
    k = np.clip((t - a["de"]) / (a["ate"] - a["de"]), 0, 1)
    anda = para - de
    dist = np.linalg.norm(anda)
    m = c.medida[1]
    n = max(3, round(dist / (0.62 * m)))
    lado = unit(np.cross(up, anda))

    def pisar(j, l):
        return de + anda * np.clip((j + 0.5) / n, 0, 1) + lado * 0.19 * l * m

    fase = n * k
    c.o = de + anda * k + up * 0.06 * sin(pi * fase) ** 2 * m
    c.yaw = float(np.arctan2(anda[0], anda[2])) * 0.80      # um pouco de tres quartos: o rosto aparece
    c.pes = tuple((p, 0.0) for p, *_ in steps(fase, pisar))
    g = sin(pi * fase)
    c.lado += 0.06 * g
    c.incl += 0.06
    c.chapeu += V(-0.14 * sin(pi * fase - 0.7), 0)
    for i, d in enumerate((-1, 1)):
        c.levar(i, (0.60 * d, 0.95, 0.20 + 0.34 * g * d), 1.0, "punho")


# ---------- um quadro ----------
def atuar(m, t, ator, cena):
    """Desenha o personagem no instante t. Devolve o corpo e onde ficaram as maos, ou None se ele nao esta em cena."""
    c = Corpo(ator, t)
    fora = V((1 if ator.x > 0 else -1) * cena.beira, 0, 0.6)
    for a in ator.acoes:
        if a["nome"] == "bola_estoura" and t < a["de"]:
            return None      # ainda dentro da neve
        if a["nome"] == "chega":
            primeira = a is ator.acoes[0] and not any(f["inicio"] < a["de"] for f in ator.falas)
            if primeira:      # comeca a andar fora do quadro, para aparecer na palavra
                a = dict(a, de=a["de"] - 0.45)
                if t < a["de"]:
                    return None
            if t < a["ate"] and t >= a["de"]:
                andar(c, a, fora if primeira else ator.lugar + V(-0.9 * np.sign(ator.x or 1), 0, -0.5), ator.lugar, t)
            elif primeira:      # freia e assenta
                q = t - a["ate"]
                c.yaw = lerp(-0.45 * pi * np.sign(fora[0] - ator.x), c.yaw, ease(0, 0.30, q))
                c.estica -= 0.07 * mola(q, 2.4, 6)
        elif a["nome"] == "sai" and t >= a["de"] - ANTES:
            if t >= a["ate"]:
                return None
            if t < a["de"]:
                c.incl -= 0.10 * ease(-ANTES, 0, t - a["de"])
            else:
                andar(c, a, ator.lugar, fora, t)

    fala = any(f["inicio"] <= t <= f["fim"] for f in ator.falas)
    c.estica += 0.008 * sin(2.4 * t + ator.fase)
    c.vira += 0.06 * sin(0.9 * t + ator.fase)
    c.lado += 0.015 * sin(1.1 * t + 2 * ator.fase)
    if fala:
        c.baixa += 0.045 * sin(8 * t)
        c.tomba += 0.04 * sin(3.1 * t + ator.fase)
    for outro in cena.atores:
        if outro is not ator:
            q = max((janela(t, f["inicio"] - 0.1, f["fim"], 0.25, 0.3) for f in outro.falas), default=0)
            c.vira += 0.40 * np.sign(outro.x - ator.x) * q
            c.olhar[0] += 0.5 * np.sign(outro.x - ator.x) * q

    tem = ator.tem(t)
    if tem:
        i = ator.mao_ocupada
        c.levar(i, (0.60 * (-1, 1)[i], 1.02, 0.52), 1.0, "segura")
    for r in ator.reagir:
        s = t - r["de"]
        if -0.05 < s < 1.4:
            lado, k = np.sign(r["x"] - ator.x), janela(s, 0, 0.9, 0.14, 0.4)
            c.vira += 0.42 * lado * k
            c.olhar[0] += 0.6 * lado * k
            c.estica += 0.04 * salto(s, 0, 0.3)
            if r["forte"]:
                c.o[1] += 0.16 * salto(s, 0, 0.26)
                c.pulo += 0.18 * salto(s, 0.02, 0.36)
                c.incl -= 0.08 * k
    if cena.bola and cena.bola["quem"] is not ator:
        s = t - cena.bola["parou"]
        encolher(c, janela(s, -0.55, 0.45, 0.35, 0.5), -1)
    for a in ator.acoes:
        s, dura = t - a["de"], a["ate"] - a["de"]
        if a["nome"] in FAZER and -0.6 <= s < dura + DEPOIS:
            # O gesto parte um pouco antes, para o golpe cair em cima da palavra.
            k = (tranco(s, -0.09, 0.11) if s > -0.09 else 0.0) * (1 - ease(dura, dura + DEPOIS, s))
            p = ease(-ANTES, -0.13, s) * (1 - ease(-0.10, 0.02, s))
            FAZER[a["nome"]](c, a, s, k, p, cena)

    if tem:      # eixo do que esta na mao, ja no mundo
        d = (-1, 1)[ator.mao_ocupada]
        eixo = V(0.30 * d, 0.95, 0.30) if tem[0] == "pao" else V(0, 1, 0.02)
        if c.eixo is not None and tem[0] in ("pao", "sineta"):
            eixo = lerp(eixo, c.eixo[0], np.clip(c.eixo[1], 0, 1))
        c.eixo_no_mundo = rot(c.yaw) @ unit(eixo)
        c.base[ator.mao_ocupada] = pega(c.eixo_no_mundo, rot(c.yaw) @ V(-0.35 * d, 0.05, 1))
        c.gestos[ator.mao_ocupada] = "segura"
    pontos = boneco(m, t, ator.visual, Pose(
        o=c.o, yaw=c.yaw, agacha=c.agacha, incl=c.incl, lado=c.lado, estica=float(np.clip(c.estica, 0.78, 1.2)), vira=float(np.clip(c.vira, -1.3, 1.3)), baixa=float(np.clip(c.baixa, -0.5, 0.55)), tomba=c.tomba,
        maos=tuple(c.maos), gestos=tuple(c.gestos), base=tuple(c.base), polo=tuple(c.polo), pes=c.pes, chapeu=tuple(np.clip(c.chapeu, -0.8, 0.8)), pulo=c.pulo, rosto=ator.rosto(t, c)))  # fmt: skip
    return c, pontos
