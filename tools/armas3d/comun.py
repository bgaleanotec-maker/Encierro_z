"""Lo que comparten las armas: materiales, empuñadura, manos, mangas y accesorios.

Cada arma es un archivo con PARTES = [Pz(...), ...]. Las medidas salen de gun.js para conservar sus animaciones.
"""
from dataclasses import dataclass, field
from typing import Any, Callable
import numpy as np
from sdf import *

(ACERO, POLIMERO, CANON, GUANTE, MANGA, PINTURA, NARANJA, GOMA, CUERO, VIDRIO,
 INOX, MADERA, ROJO, LATON, POLI2, NEGRO, HUESO, PAVON) = range(18)


@dataclass
class Pz:
    nombre: str
    f: Callable                      # p -> (distancia, material)
    lo: tuple
    hi: tuple
    tri: int
    mueve: str = 'base'              # grupo de gun.js que la anima
    atlas: str = 'arma'
    mejora: str = ''                 # solo se ve con esa mejora
    sin: str = ''                    # se esconde con esa mejora
    apoyo: bool = False              # mano de apoyo: se suelta al recargar
    agarre: Any = None               # Agarre, para el punteado y la veta
    brazo: Any = None                # (origen, dirección) del brazo, para el tejido de la manga
    paso: float = 0.0
    vecinos: tuple = ()              # piezas que le hacen sombra, además de las fijas


def ensancha(f, k):
    """La misma pieza, k veces más ancha."""
    return lambda p: f(p / v3(k, 1, 1))


