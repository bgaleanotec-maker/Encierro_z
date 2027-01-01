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
                dd = np.maximum(np.abs(t - LL * (.56 if k == 0 else .5)) - LL * (.33 if k == 0 else .34), np.abs(la) - (.0078 if k == 0 else .0068)); dd = np.where((arr > .05) & en, dd, .01); placa(dd, .0016, 0, .0020)
        if fino: g = np.exp(-(lado / .10) ** 2) * en; h -= .0006 * np.exp(-(lado / .055) ** 2) * en - .0003 * g; cos = np.maximum(cos, np.exp(-((np.abs(lado) - .16) / .035) ** 2) * en * (np.sin((x + zz) * 2 * np.pi / .0021) > -.3) * .8)
    pal = w[:, 0] > .4
    # palma: cuero gastado con un refuerzo en la base del pulgar
    dp = np.maximum(np.abs(x - .062 + .002 * np.sin(zz * 160)) - .042, np.abs(zz - .004) - .034); dp = np.where((Nn[:, 1] > .1) & pal, dp, .01); placa(dp, .0008, 2)
    dp = np.sqrt(((x - .050) / 1.35) ** 2 + (zz + .022) ** 2) - .0155; placa(np.where((Nn[:, 1] > -.2) & (dedo[:, 0] + w[:, 0] > .6), dp, .01), .0019, 2)
    for c0, pe in (((.030, -.012), 2.2), ((.080, .0), 9.)): lin = (zz - c0[1]) + (x - c0[0]) * .5 - pe * (x - c0[0]) ** 2; h -= .0006 * np.exp(-(lin / .0009) ** 2) * pal * (Nn[:, 1] > .2)
    # nudillera: una sola pieza de caucho con cuatro lomos
    xn = np.interp(zz, [H[4][2], H[7][2], H[10][2], H[13][2]], [H[4][0], H[7][0], H[10][0], H[13][0]]); zc = np.array([H[j][2] for j in (4, 7, 10, 13)]); za, zb = zc[0] - .0105, zc[-1] + .0085
    X, Z_ = (x - xn + .006) / 1., zz - (za + zb) / 2; q = np.stack([np.abs(X) - .0100, np.abs(Z_) - ((zb - za) / 2 - .006)], -1); dn = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - .0055; dn = np.where(dor > .05, dn, .01)
    lomo = np.max([np.exp(-(((zz - c) / .0066) ** 2) ** 1.6 - (X / .0135) ** 4) for c in zc], 0); placa(dn, .0012 + .0030 * lomo, 1, .0022)
    if fino: h += np.where(dn < -.0035, -.0007 * np.exp(-((np.abs(X) - .0068) / .0007) ** 2) - .0006 * np.exp(-(X / .0007) ** 2) * (lomo > .55), 0)
    # dorso: los tendones se marcan bajo la tela, de cada nudillo hacia la muñeca
    for j_, c in zip((4, 7, 10, 13), (-.012, -.003, .005, .012)):
        t = np.clip((x - .020) / (H[j_][0] - .020), 0, 1); l = zz - (c + (H[j_][2] - c) * t); h += .0022 * np.exp(-(l / .0042) ** 2) * np.clip((t - .08) * 3, 0, 1) * np.clip((dor - .1) * 2.5, 0, 1) * (w[:, 0] > .3) * (dn > 0)
    # tela del dorso: dos costuras curvas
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
    b = np.load(B + '/manga.npz'); q, S = b['q'].astype(float), b['S'] - b['S'][0]; q[..., 1:] *= MN.FLACA; hv = int(W * MN.GUV[1]); NA = q.shape[1]; LT = S[-1]; VU = .34; VP = .19; LEN = .5; S0 = b['S'][0]
    u, v = np.meshgrid(np.interp((np.arange(W) + .5) / W, MN.EN_U, MN.EN_S), (((np.arange(hv) + .5) / W - .003) / (MN.GUV[1] - .006)), indexing='xy'); q0, _ = MN.manga_base(B); Pb, Nb = sobre(q0, S, MN.AM, MN.NR, u, v % 1); alta = fina(gaussian_filter(q, (.6, .5, 0), mode=('nearest', 'wrap', 'nearest')), S, u, v % 1)
    hs = ((alta - Pb) * Nb).sum(-1); hs = np.clip(hs, -.007, .007); pp = alta.reshape(-1, 3).astype(F); f = lambda *a: fbm(pp, *a).reshape(hv, W); ar = v * VU; cosm = np.zeros_like(hs)
    ao = tapada(gaussian_filter(q, (.6, .5, 0), mode=('nearest', 'wrap', 'nearest')), []); ao = map_coordinates(np.concatenate([ao[:, -4:], ao, ao[:, :5]], 1), [np.interp(u, S, np.arange(len(S))), (v % 1) * NA + 4], order=1, mode='nearest')
    s = u + S0; ej = lambda c: (v - c + .5) % 1 - .5
    def cost(d, donde=1., doble=True): # costura: la tela sube a los lados, se hunde en la línea y lleva puntadas
        nonlocal hs, cosm; t = np.sin((u + ar) * 2 * np.pi / .0032) > -.3; hs = hs + (.0010 * np.exp(-(d / .0034) ** 2) - .0014 * np.exp(-(d / .0007) ** 2)) * donde
        for o in ((-.0032, .0032) if doble else (.0028,)): cosm = np.maximum(cosm, np.exp(-((d - o) / .00060) ** 2) * t * donde)
    pu = s5((.0425 - u) / .002); cost(ej(.24) * VU, 1 - pu)                          # la costura larga termina en el puño
    hs = hs * (1 - pu * .6) + .0014 * pu; cost(u - .0045, 1., False); cost(u - .0375, 1., False)
    dl = np.maximum(np.abs(u - .0215) - .0125, np.abs(ej(LEN)) * VP - .030); dl = np.where((np.abs(u - .0215) > .0095) & (np.abs(ej(LEN)) * VP > .027), np.hypot(np.abs(u - .0215) - .0095, np.abs(ej(LEN)) * VP - .027) - .003, dl); le = s5(-dl / .0014 + .5); hs = hs + .0026 * le     # la lengüeta que lo ajusta
    cosm = np.maximum(cosm * (1 - le), np.exp(-((dl + .0026) / .0005) ** 2) * (np.sin((u + ej(LEN) * VP) * 2 * np.pi / .0030) > -.3)); ve = le * 0
    tr = .00012 * (np.exp(-(((u / .0050) % 1 - .5) / .08) ** 2) + np.exp(-(((ar / .0050) % 1 - .5) / .08) ** 2)); hs = hs + tr * .7 + .0003 * (f(260, 3) - .5) + .0006 * (np.abs(f(60, 2) - .5) * -2 + .3)
    ns = relieve(Pb, Nb, hs, np.ones(hs.shape, bool)); ns[:5] = ns[5]; ns[-5:] = ns[-6]; ns[:, :3] = ns[:, 3:4]; ns[:, -3:] = ns[:, -4:-3]; bl = lambda s: gaussian_filter(hs, s, mode=('wrap', 'nearest')); con = np.clip((hs - bl(9 * K)) / .0016, -1, 1) * .6 + np.clip((hs - bl(2.2 * K)) / .0005, -1, 1) * .4
    g = lambda a: a[..., None]; r1, r2, r3 = f(38, 4), f(700, 2), f(16, 4)
    # camuflaje propio: tres tonos de monte en manchas de 5 a 9 cm, de borde nítido y a la misma escala en todo el largo
    TA = np.array([.098, .094, .060]), np.array([.045, .053, .032]), np.array([.034, .027, .020]), np.array([.150, .138, .092])
    on = np.stack([pp[:, 0], np.cos(v.ravel() * 2 * np.pi) * .050, np.sin(v.ravel() * 2 * np.pi) * .050], -1).astype(F) * v3(1, .85, .85); ru = .07 * (fbm(on, 120, 2) - .5)
    ma = lambda o, e, c: (lambda m: s5((m - np.quantile(m, c)) / .010 + .5))((fbm(on + v3(*o), e, 2) + ru).reshape(hv, W))
    C = TA[0] * np.ones(hs.shape + (3,)); C = C + (TA[3] - C) * g(ma((.63, .41, .17), 24, .80)) * .75; C = C + (TA[1] - C) * g(ma((.11, .37, .05), 21, .58)); C = C + (TA[2] - C) * g(ma((.27, .13, .71), 27, .79))
    C = C + (TA[0] * .82 - C) * g(le) * .5
    hon = np.clip(-con, 0, 1); fil = np.clip(con * 1.2 - .25, 0, 1); C = C * g(1 + (r1 - .5) * .22) * g(1 + (r2 - .5) * .18); C = C + (np.array([.185, .175, .120]) - C) * g(fil * .22)
    pv = np.clip((r3 - .52) * 3, 0, 1); C = C + (np.array([.125, .100, .066]) - C) * g(pv * .16); C *= g(1 - .22 * hon); C = C + (np.array([.030, .030, .020]) - C) * g(cosm * .60)
    ao = np.clip(ao * 1.10, 0, 1); C *= g(.80 + .20 * ao); R = .93 - .03 * fil; AO = np.clip(ao ** 1.25 * (1 - .30 * hon), .12, 1)
    AO *= 1 - .45 * np.exp(-((u - .0430) / .0045) ** 2)                                              # donde la tela se junta contra el puño
    col[:hv], nor[:hv], orm[:hv] = C, ns, np.stack([AO, R, AO * 0], -1); val[:hv] = True


