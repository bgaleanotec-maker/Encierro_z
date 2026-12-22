"""Pasa el detalle de la forma fina a texturas de la malla liviana. Uso: python hornear.py trabajo lado_arma lado_mano

Salen por atlas: color, normales y ORM (sombra en R, aspereza en G, metal en B), más mallas con UV.
"""
import sys, json, time, numpy as np, xatlas
from concurrent.futures import ProcessPoolExecutor
from scipy.ndimage import distance_transform_edt
from PIL import Image
from sdf import *
import pistola as PI
from pistola import PARTES, ACERO, POLIMERO, CANON, GUANTE, MANGA, PINTURA, NARANJA, GOMA, CUERO, VIDRIO

T, LA, LM = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
SOLO = sys.argv[4] if len(sys.argv) > 4 else ''


def leer(n):
    b = open(f'{T}/{n}.leve', 'rb').read()
    nv, nt = np.frombuffer(b, np.uint32, 2)
    return np.frombuffer(b, F, nv * 3, 8).reshape(-1, 3).copy(), np.frombuffer(b, np.uint32, nt * 3, 8 + nv * 12).reshape(-1, 3).copy()


def alto(p, m):
    """Relieve fino, en metros: grano, punteado del agarre y tejido. No existe en la malla, solo en la textura."""
    h = np.zeros(len(p), F)
    q = PI.local(p)
    i = m == POLIMERO
    if i.any():
        r = q[i]
        g = (fbm(p[i], 1500, 2) - .5) * 0.00008
        zona = (r[:, 2] > .016) & (r[:, 2] < PI.LEN - .009) & (np.abs(r[:, 1]) < .0185)
        borde = np.minimum(np.minimum(r[:, 2] - .016, PI.LEN - .009 - r[:, 2]), .0185 - np.abs(r[:, 1]))
        u, w = r[:, 1] / .00190, r[:, 2] / .00165
        fila = np.round(w)
        du, dw = (u + .5 * (fila % 2)) % 1 - .5, w - fila
        punto = np.clip(1 - (du * du * 3.4 + dw * dw * 2.6) * 2.0, 0, 1)
        h[i] = np.where(zona, -.00035 * np.clip(borde / .0006, 0, 1) + .00042 * punto, g)
    i = m == ACERO
    if i.any(): h[i] = (fbm(p[i] * v3(1, 1, .12), 5200, 2) - .5) * 0.000022
    i = m == GUANTE
    if i.any():
        x = p[i]
        a, b, c = x[:, 0] * .8 + x[:, 1] * .6, x[:, 2] * .9 - x[:, 1] * .45, 2 * np.pi / .0025
        h[i] = .00024 * np.sin(a * c) * np.sin(b * c) + (fbm(x, 260, 3) - .5) * .0011
    i = m == CUERO
    if i.any(): h[i] = (fbm(p[i], 900, 3) - .5) * .0006
    i = m == MANGA
    if i.any():
        x = p[i]
        t = (x - PI.W0) @ PI.BRAZO
        an = np.arctan2(x[:, 1] - PI.W0[1] - t * PI.BRAZO[1], x[:, 0] - PI.W0[0] - t * PI.BRAZO[0])
        h[i] = .00018 * np.sin((t + an * .042) * 2 * np.pi / .0030) + (fbm(x, 120, 3) - .5) * .0032
    i = m == GOMA
    if i.any(): h[i] = (fbm(p[i], 1600, 2) - .5) * .00010
    return h


TETRA = [(1, -1, -1), (-1, -1, 1), (-1, 1, -1), (1, 1, 1)]


def grad(f, p, e, m=None):
    n = np.zeros_like(p)
    for s in TETRA:
        q = p + v3(*s) * F(e)
        d = f(q)[0]
        if m is not None: d = d - alto(q, m)
        n += v3(*s) * d[:, None]
    return n / (largo(n)[:, None] + 1e-12)


def vecinos(nombre):
    """Piezas que dan sombra sobre esta."""
    base = ['corredera', 'canon', 'armazon', 'gatillo']
    if nombre in ('mano', 'manga'): return ['mano', 'manga', 'armazon', 'corredera']
    if nombre in ('corredera', 'canon', 'gatillo', 'armazon'): return base
    return base + [nombre]


