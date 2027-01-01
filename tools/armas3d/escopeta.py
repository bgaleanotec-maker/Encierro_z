"""Escopeta de bomba de diseño propio: no copia un modelo ni una marca real."""
from comun import *

AG = Agarre((0, -0.052, -0.022), (0, -0.110, -0.0760), gw=0.0138, gf=0.0160, gatillo=(0, -0.0545, 0.045), pulgar=((-0.0205, -0.004, 0.0), (-0.0208, -0.005, 0.021), (-0.0192, -0.006, 0.036)),
            dedos=(0.24, 0.47, 0.69), brazo=(0.25, -0.35, -0.90), indice=0.02)
AP = Apoyo((0, -0.036, 0.342), 0.0215, brazo=(-0.75, -0.40, -0.55), alto=0.018)
YC, YT = -0.0105, -0.0318      # eje del cañón y del tubo


_EZ = rotulo('EZ·12', 0.0080)


def cajon(p):
    P = Pieza(len(p))
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]
    sim = np.stack([ax, y, z], -1)
    d = caja(p, (0, -0.0250, 0.1000), (0.0150, 0.0212, 0.1020), 0.0045)
    d = cruza(d, ax * 0.78 + y * 0.626 - F(0.0066), 0.0012)                              # hombros
    d = cruza(d, -z * 0.72 + y * 0.694 - F(-0.0118), 0.003)                                 # caída trasera
    d = quita(d, caja(sim, (0.0154, -0.0335, 0.1080), (0.0010, 0.0062, 0.0800), 0.0008), 0.0008)   # rebaje lateral
    P.mas(d, PAVON)
    P.mas(cilindro(p, (0, YC, 0.190), (0, YC, 0.214), 0.0136, 0.0012), PAVON, 0.0012)       # collar del cañón
    pinta(P, (ax > F(0.0125)) & (np.abs(y + F(0.0433)) < F(0.0008)) & (z > F(0.0200)) & (z < F(0.1900)), ROJO, (PAVON,))
    pinta(P, (ax > F(0.0125)) & _EZ(np.where(p[:, 0] < 0, F(0.0640) - z, z - F(0.0260)), y + F(0.0375)), HUESO, (PAVON,))
    # ventana de expulsión con el cerrojo adentro, y boca de carga por debajo
    P.menos(caja(p, (0.0110, -0.0175, 0.1200), (0.0080, 0.0088, 0.0370), 0.0022), 0.0006)
    P.menos(caja(p, (0, -0.0470, 0.1150), (0.0088, 0.0070, 0.0560), 0.0030), 0.0008)
    c = cilindro(p, (0, -0.0170, 0.078), (0, -0.0170, 0.160), 0.0098, 0.0010)
    P.mas(c, CANON); P.menos(caja(p, (0.0095, -0.0170, 0.1010), (0.0030, 0.0022, 0.0120), 0.0006), 0.0003)
    P.mas(caja(p, (0, -0.0452, 0.1150), (0.0082, 0.0010, 0.0530), 0.0008), CANON)
    # riel superior corto
    P.mas(caja(p, (0, -0.0042, 0.0780), (0.0082, 0.0024, 0.0480), 0.0008), PAVON, 0.0008)
    k = np.clip(np.round((z - F(0.038)) / F(0.0100)), 0, 8)
    P.menos(np.maximum(np.abs(z - F(0.038) - k * F(0.0100)) - F(0.0022), F(-0.0036) - y), 0.0003)
    # guardamonte y su bloque
    P.mas(caja(p, (0, -0.0465, 0.0420), (0.0088, 0.0042, 0.0460), 0.0020), POLIMERO, 0.0010)
    P.mas(aro_gatillo(p, -0.0600, 0.0480, 0.0165, 0.0270, 0.0105, 0.0052), POLIMERO, 0.0020)
    P.mas(cilindro(p, (-0.0104, -0.0470, 0.0830), (0.0104, -0.0470, 0.0830), 0.0032, 0.0005), PAVON)
    for zz, yy in ((0.0160, -0.0405), (0.0700, -0.0420)):
        for s in (-1, 1): P.mas(*dado(p, (s * 0.0149, yy, zz), (s, 0, 0), r=0.0030))
    P.mas(cadena(p, [(0, -0.0480, 0.0480), (0, -0.0545, 0.0475), (0, -0.0610, 0.0440), (0, -0.0660, 0.0400)], [0.0032, 0.0030, 0.0028, 0.0021], 0.002), PAVON)
    return P.d, P.m


