"""Pasa el detalle de la forma fina a texturas de la malla liviana. Uso: python hornear.py arma trabajo lado_arma lado_mano [arma|mano]

Salen por atlas: color, normales y ORM (sombra en R, aspereza en G, metal en B), más mallas con UV.
"""
import sys, json, time, importlib, numpy as np, xatlas
from concurrent.futures import ProcessPoolExecutor
from scipy.ndimage import distance_transform_edt, median_filter
from PIL import Image
from sdf import *
from comun import *

MOD = importlib.import_module(sys.argv[1])
PZ = {z.nombre: z for z in MOD.PARTES}
VARIAN = getattr(MOD, 'VARIANTES', ())                    # otras pinturas de la misma forma
DETALLE = getattr(MOD, 'DETALLE', {})                      # más o menos textura por pieza
T, LA, LM = sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
SOLO = sys.argv[5] if len(sys.argv) > 5 else ''


def leer(n):
    b = open(f'{T}/{n}.leve', 'rb').read()
    nv, nt = np.frombuffer(b, np.uint32, 2)
    return np.frombuffer(b, F, nv * 3, 8).reshape(-1, 3).copy(), np.frombuffer(b, np.uint32, nt * 3, 8 + nv * 12).reshape(-1, 3).copy()


def rayas(p):
    """Rayones finos y sueltos en varias direcciones, donde el arma roza la funda y las manos."""
    r = np.zeros(len(p), F)
    for k, (a, b) in enumerate(((.22, .1), (-.35, .7), (.9, -.3), (1.35, .4))):
        c, s = np.cos(a), np.sin(a); q = np.stack([p[:, 0] * F(.02), p[:, 1] * F(c) - p[:, 2] * F(s), (p[:, 1] * F(s) + p[:, 2] * F(c)) * F(.013)], -1) + v3(0, k * .31, b)
        r = np.maximum(r, np.clip((fbm(q, 1250 + 260 * k, 2) - .715) * 13, 0, 1) * np.clip((fbm(p + v3(k * .7, 0, 0), 75, 2) - .47) * 7, 0, 1))
    return r


