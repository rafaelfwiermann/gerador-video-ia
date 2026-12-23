"""Cabelo, chapeu, barba, oculos e lenco: o que diferencia um personagem do outro acima do pescoco."""
from math import pi, sin

import numpy as np
from engine.core import V, lathe, roll, rot, tilt
from formas import bola, cor, forma, mudar_cor, peca, tubo
from scipy.interpolate import PchipInterpolator


def cabeca(m, t, v, slot, h, H, P, corpo, B):
    """`h` e `corpo` levam pontos locais da cabeca e do tronco para o mundo. `v` e o Visual."""
    s = v.spec
    pele, fio = cor(s.skin), cor(s.hair)
    alto = v.corpo == "alto"
    if v.chapeu != "lenco":
        for d in (-1, 1):
            bola(m, h(0.505 * d, -0.02, -0.03), (0.055, 0.105, 0.085), pele, H, 0.018, 13, 9)
    nariz = cor(mudar_cor(s.skin, -0.12))
    if alto:
        bola(m, h(0, -0.075, 0.51), (0.100, 0.088, 0.098), nariz, H, 0.018, 15, 11)
    else:
        bola(m, h(0, -0.085, 0.515), (0.066, 0.060, 0.066), nariz, H, 0.016, 13, 9)
    _cabelo(m, v, h, H, fio)
    if v.bigode:
        _bigode(m, h, fio, P.rosto.curva if P.rosto else 0, 0.0 if alto else 0.055)
    if v.barba:
        a = np.linspace(-1.5, 1.5, 17)
        pts = [h(0.50 * sin(x), -0.10 - 0.335 * np.cos(x), 0.47 * np.cos(x)) for x in a]
        tubo(m, pts, 0.075 + 0.055 * np.cos(a), fio, 0.018, 13)
    if v.oculos:
        _oculos(m, h)
    if v.lenco:
        _lenco_no_pescoco(m, corpo, B, cor(v.acessorio), alto)
    CHAPEUS[v.chapeu](m, v, slot, h, H, P)


def _casca(m, h, H, c, frente, lado, tras, raio=0.565):
    """Cabelo inteirico, com a linha da testa em `frente`, a do lado em `lado` e a da nuca em `tras`."""
    a = np.linspace(0, 2 * pi, 61)
    b = np.interp(np.abs((a + pi) % (2 * pi) - pi), [0, 0.7, 1.35, 2.0, pi], [frente, frente + 0.02, lado, (lado + tras) / 2, tras])
    b[-1] = b[0]
    ang = np.linspace(0, 1, 16)[:, None] * np.arccos(np.clip(b / raio, -0.95, 0.95))
    q = np.stack((raio * np.sin(ang) * np.sin(a), raio * np.cos(ang) + 0.005, raio * 0.965 * np.sin(ang) * np.cos(a) - 0.015), 2)[::-1]
    q = np.concatenate((q[:1] * 0.88, q))
    peca(m, q @ H.T + h(0, 0, 0), c, 0.02)


def _cabelo(m, v, h, H, c):
    estilo = v.cabelo
    if v.chapeu == "lenco":
        for x in (-0.27, -0.14, 0.0, 0.14, 0.27):
            bola(m, h(x, 0.315 - 0.42 * x * x, 0.385 - 0.55 * x * x), (0.105, 0.085, 0.09), c, H, 0.016, 13, 9)
        return
    coberto = v.chapeu != "nenhum"
    if estilo == "careca" or coberto:
        # So a faixa que aparece embaixo do chapeu ou em volta da careca.
        bola(m, h(0, 0.06 if estilo == "careca" else 0.10, -0.12), (0.500, 0.20 if estilo == "careca" else 0.235, 0.405), c, H, 0.018, 25)
        for d in (-1, 1):
            bola(m, h(0.462 * d, 0.13, 0.06), (0.045, 0.13, 0.10), c, H, 0.0, 11, 8)
    elif estilo == "cacheado":
        for i in range(34):
            y = 0.52 - 0.0235 * i
            r = np.sqrt(max(0.0, 0.30 - y * y))
            a = i * 2.4
            if np.cos(a) > 0.25 and y < 0.24:
                a += pi
            bola(m, h(r * sin(a), y + 0.04, 0.96 * r * np.cos(a) - 0.04), 0.135, c, H, 0.018, 11, 8)
    else:
        _casca(m, h, H, c, 0.27, -0.02 if estilo == "curto" else -0.12, -0.26)
        for x, r in ((-0.20, 0.13), (0.02, 0.15), (0.23, 0.12)):    # mechas da franja
            bola(m, h(x, 0.30, 0.42 - 0.5 * x * x), (r, 0.085, 0.085), c, H @ roll(-0.5 * x - 0.15), 0.016, 13, 9)
    if estilo == "longo":
        forma(m, h(0, 0, -0.17), [0.05, 0.40, 0.47, 0.50, 0.46, 0.10], [-0.72, -0.70, -0.45, -0.15, 0.12, 0.14], c, H, 0.02, 25, 0.62)
    elif estilo == "coque":
        bola(m, h(0, 0.50, -0.30), 0.21, c, H, 0.02, 17, 11)
    elif estilo == "trancas":
        for d in (-1, 1):
            for j in range(4):
                bola(m, h((0.50 + 0.035 * j) * d, -0.14 - 0.145 * j, 0.0), 0.105 - 0.012 * j, c, H, 0.017, 11, 8)
            bola(m, h(0.62 * d, -0.66, 0), 0.055, cor(v.acessorio), H, 0.015, 9, 7)


