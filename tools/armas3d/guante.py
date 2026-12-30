"""Texturas del guante y la manga (una sola para todas las manos). python guante.py BASE
Lee mano.npz y manga.npz de manos_base.py; deja mano_{color,normal,orm}.png y relieve.npy (lo grueso, para la silueta),
y los AVIF para empacar-mano.mjs."""
import sys, numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, zoom
from PIL import Image
from sdf import F, fbm, v3
from avif import guardar
import manos as MN
B = sys.argv[1]; K = 2; W = 1024 * K; LADO = dict(color=1536, normal=1024, orm=512)
z = np.load(B + '/mano.npz'); VI = z['vi']; V, N, w, T = z['v'][VI] + z['n'][VI] * .0009, z['n'][VI], z['w'][VI], z['t']; H, PU = z['h'], z['puntas']; m0 = MN.Mano(B, 1)
s5 = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)); borde = lambda d, a: s5(-d / a + .5)
JO = [(d, [1 + d * 3 + k for k in range(3)]) for d in range(5)]


def forma(P, Nn, w, fino=True):
    """Relieve en metros y material (0 tela, 1 caucho, 2 cuero, 3 correa) en cada punto de la mano en reposo."""
    P = P.astype(F); n = len(P); h = np.zeros(n); mat = np.zeros(n, np.int8); x, y, zz = P.T; a = lambda *k: fbm(P, *k) - .5; cos = np.zeros(n); borra = a(60, 3)
    dor = -Nn[:, 1]                                                                              # 1 = dorso
    def placa(d, alto, m, r=.0012, cost=True):                                                  # pieza cosida: borde redondo y puntadas por dentro
        nonlocal h, mat, cos; k = borde(d, r * 2); h = h * (1 - k * .8) + alto * k; mat = np.where(d < 0, m, mat).astype(np.int8)
        if cost and fino: cos = np.maximum(cos, np.exp(-((d + .0022) / .00035) ** 2) * (np.sin((x + zz * .73 + y) * 2 * np.pi / .0021) > -.35)); h -= .0004 * np.exp(-((d + .0022) / .0005) ** 2)
    # arrugas grandes de la tela y la palma
    h += .0011 * (np.abs(fbm(P * v3(1, 1.4, .8), 55, 3) - .5) * -2 + .3) + .0004 * a(160, 2)
    fd = w[:, 1:].reshape(n, 5, 3); dedo = fd.sum(2)
    for d, js in JO:                                                                            # por dedo: pliegues en las coyunturas, almohadillas y costura lateral
        c = [H[j] for j in js] + [PU[d]]; en = dedo[:, d] > .45; lado = np.zeros(n)
        for k in range(3):
            u = m0.hu[js[k]]; e = np.cross(m0.ej[js[k]], u); q = P - c[k]; t = q @ u; LL = np.linalg.norm(c[k + 1] - c[k]); arr = -(Nn @ e); la = q @ m0.ej[js[k]]; ce = fd[:, d, k] > .5
            if k or d == 0:
                wv = t + .0011 * np.sin(la * 260 + d * 2.1 + k) + .0065 * a(48, 2) + .003 * a(130, 2); pl = sum(np.exp(-((wv - o) / .0009) ** 2) * g for o, g in ((-.0050, .5), (-.0012, 1), (.0020, .8), (.0056, .5))) * np.clip(a(75, 2) * 5 + .75, 0, 1); h -= .0008 * pl * en * (.35 + .65 * (arr > -.2)) * (np.abs(t) < .008)
            lado = np.where(ce, arr, lado)
            if k < 2 and not (d == 0 and k == 0):                                                # refuerzo del dorso de la falange
                dd = np.maximum(np.abs(t - LL * (.56 if k == 0 else .5)) - LL * (.33 if k == 0 else .34), np.abs(la) - (.0078 if k == 0 else .0068)); dd = np.where((arr > .05) & en, dd, .01); placa(dd, .0019, 1)
                if fino: h += np.where(dd < -.003, .0005 * np.cos((t - LL * .5) / .0030 * 2 * np.pi), 0)
            if k == 2: yem = (arr < -.1) & ce & (t > .001); mat = np.where(yem, 2, mat).astype(np.int8); h += .0004 * yem
        if fino: g = np.exp(-(lado / .10) ** 2) * en; h -= .0006 * np.exp(-(lado / .055) ** 2) * en - .0003 * g; cos = np.maximum(cos, np.exp(-((np.abs(lado) - .16) / .035) ** 2) * en * (np.sin((x + zz) * 2 * np.pi / .0021) > -.3) * .8)
    pal = w[:, 0] > .4
    # palma: cuero gastado con un refuerzo en la base del pulgar
    dp = np.maximum(np.abs(x - .062 + .002 * np.sin(zz * 160)) - .042, np.abs(zz - .004) - .034); dp = np.where((Nn[:, 1] > .1) & pal, dp, .01); placa(dp, .0008, 2)
    dp = np.sqrt(((x - .050) / 1.35) ** 2 + (zz + .022) ** 2) - .0155; placa(np.where((Nn[:, 1] > -.2) & (dedo[:, 0] + w[:, 0] > .6), dp, .01), .0019, 2)
    for c0, pe in (((.030, -.012), 2.2), ((.080, .0), 9.)): lin = (zz - c0[1]) + (x - c0[0]) * .5 - pe * (x - c0[0]) ** 2; h -= .0006 * np.exp(-(lin / .0009) ** 2) * pal * (Nn[:, 1] > .2)
    # nudillera: una sola pieza de caucho con cuatro lomos
    xn = np.interp(zz, [H[4][2], H[7][2], H[10][2], H[13][2]], [H[4][0], H[7][0], H[10][0], H[13][0]]); zc = np.array([H[j][2] for j in (4, 7, 10, 13)]); za, zb = zc[0] - .0105, zc[-1] + .0085
    X, Z_ = (x - xn + .006) / 1., zz - (za + zb) / 2; q = np.stack([np.abs(X) - .0100, np.abs(Z_) - ((zb - za) / 2 - .006)], -1); dn = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - .0055; dn = np.where(dor > .05, dn, .01)
    lomo = np.max([np.exp(-(((zz - c) / .0066) ** 2) ** 1.6 - (X / .0135) ** 4) for c in zc], 0); placa(dn, .0022 + .0034 * lomo, 1, .0016)
    if fino: h += np.where(dn < -.0035, -.0007 * np.exp(-((np.abs(X) - .0068) / .0007) ** 2) - .0006 * np.exp(-(X / .0007) ** 2) * (lomo > .55), 0)
    # dorso: una pieza oscura acanalada entre las costuras, que es lo que más se ve al empuñar
    t = (x - .0155) / .026; an = .0125 + .0065 * np.clip(t, 0, 1); dp = np.maximum(np.abs(x - .0275) - .0135, np.abs(zz - .003 - .10 * (x - .03)) - an) + .0012; dp = np.where((dor > .1) & pal, dp, .01); placa(dp, .0017, 3)
    if fino: h += np.where(dp < -.0032, .00045 * np.cos((x - .0275) / .0042 * 2 * np.pi), 0)
    # tela del dorso: dos costuras curvas y la correa de la muñeca con su lengüeta
    if fino:
        for c in (-.012, .018): l = zz - c - .10 * (x - .03) * np.sign(c); g = (dor > .1) & pal & (x > .016) & (x < xn - .020); h += (.0005 * np.exp(-(l / .0016) ** 2) - .0008 * np.exp(-(l / .0004) ** 2)) * g; cos = np.maximum(cos, np.exp(-((np.abs(l) - .0021) / .0004) ** 2) * g * (np.sin(x * 2 * np.pi / .0021) > -.3))
    if fino: h += .00016 * (fbm(P, 700, 2) - .5) * 2 * (mat != 1) + .00030 * (mat == 2) * a(420, 3) * 2 + np.where(mat == 3, .00012 * np.sin((x + zz) * 2 * np.pi / .0030) * np.sin((x - zz) * 2 * np.pi / .0030), 0)
    return h, mat, cos


