"""Huellas de los tiros: agujeros, desconchados, boquetes y quemado. Un relieve calculado y alumbrado desde arriba a la izquierda."""
import numpy as np
from scipy.ndimage import gaussian_filter
from volumen import fbm, suave

def malla(n):
    y, x = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n), indexing='ij'); return x, y
def f2(x, y, esc, sem, oct=5): return fbm(np.stack([x + 3.3 * sem, y + 1.7 * sem, np.full_like(x, 0.61 * sem)]), esc, 40, oct)
def alumbrar(h, k):
    gy, gx = np.gradient(h); n = h.shape[0]; gx, gy = gx * n * k, gy * n * k; l = np.sqrt(1 + gx * gx + gy * gy)
    return np.clip((gx * 0.50 + gy * 0.62 + 0.60) / l, 0, 1.6) / 0.60  # luz de arriba a la izquierda
def grietas(x, y, sem, cuantas, largo, ancho):
    r = np.random.default_rng(sem); g = np.zeros_like(x); R = np.hypot(x, y); A = np.arctan2(y, x)
    for i in range(cuantas):
        a = 6.283 * (i + r.uniform(-.3, .3)) / cuantas; l = largo * r.uniform(0.55, 1); d = np.angle(np.exp(1j * (A - a - (f2(x, y, 0.35, sem + i, 3) - 0.5) * 1.5))) * R
        w = ancho * np.clip(1 - R / l, 0, 1) ** 0.7; g = np.maximum(g, np.clip(1 - np.abs(d) / np.maximum(w, 1e-4), 0, 1) * (R < l))
    return g
def rgba(col, a): return np.concatenate([np.clip(col, 0, 1), np.clip(a, 0, 1)[..., None]], -1)

def agujero(sem, tipo, n=112):
    """yeso, concreto, madera o lata."""
    x, y = malla(n); R = np.hypot(x, y) + 1e-6; A = np.arctan2(y, x); q = f2(np.cos(A) * 0.5, np.sin(A) * 0.5, 0.30, sem, 4) - 0.5; fino = f2(x, y, 0.55, sem + 5, 5) - 0.5; gr = f2(x, y, 0.22, sem + 9, 4) - 0.5
    hoyo = dict(yeso=0.17, concreto=0.15, madera=0.12, lata=0.15)[tipo] * (1 + 0.5 * q)
    if tipo == 'madera':
        x2 = x / 2.3; R2 = np.hypot(x2, y) * (1 + 0.9 * (f2(x * 0.25, y * 2.4, 0.4, sem, 4) - 0.5)); casca = 0.25 * (1 + 0.8 * q); m = 1 - suave(casca - 0.05, casca, R2); h = -m * 0.05 - 0.4 * (1 - suave(hoyo * 0.6, hoyo, R)) + 0.045 * f2(x * 0.2, y * 3, 0.5, sem + 2, 4) * m
        tono = np.array([0.70, 0.52, 0.33]); v = 0.78 + 0.7 * (f2(x * 0.2, y * 3, 0.6, sem + 3, 4) - 0.5); a = m
    elif tipo == 'lata':
        borde = np.exp(-((R - hoyo * 1.35) / 0.055) ** 2); h = 0.10 * borde - 0.10 * np.exp(-(R / 0.42) ** 2) - 0.5 * (1 - suave(hoyo * 0.8, hoyo, R)); pel = 0.33 * (1 + 0.9 * q + 0.7 * gr); m = 1 - suave(pel - 0.05, pel, R)
        tono = np.array([0.60, 0.59, 0.57]); v = 0.80 + 0.5 * fino; a = m
    else:
        ca = (0.50 if tipo == 'yeso' else 0.42) * (1 + 1.25 * q + 0.55 * gr); m = 1 - suave(ca - 0.035, ca, R); cono = np.clip(1 - R / ca, 0, 1); h = -m * 0.030 - 0.10 * cono ** 1.4 - 0.55 * (1 - suave(hoyo * 0.72, hoyo, R)) + 0.045 * fino * m
        g = grietas(x, y, sem + 3, 5 if tipo == 'yeso' else 4, 0.95, 0.020); h -= g * 0.03
        tono = np.array([0.90, 0.88, 0.84]) if tipo == 'yeso' else np.array([0.60, 0.575, 0.54]); v = 0.80 + 0.42 * fino; a = np.maximum(m, g * 0.75)
    L = alumbrar(gaussian_filter(h, 0.7), 0.9); negro = 1 - suave(hoyo * 0.62, hoyo * 1.05, R); col = tono * (v * (0.30 + 0.70 * L))[..., None]
    if tipo in ('yeso', 'concreto'): col = np.where((g > a - 0.01)[..., None] & (m < 0.4)[..., None], 0.10, col)
    col = col * (1 - 0.96 * negro)[..., None]; tizne = 0.34 * np.exp(-(R / 0.46) ** 2) * (1 + 1.5 * gr); T = np.maximum(a, tizne * (tipo != 'madera')); col = np.where((a >= tizne)[..., None], col, 0.13)
    s = 1 - suave(0.88, 1.0, np.maximum(abs(x), abs(y))); return rgba(col, np.maximum(T, negro) * s)

