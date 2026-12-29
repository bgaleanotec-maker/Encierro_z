"""Zombi caminante de diseño propio, 1,78 m, en pose de reposo (brazos a 40 grados). x derecha, y arriba, z hacia el frente. Metros.

Son piezas que se meten una dentro de otra, como ropa de verdad: cabeza, camisa, brazos, pantalón y botas.
"""
from comun import *

PIEL, PELO, OJO, DIENTE, BOCA, CARNE, FRANELA, CAMISETA, JEAN, BOTA, SUELA, UNA = range(16, 28)
COL = np.zeros((28, 3), F)
COL[16:] = [(.36, .38, .28), (.05, .045, .04), (.75, .74, .62), (.62, .54, .36), (.06, .015, .012), (.26, .03, .025), (.27, .085, .06), (.30, .29, .26), (.075, .095, .135), (.085, .06, .042), (.03, .03, .03), (.12, .09, .06)]

# ------------------------------------------------------------------ esqueleto (lo usan la forma, los pesos y el juego)
HOMBRO, CODO, MUNECA = v3(.183, 1.436, -.016), v3(.352, 1.212, -.030), v3(.512, 1.012, -.006)
CADERA, RODILLA, TOBILLO, PUNTA = v3(.093, .930, .0), v3(.112, .505, .014), v3(.120, .092, -.022), v3(.140, .030, .120)
HUESOS = [('pelvis', None, v3(0, .960, 0)), ('vientre', 'pelvis', v3(0, 1.060, -.004)), ('pecho', 'vientre', v3(0, 1.225, -.010)),
          ('cuello', 'pecho', v3(0, 1.488, -.022)), ('cabeza', 'cuello', v3(0, 1.590, -.012)), ('quijada', 'cabeza', v3(0, 1.640, .012))]
for _s, _l in ((1, 'D'), (-1, 'I')):
    _e = v3(_s, 1, 1)
    HUESOS += [('brazo' + _l, 'pecho', HOMBRO * _e), ('antebrazo' + _l, 'brazo' + _l, CODO * _e), ('mano' + _l, 'antebrazo' + _l, MUNECA * _e),
               ('muslo' + _l, 'pelvis', CADERA * _e), ('pierna' + _l, 'muslo' + _l, RODILLA * _e), ('pie' + _l, 'pierna' + _l, TOBILLO * _e)]


def elip(p, c, r):
    q = p - v3(*c); r = v3(*r)
    k0 = largo(q / r); k1 = largo(q / (r * r)) + F(1e-9)
    return k0 * (k0 - 1) / k1


def espejo(p):
    q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return q


def paso_s(x, a, b):
    t = np.clip((x - F(a)) / F(b - a), 0, 1); return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ cabeza