def pinta(uv, T, atr, W):
    """Reparte atributos por vértice en la textura."""
    o = np.zeros((W, W, atr.shape[1]), F); q = np.zeros((W, W), bool); u = uv * W
    for t in T:
        c = u[t]; x0, y0 = np.maximum(np.floor(c.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(c.max(0)).astype(int) + 1, W); a, b = c[1] - c[0], c[2] - c[0]; D = a[0] * b[1] - a[1] * b[0]
        if abs(D) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1) + .5 - c[0][0], np.arange(y0, y1) + .5 - c[0][1]); s, r = (gx * b[1] - gy * b[0]) / D, (gy * a[0] - gx * a[1]) / D; i = (s >= -.02) & (r >= -.02) & (s + r <= 1.02) & ((s >= 0) & (r >= 0) & (s + r <= 1) | ~q[y0:y1, x0:x1])
        if i.any(): s, r = s[i][:, None], r[i][:, None]; o[y0:y1, x0:x1][i] = atr[t[0]] * (1 - s - r) + atr[t[1]] * s + atr[t[2]] * r; q[y0:y1, x0:x1] |= i
    return o, q


def relieve(P, N, h, val):
    """Normal en el marco de la textura (u, -v, n) de la superficie P con el relieve h encima."""
    ii = distance_transform_edt(~val, return_distances=False, return_indices=True); e = lambda a: a[ii[0], ii[1]]; Q = P + N * h[..., None]; d = lambda a, k: (np.roll(a, -1, k) - np.roll(a, 1, k)) / 2
    du, dv = d(P, 1), d(P, 0); hu, hv = d(h, 1), d(h, 0); bien = val & np.roll(val, 1, 0) & np.roll(val, -1, 0) & np.roll(val, 1, 1) & np.roll(val, -1, 1)
    T_ = du - N * (du * N).sum(-1, keepdims=True); lu = np.linalg.norm(T_, axis=-1) + 1e-9; B_ = dv - N * (dv * N).sum(-1, keepdims=True); lv = np.linalg.norm(B_, axis=-1) + 1e-9
    n = np.stack([-hu / lu, hv / lv, np.ones_like(h)], -1); n[~bien] = (0, 0, 1); return n / np.linalg.norm(n, axis=-1, keepdims=True)


