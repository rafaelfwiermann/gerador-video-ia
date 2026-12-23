"""Lugares do catalogo. Os personagens ficam perto da origem e olham para a camera, que esta em +Z."""
from math import cos, pi, sin

import numpy as np
from engine.core import V, lerp, normals, roll, up
from engine.environments import bank, house, lantern, pine, terrain
from formas import bola, caixa, cor, forma


# ---------- pecas ----------
def solo(m, x, z, altura, neve, tinta="#8cbf6a"):
    if neve:
        terrain(m, x, z, altura)
        return
    x, z = np.meshgrid(x, z)
    q = np.stack((x, np.broadcast_to(altura(x, z), x.shape), z), 2)
    m.add(q, 80, cor(tinta), n=-normals(q, False))


def arvore(m, p, h, tinta="#4f9a5b", semente=0):
    m.rod(p - up * 0.3, p + up * h * 0.55, 0.055 * h, 22, 0, 9)
    for j in range(4):
        a = j * 2.1 + semente
        bola(m, p + V(0.16 * h * cos(a) * (j > 0), h * (0.66 + 0.09 * j), 0.16 * h * sin(a) * (j > 0)), h * (0.27 - 0.03 * j), cor(tinta), esp=0.04, n=19, mm=12, k=80)


def mata(m, p, h, neve, semente):
    if neve:
        pine(m, p, h * 1.35, semente)
    else:
        arvore(m, p, h, ("#4f9a5b", "#69a94f", "#3f8a63")[semente % 3], semente)


def casa(m, p, w=5.0, h=3.6, parede="#f6e3c0", telhado="#c4553d", porta="#7a4632", vitrine=False):
    d = w * 0.8
    caixa(m, p + V(0, h / 2, 0), (w, h, d), parede)
    for lado in (-1, 1):
        caixa(m, p + V(lado * w * 0.27, h + w * 0.17, 0), (w * 0.72, 0.24, d + 0.9), telhado, roll(-lado * 0.62))
    for j in range(6):
        caixa(m, p + V(0, h + (j + 0.5) * w * 0.055, 0), (w * (1 - (j + 0.5) / 6), w * 0.057, d), parede)
    caixa(m, p + V(0, 1.05, d / 2 + 0.03), (1.15, 2.1, 0.12), porta)
    m.ball(p + V(0.38, 1.05, d / 2 + 0.13), 0.07, 48)
    for x in (-w * 0.32, w * 0.32):
        q, a, b = p + V(x, h * (0.42 if vitrine else 0.58), d / 2 + 0.03), (2.4 if vitrine else 1.1), (2.0 if vitrine else 1.1)
        m.box(q, (a, b, 0.12), 44)
        m.box(q + V(0, 0, 0.05), (a - 0.22, b - 0.22, 0.1), 46)
        m.box(q + V(0, 0, 0.11), (0.07, b - 0.2, 0.05), 44)
        if vitrine:
            for y in (0.16, 0.98):      # duas prateleiras de pao
                m.box(q + V(0, y - b / 2, 0.2), (a - 0.1, 0.07, 0.34), 44)
                for i in range(4):
                    bola(m, q + V(-0.81 + 0.54 * i, y - b / 2 + 0.15, 0.24), (0.22, 0.13, 0.15), cor("#d88434"), n=13, mm=9)
    if vitrine:
        m.box(p + V(0, h + 0.28, d / 2 + 0.16), (6.36, 1.43, 0.2), 48)
        m.box(p + V(0, h + 0.28, d / 2 + 0.28), (6.14, 1.23, 0.1), 51)      # a placa: o texto vem do motor
        for i in range(9):      # toldo listrado
            caixa(m, p + V(-w * 0.44 + i * w * 0.11, h * 0.80, d / 2 + 0.5), (w * 0.11, 0.10, 1.15), ("#d8322e", "#fff6e4")[i % 2])


