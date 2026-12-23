"""Combatiente de Guerra, diseño propio de 1,80 m: casco, pasamontañas, gafas, chaleco, rodilleras y rifle. Sin insignias,
banderas, marcas ni uniforme de un ejército real. Lo que va en EQUIPO se pinta en el juego con el color del equipo.

Mismo esqueleto que el zombi, más un hueso para el arma. En reposo: brazos a 40 grados. x derecha, y arriba, z al frente.
"""
from comun import *
from zombi import elip, espejo, paso_s, _brazo_t, HUESOS as HZ, HOMBRO, CODO, MUNECA, CADERA, RODILLA, TOBILLO
import rifle as R

UNIF, CHAL, PLACA, PASA, CASCO, LENTE, EQUIPO, GUAN, PALMA, BOTA, SUELA, CORREA, METAL, PLAST = range(16, 30)
COL = np.zeros((30, 3), F)
COL[16:] = [(.20, .22, .22), (.10, .115, .105), (.13, .145, .13), (.05, .052, .055), (.15, .165, .15), (.05, .09, .12), (.80, .80, .78), (.045, .046, .048), (.10, .085, .06), (.07, .058, .045), (.02, .02, .02), (.06, .065, .06), (.17, .175, .18), (.05, .05, .053)]

HUESOS = HZ + [('arma', 'pecho', v3(0, 1.300, .250))]


def _dado(q, c, r=.003): return largo(q - v3(*c)) - F(r)


# ------------------------------------------------------------------ cabeza
def cabeza(p):
    s = espejo(p); x, y, z = s[:, 0], p[:, 1], p[:, 2]; X = p[:, 0]
    P = Pieza(len(p))
    # pasamontañas
    d = elip(p, (0, 1.690, -.008), (.0740, .0840, .0930))
    d = une(d, elip(p, (0, 1.628, .026), (.0570, .0830, .0670)), .035)
    d = une(d, cadena(p, [(0, 1.672, .084), (0, 1.640, .100)], [.0100, .0130], .004), .018)
    d = une(d, capsula(p, (0, 1.440, -.030), (0, 1.610, -.022), .0660, .0560), .025)
    d = une(d, elip(p, (0, 1.440, -.010), (.0980, .0500, .0760)), .03)
    pl = np.sin(y * 300 + 4 * fbm(p, 24, 2) + X * 40) * F(.0016) * paso_s(-y, -1.600, -1.545)
    P.mas(d - pl - (fbm(p, 40, 2) - F(.5)) * F(.004), PASA)
    # gafas: marco grande con lente curva
    g = elip(p, (0, 1.6640, .0460), (.0800, .0600, .0640))
    fr = np.maximum(np.maximum(np.abs(g) - F(.0050), np.abs(y - F(1.6640)) - F(.0290) + np.maximum(F(.012) - x, 0) * F(.9) * (y < 1.664)), F(.0300) - z)
    P.mas(fr - F(.0010), PLAST, .0010)
    le = np.maximum(np.maximum(np.abs(g - F(.0042)) - F(.0024), np.abs(y - F(1.6640)) - F(.0215) + np.maximum(F(.012) - x, 0) * F(.9) * (y < 1.664)), F(.0440) - z)
    P.mas(le, LENTE)
    P.mas(np.maximum(np.maximum(np.abs(elip(p, (0, 1.690, -.008), (.0800, .0900, .0990))) - F(.0024), np.abs(y - F(1.664) - z * F(-.10)) - F(.0100)), z - F(.040)), CORREA)
    # casco: baja atrás y deja libres los audífonos
    k = elip(p, (0, 1.7060, -.012), (.1010, .1130, .1230))
    borde = np.where(z > .02, F(1.7060) + (z - F(.02)) * F(.10), np.where(z > -.040, F(1.7000), F(1.7000) - (F(-.040) - z) * F(.80)))
    borde = np.maximum(borde, F(1.655))
    casco = cruza(k, borde - y, .004)
    casco = quita(casco, elip(p, (0, 1.7000, -.012), (.0860, .0960, .1060)), .002)
    casco = une(casco, cruza(np.abs(k + F(.001)) - F(.0060), np.abs(y - borde - F(.0030)) - F(.0036), .002), .003)            # reborde
    P.mas(casco, CASCO)
    # paneles en relieve, riel lateral, base al frente y tornillos
    P.menos(np.maximum(np.abs(np.abs(X) - F(.0360) - (y - F(1.75)) * F(-.10)) - F(.0011), np.abs(k) - F(.0030)), .0010)
    ri = np.maximum(np.maximum(np.abs(x - F(.1010)) - F(.0060), np.abs(y - F(1.7240) - z * F(.10)) - F(.0085)), np.abs(z + F(.004)) - F(.0480)); P.mas(ri - F(.0010), PLAST, .002)
    P.mas(caja(p, (0, 1.7560, .0980), (.0170, .0180, .0080), .0030), PLAST, .003)
    for zz in (.030, -.040): P.mas(_dado(s, (.1070, 1.7240 + zz * .1, zz), .0034), METAL)
    # audífonos y micrófono
    a = caja(s, (.0840, 1.6600, -.0060), (.0130, .0330, .0250), .0110); P.mas(a, PLAST); P.mas(caja(s, (.0960, 1.6600, -.0060), (.0040, .0200, .0140), .0040), PALMA, .002)
    P.mas(cadena(p, [(-.0880, 1.6400, .0060), (-.0800, 1.6150, .0560), (-.0420, 1.6050, .0960)], [.0030, .0026, .0060], .003), PLAST)
    P.mas(np.maximum(np.abs(elip(s, (0, 1.640, .012), (.0700, .1040, .0760))) - F(.0022), np.maximum(np.abs(z - F(.022) - (y - F(1.62)) * F(-.30)) - F(.0075), y - F(1.690))), CORREA)
    return P.d, P.m


