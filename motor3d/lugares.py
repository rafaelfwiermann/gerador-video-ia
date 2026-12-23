"""Cenarios prontos, escolhidos pelas palavras de "lugar" e "cenario". Tudo e forma simples feita em codigo."""
from math import cos, pi, sin

import numpy as np
from engine.core import Mesh, V, eye3, lathe, normals, roll, unit, up
from engine.environments import bank, bell, house, lantern, pine, terrain


def cor(texto):
    """#rrggbb em um numero so, como o material 80 espera."""
    return float(int(texto.lstrip("#"), 16))


def _pele(m, q, n, tinta, contorno):
    m.add(q, 80, cor(tinta), n=n)
    if contorno:
        m.add(q + contorno * n, 3, n=n)


def bola(m, p, raio, tinta, contorno=0.03, R=eye3, n=19, k=12):
    a = np.linspace(-pi / 2, pi / 2, k)
    u = lathe(np.cos(a), np.sin(a), n)
    r = np.broadcast_to(np.asarray(raio, float), (3,))
    _pele(m, (u * r) @ R.T + p, unit(u / r) @ R.T, tinta, contorno)


def torno(m, p, raios, alturas, tinta, contorno=0.03, n=25):
    q = lathe(raios, alturas, n)
    _pele(m, q + p, normals(q), tinta, contorno)


def chao(m, tinta, altura=lambda x, z: 0 * x):
    x, z = np.meshgrid(np.linspace(-70, 70, 81), np.linspace(-90, 30, 81))
    q = np.stack((x, altura(x, z), z), 2)
    m.add(q, 80, cor(tinta), n=-normals(q, False))


def arvore(m, p, h, tinta="#4f9a5b", semente=0):
    m.rod(p - up * 0.3, p + up * h * 0.55, 0.055 * h, 22, 0, 9)
    for j in range(4):
        a = j * 2.1 + semente
        bola(m, p + V(0.16 * h * cos(a) * (j > 0), h * (0.66 + 0.09 * j), 0.16 * h * sin(a) * (j > 0)), h * (0.27 - 0.03 * j), tinta, 0.04)


def casa(m, p, w=5.0, h=3.6, parede="#f6e3c0", telhado="#c4553d", porta="#7a4632"):
    d = w * 0.8
    m.box(p + V(0, h / 2, 0), (w, h, d), 80, cor(parede))
    for lado in (-1, 1):
        m.box(p + V(lado * w * 0.27, h + w * 0.17, 0), (w * 0.72, 0.24, d + 0.9), 80, cor(telhado), roll(-lado * 0.62))
    for j in range(6):
        m.box(p + V(0, h + (j + 0.5) * w * 0.055, 0), (w * (1 - (j + 0.5) / 6), w * 0.057, d), 80, cor(parede))
    m.box(p + V(0, 1.05, d / 2 + 0.03), (1.15, 2.1, 0.12), 80, cor(porta))
    m.ball(p + V(0.38, 1.05, d / 2 + 0.13), 0.07, 48)
    for x in (-w * 0.32, w * 0.32):
        m.box(p + V(x, h * 0.58, d / 2 + 0.03), (1.1, 1.1, 0.12), 44)
        m.box(p + V(x, h * 0.58, d / 2 + 0.08), (0.88, 0.88, 0.1), 46)
        m.box(p + V(x, h * 0.58, d / 2 + 0.14), (0.07, 0.9, 0.05), 44)


def farol(m, p):
    for j in range(5):
        r = 1.5 - 0.17 * j
        torno(m, p + up * 1.9 * j, [0.01, r, r - 0.17, 0.01], [0, 0, 1.9, 1.9], "#d9483b" if j % 2 == 0 else "#fff6e4")
    torno(m, p + up * 9.5, [0.01, 1.05, 1.05, 0.01], [0, 0, 0.18, 0.18], "#3d4152")
    m.shape(p + up * 9.68, [0.6, 0.6], [0, 1.1], 46, n=17)
    torno(m, p + up * 10.75, [0.95, 0.5, 0.01], [0, 0.5, 0.95], "#d9483b")


