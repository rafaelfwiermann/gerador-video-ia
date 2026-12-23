"""Objetos do catalogo: sino, corda, pao, sineta, cesto, papel, flor, caixa e a bola de neve. Tambem o som desenhado e a neve levantada."""
from functools import lru_cache
from math import cos, exp, pi, sin

import numpy as np
from engine.core import V, align, eye3, lathe, lerp, normals, roll, rot, roundmesh, tilt, unit, up
from engine.environments import bank, frost
from formas import bola, caixa, cor, forma, girado, tubo

ALTURA_DO_SINO = 3.85
_EIXO = V(0, 1.61, 0)


# ---------- sino ----------
def poste_do_sino(m, onde, neve):
    """Poste a direita do sino, com a trave de onde ele pende."""
    pe = V(onde[0] + 1.6, 0, onde[2])
    trave = onde + _EIXO
    caixa(m, pe + V(0, 2.95, 0), (0.30, 6.1, 0.30), 0.35, k=44)
    meio, comp = (pe[0] + onde[0] - 0.85) / 2 + 0.05, 2.95
    caixa(m, V(meio, trave[1] + 0.12, onde[2]), (comp, 0.26, 0.28), 0.55, k=44)
    m.rod(pe + V(0, trave[1] - 1.15, 0), V(onde[0] + 0.55, trave[1] + 0.05, onde[2]), 0.10, 44, 0.4)
    if neve:
        caixa(m, V(meio, trave[1] + 0.30, onde[2]), (comp + 0.1, 0.13, 0.36), 0.0, k=24)
        bank(m, pe, (0.95, 0.38, 0.8))


def sino(m, onde, ang=0.0, gelo=False, badalo=0.0, tremor=0.0):
    def f(s):
        s.shape(V(0, -1.61, 0), [0.02, 0.69, 0.74, 0.72, 0.56, 0.47, 0.44, 0.33, 0.13, 0.01], [0.13, 0.02, 0.08, 0.17, 0.32, 0.78, 0.96, 1.14, 1.2, 1.36], 48, n=45)
        s.rod(V(0, -0.45, 0), V(0, 0, 0), 0.085, 35)
        s.ball(V(0.42 * sin(badalo), -1.63, 0), 0.185, 48)

    girado(m, roll(ang), onde + _EIXO, f)
    if not gelo:
        return
    p = onde + V(tremor, 0, 0)
    m.uniforms["sinoGelo"] = tuple(p)
    a = np.linspace(0, 2 * pi, 49)
    y = np.array([-0.42, -0.41, -0.30, -0.05, 0.25, 0.60, 0.95, 1.25, 1.48, 1.62, 1.66])
    q = lathe(np.array([0.01, 0.42, 0.68, 0.90, 0.88, 0.74, 0.68, 0.60, 0.42, 0.20, 0.01]), y, 49)
    ruga = 1 + 0.07 * np.sin(5 * a + 0.6) + 0.045 * np.sin(9 * a + 4)
    q[:, :, [0, 2]] *= (ruga[None] + 0.05 * np.sin(6 * y[:, None] + 3 * a[None]))[:, :, None]
    q[-1] = q[-1, :1]
    m.add(q + p, 82)
    for i in range(13):
        b = i * 2 * pi / 13
        r = 0.62 if i % 2 else 0.40
        frost(m, p + V(r * sin(b), -0.27, r * cos(b)), 0.40 + 0.75 * abs(sin(2.7 * i + 1)))


def ponta_do_badalo(onde, ang):
    return onde + _EIXO + roll(ang) @ V(0, -1.80, 0)


def corda(m, ini, fim, folga=0.0):
    t = np.linspace(0, 1, 15)[:, None]
    tubo(m, ini + t * (np.asarray(fim) - ini) + V(folga, 0, 0) * np.sin(pi * t), 0.042, cor("#d9a441"), 0.014, 9)