def tono(p, m, conv, oc):
    n = len(p)
    col, rug, met = np.zeros((n, 3), F), np.zeros(n, F), np.zeros(n, F)
    r1, r2 = fbm(p, 140, 4), fbm(p, 900, 3)
    ray = fbm(p * v3(1, 1, .06) + v3(0, 0, .3), 2600, 2)
    def pon(mat, c, r, k=0.0):
        i = m == mat
        col[i], rug[i], met[i] = c, r, k
        return i
    gasta = lambda i, a, b, g=.30: np.clip((conv[i] + (r2[i] - .5) * g + (r1[i] - .5) * .25 - a) / (b - a), 0, 1)
    i = pon(ACERO, (.165, .169, .178), .40, .92)
    w = gasta(i, .17, .46)
    suc = np.clip((r1[i] - .46) * 3.0, 0, 1)
    rasg = np.clip((ray[i] - .70) * 9, 0, 1) * .35
    w = np.clip(w + rasg * (1 - w), 0, 1)
    col[i] = col[i] * (1 + (r1[i] - .5)[:, None] * .5) * (1 - w[:, None]) + v3(.62, .61, .58) * w[:, None]
    rug[i] = .31 + .20 * suc + .10 * (r2[i] - .5) - .06 * w
    i = pon(POLIMERO, (.050, .051, .053), .60)
    w = gasta(i, .24, .70) * .75
    col[i] = col[i] * (1 + (r1[i] - .5)[:, None] * .55) + v3(.095, .093, .090) * w[:, None]
    rug[i] = .60 + .18 * (r1[i] - .5) - .13 * w
    i = pon(CANON, (.60, .59, .57), .27, 1.0)
    col[i] *= (1 - .35 * np.clip((r1[i] - .45) * 3, 0, 1))[:, None]; rug[i] += .14 * (r2[i] - .3)
    i = pon(GOMA, (.034, .034, .035), .78)
    col[i] *= (1 + r1[i] * .6)[:, None]
    i = pon(GUANTE, (.090, .090, .086), .84)
    col[i] = col[i] * (1 + (r2[i] - .5)[:, None] * .7) + v3(.120, .112, .095) * (gasta(i, .25, .8) * .6)[:, None] + v3(.060, .050, .034) * (np.clip((r1[i] - .53) * 3, 0, 1) * .5)[:, None]
    i = pon(CUERO, (.120, .088, .058), .62)
    w = gasta(i, .20, .75) * .7
    col[i] = col[i] * (1 + (r1[i] - .5)[:, None] * 1.0) + v3(.085, .070, .050) * w[:, None]
    i = pon(MANGA, (.150, .152, .098), .93)
    col[i] = col[i] * (1 + (r1[i] - .5)[:, None] * .8) * (1 + (r2[i] - .5)[:, None] * .35)
    col[i] = col[i] * (1 - .45 * np.clip((fbm(p[i], 34, 3) - .56) * 6, 0, 1))[:, None]      # manchas viejas
    pon(PINTURA, (.78, .80, .72), .50); pon(NARANJA, (.85, .20, .02), .45)
    # mugre donde casi no entra luz
    s = np.clip((.62 - oc) * 1.5, 0, 1) * (.55 + .45 * r1)
    met *= 1 - .55 * s; rug += (.86 - rug) * s * .6
    return col * (1 - .30 * s)[:, None], np.clip(rug, .06, 1), met