def cabeza(p):
    s = espejo(p); x, y, z = s[:, 0], p[:, 1], p[:, 2]; X = p[:, 0]
    P = Pieza(len(p))
    d = elip(p, (0, 1.698, -.008), (.0735, .0830, .0930))
    d = une(d, elip(p, (0, 1.640, .026), (.0560, .0830, .0660)), .030)
    d = une(d, elip(s, (.0440, 1.6430, .0560), (.0200, .0120, .0220)), .016)                      # pómulos
    d = une(d, capsula(s, (.0060, 1.6860, .0840), (.0460, 1.6830, .0610), .0100, .0085), .013)     # ceño
    d = une(d, cadena(s, [(.0560, 1.6350, .0020), (.0490, 1.5860, .0140), (.0180, 1.5520, .0640)], [.0150, .0135, .0130], .01), .016)   # quijada
    d = une(d, elip(p, (0, 1.5510, .0690), (.0230, .0150, .0150)), .012)
    # cuello con tendones
    c = capsula(p, (0, 1.470, -.030), (0, 1.620, -.022), .0540, .0480)
    c = une(c, capsula(s, (.0560, 1.630, -.014), (.0140, 1.462, .034), .0085, .0095), .014)
    c = une(c, capsula(p, (0, 1.560, .024), (0, 1.470, .026), .0130, .0120), .014)
    c = une(c, capsula(s, (.010, 1.530, -.036), (.135, 1.452, -.030), .0400, .0300), .035)            # trapecio
    d = une(d, c, .018)
    d = une(d, elip(p, (0, 1.430, -.005), (.1300, .0550, .0700)), .030)                              # base: queda dentro de la camisa
    d = quita(d, elip(s, (.0600, 1.6030, .0560), (.0190, .0300, .0290)), .018)                      # mejillas hundidas
    d = quita(d, elip(s, (.0800, 1.6850, .0400), (.0130, .0240, .0260)), .018)                      # sienes
    d = quita(d, elip(s, (.0305, 1.6640, .0920), (.0215, .0165, .0215)), .010)                      # cuencas
    # nariz carcomida
    d = une(d, cadena(p, [(0, 1.6780, .0830), (.0010, 1.6530, .0960), (.0015, 1.6370, .1010)], [.0068, .0078, .0088], .004), .008)
    d = une(d, elip(s, (.0095, 1.6330, .0905), (.0068, .0060, .0085)), .005)
    d = quita(d, elip(s, (.0052, 1.6285, .0965), (.0034, .0040, .0060)), .003)
    d = quita(d, elip(p, (.0120, 1.6400, .1040), (.0062, .0068, .0060)), .003)                      # le falta un pedazo
    # orejas
    o = elip(s, (.0745, 1.6560, -.0060), (.0075, .0270, .0165))
    o = quita(o, elip(s, (.0810, 1.6580, -.0040), (.0062, .0180, .0095)), .004)
    d = une(d, np.where(X < 0, np.maximum(o, y - F(1.6700) + (z - 0) * F(.4)), o), .004)
    # arrugas y hundidos que se ven en la silueta
    d = d + (F(.0011) * np.sin((y - 1.70) * 620 + 5 * fbm(p, 40, 2)) * np.exp(-((y - 1.712) / .016) ** 2) * (z > .03)).astype(F)
    d = d - ((fbm(p, 62, 3) - .5) * F(.0050)).astype(F)
    P.mas(d, PIEL)
    # labios partidos y boca abierta
    b = elip(p, (.0010, 1.5905, .0860), (.0255, .0195, .0200))
    la = np.sqrt((np.sqrt((X / F(.0262)) ** 2 + ((y - F(1.5905)) / F(.0205)) ** 2 + F(1e-9)) - 1) ** 2 * F(.022) ** 2 + (z - F(.0800) + X * X * F(9.0)) ** 2) - F(.0050)
    P.mas(la, PIEL, .0060)
    P.menos(une(b, elip(p, (0, 1.5905, .0520), (.0290, .0215, .0480)), .004), .0030, BOCA)
    P.menos(elip(p, (.0360, 1.5930, .0650), (.0135, .0150, .0200)), .0040, CARNE)                   # mejilla rota
    # dientes en arco
    for y0, sg, r0, falta in ((1.6045, -1, .0315, (2, 7)), (1.5745, 1, .0290, (1, 4))):
        qx, qz = X, z - F(.0470)
        an = np.arctan2(qx, qz); rad = np.sqrt(qx * qx + qz * qz); pa = F(.205)
        k = np.clip(np.round(an / pa), -5, 5); u = (an - k * pa) * rad
        al = F(.0062) + F(.0030) * np.abs(np.sin(k * 7.3 + y0 * 50)) - F(.0060) * np.isin(k + 5, falta)
        t = np.maximum(np.maximum(np.abs(u) - F(.0027), np.abs(rad - F(r0)) - F(.0022)), np.maximum(sg * (y - F(y0)) - al, -sg * (y - F(y0)) - F(.004)))
        P.mas(t * F(.8), DIENTE)
        P.mas(np.maximum(np.abs(rad - F(r0)) - F(.0036), np.maximum(np.abs(y - F(y0) + sg * F(.0030)) - F(.0030), np.abs(an) - F(1.2))), CARNE, .0015)
    P.mas(elip(p, (0, 1.5740, .0560), (.0150, .0060, .0300)), CARNE, .003)
    # ojos y párpados
    e = largo(s - v3(.0300, 1.6630, .0700)) - F(.0128)
    P.mas(e, OJO)
    q = s - v3(.0300, 1.6630, .0700)
    par = np.maximum(np.abs(largo(q) - F(.0140)) - F(.0011), F(.0058) + F(.0016) * (X > 0) - np.abs(q[:, 1] + F(.0010) + q[:, 0] * F(.10)))
    P.mas(par, PIEL, .0040)
    # pelo ralo, en mechones
    m = fbm(p * v3(1, .45, 1), 60, 3); fr = F(1.7260) - (z - F(.05)) * F(-.10) - np.maximum(-z, 0) * F(.75) + (m - F(.5)) * F(.150)
    cr = elip(p, (0, 1.699, -.010), (.0745, .0840, .0940))
    me = np.abs(np.sin(np.arctan2(X, z + F(.03)) * 15 + 7 * fbm(p, 26, 2)))
    h = cr - F(.0020) - F(.0105) * np.clip((m - F(.36)) * 3, 0, 1) - F(.0045) * me
    P.mas(np.maximum(h, (fr - y) * F(.6)), PELO, .0020)
    return P.d, P.m


# ------------------------------------------------------------------ cuerpo debajo de la ropa
def torso(p):
    s = espejo(p)
    d = elip(p, (0, 1.310, -.012), (.1500, .1950, .0980))
    d = une(d, elip(p, (0, 1.110, .004), (.1300, .1600, .0880)), .06)
    d = une(d, elip(p, (0, .960, -.004), (.1420, .1150, .0980)), .06)
    d = une(d, capsula(s, (.030, 1.455, -.022), HOMBRO, .0480, .0520), .05)
    d = une(d, capsula(s, HOMBRO, CODO, .0470, .0360), .030)
    return d


def _brazo_t(s):
    """Avance por el brazo: 0 hombro, 1 codo, 2 muñeca; y distancia al eje."""
    a, b = CODO - HOMBRO, MUNECA - CODO
    t1 = ((s - HOMBRO) @ a) / F(a @ a); t2 = ((s - CODO) @ b) / F(b @ b)
    return np.where(t2 > 0, 1 + t2, np.minimum(t1, 1))