def eq_casco(p):
    """Banda del equipo alrededor del casco y franja por encima."""
    y, z = p[:, 1], p[:, 2]
    k = elip(p, (0, 1.7060, -.012), (.1036, .1156, .1256))
    b = np.maximum(np.abs(k) - F(.0022), np.abs(y - F(1.7440) - z * F(.06)) - F(.0110))
    c = np.maximum(np.maximum(np.abs(k) - F(.0022), np.abs(p[:, 0]) - F(.0150)), np.maximum(F(1.744) - y, z - F(.070)))
    return np.minimum(b, c), np.full(len(p), EQUIPO, np.int8)


# ------------------------------------------------------------------ cuerpo
def torso(p):
    s = espejo(p)
    d = elip(p, (0, 1.305, -.012), (.1620, .1950, .1080))
    d = une(d, elip(p, (0, 1.110, .000), (.1450, .1600, .1000)), .06)
    d = une(d, elip(p, (0, .965, -.004), (.1520, .1100, .1050)), .06)
    d = une(d, capsula(s, (.030, 1.455, -.022), HOMBRO, .0560, .0600), .05)
    return d


def _chaleco(p):
    s = espejo(p); y, z = p[:, 1], p[:, 2]; x = s[:, 0]
    fr = cruza(caja(p, (0, 1.290, .1020), (.1240, .1520, .0230), .0130), x * F(.72) + (y - F(1.290)) * F(.69) - F(.1560), .010)
    at = cruza(caja(p, (0, 1.290, -.1200), (.1300, .1560, .0220), .0130), x * F(.72) + (y - F(1.290)) * F(.69) - F(.1620), .010)
    fr = fr - F(.010) * paso_s(-np.abs(p[:, 0]), -.13, 0) ; at = at - F(.006)
    ci = np.maximum(np.abs(elip(p, (0, 1.200, -.006), (.1760, .4000, .1260))) - F(.0080), np.abs(y - F(1.200)) - F(.0560))
    ti = np.maximum(np.maximum(np.abs(torso(p) - F(.0130)) - F(.0085), np.abs(x - F(.0780) - np.abs(y - F(1.46)) * F(.10)) - F(.0230)), F(1.380) - y)
    return fr, at, ci, ti


def _manga(p, s, t):
    """Manga con pliegues: cruzados en el codo, largos en el brazo y apretada en el puño."""
    gr = fbm(p * v3(1, .6, 1), 14, 3) - F(.5)
    m = une(capsula(s, HOMBRO, CODO, .0620, .0510), capsula(s, CODO, CODO + (MUNECA - CODO) * F(.90), .0510, .0365), .02)
    an = np.arctan2(s[:, 2] - CODO[2], (s - CODO) @ v3(.80, .60, 0))
    c = np.exp(-((t - 1.0) / .22) ** 2); u = np.exp(-((t - 1.72) / .16) ** 2)
    o = np.sin(t * 40 + 2.2 * np.sin(an + t * 3) + 7 * fbm(p, 13, 2)); l = np.sin(an * 3 + t * 9 + 6 * fbm(p, 10, 2))
    m = m - (o * F(1.3) / (np.abs(o) + F(.3))) * F(.0062) * (F(.16) + c + F(.7) * u) - l * F(.0042) * (1 - c) * (1 - u) - gr * F(.016)
    return m, gr


