"""Pistola de servicio de diseño propio: no copia un modelo ni una marca real.

Cada función devuelve (distancia, material). Para agregar una mejora se escribe otra función y se
suma a PARTES: la malla, el desgaste y las texturas salen solos.
"""
import numpy as np
from sdf import *

ACERO, POLIMERO, CANON, GUANTE, MANGA, PINTURA, NARANJA, GOMA, CUERO, VIDRIO = range(10)

# empuñadura: eje de arriba (A) a abajo (B), iguales a los de gun.js para conservar las animaciones
A, B = v3(0, -0.040, 0.032), v3(0, -0.124, -0.004)
D = (B - A) / np.linalg.norm(B - A)
FR = np.cross(v3(1, 0, 0), D); FR = (FR if FR[2] > 0 else -FR).astype(F)  # hacia el frente de la empuñadura
LEN = float(np.linalg.norm(B - A))


def g(t, x, f):
    return A + D * F(t * LEN) + v3(1, 0, 0) * F(x) + FR * F(f)


def local(p):
    q = p - A
    return np.stack([q[:, 0], q @ FR, q @ D], -1)


# ------------------------------------------------------------------ corredera
def corredera(p):
    n = len(p)
    P = Pieza(n)
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]
    d = caja(p, (0, -0.0180, 0.0955), (0.0126, 0.0140, 0.0955), 0.0012)
    d = cruza(d, (ax * 0.80 + y * 0.60 - F(0.0043)), 0.0008)                       # hombros inclinados
    d = cruza(d, (-y * 0.55 + z * 0.835 - F(0.1722)), 0.001)                        # frente recortado por abajo
    d = cruza(d, (ax * 0.93 + z * 0.37 - F(0.0788)), 0.001)                         # nariz más angosta
    d = quita(d, caja(np.stack([ax, y, z], -1), (0.0131, -0.0245, 0.150), (0.0010, 0.0042, 0.030), 0.0006), 0.0006)  # rebaje lateral
    P.mas(d, ACERO)
    # estrías inclinadas para montar el arma, atrás y adelante
    u = z + y * 0.42
    for z0, cu in ((0.0050, 7), (0.1290, 4)):
        c = np.clip(np.round((u - z0) / 0.0046), 0, cu - 1)
        P.menos(np.maximum(np.maximum(np.abs(u - z0 - c * F(0.0046)) - F(0.00105), F(0.01165) - ax), np.abs(y + F(0.0195)) - F(0.0095)), 0.0004)
    # ventana de expulsión, ranura de la uña y canal superior
    P.menos(caja(p, (0.0070, -0.0070, 0.0850), (0.0082, 0.0085, 0.0235), 0.0016), 0.0005)
    P.menos(caja(p, (0.0128, -0.0195, 0.0480), (0.0008, 0.0016, 0.0130), 0.0004), 0.0003)
    for x0 in (-0.0022, 0.0, 0.0022):
        P.menos(caja(p, (x0, -0.0038, 0.142), (0.00035, 0.00050, 0.0300), 0.0002), 0.0002)
    # cañón, guía del resorte y chaflán de la boca
    P.menos(cilindro(p, (0, -0.0150, 0.150), (0, -0.0150, 0.20), 0.0073), 0.0005)
    P.menos(cilindro(p, (0, -0.0268, 0.150), (0, -0.0268, 0.20), 0.0033), 0.0004)
    # alza y punto de mira
    s = caja(p, (0, -0.0008, 0.0125), (0.0106, 0.0040, 0.0058), 0.0008)
    s = cruza(s, plano(p, (0, 0.75, -0.66), -0.0042), 0.0004)
    s = quita(s, caja(p, (0, 0.0030, 0.0125), (0.0021, 0.0040, 0.02), 0.0003), 0.0002)
    P.mas(s, ACERO, 0.0004)
    f = cruza(caja(p, (0, -0.0006, 0.1790), (0.0018, 0.0034, 0.0052), 0.0006), plano(p, (0, 0.8, -0.6), -0.1040), 0.0004)
    P.mas(f, ACERO, 0.0005)
    for x0 in (-0.0063, 0.0063):
        P.mas(cilindro(p, (x0, 0.0004, 0.0062), (x0, 0.0004, 0.0075), 0.00125, 0.0002), PINTURA)
    P.mas(cilindro(p, (0, 0.0006, 0.1732), (0, 0.0006, 0.1752), 0.00125, 0.0002), NARANJA)
    return P.d, P.m