def torre_do_farol(m, p):
    for j in range(5):
        r = 1.5 - 0.17 * j
        forma(m, p + up * 1.9 * j, [0.01, r, r - 0.17, 0.01], [0, 0, 1.9, 1.9], cor("#d9483b" if j % 2 == 0 else "#fff6e4"), esp=0.03, k=80)
    forma(m, p + up * 9.5, [0.01, 1.05, 1.05, 0.01], [0, 0, 0.18, 0.18], cor("#3d4152"), esp=0.03, k=80)
    m.shape(p + up * 9.68, [0.6, 0.6], [0, 1.1], 46, n=17)
    forma(m, p + up * 10.75, [0.95, 0.5, 0.01], [0, 0.5, 0.95], cor("#d9483b"), esp=0.03, k=80)


def banco(m, p):
    for y, z in ((0.55, 0), (0.95, -0.3), (1.2, -0.33)):
        m.box(p + V(0, y, z), (2.2, 0.12, 0.45 if y < 0.6 else 0.1), 44, 0.7)
    for x in (-0.85, 0.85):
        m.box(p + V(x, 0.27, 0), (0.12, 0.55, 0.4), 35)


def poste(m, x, z, neve, h=3.0):
    m.rod(V(x, -0.2, z), V(x, h, z), 0.07, 35)
    m.rod(V(x, h, z), V(x + 0.45, h + 0.12, z), 0.045, 35)
    lantern(m, V(x + 0.45, h - 0.35, z))
    if neve:
        bank(m, V(x, 0, z), (0.55, 0.22, 0.5))


def cerca(m, x0, x1, z, n, neve):
    for i in range(n):
        x = lerp(x0, x1, i / (n - 1))
        caixa(m, (x, 0.5, z), (0.16, 1.2, 0.12), 0.35, k=44)
        if neve:
            m.ball(V(x, 1.13, z), (0.14, 0.09, 0.13), 24, n=9, m=6)
    for y in (0.4, 0.8):
        caixa(m, ((x0 + x1) / 2, y, z), (abs(x1 - x0), 0.12, 0.08), 0.6, k=44)


def pico_longe(m, x, y, z, h, r, s):
    a, t = np.linspace(0, 2 * pi, 27), np.linspace(0, 1, 9)
    f = 1 + 0.22 * np.sin(3 * a + s) + 0.12 * np.sin(7 * a + 2 * s)
    f[-1] = f[0]
    raio = r * (1 - t[:, None]) ** 0.85 * f[None]
    n = np.random.default_rng(s).normal(0, 0.035, (9, 27))
    n[:, -1] = n[:, 0]
    q = np.stack((x + raio * np.sin(a), np.broadcast_to(y + h * (t[:, None] + n * (t[:, None] < 1)), raio.shape), z + raio * np.cos(a)), 2)
    m.add(q, 21)


def horizonte(m, neve, base=-6.0):
    """Montanhas longe, atras da cena."""
    if neve:
        for i in range(9):
            a = pi + (i - 4) * 0.27
            pico_longe(m, 235 * sin(a), base, 235 * cos(a), 58 + 30 * abs(sin(2.3 * i)), 70, i)
        return
    for i, (x, r) in enumerate(((-120, 52), (-46, 64), (38, 58), (118, 50), (-170, 60), (180, 62))):
        bola(m, V(x, base - r * 0.55, -170 - 9 * (i % 3)), (r * 1.6, r, r), cor(("#8fbfa0", "#7fb18a", "#a3cbb0")[i % 3]), esp=0, n=33, mm=17, k=80)