def camisa(p):
    s = espejo(p); X, y, z = p[:, 0], p[:, 1], p[:, 2]; lado = X > 0
    P = Pieza(len(p))
    b = torso(p)
    t = _brazo_t(s)
    gr = fbm(p * v3(1, .55, 1), 13, 3) - F(.5); fi = fbm(p, 42, 3) - F(.5)
    # camiseta: pegada, con pliegues que cuelgan
    pl = np.sin(X * 46 + 9 * fbm(p, 9, 2) + y * 8) * F(.0022) * paso_s(-y, -1.34, -1.05)
    ca = b - F(.0060) - gr * F(.014) - pl
    ca = np.maximum(np.maximum(ca, (F(.900) + (fbm(p * v3(1, .2, 1), 26, 2) - F(.5)) * F(.10) - y) * F(.8)), s[:, 0] - F(.215))
    P.mas(ca, CAMISETA)
    P.menos(elip(p, (0, 1.505, .046), (.0560, .0480, .0700)), .004)                                      # cuello de la camiseta
    P.mas(np.maximum(torso(p) - F(.0010), np.abs(y - F(1.44)) - F(.06)), PIEL)
    # desgarro con herida en el costado
    h = elip(p, (.055, 1.150, .110), (.030, .058, .060)) + fi * F(.030)
    P.menos(h, .003); P.mas(np.maximum(b + F(.0060) + fi * F(.012), h - F(.004)), CARNE)
    k = np.abs(((y - F(1.150)) / F(.021) + F(.5)) % 1 - F(.5)) * F(.021)
    P.mas(np.maximum(np.maximum(np.sqrt(k ** 2 + (b + F(.0050)) ** 2) - F(.0050), h - F(.001)), F(.04) - z), DIENTE, .003)   # costillas
    # camisa de franela, abierta y más suelta
    su = F(.0150) + F(.0100) * paso_s(-y, -1.30, -.95)
    pf = np.sin(np.arctan2(X, z) * 7 + 8 * fbm(p, 7, 2)) * F(.0060) * paso_s(-y, -1.30, -.98)
    f = b - su - gr * F(.026) - pf
    # mangas: anchas, con arrugas en el codo y rotas a medio antebrazo
    m = une(capsula(s, HOMBRO, CODO, .0600, .0520), capsula(s, CODO, CODO + (MUNECA - CODO) * F(.60), .0520, .0490), .02)
    an = np.arctan2(s[:, 2] - CODO[2], (s - CODO) @ v3(.80, .60, 0))
    o = np.sin(t * 36 + 2.2 * np.sin(an + t * 3) + 7 * fbm(p, 13, 2)); o = o * F(1.35) / (np.abs(o) + F(.35))
    m = m - o * F(.0062) * (F(.22) + np.exp(-((t - 1.0) / .22) ** 2)) - np.sin(an * 3 + t * 8 + 6 * fbm(p, 10, 2)) * F(.0046) * (1 - np.exp(-((t - 1.0) / .22) ** 2)) - gr * F(.016)
    m = np.maximum(m, (t - np.where(lado, F(1.46), F(1.24)) - (fbm(p, 32, 2) - F(.5)) * F(.42)) * F(.18))
    f = une(np.maximum(f, s[:, 0] - F(.235)), m, .030)
    f = np.maximum(f, (F(.845) + (fbm(p * v3(1, .2, 1), 19, 3) - F(.5)) * F(.15) - y) * F(.8))
    abre = F(.036) + F(.040) * paso_s(-y, -1.46, -1.05) + F(.006) * np.sin(y * 17 + 1.2) - F(.010) * lado
    f = np.maximum(f, np.where(z > 0, (abre - s[:, 0]) * F(.85), F(-1)))
    f = quita(f, elip(p, (0, 1.530, .012), (.0640, .0560, .0800)), .006)
    P.mas(f, FRANELA)
    # solapa, cuello doblado, bolsillo y botones
    so = np.maximum(np.maximum(np.abs(s[:, 0] - abre - F(.0120)) - F(.0120), b - su - gr * F(.026) - pf - F(.0032)), np.maximum(-z, y - F(1.43)))
    P.mas(np.maximum(so, F(.87) - y), FRANELA, .0010)
    cu = np.abs(elip(p, (0, 1.474, -.012), (.0800, .0420, .0760))) - F(.0040)
    cu = np.maximum(cu, np.maximum(np.where(z > 0, (F(.030) - s[:, 0]), F(-1)), np.maximum(F(1.446) - y, y - F(1.500) - z * F(-.10))))
    P.mas(cu, FRANELA, .008)
    bo = np.maximum(np.abs(X + F(.098)) - F(.034), np.abs(y - F(1.300)) - F(.040)); P.mas(np.maximum(np.maximum(bo, f - F(.0026)), F(.02) - z), FRANELA, .0008)
    # tela rota en la espalda y en un hombro
    r = elip(p, (-.150, 1.452, .020), (.030, .018, .050)) + fi * F(.022)
    P.menos(r, .002); P.mas(np.maximum(b - F(.0010), r - F(.003)), PIEL)
    return P.d, P.m