def canon(p):
    P = Pieza(len(p))
    P.mas(cilindro(p, (0, -0.0150, 0.060), (0, -0.0150, 0.1925), 0.0067, 0.0006), CANON)
    P.mas(caja(p, (0.0006, -0.0135, 0.0830), (0.0108, 0.0072, 0.0232), 0.0014), CANON, 0.0006)
    P.menos(cilindro(p, (0, -0.0150, 0.120), (0, -0.0150, 0.21), 0.0046), 0.0006)
    P.menos(caja(p, (0.004, -0.0060, 0.0640), (0.005, 0.002, 0.0030), 0.0006), 0.0004)
    P.mas(cilindro(p, (0, -0.0268, 0.12), (0, -0.0268, 0.1885), 0.0028, 0.0005), ACERO)
    return P.d, P.m


# ------------------------------------------------------------------ armazón
def _empunadura(p, extra=0.0):
    q = local(p)
    t = q[:, 2] / LEN
    ancho = 0.0148 + extra + 0.0010 * np.sin(np.clip(t, 0, 1) * 3.1)
    fondo = 0.0236 + extra + 0.0012 * np.cos(np.clip(t, 0, 1) * 9.4 + 0.6)        # leve onda para los dedos
    q0, q1 = np.abs(q[:, 0]) / ancho, np.abs(q[:, 1]) / fondo
    s = np.power(np.power(q0, 3.2) + np.power(q1, 2.7) + 1e-9, 1 / 2.95)          # sección entre óvalo y caja
    return ((s - 1) * np.minimum(ancho, fondo)).astype(F), q


def armazon(p):
    P = Pieza(len(p))
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]
    sim = np.stack([ax, y, z], -1)
    e, q = _empunadura(p)
    e = np.maximum(e, np.abs(q[:, 2] - LEN * 0.47) - F(LEN * 0.53))
    P.mas(e, POLIMERO)
    P.mas(caja(p, (0, -0.0385, 0.050), (0.0118, 0.0072, 0.0600), 0.0022), POLIMERO, 0.0050)
    pl = np.stack([p[:, 0] * F(0.62), y, z], -1)                                    # cola: ancha y plana, sin bultos
    P.mas(capsula(pl, (0, -0.0400, 0.0060), (0, -0.0372, -0.0190), 0.0074, 0.0040), POLIMERO, 0.0080)
    # guardapolvo con riel
    dc = caja(p, (0, -0.0395, 0.1360), (0.0113, 0.0078, 0.0370), 0.0014)
    dc = cruza(dc, (-y * 0.6 + z * 0.8 - F(0.1640)), 0.001)
    P.mas(dc, POLIMERO, 0.0020)
    P.menos(caja(sim, (0.0118, -0.0425, 0.150), (0.0014, 0.0013, 0.0260), 0.0003), 0.0004)
    for z0 in (0.1335, 0.1450, 0.1565):
        P.menos(caja(p, (0, -0.0478, z0), (0.02, 0.0022, 0.0021), 0.0003), 0.0004)
    # guardamonte
    q2 = np.stack([y + F(0.0560), z - F(0.0800)], -1)
    r2 = np.abs(q2) - np.array([0.0165, 0.0235], F) + F(0.0085)
    anillo = np.sqrt((np.maximum(r2, 0) ** 2).sum(-1)) + np.minimum(r2.max(-1), 0) - F(0.0085)
    P.mas(np.maximum(np.abs(anillo + F(0.0016)) - F(0.0019), ax - F(0.0050)) - F(0.0004), POLIMERO, 0.0022)
    # el hueco para la corredera y el del cargador
    P.menos(caja(p, (0, -0.0140, 0.0900), (0.0129, 0.0184, 0.130), 0.0004))
    P.menos(caja(np.stack([q[:, 0], q[:, 1], q[:, 2]], -1), (0, 0, LEN), (0.0108, 0.0180, 0.0160), 0.002), 0.0008)
    # palanca, retén del cargador y pasadores
    P.mas(caja(p, (-0.0126, -0.0365, 0.0760), (0.0012, 0.0024, 0.0165), 0.0009), ACERO)
    P.mas(caja(p, (-0.0137, -0.0350, 0.0640), (0.0012, 0.0016, 0.0050), 0.0008), ACERO, 0.0006)
    P.mas(cilindro(p, (-0.0165, -0.0500, 0.0460), (0.0, -0.0500, 0.0460), 0.0040, 0.0006), ACERO)
    for yy, zz, r in ((-0.0372, 0.1040, 0.0020), (-0.0395, 0.0200, 0.0016)):
        d = cilindro(p, (-0.0123, yy, zz), (0.0123, yy, zz), r, 0.0003)
        P.menos(np.abs(cilindro(p, (-0.03, yy, zz), (0.03, yy, zz), r + 0.0002)) - F(0.00025)); P.mas(d, ACERO)
    return P.d, P.m


