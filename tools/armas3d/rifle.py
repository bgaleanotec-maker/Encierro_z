"""Carabina de diseño propio: no copia un modelo ni una marca real. Cajón facetado, guardamanos de ocho lados y mira alargada con aumento."""
from comun import *

AG = Agarre((0, -0.074, 0.030), (0, -0.156, -0.0036), gw=0.0140, gf=0.0205, gatillo=(0, -0.0835, 0.066), pulgar=((-0.0205, 0.006, 0.024), (-0.0215, 0.005, 0.046), (-0.0200, 0.004, 0.062)), dedos=(0.29, 0.52, 0.74))
AP = Apoyo((0, -0.0390, 0.330), 0.0205, brazo=(-0.75, -0.40, -0.55), alto=0.0225)
Y = -0.0360                                         # eje del cañón
M0, M1 = v3(0, -0.060, 0.1155), v3(0, -0.178, 0.1370)   # cargador: de arriba a abajo


def ocho(p, y0, z0, z1, hx, hy, c, r):
    """Prisma de ocho lados a lo largo de z."""
    ax, ay = np.abs(p[:, 0]), np.abs(p[:, 1] - F(y0))
    d = cruza(caja(p, (0, y0, (z0 + z1) / 2), (hx, hy, (z1 - z0) / 2), r), (ax - F(hx) + ay - F(hy) + F(c)) * F(0.7071), r)
    return d


def cajon(p):
    P = Pieza(len(p))
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]
    sim = np.stack([ax, y, z], -1)
    # parte de arriba: facetada, con caída atrás
    a = ocho(p, -0.0370, -0.004, 0.194, 0.0130, 0.0165, 0.0050, 0.0014)
    a = cruza(a, -z * 0.60 + y * 0.80 - F(-0.0190), 0.0015)
    P.mas(a, ACERO)
    P.menos(caja(sim, (0.0134, -0.0400, 0.1660), (0.0009, 0.0050, 0.0180), 0.0006), 0.0006)
    # ventana con el cerrojo y deflector
    P.menos(caja(p, (0.0100, -0.0375, 0.1030), (0.0070, 0.0072, 0.0310), 0.0018), 0.0006)
    P.mas(cruza(caja(p, (0.0145, -0.0370, 0.0660), (0.0035, 0.0080, 0.0070), 0.0012), p[:, 0] * 0.75 - z * 0.66 - F(-0.0335), 0.001), ACERO, 0.0012)
    # parte de abajo: boca del cargador acampanada, puente y pasadores
    b = caja(p, (0, -0.0640, 0.0560), (0.0118, 0.0130, 0.0620), 0.0022)
    mz = np.stack([p[:, 0], y + F(0.0660), z - F(0.1175) + (y + F(0.066)) * F(0.18)], -1)
    b = une(b, cruza(caja(mz, (0, 0, 0), (0.0150, 0.0165, 0.0360), 0.0026), ax * 0.80 + mz[:, 1] * 0.60 - F(0.0162), 0.002), 0.0030)
    P.mas(b, POLIMERO, 0.0006)
    P.menos(caja(np.stack([ax, mz[:, 1], mz[:, 2]], -1), (0.0154, -0.0040, 0.0020), (0.0010, 0.0060, 0.0220), 0.0006), 0.0006)
    q = p - M0; d = (M1 - M0) / np.linalg.norm(M1 - M0); fr = np.cross(d, v3(1, 0, 0))
    P.menos(caja(np.stack([q[:, 0], q @ fr, q @ d], -1), (0, 0, 0.02), (0.0112, 0.0315, 0.040), 0.001), 0.0004)
    for zz, yy, r in ((0.0110, -0.0590, 0.0028), (0.0750, -0.0600, 0.0028), (0.0560, -0.0680, 0.0018)):
        P.menos(np.abs(cilindro(p, (-0.03, yy, zz), (0.03, yy, zz), r + 0.0003)) - F(0.0003), 0.0002)
        P.mas(cilindro(p, (-0.0123, yy, zz), (0.0123, yy, zz), r, 0.0004), CANON)
    # selector, retén y botón del cargador
    P.mas(cilindro(p, (-0.0150, -0.0660, 0.0290), (0, -0.0660, 0.0290), 0.0044, 0.0006), CANON)
    P.mas(capsula(p, (-0.0150, -0.0655, 0.0300), (-0.0156, -0.0620, 0.0440), 0.0024, 0.0018), CANON, 0.0008)
    P.mas(caja(p, (-0.0130, -0.0520, 0.0820), (0.0016, 0.0085, 0.0050), 0.0010), CANON)
    P.mas(cilindro(p, (0.0100, -0.0660, 0.0800), (0.0165, -0.0660, 0.0800), 0.0038, 0.0006), CANON)
    # guardamonte
    P.mas(aro_gatillo(p, -0.0850, 0.0640, 0.0135, 0.0230, 0.0080, 0.0050), POLIMERO, 0.0020)
    # riel superior con ranuras
    rl = cruza(caja(p, (0, -0.0182, 0.2110), (0.0104, 0.0036, 0.2130), 0.0008), ax * 0.72 + (y + F(0.0182)) * F(-0.694) - F(0.0074), 0.0004)
    P.mas(rl, ACERO, 0.0004)
    k = np.clip(np.round((z - F(0.0060)) / F(0.0100)), 0, 41)
    P.menos(np.maximum(np.abs(z - F(0.0060) - k * F(0.0100)) - F(0.0023), F(-0.0172) - y), 0.0003)
    # pintura: costados claros, línea roja y rótulo de plantilla
    lat = (ax > F(0.0100)) & (y < F(-0.0235))
    pinta(P, lat & (y > F(-0.0525)) & (z < F(0.1900)), HUESO, (ACERO, POLIMERO)); pinta(P, lat & (np.abs(y + F(0.0540)) < F(0.0010)) & (z < F(0.1900)), ROJO, (ACERO, POLIMERO, HUESO))
    pinta(P, (ax > F(0.0110)) & (y < F(-0.0560)) & (z > F(0.0850)), HUESO, (POLIMERO,))
    iz = p[:, 0] < 0; u = np.where(iz, F(0.0860) - z, z - F(0.0300)); pinta(P, (ax > F(0.0110)) & _Z17(u, y + F(0.0490)), NEGRO, (HUESO,))
    return P.d, P.m