def _bigode(m, h, c, curva, sobe):
    lev = 0.02 * curva
    for d in (-1, 1):
        pts = [h(0.015 * d, -0.175 + sobe, 0.515), h(0.10 * d, -0.195 + sobe, 0.515), h(0.20 * d, -0.205 + lev + sobe, 0.455), h(0.285 * d, -0.150 + 2.2 * lev + sobe, 0.40)]
        k = np.linspace(0, 1, 11)
        tubo(m, PchipInterpolator([0, 0.36, 0.72, 1], np.array(pts))(k), 0.074 * np.sqrt(np.clip(1.08 - k**2, 0.03, 1)), c, 0.013, 11)


def _oculos(m, h):
    c = cor("#c22b3c")
    k = np.linspace(0, 2 * pi, 27)
    for d in (-1, 1):
        x, y = 0.158 * d + 0.142 * np.cos(k), 0.035 + 0.142 * np.sin(k)
        z = 0.565 - 0.55 * x * x - 0.25 * y * y
        tubo(m, np.array([h(*p) for p in zip(x, y, z)]), 0.0165, c, 0.009, 8, tampas=False)
        tubo(m, [h(0.297 * d, 0.06, 0.50), h(0.42 * d, 0.08, 0.36), h(0.51 * d, 0.07, 0.12)], 0.014, c, 0.008, 7)
    tubo(m, [h(-0.025, 0.055, 0.565), h(0, 0.065, 0.585), h(0.025, 0.055, 0.565)], 0.015, c, 0.008, 7)


def _lenco_no_pescoco(m, corpo, B, c, alto):
    y, k, z = (0.965, 1.0, 0.0) if alto else (0.70, 0.92, 0.0)
    forma(m, corpo(0, y, 0.02), np.array([0.20, 0.335, 0.375, 0.345, 0.22]) * k, [-0.03, -0.03, 0.03, 0.10, 0.12], c, B, 0.02, 27, 0.93)
    bola(m, corpo(0.02, y, 0.40 * k), (0.075, 0.065, 0.05), c, B, 0.018, 11, 8)
    for d in (-1, 1):
        tubo(m, [corpo(0.02, y - 0.015, 0.41 * k), corpo(0.02 + 0.07 * d, y - 0.105, 0.45 * k + z), corpo(0.02 + 0.10 * d, y - 0.205, 0.46 * k + 0.03 * (not alto))], [0.035, 0.055, 0.03], c, 0.016, 9)


def _nenhum(m, v, slot, h, H, P):
    pass


def _padeiro(m, v, slot, h, H, P):
    """Faixa e fofo, que balanca atrasado."""
    lado, frente = P.chapeu
    C = H @ roll(-0.10)
    pos = h(0.0, 0.0, -0.02) + H @ V(0, P.pulo, 0)
    faixa = lathe([0.30, 0.468, 0.478, 0.474, 0.30], [0.245, 0.235, 0.36, 0.475, 0.48], 41)
    a = np.linspace(0, 1, 19)
    nos = [0, 0.10, 0.30, 0.52, 0.72, 0.88, 0.97, 1]
    q = lathe(np.interp(a, nos, [0.44, 0.50, 0.62, 0.655, 0.60, 0.42, 0.20, 0.01]), np.interp(a, nos, [0.44, 0.47, 0.565, 0.70, 0.83, 0.915, 0.94, 0.945]), 65)
    ang = np.linspace(0, 2 * pi, 65)
    q[:, :, [0, 2]] *= (1 + 0.035 * np.sin(13 * ang) * np.sin(pi * a)[:, None])[:, :, None]
    q[:, :, 1] += 0.05 * np.sin(2 * ang + 0.7) * (a[:, None] ** 2)
    dobra = np.maximum(q[:, :, 1] - 0.44, 0) ** 1.25
    uvq = q.copy()
    q[:, :, 0] += dobra * (lado + 0.17)
    q[:, :, 2] += dobra * (frente - 0.06)
    q[:, :, 1] -= 0.25 * dobra * (abs(lado) + abs(frente)) * np.clip(q[:, :, 0] * np.sign(lado + 1e-6), 0, 1)
    if v.corpo == "alto":
        m.add(faixa @ C.T + pos, 7, slot, uv=faixa)
        m.add(q @ C.T + pos, 6, slot, uv=uvq)
    else:
        peca(m, faixa @ C.T + pos, cor(v.spec.hat))
        peca(m, q @ C.T + pos, cor(v.spec.hat))