def boquete(sem, n=256):
    """Se cae el pañete y queda el ladrillo: la columna mordida, para una pared de verdad."""
    x, y = malla(n); R = np.hypot(x, y * 1.08) + 1e-6; A = np.arctan2(y, x); q = f2(np.cos(A) * 0.8, np.sin(A) * 0.8, 0.26, sem, 5) - 0.5; gr = f2(x, y, 0.24, sem + 2, 4) - 0.5; fino = f2(x, y, 0.60, sem + 4, 5) - 0.5
    b2 = 0.66 * (1 + 0.85 * q + 0.34 * gr); b1 = b2 - 0.085 * (1 + 1.6 * gr); capa = 1 - suave(b2 - 0.012, b2 + 0.004, R); hondo = 1 - suave(b1 - 0.015, b1 + 0.008, R)
    # ladrillos
    alto, largo, j = 0.200, 0.47, 0.020; fila = np.floor((y + 1.03) / alto); u = (x + 5 + (fila % 2) * largo / 2); c = np.floor(u / largo); fy = (y + 1.03) - fila * alto; fx = u - c * largo; e = 0.006 * (f2(x, y, 0.7, sem + 7, 3) - 0.5) * 4
    lad = suave(j * .3, j * .9, np.minimum(np.minimum(fy, alto - fy), np.minimum(fx, largo - fx)) + e); id = np.sin(fila * 12.9 + c * 78.2 + sem) * 43758.5; id = id - np.floor(id); roto = np.exp(-(np.hypot(x - 0.08, y + 0.03) / 0.30) ** 2) * (0.7 + 2 * fino)
    h = -0.030 * capa - 0.075 * hondo * 1.0 + hondo * (0.020 * lad + 0.018 * fino) - 0.05 * np.clip(roto, 0, 1) * hondo + (capa - hondo) * 0.03 * fino
    g = grietas(x, y, sem + 11, 7, 1.0, 0.014) * (1 - capa); h -= g * 0.02; L = alumbrar(gaussian_filter(h, 0.8), 0.75)
    ladr = np.stack([0.50 + 0.10 * id, 0.225 + 0.05 * id, 0.155 + 0.03 * id], -1) * (0.85 + 0.75 * fino)[..., None]; mor = np.array([0.56, 0.53, 0.49]) * (0.85 + 0.6 * fino)[..., None]
    col = ladr * lad[..., None] + mor * (1 - lad)[..., None]; pan = np.array([0.80, 0.775, 0.735]) * (0.9 + 0.5 * fino)[..., None]; col = np.where(hondo[..., None] > 0.5, col, pan)
    som = np.roll(np.roll(1 - hondo, 9, 0), 6, 1); som = gaussian_filter(som, 3) * hondo; col = col * (0.28 + 0.72 * L)[..., None] * (1 - 0.70 * som)[..., None]
    col = np.where((g > 0.05)[..., None] & (capa < 0.5)[..., None], 0.10, col); a = np.maximum(capa, g * 0.8) * (1 - suave(0.93, 1.0, np.maximum(abs(x), abs(y)))); return rgba(col, a)

def mordisco(sem, n=128):
    """Interior del concreto partido, para pintarlo donde un tiro le arranca un pedazo al muro."""
    x, y = malla(n); R = np.hypot(x, y) + 1e-6; A = np.arctan2(y, x); q = f2(np.cos(A) * 0.8, np.sin(A) * 0.8, 0.30, sem, 5) - 0.5; g = f2(x, y, 0.30, sem + 3, 3) - 0.5; fino = f2(x, y, 0.75, sem + 4, 5) - 0.5
    b = 0.70 * (1 + 0.9 * q + 0.2 * g); m = 1 - suave(b - 0.05, b, R); pl = np.abs(f2(x, y, 0.20, sem + 8, 3) - 0.5); h = -0.16 * np.sqrt(np.clip(1 - R / b, 0, 1)) + 0.30 * pl * m + 0.05 * fino; L = alumbrar(gaussian_filter(h, 0.7), 0.8)
    piedra = (f2(x, y, 0.9, sem + 12, 2) > 0.66)[..., None]; col = np.where(piedra, np.array([0.40, 0.37, 0.34]), np.array([0.585, 0.56, 0.52])) * (0.9 + 0.55 * fino)[..., None] * (0.26 + 0.74 * L)[..., None]; return rgba(col, m)

def quemado(sem, n=192):
    x, y = malla(n); R = np.hypot(x, y) + 1e-6; A = np.arctan2(y, x); q = f2(np.cos(A) * 1.8, np.sin(A) * 1.8, 0.34, sem, 5) - 0.5; g = f2(x, y, 0.30, sem + 3, 5) - 0.5
    ray = np.clip(1 - R / (0.72 * (1 + 1.1 * q)), 0, 1); a = 0.92 * suave(0, 0.55, ray) * (0.8 + 1.0 * g); cen = np.exp(-(R / 0.20) ** 2); col = np.ones((n, n, 3)) * np.array([0.050, 0.043, 0.038]) + (cen * 0.10 * (1 + 2 * g))[..., None] * np.array([1, 0.92, 0.82]); return rgba(col, a * (1 - suave(0.85, 1, R)))