def tronco(p):
    s = espejo(p); X, y, z = p[:, 0], p[:, 1], p[:, 2]; x = s[:, 0]
    P = Pieza(len(p))
    b = torso(p); t = _brazo_t(s)
    m, gr = _manga(p, s, t)
    cu = b - F(.0080) - gr * F(.016) - np.sin(y * 120 + 5 * fbm(p, 12, 2) + X * 14) * F(.0030) * paso_s(-y, -1.10, -1.00)
    cu = np.maximum(cu, F(.940) - y)
    # mangas largas con arrugas
    m = np.maximum(m, (t - F(1.88)) * F(.25))
    P.mas(une(cu, m, .035), UNIF)
    # hombrera de tela rígida, con pespunte
    hb = np.maximum(np.maximum(np.abs(np.minimum(m, une(cu, m, .035)) - F(.0085)) - F(.0058), t - F(.27) - np.abs(s[:, 2] + F(.014)) * F(.9)), F(.150) - x); hb = quita(hb, np.maximum(np.abs(t - F(.200) + np.abs(s[:, 2] + F(.014)) * F(.9)) - F(.006), F(.0122) - np.minimum(m, une(cu, m, .035))), .001); P.mas(hb, CHAL, .002)
    P.mas(np.maximum(np.abs(np.sqrt(np.maximum((largo(s - (CODO + (MUNECA - CODO) * F(.86))) ** 2 - ((s - (CODO + (MUNECA - CODO) * F(.86))) @ ((MUNECA - CODO) / np.linalg.norm(MUNECA - CODO)).astype(F)) ** 2), 0)) - F(.0385)) - F(.0030), np.abs(t - F(1.86)) - F(.045)), CORREA, .002)
    # cuello alto
    P.mas(np.maximum(np.abs(capsula(p, (0, 1.440, -.030), (0, 1.60, -.022), .0760, .0700)) - F(.0050), np.maximum(F(1.460) - y, y - F(1.530) + z * F(.20))), UNIF, .008)
    # codera
    P.mas(cruza(elip(s, tuple(CODO + v3(.018, .012, -.036)), (.0360, .0480, .0280)), -m - F(.0020), .003), PLAST, .003)
    # chaleco
    fr, at, ci, ti = _chaleco(p)
    P.mas(ti, CHAL, .003); P.mas(ci, CHAL, .003); P.mas(fr, PLACA, .003); P.mas(at, PLACA, .003)
    # cintas cosidas a lo ancho del chaleco
    k = np.clip(np.round((y - F(1.200)) / F(.0300)), -2, 5); r = np.abs(y - F(1.200) - k * F(.0300))
    P.menos(np.maximum(np.abs(r - F(.0105)) - F(.0012), np.minimum(np.abs(fr), np.minimum(np.abs(at), np.abs(ci))) - F(.0030)), .0012)
    # tres portacargadores, radio, bolsillo y botiquín
    for cx in (-.0800, .0, .0800):
        c = caja(p, (cx, 1.1560, .1480 - abs(cx) * .16), (.0350, .0640, .0190), .0070)
        P.mas(c, CHAL, .003); P.mas(caja(p, (cx, 1.2060, .1520 - abs(cx) * .16), (.0360, .0220, .0200), .0060), PLACA, .001)
        P.mas(caja(p, (cx, 1.1760, .1730 - abs(cx) * .16), (.0090, .0160, .0020), .0016), CORREA)
    P.mas(caja(p, (-.1000, 1.3560, .1300), (.0240, .0420, .0170), .0060), PLAST, .001); P.mas(capsula(p, (-.1120, 1.390, .128), (-.1220, 1.500, .110), .0044, .0030), PLAST)
    P.mas(caja(p, (.0520, 1.2700, .1420), (.0520, .0260, .0100), .0060), CHAL, .002)
    P.mas(caja(p, (.1720, 1.1900, .020), (.0220, .0480, .0420), .0100), CHAL, .003)
    # mochila corta con tapa
    P.mas(caja(p, (0, 1.2900, -.1760), (.1040, .1420, .0420), .0280) - gr * F(.012), CHAL, .004)
    P.mas(caja(p, (0, 1.2400, -.2200), (.0780, .0760, .0160), .0140) - gr * F(.008), PLACA, .003)
    for xx in (-.05, .05): P.mas(caja(p, (xx, 1.3300, -.2200), (.0080, .1000, .0030), .0020), CORREA, .001)
    # cinturón con dos bolsas
    ct = np.maximum(np.abs(b - F(.0200)) - F(.0070), np.abs(y - F(1.0050)) - F(.0230)); P.mas(ct, CORREA, .002)
    P.mas(caja(p, (0, 1.0050, .1330), (.0260, .0190, .0070), .0040), PLAST, .001)
    P.mas(caja(p, (-.1420, .9900, .0800), (.0320, .0480, .0260), .0100), CHAL, .003); P.mas(caja(p, (.1300, .9850, -.0900), (.0420, .0560, .0290), .0120), CHAL, .003)
    return P.d, P.m