def alto(p, m, z):
    """Relieve fino, en metros: grano, punteado del agarre y tejido. No existe en la malla, solo en la textura."""
    h = np.zeros(len(p), F)
    i = m == POLIMERO
    if i.any():
        g = (fbm(p[i], 1500, 2) - .5) * 0.00008
        if z.agarre is not None:
            r, L, f = z.agarre.local(p[i]), z.agarre.LEN, z.agarre.gf * .784
            borde = np.minimum(np.minimum(r[:, 2] - .016, L - .009 - r[:, 2]), f - np.abs(r[:, 1]))
            u, w = r[:, 1] / .00190, r[:, 2] / .00165
            fila = np.round(w)
            du, dw = (u + .5 * (fila % 2)) % 1 - .5, w - fila
            punto = np.clip(1 - (du * du * 3.4 + dw * dw * 2.6) * 2.0, 0, 1)
            g = np.where((borde > 0) & (np.abs(r[:, 0]) < .022), -.00035 * np.clip(borde / .0006, 0, 1) + .00042 * punto, g)
        h[i] = g
    i = m == POLI2
    if i.any(): h[i] = (fbm(p[i], 1500, 2) - .5) * 0.00009
    i = m == INOX
    if i.any(): h[i] = (fbm(p[i] * v3(1, 1, .06), 4200, 2) - .5) * 0.000020 - rayas(p[i]) * .000025 - np.clip((fbm(p[i], 480, 2) - .78) * 9, 0, 1) * .00006
    i = m == MADERA
    if i.any():
        r, L = z.agarre.local(p[i]), z.agarre.LEN
        h[i] = (fbm(r * v3(1, 1, .10), 2600, 2) - .5) * .00009
        # cuadrillado fino en los costados
        borde = np.minimum(np.minimum(r[:, 2] - L * .44, L * .86 - r[:, 2]), .0125 - np.abs(r[:, 1]) - np.abs(r[:, 2] - L * .65) * .16)
        a, b = (r[:, 1] + r[:, 2] * .62) / .0021, (r[:, 1] - r[:, 2] * .62) / .0021
        pico = np.minimum(np.abs(a % 1 - .5), np.abs(b % 1 - .5)) * 2
        h[i] += np.where(borde > 0, -.00030 * np.clip(borde / .0005, 0, 1) + .00042 * np.clip(pico * 1.5, 0, 1), 0)
    i = (m == ACERO) | (m == PAVON)
    if i.any(): h[i] = (fbm(p[i] * v3(1, 1, .12), 5200, 2) - .5) * 0.000022 - rayas(p[i]) * .000022 - np.clip((fbm(p[i], 520, 2) - .80) * 9, 0, 1) * .00005     # rayones con fondo y golpes
    i = m == GUANTE
    if i.any():
        x = p[i]
        a, b, c = x[:, 0] * .8 + x[:, 1] * .6, x[:, 2] * .9 - x[:, 1] * .45, 2 * np.pi / .0025
        g = fbm(x * v3(1, 1.5, .8), 105, 3) - .5
        h[i] = (fbm(x, 260, 3) - .5) * .0008 - np.exp(-(g / .030) ** 2) * .00055               # arrugas finas; el tejido lo pone el juego
    i = m == CUERO
    if i.any(): h[i] = (fbm(p[i], 900, 3) - .5) * .0006
    i = m == MANGA
    if i.any():
        x = p[i]
        W0, br = z.brazo
        t = (x - W0) @ br
        u1 = np.cross(br, v3(0, 0, 1) if abs(br[2]) < .8 else v3(0, 1, 0)); u1 = (u1 / np.linalg.norm(u1)).astype(F); u2 = np.cross(br, u1).astype(F)
        an = np.arctan2((x - W0) @ u1, (x - W0) @ u2)
        h[i] = (fbm(x, 120, 3) - .5) * .0030
    i = m == GOMA
    if i.any(): h[i] = (fbm(p[i], 1600, 2) - .5) * .00010
    return h


TETRA = [(1, -1, -1), (-1, -1, 1), (-1, 1, -1), (1, 1, 1)]


def grad(f, p, e, m=None, z=None):
    n = np.zeros_like(p)
    for s in TETRA:
        q = p + v3(*s) * F(e)
        d = f(q)[0]
        if m is not None: d = d - getattr(MOD, 'alto', alto)(q, m, z)
        n += v3(*s) * d[:, None]
    return n / (largo(n)[:, None] + 1e-12)


def vecinos(z):
    """Piezas que dan sombra sobre esta: las de siempre que la toquen o estén a menos de 2,5 cm."""
    r = []
    for o in PZ.values():
        if o is not z and (o.mejora or o.sin): continue
        if (o.mueve == 'manoi') != (z.mueve == 'manoi'): continue
        if o is not z and z.atlas == 'arma' and o.atlas == 'mano': continue                 # las manos se mueven: no manchan el arma
        if all(o.lo[k] - .025 < z.hi[k] and z.lo[k] - .025 < o.hi[k] for k in range(3)): r.append(o)
    return r


def cerca(o, q):
    """Distancia a una pieza, sin evaluarla lejos de su caja."""
    c, h = (v3(*o.lo) + v3(*o.hi)) / 2, (v3(*o.hi) - v3(*o.lo)) / 2
    far = largo(np.maximum(np.abs(q - c) - h, 0)) + F(.002)
    i = far < .012
    if i.any(): far[i] = o.f(q[i])[0]
    return far