# ---------- o que cabe na mao ----------
def baguete(m, p, d, comp=1.55, dobra=0.0, mordida=False):
    """Pao comprido. dobra > 0: mole, caindo na ponta."""
    d = unit(np.asarray(d, float))
    t = np.linspace(0, 1, 23)
    s = np.asarray(p, float) + np.outer(t * comp, d) - np.outer(dobra * np.maximum(t - 0.30, 0) ** 1.6, up)
    fim = 17 if mordida else 23
    r = 0.142 * np.sqrt(np.clip(1 - (2 * t - 1) ** 4, 0.03, 1))
    tubo(m, s[:fim], r[:fim], cor("#d88434"), 0.02, 13, tampas=not mordida)
    side = unit(np.cross(d, up))
    topo = unit(np.cross(side, d))
    for i in range(3, fim - 2, 4):       # cortes claros da casca, em volta toda
        for q in range(5):
            w = q * 2 * pi / 5 + 0.35 * i
            v, z = topo * cos(w) + side * sin(w), side * cos(w) - topo * sin(w)
            a, b = s[i - 1] + v * r[i - 1] * 0.95 - z * 0.055, s[i + 1] + v * r[i + 1] * 0.95 + z * 0.055
            tubo(m, [a, (a + b) / 2 + v * 0.010, b], [0.012, 0.030, 0.012], cor("#ffd792"), 0, 7)
    if mordida:      # miolo a mostra, com marca de dente
        bola(m, s[fim - 1], (0.134, 0.05, 0.134), cor("#fff0cf"), align(d), 0.012, 15, 7)
        for w in (0.4, 2.2, 4.4):
            bola(m, s[fim - 1] + (topo * cos(w) + side * sin(w)) * 0.085 + d * 0.03, 0.05, cor("#fff0cf"), esp=0.010, n=9, mm=7)


def sineta(m, p, R, s=1.0, balanco=0.0):
    """Sininho de mao. Origem no cabo, boca para -Y local."""
    S = R @ roll(balanco)
    tubo(m, [p + R @ V(0, 0.12, 0) * s, p + R @ V(0, -0.14, 0) * s], 0.045 * s, cor("#7a3b2a"), 0.016, 9)
    forma(m, p, np.array([0.02, 0.27, 0.285, 0.25, 0.18, 0.15, 0.08, 0.01]) * s, np.array([-0.55, -0.56, -0.53, -0.47, -0.36, -0.22, -0.15, -0.13]) * s, 0, S, 0.02, 25, k=48)
    bola(m, p + S @ V(0.05 * sin(9 * balanco), -0.575, 0) * s, 0.065 * s, cor("#a8641c"), eye3, 0.012, 9, 7)


def cesto(m, p, R, s=1.0):
    """Origem na alca. Com dois paes dentro."""
    c, e = cor("#b9793c"), cor("#8a5226")
    p = p - R @ V(0, 0.76, 0) * s
    a = np.linspace(0, 2 * pi, 33)
    forma(m, p, np.array([0.02, 0.27, 0.36, 0.40, 0.345, 0.25, 0.02]) * s, np.array([0, 0, 0.18, 0.36, 0.355, 0.15, 0.15]) * s, c, R, 0.02, 33)
    for y, r in ((0.12, 0.345), (0.24, 0.385), (0.36, 0.41)):
        tubo(m, np.stack((np.cos(a) * r, 0 * a + y, np.sin(a) * r), 1) * s @ R.T + p, 0.028 * s, e, 0.010, 8, tampas=False)
    a = np.linspace(0, pi, 21)
    tubo(m, np.stack((np.cos(a) * 0.39, 0.36 + np.sin(a) * 0.42, 0 * a), 1) * s @ R.T + p, 0.032 * s, e, 0.012, 8)
    for x in (-0.13, 0.14):
        bola(m, p + R @ V(x, 0.36, 0.04 * x) * s, V(0.13, 0.12, 0.24) * s, cor("#d88434"), R, 0.016, 13, 9)


def papel(m, p, R, s=1.0):
    q = p + R @ V(0, 0.20, 0.02) * s
    caixa(m, q, V(0.46, 0.60, 0.02) * s, "#fff8e8", R)
    for i in range(4):
        caixa(m, q + R @ V(-0.03 * (i == 3), 0.17 - 0.11 * i, 0.012) * s, V(0.32 - 0.06 * (i == 3), 0.022, 0.012) * s, "#7c8796", R)