def canon(p):
    P = Pieza(len(p))
    y, z = p[:, 1], p[:, 2]
    P.mas(cilindro(p, (0, YC, 0.200), (0, YC, 0.7200), 0.0112, 0.0008), PAVON)
    P.mas(cilindro(p, (0, YC, 0.6960), (0, YC, 0.7250), 0.0120, 0.0012), PAVON, 0.0015)       # refuerzo de la boca
    P.menos(cilindro(p, (0, YC, 0.660), (0, YC, 0.75), 0.0088), 0.0008)
    # cinta ventilada: puentes y barra
    P.mas(caja(p, (0, -0.0002, 0.4600), (0.0034, 0.0013, 0.2560), 0.0005), PAVON)
    k = np.clip(np.round((z - F(0.232)) / F(0.0520)), 0, 9)
    q = p.copy(); q[:, 2] = z - k * F(0.0520)
    P.mas(caja(q, (0, -0.0018, 0.2320), (0.0026, 0.0022, 0.0060), 0.0006), PAVON, 0.0008)
    k = np.clip(np.round((z - F(0.212)) / F(0.0030)), 0, 165)
    P.menos(np.maximum(np.abs(z - F(0.212) - k * F(0.0030)) - F(0.0004), F(0.0008) - y), 0.0002)      # antirreflejo
    P.mas(cilindro(p, (0, YT, 0.196), (0, YT, 0.6560), 0.0099, 0.0008), PAVON)                    # tubo
    P.mas(cilindro(p, (0, YT, 0.6480), (0, YT, 0.6780), 0.0114, 0.0016), PAVON, 0.0006)             # tapa moleteada
    a = np.arctan2(p[:, 0], y - F(YT)); rad = np.sqrt(p[:, 0] ** 2 + (y - F(YT)) ** 2)
    c = np.abs(((a / (2 * np.pi) * 18) % 1) - 0.5) * rad * F(2 * np.pi / 18)
    P.menos(np.maximum(np.maximum(F(0.0013) - (rad * F(np.pi / 18) - c), np.abs(z - F(0.6640)) - F(0.0085)), F(0.0108) - rad), 0.0003)
    # camisa térmica: chapa gruesa con agujeros, sobre la mitad de arriba del cañón
    r3 = np.sqrt(p[:, 0] ** 2 + (y - F(YC)) ** 2); a3 = np.arctan2(p[:, 0], y - F(YC)); cam = np.maximum(np.maximum(np.abs(r3 - F(0.0172)) - F(0.0011), np.abs(z - F(0.5200)) - F(0.0800)), np.maximum(F(YC - 0.0050) - y, y - F(0.0004)))
    k3 = np.clip(np.round((z - F(0.4520)) / F(0.0170)), 0, 8); u3 = z - F(0.4520) - k3 * F(0.0170); w3 = (np.abs(a3) - F(1.02)) * F(0.0172)
    P.mas(quita(cam, np.sqrt(u3 ** 2 + w3 ** 2) - F(0.0053), 0.0004), PAVON)
    for zz in (0.4420, 0.5980): P.mas(np.maximum(np.abs(r3 - F(0.0150)) - F(0.0034), np.maximum(np.abs(z - F(zz)) - F(0.0030), y - F(0.0008))), PAVON, 0.0004)
    # abrazadera
    ab = np.minimum(cilindro(p, (0, YC, 0.608), (0, YC, 0.624), 0.0133, 0.0010), cilindro(p, (0, YT, 0.608), (0, YT, 0.624), 0.0128, 0.0010))
    P.mas(une(ab, caja(p, (0, (YC + YT) / 2, 0.616), (0.0070, 0.0100, 0.0080), 0.0010), 0.0010), PAVON, 0.0004)
    P.mas(*dado(p, (-0.0070, (YC + YT) / 2, 0.616), (-1, 0, 0), r=0.0028))
    P.mas(largo(p - v3(0, 0.0014, 0.7080)) - F(0.0026), LATON, 0.0002)                                # punto de mira
    return P.d, P.m