def gatillo(p):
    P = Pieza(len(p))
    d = cadena(p, [(0, -0.0420, 0.0800), (0, -0.0480, 0.0795), (0, -0.0540, 0.0770), (0, -0.0590, 0.0735)], [0.0030, 0.0028, 0.0027, 0.0021], 0.002)
    P.mas(cruza(d, np.abs(p[:, 0]) - F(0.0029), 0.0008), POLIMERO)
    return P.d, P.m


def _cargador(p, largo_extra):
    q = local(p)
    P = Pieza(len(p))
    fin = LEN * 1.0 + largo_extra
    P.mas(caja(q, (0, 0, fin / 2 + 0.004), (0.0104, 0.0172, fin / 2 + 0.004), 0.003), ACERO)
    P.mas(caja(q, (0, 0.0005, fin + 0.0045), (0.0152, 0.0246, 0.0045), 0.0028), GOMA, 0.0004)
    P.menos(caja(q, (0, 0.0245, fin + 0.0045), (0.0085, 0.0014, 0.0012), 0.0006), 0.0005)
    if largo_extra > 0:
        c = np.clip(np.round((q[:, 2] - LEN - 0.008) / 0.0065), 0, 2)
        P.menos(np.maximum(np.abs(q[:, 2] - LEN - 0.008 - c * F(0.0065)) - F(0.0012), F(0.0098) - np.abs(q[:, 0])), 0.0004)
    return P.d, P.m


def cargador(p):
    return _cargador(p, 0.0)


# ------------------------------------------------------------------ mejoras de nivel
def n2_mira(p):
    p = p - v3(0, 0.0020, 0)                                                        # el centro del lente queda a la altura del ojo (MONTAJE en gun.js)
    P = Pieza(len(p))
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]
    P.mas(caja(p, (0, -0.0022, 0.0420), (0.0112, 0.0040, 0.0175), 0.0014), ACERO)
    P.menos(caja(p, (0, 0.0035, 0.0340), (0.0072, 0.0030, 0.0100), 0.0012), 0.0006)
    m = np.maximum(np.maximum(ax - F(0.0125), y - F(0.0215)), F(-0.0020) - y)
    m = cruza(m, ax * 0.80 + y * 0.60 - F(0.0205), 0.0015)
    hu = np.maximum(np.maximum(ax - F(0.0100), y - F(0.0188)), F(0.0022) - y)
    hu = cruza(hu, ax * 0.80 + y * 0.60 - F(0.0176), 0.0012)
    P.mas(cruza(quita(m, hu, 0.0004), np.abs(z - F(0.0510)) - F(0.0042), 0.0008), ACERO, 0.0008)
    P.mas(cilindro(p, (0.0105, 0.0006, 0.0420), (0.0128, 0.0006, 0.0420), 0.0028, 0.0004), ACERO, 0.0003)
    return P.d, P.m