def flor(m, p, R, s=1.0):
    topo = p + R @ V(0, 0.52, 0) * s
    tubo(m, [p - R @ V(0, 0.18, 0) * s, topo], 0.024 * s, cor("#4f8f4a"), 0.010, 8)
    bola(m, p + R @ V(0.10, 0.24, 0) * s, V(0.10, 0.035, 0.05) * s, cor("#4f8f4a"), R @ roll(0.5), 0.010, 9, 7)
    for i in range(6):
        a = i * pi / 3
        bola(m, topo + R @ V(0.105 * cos(a), 0.105 * sin(a), 0.02) * s, 0.075 * s, cor("#ff6f61"), R, 0.012, 11, 8)
    bola(m, topo + R @ V(0, 0, 0.06) * s, 0.07 * s, cor("#ffd257"), R, 0.012, 11, 8)


def presente(m, p, R, s=1.0):
    q = p + R @ V(0, 0.27, 0) * s
    caixa(m, q, V(0.52, 0.42, 0.46) * s, "#3f8fb5", R)
    caixa(m, q, V(0.10, 0.43, 0.47) * s, "#ffd257", R)
    caixa(m, q, V(0.53, 0.43, 0.10) * s, "#ffd257", R)
    for d in (-1, 1):
        bola(m, q + R @ V(0.10 * d, 0.27, 0) * s, V(0.12, 0.065, 0.06) * s, cor("#ffd257"), R @ roll(0.4 * d), 0.014, 11, 8)


NA_MAO = dict(cesto=cesto, papel=papel, flor=flor, caixa=presente)


# ---------- bola de neve ----------
@lru_cache(None)
def _malha_bola():
    a = np.linspace(-pi / 2, pi / 2, 53)
    q = lathe(np.cos(a), np.sin(a), 91)
    g = np.random.default_rng(3)
    f = np.zeros(q.shape[:2])
    for _ in range(90):
        c, w, h = unit(g.normal(size=3)), g.uniform(14, 60), g.uniform(-0.018, 0.034)
        f += h * np.exp(w * (q @ c - 1) * 2)
    f[:, -1] = f[:, 0]
    f[0], f[-1] = f[0].mean(), f[-1].mean()
    return q * (1 + f)[:, :, None]


def bola_neve(m, c, r, R=eye3, achata=0.0):
    """Bolona que desceu juntando galho e tabua. achata > 0: freou com peso."""
    M = np.diag([1 + 0.5 * achata, 1 - achata, 1 + 0.5 * achata]) @ R
    P = _malha_bola() * r @ M.T + c
    n = normals(P)
    m.add(P, 83, 0, n=n, uv=_malha_bola())
    m.add(P + 0.035 * n, 3, n=n)
    # torroes grudados: quebram o contorno liso
    g = np.random.default_rng(17)
    for _ in range(46):
        d = unit(g.normal(size=3))
        z = r * g.uniform(0.035, 0.105)
        A = align(M @ d) @ rot(g.uniform(0, 6))
        e = V(z * g.uniform(1.0, 1.7), z * 0.62, z * g.uniform(0.9, 1.4))
        u = roundmesh(13, 9)
        m.add((u * e) @ A.T + c + M @ (d * r), 83, 0, n=unit(u / e) @ A.T, uv=u * 0.13 + d)

    def em(d, h=1.0):
        return c + M @ (unit(np.asarray(d, float)) * r * h)

    for d, t in (((0.9, 0.5, -0.3), 0.6), ((-0.7, 0.2, 0.8), 0.45), ((0.1, -0.8, -0.6), 0.55), ((-0.5, 0.75, -0.5), 0.5), ((0.35, 0.35, 0.9), 0.4), ((-0.95, -0.25, -0.1), 0.42)):
        a, b = em(d, 0.92), em(d, 1.0 + t * 0.62)
        tubo(m, [a, (a + b) / 2 + 0.05 * up, b], [0.07, 0.055, 0.03], cor("#6b3f31"), 0.016, 8)
        x = unit(np.cross(b - a, V(0.3, 1, 0.2)))
        for e, l in ((0.62, 1), (0.78, -1)):
            p = lerp(a, b, e)
            f = p + (unit(b - a) + l * x) * 0.17 * r
            tubo(m, [p, f], [0.035, 0.018], cor("#6b3f31"), 0.012, 7)
            bola(m, f, (0.085, 0.15, 0.085), cor("#1f7a6b"), align(f - p), 0.014, 9, 7)
    for d, giro in (((-0.2, 0.55, 0.8), 0.6), ((0.7, -0.3, 0.6), 2.0), ((-0.9, 0.15, 0.45), 0.4), ((-0.55, -0.6, -0.5), 1.4)):
        A = align(M @ unit(np.asarray(d, float))) @ rot(giro) @ tilt(0.45)
        m.box(em(d, 1.02), V(0.20, 0.75, 0.09) * (r / 1.5), 44, 0.7, A)