_Z17 = rotulo('EZ·17', 0.0125)


def corredera(p):
    """Manija de carga (atrás, arriba) y cerrojo: se mueven juntos."""
    P = Pieza(len(p))
    ax = np.abs(p[:, 0])
    P.mas(caja(p, (0, -0.0250, -0.0080), (0.0070, 0.0026, 0.0090), 0.0012), CANON)
    t = cruza(caja(p, (0, -0.0250, -0.0120), (0.0205, 0.0036, 0.0052), 0.0016), ax * 0.45 + p[:, 2] * -0.89 - F(0.0190), 0.001)
    P.mas(t, ACERO, 0.0010)
    k = np.clip(np.round((ax - F(0.0130)) / F(0.0021)), 0, 3)
    P.menos(np.maximum(np.abs(ax - F(0.0130) - k * F(0.0021)) - F(0.0005), F(-0.0220) - p[:, 1]), 0.0003)
    P.mas(cilindro(p, (0.0010, -0.0370, 0.0740), (0.0010, -0.0370, 0.1340), 0.0098, 0.0010), CANON)
    P.menos(caja(p, (0.0100, -0.0370, 0.1150), (0.0020, 0.0022, 0.0130), 0.0006), 0.0003)
    return P.d, P.m


def pistolete(p):
    e, q = AG.cuerpo(p, onda=0.0010, panza=0.0008)
    e = np.maximum(e, np.abs(q[:, 2] - F(AG.LEN * 0.46)) - F(AG.LEN * 0.54))
    P = Pieza(len(p)); P.mas(e, POLIMERO)
    P.mas(cadena(p, [(0, -0.0700, 0.0080), (0, -0.0740, -0.0040)], [0.0105, 0.0070], 0.003), POLIMERO, 0.0080)
    P.menos(caja(p, (0, -0.0550, 0.0400), (0.0400, 0.0100, 0.0900), 0.001), 0.0004)
    P.mas(cadena(p, [(0, -0.0740, 0.0670), (0, -0.0815, 0.0660), (0, -0.0880, 0.0630), (0, -0.0930, 0.0590)], [0.0030, 0.0029, 0.0027, 0.0020], 0.002), ACERO)
    return P.d, P.m