def _s(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def _ondinha(x, z):
    """Chao vivo longe dos personagens e plano embaixo deles."""
    longe = 1 - np.exp(-((z / 6) ** 2)) * (np.abs(x) < 14)
    return 0.10 * np.sin(x * 0.9 + 1) * np.sin(z * 0.7) * longe


GRADE_X = np.concatenate((np.linspace(-190, -46, 25), np.linspace(-44, 44, 105), np.linspace(46, 190, 25)))
GRADE_Z = np.concatenate((np.linspace(-240, -64, 28), np.linspace(-62, 40, 121)))


# ---------- lugares ----------
def _rua(m, neve, largura, padaria):
    def altura(x, z):
        return np.maximum(-z - 15, 0) * 0.30 * (1 + 0.2 * np.sin(x * 0.15)) + 0.012 * np.maximum(np.abs(x) - 26, 0) ** 1.5 + _ondinha(x, z) * (np.abs(x) > 9)

    solo(m, GRADE_X, GRADE_Z, altura, neve)
    if neve:
        house(m, V(0, 0, -6.6), 8, 7, 0.40, padaria)
        for x, z, w, h, c in ((-13.6, -7.8, 7.5, 6.2, 0.95), (15.0, -8.4, 7.5, 6.8, 0.12), (-23, 3.0, 6.5, 6.0, 0.55), (25, 4.0, 6.5, 6.0, 0.8)):
            house(m, V(x, 0, z), w, h, c)
        for x, z, c in ((-6, -25, 0.7), (9, -26, 0.25)):
            house(m, V(x, float(altura(x, z)), z), 7, 6.3, c)
    else:
        casa(m, V(0, 0, -7.6), 8.0, 4.6, vitrine=padaria)
        for x, z, w, h, parede, telhado, porta in (
            (-13.4, -8.5, 6.4, 4.2, "#cfe3e6", "#4f6d8f", "#3f5b52"), (13.6, -8.8, 6.6, 4.4, "#f3c9a5", "#7b5a86", "#59402f"),
            (-23, 1.5, 6.0, 4.0, "#f6e3c0", "#b5532a", "#4a5b7a"), (24, 2.0, 6.0, 4.0, "#dfe8c8", "#8a5a3c", "#7a4632"),
        ):  # fmt: skip
            casa(m, V(x, 0, z), w, h, parede, telhado, porta)
        banco(m, V(-5.0, 0, -3.0))
    if padaria:
        for x, z, s in ((-3.55, -1.35, 1.0), (-2.85, -1.22, 0.85)):      # sacos de farinha
            m.shape(V(x, 0, z), np.array([0.01, 0.40, 0.46, 0.44, 0.30, 0.16, 0.24, 0.01]) * s, np.array([0, 0.01, 0.2, 0.55, 0.80, 0.88, 1.02, 1.0]) * s, 80, cor("#ead7b4"))
    poste(m, -7.6, 0.0, neve)
    poste(m, 11.6, 0.2, neve)
    cerca(m, -20, -10, 5.5, 9, neve)
    cerca(m, 13, 23, 5.5, 9, neve)
    for i, (x, z, h) in enumerate(((-8.4, -5.6, 4.0), (9.4, -6.2, 3.7), (-19, -4.5, 5.2), (20.5, -4.5, 5.5))):
        mata(m, V(x, 0, z), h, neve, i)
    g = np.random.default_rng(4)
    for i in range(46):
        x, z = g.uniform(-60, 60), g.uniform(-60, -28)
        mata(m, V(x, float(altura(x, z)) - 0.15, z), g.uniform(3.7, 7.4), neve, i)
    horizonte(m, neve)


def _morro(m, neve, largura):
    def altura(x, z):
        k = _s(6, 68, -z) ** 1.12
        pico = 35 + 9 * np.exp(-(((x - 24) / 17) ** 2)) + 6 * np.exp(-(((x + 34) / 15) ** 2)) - 4.5 * np.exp(-(((x + 4) / 13) ** 2))
        onda = 1.1 * np.sin(x * 0.21 - z * 0.13) + 0.7 * np.sin(-z * 0.31 - x * 0.1)
        return pico * k * (1 - 0.62 * _s(68, 122, -z)) + onda * _s(11, 33, -z) + _ondinha(x, z)

    solo(m, GRADE_X, GRADE_Z, altura, neve)
    g = np.random.default_rng(4)
    n = 0
    while n < 120:      # mata na encosta, com uma clareira no meio
        x, z = g.uniform(-48, 48), g.uniform(-66, -9)
        if abs(x - 5.5 * sin(0.075 * z)) < 5.0 - 0.05 * z:
            continue
        mata(m, V(x, float(altura(x, z)) - 0.15, z), g.uniform(2.7, 5.5), neve, n)
        n += 1
    for x, s in ((-6.4, 1.0), (6.8, 1.3)):
        if neve:
            bank(m, V(x, 0, -2.6), (1.7 * s, 0.5 * s, 1.0))
        bola(m, V(x * 1.12, 0.15, -3.4), (0.9 * s, 0.7 * s, 0.7), cor("#8d8a93"), esp=0.03, k=80)
    horizonte(m, neve, base=-2.0)


def _mirante(m, neve, largura):
    fundo = -34.0

    def altura(x, z):
        # A vila fica la embaixo, atras do deque.
        return lerp(-3.2, fundo, _s(2, 58, -z) ** 0.9) - 0.10 * np.maximum(z - 1, 0) + 1.2 * np.sin(x * 0.21 + z * 0.13) * _s(8, 30, -z)

    solo(m, GRADE_X, GRADE_Z, altura, neve)
    n = int(np.ceil((largura + 1.6) / 0.42))
    meia = n * 0.21
    for i in range(n):
        caixa(m, V(-meia + 0.21 + 0.42 * i, -0.09, 0), (0.40, 0.18, 3.6), (i * 0.37) % 1, k=44)
    for x in np.linspace(-meia, meia, 2 + n // 6):
        caixa(m, V(x, -3.6, -1.6), (0.22, 7.0, 0.22), 0.3, k=44)
        caixa(m, V(x, 0.48, -1.7), (0.16, 0.96, 0.16), 0.3, k=44)
        if neve:
            m.ball(V(x, 1.0, -1.7), (0.16, 0.10, 0.16), 24, n=11, m=7)
    for y in (0.42, 0.80):
        caixa(m, V(0, y, -1.7), (2 * meia + 0.1, 0.11, 0.11), 0.6, k=44)
    if neve:
        caixa(m, V(0, 0.90, -1.7), (2 * meia + 0.1, 0.08, 0.18), 0.0, k=24)
    for i, (x, z) in enumerate(((-15, -74), (0, -78), (14, -72), (-27, -82), (27, -84), (7, -94), (-9, -96))):
        p = V(x, fundo, z)
        if neve:
            house(m, p, 7.5, 6.4, (0.4, 0.95, 0.12, 0.55, 0.8, 0.25, 0.7)[i])
        else:
            casa(m, p, 7.0, 4.4, ("#f6e3c0", "#cfe3e6", "#f3c9a5")[i % 3], ("#c4553d", "#4f6d8f", "#7b5a86")[i % 3])
    g = np.random.default_rng(6)
    for i in range(90):
        x, z = g.uniform(-62, 62), g.uniform(-120, -14)
        if abs(x) < 32 and -100 < z < -64:
            continue
        mata(m, V(x, float(altura(x, z)) - 0.15, z), g.uniform(3.0, 5.6), neve, i)
    for i, x in enumerate((-meia - 2.6, meia + 2.4)):
        mata(m, V(x, float(altura(x, -4.5)), -4.5), 6.0, neve, i)
    horizonte(m, neve, base=fundo)


def _campo(m, neve, largura):
    def altura(x, z):
        return np.maximum(0, -z - 15) ** 1.3 * 0.035 + _ondinha(x, z)

    solo(m, GRADE_X, GRADE_Z, altura, neve)
    for i in range(15):
        lado = -1 if i % 2 else 1
        z = -6.5 - 2.7 * i
        x = lado * (6.8 + 2.1 * (i % 5))
        mata(m, V(x, float(altura(x, z)), z), 3.6 + 1.5 * sin(i * 1.7) ** 2, neve, i)
    if neve:
        for x in (-5.2, 5.6):
            bank(m, V(x, 0, -1.8), (1.7, 0.42, 0.9))
    else:
        for i in range(14):
            pe = V(-7 + 1.1 * i + 0.4 * sin(5 * i), 0, -2.2 - 1.6 * sin(3 * i) ** 2)
            m.rod(pe, pe + up * 0.24, 0.016, 23, 0, 5)
            bola(m, pe + up * 0.27, (0.085, 0.05, 0.085), cor(("#ffd95e", "#ff8a7a", "#ffffff")[i % 3]), esp=0.01, n=9, mm=6, k=80)
    horizonte(m, neve)


def _praia(m, neve, largura, farol=False):
    solo(m, GRADE_X, GRADE_Z, lambda x, z: -0.075 * np.maximum(0, -z - 3) ** 1.1 + 0.03 * np.sin(x * 0.8), neve, "#ecd6a0")
    m.box(V(0, -0.95, -120), (380, 1.0, 225), 49)
    m.box(V(0, -0.42, -7.6), (170, 0.05, 0.35), 57)
    if farol:
        bola(m, V(7.2, -0.9, -17), (5.2, 2.1, 4.2), cor("#8d8577"), esp=0.05, n=27, mm=15, k=80)
        torre_do_farol(m, V(7.2, 0.9, -17))
    for i in range(6):
        bola(m, V(-9 + 1.6 * i + sin(i * 4), -0.05, -3.2 - 0.6 * (i % 3)), (0.5 + 0.12 * (i % 3), 0.3, 0.4), cor("#a39a8c"), esp=0.025, k=80)
    mata(m, V(-7.8, 0, -4.5), 4.4, neve, 2)


def _dentro(m, neve, largura):
    for i in range(24):
        m.box(V(-11.5 + i, -0.06, -1), (0.98, 0.12, 15), 44, (i * 0.37) % 1)
    caixa(m, V(0, 3.4, -5.6), (24, 7, 0.3), "#e9c9a2")
    m.box(V(0, 0.55, -5.4), (24, 1.1, 0.16), 44, 0.4)
    for x in (-10.5, 10.5):
        caixa(m, V(x, 3.4, -1), (0.3, 7, 10), "#dcb68d")
    for x in (-4.6, 4.6):
        m.box(V(x, 3.5, -5.4), (2.3, 2.3, 0.14), 44, 0.7)
        m.box(V(x, 3.5, -5.32), (2.0, 2.0, 0.12), 46)
        m.box(V(x, 3.5, -5.24), (0.1, 2.0, 0.08), 44, 0.7)
    m.box(V(0, 1.15, -3.9), (3.4, 0.16, 1.1), 44, 0.6)
    for x in (-1.5, 1.5):
        m.box(V(x, 0.55, -3.9), (0.16, 1.1, 0.9), 44, 0.5)
    for i in range(3):
        bola(m, V(-0.8 + 0.8 * i, 1.42, -3.8), (0.3, 0.2, 0.22), cor("#d79a4e"), k=80)


def _luz(m, p, r=0.11):
    """Lampada acesa: o mesmo material das janelas."""
    m.ball(p, (r, r, r), 46, n=9, m=6)


def noite_na_vila(m, variante):
    """A noite da vila era uma parede escura igual em toda cena: aqui entram as luzes, em tres arranjos."""
    if variante == 0:      # festa na rua: bandeirinhas acesas entre dois postes
        for x in (-4.4, 4.4):
            m.rod(V(x, 0, -3.2), V(x, 3.9, -3.2), 0.07, 35)
        for i in range(17):
            x = -4.4 + 0.55 * i
            y = 3.85 - 0.75 * (1 - (x / 4.4) ** 2)
            _luz(m, V(x, y, -3.2))
            if i < 16:
                m.rod(V(x, y + 0.1, -3.2), V(x + 0.55, 3.95 - 0.75 * (1 - ((x + 0.55) / 4.4) ** 2), -3.2), 0.012, 35, 0, 5)
    elif variante == 1:      # porta acesa, com um lampiao de cada lado
        m.box(V(0, 1.05, -4.33), (1.0, 1.95, 0.06), 46)
        for x in (-1.15, 1.15):
            lantern(m, V(x, 2.55, -4.15))
        for x in (-3.9, 4.2):
            lantern(m, V(x, 1.9, -2.8))
            m.rod(V(x, 0, -2.8), V(x, 1.55, -2.8), 0.06, 35)
    else:      # arvore iluminada de um lado, lampiao do outro
        arvore(m, V(-3.6, 0, -3.3), 3.9, "#3f8a63", 1)
        for i in range(14):
            a = 2.4 * i
            _luz(m, V(-3.6 + 1.0 * cos(a), 2.3 + 0.13 * i, -3.3 + 0.9 * max(sin(a), 0.45)), 0.075)
        m.rod(V(3.7, 0, -3.0), V(3.7, 3.0, -3.0), 0.07, 35)
        lantern(m, V(3.7, 3.3, -3.0))


LUGARES = dict(
    padaria=lambda m, neve, largura: _rua(m, neve, largura, True),
    vila=lambda m, neve, largura: _rua(m, neve, largura, False),
    morro=_morro,
    mirante=_mirante,
    campo=_campo,
    praia=_praia,
    farol=lambda m, neve, largura: _praia(m, neve, largura, True),
    dentro=_dentro,
)
