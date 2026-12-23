"""Segunda cabeza para los zombis: pelo largo en mechones, sin un ojo y con la boca rasgada. Va sobre el mismo esqueleto y el mismo cuerpo."""
from zombi import *
import zombi as Z


def cabeza(p):
    s = espejo(p); x, y, z = s[:, 0], p[:, 1], p[:, 2]; X = p[:, 0]
    P = Pieza(len(p))
    d = elip(p, (0, 1.696, -.010), (.0710, .0800, .0900))
    d = une(d, elip(p, (0, 1.636, .026), (.0530, .0800, .0640)), .030)
    d = une(d, elip(s, (.0420, 1.6440, .0560), (.0190, .0110, .0210)), .016)
    d = une(d, capsula(s, (.0060, 1.6850, .0820), (.0440, 1.6840, .0600), .0080, .0070), .013)
    d = une(d, cadena(s, [(.0520, 1.6350, .0020), (.0430, 1.5880, .0160), (.0130, 1.5460, .0640)], [.0140, .0115, .0115], .01), .016); d = une(d, elip(p, (0, 1.5440, .0690), (.0190, .0150, .0140)), .014)
    c = capsula(p, (0, 1.470, -.030), (0, 1.620, -.022), .0480, .0430)
    c = une(c, capsula(s, (.0500, 1.630, -.014), (.0120, 1.462, .030), .0085, .0095), .014)
    c = une(c, capsula(s, (.010, 1.530, -.036), (.135, 1.452, -.030), .0360, .0300), .035)
    d = une(d, c, .018); d = une(d, elip(p, (0, 1.430, -.005), (.1300, .0550, .0700)), .030)
    d = quita(d, elip(s, (.0580, 1.6020, .0540), (.0200, .0320, .0300)), .018)
    d = quita(d, elip(s, (.0780, 1.6850, .0400), (.0130, .0240, .0260)), .018)
    d = quita(d, elip(s, (.0300, 1.6640, .0900), (.0215, .0165, .0225)), .010)
    d = une(d, cadena(p, [(0, 1.6780, .0810), (0, 1.6520, .0930), (0, 1.6370, .0985)], [.0058, .0064, .0074], .004), .008)
    d = une(d, elip(s, (.0080, 1.6330, .0890), (.0058, .0054, .0080)), .005)
    d = quita(d, elip(s, (.0045, 1.6285, .0940), (.0030, .0036, .0056)), .003)
    d = d - ((fbm(p, 62, 3) - .5) * F(.0046)).astype(F)
    P.mas(d, PIEL)
    # ojo que falta: hueco oscuro
    P.menos(elip(p, (-.0300, 1.6630, .0760), (.0135, .0125, .0220)), .004, BOCA)
    # boca caída, más angosta que la otra, con un labio roto
    la = np.sqrt((np.sqrt(((X - F(.002)) / F(.0205)) ** 2 + ((y - F(1.5870)) / F(.0235)) ** 2 + F(1e-9)) - 1) ** 2 * F(.021) ** 2 + (z - F(.0790) + X * X * F(9.0)) ** 2) - F(.0042)
    P.mas(la, PIEL, .0060)
    P.menos(une(elip(p, (.002, 1.5870, .0840), (.0200, .0230, .0200)), elip(p, (0, 1.5870, .0500), (.0230, .0230, .0480)), .004), .0030, BOCA)
    P.menos(elip(p, (-.0220, 1.5990, .0760), (.0120, .0120, .0160)), .0040, CARNE)
    qz = z - F(.0470); an = np.arctan2(X, qz); rad = np.sqrt(X * X + qz * qz); pa = F(.205); k = np.clip(np.round(an / pa), -4, 4); u = (an - k * pa) * rad
    for y0, sg, r0, falta in ((1.6060, -1, .0285, (1, 5)), (1.5680, 1, .0260, (3, 6, 7))):
        al = F(.0066) + F(.0026) * np.abs(np.sin(k * 5.3 + y0 * 50)) - F(.0066) * np.isin(k + 4, falta)
        P.mas(np.maximum(np.maximum(np.abs(u) - F(.0025), np.abs(rad - F(r0)) - F(.0021)), np.maximum(sg * (y - F(y0)) - al, -sg * (y - F(y0)) - F(.004))) * F(.8), DIENTE)
        P.mas(np.maximum(np.abs(rad - F(r0)) - F(.0034), np.maximum(np.abs(y - F(y0) + sg * F(.0030)) - F(.0030), np.abs(an) - F(.80))), CARNE, .0015)
    e = largo(p - v3(.0300, 1.6630, .0690)) - F(.0126); P.mas(e, OJO)
    q = p - v3(.0300, 1.6630, .0690)
    P.mas(np.maximum(np.abs(largo(q) - F(.0138)) - F(.0011), F(.0066) - np.abs(q[:, 1] + F(.0006))), PIEL, .0040)
    # pelo: casquete y mechones que caen a los lados y atrás
    m = fbm(p * v3(1, .30, 1), 55, 3); at = np.arctan2(X, z + F(.02))
    cr = elip(p, (0, 1.697, -.012), (.0740, .0830, .0930))
    raya = np.sin(at * 17 + 6 * fbm(p * v3(1, .3, 1), 22, 2))
    ca = cr - F(.0050) - F(.0060) * m - F(.0025) * raya
    fr = F(1.7300) - np.maximum(F(.055) - z, 0) * F(1.4) + (m - F(.5)) * F(.05)
    P.mas(np.maximum(ca, (fr - y) * F(.6)), PELO, .002)
    lar = elip(p, (0, 1.640, -.030), (.0900, .2200, .0960)) + (y - F(1.70)) * F(.05)
    co = np.abs(lar + F(.004) - F(.006) * np.sin(y * 60 + at * 5)) - F(.0075) - F(.0030) * raya
    punta = F(1.470) + (fbm(p * v3(1, .05, 1), 42, 2) - F(.5)) * F(.20)
    abre = np.abs(at) - (F(1.02) + F(.25) * np.sin(y * 31) + F(.30) * (X < 0))
    hue = F(.28) - np.abs(np.sin(at * 8.5 + 3 * fbm(p * v3(1, .2, 1), 16, 2))) - np.clip((y - F(1.60)) * 9, 0, 1)
    P.mas(np.maximum(np.maximum(np.maximum(co, (punta - y) * F(.5)), y - F(1.735)), np.maximum(-abre * F(.075), hue * F(.02))), PELO, .003)
    return P.d, P.m


VARIANTES = ('oficina', 'corredor')
PARTES = [Pz('cabeza', cabeza, (-.140, 1.400, -.170), (.140, 1.800, .120), 3600, atlas='zombi', paso=.00095)]
DETALLE = {}
MALLA = {}
VISTAS = [((0, 1.66, .75), (0, 1.62, .0), 30, 460, 900, ['cabeza']), ((.55, 1.70, .45), (0, 1.62, .0), 32, 460, 900, ['cabeza']), ((.18, 1.66, .62), (0, 1.63, .02), 34, 560, 560, ['cabeza']), ((-.5, 1.62, -.40), (0, 1.62, .02), 30, 340, 340, ['cabeza']), ((0, 1.62, .70), (0, 1.62, .02), 30, 340, 340, ['cabeza'])]