def banco(m, p):
    for y, z in ((0.55, 0), (0.95, -0.3), (1.2, -0.33)):
        m.box(p + V(0, y, z), (2.2, 0.12, 0.45 if y < 0.6 else 0.1), 44, 0.7)
    for x in (-0.85, 0.85):
        m.box(p + V(x, 0.27, 0), (0.12, 0.55, 0.4), 35)


def tem(texto, *palavras):
    return any(p in texto for p in palavras)


class Lugar:
    """O que ha no lugar e onde fica o que os personagens podem tocar."""

    def __init__(self, texto, clima):
        self.texto = texto
        self.neve = clima == "neve" or tem(texto, "neve", "gelo", "nevad")
        self.dentro = tem(texto, "dentro d", "sala", "cozinha", "quarto", "interior", "escola", "escritório", "loja por dentro")
        self.praia = tem(texto, "praia", "mar", "ilha", "porto", "oceano", "farol") and not tem(texto, "marrom", "março")
        self.vila = tem(texto, "vila", "cidade", "rua", "praça", "padaria", "loja", "casa", "feira", "mercado", "bairro")
        self.morro = tem(texto, "montanha", "morro", "serra", "alto d")
        self.padaria = tem(texto, "padaria", "loja", "mercad")
        self.farol = tem(texto, "farol")
        self.sino = V(3.1, 2.75, 0.2) if tem(texto, "sino") else None

    def montar(self, m):
        if self.dentro:
            self._dentro(m)
        elif self.neve:
            self._neve(m)
        elif self.praia:
            self._praia(m)
        else:
            self._campo(m)
        if self.sino is not None:
            x, y, z = self.sino
            for dx in (-1.05, 1.05):
                m.box(V(x + dx, (y + 1.9) / 2, z), (0.2, y + 1.9, 0.2), 44, 0.6)
            m.box(V(x, y + 1.85, z), (2.7, 0.22, 0.3), 44, 0.4)

    def _neve(self, m):
        eixo = np.linspace(-70, 70, 97)
        terrain(m, eixo, eixo - 20, lambda x, z: np.maximum(0, -z - 16) ** 1.35 * (0.16 if self.morro else 0.07) + 0.05 * np.sin(x * 0.7) * np.cos(z * 0.5))
        if self.vila or self.padaria:
            house(m, V(-0.6, 0, -10), w=8, h=7, c=0.7, shop=self.padaria)
            house(m, V(-11.5, 0, -12), w=7, h=6, c=0.35)
            house(m, V(11, 0, -13), w=7.5, h=6.4, c=0.5)
            lantern(m, V(-4.4, 2.4, -2.6))
            m.rod(V(-4.4, 0, -2.6), V(-4.4, 2.1, -2.6), 0.06, 35)
        for i in range(16):
            lado = -1 if i % 2 else 1
            p = V(lado * (7 + 2.3 * (i % 5) + (5 if self.vila else 0)), 0, -7 - 2.6 * i)
            p[1] = max(0, -p[2] - 16) ** 1.35 * (0.16 if self.morro else 0.07)
            pine(m, p, 4.2 + 1.7 * sin(i * 2.3) ** 2, i)
        for x in (-5.2, 5.6):
            bank(m, V(x, 0, -1.8), (1.7, 0.42, 0.9))

    def _campo(self, m):
        inclina = 0.13 if self.morro else 0.035
        chao(m, "#8cbf6a", lambda x, z: np.maximum(0, -z - 15) ** 1.3 * inclina + 0.04 * np.sin(x * 0.6) * np.cos(z * 0.45))
        for i, (x, r) in enumerate(((-34, 17), (-8, 21), (24, 19), (48, 15))):
            bola(m, V(x, -r * 0.55, -62 - 4 * i), (r * 1.5, r, r), ("#7fb18a", "#74a886")[i % 2], 0, n=33, k=17)
        if self.vila or self.padaria:
            casa(m, V(-0.4, 0, -10), 6.4, 4.2, telhado="#c4553d")
            casa(m, V(-10.2, 0, -11.5), 5.4, 3.7, "#cfe3e6", "#4f6d8f", "#3f5b52")
            casa(m, V(9.8, 0, -12), 5.8, 3.9, "#f3c9a5", "#7b5a86", "#59402f")
            m.rod(V(-4.6, 0, -2.6), V(-4.6, 2.9, -2.6), 0.07, 35)
            m.ball(V(-4.6, 3.05, -2.6), 0.26, 46)
            banco(m, V(4.9, 0, -2.2))
        for i in range(13):
            lado = -1 if i % 2 else 1
            z = -6.5 - 2.7 * i
            x = lado * (6.4 + 2.1 * (i % 5) + (6 if self.vila else 0))
            y = max(0, -z - 15) ** 1.3 * inclina
            arvore(m, V(x, y, z), 3.6 + 1.5 * sin(i * 1.7) ** 2, ("#4f9a5b", "#69a94f", "#3f8a63")[i % 3], i)
        for i in range(14):
            pe = V(-7 + 1.1 * i + 0.4 * sin(5 * i), 0, -2.2 - 1.6 * sin(3 * i) ** 2)
            m.rod(pe, pe + up * 0.24, 0.016, 23, 0, 5)
            bola(m, pe + up * 0.27, (0.085, 0.05, 0.085), ("#ffd95e", "#ff8a7a", "#ffffff")[i % 3], 0.01, n=9, k=6)

    def _praia(self, m):
        chao(m, "#ecd6a0", lambda x, z: -0.075 * np.maximum(0, -z - 3) ** 1.1 + 0.03 * np.sin(x * 0.8))
        m.box(V(0, -0.95, -60), (170, 1.0, 105), 49)
        m.box(V(0, -0.42, -7.6), (170, 0.05, 0.35), 57)
        if self.farol:
            bola(m, V(7.2, -0.9, -17), (5.2, 2.1, 4.2), "#8d8577", 0.05, n=27, k=15)
            farol(m, V(7.2, 0.9, -17))
        for i in range(6):
            bola(m, V(-9 + 1.6 * i + sin(i * 4), -0.05, -3.2 - 0.6 * (i % 3)), (0.5 + 0.12 * (i % 3), 0.3, 0.4), "#a39a8c", 0.025)
        arvore(m, V(-7.8, 0, -4.5), 4.4, "#5aa66a", 2)

    def _dentro(self, m):
        for i in range(24):
            m.box(V(-11.5 + i, -0.06, -1), (0.98, 0.12, 15), 44, (i * 0.37) % 1)
        m.box(V(0, 3.4, -5.6), (24, 7, 0.3), 80, cor("#e9c9a2"))
        m.box(V(0, 0.55, -5.4), (24, 1.1, 0.16), 44, 0.4)
        for x in (-10.5, 10.5):
            m.box(V(x, 3.4, -1), (0.3, 7, 10), 80, cor("#dcb68d"))
        for x in (-4.6, 4.6):
            m.box(V(x, 3.5, -5.4), (2.3, 2.3, 0.14), 44, 0.7)
            m.box(V(x, 3.5, -5.32), (2.0, 2.0, 0.12), 46)
            m.box(V(x, 3.5, -5.24), (0.1, 2.0, 0.08), 44, 0.7)
        m.box(V(0, 1.15, -3.9), (3.4, 0.16, 1.1), 44, 0.6)
        for x in (-1.5, 1.5):
            m.box(V(x, 0.55, -3.9), (0.16, 1.1, 0.9), 44, 0.5)
        for i in range(3):
            bola(m, V(-0.8 + 0.8 * i, 1.42, -3.8), (0.3, 0.2, 0.22), "#d79a4e", 0.02)


def balancar_sino(m, lugar, angulo):
    """O sino do motor nao gira: monta de lado e inclina em volta do eixo de cima."""
    solto = Mesh()
    bell(solto, V(0, -1.6, 0))
    R = roll(angulo)
    for v, i in zip(solto.v, solto.i):
        v = v.copy()
        v[:, :3] = v[:, :3] @ R.T + lugar + up * 1.75
        v[:, 3:6] = v[:, 3:6] @ R.T
        m.v.append(v)
        m.i.append(i + m.count)
    m.count += solto.count