def _mano(sg, dedos, pulgar):
    """Antebrazo y mano en garra. sg = lado. Marco: a = hacia los dedos, w = a lo ancho (pulgar adelante), n = palma."""
    ex = v3(sg, 1, 1)
    co, mu = CODO * ex, MUNECA * ex
    a = (mu - co) / np.linalg.norm(mu - co); w = v3(0, 0, 1) - a * a[2]; w = w / np.linalg.norm(w); n = np.cross(a, w) * F(sg)
    if n[0] * sg > 0: n = -n
    a, w, n = a.astype(F), w.astype(F), n.astype(F)
    pt = lambda A, W, N: mu + a * F(A) + w * F(W) + n * F(N)

    def f(p):
        P = Pieza(len(p))
        q = np.stack([(p - mu) @ w, (p - mu) @ n, (p - mu) @ a], -1)
        L = float(np.linalg.norm(mu - co))
        d = capsula(p, co, mu, .0400, .0215)
        d = une(d, elip(q, (.003, -.004, -L * .72), (.0400, .0370, .085)), .02)
        d = une(d, elip(q, (0, 0, -.004), (.0270, .0185, .024)), .012)
        # tendones y huesos del antebrazo
        d = une(d, capsula(q, (.012, .014, -.150), (.006, .0170, .000), .0052, .0042), .010); d = une(d, capsula(q, (-.017, -.010, -.170), (-.018, -.008, -.004), .0070, .0062), .010)
        # palma
        d = une(d, caja(q, (0, 0, .046), (.0390, .0125, .0390), .0120), .014)
        d = une(d, elip(q, (.027, .010, .030), (.0170, .0140, .0280)), .012)
        U = Pieza(len(p))
        for i, (w0, l, c1, c2, c3, ab) in enumerate(dedos):
            pts = [(w0, 0, .078)]; an = 0.0
            for lg, c in ((l * .44, c1), (l * .32, c2), (l * .26, c3)):
                an += c; o = pts[-1]
                pts.append((o[0] + ab * lg, o[1] + np.sin(an) * lg, o[2] + np.cos(an) * lg))
            P3 = [tuple(float(v) for v in pt(k[2], k[0], k[1])) for k in pts]
            d = une(d, capsula(p, tuple(float(v) for v in pt(.030, w0 * .8, -.005)), P3[0], .0062, .0088), .008)
            d = une(d, cadena(p, P3, [.0088, .0082, .0074, .0060], .003), .005)
            for k, r in ((0, .0100), (1, .0092), (2, .0080)): d = une(d, largo(p - v3(*P3[k])) - F(r), .005)
            di = v3(*P3[3]) - v3(*P3[2]); di = di / np.linalg.norm(di)
            U.mas(capsula(p, v3(*P3[3]) - n * F(.0030) - di * F(.004), v3(*P3[3]) + di * F(.0125), .0048, .0016), UNA)
        P3 = [tuple(float(v) for v in pt(*k)) for k in pulgar]
        d = une(d, cadena(p, P3, [.0130, .0100, .0088, .0066], .004), .010)
        di = v3(*P3[3]) - v3(*P3[2]); di = di / np.linalg.norm(di)
        U.mas(capsula(p, v3(*P3[3]) - di * F(.004), v3(*P3[3]) + di * F(.0120), .0056, .0018), UNA)
        d = d - ((fbm(p, 70, 3) - .5) * F(.0036)).astype(F)
        P.mas(d, PIEL); P.mas(U.d, UNA, .0010)
        # mordida en el antebrazo
        if sg < 0:
            h = elip(q, (.030, -.012, -.105), (.014, .030, .034)) + (fbm(p, 60, 2) - F(.5)) * F(.016)
            P.menos(h, .003, CARNE)
        return P.d, P.m
    return f


DED = [(-.0310, .073, .25, .55, .45, -.16), (-.0105, .092, .12, .42, .40, -.05), (.0105, .098, .30, .60, .50, .04), (.0310, .088, .05, .35, .35, .15)]
DEI = [(-.0310, .073, .45, .70, .50, -.20), (-.0105, .092, .35, .60, .45, -.04), (.0105, .098, .10, .40, .45, .06), (.0310, .088, .28, .55, .40, .18)]
PUL = [(.022, .030, .006), (.052, .050, .014), (.076, .060, .026), (.094, .058, .040)]
mano_d, mano_i = _mano(1, DED, PUL), _mano(-1, DEI, [(.022, .030, .006), (.050, .054, .010), (.072, .070, .018), (.090, .076, .030)])