def culata(p):
    P = Pieza(len(p))
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]
    P.mas(cilindro(p, (0, -0.0400, -0.1000), (0, -0.0400, 0.0010), 0.0118, 0.0010), ACERO)
    P.mas(cilindro(p, (0, -0.0400, -0.0080), (0, -0.0400, 0.0000), 0.0160, 0.0012), CANON)
    k = np.clip(np.round((z + F(0.0450)) / F(0.0140)), -2, 2)                         # muescas de largo de la culata
    P.menos(cilindro(np.stack([p[:, 0], y, z - k * F(0.0140)], -1), (0, -0.0560, -0.0450), (0, -0.0490, -0.0450), 0.0034), 0.0006)
    # culata esqueleto: lomo redondo que cae hacia atrás, puntal y hueco en medio
    c = v3(0, -0.0410, -0.0800), v3(0, -0.0730, -0.1950)
    lomo = np.sqrt(np.maximum(capsula(p, c[0], c[1], 0.0) ** 2, 0)) - F(0.0138)
    bajo = cadena(p, [(0, -0.0640, -0.0860), (0, -0.0880, -0.1400), (0, -0.1200, -0.1950)], [0.0095, 0.0086, 0.0095], 0.004)
    d = une(lomo, bajo, 0.008)
    d = une(d, caja(p, (0, -0.0960, -0.1960), (0.0105, 0.0330, 0.0090), 0.005), 0.006)
    d = cruza(np.maximum(d, F(-0.2040) - z), z + F(0.0760), 0.003)
    P.mas(d, POLIMERO)
    # apoyo para la mejilla con surcos, línea de molde, dos bandas de goma y tornillos
    e = (c[1] - c[0]) / np.linalg.norm(c[1] - c[0]); t = (p - c[0]) @ e
    P.mas(cruza(np.maximum(lomo - F(0.0016), np.abs(t - F(0.0640)) - F(0.0330)), F(-0.0040) - (y - (c[0][1] + t * e[1])), 0.001), GOMA, 0.0008)
    k = np.clip(np.round((t - F(0.0640)) / F(0.0066)), -4, 4); P.menos(np.maximum(np.maximum(np.abs(t - F(0.0640) - k * F(0.0066)) - F(0.0009), F(-0.0004) - lomo), np.abs(p[:, 0]) - F(0.0100)), 0.0006)
    for tt in (0.0140, 0.1120): P.mas(np.maximum(np.abs(lomo - F(0.0010)) - F(0.0011), np.abs(t - F(tt)) - F(0.0042)), GOMA, 0.0004)
    P.menos(np.maximum(np.abs(p[:, 0]) - F(0.0004), np.maximum(np.abs(lomo) - F(0.0010), np.abs(t - F(0.0640)) * F(-1) + F(0.0350))), 0.0004)
    pinta(P, (np.abs(lomo) < F(0.0020)) & (np.abs(t - F(0.0640)) > F(0.0330)), HUESO, (POLIMERO,)); pinta(P, (np.abs(lomo) < F(0.0020)) & (y < c[0][1] + t * e[1] + F(0.0030)), HUESO, (POLIMERO,))
    pinta(P, (np.abs(t - F(0.0205)) < F(0.0011)) & (np.abs(lomo) < F(0.0020)), ROJO, (HUESO,))
    P.mas(caja(p, (0, -0.0960, -0.2090), (0.0125, 0.0400, 0.0060), 0.0045), GOMA)
    return P.d, P.m