def restos_da_bola(m, c, k):
    """Monte de neve em volta de onde a bola estourou."""
    for i in range(15):
        a = i * 2 * pi / 15
        r = 1.12 + 0.16 * sin(3 * a)
        m.ball(c + V(r * sin(a), 0.02, r * cos(a)), V(0.36, 0.05 + (0.16 + 0.12 * abs(sin(2 * a + 1))) * k, 0.33), 24, 0.4, n=13, m=8)


# ---------- som desenhado e neve no ar ----------
def onda(m, c, raio, esp, normal=(0, 0, 1), tinta="#ffd257"):
    """Desenho do som: anel de luz que cresce."""
    if raio <= 0.02 or esp <= 0.002:
        return
    a = np.linspace(0, 2 * pi, 61)
    p = np.asarray(c, float) + (np.stack((np.cos(a), 0 * a, np.sin(a)), 1) * raio) @ align(np.asarray(normal, float)).T
    tubo(m, p, esp, cor(tinta), 0, 8, k=81, tampas=False)


def ondas(m, c, idade, vel=3.0, normal=(0, 0, 1), n=3, passo=0.22, esp=0.05, vida=1.0, tinta="#ffd257", r0=0.4):
    for i in range(n):
        u = idade - i * passo
        if 0 < u < vida:
            onda(m, c, r0 + vel * u, esp * (1 - u / vida) ** 0.7 * min(1, u * 12), normal, tinta)


def poeira(m, c, idade, forca=1.0, n=70, s=5, teto=0.8, vida=1.6):
    """Neve levantada: nasce rapida, freia no ar e some."""
    if not 0 <= idade < vida:
        return
    a, b, d, e = np.random.default_rng(s).random((4, n))
    k = 1 - exp(-3.2 * idade)
    raio = forca * (0.35 + 1.7 * b) * k
    y = forca * (0.15 + 1.5 * d) * k - 0.75 * idade**2 * d
    p = np.stack((np.sin(a * 2 * pi) * raio, np.maximum(y, 0.05), np.cos(a * 2 * pi) * raio * 0.8), 1)
    m.air.emit(np.asarray(c) + p, forca * (0.16 + 0.36 * e) * (0.55 + 0.9 * k), teto * (1 - idade / vida) ** 1.3, 1, a)


def torroes(m, c, idade, n=26, forca=4.0, s=9, tam=0.16, chao=0.05):
    """Pedacos de neve com arco, queda e parada no chao."""
    if idade < 0:
        return
    g = np.random.default_rng(s)
    for i in range(n):
        v = V(g.normal(0, 1), g.uniform(0.7, 1.7), g.normal(0, 1) - 0.35) * forca * g.uniform(0.45, 1)
        p0 = np.asarray(c) + unit(g.normal(size=3)) * 0.6
        t = min(idade, (v[1] + np.sqrt(v[1] ** 2 + 22 * max(0.0, p0[1] - chao))) / 11)
        p = p0 + v * t - up * 5.5 * t * t
        z = tam * g.uniform(0.5, 1.5)
        A = rot(5 * t + i) @ tilt(6 * t * (i % 3 - 1) + i)
        c0 = V(p[0], max(p[1], chao + z * 0.3), p[2])
        m.ball(c0, V(z, z * 0.78, z * 0.9), 24, 1.6, A, 13, 9)
        m.ball(c0 + A @ V(0.55, 0.30, 0.2) * z, V(0.62, 0.55, 0.6) * z, 24, 1.6, A, 11, 7)