def tono(p, m, conv, oc, z):
    n = len(p)
    col, rug, met = np.zeros((n, 3), F), np.zeros(n, F), np.zeros(n, F)
    r1, r2 = fbm(p, 140, 4), fbm(p, 900, 3)
    ray = fbm(p * v3(1, 1, .06) + v3(0, 0, .3), 2600, 2)
    def pon(mat, c, r, k=0.0):
        i = m == mat
        col[i], rug[i], met[i] = c, r, k
        return i
    gasta = lambda i, a, b, g=.30: np.clip((conv[i] + (r2[i] - .5) * g + (r1[i] - .5) * .25 - a) / (b - a), 0, 1)
    # metal de trabajo: el pavón se pela en los filos hasta el acero vivo, con rayones, golpes, grasa y huellas
    for mat, base, viv, ru in ((ACERO, (.150, .150, .154), (.70, .68, .64), .36), (PAVON, (.088, .092, .102), (.66, .64, .60), .33)):
        i = pon(mat, base, ru, .95)
        if not i.any(): continue
        q = p[i]; gr = fbm(q, 48, 4); filo = gasta(i, .16, .36, .20); roce = np.clip((conv[i] * 1.5 + (gr - .5) * 2.4 + (r2[i] - .5) * .30 - .40) * 2.6, 0, 1) * .42
        w = np.clip(np.maximum(np.maximum(filo, roce), rayas(q) * .42), 0, 1); hu = np.clip((fbm(q * v3(1, .7, .5), 130, 3) - .50) * 4.5, 0, 1); ox = np.clip((fbm(q, 330, 3) - .62) * 9, 0, 1) * np.clip((gr - .50) * 6, 0, 1) * (1 - w)
        col[i] = col[i] * (1 + (r1[i] - .5) * .7)[:, None] * (1 - w[:, None]) + v3(*viv) * (w * (.80 + .4 * r2[i]))[:, None]; col[i] = col[i] * (1 - .55 * ox[:, None]) + v3(.105, .050, .024) * (.55 * ox)[:, None]
        rug[i] = ru + .22 * hu + .12 * (r2[i] - .5) - .10 * w * (1 - hu) + .25 * ox; met[i] = .95 - .55 * ox
    i = pon(POLIMERO, (.030, .031, .033), .60)
    # filos claros, rayones finos y polvo en las partes planas
    w = np.clip(gasta(i, .20, .55) + np.clip((ray[i] - .68) * 7, 0, 1) * .40 * np.clip((r1[i] - .40) * 4, 0, 1), 0, 1); pv = np.clip((fbm(p[i], 60, 4) - .50) * 4, 0, 1)
    col[i] = col[i] * (1 + (r1[i] - .5)[:, None] * .7) + v3(.130, .126, .120) * w[:, None] + v3(.040, .035, .027) * (pv * .55)[:, None]
    rug[i] = .52 + .22 * pv + .14 * (r1[i] - .5) - .12 * w
    i = pon(CANON, (.60, .59, .57), .27, 1.0)
    col[i] *= (1 - .35 * np.clip((r1[i] - .45) * 3, 0, 1))[:, None]; rug[i] += .14 * (r2[i] - .3)
    i = pon(GOMA, (.034, .034, .035), .78)
    col[i] *= (1 + r1[i] * .6)[:, None]
    i = pon(GUANTE, (.052, .055, .058), .84)
    col[i] = col[i] * (1 + (r2[i] - .5)[:, None] * .7) + v3(.150, .140, .118) * (gasta(i, .20, .62) * .8)[:, None] + v3(.060, .050, .034) * (np.clip((r1[i] - .53) * 3, 0, 1) * .5)[:, None]
    i = pon(CUERO, (.175, .112, .060), .58)
    w = gasta(i, .20, .75) * .7
    col[i] = col[i] * (1 + (r1[i] - .5)[:, None] * 1.0) + v3(.085, .070, .050) * w[:, None]
    i = pon(MANGA, (.165, .160, .108), .93)
    if i.any():                                                                              # tres tonos, como el uniforme de Guerra
        q = p[i] + v3(.008, .008, .008) * (fbm(p[i], 90, 2) - .5)[:, None] * 2
        for k, (es, c, lim) in enumerate((((1, 1, 1.8), (.082, .092, .060), .505), ((1.2, 1, 1.6), (.118, .092, .058), .555), ((1, 1.3, 2.2), (.034, .038, .030), .620))):
            t = np.clip((fbm(q * v3(*es) + v3(k * 3.7, 0, k), (26, 34, 50)[k], 2) - lim) * 40, 0, 1)[:, None]; col[i] = col[i] * (1 - t) + v3(*c) * t
        col[i] = col[i] * (1 + (r1[i] - .5)[:, None] * .5) * (1 + (r2[i] - .5)[:, None] * .3) + v3(.050, .046, .034) * (gasta(i, .20, .7) * .8)[:, None]
    i = pon(INOX, (.34, .335, .325), .34, 1.0)
    if i.any():                                                                              # acero sin pavón, viejo: opaco en los planos, pulido en los filos, negro de pólvora en los rincones
        q = p[i]; w = np.clip(np.maximum(gasta(i, .15, .38, .25), rayas(q) * .55), 0, 1); gr = np.clip((fbm(q * v3(1, 1, .6), 55, 5) - .44) * 3.4, 0, 1); hu = np.clip((fbm(q * v3(1, .7, .5), 150, 3) - .48) * 4, 0, 1); ox = np.clip((fbm(q, 260, 3) - .63) * 9, 0, 1) * gr * (1 - w); pol = np.clip((.80 - oc[i]) * 2.2, 0, 1)
        col[i] = col[i] * (1 - .42 * gr - .22 * hu)[:, None] * (1 - .55 * pol)[:, None] * (1 - w[:, None]) + v3(.70, .69, .67) * w[:, None]; col[i] = col[i] * (1 - .5 * ox[:, None]) + v3(.120, .062, .030) * (.5 * ox)[:, None]
        rug[i] = .30 + .16 * gr + .14 * hu + .10 * (ray[i] - .5) - .08 * w + .2 * ox + .15 * pol; met[i] = 1 - .5 * ox
    i = pon(MADERA, (.20, .080, .034), .42)
    if i.any():
        q = z.agarre.local(p[i])
        v = np.sin((q[:, 1] * 420 + q[:, 0] * 260 + fbm(q * v3(1, 1, .16), 210, 3) * 26))
        v2 = fbm(q * v3(1, 1, .05), 1700, 2)
        col[i] = col[i] * (.78 + .30 * v + .55 * (v2 - .5))[:, None] * (1 + .35 * gasta(i, .3, .9))[:, None]; rug[i] = .38 + .16 * v2
    i = pon(ROJO, (.42, .020, .016), .42)
    col[i] *= (1 + (r1[i] - .5) * .5)[:, None]
    i = pon(LATON, (.80, .56, .24), .30, 1.0)
    col[i] *= (1 - .35 * np.clip((r1[i] - .45) * 3, 0, 1))[:, None]; rug[i] += .16 * (r2[i] - .3)
    i = pon(POLI2, (.150, .118, .078), .64)
    w = gasta(i, .24, .70) * .7
    col[i] = col[i] * (1 + (r1[i] - .5)[:, None] * .5) + v3(.09, .075, .055) * w[:, None]; rug[i] += .18 * (r1[i] - .5) - .10 * w
    pon(NEGRO, (.012, .012, .013), .75)
    i = pon(HUESO, (.56, .515, .425), .34)                                                       # la pintura clara de Encierro Z: filos pelados, golpes y grasa
    if i.any():
        w = gasta(i, .26, .40, .55); w = np.maximum(w, np.clip((fbm(p[i], 420, 3) - .665) * 30, 0, 1) * np.clip((r1[i] - .42) * 5, 0, 1)); ry = np.clip((ray[i] - .72) * 9, 0, 1) * .45
        gr = np.clip((fbm(p[i] * v3(1, 1, .5), 48, 4) - .47) * 3.2, 0, 1)
        col[i] = col[i] * (1 + (r1[i] - .5) * .22 - .34 * gr - .25 * ry)[:, None] * (1 - v3(0, .03, .10) * gr[:, None])
        col[i] = col[i] * (1 - w[:, None]) + v3(.115, .112, .108) * w[:, None]
        rug[i] = .30 + .30 * gr + .10 * (r2[i] - .5) + .14 * w; met[i] = .55 * w
    i = pon(VIDRIO, (.02, .02, .02), .07, .85)                                                    # capa antirreflejo: de verde azulado a ámbar
    k = np.clip((p[i][:, 0] * .8 + p[i][:, 1] - .004) / .030 + .5, 0, 1)[:, None]; col[i] = v3(.030, .165, .180) * (1 - k) + v3(.360, .150, .020) * k
    pon(PINTURA, (.78, .80, .72), .50); pon(NARANJA, (.85, .20, .02), .45)
    # mugre donde casi no entra luz
    s = np.clip((.62 - oc) * 1.5, 0, 1) * (.55 + .45 * r1)
    met *= 1 - .55 * s; rug += (.86 - rug) * s * .6
    return col * (1 - .30 * s)[:, None], np.clip(rug, .06, 1), met