def pantalon(p):
    s = espejo(p); X, y, z = p[:, 0], p[:, 1], p[:, 2]; lado = X > 0
    P = Pieza(len(p))
    gr = fbm(p * v3(1, .7, 1), 15, 3) - F(.5); fi = fbm(p, 42, 3) - F(.5)
    pe = elip(p, (0, .955, -.006), (.1520, .1300, .1080))
    a, b = CADERA, RODILLA
    m = capsula(s, (.082, .930, -.004), RODILLA, .0880, .0620)
    c = capsula(s, RODILLA, TOBILLO + v3(0, -.03, 0), .0610, .0560)
    c = une(c, elip(s, (.114, .370, -.036), (.0500, .1100, .0500)), .03)
    d = une(m, c, .025)
    # arrugas: rodilla, ingle y la tela que se amontona sobre la bota
    an = np.arctan2(s[:, 2], s[:, 0] - F(.112))
    kn = np.exp(-((y - .505) / .075) ** 2); ab = np.exp(-((y - .135) / .060) ** 2); ig = np.exp(-((y - .860) / .070) ** 2)
    o = np.sin(y * 118 + 2.4 * np.sin(an + y * 9) + 7 * fbm(p, 12, 2)); o = o * F(1.35) / (np.abs(o) + F(.35))
    d = d - o * F(.0066) * (kn * F(.85) + ab * F(1.2) + ig * F(.65) + F(.10)) - np.sin(an * 3 + y * 15 + 6 * fbm(p, 9, 2)) * F(.0052) * (1 - kn) * (1 - ab) - gr * F(.018)
    d = une(d, pe - gr * F(.014), .040)
    d = np.maximum(d, F(.052) + F(.018) * np.sin(an * 3 + lado * 2.0) - y)
    P.mas(d, JEAN)
    # costura lateral, bolsillos y rodilla rota
    P.menos(np.maximum(np.abs(np.sqrt((s[:, 0] - F(.120)) ** 2 + (y - F(.985)) ** 2) - F(.070)) - F(.0010), np.maximum(F(.03) - z, F(-.004) - d)), .0010)
    h = elip(p, (-.112, .520, .075), (.040, .034, .050)) + fi * F(.040)
    P.menos(h, .003); P.mas(np.maximum(capsula(s, (.100, .70, .004), (.114, .36, .000), .0520, .0480) - fi * F(.006), h - F(.004)), PIEL)
    P.mas(np.maximum(np.maximum(elip(p, (-.112, .515, .050), (.036, .040, .022)) - fi * F(.010), h - F(.004)), F(-1)), CARNE, .004)
    # hilos que cruzan la rodilla
    k = np.abs(((y - F(.52)) / F(.0085) + F(.5)) % 1 - F(.5)) * F(.0085)
    P.mas(np.maximum(np.maximum(np.sqrt(k ** 2 + (d + F(.0030)) ** 2) - F(.0011), h - F(.002)), np.maximum(F(.02) - z, np.abs(y - F(.52)) - F(.020))), CAMISETA)
    return P.d, P.m


def _bota(sg):
    def f(p):
        q = p * v3(sg, 1, 1)
        # se abre un poco hacia afuera
        c, s = F(np.cos(.16)), F(np.sin(.16)); r = q - v3(.120, 0, -.030)
        r = np.stack([r[:, 0] * c - r[:, 2] * s, r[:, 1], r[:, 0] * s + r[:, 2] * c], -1)
        x, y, z = r[:, 0], r[:, 1], r[:, 2]
        P = Pieza(len(p))
        d = capsula(r, (0, .150, -.006), (0, .070, .000), .0480, .0460)
        d = une(d, elip(r, (.002, .052, .060), (.0440, .0420, .0900)), .035)
        d = une(d, elip(r, (.004, .044, .122), (.0430, .0330, .0480)), .020)
        d = une(d, elip(r, (0, .055, -.022), (.0390, .0480, .0420)), .020)
        d = np.maximum(d, F(.020) - y) - (fbm(p, 24, 3) - F(.5)) * F(.008)
        d = d - np.sin(z * 190 + 3 * fbm(p, 20, 2)) * F(.0016) * np.exp(-((z - .075) / .03) ** 2) * (y > .05)
        P.mas(d, BOTA)
        so = np.maximum(np.minimum(np.maximum(np.sqrt((np.maximum(np.abs(z - F(.055)) - F(.075), 0)) ** 2 + x ** 2) - F(.0480), 0 * x - 1), 1), np.abs(y - F(.0130)) - F(.0130))
        P.mas(so, SUELA, .0020)
        P.menos(np.maximum(np.abs(y - F(.0265)) - F(.0008), F(-.004) - so), .0008)
        # lengüeta y cordones
        P.mas(np.maximum(capsula(r, (0, .150, .036), (0, .088, .078), .0190, .0170) , -1 + 0 * x), BOTA, .008)
        for i in range(4):
            yy = .090 + i * .016; zz = .092 - i * .0125
            P.mas(capsula(r, (-.022, yy, zz - .010), (.022, yy + .006 * (-1) ** i, zz - .010), .0026), CAMISETA, .001)
        return P.d, P.m
    return f