class Agarre:
    """Empuñadura de A (arriba) a B (abajo), con la mano derecha que la envuelve."""

    def __init__(self, A, B, gw=0.0146, gf=0.0236, gatillo=(0, -0.049, 0.079), pulgar=((-0.021, 0.006, 0.03), (-0.022, 0.004, 0.052), (-0.021, 0.003, 0.068)),
                 dedos=(0.27, 0.50, 0.72), brazo=(0.22, -0.42, -0.88), indice=0.05):
        self.A, self.B = v3(*A), v3(*B)
        self.D = (self.B - self.A) / np.linalg.norm(self.B - self.A)
        fr = np.cross(v3(1, 0, 0), self.D)
        self.FR = (fr if fr[2] > 0 else -fr).astype(F)
        self.LEN = float(np.linalg.norm(self.B - self.A))
        self.gw, self.gf, self.T = gw, gf, v3(*gatillo)
        self.pulgar, self.dedos, self.indice = [v3(*q) for q in pulgar], dedos, indice
        b = v3(*brazo); self.brazo = b / np.linalg.norm(b)
        self.W0 = self.g(0.80, gw * 0.6, -gf * 0.55)

    def g(self, t, x, f):
        return self.A + self.D * F(t * self.LEN) + v3(1, 0, 0) * F(x) + self.FR * F(f)

    def w(self, k):
        return self.W0 + self.brazo * F(k)

    def local(self, p):
        q = p - self.A
        return np.stack([q[:, 0], q @ self.FR, q @ self.D], -1)

    def cuerpo(self, p, onda=0.0012, panza=0.0010, k0=3.2, k1=2.7):
        """Sección entre óvalo y caja, con una leve onda para los dedos."""
        q = self.local(p)
        t = np.clip(q[:, 2] / self.LEN, 0, 1)
        a = self.gw + 0.0002 + panza * np.sin(t * 3.1)
        b = self.gf + onda * np.cos(t * 9.4 + 0.6)
        s = np.power(np.power(np.abs(q[:, 0]) / a, k0) + np.power(np.abs(q[:, 1]) / b, k1) + 1e-9, 2 / (k0 + k1))
        return ((s - 1) * np.minimum(a, b)).astype(F), q

    # ------------------------------------------------------------ mano derecha
    def mano(self, p, arma=None):
        A, T, L, gw, gf, g = self.A, self.T, self.LEN, self.gw, self.gf, self.g
        P = Pieza(len(p))
        q = self.local(p)
        izq = np.minimum(p[:, 0] + F(gw), 0)                                       # las yemas se aplastan contra la empuñadura
        pd = p + np.stack([izq * F(0.45), np.zeros_like(izq), np.zeros_like(izq)], -1)
        dx = gw - 0.0146
        P.mas(caja(q - v3(0.0080 + dx, -0.0065, L * 0.46), (0, 0, 0), (0.0205, gf + 0.0054, 0.0400), 0.0150), GUANTE)
        P.mas(cadena(p, [g(0.45, 0.012 + dx, -0.020), g(0.75, 0.010 + dx, -0.018), self.W0, self.w(0.050)], [0.0230, 0.0250, 0.0262, 0.0265], 0.01), GUANTE, 0.014)
        for t, r in zip(self.dedos, (0.0106, 0.0102, 0.0091)):
            pts = [g(t - 0.03, gw + 0.0085, -0.004), g(t - 0.01, gw + 0.0078, gf * 0.75), g(t + 0.012, gw * 0.45, gf + 0.0100), g(t + 0.024, -gw * 0.55, gf + 0.0085),
                   g(t + 0.036, -gw - 0.0066, gf * 0.62), g(t + 0.044, -gw - 0.0070, gf * 0.26), g(t + 0.048, -gw - 0.0052, gf * 0.08)]
            P.mas(cadena(pd, pts, [r * 1.14, r * 1.14, r * 1.08, r * 1.04, r * 1.03, r * 1.00, r * 0.90], 0.0030), GUANTE, 0.0030)
            P.mas(capsula(pd, g(t + 0.036, -gw - 0.0082, gf * 0.50), g(t + 0.045, -gw - 0.0076, gf * 0.16), r * 0.90, r * 0.84), CUERO, 0.0012)
            P.mas(capsula(p, g(t - 0.02, gw + 0.0130, gf * 0.10), g(t - 0.01, gw + 0.0115, gf * 0.55), 0.0085, 0.0080), CUERO, 0.0016)
            P.menos(np.maximum(np.abs(q[:, 2] - F(L * (t + 0.042))) - F(0.0004), p[:, 0] + F(gw + 0.004)), 0.0008)
        P.mas(cadena(p, [g(self.indice, gw + 0.0085, gf * 0.1), T + v3(0.0180, 0.0030, -0.0180), T + v3(0.0118, 0.0010, -0.0050), T + v3(0.0030, -0.0010, 0.0035), T + v3(-0.0030, -0.0025, 0.0045)],
                     [0.0106, 0.0100, 0.0092, 0.0085, 0.0076], 0.0030), GUANTE, 0.0030)
        P.mas(cadena(p, [g(0.24, -0.004, -gf * 0.95), g(0.06, -gw * 0.95, -gf * 0.62)] + [A + u for u in self.pulgar], [0.0165, 0.0140, 0.0112, 0.0102, 0.0088], 0.005), GUANTE, 0.0060)
        P.menos(np.maximum(np.abs(np.abs(q[:, 1] + F(0.0065)) - F(0.0135)) - F(0.00055), np.maximum(F(0.0240 + dx) - q[:, 0], np.abs(q[:, 2] - F(L * 0.5)) - F(0.030))), 0.0008)
        # refuerzo de cuero en el dorso, con sus dos costuras
        cx, cf = q[:, 0] - F(0.0085 + dx), q[:, 1] + F(0.0065)
        an, rad = np.arctan2(cf, cx), np.sqrt(cx * cx + cf * cf)
        lz = np.maximum(F(L * 0.12) - q[:, 2], q[:, 2] - F(L * 0.98))
        parche = np.maximum(np.abs(an + F(1.28)) - F(0.40), lz / F(0.02)) * rad
        P.m = np.where((P.m == GUANTE) & (parche < 0), np.int8(CUERO), P.m)
        P.d = P.d - np.clip(-parche / F(0.0006), 0, 1) * F(0.0007) * (P.d < 0.004)
        P.menos(np.maximum(np.abs(parche + F(0.0016)) - F(0.00032), np.abs(P.d) - F(0.0012)), 0.0005)
        P.menos(np.maximum(np.abs((an + F(0.35)) * rad) - F(0.0005), np.maximum(lz, np.abs(P.d) - F(0.0016))), 0.0008)
        puno_guante(P, p, self.W0, self.brazo)
        if arma is not None: P.menos(arma(p)[0])                                   # no se mete en el arma
        return P.d, P.m

    def manga(self, p):
        return manga(p, self.W0, self.brazo)


