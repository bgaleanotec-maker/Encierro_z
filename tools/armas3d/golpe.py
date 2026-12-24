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


# ------------------------------------------------------------------ puño cerrado
NUD = [(.0290, .0085, .0830, .0112), (.0098, .0118, .0880, .0116), (-.0095, .0098, .0850, .0111), (-.0275, .0045, .0775, .0100)]


def puno(p):
    P = Pieza(len(p)); x, y, z = p[:, 0], p[:, 1], p[:, 2]; gr = (fbm(p, 70, 3) - F(.5)) * F(FINO)
    d = caja(p, (.001, -.0050, .0430), (.0385, .0195, .0430), .0175)
    d = une(d, cadena(p, [(.001, -.004, .030), (0, -.003, .004), (0, -.005, -.046)], [.0265, .0255, .0265], .01), .020)
    d = une(d, elip(p, (.0240, -.0120, .0280), (.0190, .0170, .0280)), .012)                              # base del pulgar
    d = d - gr * F(.0022); P.mas(d, GUANTE)
    # dedos doblados: nudillo, falange que baja, vuelta hacia la palma
    for i, (nx, ny, nz, r) in enumerate(NUD):
        l = (.96, 1.04, 1.0, .84)[i]
        c = cadena(p, [(nx * .98, ny - .0010, nz - .016), (nx, ny - .0010, nz), (nx * .98, ny - .0370 * l, nz + .0135), (nx * .95, ny - .0480 * l, nz - .0200), (nx * .93, ny - .0330 * l, nz - .0330)], [r * .98, r * 1.05, r * 1.02, r * .96, r * .88], .003)
        P.mas(c - gr * F(.0016), GUANTE, .0026)
        P.mas(capsula(p, (nx, ny - .0150, nz + .0062), (nx * .99, ny - .0300 * l, nz + .0120), r * .84, r * .80), CUERO, .0014)       # refuerzo de la falange
        if FINO: P.menos(np.maximum(np.abs((y - F(ny - .0370 * l)) * F(.8) + (z - F(nz + .013)) * F(.6)) - F(.0004), np.abs(x - F(nx)) - F(r)), .0009)
    # pulgar cruzado por delante de los dedos
    P.mas(cadena(p, [(.0300, -.0130, .0250), (.0425, -.0190, .0480), (.0370, -.0310, .0800), (.0140, -.0380, .1000)], [.0165, .0132, .0118, .0098], .005) - gr * F(.0016), GUANTE, .0060)
    P.mas(capsula(p, (.0445, -.0150, .0520), (.0415, -.0235, .0740), .0106, .0098), CUERO, .0016)
    # dorso: parche de cuero con costuras y las líneas de los tendones
    pa = np.maximum(np.maximum(np.abs(x - F(.001)) - F(.0250) + (z - F(.03)) * F(.06), F(.0080) - z), z - F(.0620))
    en = (P.m == GUANTE) & (pa < 0) & (y > .004); P.m = np.where(en, np.int8(CUERO), P.m)
    P.d = P.d - np.clip(-pa / F(.0007), 0, 1) * F(.0008) * (P.d < .004) * (y > .004)
    if FINO: P.menos(np.maximum(np.maximum(np.abs(np.abs(pa + F(.0026)) - F(.0011)) - F(.00030), np.abs(P.d) - F(.0014)), F(.004) - y), .0005)
    for sx in (-.0085, .0105): FINO and P.menos(np.maximum(np.maximum(np.abs(x - F(sx) - (z - F(.03)) * F(sx * 4)) - F(.0005), np.abs(P.d) - F(.0013)), np.maximum(F(.004) - y, F(.012) - z)), .0009)
    # protector de nudillos: pieza dura de la pintura clara del juego, gastada en los cantos
    g = None
    for nx, ny, nz, r in NUD:
        e = elip(p, (nx, ny + .0042, nz + .0010), (.0104, .0078, .0135)); g = e if g is None else une(g, e, .0070)
    g = une(g, capsula(p, (.0310, .0080, .0700), (-.0290, .0055, .0650), .0074, .0066), .0070)
    g = np.maximum(g, F(-.0010) - y + (z - F(.080)) * F(.2)); P.mas(g, HUESO, .0004)
    P.menos(np.maximum(np.abs(g + F(.0002)) - F(.0006), F(.0004) - g), .0005)
    for i in range(3): m = [(NUD[i][k] + NUD[i + 1][k]) / 2 for k in range(3)]; FINO and P.menos(capsula(p, (m[0], m[1] + .0150, m[2] - .020), (m[0], m[1] + .0125, m[2] + .016), .0016), .0016)
    for k in (.0245, -.0235): P.mas(cilindro(p, (k, .0100, .0668), (k, .0142, .0664), .0026, .0005), ACERO, .0003)
    # correa de la muñeca, con su lengüeta
    puno_guante(P, p, W0, ATRAS)
    q = p - (W0 + ATRAS * F(.068)); P.mas(caja(q, (.0080, .0315, 0), (.0130, .0022, .0072), .0014), GOMA, .0006)
    P.mas(caja(q, (.0200, .0310, 0), (.0022, .0030, .0085), .0010), ACERO, .0003)
    return P.d, P.m


def puno_manga(p): return manga(p, W0, ATRAS, .36)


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
    Pz('puno', puno, (-.050, -.062, -.085), (.064, .046, .120), 3400, atlas='mano', paso=.00080, vecinos=('manga_p',)),
    Pz('manga_p', puno_manga, (-.066, -.090, -.370), (.066, .064, -.060), 700, atlas='mano', paso=.00120, brazo=(W0, ATRAS)),
    Pz('bota', bota, (LADO - .062, -.100, -.080), (LADO + .062, .125, .185), 2700, atlas='mano', paso=.00110, vecinos=('pantalon',)),
    Pz('pantalon', pantalon, (LADO - .110, .080, -.130), (LADO + .110, .545, .150), 1300, atlas='mano', paso=.00170, brazo=(COD, ARR)),
]
DETALLE = {'puno': 1.6, 'manga_p': .80, 'bota': 1.05, 'pantalon': .55}
_P, _B = ['puno', 'manga_p'], ['bota', 'pantalon']
VISTAS = [((-.12, .24, -.30), (0, 0, .02), 38, 460, 900, _P), ((LADO + .05, .62, .34), (LADO, .12, .03), 40, 460, 900, _B), ((.05, .16, .22), (0, -.005, .05), 44, 560, 560, _P), ((LADO - .5, .10, .15), (LADO, .0, .04), 34, 340, 340, _B), ((.02, .30, .02), (0, 0, .05), 34, 280, 340, _P)]
