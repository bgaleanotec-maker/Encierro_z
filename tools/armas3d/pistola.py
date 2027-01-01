"""Pistola de servicio de diseño propio: no copia un modelo ni una marca real.

Cada función devuelve (distancia, material). Para agregar una mejora se escribe otra función y se
suma a PARTES: la malla, el desgaste y las texturas salen solos.
"""
from comun import *

AG = Agarre((0, -0.040, 0.032), (0, -0.124, -0.004))
A, LEN = AG.A, AG.LEN
local, g = AG.local, AG.g


_EZ = rotulo('EZ·09', 0.0062)
K = 1.17                                                                         # corredera y armazón, más anchos que una pistola común: pesa a la vista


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
    P.mas(d, PAVON)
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
    # biseles anchos arriba y rebaje del costado: filos que agarran la luz
    P.menos(np.maximum(np.maximum(np.abs(y + F(0.0195)) - F(0.0062), F(0.0118) - ax), np.maximum(F(0.0420) - z, z - F(0.1220))), 0.0010)
    lat = ax > F(0.0088)
    pinta(P, lat & (np.abs(y + F(0.0300)) < F(0.0007)) & (z > F(0.0400)) & (z < F(0.1240)), ROJO, (PAVON,))
    P.menos(np.where(lat & _EZ(np.where(p[:, 0] < 0, F(0.1160) - z, z - F(0.0520)), y + F(0.0226)), F(-0.0002), F(0.01)))
    pinta(P, lat & _EZ(np.where(p[:, 0] < 0, F(0.1160) - z, z - F(0.0520)), y + F(0.0226)), HUESO, (PAVON,))
    # tornillos de la placa trasera y pasador del extractor
    for sx in (-1, 1): P.mas(cilindro(p, (sx * 0.0105, -0.0195, 0.0360), (sx * 0.0131, -0.0195, 0.0360), 0.0019, 0.0003), CANON, 0.0003)
    # alza y punto de mira
    s = caja(p, (0, -0.0008, 0.0125), (0.0106, 0.0040, 0.0058), 0.0008)
    s = cruza(s, plano(p, (0, 0.75, -0.66), -0.0042), 0.0004)
    s = quita(s, caja(p, (0, 0.0030, 0.0125), (0.0021, 0.0040, 0.02), 0.0003), 0.0002)
    P.mas(s, PAVON, 0.0004)
    f = cruza(caja(p, (0, -0.0006, 0.1790), (0.0018, 0.0034, 0.0052), 0.0006), plano(p, (0, 0.8, -0.6), -0.1040), 0.0004)
    P.mas(f, PAVON, 0.0005)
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


def freno(p):
    """Compensador atornillado a la boca: bloque macizo con salidas arriba y a los lados."""
    P = Pieza(len(p)); ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]
    d = caja(p, (0, -0.0205, 0.2065), (0.0150, 0.0165, 0.0135), 0.0014)
    d = cruza(d, ax * 0.80 + y * 0.60 - F(0.0060), 0.0010); d = cruza(d, -y * 0.55 + z * 0.835 - F(0.1960), 0.0010); d = cruza(d, ax * 0.88 + z * 0.47 - F(0.1130), 0.0010)
    P.mas(d, ACERO)
    P.menos(cilindro(p, (0, -0.0150, 0.18), (0, -0.0150, 0.24), 0.0062), 0.0007); P.menos(cilindro(p, (0, -0.0150, 0.2165), (0, -0.0150, 0.24), 0.0085), 0.0005)
    for z0 in (0.2015, 0.2090):
        P.menos(caja(np.stack([ax, y - (z - F(z0)) * F(0.0), z - ax * F(0.35)], -1), (0.0040, 0.0, z0), (0.0052, 0.0085, 0.0018), 0.0004), 0.0005)
        P.menos(caja(p, (0, -0.0150, z0), (0.03, 0.0040, 0.0017), 0.0006), 0.0005)
    for sx in (-1, 1): P.mas(dado(p, (sx * 0.0146, -0.0290, 0.2010), (sx, 0, 0), 0.2, 0.0022, 0.0008)[0], CANON, 0.0002)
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
    u = lambda x, a, b: np.clip((x - F(a)) / F(b - a), 0, 1)
    p = p / np.stack([1 + F(K - 1) * u(p[:, 2], .008, .040) * u(p[:, 1], -.058, -.046), np.ones(len(p), F), np.ones(len(p), F)], -1)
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
    pinta(P, (y > F(-0.0545)) | (z > F(0.0480)), ACERO, (POLIMERO,))
    P.menos(np.maximum(np.maximum(np.abs(y + F(0.0385)) - F(0.0030), F(0.0113) - ax), np.maximum(F(0.1120) - z, z - F(0.1290))), 0.0005)   # rebaje del guardapolvo
    for sx in (-1, 1): P.mas(dado(p, (sx * 0.0108, -0.0400, 0.0980), (sx, 0, 0), 0.3, 0.0024, 0.0010)[0], ACERO, 0.0002)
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
def mira(p):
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