def _culata(p):
    y, z = p[:, 1], p[:, 2]
    e, q = AG.cuerpo(p, onda=0.0010)
    e = cruza(e, np.abs(q[:, 2] - F(AG.LEN * 0.44)) - F(AG.LEN * 0.66), 0.006)      # el pie, redondeado
    # cuerpo: sale del cajón, baja al pistolete y sigue hasta la cantonera
    t = np.clip((F(-0.030) - z) / F(0.270), 0, 1)
    arriba = F(-0.0275) - F(0.0400) * t - F(0.0060) * np.sin(t * 3.14); abajo = F(-0.0600) - t * F(0.0640)
    cy, hy = (arriba + abajo) / 2, (arriba - abajo) / 2
    hx = F(0.0146) - F(0.0016) * np.sin(t * 3.14)
    r = np.minimum(hx, hy) - F(0.0004)                                       # lomo redondo, para apoyar la cara
    qq = np.stack([np.abs(p[:, 0]) - hx + r, np.abs(y - cy) - hy + r], -1)
    b = np.sqrt((np.maximum(qq, 0) ** 2).sum(-1)) + np.minimum(qq.max(-1), 0) - r
    b = np.maximum(b, np.maximum(z - F(0.0060), F(-0.2900) - z))
    return b * F(0.92), e


def culata(p):
    P = Pieza(len(p))
    b, e = _culata(p)
    P.mas(b, MADERA); P.mas(e, MADERA, 0.0120)
    fin = AG.local(p)[:, 2] - F(AG.LEN * 1.05)                                # remate de goma abajo: la empuñadura termina, no parece cortada
    P.mas(np.maximum(e - F(0.0004), -fin), GOMA, 0.0005); P.menos(np.maximum(np.abs(fin) - F(0.0007), np.abs(e - F(0.0006)) - F(0.0012)), 0.0004)
    z = p[:, 2]
    ax = np.abs(p[:, 0])
    # apoyo de goma para la mejilla, con surcos
    y = p[:, 1]; t = np.clip((F(-0.030) - z) / F(0.270), 0, 1); lomo = F(-0.0275) - F(0.0400) * t - F(0.0060) * np.sin(t * 3.14)
    P.mas(cruza(np.maximum(b - F(0.0016), np.abs(z + F(0.2100)) - F(0.0480)), lomo - F(0.0120) - y, 0.001), GOMA, 0.0008)
    k = np.clip(np.round((z + F(0.2100)) / F(0.0080)), -5, 5); P.menos(np.maximum(np.maximum(np.abs(z + F(0.2100) - k * F(0.0080)) - F(0.0010), F(-0.0005) - b), ax - F(0.0100)), 0.0006)
    # moleteado en franjas donde apoya la mano atrás, y cantonera de goma
    k = np.clip(np.round((z + F(0.215)) / F(0.0062)), -4, 4)
    P.menos(np.maximum(np.maximum(np.abs(z + F(0.215) - k * F(0.0062)) - F(0.0011), F(0.0112) - ax), np.abs(p[:, 1] + F(0.0920)) - F(0.0170)), 0.0007)
    P.mas(np.maximum(_culata(np.stack([p[:, 0], p[:, 1], z + F(0.014)], -1))[0] - F(0.0012), np.abs(z + F(0.2960)) - F(0.0080)), GOMA)
    return P.d, P.m


