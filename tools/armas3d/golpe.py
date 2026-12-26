"""Puño izquierdo y pierna derecha del jugador, para el golpe cuerpo a cuerpo. Mismos guantes, manga y cuero de las armas.

Puño: muñeca en el origen, z hacia los nudillos, y el dorso, x el pulgar. Pierna: de pie, tobillo en (LADO, 0, 0),
y hacia la rodilla, z hacia la punta; el juego la acuesta. Va corrida LADO metros para que no se den sombra.
"""
from comun import *

LADO = 1.0
FINO = True                                              # mallas.py lo apaga: costuras, surcos y grano van solo en la textura
W0, ATRAS = v3(0, -.0030, .0040), v3(0, -.050, -.99875)
COD, ARR = v3(LADO, .100, .0), v3(0, .9995, .030)


def elip(p, c, r):
    q = p - v3(*c); r = v3(*r); k0 = largo(q / r); k1 = largo(q / (r * r)) + F(1e-9); return k0 * (k0 - 1) / k1


# ------------------------------------------------------------------ pierna que patea
def bota(p):
    r = p - v3(LADO, 0, 0); x, y, z = r[:, 0], r[:, 1], r[:, 2]; P = Pieza(len(p)); gr = (fbm(p, 34, 3) - F(.5)) * F(FINO)
    y0 = F(-.092)
    d = cadena(r, [(0, .125, -.012), (0, .040, -.006), (0, -.030, .006)], [.0530, .0480, .0500], .02)
    d = une(d, elip(r, (.001, -.040, .058), (.0430, .0400, .0920)), .036); d = une(d, elip(r, (.003, -.050, .120), (.0450, .0330, .0520)), .020); d = une(d, elip(r, (0, -.042, -.026), (.0400, .0480, .0400)), .020)
    # pliegues del empeine al doblar el tobillo
    d = d - np.sin((y * F(.75) + z * F(.66)) * 260 + 3 * gr) * F(.0016) * np.exp(-((z - F(.055)) / F(.030)) ** 2 - ((y + F(.006)) / F(.040)) ** 2)
    d = np.maximum(np.maximum(d, y0 + F(.018) - y), y - F(.118)) - gr * F(.0040); P.mas(d, CUERO)
    # puntera dura con la pintura del juego y costuras dobles
    pt = np.maximum(d - F(.0016), F(.124) - z + (y + F(.05)) * F(.35)); P.mas(pt, HUESO, .0006)
    for k in (.0045, .0072): FINO and P.menos(np.maximum(np.abs(z - F(.124) - (y + F(.05)) * F(.35) + F(k)) - F(.0004), np.abs(d) - F(.0014)), .0006)
    for k in (-.012, .092): FINO and P.menos(np.maximum(np.abs(np.abs(z - F(k) - y * F(.3)) - F(.0012)) - F(.0004), np.maximum(np.abs(d) - F(.0014), F(.022) - np.abs(x))), .0006)
    # suela con tacos: es lo que ve el zombi, y asoma por los lados
    su = np.maximum(np.sqrt(np.maximum(np.abs(z - F(.052)) - F(.074), 0) ** 2 + x ** 2) - F(.0480), np.abs(y - y0 - F(.0100)) - F(.0110)); P.mas(su, GOMA, .0016)
    k = np.abs((z / F(.0165)) % 1 - F(.5)) * F(.0165); P.menos(np.maximum(np.maximum(k - F(.0030), y - y0 - F(.0070)), F(.022) - np.abs(x)), .0010)
    if FINO: P.menos(np.maximum(np.maximum(k - F(.0026), y - y0 - F(.0060)), np.abs(x) - F(.014)), .0010)
    if FINO: P.menos(np.maximum(np.abs(y - y0 - F(.0165)) - F(.0006), np.abs(su) - F(.0016)), .0006)
    # lengüeta, ojales y cordones cruzados
    le = lambda t: v3(0, .108 - .138 * t, .0415 + .0500 * max(t, 0) ** 1.7)
    P.mas(cadena(r, [tuple(map(float, le(t))) for t in (-.08, .25, .55, .85, 1.0)], [.0170, .0175, .0180, .0170, .0130], .006), NEGRO, .0030)
    for i in range(8):
        t = .04 + i * .125; a, b = le(t), le(min(t + .125, 1.0)); s = -1 if i % 2 else 1; w = .0215 - .0035 * t
        P.mas(cadena(r, [(-s * w, float(a[1]), float(a[2]) + .0095), (0, float((a[1] + b[1]) / 2) + .004, float((a[2] + b[2]) / 2) + .0205), (s * w, float(b[1]), float(b[2]) + .0095)], [.0028, .0028, .0028], .001), GOMA, .0006)
        for u in (-1, 1): P.mas(cilindro(r, (u * (w + .003), float(a[1]), float(a[2]) + .0010), (u * (w + .006), float(a[1]), float(a[2]) + .0052), .0042, .0008), ACERO, .0004)
    P.mas(np.maximum(np.abs(d - F(.0020)) - F(.0030), np.abs(y - F(.106)) - F(.0085)), GOMA, .0010)                                # collar acolchado
    return P.d, P.m