def guardamanos(p):
    P = Pieza(len(p))
    ax = np.abs(p[:, 0]); y, z = p[:, 1], p[:, 2]
    d = ocho(p, -0.0390, 0.1950, 0.4300, 0.0200, 0.0220, 0.0100, 0.0016)
    d = quita(d, cilindro(p, (0, -0.0385, 0.18), (0, -0.0385, 0.45), 0.0155), 0.0004)
    # ranuras alargadas en los costados, abajo y en las diagonales
    k = np.clip(np.round((z - F(0.2280)) / F(0.0345)), 0, 5); zz = z - F(0.2280) - k * F(0.0345)
    lado = np.maximum(np.abs(zz) - F(0.0100), 0)
    ran = np.minimum(np.sqrt(lado ** 2 + (y + F(0.0390)) ** 2) - F(0.0036), np.sqrt(lado ** 2 + p[:, 0] ** 2) - F(0.0036))
    ran = np.where(y > -0.030, np.sqrt(lado ** 2 + (y + F(0.0390)) ** 2) - F(0.0036), ran)
    dg = np.abs(ax * 0.7071 - np.abs(y + F(0.0390)) * 0.7071 - F(-0.0014))
    ran2 = np.sqrt(np.maximum(np.abs(zz) - F(0.0070), 0) ** 2 + dg ** 2) - F(0.0022)
    P.mas(d, POLI2); P.menos(ran, 0.0010); P.menos(np.maximum(ran2, y + F(0.0390)), 0.0008)
    P.menos(np.maximum(np.abs(z - F(0.2020)) - F(0.0007), F(-0.0008) - d), 0.0004); P.menos(np.maximum(np.abs(z - F(0.4230)) - F(0.0007), F(-0.0008) - d), 0.0004)
    P.menos(caja(p, (0, -0.0165, 0.3), (0.0108, 0.0036, 0.2), 0.0004))
    pinta(P, z > 0, HUESO, (POLI2,)); pinta(P, (z > F(0.3920)) & (z < F(0.4205)) & (((z + y * F(0.8) + ax * F(0.6)) / F(0.0130)) % 1 < F(0.5)), NEGRO, (HUESO,))
    pinta(P, np.abs(z - F(0.2055)) < F(0.0014), ROJO, (HUESO,))
    for s in (-1, 1): P.mas(*dado(p, (s * 0.0200, -0.0390, 0.2085), (s, 0, 0), r=0.0030))
    P.mas(cilindro(p, (0, Y, 0.19), (0, Y, 0.43), 0.0092, 0.0008), NEGRO)
    return P.d, P.m


def canon(p):
    P = Pieza(len(p))
    z = p[:, 2]
    rad = np.sqrt(p[:, 0] ** 2 + (p[:, 1] - F(Y)) ** 2); a = np.arctan2(p[:, 1] - F(Y), p[:, 0])
    P.mas(cilindro(p, (0, Y, 0.420), (0, Y, 0.5900), 0.0078, 0.0006), ACERO)
    P.mas(cruza(caja(p, (0, Y + 0.0020, 0.4800), (0.0094, 0.0120, 0.0110), 0.0020), np.abs(p[:, 0]) * 0.8 + np.abs(p[:, 1] - F(Y) - F(0.002)) * 0.6 - F(0.0115), 0.0015), ACERO, 0.0010)
    P.mas(cilindro(p, (0, Y + 0.0105, 0.420), (0, Y + 0.0105, 0.4760), 0.0030, 0.0004), CANON)
    for zz in (0.4745, 0.4855): P.mas(*dado(p, (0, Y - 0.0098, zz), (0, -1, 0), r=0.0020))
    # freno de boca: tres anillos y ventanas
    P.mas(cilindro(p, (0, Y, 0.5840), (0, Y, 0.6290), 0.0108, 0.0012), ACERO, 0.0008)
    for zz in (0.5980, 0.6080, 0.6180):
        P.menos(np.maximum(np.maximum(np.abs(z - F(zz)) - F(0.0030), np.abs(p[:, 1] - F(Y)) - F(0.0052)), F(0.0046) - rad), 0.0008)
    P.menos(np.maximum(np.abs(z - F(0.5890)) - F(0.0006), F(0.0102) - rad), 0.0003)
    P.menos(cilindro(p, (0, Y, 0.560), (0, Y, 0.66), 0.0042), 0.0008)
    return P.d, P.m