def sobre(q, S, s, nr, u, v):
    """Superficie de pocos caras (los anillos s) en cada punto de la textura: posición y normal, y la forma fina q en el mismo punto. u: largo, v: vuelta, de 0 a 1."""
    Q, N = MN.rejilla(q, S, s, nr); m = np.interp(u, s, np.arange(len(s))); J = [m, v * nr]
    P, Nn = (np.stack([map_coordinates(a[..., k], J, order=1, mode='nearest') for k in range(3)], -1) for a in (Q, N)); return P, Nn / np.linalg.norm(Nn, axis=-1, keepdims=True)


def fina(q, S, u, v): # la forma fina, cerrada en la vuelta
    NA = q.shape[1]; q = np.concatenate([q[:, -4:], q, q[:, :5]], 1); I = [np.interp(u, S, np.arange(len(S))), v * NA + 4]; return np.stack([map_coordinates(q[..., k], I, order=3, mode='nearest') for k in range(3)], -1)


def tapada(q, otros, n=48, lejos=.05):
    """Cuánto cielo ve cada punto de la tela, contando sus propios pliegues y lo que tenga cerca."""
    import bpy; from mathutils import Vector; from mathutils.bvhtree import BVHTree
    def caras(L, NA, o): return [(o + i * NA + j, o + i * NA + (j + 1) % NA, o + (i + 1) * NA + (j + 1) % NA, o + (i + 1) * NA + j) for i in range(L - 1) for j in range(NA)]
    V, C, o = [], [], 0
    for a in [q] + otros: V.append(a.reshape(-1, 3)); C += caras(a.shape[0], a.shape[1], o); o += a.shape[0] * a.shape[1]
    t = BVHTree.FromPolygons(np.concatenate(V).tolist(), C); d1, d2 = np.gradient(q, axis=0), (np.roll(q, -1, 1) - np.roll(q, 1, 1)); N = np.cross(d2, d1); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-12; N *= np.sign(((q - q.mean(1, keepdims=True)) * N).sum())
    g = np.arange(n) + .5; ph = np.arccos(1 - 2 * g / n); th = np.pi * (1 + 5 ** .5) * g; D = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], -1); k = np.zeros(q.shape[:2])
    for i in range(q.shape[0]):
        for j in range(q.shape[1]):
            d = D + N[i, j]; d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9; p = Vector(q[i, j] + N[i, j] * .0008); k[i, j] = np.mean([1. if (h := t.ray_cast(p, Vector(x), lejos)[3]) is None else (h / lejos) ** .7 for x in d.tolist()])
    return k