def puno_guante(P, p, W0, dir):
    w = lambda k: W0 + dir * F(k)
    P.mas(cilindro(p, w(0.048), w(0.082), 0.0298, 0.0040), CUERO, 0.0020)
    P.menos(np.abs(cilindro(p, w(0.056), w(0.060), 0.045)) - F(0.0004), 0.0006)
    P.mas(cilindro(p, w(0.061), w(0.075), 0.0312, 0.0012), GOMA, 0.0006)


def manga(p, W0, dir, fin=0.40):
    P = Pieza(len(p))
    t = (p - W0) @ dir
    c = p - W0 - t[:, None] * dir
    e1 = v3(1, 0, 0) - dir * dir[0]; e1 = (e1 / np.linalg.norm(e1)).astype(F); e2 = np.cross(dir, e1).astype(F)
    ang = np.arctan2(c @ e2, c @ e1)
    # pliegues con borde: apretados cerca del puño y más largos hacia el codo
    o = np.sin(t * 118 + 1.5 * np.sin(ang * 2 + 0.7) + 2.4 * np.sin(ang + t * 21) + 5 * fbm(p, 30, 2)); o = np.sign(o) * np.abs(o) ** 0.65
    pl = o * (0.0014 + 0.0030 * np.exp(-np.maximum(t - 0.09, 0) * 10)) + 0.0030 * np.sin(ang * 3 + t * 30 + 4 * fbm(p, 22, 2))
    d = capsula(p, W0 + dir * F(0.082), W0 + dir * F(fin + 0.02), 0.0352, 0.0560) - pl.astype(F) * np.clip((t - 0.086) / 0.03, 0, 1)
    d = np.maximum(np.maximum(d, F(0.070) - t), t - F(fin))
    P.mas(d, MANGA)
    P.mas(np.maximum(np.abs(t - F(0.0760)) - F(0.0060), largo(c) - F(0.0368)) - F(0.0012), MANGA, 0.0030)
    P.menos(np.maximum(largo(c) - F(0.0310), np.abs(t - F(0.07)) - F(0.02)), 0.002)
    return P.d, P.m


def caja_brazo(W0, dir, k0, k1, r):
    """Caja que contiene el tramo k0..k1 del brazo."""
    a, b = W0 + dir * F(k0), W0 + dir * F(k1)
    return tuple(np.minimum(a, b) - r), tuple(np.maximum(a, b) + r)