MY = 0.0125                                         # altura del centro de la mira
MW, MH = 0.0270, 0.0190                             # medio ancho y medio alto: alargada, como el visor que se ve al apuntar


def capsula2(p, hx, hy):
    """Sección alargada (dos medios círculos y dos rectas) a lo largo de z."""
    q = np.maximum(np.abs(p[:, 0]) - F(hx - hy), 0)
    return np.sqrt(q * q + (p[:, 1] - F(MY)) ** 2) - F(hy)


def mira_cerco(p):
    """La mira con aumento de Encierro Z: cuerpo alargado, visera, aro abierto en cuatro y perilla de aumentos."""
    P = Pieza(len(p))
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    s = capsula2(p, MW, MH)
    per = np.interp(z, [0.040, 0.046, 0.074, 0.088, 0.128, 0.150, 0.168, 0.216], [0.0004, 0.0024, 0.0024, -0.0036, -0.0036, 0.0010, 0.0032, 0.0036]).astype(F)
    # visera: por arriba el frente sale más que por abajo
    fin = F(0.2080) + np.clip((y - F(MY)) * F(0.62), -0.012, 0.012)
    cuerpo = np.maximum((s - per) * F(0.86), np.maximum(F(0.0400) - z, (z - fin) * F(0.85)))
    P.mas(cruza(cuerpo, F(0.0400) - z, 0.0014), HUESO)
    hueco = np.maximum(s + F(0.0030), z - F(0.0560))
    P.menos(hueco, 0.0008, CANON)
    P.menos(np.maximum(s + F(0.0004), F(0.1800) - z), 0.0008, NEGRO)
    # aro trasero de goma y muescas
    P.mas(np.maximum(np.abs(s - F(0.0012)) - F(0.0026), np.abs(z - F(0.0445)) - F(0.0050)) - F(0.0006), GOMA, 0.0004)
    ang = np.arctan2(y - F(MY), x)
    # aro de color, abierto en las cuatro esquinas rectas: el mismo signo de la pantalla
    P.menos(np.maximum(np.abs(z - F(0.0640)) - F(0.0024), F(0.0012) - s), 0.0004)
    pinta(P, (np.abs(z - F(0.0640)) < F(0.0022)) & (np.abs(np.abs(x) - F(0.0170)) < F(0.0090)), ROJO)
    # cinta de peligro en la visera
    pinta(P, (z > F(0.1760)) & (z < fin - F(0.0040)) & (s > F(0.0005)) & (((z * F(1.0) + np.abs(x) * F(0.9) - y * F(0.35)) / F(0.0125)) % 1 < F(0.5)), NEGRO, (HUESO,))
    P.menos(np.maximum(np.abs(z - F(0.1735)) - F(0.0005), F(0.0020) - s), 0.0003)
    # vidrios
    P.mas(np.maximum(s + F(0.0030), np.abs(z - F(0.0590)) - F(0.0030)), VIDRIO)
    P.mas(np.maximum(s + F(0.0010), np.abs(z - F(0.1830)) - F(0.0020)), VIDRIO)
    # perilla de aumentos arriba, con dientes y raya; tapa de la pila a la izquierda
    c0, c1 = (0.0070, MY + MH - 0.0060, 0.1080), (0.0070, MY + MH + 0.0085, 0.1080)
    P.mas(cilindro(p, c0, c1, 0.0112, 0.0012), CANON, 0.0010)
    a2 = np.arctan2(p[:, 2] - F(0.1080), x - F(0.0070)); r2 = np.sqrt((x - F(0.0070)) ** 2 + (z - F(0.1080)) ** 2)
    P.menos(np.maximum(np.maximum(np.abs(((a2 / (2 * np.pi) * 22) % 1) - 0.5) * r2 * F(2 * np.pi / 22) - F(0.0007), F(0.0104) - r2), F(MY + MH + 0.0010) - y), 0.0003)
    pinta(P, (y > F(MY + MH + 0.0080)) & (np.abs(x - F(0.0070)) < F(0.0009)) & (z < F(0.1080)), ROJO)
    P.mas(caja(p, (-0.0085, MY + MH - 0.0012, 0.1080), (0.0062, 0.0030, 0.0150), 0.0016), ACERO, 0.0008)
    k = np.clip(np.round((z - F(0.1080)) / F(0.0044)), -2, 2); P.menos(np.maximum(np.abs(z - F(0.1080) - k * F(0.0044)) - F(0.0007), np.maximum(np.abs(x + F(0.0085)) - F(0.0046), F(MY + MH + 0.0008) - y)), 0.0003)
    P.mas(cilindro(p, (-MW + 0.004, MY, 0.1080), (-MW - 0.0035, MY, 0.1080), 0.0098, 0.0012), CANON, 0.0008)
    P.menos(caja(p, (-MW - 0.0038, MY, 0.1080), (0.0012, 0.0062, 0.0011), 0.0003), 0.0003)
    # soporte: dos garras al riel
    for zz in (0.0830, 0.1420):
        P.mas(cruza(caja(p, (0, -0.0100, zz), (0.0140, 0.0125, 0.0088), 0.0016), np.abs(x) * F(0.86) - y * F(0.5) - F(0.0190), 0.0012), ACERO, 0.0014)
        P.mas(*dado(p, (-0.0138, -0.0140, zz), (-1, 0, 0), r=0.0034, alto=0.0024))
    P.menos(np.maximum(np.abs(x) - F(0.0062), np.maximum(np.abs(z - F(0.1125)) - F(0.0190), y - F(MY - MH - 0.0005))), 0.0010)
    return P.d, P.m


