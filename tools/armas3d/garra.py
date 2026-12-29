"""Brazo y mano del zombi vistos en primera persona (Infección). Es el derecho; el izquierdo es su espejo.

x derecha, y arriba (dorso de la mano), z hacia los dedos; la muñeca está en el origen. Metros. Diseño propio.
La pulsera de cuarentena va aparte: solo la lleva una mano, para que no se vean iguales.
"""
from comun import *
from zombi import PIEL, OJO, DIENTE, BOCA, CARNE, FRANELA, CAMISETA, UNA, elip, paso_s

CINTA, HUESO_Z = 28, 29
COL = np.zeros((30, 3), F)
COL[16:] = [(.36, .37, .27), (.05, .045, .04), (.75, .74, .62), (.62, .54, .36), (.06, .015, .012), (.26, .03, .025), (.27, .085, .06), (.30, .29, .26), (.075, .095, .135), (.085, .06, .042), (.03, .03, .03), (.12, .09, .06), (.70, .48, .04), (.60, .54, .38)]

# ------------------------------------------------------------------ dedos: nudillo, apertura, doblez de cada falange, largos y radios
#            nudillo                 abre   dobleces (rad)       falanges               radios: nudillo, medio, punta
DEDOS = [((-.0300, .0040, .0900), -.20, (.16, -.40, -.46), (.050, .032, .0240), (.0088, .0076, .0061)),   # índice
         ((-.0095, .0072, .0955), -.05, (.24, -.34, -.50), (.055, .036, .0250), (.0091, .0078, .0063)),   # medio
         ((.0115, .0052, .0900), .08, (.06, -.46, -.40), (.051, .034, .0245), (.0086, .0074, .0060)),     # anular
         ((.0300, -.0010, .0805), .27, (.14, -.48, -.36), (.041, .026, .0215), (.0077, .0066, .0054))]    # meñique
CIERRA = (-.42, -.38, -.30)                                  # cuánto se doblan más al arañar


def cadena_dedo(k, cierre=0.0):
    """Puntos y marcos (eje, dorso, costado) de cada falange."""
    b, ab, do, lg, _ = DEDOS[k]
    P, M, an = [np.array(b, float)], [], 0.0
    ab = ab * (1 - .45 * cierre)
    for i in range(3):
        an += do[i] + cierre * CIERRA[i]
        d = np.array([np.sin(ab) * np.cos(an), np.sin(an), np.cos(ab) * np.cos(an)])
        u = np.array([-np.sin(ab) * np.sin(an), np.cos(an), -np.cos(ab) * np.sin(an)])
        P.append(P[-1] + d * lg[i]); M.append((d, u, np.cross(u, d)))
    return P, M


def cadena_pulgar(cierre=0.0):
    P = [np.array(p, float) for p in ((-.0190, -.0050, .0100), (-.0430, -.0090, .0400), (-.0620, -.0060, .0680), (-.0700, -.0150, .0935))]
    u = np.array([-.55, .80, -.20]); M = []
    if cierre:                                               # gira hacia la palma sobre su base
        a = .38 * cierre; e = np.array([.35, .10, .93]); e /= np.linalg.norm(e)
        def gira(v): return v * np.cos(a) + np.cross(e, v) * np.sin(a) + e * (e @ v) * (1 - np.cos(a))
        P = [P[0]] + [P[0] + gira(p - P[0]) for p in P[1:]]; u = gira(u)
    for i in range(3):
        d = P[i + 1] - P[i]; d /= np.linalg.norm(d); w = np.cross(u, d); w /= np.linalg.norm(w); M.append((d, np.cross(d, w), w))
    return P, M


def _marco(p, o, m):
    d, u, w = m; q = p - v3(*o)
    return np.stack([q @ v3(*w), q @ v3(*u), q @ v3(*d)], -1)