def bloque(a):
    nombre, p, nl = a
    z = PZ[nombre]; f = z.f
    tela = z.atlas != 'arma'; tr = F(max(.0009, z.paso * 1.6))
    for _ in range(3): p = p - nl * np.clip(f(p)[0], -tr, tr)[:, None]
    d, m = f(p)
    p = p - grad(f, p, 2e-4) * d[:, None]
    m = f(p)[1]
    n0 = grad(f, p, 6e-4 if not tela else 1e-3)
    n = grad(f, p, 1.4e-4 if not tela else 2.6e-4, m, z)
    # bordes: cuánto se aleja la superficie al caminar de lado
    t1 = np.cross(n0, np.where(np.abs(n0[:, :1]) < .7, v3(1, 0, 0), v3(0, 1, 0))); t1 /= largo(t1)[:, None] + F(1e-9)
    t2 = np.cross(n0, t1)
    e, c = F(.0007 if not tela else .003), 0
    for k in range(6):
        w = k * np.pi / 3
        c = c + np.maximum(f(p + (t1 * F(np.cos(w)) + t2 * F(np.sin(w))) * e)[0], 0) / e
    c = c / 6 * 2.2
    # sombra ambiental: varios conos alrededor de la normal contra todas las piezas vecinas
    fs = vecinos(z)
    oc = np.zeros(len(p), F)
    dirs = [(n0, 1.0)] + [((n0 * F(.55) + (t1 * F(np.cos(w)) + t2 * F(np.sin(w))) * F(.835)), .75) for w in np.arange(5) * 2 * np.pi / 5]
    for v, peso in dirs:
        ab = np.ones(len(p), F)
        for s in (.0012, .0035, .009, .021) if not tela else (.003, .008, .018, .038):
            q = p + n0 * F(3e-4) + v * F(s)
            dm = np.min([cerca(o, q) for o in fs], 0)
            ab = np.minimum(ab, np.clip(dm / (s * .62) + .08, 0, 1))
        oc += ab * F(peso)
    oc /= 1 + 5 * .75
    oc = np.where(m == VIDRIO, np.maximum(oc, F(.9)), oc) if z.atlas == 'arma' else oc              # el vidrio refleja aunque esté metido en el tubo
    col, rug, met = getattr(MOD, 'tono', tono)(p, m, c, oc, z)
    return n, np.concatenate([col] + [MOD.tono(p, m, c, oc, z, v)[0] for v in VARIAN], 1), oc, rug, met


