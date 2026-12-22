"""Formas por distancia (SDF): cada pieza es una función que dice a qué distancia está un punto.

Unidades en metros. x = derecha, y = arriba, z = hacia la boca del arma (los mismos ejes de gun.js).
"""
import numpy as np

F = np.float32


def v3(*a):
    return np.array(a, dtype=F)


def largo(p):
    return np.sqrt((p * p).sum(-1))


def caja(p, c, h, r=0.0):
    q = np.abs(p - v3(*c)) - (v3(*h) - F(r))
    return largo(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - F(r)


def capsula(p, a, b, ra, rb=None):
    rb = ra if rb is None else rb
    a, b = v3(*a), v3(*b)
    ba = b - a
    h = np.clip(((p - a) @ ba) / max(float(ba @ ba), 1e-12), 0, 1)
    return largo(p - a - h[:, None] * ba) - (F(ra) + (F(rb) - F(ra)) * h)


def cilindro(p, a, b, r, bisel=0.0):
    a, b = v3(*a), v3(*b)
    ba = b - a
    L = float(np.linalg.norm(ba))
    w = ba / L
    t = (p - a) @ w
    rad = largo(p - a - t[:, None] * w)
    q0, q1 = rad - F(r) + F(bisel), np.abs(t - L / 2) - L / 2 + F(bisel)
    return np.sqrt(np.maximum(q0, 0) ** 2 + np.maximum(q1, 0) ** 2) + np.minimum(np.maximum(q0, q1), 0) - F(bisel)


def plano(p, n, d):
    n = v3(*n)
    n = n / np.linalg.norm(n)
    return p @ n - F(d)


def une(a, b, k=0.0):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(F(k) - np.abs(a - b), 0) / F(k)
    return np.minimum(a, b) - h * h * F(k) * F(0.25)


def quita(a, b, k=0.0):
    return -une(-a, b, k)


def cruza(a, b, k=0.0):
    return -une(-a, -b, k)


def cadena(p, pts, rs, k=0.002):
    d = None
    for i in range(len(pts) - 1):
        c = capsula(p, pts[i], pts[i + 1], rs[i], rs[i + 1])
        d = c if d is None else une(d, c, k)
    return d


class Pieza:
    """Acumula (distancia, material): gana el material de la forma más cercana."""

    def __init__(self, n):
        self.d = np.full(n, 1e3, F)
        self.m = np.zeros(n, np.int8)

    def mas(self, d, mat, k=0.0):
        self.m = np.where(d < self.d, np.int8(mat), self.m)
        self.d = une(self.d, d, k)
        return self

    def menos(self, d, k=0.0, mat=None):
        if mat is not None:
            self.m = np.where(-d > self.d, np.int8(mat), self.m)
        self.d = quita(self.d, d, k)
        return self


# ------------------------------------------------------------------ ruido repetible
def _hash(i, j, k):
    h = (i.astype(np.uint32) * np.uint32(374761393) + j.astype(np.uint32) * np.uint32(668265263) + k.astype(np.uint32) * np.uint32(2147483647))
    h = (h ^ (h >> np.uint32(13))) * np.uint32(1274126177)
    return ((h ^ (h >> np.uint32(16))) & np.uint32(0xFFFFFF)).astype(F) / F(0xFFFFFF)


def ruido(p, esc):
    q = p * F(esc)
    i = np.floor(q)
    f = q - i
    f = f * f * (3 - 2 * f)
    i = i.astype(np.int64)
    r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
                r = r + w * _hash(i[:, 0] + a, i[:, 1] + b, i[:, 2] + c)
    return r


def fbm(p, esc, oct=4):
    r, a, t = 0, 0.5, 0
    for o in range(oct):
        r = r + a * ruido(p + F(o * 7.31), esc * 2.03 ** o)
        t += a
        a *= 0.5
    return r / t