def _cargador(p, largo_extra=0.0):
    d = (M1 - M0) / np.linalg.norm(M1 - M0); fr = np.cross(d, v3(1, 0, 0)); L = float(np.linalg.norm(M1 - M0)) + largo_extra
    q = p - M0
    s = q @ d; f = q @ fr
    if fr[2] < 0: f = -f
    f = f - F(0.35) * (np.maximum(s, 0) ** 2) * F(1.6)                                             # curva hacia adelante
    q = np.stack([q[:, 0], f, s], -1)
    P = Pieza(len(p))
    P.mas(caja(q, (0, 0, L / 2), (0.0108, 0.0300, L / 2), 0.0030), POLI2)
    ax = np.abs(q[:, 0])
    k = np.clip(np.round((f + F(0.0195)) / F(0.0130)), 0, 3)
    P.menos(np.maximum(np.maximum(np.abs(f + F(0.0195) - k * F(0.0130)) - F(0.0022), F(0.0098) - ax), np.abs(s - F(L * 0.62)) - F(L * 0.27)), 0.0008)   # canales
    P.mas(caja(q, (0, 0.0005, L - 0.001), (0.0128, 0.0325, 0.0060), 0.0028), GOMA, 0.0005)
    k = np.clip(np.round((s - F(L * 0.42)) / F(0.0060)), 0, 3)
    P.menos(np.maximum(np.maximum(np.abs(s - F(L * 0.42) - k * F(0.0060)) - F(0.0010), F(0.0100) - ax), F(0.0060) - np.abs(f) + F(0.012)), 0.0005)
    return P.d, P.m


def mano_carg(p):
    # el mismo cargador, en la mano (origen de gun.js: su base)
    return _cargador(p + v3(0, -0.198, 0.134) + v3(0, 0.0, 0.0))


def _arma(p):
    return np.min([cajon(p)[0], guardamanos_macizo(p), pistolete(p)[0]], 0), 0


def guardamanos_macizo(p):
    return ocho(p, -0.0390, 0.1950, 0.4300, 0.0200, 0.0220, 0.0100, 0.0016)