def manga(col, nor, orm, val):
    b = np.load(B + '/manga.npz'); q, S = b['q'].astype(float), b['S'] - b['S'][0]; hv = int(W * MN.GUV[1]); NA = q.shape[1]; LT = S[-1]; DB = float(b['doblez']); VU = .37
    u, v = np.meshgrid((np.arange(W) + .5) / W * LT, (((np.arange(hv) + .5) / W - .003) / (MN.GUV[1] - .006)), indexing='xy'); q0, _ = MN.manga_base(B); Pb, Nb = sobre(q0, S, MN.AM, MN.NR, u, v % 1); alta = fina(gaussian_filter(q, (.6, .5, 0), mode=('nearest', 'wrap', 'nearest')), S, u, v % 1)
    hs = ((alta - Pb) * Nb).sum(-1); hs = np.clip(hs, -.007, .007); pp = alta.reshape(-1, 3).astype(F); f = lambda *a: fbm(pp, *a).reshape(hv, W); ar = v * VU; cosm = np.zeros_like(hs)
    ao = tapada(gaussian_filter(q, (.6, .5, 0), mode=('nearest', 'wrap', 'nearest')), [np.load(B + '/brazo.npz')['q'][:-12].astype(float)]); ao = map_coordinates(np.concatenate([ao[:, -4:], ao, ao[:, :5]], 1), [np.interp(u, S, np.arange(len(S))), (v % 1) * NA + 4], order=1, mode='nearest')
    borde_ = u - .0045 * np.sin(v * 2 * np.pi + .7) - .002 * np.sin(4 * np.pi * v + 2); dob = s5((DB + .001 - borde_) / .003)                     # el doblez: ahí se ve el revés de la tela, más claro
    def cost(d, donde, dobl=True):
        nonlocal hs, cosm; t = np.sin((u + ar) * 2 * np.pi / .0030) > -.3; hs = hs + (.0007 * np.exp(-(d / .0030) ** 2) - .0011 * np.exp(-(d / .0006) ** 2)) * donde
        for o in ((-.0030, .0030) if dobl else (.0025,)): cosm = np.maximum(cosm, np.exp(-((d - o) / .00055) ** 2) * t * donde)
    ej = lambda c: (v - c + .5) % 1 - .5; cost(ej(.25) * VU, 1 - dob); cost(ej(.72) * VU, dob)
    for c in (.0052, DB * .355, DB * .69): d = borde_ - c - .0011; hs -= .0011 * np.exp(-(d / .0011) ** 2) * dob; cosm = np.maximum(cosm, np.exp(-((d - .0052) / .0005) ** 2) * (np.sin(ar * 2 * np.pi / .0030) > -.3) * dob * (c > .006))
    tr = .00012 * (np.exp(-(((u / .0050) % 1 - .5) / .08) ** 2) + np.exp(-(((ar / .0050) % 1 - .5) / .08) ** 2)); hs = hs + tr + .0005 * (f(260, 3) - .5) + .0008 * (np.abs(f(90, 3) - .5) * -2 + .3)
    ns = relieve(Pb, Nb, hs, np.ones(hs.shape, bool)); ns[:5] = ns[5]; ns[-5:] = ns[-6]; ns[:, :3] = ns[:, 3:4]; ns[:, -3:] = ns[:, -4:-3]; bl = lambda s: gaussian_filter(hs, s, mode=('wrap', 'nearest')); con = np.clip((hs - bl(9 * K)) / .0016, -1, 1) * .6 + np.clip((hs - bl(2.2 * K)) / .0005, -1, 1) * .4
    g = lambda a: a[..., None]; r1, r2, r3 = f(38, 4), f(700, 3), f(16, 4)
    # camuflaje propio: cuatro tonos de monte, con el borde nítido; por el revés queda apagado
    on = pp * v3(1, .8, .8); m1 = (fbm(on, 19, 3) + .10 * (fbm(on, 95, 2) - .5)).reshape(hv, W); m2 = (fbm(on + v3(.31, .17, .05), 24, 3) + .10 * (fbm(on, 110, 2) - .5)).reshape(hv, W); m3 = (fbm(on + v3(.07, .53, .29), 30, 3) + .12 * (fbm(on, 130, 2) - .5)).reshape(hv, W); co = lambda m, c: s5((m - np.quantile(m, c)) / .012 + .5)
    C = np.array([.118, .118, .070]) * np.ones(hs.shape + (3,)); C = C + (np.array([.172, .160, .106]) - C) * g(co(m1, .66)); C = C + (np.array([.056, .066, .040]) - C) * g(co(m2, .62)); C = C + (np.array([.048, .040, .029]) - C) * g(co(m3, .86))
    C = C + (np.array([.165, .152, .108]) - C) * g(dob * .80); C = C * g(1 + (r1 - .5) * .45) * g(1 + (r2 - .5) * .55); fil = np.clip(con * 1.2 + (r2 - .5) * .9 + (r1 - .5) * .7 - .12, 0, 1); hon = np.clip(-con, 0, 1); C = C + (np.array([.30, .275, .20]) - C) * g(fil * .34)
    pv = np.clip((r3 - .50) * 3.2, 0, 1); C = C + (np.array([.17, .130, .085]) - C) * g(pv * .28); man = np.clip((f(21, 4) - .56) * 9, 0, 1) * np.clip(r1 * 2 - .5, 0, 1); C *= g(1 - .30 * man) * g(1 - .30 * hon); C = C + (np.array([.034, .030, .020]) - C) * g(cosm * .75)
    ao = np.clip(ao * 1.12, 0, 1); C *= g(.45 + .55 * ao); R = .93 - .08 * man - .04 * fil; AO = np.clip(ao ** 1.15 * (1 - .35 * hon), .10, 1)
    col[:hv], nor[:hv], orm[:hv] = C * .80, ns, np.stack([AO, R, AO * 0], -1); val[:hv] = True