def main():
    pool = ProcessPoolExecutor(4)
    info = {}
    for atlas, lado in (('zombi', LA),) if 'zombi' in {z.atlas for z in PZ.values()} else (('arma', LA), ('mano', LM)):
        if SOLO and atlas != SOLO: continue
        t0 = time.time()
        noms = [n for n in PZ if PZ[n].atlas == atlas]
        mall = [leer(n) for n in noms]
        co, po = xatlas.ChartOptions(), xatlas.PackOptions()
        co.max_iterations = 4; co.normal_deviation_weight = 1.2; co.roundness_weight = .05; co.max_cost = 3.2
        po.padding = max(2, lado // 340); po.bilinear = True; po.rotate_charts = True; po.bruteForce = True
        # con el tamaño fijo se busca la mayor nitidez que cabe en una sola textura
        po.resolution = lado; po.bruteForce = atlas != 'zombi'; mejor = None
        a, b = (lado * .04, lado * getattr(MOD, 'DENSIDAD', 1.0)) if atlas == 'zombi' else (lado * .5, lado * 4.0)
        for _ in range(9 if atlas == 'zombi' else 7):
            po.texels_per_unit = (a + b) / 2
            X = xatlas.Atlas()
            for nom, (v, t) in zip(noms, mall): X.add_mesh(v * F(DETALLE.get(nom, 1)), t)
            X.generate(co, po)
            if X.atlas_count == 1 and max(X.width, X.height) <= lado: mejor = (X, po.texels_per_unit); a = po.texels_per_unit
            else: b = po.texels_per_unit
        X = mejor[0]
        W = H = lado
        esc = 1.0
        P, N = np.zeros((H, W, 3), F), np.zeros((H, W, 3), F)
        Tt, Bb = np.zeros((H, W, 3), F), np.zeros((H, W, 3), F)
        quien = np.full((H, W), -1, np.int16)
        yy, xx = np.mgrid[0:H, 0:W]
        for k, nom in enumerate(noms):
            vm, tri, uv = X[k]
            v = mall[k][0][vm]
            uvp = uv.astype(np.float64) * lado
            e1, e2 = v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]]
            fn = np.cross(e1, e2)
            nv = np.zeros_like(v)
            for j in range(3): np.add.at(nv, tri[:, j], fn)
            nv /= largo(nv)[:, None] + 1e-15
            np.savez(f'{T}/{nom}.npz', v=v, n=nv, uv=(uvp / [W, H]).astype(F), t=tri.astype(np.uint32))
            s1, s2 = uvp[tri[:, 1]] - uvp[tri[:, 0]], uvp[tri[:, 2]] - uvp[tri[:, 0]]
            for a in range(len(tri)):
                c = uvp[tri[a]]
                x0, y0 = np.maximum(np.floor(c.min(0) - 1).astype(int), 0); x1, y1 = np.minimum(np.ceil(c.max(0) + 1).astype(int), lado)
                den = s1[a][0] * s2[a][1] - s1[a][1] * s2[a][0]
                if abs(den) < 1e-9 or x1 <= x0 or y1 <= y0: continue
                gx, gy = xx[y0:y1, x0:x1] + .5 - c[0][0], yy[y0:y1, x0:x1] + .5 - c[0][1]
                b1 = (gx * s2[a][1] - gy * s2[a][0]) / den; b2 = (gy * s1[a][0] - gx * s1[a][1]) / den
                tol = .75 / max(np.sqrt(abs(den)), 1)
                o = (b1 >= -tol) & (b2 >= -tol) & (b1 + b2 <= 1 + tol)
                dentro = (b1 >= 0) & (b2 >= 0) & (b1 + b2 <= 1)
                q = quien[y0:y1, x0:x1]
                o &= dentro | (q < 0)
                if not o.any(): continue
                w1, w2 = b1[o][:, None], b2[o][:, None]
                i = tri[a]
                P[y0:y1, x0:x1][o] = v[i[0]] + w1 * e1[a] + w2 * e2[a]
                nn = nv[i[0]] * (1 - w1 - w2) + nv[i[1]] * w1 + nv[i[2]] * w2
                nn = (nn / (largo(nn)[:, None] + 1e-12)).astype(F)
                N[y0:y1, x0:x1][o] = nn
                # mismo marco que arma Three.js por píxel (getTangentFrame); en glTF la bitangente mira al revés
                q1p, q0p = np.cross(e2[a], nn), np.cross(nn, e1[a])
                tt = q1p * s1[a][0] + q0p * s2[a][0]; bb = q1p * s1[a][1] + q0p * s2[a][1]
                es = 1 / np.sqrt(np.maximum((tt * tt).sum(-1), (bb * bb).sum(-1)) + 1e-30)[:, None]
                Tt[y0:y1, x0:x1][o] = tt * es; Bb[y0:y1, x0:x1][o] = -bb * es
                q[o] = k
        val = quien >= 0
        col, orm, nor = np.zeros((H, W, 3 + 3 * len(VARIAN)), F), np.zeros((H, W, 3), F), np.zeros((H, W, 3), F)
        tar, idx = [], []
        for k, nom in enumerate(noms):
            y, x = np.nonzero(quien == k)
            for s in range(0, len(y), 24000):
                a = slice(s, s + 24000)
                tar.append((nom, P[y[a], x[a]], N[y[a], x[a]])); idx.append((y[a], x[a]))
        for (y, x), (n, c, oc, ru, me) in zip(idx, pool.map(bloque, tar)):
            ok = np.isfinite(n).all(-1) & np.isfinite(c).all(-1) & np.isfinite(oc) & np.isfinite(ru) & np.isfinite(me) & (c[:, :3].max(-1) > 1e-4)
            val[y[~ok], x[~ok]] = False                                                     # punto suelto sin dato: toma el del vecino
            n, c, oc, ru, me = (np.nan_to_num(v) for v in (n, c, oc, ru, me))
            nl, t, b = N[y, x], Tt[y, x], Bb[y, x]
            M = np.stack([t, b, nl], -1).astype(np.float64)
            de = np.abs(np.linalg.det(M)); mal = de < 1e-3
            M[mal] = np.eye(3)
            s = np.linalg.solve(M, n[..., None].astype(np.float64))[..., 0]; s[mal] = (0, 0, 1)
            s[:, 2] = np.maximum(s[:, 2], .12); s /= np.sqrt((s * s).sum(-1))[:, None]
            nor[y, x] = s; col[y, x] = c; orm[y, x] = np.stack([oc, ru, me], -1)
        # se extiende el borde 10 px (para los mipmaps) y lejos queda un valor plano, que comprime mejor
        dd, ii = distance_transform_edt(~val, return_indices=True)
        lejos = np.clip((dd - 6) / 5, 0, 1)[..., None]
        col, orm, nor = (a[ii[0], ii[1]] * (1 - lejos) + (v3(0, 0, 1) if a is nor else a[val].mean(0)) * lejos for a in (col, orm, nor))
        if atlas == 'zombi':                                                                # sin puntos negros sueltos en la sombra; los pliegues quedan
            md = median_filter(orm[..., 0], 9); orm[..., 0] = np.where(orm[..., 0] < md * .40, md * .80, orm[..., 0])
        g = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
        im = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
        im(g(col[..., :3])).save(f'{T}/{atlas}_color.png');
        for k, v in enumerate(VARIAN): im(g(col[..., 3 + 3 * k:6 + 3 * k])).save(f'{T}/{atlas}_color_{v}.png')
        im(orm).save(f'{T}/{atlas}_orm.png'); im(nor * .5 + .5).save(f'{T}/{atlas}_normal.png')
        info[atlas] = dict(uso=round(float(val.mean()), 3), lado=lado)
        print(atlas, X.chart_count, 'islas', round(mejor[1] / 1000, 2), 'px/mm uso', info[atlas]['uso'], 'xatlas', X.width, X.height, f'{time.time() - t0:.0f}s', flush=True)
    json.dump({n: dict(mueve=z.mueve, atlas=z.atlas, mejora=z.mejora, sin=z.sin, apoyo=z.apoyo) for n, z in PZ.items()}, open(f'{T}/partes.json', 'w'))


if __name__ == '__main__': main()