def eq_tronco(p):
    """Franja del pecho y de la espalda y hombreras: lo que se ve de lejos."""
    s = espejo(p); y, z = p[:, 1], p[:, 2]
    fr, at, _, _ = _chaleco(p)
    a = np.maximum(np.abs(fr - F(.0030)) - F(.0034), np.maximum(np.maximum(np.abs(y - F(1.3180)) - F(.0230), np.abs(p[:, 0] - F(.022)) - F(.0880)), F(.09) - z))
    mo = np.maximum(np.maximum(np.abs(caja(p, (0, 1.2900, -.1760), (.1040, .1420, .0420), .0280) - F(.0050)) - F(.0034), np.abs(y - F(1.3850)) - F(.0230)), z + F(.150))
    t = _brazo_t(s); m = _manga(p, s, t)[0]
    h = np.maximum(np.abs(m - F(.0040)) - F(.0030), np.abs(t - F(.50)) - F(.135))                              # brazalete
    h = np.minimum(h, np.maximum(np.maximum(np.abs(m - F(.0062)) - F(.0030), np.abs(np.abs(t - F(.50)) - F(.120)) - F(.014)), F(.16) - s[:, 0]))
    h = np.maximum(h, F(.150) - s[:, 0])
    return np.minimum(np.minimum(a, mo), h), np.full(len(p), EQUIPO, np.int8)


def _guante(sg, dedos, pulgar):
    """Mano enguantada, ya cerrada para sostener el rifle. Mismo marco que la mano del zombi."""
    ex = v3(sg, 1, 1); co, mu = CODO * ex, MUNECA * ex
    a = (mu - co) / np.linalg.norm(mu - co); w = v3(0, 0, 1) - a * a[2]; w = w / np.linalg.norm(w); n = np.cross(a, w) * F(sg)
    if n[0] * sg > 0: n = -n
    a, w, n = a.astype(F), w.astype(F), n.astype(F)
    pt = lambda A, W, N: mu + a * F(A) + w * F(W) + n * F(N)

    def f(p):
        P = Pieza(len(p))
        q = np.stack([(p - mu) @ w, (p - mu) @ n, (p - mu) @ a], -1)
        d = capsula(p, tuple(co + (mu - co) * F(.72)), tuple(mu), .0330, .0290)
        d = une(d, caja(q, (0, 0, .046), (.0430, .0160, .0400), .0140), .016)
        d = une(d, elip(q, (.028, .012, .030), (.0190, .0170, .0300)), .012)
        for w0, l, c1, c2, c3 in dedos:
            pts = [(w0, 0, .080)]; an = 0.0
            for lg, c in ((l * .44, c1), (l * .32, c2), (l * .26, c3)):
                an += c; o = pts[-1]; pts.append((o[0], o[1] + np.sin(an) * lg, o[2] + np.cos(an) * lg))
            d = une(d, cadena(p, [tuple(float(v) for v in pt(k[2], k[0], k[1])) for k in pts], [.0112, .0106, .0098, .0086], .004), .004)
        d = une(d, cadena(p, [tuple(float(v) for v in pt(*k)) for k in pulgar], [.0150, .0124, .0110, .0092], .004), .010)
        P.mas(d - (fbm(p, 60, 2) - F(.5)) * F(.003), GUAN)
        P.mas(caja(q, (.002, -.0165, .052), (.0330, .0050, .0230), .0040), PLAST, .003)                       # protección de nudillos
        P.mas(np.maximum(np.abs(np.sqrt(q[:, 0] ** 2 + q[:, 1] ** 2) - F(.0330)) - F(.0024), np.abs(q[:, 2] + F(.012)) - F(.0100)), CORREA, .001)
        P.m = np.where((P.m == GUAN) & (q[:, 1] > .0135) & (q[:, 2] > .01), np.int8(PALMA), P.m)
        return P.d, P.m
    return f