def piel(col, nor, orm, val):
    x0, y0, an, al = MN.BUV; X0, X1, Y0, Y1 = int((x0 - .010) * W), int((x0 + an + .0095) * W), int((y0 - .008) * W), int((y0 + al + .008) * W); n = (Y1 - Y0, X1 - X0)
    v, u = np.meshgrid(((np.arange(X0, X1) + .5) / W - x0) / an, np.clip(((np.arange(Y0, Y1) + .5) / W - y0) / al, 0, 1) * MN.LP, indexing='xy'); q, S = MN.piel(B, np.pi / 2); Pb, Nb = sobre(q, S, MN.AP, MN.NP, np.clip(u, MN.AP[0], MN.AP[-1]), v % 1); alta = fina(q, S, u, v % 1)
    hs = np.clip(((alta - Pb) * Nb).sum(-1), -.004, .004); pp = alta.reshape(-1, 3).astype(F); f = lambda *a: fbm(pp, *a).reshape(n); g = lambda a: a[..., None]; VU = .215; ar = (v % 1) * VU; dor = .5 - .5 * np.cos(2 * np.pi * v)                                    # 0 palma, 1 dorso
    lin = lambda c, a, k: (((v - c - a * np.sin(u * k + c * 40)) + .5) % 1 - .5) * VU
    # tendones cerca de la muñeca, venas que se abren hacia el codo y pliegues de la muñeca
    fin = s5((.095 - u) / .07); ten = np.exp(-(lin(-.035, .003, 20) / .0032) ** 2) + np.exp(-(lin(.045, .003, 20) / .0030) ** 2) * .8; hs += .0007 * ten * fin
    ve = np.zeros(n)
    for c, a, k, w_, gr in ((.36, .030, 38, .0019, 1.), (.62, .034, 30, .0021, 1.), (.50, .026, 52, .0015, .75), (.16, .024, 44, .0014, .7), (.84, .026, 36, .0015, .7)):
        d = lin(c, a, k) + .004 * (f(45, 2) - .5) * 2; ve = np.maximum(ve, np.exp(-(d / w_) ** 2) * gr * np.clip(.55 + 1.6 * (f(24, 2) - .42), 0, 1)); d2 = d - np.clip(u - .075 - .03 * np.sin(c * 50), 0, 1) * .16; ve = np.maximum(ve, np.exp(-(d2 / (w_ * .8)) ** 2) * gr * .8 * (u > .075))
    hs += .0007 * ve; mus = s5((u - .05) / .08) * (np.exp(-(lin(.40, .02, 12) / .006) ** 2) + .8 * np.exp(-(lin(.70, .02, 10) / .006) ** 2)); hs -= .0007 * mus                                                                       # surcos entre músculos
    r1, r2, r3 = f(48, 4), f(1500, 2), f(20, 3); gr = np.abs(f(620, 2) - .5) * 2; hs += .00022 * (r2 - .5) - .00020 * np.exp(-(gr / .12) ** 2); ns = relieve(Pb, Nb, hs, np.ones(n, bool)); ns[u > MN.AP[-1] - .0006] = (0, 0, 1); ns[:3] = ns[3]; ns[-3:] = ns[-4]; ns[:, :3] = ns[:, 3:4]; ns[:, -3:] = ns[:, -4:-3]
    C = np.array([.315, .170, .104]) * np.ones(n + (3,)); C = C + (np.array([.235, .112, .060]) - C) * g(dor * .55); C = C + (np.array([.40, .165, .105]) - C) * g(np.clip((r3 - .45) * 2.2, 0, 1) * .35); C *= g(1 + (r1 - .5) * .55) * g(1 + (r2 - .5) * .28); C = C + (np.array([.150, .098, .080]) - C) * g(ve * .30); C *= g(1 - .20 * mus)
    lun = np.clip((f(420, 1) - .90) * 14, 0, 1); C *= g(1 - .35 * lun)
    # vello: trazos cortos y finos, más por el dorso
    rg = np.random.default_rng(7); pe = np.zeros(n); esc = W * al / MN.LP; ea = W * an / VU
    for _ in range(3000):
        va = rg.uniform(0, 1); s0 = rg.uniform(.03, .19)
        if rg.uniform() > (.5 - .5 * np.cos(2 * np.pi * va)) ** 1.5 * .95: continue
        L_ = rg.uniform(.005, .011); a_ = rg.normal(.5, .35) * (1 if va > .5 else -1); t = np.linspace(0, 1, 40); cu = rg.normal(0, .4); s_ = s0 + L_ * t * np.cos(a_ + cu * t); x = (va + L_ * t * np.sin(a_ + cu * t) / VU); xi = ((x + .0) * an + x0) * W - X0; yi = (s_ / MN.LP * al + y0) * W - Y0; i = (yi >= 0) & (yi < n[0]) & (xi >= 0) & (xi < n[1]); k = (1 - t[i] * .75) * .8; np.maximum.at(pe, (yi[i].astype(int), xi[i].astype(int)), k)
    pe = np.clip(gaussian_filter(pe, .55) * 1.35, 0, 1); C = C + (np.array([.030, .018, .012]) - C) * g(pe * .50)
    mu = np.clip((f(26, 5) - .53) * 4, 0, 1) * (.35 + .65 * np.clip(f(160, 3) * 2.2 - .5, 0, 1)); C = C + (np.array([.060, .042, .028]) - C) * g(mu * .38)                                                                                 # tierra y pólvora
    for v0, s0, a_, L_ in ((.44, .105, .5, .020), (.58, .132, -.3, .013)): dx, dy = ((v - v0 + .5) % 1 - .5) * VU, u - s0; l, w_ = dx * np.cos(a_) + dy * np.sin(a_), -dx * np.sin(a_) + dy * np.cos(a_) + .0008 * (r1 - .5) * 4; r = np.exp(-(w_ / .00045) ** 2) * s5((L_ - np.abs(l)) / .006); C = C + (np.array([.20, .045, .032]) - C) * g(r * .8); hs += .0002 * r
    ao = np.clip(1 - .72 * np.exp(-np.clip(.171 - u, 0, 1) / .010) - .55 * np.exp(-np.clip(u - .043, 0, 1) / .0045), .12, 1); ao = np.where(u > .171, .18, ao); C *= g(.55 + .45 * ao); R = np.clip(.66 - .06 * (r1 - .5) + .08 * mu, .6, .695)
    # el puño del guante va en los primeros 4 cm: tela, una correa con su lengüeta y el borde ribeteado
    en = u < .0427; h2 = np.zeros(n); an_ = lin(.5, 0, 0); m3 = np.zeros(n, np.int8); co2 = np.zeros(n)
    def tira(d, alto, m):
        nonlocal h2, m3, co2; k = borde(d, .0010); h2 = h2 * (1 - k) + alto * k + h2 * k * .5; m3 = np.where(d < 0, m, m3).astype(np.int8); co2 = np.maximum(co2 * (d > 0), np.exp(-((d + .0016) / .00028) ** 2) * (np.sin((u + ar) * 2 * np.pi / .0021) > -.3)); h2 -= .0003 * np.exp(-((d + .0016) / .0005) ** 2)
    h2 += .0009 * (np.abs(f(70, 3) - .5) * -2 + .3); tira(np.abs(u - .0160) - .0095, .0013, 1); tira(np.maximum(np.abs(u - .0160) - .0085, np.abs(an_ - .012) - .0200), .0026, 2); tira(.0372 - u, .0012, 1); q2 = f(900, 3)
    h2 += np.where(m3 == 1, .00016 * np.sin(u * 2 * np.pi / .0020), .00012 * (q2 - .5)); n2 = relieve(alta, Nb, h2, np.ones(n, bool)); c2 = np.clip((h2 - gaussian_filter(h2, 4 * K)) / .0006, -1, 1); C2 = np.array([(.128, .105, .072), (.030, .030, .029), (.040, .039, .036)])[m3]; G2 = np.array([(.28, .23, .16), (.15, .14, .12), (.17, .16, .14)])[m3]
    C2 = C2 * g(1 + (r1 - .5) * .7) * g(1 + (q2 - .5) * .5); C2 = C2 + (G2 - C2) * g(np.clip(c2 * .8 + (q2 - .5) + (r1 - .5) - .1, 0, 1) * .55); C2 *= g(1 - .45 * np.clip(-c2, 0, 1)); C2 = C2 + (np.array([.24, .20, .13]) - C2) * g(co2 * .75); a2 = np.clip(1 - .6 * np.clip(-c2, 0, 1), .2, 1) * (1 - .3 * np.exp(-u / .0015))
    C = np.where(en[..., None], C2, C); ns = np.where(en[..., None], n2, ns); ao = np.where(en, a2, ao); R = np.where(en, np.array([.90, .86, .80])[m3], R)
    s = np.s_[Y0:Y1, X0:X1]; col[s], nor[s], orm[s] = C * np.where(en, 1, .78)[..., None], ns, np.stack([ao, R, R * 0], -1); val[s] = True


