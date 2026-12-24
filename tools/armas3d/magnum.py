"""Revólver de diseño propio: no copia un modelo ni una marca real. Cañón de seis caras con canales, tambor con cuñas, cachas y costados claros."""
from comun import *

AG = Agarre((0, -0.046, 0.012), (0, -0.132, -0.0216), gw=0.0158, gf=0.0215, gatillo=(0, -0.0525, 0.0585), pulgar=((-0.0195, -0.012, 0.014), (-0.0208, -0.018, 0.029), (-0.0192, -0.023, 0.041)), dedos=(0.30, 0.52, 0.74))
YC, YT = -0.0125, -0.0260                # eje del cañón y del tambor


def armazon(p):
    P = Pieza(len(p))
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]
    # lomo, puente trasero, puente delantero y piso, con el hueco del tambor
    m = caja(p, (0, -0.0290, 0.0590), (0.0118, 0.0265, 0.0680), 0.0055)
    m = cruza(m, -z * 0.80 + y * 0.60 - F(-0.0080), 0.0060)
    m = une(m, caja(p, (0, -0.0300, 0.0140), (0.0140, 0.0220, 0.0160), 0.0060), 0.0030)
    m = quita(m, caja(p, (0, -0.0270, 0.0712), (0.0300, 0.0208, 0.0402), 0.0024), 0.0010)
    P.mas(m, INOX)
    P.menos(caja(p, (0, -0.0010, 0.0650), (0.0016, 0.0016, 0.0300), 0.0004), 0.0004)                 # canal de puntería
    # tapa lateral con tornillos y palanca del tambor
    P.menos(np.maximum(np.abs(caja(p, (0.0140, -0.0360, 0.0120), (0.0040, 0.0120, 0.0110), 0.0040)) - F(0.00025), F(0.0125) - ax), 0.0002)
    for s in (-1, 1): P.mas(*dado(p, (s * 0.0138, -0.0430, 0.0170), (s, 0, 0), r=0.0026, alto=0.0006))
    P.mas(cruza(caja(p, (-0.0158, -0.0280, 0.0150), (0.0024, 0.0050, 0.0085), 0.0018), -p[:, 0] * 0.8 - z * 0.6 - F(0.0085), 0.001), CANON, 0.0004)
    k = np.clip(np.round((y + F(0.0310)) / F(0.0020)), 0, 3)
    P.menos(np.maximum(np.abs(y + F(0.0310) - k * F(0.0020)) - F(0.0004), p[:, 0] + F(0.0174)), 0.0003)
    # guardamonte y gatillo
    P.mas(aro_gatillo(p, -0.0580, 0.0610, 0.0150, 0.0235, 0.0110, 0.0046, 0.0020), INOX, 0.0030)
    P.mas(cruza(cadena(p, [(0, -0.0430, 0.0600), (0, -0.0500, 0.0598), (0, -0.0570, 0.0570), (0, -0.0625, 0.0530)], [0.0032, 0.0031, 0.0028, 0.0021], 0.002), ax - F(0.0034), 0.001), CANON)
    # alza ajustable
    P.mas(caja(p, (0, -0.0022, 0.0290), (0.0066, 0.0022, 0.0130), 0.0010), ACERO, 0.0004)
    s = caja(p, (0, -0.0002, 0.0265), (0.0082, 0.0032, 0.0032), 0.0006)
    P.mas(quita(s, caja(p, (0, 0.0030, 0.0265), (0.0019, 0.0042, 0.02), 0.0003), 0.0002), ACERO, 0.0003)
    for x0 in (-0.0050, 0.0050): P.mas(cilindro(p, (x0, 0.0006, 0.0226), (x0, 0.0006, 0.0238), 0.0011, 0.0002), PINTURA)
    return P.d, P.m