def bloque(a):
    nombre, p, nl = a
    f = PARTES[nombre][0]
    tela = nombre in ('mano', 'manga')
    for _ in range(3): p = p - nl * np.clip(f(p)[0], -.0009, .0009)[:, None]
    d, m = f(p)
    p = p - grad(f, p, 2e-4) * d[:, None]
    m = f(p)[1]
    n0 = grad(f, p, 6e-4 if not tela else 1e-3)
    n = grad(f, p, 1.4e-4 if not tela else 2.6e-4, m)
    # bordes: cuánto se aleja la superficie al caminar de lado
    t1 = np.cross(n0, np.where(np.abs(n0[:, :1]) < .7, v3(1, 0, 0), v3(0, 1, 0))); t1 /= largo(t1)[:, None]
    t2 = np.cross(n0, t1)
    e, c = F(.0007 if not tela else .003), 0
    for k in range(6):
        w = k * np.pi / 3
        c = c + np.maximum(f(p + (t1 * F(np.cos(w)) + t2 * F(np.sin(w))) * e)[0], 0) / e
    c = c / 6 * 2.2
    # sombra ambiental: varios conos alrededor de la normal contra todas las piezas vecinas
    fs = [PARTES[v][0] for v in vecinos(nombre)]
    oc = np.zeros(len(p), F)
    dirs = [(n0, 1.0)] + [((n0 * F(.55) + (t1 * F(np.cos(w)) + t2 * F(np.sin(w))) * F(.835)), .75) for w in np.arange(5) * 2 * np.pi / 5]
    for v, peso in dirs:
        ab = np.ones(len(p), F)
        for s in (.0012, .0035, .009, .021) if not tela else (.003, .008, .018, .038):
            q = p + n0 * F(3e-4) + v * F(s)
            dm = np.min([g(q)[0] for g in fs], 0)
            ab = np.minimum(ab, np.clip(dm / (s * .62) + .08, 0, 1))
        oc += ab * F(peso)
    oc /= 1 + 5 * .75
    col, rug, met = tono(p, m, c, oc)
    return n, col, oc, rug, met


def main():
    pool = ProcessPoolExecutor(4)
    info = {}
    for atlas, lado in (('arma', LA), ('mano', LM)):
        if SOLO and atlas != SOLO: continue
        t0 = time.time()
        noms = [n for n in PARTES if PARTES[n][5] == atlas]
        mall = [leer(n) for n in noms]
        co, po = xatlas.ChartOptions(), xatlas.PackOptions()
        co.max_iterations = 4; co.normal_deviation_weight = 1.2; co.roundness_weight = .05; co.max_cost = 3.2
        po.padding = max(2, lado // 340); po.bilinear = True; po.rotate_charts = True; po.bruteForce = True
        po.texels_per_unit = lado * 2.0; mejor = None
        for _ in range(7):                                                              # agranda hasta llenar la textura
            X = xatlas.Atlas()
            for v, t in mall: X.add_mesh(v, t)
            X.generate(co, po)
            m = max(X.width, X.height)
            if m <= lado and (mejor is None or po.texels_per_unit > mejor[1]): mejor = (X, po.texels_per_unit)
            po.texels_per_unit *= (lado / m) * (.997 if m > lado else 1.0) if abs(m - lado) > lado * .01 else 1.006 if m <= lado else .992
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
        col, orm, nor = np.zeros((H, W, 3), F), np.zeros((H, W, 3), F), np.zeros((H, W, 3), F)
        tar, idx = [], []
        for k, nom in enumerate(noms):
            y, x = np.nonzero(quien == k)
            for s in range(0, len(y), 24000):
                a = slice(s, s + 24000)
                tar.append((nom, P[y[a], x[a]], N[y[a], x[a]])); idx.append((y[a], x[a]))
        for (y, x), (n, c, oc, ru, me) in zip(idx, pool.map(bloque, tar)):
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
        g = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
        im = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
        im(g(col)).save(f'{T}/{atlas}_color.png'); im(orm).save(f'{T}/{atlas}_orm.png'); im(nor * .5 + .5).save(f'{T}/{atlas}_normal.png')
        info[atlas] = dict(uso=round(float(val.mean()), 3), lado=lado)
        print(atlas, X.chart_count, 'islas', round(mejor[1] / 1000, 2), 'px/mm uso', info[atlas]['uso'], 'xatlas', X.width, X.height, f'{time.time() - t0:.0f}s', flush=True)
    json.dump({n: dict(grupo=PARTES[n][4], atlas=PARTES[n][5], nivel=PARTES[n][6]) for n in PARTES}, open(f'{T}/partes.json', 'w'))


if __name__ == '__main__': main()