def bomba(p):
    P = Pieza(len(p))
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]
    q = np.stack([ax, y, z], -1)
    d = caja(p, (0, -0.0360, 0.3450), (0.0215, 0.0190, 0.0850), 0.0100)
    d = cruza(d, ax * 0.70 - y * 0.714 - F(0.0462), 0.003)
    d = quita(d, caja(q, (0.0245, -0.0350, 0.3450), (0.0042, 0.0070, 0.0600), 0.0030), 0.0015)
    P.mas(d, MADERA)
    k = np.clip(np.round((z - F(0.2830)) / F(0.0125)), 0, 10)
    P.menos(np.maximum(np.abs(z - F(0.2830) - k * F(0.0125)) - F(0.0019), F(-0.0020) - d), 0.0008)      # surcos de 2 mm
    P.menos(cilindro(p, (0, YT, 0.24), (0, YT, 0.45), 0.0103), 0.0004); P.menos(cilindro(p, (0, YC, 0.24), (0, YC, 0.45), 0.0110), 0.0004)
    for s in (-1, 1): P.mas(caja(p, (s * 0.0118, -0.0300, 0.2280), (0.0012, 0.0034, 0.0520), 0.0004), CANON)     # barras de acción
    P.mas(cilindro(p, (0, YT, 0.4220), (0, YT, 0.4360), 0.0136, 0.0012), ACERO)
    return P.d, P.m


def _arma(p):
    return np.min([cajon(p)[0], bomba(p)[0], *_culata(p)], 0), 0


def cartuchera(p):
    """Mejora de cargador: cuatro cartuchos a la mano en el costado izquierdo."""
    P = Pieza(len(p))
    P.mas(caja(p, (-0.0168, -0.0270, 0.1180), (0.0020, 0.0130, 0.0520), 0.0014), POLIMERO)
    for i in range(4):
        z = 0.0800 + i * 0.0245
        for y in (-0.0350, -0.0205): P.mas(np.abs(cilindro(p, (-0.0278, y - 0.0028, z), (-0.0278, y + 0.0028, z), 0.0108, 0.0004)) - F(0.0007), GOMA)
        P.mas(cilindro(p, (-0.0278, -0.0430, z), (-0.0278, 0.0060, z), 0.0099, 0.0010), ROJO)
        P.mas(cilindro(p, (-0.0278, -0.0560, z), (-0.0278, -0.0415, z), 0.0101, 0.0005), LATON)
        P.mas(cilindro(p, (-0.0278, -0.0575, z), (-0.0278, -0.0555, z), 0.0110, 0.0004), LATON)
        P.mas(cilindro(p, (-0.0278, -0.0578, z), (-0.0278, -0.0570, z), 0.0030, 0.0002), CANON)
    return P.d, P.m


def mira(p):
    return mira_abierta(p, 0.0140, 0.0720, -0.0025, esc=1.08)


def sil(p):
    P = Pieza(len(p)); P.mas(*silenciador(p, YC, 0.7230, 0.170, 0.0188, 0.0142)); return P.d, P.m


def tope(p):
    """Mejora de empuñadura: tope inclinado delante de la mano."""
    P = Pieza(len(p))
    d = cadena(p, [(0, -0.0540, 0.4060), (0, -0.0700, 0.4120), (0, -0.0880, 0.4080)], [0.0120, 0.0115, 0.0098], 0.004)
    d = cruza(d, np.abs(p[:, 0]) - F(0.0100), 0.003)
    P.mas(d, POLIMERO)
    k = np.clip(np.round((p[:, 1] + F(0.0860)) / F(0.0050)), 0, 4)
    P.menos(np.maximum(np.abs(p[:, 1] + F(0.0860) - k * F(0.0050)) - F(0.0008), p[:, 2] - F(0.4010)), 0.0006)
    return P.d, P.m