def main():
    np.save(B + '/relieve.npy', forma(m0.v, m0.n, m0.w[:, :16] / m0.w[:, :16].sum(1, keepdims=True).clip(1e-6), False)[0])
    ed = np.unique(np.sort(np.concatenate([VI[T[:, [0, 1]]], VI[T[:, [1, 2]]], VI[T[:, [2, 0]]]]), 1), axis=0); rl = np.load(B + '/relieve.npy'); gr = np.bincount(ed.ravel(), minlength=len(rl)).clip(1)      # sin picos en la silueta
    for _ in range(3): su = np.zeros(len(rl)); np.add.at(su, ed[:, 0], rl[ed[:, 1]]); np.add.at(su, ed[:, 1], rl[ed[:, 0]]); rl = rl * .4 + su / gr * .6
    np.save(B + '/relieve.npy', rl * .85)
    uv = z['uv'] * MN.GUV[0] + (0, MN.GUV[1]); at, val = pinta(uv, T, np.concatenate([V, N, w], 1), W); y, x = np.nonzero(val); P, Nn, ww = at[y, x, :3], at[y, x, 3:6], at[y, x, 6:]; Nn = Nn / np.linalg.norm(Nn, axis=1, keepdims=True)
    h, mat, cos = forma(P, Nn, ww); img = lambda a, f=0.: (lambda o: (o.__setitem__((y, x), a), o)[1])(np.full((W, W) + a.shape[1:], f, F))
    hh = img(h.astype(F)); nor = relieve(img(P), img(Nn), hh, val); vf = val.astype(F)
    bl = lambda s: gaussian_filter(hh * vf, s) / np.maximum(gaussian_filter(vf, s), 1e-3); con = (np.clip((hh - bl(5 * K)) / .0007, -1, 1) * .5 + np.clip((hh - bl(1.6 * K)) / .00025, -1, 1) * .5)[y, x]
    r = lambda *a: fbm(P.astype(F), *a); r1, r2, r3 = r(70, 4), r(900, 3), r(28, 4); fil = np.clip(con + (r2 - .5) * 1.1 + (r1 - .5) * 1.3 - .12, 0, 1); hon = np.clip(-con, 0, 1)
    C = np.array([(.122, .097, .063), (.022, .022, .023), (.046, .036, .028), (.030, .030, .029)])[mat]; R = np.array([.90, .50, .60, .86])[mat]; G = np.array([(.28, .23, .16), (.15, .145, .135), (.19, .150, .110), (.15, .14, .12)])[mat]
    C = C * (1 + (r1 - .5)[:, None] * .7) * (1 + (r2 - .5)[:, None] * .45); C = C + (G - C) * (fil * np.array([.50, .70, .55, .5])[mat])[:, None]
    pol = np.clip((r3 - .47) * 3.6, 0, 1) * np.clip(.7 + con, 0, 1.2); C = C + (np.array([.20, .165, .115]) - C) * (pol * np.array([.18, .30, .30, .30])[mat])[:, None]; R = R + pol * .12 - fil * .06        # polvo pegado
    grasa = np.clip((r(34, 3) - .52) * 5, 0, 1); C *= (1 - .50 * grasa)[:, None]; R -= .16 * grasa * (mat != 1); C *= (1 - .55 * hon)[:, None]; C = C + (np.where((mat == 0)[:, None], np.array([.055, .042, .028]), np.array([.26, .21, .14])) - C) * (cos * .85)[:, None]
    ray = np.clip((fbm(P.astype(F) * v3(1, 1, .07) + v3(0, 0, .3), 1900, 2) - .70) * 9, 0, 1) * (mat == 1); C += .16 * ray[:, None]; AO = np.clip(1 - .75 * hon, .2, 1)
    col, orm = img(C.astype(F)), img(np.stack([AO, R, AO * 0], -1).astype(F))
    manga(col, nor, orm, val); piel(col, nor, orm, val)
    dd, ii = distance_transform_edt(~val, return_indices=True); le = np.clip((dd - 10 * K) / (8 * K), 0, 1)[..., None]; col, orm, nor = (a[ii[0], ii[1]] * (1 - le) + (np.array([0, 0, 1.]) if a is nor else a[val].mean(0)) * le for a in (col, orm, nor))
    nor /= np.linalg.norm(nor, axis=-1, keepdims=True); gm = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
    for n, a in (('color', gm(col)), ('normal', nor * .5 + .5), ('orm', orm)): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{B}/mano_{n}.png'); guardar(f'{B}/mano_{n}.png', f'{B}/mano_{n}.avif', n, LADO[n])


if __name__ == '__main__': main()