def cargador_largo(p):
    return _cargador(p, 0.030)


def contrapeso(p):
    P = Pieza(len(p))
    d = caja(p, (0, -0.0555, 0.1470), (0.0112, 0.0085, 0.0300), 0.0030)
    d = cruza(d, (-p[:, 1] * 0.5 + p[:, 2] * 0.866 - F(0.1800)), 0.0015)
    P.mas(d, ACERO)
    c = np.clip(np.round((p[:, 2] - F(0.1290)) / F(0.0085)), 0, 4)
    P.menos(np.maximum(np.abs(p[:, 2] - F(0.1290) - c * F(0.0085)) - F(0.0011), F(0.0102) - np.abs(p[:, 0])), 0.0006)
    P.mas(cilindro(p, (-0.0124, -0.0555, 0.1590), (0.0124, -0.0555, 0.1590), 0.0024, 0.0004), CANON)
    return P.d, P.m


def silenciador_(p):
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


def _hueco(p):
    e, q = _empunadura(p)
    return np.minimum(np.maximum(e, np.abs(q[:, 2] - LEN * 0.5) - F(LEN * 0.6)), caja(p, (0, -0.0300, 0.0800), (0.0131, 0.0160, 0.1100), 0.001)), 0


def _en_mano(p):
    return _cargador(p + v3(0, -0.152, -0.016), 0.0)


VISTA = (0.08, 0.36)
PARTES = [
    Pz('corredera', ensancha(corredera, K), (-0.0185, -0.036, -0.004), (0.0185, 0.006, 0.196), 2800, mueve='corredera'),
    Pz('canon', canon, (-0.013, -0.032, 0.056), (0.014, -0.003, 0.196), 900),
    Pz('freno', freno, (-0.018, -0.040, 0.190), (0.018, 0.000, 0.223), 700, sin='silenciador'),
    Pz('armazon', armazon, (-0.022, -0.136, -0.040), (0.022, -0.028, 0.178), 3200, agarre=AG),
    Pz('gatillo', gatillo, (-0.005, -0.063, 0.068), (0.005, -0.036, 0.086), 140, mueve='gatillo'),
    Pz('cargador', cargador, (-0.018, -0.142, -0.040), (0.018, -0.032, 0.060), 420, mueve='cargador', sin='cargador'),
    Pz('mira', ensancha(mira, 1.12), (-0.017, -0.006, 0.020), (0.017, 0.026, 0.062), 700, mueve='corredera', mejora='mira'),
    Pz('cargador_largo', cargador_largo, (-0.018, -0.172, -0.052), (0.018, -0.032, 0.060), 520, mueve='cargador', mejora='cargador'),
    Pz('contrapeso', ensancha(contrapeso, K), (-0.017, -0.066, 0.114), (0.017, -0.045, 0.180), 420, mejora='empunadura'),
    Pz('silenciador', silenciador_, (-0.018, -0.032, 0.187), (0.018, 0.002, 0.328), 900, mejora='silenciador'),
]

# las manos (manos.py): lado 1 derecha, -1 izquierda; hacia dónde van los dedos y mira la palma, dónde agarra, y el antebrazo
NO = float('nan')
MANOS = {
    'mano': dict(lado=1, techo=-0.043, dedos=(.20, .08, .97), palma=(-.95, -.14, .24), centro=(.0165, -.0790, .0100), brazo=(.40, -.72, -.57), codo=(.1, .6, -.5), fin=.42, meta=((6, (.0010, -.0490, .0870), 520), (3, (-.0190, -.0520, .0600), 200), (9, (-.0180, -0.066, 0.012), 480), (12, (-.0180, -0.085, 0.004), 480), (15, (-.0170, -0.103, 0.000), 480)), pose=(NO,) * 9 + (0, 1.1, 1.3, .8) * 3, pulgar=(.2, .5, 1.1, .3, .35), libre=(4, 5, 6, 1, 2, 3)),
    'apoyo': dict(lado=-1, sobre='mano', dedos=(.38, .08, .92), palma=(.93, 0, -.2), centro=(-.0230, -.0830, .0240), brazo=(-.50, -.70, -.51), codo=(-.55, .25, -.80), fin=.44, meta=((3, (-.0240, -.0440, .1000), 260),), libre=(1, 2, 3)),
    'recarga': dict(lado=-1, sale=True, toca=['_en_mano'], dedos=(.50, .30, .81), palma=(.72, .48, -.50), centro=(-.0120, .0330, .0000), brazo=(-.24, -.78, -.58), codo=(-.5, .3, -.8), fin=.34),
}
EN_MANO = ('cargador', (0, .152, .016))