def n3_cargador(p):
    return _cargador(p, 0.030)


def n4_contrapeso(p):
    P = Pieza(len(p))
    d = caja(p, (0, -0.0555, 0.1470), (0.0112, 0.0085, 0.0300), 0.0030)
    d = cruza(d, (-p[:, 1] * 0.5 + p[:, 2] * 0.866 - F(0.1800)), 0.0015)
    P.mas(d, ACERO)
    c = np.clip(np.round((p[:, 2] - F(0.1290)) / F(0.0085)), 0, 4)
    P.menos(np.maximum(np.abs(p[:, 2] - F(0.1290) - c * F(0.0085)) - F(0.0011), F(0.0102) - np.abs(p[:, 0])), 0.0006)
    P.mas(cilindro(p, (-0.0124, -0.0555, 0.1590), (0.0124, -0.0555, 0.1590), 0.0024, 0.0004), CANON)
    return P.d, P.m


def n5_silenciador(p):
    P = Pieza(len(p))
    y0 = -0.0150
    P.mas(cilindro(p, (0, y0, 0.2020), (0, y0, 0.3250), 0.0152, 0.0016), ACERO)
    P.mas(cilindro(p, (0, y0, 0.1900), (0, y0, 0.2060), 0.0118, 0.0010), CANON, 0.0006)
    rad = np.sqrt(p[:, 0] ** 2 + (p[:, 1] - F(y0)) ** 2)
    for z0 in (0.2140, 0.2170, 0.3110):
        P.menos(np.maximum(np.abs(p[:, 2] - F(z0)) - F(0.0007), F(0.0145) - rad), 0.0004)
    a = np.arctan2(p[:, 1] - F(y0), p[:, 0])
    c = np.abs(((a / (2 * np.pi) * 12) % 1) - 0.5) * rad * (2 * np.pi / 12)
    P.menos(np.maximum(np.maximum(F(0.0021) - (rad * F(2 * np.pi / 24) - c), np.abs(p[:, 2] - F(0.2640)) - F(0.0380)), F(0.0146) - rad) , 0.0004)
    P.menos(cilindro(p, (0, y0, 0.300), (0, y0, 0.34), 0.0050), 0.0008)
    return P.d, P.m


# ------------------------------------------------------------------ mano con guante
GW, GF = 0.0146, 0.0236
T0 = v3(0, -0.049, 0.079)
BRAZO = v3(0.22, -0.42, -0.88); BRAZO = BRAZO / np.linalg.norm(BRAZO)
W0 = g(0.80, GW * 0.6, -GF * 0.55)


def _w(k):
    return W0 + BRAZO * F(k)