def _cartucho(p):
    P = Pieza(len(p))
    P.mas(cilindro(p, (-0.0180, 0.0390, -0.020), (-0.0180, 0.0390, 0.050), 0.0098, 0.0012), ROJO)
    P.mas(cilindro(p, (-0.0180, 0.0390, -0.034), (-0.0180, 0.0390, -0.018), 0.0102, 0.0006), LATON)
    P.mas(cilindro(p, (-0.0180, 0.0390, -0.0355), (-0.0180, 0.0390, -0.0335), 0.0112, 0.0004), LATON)
    return P.d, P.m


PARTES = [
    Pz('municion', _cartucho, (-0.0300, 0.0270, -0.036), (-0.0060, 0.0510, 0.051), 300, mueve='manoi'),
    Pz('cajon', ensancha(cajon, 1.12), (-0.0205, -0.082, -0.006), (0.0205, 0.001, 0.216), 2300),
    Pz('canon', canon, (-0.0200, -0.046, 0.194), (0.0200, 0.0050, 0.727), 2500, paso=0.0005),
    Pz('culata', culata, (-0.024, -0.150, -0.310), (0.024, -0.022, 0.010), 1700, agarre=AG, paso=0.0007),
    Pz('bomba', bomba, (-0.026, -0.060, 0.174), (0.026, -0.012, 0.438), 1700, mueve='bomba', agarre=AG),
    Pz('mira', mira, (-0.017, -0.008, 0.050), (0.017, 0.028, 0.094), 700, mejora='mira'),
    Pz('cargador_largo', cartuchera, (-0.041, -0.060, 0.062), (-0.013, 0.008, 0.172), 1100, mejora='cargador'),
    Pz('silenciador', sil, (-0.021, -0.032, 0.716), (0.021, 0.011, 0.896), 700, mejora='silenciador'),
    Pz('contrapeso', tope, (-0.014, -0.100, 0.388), (0.014, -0.040, 0.428), 260, mueve='bomba', mejora='empunadura'),
]

# las manos (manos.py): lado 1 derecha, -1 izquierda; hacia dónde van los dedos y mira la palma, dónde agarra, y el antebrazo
NO = float('nan')
MANOS = {
    'mano': dict(lado=1, dedos=(-.17, -.12, .97), palma=(-.96, -.20, -.20), centro=(.0200, -.0700, -.0480), techo=-.008, brazo=(.36, -.62, -.70), codo=(.1, .6, -.5), fin=.32, meta=((6, (.0010, -.0545, .0530), 520), (3, (-.0160, -.0400, -.0260), 520), (9, (-.0150, -.074, -.046), 420), (12, (-.0150, -.088, -.060), 420), (15, (-.0150, -.100, -.072), 420)), pose=(NO,) * 9 + (0, 1.1, 1.3, .8) * 3, pulgar=(1.0, 1.0, 1., .55, .5), libre=(4, 5, 6, 1, 2, 3), cierra=(1, 2, 3)),
    'apoyo': dict(lado=-1, mueve='bomba', dedos=(.82, -.02, .55), palma=(.22, .97, 0), centro=(-.0050, -.0600, .295), brazo=(-.44, -.58, -.68), codo=(-.55, .25, -.80), meta=((3, (-.0340, -.0330, .3450), 120),), libre=(1, 2, 3)),
    'recarga': dict(lado=-1, sale=True, toca=['_cartucho'], largo=.132, dedos=(.70, .60, .28), palma=(-.62, .75, -.1), centro=(-.0045, .0215, .0110), brazo=(-.26, -.74, -.62), codo=(-.5, .3, -.8), fin=.34, pose=(.3, .7, .2, .4, .3, 0, .45, .7, .35, 0, .55, .8, .4, 0, .8, 1., .5, 0, .9, 1., .5), meta=((3, (-.0230, .0500, .0100), 300),), libre=(1, 2, 10, 11, 12, 13, 14, 15)),
}