# ------------------------------------------------------------------ relieve y color
def alto(p, m, z):
    h = np.zeros(len(p), F)
    i = m == PIEL
    if i.any(): h[i] = (fbm(p[i], 420, 3) - .5) * .00075 + (fbm(p[i], 1300, 2) - .5) * .00022 - .0005 * np.clip(1 - np.abs(fbm(p[i], 75, 3) - .5) * 26, 0, 1)
    i = m == PELO
    if i.any():
        q = p[i]; an = np.arctan2(q[:, 0], q[:, 2] + F(.03))
        h[i] = np.sin(an * 95 + 9 * fbm(q, 70, 2)) * .00055 + (fbm(q * v3(1, .25, 1), 900, 2) - .5) * .0010
    i = (m == CARNE) | (m == BOCA)
    if i.any(): h[i] = (fbm(p[i], 260, 3) - .5) * .0022
    # la trama no cabe en esta textura (3 mm por punto): solo arrugas finas y pelusa
    for mt, a in ((FRANELA, .0022), (CAMISETA, .0018), (JEAN, .0024)):
        i = m == mt
        if i.any(): h[i] = (fbm(p[i] * v3(1, .7, 1), 75, 3) - .5) * a + (fbm(p[i], 260, 2) - .5) * .0005
    i = (m == BOTA) | (m == SUELA)
    if i.any(): h[i] = (fbm(p[i], 380, 3) - .5) * .0010
    i = m == DIENTE
    if i.any(): h[i] = (fbm(p[i], 700, 2) - .5) * .0003
    return h


# otras pinturas de la misma forma: oficina, hospital, corredor y bruto
VARIANTES = ('oficina', 'hospital', 'corredor', 'bruto')
SANGRE_V = np.array([.200, .013, .010], F)