class Apoyo:
    """Mano izquierda que envuelve un guardamanos o una bomba (eje a lo largo de z)."""

    def __init__(self, c, r, brazo=(-0.75, -0.40, -0.55), alto=None):
        self.c, self.r, self.h = v3(*c), r, alto or r
        b = v3(*brazo); self.brazo = b / np.linalg.norm(b)
        self.W0 = self.c + v3(-0.006, -self.h - 0.024, -0.026)

    def mano(self, p, arma=None):
        c, r, h = self.c, self.r, self.h
        o = lambda x, y, z: c + v3(x, y, z)
        P = Pieza(len(p))
        q = p - c
        # palma por debajo, base del pulgar y muñeca
        P.mas(caja(q - v3(0.002, -h - 0.0125, -0.006), (0, 0, 0), (0.0270, 0.0135, 0.0420), 0.0125), GUANTE)
        P.mas(cadena(p, [o(0.002, -h - 0.013, 0.004), o(-0.002, -h - 0.018, -0.018), self.W0, self.W0 + self.brazo * F(0.050)], [0.0200, 0.0230, 0.0250, 0.0262], 0.01), GUANTE, 0.016)
        # cuatro dedos: suben por la derecha del arma y la punta se apoya en el costado
        for i, (z, R) in enumerate(((0.0280, 0.0098), (0.0085, 0.0104), (-0.0105, 0.0100), (-0.0285, 0.0088))):
            pts = [o(0.010, -h - 0.0150, z * 0.92), o(r + 0.0040, -h * 0.95, z), o(r + 0.0085, -h * 0.20, z + 0.002), o(r + 0.0060, h * 0.42, z + 0.003), o(r + 0.0015, h * 0.72, z + 0.003)]
            P.mas(cadena(p, pts, [R * 1.10, R * 1.10, R * 1.03, R * 0.97, R * 0.84], 0.004), GUANTE, 0.0032)
            P.mas(capsula(p, o(r + 0.0090, -h * 0.55, z + 0.001), o(r + 0.0125, -h * 0.02, z + 0.002), R * 0.78, R * 0.74), CUERO, 0.0014)
        # pulgar: sube por la izquierda, hacia adelante (es lo que ve el jugador)
        P.mas(cadena(p, [o(-0.012, -h - 0.0140, -0.022), o(-r - 0.0050, -h * 0.80, -0.010), o(-r - 0.0088, -h * 0.10, 0.010), o(-r - 0.0076, h * 0.30, 0.030), o(-r - 0.0055, h * 0.42, 0.046)],
                     [0.0180, 0.0150, 0.0118, 0.0106, 0.0090], 0.006), GUANTE, 0.0070)
        P.mas(capsula(p, o(-r - 0.0112, -h * 0.02, 0.0125), o(-r - 0.0102, h * 0.26, 0.0270), 0.0098, 0.0092), CUERO, 0.0014)
        P.menos(np.maximum(np.abs(q[:, 2] - F(0.0385) - q[:, 1] * F(0.4)) - F(0.0004), q[:, 0] + F(r + 0.003)), 0.0008)       # costura de la yema
        # refuerzo de la palma por la izquierda, con costura
        par = np.maximum(np.abs(q[:, 2] + F(0.012) + q[:, 1] * F(0.35)) - F(0.0190), np.abs(q[:, 1] + F(h + 0.012)) - F(0.0115))
        en = (P.m == GUANTE) & (par < 0) & (q[:, 0] < -0.004)
        P.m = np.where(en, np.int8(CUERO), P.m)
        P.menos(np.maximum(np.maximum(np.abs(par + F(0.0014)) - F(0.0003), np.abs(P.d) - F(0.0012)), q[:, 0] + F(0.004)), 0.0005)
        puno_guante(P, p, self.W0, self.brazo)
        if arma is not None: P.menos(arma(p)[0])
        return P.d, P.m

    def manga(self, p):
        return manga(p, self.W0, self.brazo, 0.42)


# ------------------------------------------------------------------ puño izquierdo que trae munición (recarga)
PUNO_W0 = v3(-0.0135, -0.026, -0.012)
_d = v3(-0.17, -0.90, -0.40); PUNO_DIR = _d / np.linalg.norm(_d)