def canon(p):
    P = Pieza(len(p))
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]
    # cuerpo de seis caras, con el alojamiento del extractor por debajo
    d = cruza(caja(p, (0, -0.0175, 0.2160), (0.0118, 0.0168, 0.0945), 0.0016), ax * 0.80 + y * 0.60 - F(0.0036), 0.0012)
    d = cruza(d, ax * 0.80 - y * 0.60 - F(0.0258), 0.0012)
    d = cruza(d, z * 0.80 - y * 0.60 - F(0.2650), 0.0040)
    P.mas(d, INOX)
    P.mas(cilindro(p, (0, YC, 0.118), (0, YC, 0.3130), 0.0096, 0.0010), INOX, 0.0010)
    # canales a lo largo, en los costados
    for yy, r, z0, z1 in ((-0.0140, 0.0022, 0.150, 0.290), (-0.0240, 0.0022, 0.150, 0.270)):
        P.menos(capsula(np.stack([ax, y, z], -1), (0.0130, yy, z0), (0.0130, yy, z1), r), 0.0006)
    P.menos(cilindro(p, (0, YC, 0.28), (0, YC, 0.33), 0.0056), 0.0009)
    # costados claros entre los canales, con la cinta de peligro en la boca
    lat = (ax > F(0.0098)) & (y < F(-0.0060)) & (z > F(0.1340)); pinta(P, lat & (z < F(0.2850)), HUESO, (INOX,)); pinta(P, lat & (z > F(0.2560)) & (((z - y * F(0.8)) / F(0.0110)) % 1 < F(0.5)), NEGRO, (HUESO,)); pinta(P, lat & (np.abs(z - F(0.1355)) < F(0.0012)), ROJO, (HUESO,))
    # costilla superior con rayas finas, y punto de mira rojo
    P.mas(caja(p, (0, -0.0030, 0.2130), (0.0042, 0.0022, 0.0930), 0.0008), INOX, 0.0008)
    k = np.clip(np.round((z - F(0.1240)) / F(0.0024)), 0, 65)
    P.menos(np.maximum(np.abs(z - F(0.1240) - k * F(0.0024)) - F(0.0004), F(-0.0014) - y), 0.0002)
    f = cruza(caja(p, (0, -0.0004, 0.2910), (0.0017, 0.0034, 0.0085), 0.0005), y * 0.90 - z * 0.44 - F(-0.1243), 0.0005)
    P.mas(f, ACERO, 0.0005)
    P.mas(caja(p, (0, 0.0006, 0.2838), (0.0012, 0.0016, 0.0016), 0.0003), NARANJA)
    P.mas(cilindro(p, (0, -0.0262, 0.118), (0, -0.0262, 0.170), 0.0030, 0.0005), CANON)
    return P.d, P.m


def _tambor(p, y0=YT):
    P = Pieza(len(p))
    z = p[:, 2]
    x, y = p[:, 0], p[:, 1] - F(y0)
    rad = np.sqrt(x * x + y * y); a = np.arctan2(y, x)
    P.mas(cilindro(p, (0, y0, 0.0330), (0, y0, 0.1090), 0.0196, 0.0014), INOX)
    # seis cuñas entre recámaras y seis muescas del retén
    b = (np.mod(a + np.pi / 6 + np.pi / 6, np.pi / 3) - np.pi / 6)
    fx, fy = rad * np.cos(b), rad * np.sin(b)
    q = np.stack([fx, fy, z], -1)
    P.menos(capsula(q, (0.0232, 0, 0.0630), (0.0232, 0, 0.1300), 0.0058), 0.0010)
    b2 = (np.mod(a + np.pi / 6, np.pi / 3) - np.pi / 6)
    q2 = np.stack([rad * np.cos(b2), rad * np.sin(b2), z], -1)
    P.menos(caja(q2, (0.0200, 0.0006, 0.0430), (0.0012, 0.0022, 0.0034), 0.0006), 0.0003)
    # recámaras: casquillos atrás, balas adelante
    P.menos(cilindro(q2, (0.0122, 0, 0.0960), (0.0122, 0, 0.1200), 0.0050), 0.0005)
    P.mas(une(cilindro(q2, (0.0122, 0, 0.0900), (0.0122, 0, 0.1000), 0.0046, 0.0004), largo((q2 - v3(0.0122, 0, 0.0995)) * v3(1, 1, 0.7)) - F(0.0044), 0.001), LATON)
    P.mas(cilindro(q2, (0.0122, 0, 0.0312), (0.0122, 0, 0.0345), 0.0056, 0.0004), LATON)
    P.mas(cilindro(q2, (0.0122, 0, 0.0309), (0.0122, 0, 0.0320), 0.0021, 0.0002), CANON)
    P.mas(cilindro(p, (0, y0, 0.0305), (0, y0, 0.0340), 0.0052, 0.0006), CANON)
    P.mas(cilindro(p, (0, y0, 0.1000), (0, y0, 0.1130), 0.0062, 0.0006), INOX)
    return P.d, P.m