def tono(p, m, conv, oc, z, var=''):
    n = len(p); X, y, zz = p[:, 0], p[:, 1], p[:, 2]; s = np.abs(X)
    col, rug, met = np.zeros((n, 3), F), np.zeros(n, F), np.zeros(n, F)
    g1, g2, g3 = fbm(p, 11, 3), fbm(p, 60, 4), fbm(p, 420, 3)
    mz = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    i = m == PIEL
    a, b = {'': ((.250, .245, .165), (.150, .165, .112)), 'oficina': ((.265, .270, .235), (.150, .175, .165)), 'hospital': ((.300, .275, .165), (.190, .180, .095)), 'corredor': ((.200, .185, .130), (.110, .115, .085)), 'bruto': ((.260, .185, .140), (.150, .125, .100))}[var]
    c = mz(v3(*a), v3(*b), (g1 - .38) * 3.2)
    if var == 'bruto': c = mz(c, v3(.200, .050, .038), (g2 - .50) * 3.0 * (g1 > .42))
    c = mz(c, v3(.165, .090, .095), (g2 - .55) * 3.4 * (g1 > .35))                                    # morados
    c = mz(c, v3(.085, .100, .100), np.clip(1 - np.abs(fbm(p, 48, 3) - .5) * 34, 0, 1) * .55)            # venas
    c = c * (.80 + .40 * g3)[:, None]
    ojera = np.exp(-(((s - .030) / .024) ** 2 + ((y - 1.660) / .018) ** 2)) * (y > 1.5) * (zz > .03)
    c = mz(c, v3(.050, .028, .034), ojera * .92)
    boca = np.exp(-((X / .040) ** 2 + ((y - 1.578) / .036) ** 2)) * (zz > .04) * (y > 1.5)
    c = mz(c, SANGRE_V, boca * (.35 + 1.3 * np.clip((g2 - .40) * 4, 0, 1)))
    ch = np.clip(1 - np.abs(np.abs(X + .004) - .011) / .0055, 0, 1) * (y < 1.575) * (y > 1.46) * (zz > .02)
    c = mz(c, SANGRE_V * .8, ch * np.clip((g2 - .30) * 4, 0, 1))
    c = mz(c, SANGRE_V, paso_s(s, .50, .62) * np.clip((g2 - .44) * 6, 0, 1) * .85)                      # manos manchadas
    c = mz(c, v3(.055, .040, .030), paso_s(s, .46, .66) * .45 * (g1 > .3))
    col[i] = c[i]; rug[i] = (.62 - .22 * boca - .10 * ojera + .18 * (g3 - .5))[i]
    i = m == PELO; col[i] = (v3(*{'': (.016, .013, .011), 'oficina': (.120, .112, .100), 'hospital': (.040, .022, .012), 'corredor': (.085, .055, .026), 'bruto': (.105, .070, .055)}[var]) * (.5 + 1.2 * g3)[:, None])[i]; rug[i] = .62
    i = m == OJO
    q = np.stack([s - .0300, y - 1.6630, zz - .0700], -1); q = q / largo(q)[:, None]
    r = np.sqrt((q[:, 0] + .10 * np.sign(X)) ** 2 + (q[:, 1] + .02) ** 2)
    c = mz(v3(.52, .50, .36), v3(.30, .06, .04), (g2 - .46) * 5 + r * .5 - .25)
    c = np.where((r < .43)[:, None], v3(.50, .53, .46) * (.6 + r)[:, None], c); c = np.where((r < .13)[:, None], v3(.10, .10, .09), c)
    col[i] = c[i]; rug[i] = .12
    i = m == DIENTE; c = mz(v3(.42, .34, .19), v3(.12, .055, .025), (g2 - .42) * 4); col[i] = c[i]; rug[i] = .34
    i = m == BOCA; col[i] = v3(.030, .006, .006); rug[i] = .35
    i = m == CARNE; c = mz(SANGRE_V * .55, v3(.240, .030, .022), (g3 - .35) * 3); col[i] = c[i]; rug[i] = .26 + .25 * g2[i]
    i = m == UNA; col[i] = (v3(.070, .050, .030) * (.5 + g3)[:, None])[i]; rug[i] = .45
    # franela a cuadros, gastada
    i = m == FRANELA
    t = _brazo_t(np.stack([s, y, zz], -1)); man = s > .200
    u = np.where(man, t * .285, y); v = np.where(man, np.arctan2(zz + .02, (s - .18) * .75 + (y - 1.44) * .66) * .055, np.arctan2(X, zz) * .135)
    fr = lambda a, w, an: (np.abs(((a / w) % 1) - .5) < an).astype(F)
    A, B = fr(u, .074, .25), fr(v, .074, .25)
    c = v3(.200, .046, .034)[None] * (1 - .62 * (A + B) / 2)[:, None]
    c = mz(c, v3(.330, .270, .180), np.maximum(fr(u + .037, .074, .026), fr(v + .037, .074, .026)) * .75)
    if var == 'oficina': c = mz(v3(.250, .290, .340), v3(.330, .350, .370), fr(v, .012, .22) * .9)
    elif var == 'hospital': c = np.broadcast_to(v3(.170, .330, .290), c.shape)
    elif var == 'corredor': c = mz(v3(.055, .060, .070), v3(.420, .330, .040), man * fr(v - .004, .345, .045) + (~man) * (np.abs(y - 1.265) < .022))
    elif var == 'bruto': c = mz(v3(.330, .285, .205), v3(.190, .145, .090), (g1 - .40) * 3 + (g2 - .5))
    c = c * (.72 + .55 * g3)[:, None] * (.75 + .5 * g1)[:, None]
    c = mz(c, v3(.300, .250, .210), np.clip((conv - .25) * 1.2, 0, .5))
    col[i] = c[i]; rug[i] = .93
    i = m == CAMISETA; c = v3(*{'': (.300, .285, .235), 'oficina': (.360, .360, .345), 'hospital': (.330, .340, .320), 'corredor': (.120, .036, .032), 'bruto': (.110, .105, .095)}[var])[None] * (.72 + .5 * g2)[:, None] * (.85 + .3 * g3)[:, None]; col[i] = c[i]; rug[i] = .92
    i = m == JEAN
    a, b = {'': ((.045, .062, .100), (.150, .175, .205)), 'oficina': ((.040, .038, .038), (.085, .080, .076)), 'hospital': ((.120, .240, .210), (.200, .350, .310)), 'corredor': ((.022, .024, .030), (.055, .060, .070)), 'bruto': ((.052, .060, .040), (.115, .120, .085))}[var]
    c = mz(v3(*a), v3(*b), np.clip(paso_s(zz, .02, .10) * .55 + (g2 - .5) * 1.4 + conv * .8, 0, 1)) * (.75 + .5 * g3)[:, None]
    if var == 'corredor': c = mz(c, v3(.34, .33, .30), np.clip(1 - np.abs(zz + .004) / .013, 0, 1) * 3 * (s > .10))
    c = mz(c, v3(.080, .060, .038), paso_s(-y, -.42, -.10) * (.35 + .9 * g1)); col[i] = c[i]; rug[i] = .90
    i = m == BOTA; c = mz(v3(.060, .038, .024), v3(.120, .092, .062), (g2 - .42) * 3 + conv); col[i] = c[i]; rug[i] = .66 + .2 * g2[i]
    i = m == SUELA; col[i] = (v3(.028, .026, .024) * (.6 + g2)[:, None])[i]; rug[i] = .85
    # sangre seca: baja de la boca por el pecho, alrededor de las heridas
    tela = (m == FRANELA) | (m == CAMISETA) | (m == JEAN)
    ba = np.exp(-((X + .012) / .052) ** 2) * paso_s(y, 1.02, 1.36) * (zz > 0)
    he = np.exp(-(((X - .055) / .055) ** 2 + ((y - 1.120) / .100) ** 2)) * (zz > 0) + .8 * np.exp(-(((X + .112) / .05) ** 2 + ((y - .490) / .07) ** 2)) * (zz > 0) + .7 * np.exp(-(((X + .150) / .05) ** 2 + ((y - 1.42) / .06) ** 2))
    sa = np.clip((ba * 1.15 + he * 1.25 + (g1 - .5) * .9 + (g2 - .5) * .9 - {'': .42, 'oficina': .46, 'hospital': .40, 'corredor': .44, 'bruto': .24}[var]) * 3.2, 0, 1) * tela
    col = mz(col, SANGRE_V * (.55 + .6 * g3)[:, None], sa * .93); rug = rug * (1 - sa) + (.24 + .30 * g2) * sa                    # sangre húmeda: brilla
    mu = np.clip((.55 - oc) * 1.4, 0, 1)
    return col * (1 - .35 * mu)[:, None] * (1 - .28 * np.clip((g1 - .55) * 5, 0, 1) * tela)[:, None], np.clip(rug, .06, 1), met


