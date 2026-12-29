"""Nubes, fuego y fogonazos: volúmenes calculados y dibujados con numpy (sin imágenes de nadie).
Cada función devuelve RGBA en coma flotante (0..1, alfa recto). Los junta atlas.py."""
import numpy as np
from scipy.ndimage import map_coordinates, zoom

def ruido3(n=64, octavas=1, semilla=1):
    """Ruido suave que se repite, de n³."""
    r = np.random.default_rng(semilla); s = np.zeros((n,) * 3, np.float32); a = 1.0; tot = 0
    for o in range(octavas):
        k = 8 * 2 ** o
        if k > n: break
        g = r.random((k,) * 3).astype(np.float32); g = np.pad(g, 2, mode='wrap')
        i = (np.arange(n) * k / n) + 2
        c = np.stack(np.meshgrid(i, i, i, indexing='ij'))
        s += a * map_coordinates(g, c, order=3, mode='grid-wrap').astype(np.float32); tot += a; a *= 0.5
    s /= tot
    return (s - s.min()) / (s.max() - s.min())

_N = {}
def fbm(p, esc, semilla=1, oct=4):
    """p: (3, ...) en unidades; ruido fractal 0..1 centrado en 0,5."""
    if semilla not in _N: _N[semilla] = ruido3(64, 1, semilla)
    N = _N[semilla]; v = 0; a = 1.0; t = 0
    for o in range(oct):
        v = v + a * map_coordinates(N, p * esc * 64 * 2 ** o + 17 * o, order=1, mode='grid-wrap'); t += a; a *= 0.52
    return np.clip(0.5 + (v / t - 0.5) * 1.7, 0, 1)  # el promedio de octavas queda pálido: se le devuelve contraste

def rampa(x, ks):
    xs = [k[0] for k in ks]
    return np.stack([np.interp(x, xs, [k[1][c] for k in ks]) for c in range(3)], -1)
FUEGO = [(0, (0, 0, 0)), (0.18, (0.10, 0.012, 0.002)), (0.38, (0.85, 0.16, 0.02)), (0.58, (1.9, 0.62, 0.10)), (0.78, (3.2, 1.75, 0.55)), (1, (4.6, 3.9, 2.5))]
suave = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def rayos(n, pasos, lado=1.0):
    y, x = np.meshgrid(np.linspace(lado, -lado, n), np.linspace(-lado, lado, n), indexing='ij')
    z = np.linspace(-lado, lado, pasos)
    return x.astype(np.float32), y.astype(np.float32), z.astype(np.float32)

def explosion(t, n=192, pasos=72, semilla=3):
    """Un cuadro del estallido. t de 0 a 1: bola blanca, llamas que ruedan, humo oscuro que sube."""
    x, y, z = rayos(n, pasos)
    R = 0.22 + 0.50 * (1 - np.exp(-t * 8)) + 0.08 * t
    sube = 0.02 + 0.24 * t ** 1.3
    trans = np.ones((n, n), np.float32); col = np.zeros((n, n, 3), np.float32); dz = 2 / pasos * 9.5
    calor = 1.12 * np.exp(-t * 2.6)
    for k in range(pasos - 1, -1, -1):  # del ojo hacia atrás
        X, Y, Z = x, y + 0.42 - sube, np.full_like(x, z[k])
        Yb = np.where(Y < -0.16, Y * 1.75 + 0.12, Y * 0.92)  # contra el piso se aplasta
        r = np.sqrt(X * X + Yb * Yb + Z * Z) + 1e-5
        q = np.stack([X, Y - 0.9 * t, Z]) / (0.55 + 0.75 * R)
        n1 = fbm(q, 0.17, semilla, 5); n2 = fbm(q + 3.1, 0.34, semilla + 1, 4)
        borde = R * (1 + 0.95 * (n1 - 0.5) + 0.35 * (n2 - 0.5))
        d = suave(0.0, 0.16 * R + 0.02, borde - r) * (0.35 + 1.1 * n2)
        d *= 1 - 0.75 * suave(0.45, 1.0, t)
        T = np.clip(calor * (1.18 - 0.62 * r / R) + 1.25 * (n2 - 0.5) * (0.35 + 0.9 * t), 0, 1) * suave(1.0, 0.55, t)
        a = 1 - np.exp(-d * dz * (0.55 + 1.2 * t))
        arriba = np.clip(0.5 + 0.55 * Yb / R + 0.35 * X / R * -1, 0, 1)  # luz de arriba a la izquierda sobre el humo
        humo = (np.array([0.105, 0.095, 0.085]) * (0.45 + 1.5 * arriba[..., None] * (0.55 + 0.9 * n1[..., None])))
        c = rampa(T, FUEGO) + humo
        col += (trans * a)[..., None] * c; trans *= 1 - a
    al = np.clip(1 - trans, 0, 1)
    al = al * (1 - suave(0.86, 1.0, np.sqrt(x * x + y * y))) * (1 - suave(0.8, 1.0, t) * 0.55)
    rgb = col / np.maximum(1 - trans, 1e-3)[..., None]
    rgb = 1 - np.exp(-rgb * 1.25)
    return np.concatenate([rgb ** (1 / 2.2), al[..., None]], -1)