def _falanges(p, P, M, r, rot=(0, 0, 0)):
    """Dedo huesudo: huesos delgados, nudillos marcados, yema blanda y dorso más plano."""
    r0, r1, r2 = r; d = None
    ra = [(r0, r1 * .94), (r1 * .95, r2 * 1.06), (r2 * 1.02, r2 * .86)]
    for i in range(3):
        q = _marco(p, P[i], M[i]); L = float(np.linalg.norm(P[i + 1] - P[i]))
        q = q * v3(1.0, 1.05, 1)
        c = capsula(q, (0, 0, 0), (0, 0, L - (.004 if i == 2 else 0)), ra[i][0], ra[i][1])
        cint = np.exp(-((q[:, 2] / F(L) - F(.52)) / F(.24)) ** 2) * F((.0014, .0010, 0)[i])         # más delgado entre nudillos
        c = c + cint
        d = c if d is None else une(d, c, .0035)
        if i:                                                                                          # nudillo, más alto por el dorso
            d = une(d, elip(q, (0, .0016, .0005), (ra[i][0] * 1.07, ra[i][0] * .98, ra[i][0] * 1.30)), .0050)
        if i < 2: d = une(d, elip(q, (0, -ra[i][0] * .40, L * .50), (ra[i][0] * .80, ra[i][0] * .72, L * .34)), .0040)
        else: d = une(d, elip(q, (0, -.0018, L * .60), (r2 * .92, r2 * .82, L * .40)), .0035)
    return d


def _una(p, P, M, r, largo_u, roto, giro):
    """Uña crecida, curva y partida en la punta."""
    q = _marco(p, P[3], M[2]); x, y, z = q[:, 0], q[:, 1], q[:, 2]
    an = F(r * .93); y0 = F(r * .60)
    c = y - (y0 - x * x * F(48) - np.maximum(z, 0) ** 2 * F(26) + z * F(-.10))                       # lomo de la uña
    fin = F(largo_u) + F(roto) * np.sin(x * F(900) + F(giro)) + x * F(roto * 130)
    pl = np.maximum(np.abs(c) - F(.00065) - F(.0003) * (z < 0), np.maximum(np.abs(x) - an * (1 - np.clip(z / F(largo_u), 0, 1) * F(.55)), np.maximum(z - fin, F(-.0100) - z)))
    return pl * F(.75) - F(.00025)


UNAS = [(.0085, .0010, .3), (.0110, .0016, 1.9), (.0040, .0014, 4.0), (.0095, .0008, 5.1), (.0095, .0012, 2.2)]