# ------------------------------------------------------------------ cuánto mueve cada hueso a cada punto
def pesos(nombre, p):
    N = [h[0] for h in HUESOS]; W = np.zeros((len(p), len(N)), F)
    on = lambda h, w: W.__setitem__((slice(None), N.index(h)), W[:, N.index(h)] + w)
    X, y, z = p[:, 0], p[:, 1], p[:, 2]; s = np.abs(X)
    tr = paso_s(y, .985, 1.120); te = paso_s(y, 1.150, 1.320)                      # pelvis - vientre - pecho
    if nombre == 'cabeza':
        cu = paso_s(y, 1.455, 1.520); ca = paso_s(y + z * .35, 1.545, 1.615)
        qu = (1 - paso_s(y + np.maximum(.06 - z, 0) * .75, 1.578, 1.604)) * paso_s(z, .000, .030) * paso_s(y, 1.500, 1.535)
        on('quijada', ca * 0 + qu); on('cabeza', ca * (1 - qu)); on('cuello', cu * (1 - ca) * (1 - qu)); on('pecho', (1 - cu) * (1 - ca) * (1 - qu))
    elif nombre in ('camisa', 'mano_d', 'mano_i'):
        q = np.stack([s, y, z], -1); t = _brazo_t(q); ej = v3(.86, -.51, 0)
        eje = np.minimum(capsula(q, HOMBRO, CODO, 0.0), capsula(q, CODO, MUNECA, 0.0))
        br = paso_s((q - HOMBRO) @ ej, -.055, .060) * paso_s(s, .125, .185) * (1 - paso_s(eje, .072, .125)) if nombre == 'camisa' else np.ones(len(p), F)
        co = paso_s(t, .84, 1.16); mu = paso_s(t, 1.88, 2.10) if nombre != 'camisa' else 0 * t
        for sg, l in ((1, 'D'), (-1, 'I')):
            k = br * (X * sg > 0)
            on('brazo' + l, k * (1 - co)); on('antebrazo' + l, k * co * (1 - mu)); on('mano' + l, k * co * mu)
        on('pelvis', (1 - br) * (1 - tr)); on('vientre', (1 - br) * tr * (1 - te)); on('pecho', (1 - br) * tr * te)
    else:
        mu = 1 - paso_s(y + np.maximum(.05 - s, 0) * .9, .845, .985); ro = 1 - paso_s(y, .445, .565); ta = 1 - paso_s(y, .070, .130) if nombre == 'pantalon' else np.where(y < .17, 1, 0)
        if nombre == 'pantalon': ta = ta * .5
        dr = paso_s(X, -.022, .022)
        for l, k in (('D', dr), ('I', 1 - dr)):
            on('muslo' + l, mu * k * (1 - ro)); on('pierna' + l, mu * k * ro * (1 - ta)); on('pie' + l, mu * k * ro * ta)
        on('pelvis', 1 - mu)
    return W / np.maximum(W.sum(1), 1e-6)[:, None]


PARTES = [
    Pz('cabeza', cabeza, (-.140, 1.400, -.112), (.140, 1.800, .120), 3600, atlas='zombi', paso=.00085, vecinos=('camisa',)),
    Pz('camisa', camisa, (-.520, .760, -.180), (.520, 1.530, .190), 4200, atlas='zombi', paso=.0018),
    Pz('mano_d', mano_d, (.300, .780, -.100), (.680, 1.290, .150), 1500, atlas='zombi', paso=.0010),
    Pz('mano_i', mano_i, (-.680, .780, -.100), (-.300, 1.290, .150), 1500, atlas='zombi', paso=.0010),
    Pz('pantalon', pantalon, (-.200, .030, -.150), (.200, 1.110, .150), 2400, atlas='zombi', paso=.0018),
    Pz('bota_d', _bota(1), (.050, -.004, -.110), (.220, .220, .170), 520, atlas='zombi', paso=.0014),
    Pz('bota_i', _bota(-1), (-.220, -.004, -.110), (-.050, .220, .170), 520, atlas='zombi', paso=.0014),
]
# cuánta textura recibe cada pieza (la cara se mira más)
MALLA = {'cabeza': 'cabeza'}                              # aparte, para poder cambiarla por otra
DETALLE = {'cabeza': 2.1, 'mano_d': 1.25, 'mano_i': 1.25, 'camisa': 1.0, 'pantalon': .75, 'bota_d': .7, 'bota_i': .7}
T0 = [z.nombre for z in PARTES]
VISTAS = [((0, 1.25, 3.2), (0, .92, 0), 38, 460, 900, T0), ((-2.2, 1.35, 2.2), (0, .92, 0), 38, 460, 900, T0), ((.18, 1.66, .62), (0, 1.63, .02), 34, 560, 560, ['cabeza', 'camisa']), ((0, 1.62, .70), (0, 1.62, .02), 30, 340, 340, ['cabeza', 'camisa']), ((.72, 1.20, .60), (.54, .98, .0), 34, 340, 340, ['mano_d', 'camisa'])]