def mano(p):
    P = Pieza(len(p))
    q = local(p)
    izq = np.minimum(p[:, 0] + F(GW), 0)                                           # las yemas se aplastan contra la empuñadura
    pd = p + np.stack([izq * F(0.45), np.zeros_like(izq), np.zeros_like(izq)], -1)
    # palma y dorso
    pal = caja(q - v3(0.0080, -0.0065, LEN * 0.46), (0, 0, 0), (0.0205, 0.0290, 0.0400), 0.0150)
    P.mas(pal, GUANTE)
    P.mas(cadena(p, [g(0.45, 0.012, -0.020), g(0.75, 0.010, -0.018), W0, _w(0.050)], [0.0230, 0.0250, 0.0262, 0.0265], 0.01), GUANTE, 0.014)
    # medio, anular y meñique: rodean la empuñadura y asoman por la izquierda
    for t, r in ((0.27, 0.0106), (0.50, 0.0102), (0.72, 0.0091)):
        pts = [g(t - 0.03, GW + 0.0085, -0.004), g(t - 0.01, GW + 0.0078, GF * 0.75), g(t + 0.012, GW * 0.45, GF + 0.0100), g(t + 0.024, -GW * 0.55, GF + 0.0085),
               g(t + 0.036, -GW - 0.0066, GF * 0.62), g(t + 0.044, -GW - 0.0070, GF * 0.26), g(t + 0.048, -GW - 0.0052, GF * 0.08)]
        P.mas(cadena(pd, pts, [r * 1.14, r * 1.14, r * 1.08, r * 1.04, r * 1.03, r * 1.00, r * 0.90], 0.0030), GUANTE, 0.0030)
        P.mas(capsula(pd, g(t + 0.036, -GW - 0.0082, GF * 0.50), g(t + 0.045, -GW - 0.0076, GF * 0.16), r * 0.90, r * 0.84), CUERO, 0.0012)  # yema
        P.mas(capsula(p, g(t - 0.02, GW + 0.0130, GF * 0.10), g(t - 0.01, GW + 0.0115, GF * 0.55), 0.0085, 0.0080), CUERO, 0.0016)          # protector del nudillo
        P.menos(np.maximum(np.abs(q[:, 2] - F(LEN * (t + 0.042))) - F(0.0004), p[:, 0] + F(GW + 0.004)), 0.0008)   # costura de la yema
    # índice al gatillo
    P.mas(cadena(p, [g(0.05, GW + 0.0085, GF * 0.1), T0 + v3(0.0180, 0.0030, -0.0180), T0 + v3(0.0118, 0.0010, -0.0050), T0 + v3(0.0030, -0.0010, 0.0035), T0 + v3(-0.0030, -0.0025, 0.0045)],
                 [0.0106, 0.0100, 0.0092, 0.0085, 0.0076], 0.0030), GUANTE, 0.0030)
    # pulgar
    P.mas(cadena(p, [g(0.24, -0.004, -GF * 0.95), g(0.06, -GW * 0.95, -GF * 0.62), A + v3(-0.0210, 0.0050, 0.0290), A + v3(-0.0222, 0.0040, 0.0500), A + v3(-0.0208, 0.0030, 0.0660)],
                 [0.0165, 0.0140, 0.0112, 0.0102, 0.0088], 0.005), GUANTE, 0.0060)
    # panel de cuero en el dorso, con costura alrededor
    pan = caja(q - v3(0.0290, -0.0070, LEN * 0.44), (0, 0, 0), (0.0095, 0.0150, 0.0270), 0.0080)
    P.mas(np.maximum(pan, P.d - F(0.0013)), CUERO, 0.0006)
    P.menos(np.maximum(np.abs(pan) - F(0.0004), P.d - F(0.0020)), 0.0006)
    # costuras: dorso y borde de la palma
    P.menos(np.maximum(np.abs(np.abs(q[:, 1] + F(0.0065)) - F(0.0135)) - F(0.00055), np.maximum(F(0.0240) - q[:, 0], np.abs(q[:, 2] - F(LEN * 0.5)) - F(0.030))), 0.0008)
    # refuerzo de cuero en el dorso que ve el jugador, con sus dos costuras
    cx, cf = q[:, 0] - F(0.0085), q[:, 1] + F(0.0065)
    an, rad = np.arctan2(cf, cx), np.sqrt(cx * cx + cf * cf)
    largo_z = np.maximum(F(LEN * 0.12) - q[:, 2], q[:, 2] - F(LEN * 0.98))
    parche = np.maximum(np.abs(an + F(1.28)) - F(0.40), largo_z / F(0.02)) * rad
    en = (P.m == GUANTE) & (parche < 0)
    P.m = np.where(en, np.int8(CUERO), P.m)
    P.d = P.d - np.clip(-parche / F(0.0006), 0, 1) * F(0.0007) * (P.d < 0.004)
    P.menos(np.maximum(np.abs(parche + F(0.0016)) - F(0.00032), np.abs(P.d) - F(0.0012)), 0.0005)
    P.menos(np.maximum(np.abs((an + F(0.35)) * rad) - F(0.0005), np.maximum(largo_z, np.abs(P.d) - F(0.0016))), 0.0008)
    # puño y correa
    P.mas(cilindro(p, _w(0.048), _w(0.082), 0.0298, 0.0040), CUERO, 0.0020)
    P.menos(np.abs(cilindro(p, _w(0.056), _w(0.060), 0.045)) - F(0.0004), 0.0006)
    P.mas(cilindro(p, _w(0.061), _w(0.075), 0.0312, 0.0012), GOMA, 0.0006)
    # no se mete en el arma
    e, _ = _empunadura(p, 0.0)
    P.menos(np.maximum(e, np.abs(q[:, 2] - LEN * 0.5) - F(LEN * 0.6)))
    P.menos(caja(p, (0, -0.0300, 0.0800), (0.0131, 0.0160, 0.1100), 0.001))
    return P.d, P.m