def _gorro(m, v, slot, h, H, P):
    lado, frente = P.chapeu
    C = H @ roll(-0.25 * lado) @ tilt(0.25 * frente)
    p = h(0, 0, -0.01) + H @ V(0, P.pulo, 0)
    c = cor(v.spec.hat)
    forma(m, p, [0.47, 0.545, 0.55, 0.51, 0.40, 0.22, 0.01], [0.17, 0.17, 0.30, 0.42, 0.55, 0.64, 0.66], c, C, 0.022, 31)
    forma(m, p, [0.47, 0.575, 0.59, 0.575, 0.47], [0.15, 0.15, 0.22, 0.30, 0.31], cor(mudar_cor(v.spec.hat, 0.55)), C, 0.02, 31)
    bola(m, p + C @ V(0.10 * lado, 0.73, 0), 0.12, cor("#fff6e4"), C, 0.018, 13, 9)


def _aba(m, v, slot, h, H, P):
    lado, frente = P.chapeu
    C = H @ roll(-0.08 - 0.2 * lado) @ tilt(-0.06 + 0.2 * frente)
    p = h(0, 0, -0.01) + H @ V(0, P.pulo, 0)
    c = cor(v.spec.hat)
    forma(m, p, [0.40, 0.80, 0.82, 0.80, 0.50], [0.235, 0.225, 0.25, 0.275, 0.29], c, C, 0.02, 41)
    forma(m, p, [0.48, 0.495, 0.50, 0.49], [0.27, 0.28, 0.36, 0.38], cor(mudar_cor(v.spec.hat, -0.45)), C, 0, 33)
    forma(m, p, [0.48, 0.485, 0.45, 0.38, 0.20, 0.01], [0.27, 0.37, 0.55, 0.63, 0.65, 0.64], c, C, 0.02, 33)


def _bone(m, v, slot, h, H, P):
    lado, frente = P.chapeu
    C = H @ roll(-0.2 * lado) @ tilt(0.2 * frente)
    p = h(0, 0, -0.01) + H @ V(0, P.pulo, 0)
    c = cor(v.spec.hat)
    forma(m, p, [0.45, 0.525, 0.53, 0.47, 0.33, 0.16, 0.01], [0.20, 0.20, 0.30, 0.44, 0.55, 0.60, 0.61], c, C, 0.02, 31)
    bola(m, p + C @ V(0, 0.235, 0.52), (0.33, 0.045, 0.30), cor(mudar_cor(v.spec.hat, -0.25)), C @ tilt(0.12), 0.018, 23, 9)
    bola(m, p + C @ V(0, 0.62, 0), (0.05, 0.03, 0.05), c, C, 0.012, 9, 7)


def _lenco(m, v, slot, h, H, P):
    """Lenco na cabeca, com abertura para o rosto e no no queixo."""
    c = cor(v.spec.hat)
    a = np.linspace(0, 2 * pi, 73)
    borda = np.maximum(0.345 - 0.50 * (1 - np.cos(a)) + 0.12 * np.sin(a) ** 2, -0.50)
    ang = np.linspace(0, 1, 18)[:, None] * np.arccos(np.clip(borda / 0.60, -0.92, 0.95))
    q = np.stack((0.585 * np.sin(ang) * np.sin(a), 0.585 * np.cos(ang) + 0.005, 0.565 * np.sin(ang) * np.cos(a) - 0.02), 2)[::-1]
    q = np.concatenate((q[:1] * 0.90, q))
    if v.corpo == "baixo":
        m.add(q @ H.T + h(0, 0, 0), 6, slot, uv=q / 0.585)
    else:
        peca(m, q @ H.T + h(0, 0, 0), c)
    bola(m, h(0, -0.22, -0.52), (0.22, 0.20, 0.12), c, H @ tilt(0.5), 0.02)
    bola(m, h(0, -0.50, 0.30), (0.085, 0.07, 0.07), c, H, 0.018, 11, 8)
    for d in (-1, 1):
        tubo(m, [h(0.02 * d, -0.50, 0.32), h(0.12 * d, -0.55, 0.36), h(0.19 * d, -0.66, 0.35)], [0.035, 0.06, 0.03], c, 0.016, 9)


CHAPEUS = dict(nenhum=_nenhum, padeiro=_padeiro, gorro=_gorro, aba=_aba, bone=_bone, lenco=_lenco)