DED = [(-.0330, .080, 1.35, 1.35, .70), (-.0110, .092, 1.30, 1.35, .70), (.0110, .098, 1.25, 1.30, .70), (.0330, .092, .55, .75, .40)]
DEI = [(-.0330, .080, .95, .95, .55), (-.0110, .092, .90, .95, .55), (.0110, .098, .90, .90, .55), (.0330, .092, .85, .90, .55)]
mano_d = _guante(1, DED, [(.020, .032, .008), (.050, .052, .030), (.064, .044, .056), (.068, .024, .070)])
mano_i = _guante(-1, DEI, [(.020, .032, .008), (.048, .062, .022), (.066, .070, .042), (.082, .066, .058)])


def pantalon(p):
    s = espejo(p); X, y, z = p[:, 0], p[:, 1], p[:, 2]
    P = Pieza(len(p))
    gr = fbm(p * v3(1, .7, 1), 15, 3) - F(.5)
    pe = elip(p, (0, .955, -.006), (.1600, .1250, .1150))
    m = capsula(s, (.086, .930, -.004), RODILLA, .0960, .0700); c = capsula(s, RODILLA, TOBILLO + v3(0, .03, 0), .0680, .0560)
    c = une(c, elip(s, (.114, .360, -.034), (.0560, .1100, .0560)), .03)
    d = une(m, c, .025); an = np.arctan2(s[:, 2], s[:, 0] - F(.112))
    kn = np.exp(-((y - .575) / .06) ** 2); ab = np.exp(-((y - .220) / .060) ** 2); ig = np.exp(-((y - .860) / .070) ** 2)
    d = d - np.sin(y * 120 + 2.1 * np.sin(an + y * 9) + 6 * fbm(p, 12, 2)) * F(.0066) * (kn * F(.9) + ab * F(1.25) + ig * F(.7) + F(.12)) - np.sin(an * 3 + y * 16 + 6 * fbm(p, 9, 2)) * F(.0046) * (1 - kn) * (1 - ab) - gr * F(.018)
    d = une(d, pe - gr * F(.012), .040); d = np.maximum(d, F(.150) - y)
    P.mas(d, UNIF)
    # bolsillos de los muslos
    b = caja(s, (.186, .700, .004), (.0170, .0750, .0560), .0120) - gr * F(.008); P.mas(b, UNIF, .006); P.mas(caja(s, (.196, .756, .004), (.0110, .0180, .0580), .0060), UNIF, .002)
    # funda en el muslo derecho y correas
    h = caja(p, (.2020, .780, .020), (.0190, .0800, .0360), .0100); P.mas(h, PLAST, .002)
    P.mas(cadena(p, [(.2040, .850, .010), (.2060, .900, -.012)], [.0150, .0140], .004), PLAST, .002)
    for yy in (.830, .715): P.mas(np.maximum(np.maximum(np.abs(capsula(p, (.086, .930, -.004), RODILLA, .1060, .0800)) - F(.0040), np.abs(y - F(yy)) - F(.0110)), -X), CORREA, .001)
    # rodilleras
    e = elip(s, (.114, .512, .034), (.0640, .0860, .0560))
    P.mas(cruza(cruza(np.abs(e) - F(.0070), F(.030) - z, .006), F(-.010) - e, .002), PLAST, .003)
    for yy in (.555, .470): P.mas(np.maximum(np.abs(capsula(s, (.100, .70, .004), (.114, .36, .000), .0800, .0755)) - F(.0036), np.abs(y - F(yy)) - F(.0090)), CORREA, .001)
    return P.d, P.m


def eq_rodillas(p):
    s = espejo(p); e = elip(s, (.114, .512, .034), (.0690, .0910, .0610))
    d = cruza(np.abs(e) - F(.0040), F(.062) - p[:, 2], .003)
    return np.maximum(d, np.abs(p[:, 1] - F(.512)) - F(.0230)), np.full(len(p), EQUIPO, np.int8)