def pantalon(p):
    r = p - v3(LADO, 0, 0); x, y, z = r[:, 0], r[:, 1], r[:, 2]; P = Pieza(len(p)); an = np.arctan2(z + F(.012), x)
    a = np.clip((y - F(.10)) / F(.30), 0, 1)
    d = cadena(r, [(0, .098, -.012), (0, .160, -.016), (0, .290, -.030), (.002, .430, -.002), (.004, .560, .050)], [.0580, .0680, .0790, .0720, .0880], .03)
    o = np.sin(y * 105 + 1.8 * np.sin(an * 2 + .5) + 2.2 * np.sin(an + y * 18) + 5 * fbm(p, 20, 2)); o = np.sign(o) * np.abs(o) ** .65
    d = d - (o * (F(.0018) + F(.0052) * np.exp(-((y - F(.128)) / F(.040)) ** 2) + F(.0036) * np.exp(-((y - F(.400)) / F(.05)) ** 2)) + F(.0040) * np.sin(an * 3 + y * 22 + 4 * fbm(p, 16, 2))).astype(F)
    d = np.maximum(np.maximum(d, F(.094) - y), y - F(.540)); P.mas(d, MANGA)
    P.mas(np.maximum(np.abs(y - F(.104)) - F(.0060), np.sqrt(x * x + (z + F(.012)) ** 2) - F(.0600)) - F(.0012), MANGA, .0040)       # borde con elástico sobre la bota
    if FINO: P.menos(np.maximum(np.abs(np.abs(an + F(.10)) - F(.012)) - F(.004), np.abs(d) - F(.0010)), .0006)                                 # costura del lado
    # rodillera: concha dura y dos correas
    e = elip(r, (.001, .418, .018), (.0660, .0820, .0700)); k = cruza(cruza(np.abs(e) - F(.0050), F(.026) - z, .008), F(-.010) - e, .002); P.mas(k, POLI2, .0020)
    if FINO: P.menos(np.maximum(np.abs(np.abs(y - F(.418)) - F(.030)) - F(.0012), F(.060) - z), .0012)
    P.mas(np.maximum(np.maximum(np.abs(e - F(.0040)) - F(.0030), F(.050) - z), np.abs(np.abs(x) - F(.0220)) - F(.0055)), GOMA, .001)
    for yy in (.362, .474): P.mas(np.maximum(np.abs(d - F(.0010)) - F(.0030), np.abs(y - F(yy) - (z * F(.12))) - F(.0095)), NEGRO, .0010)
    return P.d, P.m


PARTES = [
    Pz('bota', bota, (LADO - .062, -.100, -.080), (LADO + .062, .125, .185), 2700, mueve='manoi', paso=.00110, vecinos=('pantalon',)),
    Pz('pantalon', pantalon, (LADO - .110, .080, -.130), (LADO + .110, .545, .150), 1300, mueve='manoi', paso=.00170, brazo=(COD, ARR)),
]
def pone(n, v, punto):
    """La pierna se hornea de pie y a un lado; en el juego va acostada, con la punta hacia arriba."""
    return v if n not in ('bota', 'pantalon') else np.stack([v[:, 0] - (LADO if punto else 0), v[:, 2], -v[:, 1]], 1).astype(F)


DETALLE = {'bota': 1.05, 'pantalon': .55}
# el puño izquierdo (manos.py), cerrado: la muñeca va en el origen y pega hacia +z
MANOS = {'puno': dict(lado=-1, dedos=(0, 0, 1), palma=(0, -1, 0), centro=(0, -.018, .078), brazo=(0, -.05, -1), codo=(-.3, -1, 0), fin=.40, fija=(-.25, .80, .3, .80, .90, .03, 1.40, 1.62, 1.0, 0, 1.45, 1.62, 1.0, -.03, 1.45, 1.62, 1.0, -.06, 1.45, 1.62, .95))}
_B = ['bota', 'pantalon']
VISTAS = [((LADO + .05, .62, .34), (LADO, .12, .03), 40, 460, 900, _B), ((LADO - .5, .10, .15), (LADO, .0, .04), 34, 560, 560, _B)]