def nube(semilla, n=160, pasos=56, forma=(1.0, 1.0), grumo=1.0, denso=1.0):
    """Polvo o humo con volumen: gris, con su luz y su sombra. El color se le pone en el juego."""
    x, y, z = rayos(n, pasos); trans = np.ones((n, n), np.float32); luz = np.zeros((n, n), np.float32); dz = 2 / pasos * 5.2 * denso
    L = np.array([-0.45, 0.78, 0.43])
    def dens(X, Y, Z):
        q = np.stack([X, Y, Z]); a = fbm(q, 0.13 * grumo, semilla, 5); r = np.sqrt((X / forma[0]) ** 2 + (Y / forma[1]) ** 2 + Z * Z)
        return np.clip((0.66 * (1 + 1.25 * (a - 0.5)) - r) * 3.0, 0, 1) * (0.5 + a)
    for k in range(pasos - 1, -1, -1):
        Z = np.full_like(x, z[k]); d = dens(x, y, Z)
        s = sum(dens(x + L[0] * h, y + L[1] * h, Z + L[2] * h) * w for h, w in ((0.10, 0.35), (0.26, 0.5)))
        a = 1 - np.exp(-d * dz * 0.30); luz += trans * a * (0.34 + 0.95 * np.exp(-s * 1.9)); trans *= 1 - a
    al = np.clip(1 - trans, 0, 1); g = np.clip(luz / np.maximum(al, 1e-3), 0, 1)
    al = al * (1 - suave(0.82, 1.0, np.sqrt(x * x + y * y)))
    return np.concatenate([np.repeat((g ** 0.8)[..., None], 3, -1), al[..., None]], -1)

def fogonazo_lado(semilla, w=256, h=128):
    """Llama que sale del cañón (a la izquierda) hacia la derecha: núcleo blanco, lenguas y gas."""
    r = np.random.default_rng(semilla); y, x = np.meshgrid(np.linspace(-1, 1, h), np.linspace(0, 1, w), indexing='ij')
    p = np.stack([x * 2.1 + semilla * 1.7, y * 1.1 + 5, np.full_like(x, semilla * 0.37)])
    a = fbm(p, 0.21, 21, 5) - 0.5; b = fbm(p * 2.2 + 9, 0.21, 22, 4) - 0.5
    I = np.zeros_like(x)
    def lengua(ang, largo, ancho, f, x0=0.02):
        nonlocal I
        c, s = np.cos(ang), np.sin(ang); u = (x - x0) * 2 * c + y * s; v = -(x - x0) * 2 * s + y * c
        k = np.clip(u / largo, 0, 1.2); an = ancho * np.sqrt(np.clip(k, 0, 1)) * np.clip(1 - k, 0, 1) ** 0.75 * 2.1 + 1e-3
        vv = v + a * 0.62 * k + b * 0.22 * k
        I += f * np.exp(-(vv / an) ** 2) * (u > 0) * np.clip(1.06 - k, 0, 1) ** 0.55 * (1 + 1.5 * b)
    lengua(r.uniform(-0.05, 0.05), r.uniform(1.55, 1.85), 0.25, 1.25); lengua(r.uniform(-0.04, 0.04), 0.95, 0.30, 1.5)
    for s in (-1, 1): lengua(s * r.uniform(0.42, 0.62), r.uniform(0.7, 1.05), 0.12, 0.95); lengua(s * r.uniform(0.95, 1.25), r.uniform(0.42, 0.62), 0.10, 0.7)
    I += 1.7 * np.exp(-(((x - 0.05) * 2) ** 2 + (y * 1.15) ** 2) / 0.020)
    I *= 1 - suave(0.80, 1.0, np.abs(y)); I *= 1 - suave(0.90, 1.0, x)
    return luz(I)

def fogonazo_frente(semilla, n=160):
    """El mismo tiro visto desde atrás del arma: estrella irregular con centro muy claro."""
    r = np.random.default_rng(100 + semilla); y, x = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n), indexing='ij')
    R = np.hypot(x, y) + 1e-5; A = np.arctan2(y, x)
    p = np.stack([x * 1.6 + semilla * 2.3, y * 1.6, np.full_like(x, semilla * 0.71)]); a = fbm(p, 0.24, 23, 5) - 0.5
    rad = 0.26 + 0.55 * a
    for i in range(r.integers(5, 8)):
        an = r.uniform(0, 6.283); d = np.angle(np.exp(1j * (A - an))); rad += r.uniform(0.22, 0.52) * np.exp(-(d / r.uniform(0.09, 0.20)) ** 2)
    I = 1.25 * np.clip(1 - R / np.maximum(rad, 0.05), 0, 1) ** 0.8 + 1.6 * np.exp(-(R / 0.13) ** 2) + 0.30 * np.exp(-(R / 0.42) ** 2)
    I *= 1 - suave(0.78, 1.0, R)
    return luz(I)

def luz(I):
    """Intensidad -> color de llama para sumar (modo 'lighter'): alfa = brillo."""
    I = np.clip(I, 0, 2.2); c = rampa(np.clip(I / 1.55, 0, 1), [(0, (1, 0.22, 0.03)), (0.25, (1, 0.40, 0.08)), (0.5, (1, 0.66, 0.24)), (0.75, (1, 0.88, 0.58)), (1, (1, 0.98, 0.90))])
    return np.concatenate([c, np.clip(I / 1.0, 0, 1)[..., None] ** 0.9], -1)