def _bota(sg):
    def f(p):
        q = p * v3(sg, 1, 1); c, s = F(np.cos(.16)), F(np.sin(.16)); r = q - v3(.120, 0, -.030)
        r = np.stack([r[:, 0] * c - r[:, 2] * s, r[:, 1], r[:, 0] * s + r[:, 2] * c], -1); x, y, z = r[:, 0], r[:, 1], r[:, 2]
        P = Pieza(len(p))
        d = capsula(r, (0, .230, -.010), (0, .070, .000), .0560, .0480)
        d = une(d, elip(r, (.002, .054, .060), (.0460, .0430, .0920)), .035); d = une(d, elip(r, (.004, .046, .124), (.0450, .0360, .0480)), .020); d = une(d, elip(r, (0, .055, -.024), (.0410, .0500, .0420)), .020)
        d = np.maximum(np.maximum(d, F(.020) - y), y - F(.250)) - (fbm(p, 24, 3) - F(.5)) * F(.006)
        P.mas(d, BOTA)
        so = np.maximum(np.sqrt((np.maximum(np.abs(z - F(.055)) - F(.075), 0)) ** 2 + x ** 2) - F(.0500), np.abs(y - F(.0140)) - F(.0140))
        P.mas(so, SUELA, .0020)
        k = np.abs((z / F(.018)) % 1 - F(.5)) * F(.018); P.menos(np.maximum(np.maximum(k - F(.0030), y - F(.0100)), F(.040) - np.abs(x)), .001)
        P.mas(elip(r, (.004, .044, .140), (.0420, .0300, .0360)), PALMA, .003)
        P.mas(np.maximum(np.abs(capsula(r, (0, .230, -.010), (0, .070, .000), .0600, .0520)) - F(.0030), np.abs(y - F(.205)) - F(.0100)), CORREA, .001)
        for i in range(6):
            yy = .092 + i * .017; zz = .096 - i * .0100
            P.mas(capsula(r, (-.022, yy, zz - .012), (.022, yy + .006 * (-1) ** i, zz - .012), .0028), CORREA, .001)
        return P.d, P.m
    return f


# ------------------------------------------------------------------ rifle: el mismo del juego, en una sola pieza sencilla
ESC, AR = F(1.0), v3(0, 1.300, .250)
_W = [(R.cajon, PLAST), (R.pistolete, PLAST), (R.culata, PLAST), (R.guardamanos_macizo, PALMA), (R.canon, METAL), (R._cargador, PALMA)]


def arma(p):
    q = (p - AR) / ESC + v3(0, -.074, .120)                                                # el hueso queda entre las dos manos
    P = Pieza(len(p))
    for f, m in _W:
        r = f(q); d = r[0] if isinstance(r, tuple) else r
        P.mas(d - F(.0010), m)
    P.mas(cilindro(q, (0, 0, .075), (0, 0, .160), .0180, .0014), PLAST); P.menos(cilindro(q, (0, 0, .150), (0, 0, .18), .0140), .001); P.mas(cilindro(q, (0, 0, .150), (0, 0, .153), .0150), LENTE)
    P.mas(caja(q, (0, -.016, .116), (.010, .010, .022), .002), PLAST, .002)
    return P.d, P.m


# ------------------------------------------------------------------ relieve y color
def alto(p, m, z):
    h = np.zeros(len(p), F)
    for mt, a in ((UNIF, .0022), (PASA, .0016), (CHAL, .0014), (PLACA, .0010), (GUAN, .0012)):
        i = m == mt
        if i.any(): h[i] = (fbm(p[i] * v3(1, .7, 1), 80, 3) - .5) * a + (fbm(p[i], 280, 2) - .5) * .0005
    for mt, a in ((BOTA, .0009), (PLAST, .00025), (CASCO, .0003), (EQUIPO, .0004), (SUELA, .0008), (CORREA, .0006)):
        i = m == mt
        if i.any(): h[i] = (fbm(p[i], 360, 2) - .5) * a
    return h