def martillo(p):
    P = Pieza(len(p))
    d = cadena(p, [(0, -0.0240, 0.0040), (0, -0.0130, 0.0000), (0, -0.0060, -0.0050)], [0.0056, 0.0046, 0.0036], 0.003)
    P.mas(cruza(d, np.abs(p[:, 0]) - F(0.0040), 0.001), CANON)
    e = cruza(caja(p, (0, -0.0052, -0.0100), (0.0060, 0.0026, 0.0068), 0.0016), p[:, 1] * 0.94 + p[:, 2] * 0.34 - F(-0.0062), 0.001)
    P.mas(e, CANON, 0.0016)
    k = np.clip(np.round((p[:, 2] + F(0.0150)) / F(0.0020)), 0, 4)
    P.menos(np.maximum(np.abs(p[:, 2] + F(0.0150) - k * F(0.0020)) - F(0.0004), F(-0.0046) - p[:, 1] - (p[:, 2] + F(0.015)) * F(0.36) * F(-1)), 0.0003)
    return P.d, P.m


def cachas(p):
    P = Pieza(len(p))
    q = AG.local(p); L = AG.LEN
    t = np.clip(q[:, 2] / L, -0.2, 1.1)
    a = F(AG.gw) * (F(0.90) + F(0.16) * np.sin(np.clip(t, 0, 1) * 2.7)); b = F(AG.gf) * (F(0.94) + F(0.10) * np.cos(np.clip(t, 0, 1) * 8.6 + 0.3) + F(0.10) * t)
    s = np.sqrt((q[:, 0] / a) ** 2 + (q[:, 1] / b) ** 2 + 1e-9)
    e = (s - 1) * F(0.0140)
    e = cruza(e, np.abs(q[:, 2] - F(L * 0.47)) - F(L * 0.53), 0.0070)
    P.mas(e, HUESO); pinta(P, np.abs(q[:, 2] - F(L * 0.90)) < F(0.0012), ROJO, (HUESO,))
    # lomo de acero entre las dos cachas, y tornillo
    P.mas(np.maximum(np.abs(q[:, 0]) - F(0.0044), np.maximum(e - F(0.0005), q[:, 1] - F(0.004))), INOX)
    P.menos(np.maximum(np.maximum(np.abs(np.abs(q[:, 0]) - F(0.0047)) - F(0.0003), F(-0.0010) - e), q[:, 1] - F(0.004)), 0.0003)
    for sg in (-1, 1):
        c = AG.g(0.36, sg * 0.0146, 0.001)
        P.mas(*dado(p, c, (sg, 0, 0), r=0.0034, alto=0.0014, mat=LATON))
    return P.d, P.m


def _arma(p):
    return np.min([armazon(p)[0], cachas(p)[0], caja(p, (0, YT, 0.071), (0.019, 0.019, 0.038), 0.012)], 0), 0


def mira(p):
    return mira_abierta(p, 0.0120, 0.0660, -0.0035, ancho=0.0120)


def sil(p):
    P = Pieza(len(p)); P.mas(*silenciador(p, YC, 0.3120, 0.140, 0.0156, 0.0122)); return P.d, P.m