def sil(p):
    P = Pieza(len(p)); P.mas(*silenciador(p, Y, 0.6260, 0.165, 0.0163, 0.0128)); return P.d, P.m


def tope(p):
    P = Pieza(len(p))
    d = cadena(p, [(0, -0.0560, 0.4020), (0, -0.0740, 0.4080), (0, -0.0930, 0.4040)], [0.0125, 0.0118, 0.0100], 0.004)
    P.mas(cruza(d, np.abs(p[:, 0]) - F(0.0102), 0.003), POLIMERO)
    k = np.clip(np.round((p[:, 1] + F(0.0910)) / F(0.0050)), 0, 4)
    P.menos(np.maximum(np.abs(p[:, 1] + F(0.0910) - k * F(0.0050)) - F(0.0008), p[:, 2] - F(0.3970)), 0.0006)
    return P.d, P.m


VISTA = (0.20, 0.82)
m0, m1 = caja_brazo(AG.W0, AG.brazo, 0.07, 0.40, 0.062)
a0, a1 = caja_brazo(AP.W0, AP.brazo, 0.07, 0.42, 0.062)
i0, i1 = caja_brazo(PUNO_W0, PUNO_DIR, 0.07, 0.26, 0.055)
PARTES = [
    Pz('cajon', cajon, (-0.020, -0.104, -0.010), (0.022, -0.012, 0.428), 2700),
    Pz('corredera', corredera, (-0.023, -0.050, -0.020), (0.023, -0.018, 0.138), 420, mueve='corredera'),
    Pz('pistolete', pistolete, (-0.018, -0.172, -0.040), (0.018, -0.062, 0.076), 700, agarre=AG),
    Pz('culata', culata, (-0.019, -0.140, -0.220), (0.019, -0.020, 0.004), 1500, paso=0.0006),
    Pz('guardamanos', guardamanos, (-0.0235, -0.064, 0.186), (0.0235, -0.014, 0.434), 1900),
    Pz('canon', canon, (-0.0135, -0.054, 0.416), (0.0135, -0.018, 0.632), 1000),
    Pz('mira_cerco', mira_cerco, (-0.034, -0.024, 0.036), (0.034, 0.044, 0.222), 2300, paso=0.00045),
    Pz('cargador', _cargador, (-0.016, -0.192, 0.070), (0.016, -0.056, 0.186), 620, mueve='cargador', sin='cargador'),
    Pz('cargador_largo', lambda p: _cargador(p, 0.036), (-0.016, -0.230, 0.070), (0.016, -0.056, 0.204), 700, mueve='cargador', mejora='cargador'),
    Pz('silenciador', sil, (-0.019, -0.056, 0.618), (0.019, -0.016, 0.794), 700, mejora='silenciador'),
    Pz('contrapeso', tope, (-0.014, -0.106, 0.384), (0.014, -0.044, 0.424), 260, mejora='empunadura'),
    Pz('mano', lambda p: AG.mano(p, _arma), (-0.040, -0.220, -0.120), (0.066, -0.050, 0.086), 3700, atlas='mano', paso=0.0007),
    Pz('manga', AG.manga, m0, m1, 950, atlas='mano', brazo=(AG.W0, AG.brazo), paso=0.0011),
    Pz('apoyo', lambda p: AP.mano(p, _arma), (-0.110, -0.142, 0.228), (0.046, -0.010, 0.390), 2700, atlas='mano', apoyo=True, paso=0.0007),
    Pz('apoyo_manga', AP.manga, a0, a1, 750, atlas='mano', apoyo=True, brazo=(AP.W0, AP.brazo), paso=0.0011),
    Pz('recarga', lambda p: puno(p, mano_carg), (-0.050, -0.125, -0.076), (0.040, 0.144, 0.064), 2700, mueve='manoi', atlas='mano', paso=0.0007),
    Pz('recarga_manga', puno_manga, i0, i1, 500, mueve='manoi', atlas='mano', brazo=(PUNO_W0, PUNO_DIR), paso=0.0011),
]