def tono(p, m, conv, oc, z):
    n = len(p); X, y, zz = p[:, 0], p[:, 1], p[:, 2]
    col, rug, met = np.zeros((n, 3), F), np.zeros(n, F), np.zeros(n, F)
    g1, g2, g3 = fbm(p, 11, 3), fbm(p, 60, 4), fbm(p, 420, 3)
    mz = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    def pon(mat, c, r, k=0.0, v=.5):
        i = m == mat; col[i] = (v3(*c)[None] * (1 - v / 2 + v * g3)[:, None] * (.80 + .40 * g2)[:, None])[i]; rug[i] = r; met[i] = k; return i
    gasta = np.clip((conv + (g2 - .5) * .5 - .22) * 1.8, 0, 1)
    # tela lisa con manchas suaves de tono (no es un camuflaje de ningún ejército)
    q = p + v3(.012, .010, .012) * (np.stack([fbm(p + v3(k, 0, 0), 46, 2) for k in (0, 3, 7)], -1) - .5) * 2
    f1, f2, f3 = fbm(q * v3(1, 1.9, 1), 13, 2), fbm(q * v3(1, 1.7, 1) + v3(5, 0, 0), 17, 2), fbm(q * v3(1, 2.4, 1) + v3(0, 7, 0), 26, 2)
    c = mz(v3(.205, .205, .190), v3(.098, .112, .116), paso_s(f1, .490, .515)); c = mz(c, v3(.130, .118, .092), paso_s(f2, .545, .570)); c = mz(c, v3(.042, .048, .052), paso_s(f3, .625, .650))
    c = c * (.80 + .40 * g3)[:, None]; c = mz(c, c * 1.0 + v3(.050, .048, .042), gasta * .7); c = mz(c, v3(.120, .095, .065), paso_s(-y, -.55, -.12) * (.15 + .7 * g1))
    i = m == UNIF; col[i] = c[i]; rug[i] = .92
    i = pon(CHAL, (.068, .080, .070), .88); col[i] += (v3(.060, .058, .050) * (gasta * .6)[:, None])[i]
    i = pon(PLACA, (.100, .115, .098), .84); col[i] += (v3(.070, .066, .055) * (gasta * .6)[:, None])[i]
    pon(PASA, (.040, .042, .045), .93)
    i = pon(CASCO, (.115, .130, .110), .62, 0, .3); col[i] += (v3(.10, .098, .088) * (gasta * .8)[:, None])[i]
    pon(LENTE, (.16, .085, .020), .10, .75, 0)
    i = pon(EQUIPO, (.84, .84, .83), .80, 0, .22); col[i] *= (1 - .30 * np.clip((g2 - .56) * 5, 0, 1))[i][:, None]
    i = pon(GUAN, (.085, .078, .062), .84); col[i] += (v3(.05, .046, .036) * (gasta * .8)[:, None])[i]; pon(PALMA, (.040, .038, .034), .74); i = pon(BOTA, (.060, .048, .036), .74); col[i] = mz(col, v3(.120, .098, .070), (g1 - .35) * 2 * paso_s(-y, -.16, -.02))[i]
    pon(SUELA, (.018, .018, .018), .88); pon(CORREA, (.034, .037, .034), .86); i = pon(METAL, (.17, .172, .18), .38, .9); i = pon(PLAST, (.026, .027, .029), .46); col[i] += (v3(.075, .075, .072) * (gasta * .7)[:, None])[i]
    mu = np.clip((.55 - oc) * 1.4, 0, 1)
    return col * (1 - .35 * mu)[:, None], np.clip(rug, .06, 1), met


