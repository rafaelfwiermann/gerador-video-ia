"""Formas simples com contorno, e as curvas de movimento usadas por todo o resto."""
from math import cos, exp, pi

import numpy as np
from engine.core import Mesh, V, eye3, lathe, lerp, normals, unit


def cor(h):
    """Cor #rrggbb empacotada num numero so, para os materiais 18, 80 e 81."""
    return float(int(h.lstrip("#"), 16))


def mudar_cor(h, k):
    """k > 0 clareia, k < 0 escurece."""
    n = [int(h[i : i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(lerp(c, 255 if k > 0 else 0, abs(k))):02x}" for c in n)


def peca(m, q, c, esp=0.02, n=None, k=18, closed=True):
    n = normals(q, closed) if n is None else n
    m.add(q, k, c, n=n, closed=closed)
    if esp:
        m.add(q + esp * n, 3, n=n)


def bola(m, p, r, c, R=eye3, esp=0.02, n=17, mm=11, k=18):
    a = np.linspace(-pi / 2, pi / 2, mm)
    u = lathe(np.cos(a), np.sin(a), n)
    r = np.broadcast_to(np.asarray(r, float), (3,))
    peca(m, (u * r) @ R.T + p, c, esp, unit(u / r) @ R.T, k)


def forma(m, p, raios, alturas, c, R=eye3, esp=0.02, n=25, prof=1.0, k=18):
    q = lathe(raios, alturas, n)
    q[:, :, 2] *= prof
    peca(m, q @ R.T + p, c, esp, k=k)


def caixa(m, p, s, c, R=eye3, k=80):
    m.box(np.asarray(p, float), np.asarray(s, float), k, cor(c) if isinstance(c, str) else c, R)


def tubo(m, pts, raio, c, esp=0.02, n=13, k=18, tampas=True):
    """Tubo por uma linha de pontos, com raio variavel e pontas arredondadas."""
    pts = np.asarray(pts, float)
    r = np.broadcast_to(np.asarray(raio, float), (len(pts),)).copy()
    d = unit(np.gradient(pts, axis=0))
    if tampas:
        a, b = [], []
        for f in (0.98, 0.72, 0.38):
            a.append((pts[0] - d[0] * r[0] * f, r[0] * np.sqrt(max(0.0, 1 - f * f)), d[0]))
            b.append((pts[-1] + d[-1] * r[-1] * f, r[-1] * np.sqrt(max(0.0, 1 - f * f)), d[-1]))
        pts = np.vstack([[x[0] for x in a], pts, [x[0] for x in b[::-1]]])
        r = np.concatenate([[x[1] for x in a], r, [x[1] for x in b[::-1]]])
        d = np.vstack([[x[2] for x in a], d, [x[2] for x in b[::-1]]])
    ref = V(0, 0, 1) if abs(d[len(d) // 2][2]) < 0.9 else V(1, 0, 0)
    x = np.zeros_like(pts)
    x[0] = unit(np.cross(d[0], ref))
    for i in range(1, len(pts)):
        w = x[i - 1] - d[i] * (x[i - 1] @ d[i])
        x[i] = unit(w)
    z = np.cross(x, d)
    ang = np.linspace(0, 2 * pi, n)[None, :, None]
    nn = x[:, None] * np.sin(ang) + z[:, None] * np.cos(ang)
    peca(m, pts[:, None] + r[:, None, None] * nn, c, esp, nn, k)


def girado(m, R, p, f):
    """Desenha f numa malha solta e coloca no mundo com rotacao R e posicao p."""
    s = Mesh()
    f(s)
    v, i = s.pack()
    v = v.copy()
    v[:, :3] = v[:, :3] @ R.T + p
    v[:, 3:6] = v[:, 3:6] @ R.T
    m.v.append(v.astype("f4"))
    m.i.append(i + m.count)
    m.count += len(v)


# ---------- movimento ----------
def mola(u, freq=2.2, amort=5.0):
    return exp(-amort * u) * cos(2 * pi * freq * u) if u >= 0 else 0.0


def tranco(u, a, b):
    """Entrada rapida com um pouco de passagem e volta (0 -> 1)."""
    k = min(1.0, max(0.0, (u - a) / (b - a)))
    return 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2


def salto(t, a, dur=0.32):
    """Altura 0-1-0 de um pulo que comeca em a."""
    q = (t - a) / dur
    return 4 * q * (1 - q) if 0 < q < 1 else 0.0


def pega(eixo, palma):
    """Mao fechada em volta de um eixo."""
    x = unit(np.asarray(eixo, float))
    z = np.asarray(palma, float)
    z = unit(z - x * (z @ x))
    return np.column_stack((x, np.cross(z, x), z))


def base_mao(dedos, palma):
    """Matriz da mao a partir da direcao dos dedos e de para onde a palma olha."""
    y = unit(np.asarray(dedos, float))
    z = np.asarray(palma, float)
    z = unit(z - y * (z @ y))
    return np.column_stack((np.cross(y, z), y, z))