def main():
    np.save(B + '/relieve.npy', forma(m0.v, m0.n, m0.w[:, :16] / m0.w[:, :16].sum(1, keepdims=True).clip(1e-6), False)[0])
    ed = np.unique(np.sort(np.concatenate([VI[T[:, [0, 1]]], VI[T[:, [1, 2]]], VI[T[:, [2, 0]]]]), 1), axis=0); rl = np.load(B + '/relieve.npy'); gr = np.bincount(ed.ravel(), minlength=len(rl)).clip(1)      # sin picos en la silueta
    for _ in range(3): su = np.zeros(len(rl)); np.add.at(su, ed[:, 0], rl[ed[:, 1]]); np.add.at(su, ed[:, 1], rl[ed[:, 0]]); rl = rl * .4 + su / gr * .6
    np.save(B + '/relieve.npy', rl * .85)
    uv = z['uv'] * MN.GUV[0] + (0, MN.GUV[1]); at, val = pinta(uv, T, np.concatenate([V, N, w], 1), W); y, x = np.nonzero(val); P, Nn, ww = at[y, x, :3], at[y, x, 3:6], at[y, x, 6:]; Nn = Nn / np.linalg.norm(Nn, axis=1, keepdims=True)
    h, mat, cos = forma(P, Nn, ww); img = lambda a, f=0.: (lambda o: (o.__setitem__((y, x), a), o)[1])(np.full((W, W) + a.shape[1:], f, F))
    hh = img(h.astype(F)); nor = relieve(img(P), img(Nn), hh, val); vf = val.astype(F)
    bl = lambda s: gaussian_filter(hh * vf, s) / np.maximum(gaussian_filter(vf, s), 1e-3); con = (np.clip((hh - bl(7 * K)) / .0011, -1, 1) * .65 + np.clip((hh - bl(1.8 * K)) / .00035, -1, 1) * .35)[y, x]
    r = lambda *a: fbm(P.astype(F), *a); r1, r2, r3 = r(70, 4), r(900, 3), r(28, 4); fil = np.clip(con + (r2 - .5) * 1.1 + (r1 - .5) * 1.3 - .12, 0, 1); hon = np.clip(-con, 0, 1)
    # tela carbón, caucho liso, cuero gris oscuro y el refuerzo del dorso: la luz la pone el juego; aquí solo el color, el uso y lo hundido
    C = np.array([(.062, .060, .056), (.021, .022, .025), (.046, .042, .037), (.046, .042, .037)])[mat]; R = np.array([.92, .46, .58, .58])[mat]; G = np.array([(.130, .124, .112), (.085, .085, .088), (.095, .088, .078), (.095, .088, .078)])[mat]
    C = C * (1 + (r1 - .5)[:, None] * .40) * (1 + (r2 - .5)[:, None] * .16); C = C + (G - C) * (np.clip(con * 1.3 - .25, 0, 1) * np.array([.40, .55, .60, .60])[mat])[:, None]
    pol = np.clip((r3 - .50) * 3., 0, 1); C = C + (np.array([.120, .100, .074]) - C) * (pol * np.array([.14, .10, .16, .14])[mat])[:, None]; R = R + pol * .06
    C *= (1 - .55 * np.clip(-con, 0, 1))[:, None]; C = C + (np.where((mat == 0)[:, None], np.array([.150, .145, .130]), np.array([.085, .080, .070])) - C) * (cos * .55)[:, None]
    AO = np.clip(1 - .6 * np.clip(-con, 0, 1), .2, 1)
    col, orm = img(C.astype(F)), img(np.stack([AO, R, AO * 0], -1).astype(F))
    manga(col, nor, orm, val)
    dd, ii = distance_transform_edt(~val, return_indices=True); le = np.clip((dd - 10 * K) / (8 * K), 0, 1)[..., None]; col, orm, nor = (a[ii[0], ii[1]] * (1 - le) + (np.array([0, 0, 1.]) if a is nor else a[val].mean(0)) * le for a in (col, orm, nor))
    nor /= np.linalg.norm(nor, axis=-1, keepdims=True); gm = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
    for n, a in (('color', gm(col)), ('normal', nor * .5 + .5), ('orm', orm)): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{B}/mano_{n}.png'); guardar(f'{B}/mano_{n}.png', f'{B}/mano_{n}.avif', n, LADO[n], 12)


if __name__ == '__main__': main()