def puno(p, objeto=None):
    P = Pieza(len(p))
    P.mas(caja(p, (-0.0105, -0.0120, -0.0040), (0.0270, 0.0290, 0.0200), 0.0160), GUANTE)
    P.mas(cadena(p, [(-0.010, -0.016, -0.005), PUNO_W0, PUNO_W0 + PUNO_DIR * F(0.050)], [0.0230, 0.0250, 0.0262], 0.01), GUANTE, 0.014)
    for i in range(4):
        y, R = 0.0080 - i * 0.0150, (0.0098, 0.0101, 0.0096, 0.0084)[i]
        P.mas(cadena(p, [(0.004, y, -0.0190), (0.0205, y, -0.0080), (0.0225, y - 0.001, 0.0060), (0.0130, y - 0.002, 0.0165), (0.0030, y - 0.002, 0.0185)], [R * 1.05, R * 1.08, R * 1.02, R * 0.98, R * 0.86], 0.003), GUANTE, 0.0028)
        P.mas(capsula(p, (0.0150, y, -0.0175), (0.0250, y, -0.0060), R * 0.80, R * 0.76), CUERO, 0.0014)
    P.mas(cadena(p, [(-0.030, -0.004, -0.010), (-0.0230, 0.0140, -0.002), (-0.0110, 0.0245, 0.0060), (0.0040, 0.0265, 0.0110)], [0.0150, 0.0128, 0.0108, 0.0090], 0.005), GUANTE, 0.0060)
    puno_guante(P, p, PUNO_W0, PUNO_DIR)
    if objeto is not None:
        d, m = objeto(p)
        P.menos(d - F(0.0002)); P.mas(d, 0); P.m = np.where(d <= P.d + 1e-9, m, P.m)
    return P.d, P.m


def puno_manga(p):
    return manga(p, PUNO_W0, PUNO_DIR, 0.26)


# ------------------------------------------------------------------ accesorios
def mira_abierta(p, y, z, base, ancho=0.0125, esc=1.0):
    """Mira de punto rojo con marco abierto. y: altura del ojo sobre el eje; z: centro de la base; base: donde se apoya."""
    P = Pieza(len(p))
    ax = np.abs(p[:, 0]); h = p[:, 1] - F(y); zz = p[:, 2] - F(z)
    aw = ancho * esc
    P.mas(caja(p, (0, (base + y - 0.0092 * esc) / 2, z), (aw * 0.90, (y - 0.0092 * esc - base) / 2 + 0.0010, 0.0175 * esc), 0.0014), ACERO)
    P.menos(caja(p, (0, y - 0.0085 * esc, z - 0.0080 * esc), (0.0072 * esc, 0.0030, 0.0100 * esc), 0.0012), 0.0006)
    m = np.maximum(np.maximum(ax - F(aw), h - F(0.0110 * esc)), -h - F(0.0125 * esc))
    m = cruza(m, ax * 0.80 + h * 0.60 - F(0.0142 * esc), 0.0015)
    hu = np.maximum(np.maximum(ax - F(aw * 0.80), h - F(0.0083 * esc)), -h - F(0.0083 * esc))
    hu = cruza(hu, ax * 0.80 + h * 0.60 - F(0.0113 * esc), 0.0012)
    P.mas(cruza(quita(m, hu, 0.0004), np.abs(zz - F(0.0090 * esc)) - F(0.0042), 0.0008), ACERO, 0.0008)
    P.mas(cilindro(p, (aw * 0.84, y - 0.0119 * esc, z), (aw * 1.02, y - 0.0119 * esc, z), 0.0028, 0.0004), ACERO, 0.0003)
    for s in (-1, 1): P.mas(cilindro(p, (s * aw * 0.5, base - 0.002, z + 0.0135 * esc), (s * aw * 0.5, y - 0.0080 * esc, z + 0.0135 * esc), 0.0016, 0.0003), CANON)
    return P.d, P.m


def silenciador(p, y0, z0, L, r, r0):
    """Tubo con estrías y dos anillos; el cuello de radio r0 abraza la boca."""
    P = Pieza(len(p))
    P.mas(cilindro(p, (0, y0, z0 + 0.010), (0, y0, z0 + L), r, 0.0016), ACERO)
    P.mas(cilindro(p, (0, y0, z0 - 0.004), (0, y0, z0 + 0.014), r0, 0.0010), CANON, 0.0006)
    rad = np.sqrt(p[:, 0] ** 2 + (p[:, 1] - F(y0)) ** 2)
    for zz in (z0 + 0.022, z0 + 0.025, z0 + L - 0.014):
        P.menos(np.maximum(np.abs(p[:, 2] - F(zz)) - F(0.0007), F(r - 0.0007) - rad), 0.0004)
    a = np.arctan2(p[:, 1] - F(y0), p[:, 0])
    c = np.abs(((a / (2 * np.pi) * 12) % 1) - 0.5) * rad * (2 * np.pi / 12)
    P.menos(np.maximum(np.maximum(F(0.0021) - (rad * F(2 * np.pi / 24) - c), np.abs(p[:, 2] - F(z0 + 0.0055 + L / 2)) - F(L / 2 - 0.028)), F(r - 0.0006) - rad), 0.0004)
    P.menos(cilindro(p, (0, y0, z0 + L - 0.025), (0, y0, z0 + L + 0.02), 0.0052), 0.0008)
    return P.d, P.m


