"""Personagens com rosto e maos que atuam. Nasceram no filme "O sino da padaria"; aqui, tudo varia por dados.

O corpo tem duas formas: "alto" (tronco comprido, queixo largo) e "baixo" (redondo, queixo pequeno).
Cabelo, chapeu, bigode, oculos, roupa, cores e tamanho sao escolhidos em `vestir`.
"""
from dataclasses import dataclass, replace
from functools import lru_cache
from math import pi, sin

import numpy as np
from cabecas import cabeca
from engine.characters import CharacterSpec, _material
from engine.core import Mesh, V, align, lathe, lerp, roll, rot, tilt, unit, up
from formas import base_mao, bola, cor, forma, tubo
from scipy.interpolate import PchipInterpolator


@dataclass(frozen=True)
class Rosto:
    olhar: tuple = (0.0, 0.0)
    abre: float = 0.86
    sobr: float = 0.0
    tilt: float = 0.0
    curva: float = 0.35
    boca: float = 0.0
    larg: float = 0.10
    assim: float = 0.0

    def linhas(self):
        return [(*self.olhar, self.abre), (self.sobr, self.tilt, self.curva), (self.boca, self.larg, self.assim)]


CAMPOS = ("abre", "sobr", "tilt", "curva", "boca", "larg", "assim")


def mistura(a, b, k):
    """Passa de uma expressao para outra sem salto."""
    k = min(1.0, max(0.0, k))
    d = {c: round(lerp(getattr(a, c), getattr(b, c), k), 4) for c in CAMPOS}
    return Rosto(olhar=tuple(round(lerp(x, y, k), 4) for x, y in zip(a.olhar, b.olhar)), **d)


# Os nomes sao os do catalogo. A boca que fala entra por cima.
ROSTOS = dict(
    calmo=Rosto(),
    feliz=Rosto(abre=0.92, sobr=0.35, curva=1.0, larg=0.135),
    orgulhoso=Rosto(abre=0.0, sobr=0.5, curva=1.0, larg=0.12),
    esforco=Rosto(abre=0.0, sobr=-0.55, tilt=0.95, curva=-0.55, boca=0.30, larg=0.135),
    susto=Rosto(abre=1.3, sobr=0.95, tilt=-0.55, curva=-0.3, boca=0.72, larg=0.085),
    desconfiado=Rosto(abre=0.56, sobr=-0.05, tilt=0.35, curva=-0.35, larg=0.075, assim=0.95),
    medo=Rosto(abre=1.18, sobr=0.55, tilt=-1.0, curva=-0.9, boca=0.28, larg=0.13),
    bravo=Rosto(abre=1.0, sobr=-0.2, tilt=0.75, curva=-0.8, larg=0.12),
    pasmo=Rosto(abre=0.70, sobr=0.45, tilt=-0.25, curva=-0.15, larg=0.055, assim=0.4),
    triste=Rosto(abre=0.72, sobr=0.35, tilt=-0.9, curva=-1.0, larg=0.10, olhar=(0.0, -0.6)),
    curioso=Rosto(abre=1.05, sobr=0.6, curva=0.4, larg=0.075, assim=0.6),
    doce=Rosto(abre=0.0, sobr=0.5, curva=1.0, larg=0.13),
    dormindo=Rosto(abre=0.0, sobr=-0.1, curva=-0.2, larg=0.06),
)
FELIZ_ABERTO = replace(ROSTOS["feliz"], boca=0.9, larg=0.12)

TRAJES = dict(casaco=1, camisa=2, vestido=3, listrada=4, avental=5)


@dataclass(frozen=True)
class Visual:
    """Como o personagem e. Tudo vem do catalogo, menos as cores."""

    id: str
    corpo: str = "alto"
    escala: float = 1.0
    cabelo: str = "curto"
    chapeu: str = "nenhum"
    bigode: bool = False
    barba: bool = False
    oculos: bool = False
    lenco: bool = False
    traje: str = "camisa"
    acessorio: str = "#c8553d"   # cor do chapeu, do lenco e dos lacos
    spec: CharacterSpec = None