def _antebrazo(p):
    """Radio y cúbito que se marcan bajo la piel seca."""
    x, y, z = p[:, 0], p[:, 1], p[:, 2]; t = -z
    a = F(.0255) + F(.0150) * paso_s(t, .03, .26); b = F(.0172) + F(.0200) * paso_s(t, .02, .24)
    cx, cy = F(.004) * paso_s(t, .05, .25), -F(.006) * paso_s(t, .05, .25)
    e = np.sqrt(((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 + F(1e-9)); d = (e - 1) * np.minimum(a, b)
    d = cruza(d, z - F(.022), .030)
    d = une(d, capsula(p, (.0185, .0080, -.012), (.0200, .0120, -.300), .0082, .0125), .010)        # cúbito
    d = une(d, elip(p, (.0205, .0110, -.0130), (.0088, .0085, .0120)), .006)                         # cabeza del cúbito, la bolita de la muñeca
    d = une(d, capsula(p, (-.0170, .0050, -.008), (-.0185, .0100, -.300), .0086, .0130), .010)       # radio
    for x0, x1, f in ((-.006, -.010, 0), (.004, .003, 1), (.012, .012, 2)):                          # tendones
        d = une(d, cadena(p, [(x0, .0140, .004), (x1, .0205, -.070), (x1 * 1.2, .0270, -.170)], [.0021, .0026, .0040], .004), .0055)
    d = d + F(.0070) * paso_s(t, .150, .180)                                                           # cabe dentro de la manga
    return quita(d, capsula(p, (.0060, .0260, -.030), (.0020, .0400, -.200), .0085, .0090), .012)    # valle entre los dos huesos


HERIDA = (-.0100, .0290, -.0760)                             # tajo del antebrazo
RASPA = (.0140, .0165, .0560)                                # piel levantada en el dorso


def brazo(p):
    P = Pieza(len(p)); x, y, z = p[:, 0], p[:, 1], p[:, 2]
    fi = fbm(p, 150, 3) - F(.5); gr = fbm(p, 60, 3) - F(.5)
    d = _antebrazo(p)
    # carpo y palma
    d = une(d, elip(p, (0, .0005, .0080), (.0270, .0165, .0230)), .012)
    pa = elip(p, (0, -.0040, .0480), (.0400, .0145, .0500)); pa = une(pa, elip(p, (-.0220, -.0110, .0330), (.0175, .0140, .0290)), .012); pa = une(pa, elip(p, (.0250, -.0095, .0380), (.0140, .0125, .0320)), .012)
    d = une(d, pa, .012)
    # huesos del dorso, tendones y nudillos
    for (b, ab, _, _, r), xb in zip(DEDOS, (-.0130, -.0045, .0050, .0135)):
        d = une(d, capsula(p, (xb, .0050, .0080), (b[0], b[1] - .0010, b[2] - .002), .0078, r[0] * .98), .0065)
        d = une(d, cadena(p, [(xb * .45, .0148, .004), (xb * .8 + b[0] * .2, .0150, .032), (b[0], b[1] + r[0] * .93, b[2] - .006)], [.0018, .0017, .0019], .003), .0038)
    for i in range(3):                                                                                # se hunde entre hueso y hueso
        a, b = DEDOS[i][0], DEDOS[i + 1][0]; m = [(a[k] + b[k]) / 2 for k in range(3)]
        d = quita(d, capsula(p, (m[0] * .55, .0185, .030), (m[0], m[1] + .0130, m[2] - .008), .0045, .0060), .0075)
    # dedos
    for k in range(4):
        Pk, Mk = cadena_dedo(k); d = une(d, _falanges(p, Pk, Mk, DEDOS[k][4]), .0058)
        d = une(d, elip(_marco(p, Pk[0], Mk[0]), (0, .0014, -.0010), (DEDOS[k][4][0] * 1.08, DEDOS[k][4][0] * 1.10, .0118)), .0045)
    Pp, Mp = cadena_pulgar(); d = une(d, _falanges(p, Pp, Mp, (.0118, .0102, .0082)), .0100)
    d = une(d, capsula(p, (-.0300, -.0050, .0560), (-.0480, -.0085, .0420), .0045, .0040), .0120)    # piel entre pulgar e índice
    # venas: relieve que sigue la piel
    q = p + v3(1, 0, 0) * (fbm(p * v3(0, 0, 1), 60, 2) - F(.5))[:, None] * F(.007); q = q * v3(1, 0, 1); ar = paso_s(y, .002, .010)
    for c in ([(.0170, .012), (.0085, .034), (.0025, .058), (.0010, .078)], [(.0085, .034), (.0185, .052), (.0205, .072)], [(-.0150, .004), (-.0150, .030), (-.0200, .052), (-.0190, .078)], [(.0170, .012), (.0130, -.030), (.0070, -.060), (.0120, -.110), (.0060, -.170)], [(-.0150, .004), (-.0200, -.030)]):
        e = cadena(q, [(u, 0, w) for u, w in c], [0.0] * len(c), 0); d = d - F(.0011) * np.exp(-(e / F(.0017)) ** 2) * ar
    d = d - gr * F(.0022) - fi * F(.0010)
    P.mas(d, PIEL)
    # tajo: bordes levantados y músculo en hebras
    q = p - v3(*HERIDA); an = q[:, 0] * F(.86) + q[:, 2] * F(.50)
    h = np.sqrt((an / F(.0105)) ** 2 + ((q[:, 2] - q[:, 0] * F(.3)) / F(.0360)) ** 2 + (q[:, 1] / F(.018)) ** 2 + F(1e-9)); h = (h - 1) * F(.0105) + fi * F(.0110) + gr * F(.006)
    P.d = P.d - F(.0016) * np.exp(-(np.maximum(h, 0) / F(.0028)) ** 2)
    P.menos(h, .0018)
    fo = _antebrazo(p) + F(.0046); fib = np.abs(np.sin(an * F(1750) + gr * 6 + q[:, 2] * 30)) * F(.0016)
    P.mas(np.maximum(fo - fib, h - F(.0035)), CARNE)
    P.mas(np.maximum(capsula(p, (-.0165, .0110, -.040), (-.0135, .0160, -.115), .0056, .0062), h - F(.0030)), HUESO_Z, .0008)
    # piel raspada sobre los nudillos y la falange del índice en el hueso
    q = p - v3(*RASPA); h = elip(q, (0, 0, 0), (.0085, .0075, .0170)) + fi * F(.0060) + gr * F(.0050); P.menos(np.maximum(h, F(-.0014) - d), .0008, CARNE)
    Pk, Mk = cadena_dedo(1); q = _marco(p, Pk[1], Mk[1]); h = elip(q, (.0015, .0085, .0030), (.0068, .0060, .0100)) + fi * F(.0060)
    P.menos(h, .0010, CARNE); P.mas(np.maximum(elip(q, (0, .0010, .0010), (.0062, .0066, .0110)), h - F(.0016)), HUESO_Z, .0010)
    Pk, Mk = cadena_dedo(3); q = _marco(p, Pk[0], Mk[0]); h = elip(q, (.0060, .0050, .0170), (.0060, .0050, .0110)) + fi * F(.0060); P.menos(np.maximum(h, F(-.0018) - d), .0008, CARNE)
    # uñas
    U = None
    for k in range(5):
        Pk, Mk = cadena_dedo(k) if k < 4 else (Pp, Mp); u = _una(p, Pk, Mk, DEDOS[k][4][2] if k < 4 else .0082, *UNAS[k]); U = u if U is None else np.minimum(U, u)
    P.mas(U, UNA, .0006)
    return P.d, P.m


def _manga_d(p):
    """Franela suelta y rota a medio antebrazo, con hilos."""
    x, y, z = p[:, 0], p[:, 1], p[:, 2]; t = -z; an = np.arctan2(y, x)
    a = F(.0465) + F(.0130) * paso_s(t, .10, .30); b = F(.0435) + F(.0140) * paso_s(t, .10, .30)
    d = (np.sqrt((x / a) ** 2 + (y / b) ** 2 + F(1e-9)) - 1) * np.minimum(a, b)
    o = np.sin(t * 150 + 2.4 * np.sin(an * 2 + t * 30) + 7 * fbm(p, 24, 2)); o = o * F(1.35) / (np.abs(o) + F(.35))
    return d - o * F(.0026) - np.sin(an * 4 + t * 26 + 6 * fbm(p, 18, 2)) * F(.0030) - (fbm(p, 30, 3) - F(.5)) * F(.0130), an, t


def manga(p):
    P = Pieza(len(p)); d, an, t = _manga_d(p)
    bo = F(.128) + F(.012) * np.sin(an * 2 + .6) + (fbm(np.stack([np.cos(an), np.sin(an), 0 * an], -1).astype(F), 5.5, 3) - F(.5)) * F(.075)
    lam = np.maximum(np.abs(d) - F(.0017), (bo - t) * F(.62))
    lam = une(lam, np.maximum(d, (bo + F(.020) - t) * F(.62)), .004)                                   # más adentro va macizo: ahí no se ve
    P.mas(lam, FRANELA)
    for k in range(6):                                                                                 # hilos sueltos en el borde
        a0 = .35 + k * .47; r = np.array([np.cos(a0) * .0470, np.sin(a0) * .0440]); z0 = -.140 - .010 * np.sin(k * 2.7)
        P.mas(cadena(p, [(r[0], r[1], z0), (r[0] * 1.02 + .003 * np.sin(k * 5), r[1] * 1.0, z0 + .014), (r[0] * .96 + .006 * np.sin(k * 3.1), r[1] * .93, z0 + .020 + .010 * abs(np.sin(k * 1.9)))], [.0010, .0008, .0006], .0005), FRANELA)
    return P.d, P.m


def pulsera(p):
    """Pulsera de cuarentena: amarilla con franjas, sucia y suelta."""
    c, s = np.cos(.16), np.sin(.16); q = p - v3(0, .0010, -.0330); q = np.stack([q[:, 0], q[:, 1] * F(c) - q[:, 2] * F(s), q[:, 1] * F(s) + q[:, 2] * F(c)], -1)
    x, y, z = q[:, 0], q[:, 1], q[:, 2]; an = np.arctan2(y, x)
    d = (np.sqrt((x / F(.0318)) ** 2 + (y / F(.0255)) ** 2 + F(1e-9)) - 1) * F(.0255) - F(.0008) * np.sin(an * 5 + z * 90)
    b = np.maximum(np.abs(d) - F(.0008), np.abs(z + F(.0015) * np.sin(an * 3)) - F(.0085)) - F(.0003)
    P = Pieza(len(p)); P.mas(b, CINTA)
    P.mas(cilindro(q, (.012, .0225, 0), (.0125, .0262, 0), .0042, .0008), CAMISETA)                  # broche
    return P.d, P.m


# ------------------------------------------------------------------ relieve y color
def alto(p, m, z):
    h = np.zeros(len(p), F); i = m == PIEL
    if i.any():
        q = p[i]; r = (fbm(q, 900, 3) - .5) * .00022 + (fbm(q, 2600, 2) - .5) * .00010
        r = r - .00034 * np.clip(1 - np.abs(fbm(q * v3(1, 1, .7), 260, 3) - .5) * 22, 0, 1)              # piel seca, en rombos
        r = r - .00055 * np.clip(1 - np.abs(fbm(q * v3(.6, .6, 2.2), 130, 3) - .5) * 26, 0, 1)           # arrugas de lado a lado
        for k in range(5):                                                                              # pliegues de los nudillos
            Pk, Mk = cadena_dedo(k) if k < 4 else cadena_pulgar()
            for j in (1, 2):
                g = _marco(q, Pk[j], Mk[j]); w = np.exp(-(g[:, 2] / .0060) ** 2 - (g[:, 0] / .0085) ** 2) * (np.abs(g[:, 1]) < .014) * paso_s(g[:, 1], .000, .004)
                r = r - .00062 * w * np.clip(np.abs(np.sin(g[:, 2] * 1250 + 2.2 * np.sin(g[:, 0] * 420 + k)) ) ** .5 * -1 + 1.0, 0, 1) * 1.6
        h[i] = r
    i = m == CARNE
    if i.any(): h[i] = (fbm(p[i] * v3(1.6, 1, .35), 700, 3) - .5) * .0011
    i = m == UNA
    if i.any(): h[i] = (fbm(p[i] * v3(1, 1, .12), 1500, 2) - .5) * .00022 + (fbm(p[i], 500, 2) - .5) * .00020
    i = m == HUESO_Z
    if i.any(): h[i] = (fbm(p[i], 900, 3) - .5) * .00030
    i = m == FRANELA
    if i.any(): h[i] = (fbm(p[i], 200, 3) - .5) * .0010 + (fbm(p[i], 900, 2) - .5) * .00025
    i = m == CINTA
    if i.any(): h[i] = (fbm(p[i], 500, 3) - .5) * .00020
    return h


SANGRE = np.array([.170, .012, .009], F)


def tono(p, m, conv, oc, z, var=''):
    n = len(p); X, Y, Z = p[:, 0], p[:, 1], p[:, 2]
    col, rug, met = np.zeros((n, 3), F), np.zeros(n, F), np.zeros(n, F)
    g0, g1, g2, g3 = fbm(p, 22, 3), fbm(p + v3(.3, 0, 0), 48, 3), fbm(p, 170, 4), fbm(p, 1100, 3)
    mz = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    i = m == PIEL
    c = mz(v3(.262, .250, .165), v3(.150, .168, .112), (g0 - .36) * 3.0)
    c = mz(c, v3(.330, .285, .185), np.clip(conv * 1.1 - .10, 0, .75) + (g1 - .62) * 1.6)               # hueso pegado a la piel
    c = mz(c, v3(.150, .078, .088), (g1 - .52) * 4.2 * (g2 > .30))                                        # morados
    c = mz(c, v3(.082, .098, .070), np.clip((.44 - g1) * 3.2, 0, .6))
    c = mz(c, v3(.070, .092, .098), np.clip(1 - np.abs(fbm(p, 85, 3) - .5) * 30, 0, 1) * .42 * (g0 > .40)) # venas
    c = c * (.74 + .52 * g3)[:, None] * (.86 + .28 * g2)[:, None]
    # puntas negras, mugre en los pliegues y sangre seca
    pu = np.zeros(n, F)
    for k in range(5):
        Pk, Mk = cadena_dedo(k) if k < 4 else cadena_pulgar(); g = _marco(p, Pk[2], Mk[2]); L = float(np.linalg.norm(Pk[3] - Pk[2]))
        pu = np.maximum(pu, paso_s(g[:, 2], -.004, L) * (largo(p - v3(*((Pk[2] + Pk[3]) / 2))) < .024))
    c = mz(c, v3(.050, .036, .030), pu * (.55 + .7 * (g2 - .3)))
    mu = np.clip((.80 - oc) * 1.5, 0, 1); c = mz(c, v3(.052, .040, .028), mu * (.35 + .6 * g2))
    q = p - v3(*HERIDA); h1 = np.exp(-((q[:, 0] / .022) ** 2 + (q[:, 2] / .050) ** 2)) * (Y > 0); q = p - v3(*RASPA); h2 = np.exp(-(largo(q) / .017) ** 2)
    s = np.clip((h1 * 1.25 + h2 * .95 + pu * .85 + (g1 - .5) * .9 + (g2 - .5) * 1.5 - .66) * 3.4, 0, 1)
    for a, b, an in (((-.012, .026, -.050), (.004, .018, .012), .0036), ((-.004, .030, -.050), (.014, .020, -.004), .0024)):   # corre hacia la mano
        s = np.maximum(s, np.clip(1 - capsula(p + v3(1, 0, 0) * (g1 - .5)[:, None] * F(.022), a, b, 0.0) / an, 0, 1) * (g2 > .34) * .9)
    c = mz(c, SANGRE * (.50 + .8 * g3)[:, None], s * .90)
    bo = np.exp(-(np.maximum(largo((p - v3(*HERIDA)) * v3(1, .4, .30)) - .0105, 0) / .0035) ** 2) * (Y > 0); c = mz(c, v3(.180, .050, .045), bo * (1 - s) * .7)
    col[i] = c[i]; rug[i] = (.55 + .16 * (g3 - .5) + .10 * g2 - .20 * s * (g2 > .5) + .08 * mu)[i]
    i = m == CARNE
    f = np.abs(np.sin((X * .86 + Z * .5) * 1750 + 3 * g2)); c = mz(SANGRE * .45, v3(.270, .040, .030), f * .75 + (g3 - .5) * 1.4); col[i] = c[i]; rug[i] = (.24 + .22 * g2)[i]
    i = m == HUESO_Z; c = mz(v3(.470, .410, .280), SANGRE * .8, (g2 - .44) * 4.5); col[i] = c[i]; rug[i] = .40
    i = m == UNA; c = mz(v3(.175, .140, .080), v3(.040, .028, .020), (g2 - .36) * 3.4); col[i] = c[i]; rug[i] = (.36 + .25 * g2)[i]
    i = m == FRANELA                                                                                    # la misma franela del caminante
    v = np.arctan2(Y, X) * .046; fr = lambda a, w, an: (np.abs(((a / w) % 1) - .5) < an).astype(F)
    A, B = fr(Z + .004 * (g1 - .5), .046, .25), fr(v, .046, .25)
    c = v3(.200, .046, .034)[None] * (1 - .62 * (A + B) / 2)[:, None]
    c = mz(c, v3(.330, .270, .180), np.maximum(fr(Z + .023, .046, .030), fr(v + .023, .046, .030)) * .70)
    c = c * (.70 + .60 * g3)[:, None] * (.70 + .6 * g0)[:, None]; bd = paso_s(Z, -.165, -.115)
    c = mz(c, v3(.060, .044, .030), (g1 - .46) * 2.2 + bd * .25); s2 = np.clip((bd * .55 + (g1 - .5) * 1.2 + (g2 - .5) * 1.3 - .34) * 3.2, 0, 1); c = mz(c, SANGRE * (.4 + .6 * g3)[:, None], s2 * .85)
    col[i] = c[i]; rug[i] = (.95 - .09 * s2)[i]
    i = m == CINTA
    k = ((np.arctan2(Y, X) * .029 + Z * .9) / .0125) % 1 < .5; c = np.where(k[:, None], v3(.022, .021, .020), v3(.560, .330, .018))
    c = mz(c, v3(.120, .095, .060), (g2 - .40) * 2.6); c = mz(c, SANGRE * .6, (g1 - .56) * 5); col[i] = c[i]; rug[i] = (.42 + .3 * g2)[i]
    i = m == CAMISETA; col[i] = (v3(.300, .290, .260) * (.5 + .8 * g2)[:, None])[i]; rug[i] = .5
    return col * (1 - .25 * np.clip((.55 - oc) * 1.4, 0, 1))[:, None], np.clip(rug, .06, 1), met


# ------------------------------------------------------------------ la otra postura: dedos que se cierran al arañar
def cerrada(v):
    """Mueve cada punto con su falange. Se guarda como diferencia y el juego mezcla de 0 a 1."""
    n = len(v); W = [np.zeros(n)]; R = [v.astype(float)]
    for k in range(5):
        P, M = cadena_dedo(k) if k < 4 else cadena_pulgar(); P2, M2 = cadena_dedo(k, 1.0) if k < 4 else cadena_pulgar(1.0)
        for i in range(3):
            q = _marco(v, P[i], M[i]); L = np.linalg.norm(P[i + 1] - P[i]); d = capsula(v.astype(F), P[i], P[i + 1] + (M[i][0] * .012 if i == 2 else 0), 0.0)
            w = np.exp(-(d / .0085) ** 2) * (paso_s(q[:, 2], -.008, .010) if i == 0 else 1) + 1e-9 * (i > 0)
            W.append(w); d2, u2, w2 = M2[i]; R.append(P2[i] + q[:, :1] * w2 + q[:, 1:2] * u2 + q[:, 2:] * d2)
    W[0] = np.exp(-(np.maximum(v[:, 2] - .060, 0) / .018) ** 2) * .9 + 1e-6
    W = np.stack(W, 1) ** 2; W /= W.sum(1)[:, None]
    return sum(W[:, k:k + 1] * R[k] for k in range(len(R)))


PARTES = [
    Pz('brazo', brazo, (-.092, -.075, -.195), (.075, .060, .215), 3900, atlas='zombi', paso=.00090, vecinos=('manga',)),
    Pz('manga', manga, (-.066, -.066, -.310), (.066, .066, -.085), 850, atlas='zombi', paso=.00100),
    Pz('pulsera', pulsera, (-.038, -.034, -.050), (.038, .034, -.016), 220, atlas='zombi', paso=.00060, mejora='pulsera'),
]
DENSIDAD = 6.0                                               # es una pieza chica: caben más puntos por milímetro
DETALLE = {'brazo': 1.0, 'manga': .62, 'pulsera': .8}
_T = ['brazo', 'manga', 'pulsera']
VISTAS = [((.03, .26, -.40), (0, .0, .06), 38, 460, 900, _T), ((-.34, .20, .06), (0, 0, .04), 62, 460, 900, _T), ((.02, .34, .05), (0, 0, .09), 38, 560, 560, _T), ((.0, .10, .40), (0, -.01, .08), 40, 340, 340, _T), ((-.02, .15, -.07), (-.005, .02, -.07), 40, 280, 340, _T)]