def manga(p):
    P = Pieza(len(p))
    t = (p - W0) @ BRAZO
    c = p - W0 - t[:, None] * BRAZO
    ang = np.arctan2(c[:, 1] * 0.6 + c[:, 2], c[:, 0])
    # pliegues de la tela: anillos torcidos que se marcan más cerca del puño
    pl = np.sin(t * 150 + 1.3 * np.sin(ang * 2 + 0.7) + 2.2 * np.sin(ang + t * 21)) * (0.0016 + 0.0016 * np.exp(-np.maximum(t - 0.08, 0) * 12))
    pl = pl + 0.0022 * np.sin(ang * 3 + t * 34)
    d = capsula(p, _w(0.082), _w(0.42), 0.0352, 0.0560) - pl.astype(F) * np.clip((t - 0.086) / 0.03, 0, 1)
    d = np.maximum(d, F(0.070) - t)
    d = np.maximum(d, t - F(0.40))
    P.mas(d, MANGA)
    P.mas(np.maximum(np.abs(t - F(0.0760)) - F(0.0060), largo(c) - F(0.0368)) - F(0.0012), MANGA, 0.0030)
    P.menos(np.maximum(largo(c) - F(0.0310), np.abs(t - F(0.07)) - F(0.02)), 0.002)
    return P.d, P.m


# nombre: (función, caja mínima, caja máxima, triángulos, grupo que se mueve, atlas, nivel)
PARTES = {
    'corredera': (corredera, (-0.016, -0.036, -0.004), (0.016, 0.006, 0.196), 2600, 'corredera', 'arma', 0),
    'canon': (canon, (-0.013, -0.032, 0.056), (0.014, -0.003, 0.196), 900, 'base', 'arma', 0),
    'armazon': (armazon, (-0.020, -0.136, -0.040), (0.020, -0.028, 0.178), 3000, 'base', 'arma', 0),
    'gatillo': (gatillo, (-0.005, -0.063, 0.068), (0.005, -0.036, 0.086), 140, 'base', 'arma', 0),
    'cargador': (cargador, (-0.018, -0.142, -0.040), (0.018, -0.032, 0.060), 420, 'cargador', 'arma', 0),
    'mira': (n2_mira, (-0.015, -0.006, 0.020), (0.015, 0.026, 0.062), 700, 'corredera', 'arma', 2),
    'cargador_largo': (n3_cargador, (-0.018, -0.172, -0.052), (0.018, -0.032, 0.060), 520, 'cargador', 'arma', 3),
    'contrapeso': (n4_contrapeso, (-0.014, -0.066, 0.114), (0.014, -0.045, 0.180), 420, 'base', 'arma', 4),
    'silenciador': (n5_silenciador, (-0.018, -0.032, 0.187), (0.018, 0.002, 0.328), 900, 'base', 'arma', 5),
    'mano': (mano, (-0.040, -0.190, -0.130), (0.070, -0.020, 0.095), 4600, 'base', 'mano', 0),
    'manga': (manga, (-0.030, -0.350, -0.440), (0.165, -0.080, -0.070), 1100, 'base', 'mano', 0),
}