def vestir(d):
    """Aparencia do pedido, ja conferida com o catalogo, para Visual."""
    baixo = d["corpo"] == "baixo"
    spec = CharacterSpec(
        d["id"], "atriz" if baixo else "ator", skin=d["pele"], body=d["cor"], clothes=d["corClara"], hair=d["corDoCabelo"], hat="#fffaf0" if d["chapeu"] == "padeiro" else d["corDoChapeu"],
        cheek="#f0695f" if baixo else "#d8604a", eyes="#261428", mouth="#e8686c", flags=TRAJES[d["traje"]] + 8 * d["idoso"],
    )  # fmt: skip
    return Visual(d["id"], d["corpo"], d["escala"], d["cabelo"], d["chapeu"], d["bigode"], d["barba"], d["oculos"], d["lenco"], d["traje"], d["corDoChapeu"], spec)


def curva(a, j, b, n=13):
    t = np.linspace(0, 1, n)[:, None]
    c = lerp(j, 2 * j - (a + b) / 2, 0.72)
    return (1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b


def cotovelo(a, b, l1, l2, polo):
    """Dobra de braco ou perna com comprimento fixo; o polo diz para que lado dobra."""
    d = b - a
    D = np.linalg.norm(d)
    if D > (l1 + l2) * 0.995:
        b = a + d * (l1 + l2) * 0.995 / D
        d, D = b - a, (l1 + l2) * 0.995
    D = max(D, 0.12)
    x = (l1 * l1 - l2 * l2 + D * D) / (2 * D)
    h = np.sqrt(max(0.0, l1 * l1 - x * x))
    e = unit(d)
    w = polo - e * (polo @ e)
    return a + e * x + unit(w) * h, b


def mao(m, p, R, gesto, c, lado, s=1.0):
    """Local: +Y dedos, +Z palma. Gestos: relaxa, aberta, punho, aponta, segura."""

    def g(x, y, z):
        return p + R @ V(x * lado, y, z) * s

    bola(m, g(0, 0.02, 0), V(0.108, 0.112, 0.078) * s, c, R, 0.02)
    xs = (-0.078, -0.027, 0.027, 0.078)
    if gesto in ("punho", "segura", "aponta"):
        for i, x in enumerate(xs):
            if gesto == "aponta" and i == 3:
                tubo(m, [g(0.045, 0.02, 0.03), g(0.050, 0.15, 0.03), g(0.050, 0.30, 0.03)], [0.046 * s, 0.043 * s, 0.038 * s], c, 0.017, 11)
                continue
            tubo(m, [g(x, 0.085, 0.01), g(x, 0.125, 0.062), g(x, 0.06, 0.112), g(x, 0.0, 0.095)], 0.036 * s, c, 0.016, 9)
        tubo(m, [g(0.095, -0.03, 0.03), g(0.115, 0.035, 0.09), g(0.04, 0.055, 0.135)], 0.036 * s, c, 0.016, 9)
        return
    ab, dobra = (1.0, 0.0) if gesto == "aberta" else (0.35, 0.075)
    for i, x in enumerate(xs):
        comp = (0.125, 0.15, 0.15, 0.115)[i]
        f = x * (1 + 0.95 * ab)
        tubo(m, [g(x, 0.075, 0), g((x + f) / 2, 0.08 + comp * 0.55, dobra * 0.3), g(f, 0.08 + comp, dobra)], [0.037 * s, 0.036 * s, 0.031 * s], c, 0.016, 9)
    tubo(m, [g(0.08, -0.03, 0.01), g(0.145 + 0.03 * ab, 0.03, 0.03), g(0.165 + 0.06 * ab, 0.095, 0.03)], [0.04 * s, 0.037 * s, 0.031 * s], c, 0.016, 9)


@lru_cache(None)
def _cabeca(alto):
    y = -0.50 * np.cos(np.linspace(0, pi, 41))
    if alto:   # queixo largo, bochecha cheia
        xs = [-0.50, -0.49, -0.45, -0.38, -0.28, -0.16, -0.04, 0.10, 0.24, 0.38, 0.47, 0.50]
        rs = [0, 0.16, 0.31, 0.43, 0.505, 0.525, 0.505, 0.470, 0.415, 0.30, 0.17, 0]
    else:      # maca: redonda, queixo pequeno
        xs = [-0.50, -0.49, -0.44, -0.34, -0.22, -0.08, 0.06, 0.20, 0.32, 0.42, 0.48, 0.50]
        rs = [0, 0.11, 0.25, 0.40, 0.495, 0.535, 0.52, 0.47, 0.385, 0.27, 0.14, 0]
    r = np.sqrt(np.maximum(0, PchipInterpolator(xs, np.square(rs))(np.clip(y, -0.5, 0.5))))
    q = lathe(r, y, 61)
    q[:, :, 2] *= 0.95
    return q, q / V(0.51, 0.47, 0.49)


@dataclass
class Pose:
    """Tudo que o corpo faz num instante. Posicoes de mao e pe em coordenadas do mundo (ou None)."""

    o: object = None
    yaw: float = 0.0
    agacha: float = 0.0          # quanto o quadril desce
    incl: float = 0.0            # tronco para frente (+) ou para tras (-)
    lado: float = 0.0            # tronco para o lado
    torce: float = 0.0           # ombros em relacao ao quadril
    estica: float = 1.0          # estica (>1) e achata (<1)
    vira: float = 0.0            # cabeca
    baixa: float = 0.0
    tomba: float = 0.0
    maos: tuple = (None, None)
    gestos: tuple = ("relaxa", "relaxa")
    base: tuple = (None, None)   # orientacao de cada mao
    polo: tuple = (None, None)
    pes: tuple = (None, None)    # (posicao, inclinacao da ponta)
    chapeu: tuple = (0.0, 0.0)   # balanco do chapeu (lado, frente)
    pulo: float = 0.0            # chapeu saltando da cabeca
    rosto: object = None


def boneco(m, t, visual, P):
    """Desenha um personagem no tamanho dele. Devolve onde ficaram as maos e a cabeca."""
    s = visual.escala
    if s == 1:
        return _boneco(m, t, visual, P)
    o = np.asarray(P.o, float)
    # Numa malha solta, em tamanho normal, e depois encolhe em volta dos pes.
    solta = Mesh()
    solta.materials = m.materials

    def dentro(p):
        return None if p is None else o + (np.asarray(p, float) - o) / s

    def fora(p):
        return o + (p - o) * s

    pes = tuple(None if p is None else (dentro(p[0]), *p[1:]) for p in P.pes)
    pontos = _boneco(solta, t, visual, replace(P, maos=tuple(dentro(p) for p in P.maos), pes=pes))
    v, i = solta.pack()
    v[:, :3] = o + (v[:, :3] - o) * s
    m.v.append(v)
    m.i.append(i + m.count)
    m.count += len(v)
    m.soles += [(fora(a), fora(b)) for a, b in solta.soles]
    return dict(pontos, cab=fora(pontos["cab"]), maos=[fora(p) for p in pontos["maos"]])


def _boneco(m, t, visual, P):
    spec, alto = visual.spec, visual.corpo == "alto"
    _, slot = _material(m, spec, P.rosto or ROSTOS["calmo"])
    pele, manga = cor(spec.skin), cor(spec.clothes if visual.traje == "avental" else spec.body)
    o = np.asarray(P.o, float)
    A = rot(P.yaw)
    B = A @ rot(P.torce) @ roll(P.lado) @ tilt(P.incl)
    e = P.estica
    larg = 1 / np.sqrt(e)
    hip = o + up * ((0.66 if alto else 0.42) - P.agacha)
    cab = hip + B @ V(0, (1.48 if alto else 1.18) * e, 0.05)
    H = A @ rot(P.torce + P.vira) @ roll(P.lado * 0.5 + P.tomba) @ tilt(P.incl * 0.45 + P.baixa)

    def corpo(x, y, z):
        return hip + B @ V(x * larg, y * e, z * larg)

    def h(x, y, z):
        return cab + H @ V(x * larg, y * e, z * larg)

    # tronco
    if alto:
        ys = [0, 0.004, 0.05, 0.17, 0.34, 0.55, 0.78, 0.95, 1.06, 1.10]
        rs = [0.01, 0.36, 0.46, 0.545, 0.56, 0.515, 0.435, 0.37, 0.26, 0.01]
    else:
        ys = [0, 0.004, 0.05, 0.16, 0.34, 0.52, 0.66, 0.75, 0.78]
        rs = [0.01, 0.50, 0.545, 0.545, 0.50, 0.42, 0.33, 0.22, 0.01]
    q = lathe(rs, ys, 41)
    q[:, :, 2] *= 0.88
    uv = q / V(0.56, ys[-1], 0.56 * 0.88)
    uv[:, :, 1] *= 0.985
    if alto:   # barriga projetada para a frente
        q[:, :, 2] += 0.06 * np.exp(-(((q[:, :, 1] - 0.32) / 0.25) ** 2))
    m.add((q * V(larg, e, larg)) @ B.T + hip, 5, slot, uv=uv)

    q, uv = _cabeca(alto)
    m.add((q * V(larg, e, larg)) @ H.T + cab, 4, slot, uv=uv)
    cabeca(m, t, visual, slot, h, H, P, corpo, B)

    # pernas
    lp = 0.37 if alto else 0.27
    calca, bota = cor("#5d5a68" if alto else "#584a72"), cor("#54302a" if alto else "#7a3b2a")
    for i, d in enumerate((-1, 1)):
        pos, ponta = (o + A @ V(0.20 * d, 0, 0.02), 0.0) if P.pes[i] is None else P.pes[i]
        F = A @ rot(0.22 * d) @ tilt(ponta)
        torn = np.asarray(pos) + F @ V(0, 0.15, -0.03)
        coxa = hip + B @ V(0.20 * d * larg, 0.10, 0)
        joe, torn2 = cotovelo(coxa, torn, lp, lp, A @ V(0.25 * d, 0, 1))
        tubo(m, curva(coxa, joe, torn2, 9), 0.125 if alto else 0.11, calca, 0.02, 13)
        forma(m, torn2, [0.01, 0.125, 0.135, 0.13, 0.01], [-0.09, -0.08, 0.02, 0.10, 0.11], bota, F, 0.02, 17)
        bola(m, torn2 + F @ V(0, -0.055, 0.085), (0.125, 0.098, 0.20), bota, F, 0.02)
        m.soles.append((np.asarray(pos) + F @ V(0, 0, -0.08), np.asarray(pos) + F @ V(0, 0, 0.24)))

    # bracos
    ls, ombro_y, ombro_x, r = (0.55, 0.88, 0.385, 0.105) if alto else (0.42, 0.60, 0.33, 0.10)
    maos = []
    for i, d in enumerate((-1, 1)):
        om = corpo(ombro_x * d, ombro_y, 0.0)
        alvo = P.maos[i]
        if alvo is None:
            alvo = corpo(d * 0.61, 0.26 + 0.012 * sin(2.1 * t + d), 0.14)
        polo = B @ V(0.75 * d, -0.55, -0.55) if P.polo[i] is None else np.asarray(P.polo[i], float)
        cot, alvo = cotovelo(om, np.asarray(alvo, float), ls, ls, polo)
        ante = unit(alvo - cot)
        punho = alvo - ante * 0.10
        tubo(m, curva(om, cot, punho, 13), np.linspace(r * 1.12, r * 0.92, 13), manga, 0.021, 13)
        forma(m, punho - ante * 0.045, [0.01, r * 1.22, r * 1.26, r * 1.22, 0.01], [0, 0, 0.045, 0.09, 0.09], cor(spec.clothes), align(ante), 0.018, 15)
        R = base_mao(ante, B @ V(-d, 0.0, 0.35) + 1e-3) if P.base[i] is None else P.base[i]
        mao(m, alvo, R, P.gestos[i], pele, d, 1.12 if alto else 1.0)
        maos.append(alvo)
    return dict(cab=cab, H=H, maos=maos)