def pesos(nombre, p):
    N = [h[0] for h in HUESOS]; W = np.zeros((len(p), len(N)), F)
    on = lambda h, w: W.__setitem__((slice(None), N.index(h)), W[:, N.index(h)] + w)
    X, y, z = p[:, 0], p[:, 1], p[:, 2]; s = np.abs(X); q = np.stack([s, y, z], -1)
    tr = paso_s(y, .985, 1.090); te = paso_s(y, 1.120, 1.230)
    if nombre == 'arma': on('arma', 1)
    elif nombre == 'eq_casco': on('cabeza', 1)
    elif nombre == 'cabeza':
        cu = paso_s(y, 1.455, 1.520); ca = paso_s(y + z * .35, 1.530, 1.600)
        on('cabeza', ca); on('cuello', cu * (1 - ca)); on('pecho', (1 - cu) * (1 - ca))
    elif nombre in ('tronco', 'eq_tronco', 'mano_d', 'mano_i'):
        t = _brazo_t(q); ej = v3(.86, -.51, 0); eje = np.minimum(capsula(q, HOMBRO, CODO, 0.0), capsula(q, CODO, MUNECA, 0.0))
        if nombre == 'tronco':
            br = paso_s((q - HOMBRO) @ ej, -.055, .060) * paso_s(s, .130, .190) * (1 - paso_s(eje, .076, .125))
            fr, at, ci, ti = _chaleco(p); rig = np.minimum(np.minimum(fr, at), np.minimum(ti, np.minimum(caja(p, (0, 1.29, -.18), (.12, .15, .06), .02), caja(p, (0, 1.24, .15), (.13, .16, .05), .02))))
            du = np.clip(1 - rig / .006, 0, 1); br = br * (1 - du); te = np.where(y > 1.09, te + (1 - te) * du, te)      # el chaleco va rígido con el pecho
        elif nombre == 'eq_tronco': br = np.where(s > .150, 1.0, 0); te = np.ones(len(p), F); tr = te
        else: br = np.ones(len(p), F)
        co = paso_s(t, .84, 1.16); mu = paso_s(t, 1.88, 2.06) if nombre[:4] == 'mano' else 0 * t
        for sg, l in ((1, 'D'), (-1, 'I')):
            k = br * (X * sg > 0); on('brazo' + l, k * (1 - co)); on('antebrazo' + l, k * co * (1 - mu)); on('mano' + l, k * co * mu)
        on('pelvis', (1 - br) * (1 - tr)); on('vientre', (1 - br) * tr * (1 - te)); on('pecho', (1 - br) * tr * te)
    else:
        mu = 1 - paso_s(y + np.maximum(.05 - s, 0) * .9, .845, .985); ro = 1 - paso_s(y, .440, .590); dr = paso_s(X, -.022, .022)
        if nombre == 'eq_rodillas': mu, ro = np.ones(len(p), F), np.full(len(p), .5, F)
        ta = np.where(y < .15, 1, 1 - paso_s(y, .11, .19)) if nombre[:4] == 'bota' else 0 * y
        for l, k in (('D', dr), ('I', 1 - dr)): on('muslo' + l, mu * k * (1 - ro)); on('pierna' + l, mu * k * ro * (1 - ta)); on('pie' + l, mu * k * ro * ta)
        on('pelvis', 1 - mu)
    return W / np.maximum(W.sum(1), 1e-6)[:, None]


PARTES = [
    Pz('cabeza', cabeza, (-.112, 1.395, -.142), (.112, 1.822, .132), 2600, atlas='zombi', paso=.0011),
    Pz('eq_casco', eq_casco, (-.110, 1.722, -.144), (.110, 1.828, .120), 420, atlas='zombi', paso=.0009, mejora='equipo'),
    Pz('tronco', tronco, (-.560, .930, -.246), (.560, 1.540, .186), 4600, atlas='zombi', paso=.0017),
    Pz('eq_tronco', eq_tronco, (-.300, 1.280, -.232), (.300, 1.530, .145), 760, atlas='zombi', paso=.0013, mejora='equipo'),
    Pz('mano_d', mano_d, (.400, .800, -.110), (.700, 1.120, .130), 900, atlas='zombi', paso=.0011),
    Pz('mano_i', mano_i, (-.700, .800, -.110), (-.400, 1.120, .130), 900, atlas='zombi', paso=.0011),
    Pz('pantalon', pantalon, (-.232, .130, -.150), (.232, 1.110, .150), 2600, atlas='zombi', paso=.0017),
    Pz('eq_rodillas', eq_rodillas, (-.190, .480, .050), (.190, .545, .102), 160, atlas='zombi', paso=.0012, mejora='equipo'),
    Pz('bota_d', _bota(1), (.050, -.004, -.115), (.225, .262, .175), 560, atlas='zombi', paso=.0014),
    Pz('bota_i', _bota(-1), (-.225, -.004, -.115), (-.050, .262, .175), 560, atlas='zombi', paso=.0014),
    Pz('arma', arma, (-.030, 1.175, -.105), (.030, 1.410, .770), 1700, atlas='zombi', paso=.0011),
]
DETALLE = {'cabeza': 1.5, 'eq_casco': .9, 'tronco': 1.0, 'eq_tronco': .8, 'mano_d': 1.0, 'mano_i': 1.0, 'pantalon': .75, 'eq_rodillas': .7, 'bota_d': .7, 'bota_i': .7, 'arma': 1.1}
T0 = [z.nombre for z in PARTES if z.nombre != 'arma']
VISTAS = [((0, 1.25, 3.2), (0, .92, 0), 38, 460, 900, T0), ((-2.2, 1.45, -2.2), (0, .92, 0), 38, 460, 900, T0), ((.30, 1.70, .80), (0, 1.58, .02), 40, 560, 560, T0), ((.9, 1.35, .30), (0, 1.29, .33), 46, 340, 340, ['arma']), ((.95, 1.10, .55), (.56, .95, .0), 30, 340, 340, ['mano_d', 'tronco'])]