def dado(p, c, eje, ang=0.0, r=0.0032, alto=0.0012, mat=CANON):
    """Tornillo con ranura hexagonal; c en la superficie, eje hacia afuera."""
    e = v3(*eje); c = v3(*c)
    d = cilindro(p, c - e * F(0.002), c + e * F(alto), r, 0.0004)
    q = p - c; t = q @ e; u = q - t[:, None] * e
    a1 = np.cross(e, v3(0.31, 0.83, 0.46)); a1 /= np.linalg.norm(a1); a2 = np.cross(e, a1)
    x, y = u @ a1.astype(F), u @ a2.astype(F)
    hexa = np.max([np.abs(x * F(np.cos(k)) + y * F(np.sin(k))) for k in (0, np.pi / 3, 2 * np.pi / 3)], 0) - F(r * 0.52)
    return quita(d, np.maximum(hexa, F(-0.0004) - t), 0.0002), mat


def aro_gatillo(p, y, z, hy, hz, r, ancho, grosor=0.0019):
    """Guardamonte: marco redondeado en el plano yz."""
    q2 = np.stack([p[:, 1] - F(y), p[:, 2] - F(z)], -1)
    r2 = np.abs(q2) - np.array([hy, hz], F) + F(r)
    an = np.sqrt((np.maximum(r2, 0) ** 2).sum(-1)) + np.minimum(r2.max(-1), 0) - F(r)
    return np.maximum(np.abs(an + F(grosor * 0.85)) - F(grosor), np.abs(p[:, 0]) - F(ancho)) - F(0.0004)


def pinta(P, donde, mat, sobre=None, cerca=0.0012):
    """Cambia el color de una zona sin tocar la forma. sobre: solo encima de estos materiales."""
    c = donde & (np.abs(P.d) < F(cerca))
    if sobre is not None: c &= np.isin(P.m, sobre)
    P.m = np.where(c, np.int8(mat), P.m)


def rotulo(texto, alto, puentes=True):
    """Letras de plantilla: devuelve f(u, v) -> dentro, con u a lo largo y v hacia arriba, desde la esquina de abajo a la izquierda."""
    from PIL import Image, ImageDraw, ImageFont
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 160)
    x0, y0, x1, y1 = f.getbbox(texto); im = Image.new('L', (x1 - x0 + 8, y1 - y0 + 8)); ImageDraw.Draw(im).text((4 - x0, 4 - y0), texto, font=f, fill=255)
    a = np.asarray(im) > 128; a = a.copy(); k = alto / a.shape[0]
    if puentes:                                                                              # cortes de plantilla, uno por letra
        c = 0
        for ch in texto:
            w = int(f.getlength(ch)); a[:, c + w // 2 - 5: c + w // 2 + 6] = False; c += w
    def en(u, v):
        i, j = np.floor(a.shape[0] - v / F(k)).astype(int), np.floor(u / F(k)).astype(int)
        ok = (i >= 0) & (i < a.shape[0]) & (j >= 0) & (j < a.shape[1])
        return ok & a[np.clip(i, 0, a.shape[0] - 1), np.clip(j, 0, a.shape[1] - 1)]
    en.largo = a.shape[1] * k
    return en


def simple(fn, mat):
    """Adapta una distancia sola a (distancia, material)."""
    return lambda p: (fn(p), np.full(len(p), mat, np.int8))