def contrapeso(p):
    P = Pieza(len(p))
    d = caja(p, (0, -0.0400, 0.2130), (0.0098, 0.0082, 0.0640), 0.0030)
    P.mas(cruza(d, p[:, 2] * 0.80 - p[:, 1] * 0.60 - F(0.2350), 0.0020), ACERO)
    k = np.clip(np.round((p[:, 2] - F(0.1700)) / F(0.0110)), 0, 7)
    P.menos(np.maximum(np.abs(p[:, 2] - F(0.1700) - k * F(0.0110)) - F(0.0016), F(0.0086) - np.abs(p[:, 0])), 0.0008)
    for zz in (0.1600, 0.2580): P.mas(*dado(p, (-0.0097, -0.0400, zz), (-1, 0, 0), r=0.0028))
    return P.d, P.m


def _rapido(p):
    """Cargador rápido con seis balas."""
    P = Pieza(len(p))
    y0 = 0.0045
    P.mas(cilindro(p, (0, y0, 0.0180), (0, y0, 0.0300), 0.0186, 0.0016), NEGRO)
    P.mas(cilindro(p, (0, y0, 0.0040), (0, y0, 0.0200), 0.0090, 0.0014), NEGRO, 0.0010)
    x, y = p[:, 0], p[:, 1] - F(y0); rad = np.sqrt(x * x + y * y); b = np.mod(np.arctan2(y, x) + np.pi / 6, np.pi / 3) - np.pi / 6
    q = np.stack([rad * np.cos(b), rad * np.sin(b), p[:, 2]], -1)
    P.mas(cilindro(q, (0.0122, 0, 0.0280), (0.0122, 0, 0.0560), 0.0048, 0.0004), LATON)
    P.mas(largo((q - v3(0.0122, 0, 0.0560)) * v3(1, 1, 0.55)) - F(0.0045), CANON)
    return P.d, P.m


VISTA = (0.13, 0.50)
m0, m1 = caja_brazo(AG.W0, AG.brazo, 0.07, 0.40, 0.062)
i0, i1 = caja_brazo(PUNO_W0, PUNO_DIR, 0.07, 0.26, 0.055)
PARTES = [
    Pz('armazon', armazon, (-0.021, -0.078, -0.012), (0.018, 0.006, 0.130), 3000),
    Pz('canon', canon, (-0.0145, -0.037, 0.114), (0.0145, 0.006, 0.316), 1800),
    Pz('cachas', cachas, (-0.021, -0.152, -0.052), (0.021, -0.036, 0.040), 900, agarre=AG),
    Pz('tambor', _tambor, (-0.022, -0.048, 0.029), (0.022, -0.004, 0.115), 2600, mueve='tambor'),
    Pz('martillo', martillo, (-0.008, -0.031, -0.020), (0.008, 0.001, 0.012), 420, mueve='martillo'),
    Pz('mira', mira, (-0.016, -0.006, 0.046), (0.016, 0.025, 0.086), 700, mejora='mira'),
    Pz('silenciador', sil, (-0.018, -0.030, 0.306), (0.018, 0.005, 0.454), 800, mejora='silenciador'),
    Pz('contrapeso', contrapeso, (-0.013, -0.051, 0.146), (0.013, -0.029, 0.280), 420, mejora='empunadura'),
    Pz('mano', lambda p: AG.mano(p, _arma), (-0.042, -0.205, -0.150), (0.070, -0.020, 0.078), 3800, atlas='mano', paso=0.0007),
    Pz('manga', AG.manga, m0, m1, 1000, atlas='mano', brazo=(AG.W0, AG.brazo), paso=0.0011),
    Pz('recarga', lambda p: puno(p, _rapido), (-0.050, -0.125, -0.062), (0.040, 0.044, 0.062), 2100, mueve='manoi', atlas='mano', paso=0.0006),
    Pz('recarga_manga', puno_manga, i0, i1, 500, mueve='manoi', atlas='mano', brazo=(PUNO_W0, PUNO_DIR), paso=0.0011),
]
