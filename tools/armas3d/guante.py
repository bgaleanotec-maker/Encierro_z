"""Texturas del guante y la manga (una sola para todas las manos). python guante.py BASE [lado]
Lee mano.npz y manga.npz de manos_base.py; deja mano_{color,normal,orm}.png y relieve.npy (lo grueso, para la silueta)."""
import sys, numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, zoom
from PIL import Image
from sdf import F, fbm, v3
import manos as MN
B = sys.argv[1]; L = int(sys.argv[2]) if len(sys.argv) > 2 else 1024; K = 2; W = L * K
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
    # tela del dorso: dos costuras curvas y la correa de la muñeca con su lengüeta
    if fino:
        for c in (-.012, .018): l = zz - c - .10 * (x - .03) * np.sign(c); g = (dor > .1) & pal & (x > .016) & (x < xn - .020); h += (.0005 * np.exp(-(l / .0016) ** 2) - .0008 * np.exp(-(l / .0004) ** 2)) * g; cos = np.maximum(cos, np.exp(-((np.abs(l) - .0021) / .0004) ** 2) * g * (np.sin(x * 2 * np.pi / .0021) > -.3))
    placa(np.abs(x + .004) - .0115, .0013, 3); placa(np.where(dor > 0, np.maximum(np.abs(x + .004) - .0100, np.abs(zz - .010) - .0165), .01), .0030, 3)
    d = np.abs(x + .032) - .0035; h += .0008 * borde(d, .002)
    if fino: h += .00016 * (fbm(P, 700, 2) - .5) * 2 * (mat != 1) + .00030 * (mat == 2) * a(420, 3) * 2 + np.where(mat == 3, .00022 * np.sin(x * 2 * np.pi / .0016), 0)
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
    C = np.array([(.060, .063, .064), (.026, .027, .029), (.100, .080, .058), (.050, .052, .050)])[mat]; R = np.array([.90, .52, .62, .86])[mat]; G = np.array([(.23, .22, .19), (.17, .165, .155), (.27, .22, .165), (.20, .19, .165)])[mat]
    C = C * (1 + (r1 - .5)[:, None] * .9) * (1 + (r2 - .5)[:, None] * .35); C = C + (G - C) * (fil * np.array([.55, .75, .60, .5])[mat])[:, None]
    pol = np.clip((r3 - .47) * 3.6, 0, 1) * np.clip(.7 + con, 0, 1.2); C = C + (np.array([.20, .165, .115]) - C) * (pol * .30)[:, None]; R = R + pol * .12 - fil * .06        # polvo pegado
    grasa = np.clip((r(34, 3) - .56) * 6, 0, 1); C *= (1 - .42 * grasa)[:, None]; R -= .16 * grasa * (mat != 1); C *= (1 - .55 * hon)[:, None]; C = C + (np.array([.17, .155, .12]) - C) * (cos * .75)[:, None]
    ray = np.clip((fbm(P.astype(F) * v3(1, 1, .07) + v3(0, 0, .3), 1900, 2) - .70) * 9, 0, 1) * (mat == 1); C += .16 * ray[:, None]; AO = np.clip(1 - .75 * hon, .2, 1)
    col, orm = img(C.astype(F)), img(np.stack([AO, R, AO * 0], -1).astype(F))
    # ---------------------------------------------------------------- manga
    q0, S = MN.manga_base(B); NA = q0.shape[1]; b = np.load(B + '/manga.npz')['q']; q = np.concatenate([b[:, -4:], b, b[:, :5]], 1); q = gaussian_filter(q, (1.0, .75, 0)); hv = int(W * MN.GUV[1]); m_ = .003 / MN.GUV[1]
    v = ((np.arange(hv) + .5) / W - .003) / (MN.GUV[1] - .006) * NA; u = (np.arange(W) + .5) / W * (len(S) - 1); I = np.meshgrid(u, v + 4, indexing='xy'); alta = np.stack([map_coordinates(q[..., k], I, order=3, mode='nearest') for k in range(3)], -1)
    s = MN.anillos(S, .47); ii, ja = np.interp(s, S, np.arange(len(S))), np.linspace(0, NA, MN.NR + 1); qq = np.concatenate([q0, q0[:, :1]], 1); baja = np.stack([map_coordinates(qq[..., k], np.meshgrid(ii, ja, indexing='ij'), order=1) for k in range(3)], -1)
    d1, d2 = np.gradient(baja, axis=0), np.gradient(np.concatenate([baja[:, -2:-1], baja, baja[:, 1:2]], 1), axis=1)[:, 1:-1]; nb = np.cross(d2, d1); nb /= np.linalg.norm(nb, axis=-1, keepdims=True); ce = baja[:, :-1].mean(1, keepdims=True); nb *= np.sign(((baja - ce) * nb).sum())
    J = np.meshgrid(np.interp(u, ii, np.arange(MN.LV)), np.clip(v / NA * MN.NR, 0, MN.NR), indexing='xy'); Pb, Nb = (np.stack([map_coordinates(a[..., k], J, order=1, mode='nearest') for k in range(3)], -1) for a in (baja, nb)); Nb /= np.linalg.norm(Nb, axis=-1, keepdims=True)
    hs = ((alta - Pb) * Nb).sum(-1); hs = np.clip(hs - gaussian_filter(hs, 40 * K), -.006, .006); X, A_ = u / (len(S) - 1) * S[-1], v / NA; Xg, Ag = np.meshgrid(X, A_, indexing='xy'); ar = Ag * .36; pp = alta.reshape(-1, 3).astype(F); f = lambda *a: fbm(pp, *a).reshape(hv, W)
    cosm = np.zeros_like(hs)
    def cost(d, donde, dob=True):
        nonlocal hs, cosm; t = (np.sin((Xg + ar) * 2 * np.pi / .0030) > -.3); hs = hs + (.0006 * np.exp(-(d / .0030) ** 2) - .0010 * np.exp(-(d / .0006) ** 2)) * donde
        for o in ((-.0030, .0030) if dob else (.0025,)): cosm = np.maximum(cosm, np.exp(-((d - o) / .0005) ** 2) * t * donde)
    def pieza(d, alto):
        nonlocal hs, cosm; hs = hs + alto * borde(d, .0022); cosm = np.maximum(cosm, np.exp(-((d + .0035) / .0005) ** 2) * (np.sin((Xg + ar) * 2 * np.pi / .0030) > -.3)); hs = hs - .0005 * np.exp(-((d + .0035) / .0008) ** 2)
    ej = lambda c: (Ag - c + .5) % 1 - .5; rr = lambda a, b, r: np.hypot(np.maximum(a + r, 0), np.maximum(b + r, 0)) + np.minimum(np.maximum(a, b) + r, 0) - r
    cost(ej(.25) * .36, Xg > .040); pieza(np.abs(Xg - .021) - .021, .0012); pieza(rr(np.abs(Xg - .021) - .013, np.abs(ej(.55)) * .30 - .034, .006), .0016)                    # costura larga, puño y su lengüeta
    pieza(rr(np.abs(Xg - .275) - .062, np.abs(ej(.5)) * .36 - .062, .02), .0011)                                                                                                    # refuerzo del codo
    tr = .00013 * (np.exp(-(((Xg / .0062) % 1 - .5) / .07) ** 2) + np.exp(-(((ar / .0062) % 1 - .5) / .07) ** 2)); hs = hs + tr + .0006 * (f(260, 3) - .5)
    ns = relieve(Pb, Nb, hs, np.ones(hs.shape, bool)); ns[:5] = ns[5]; ns[-5:] = ns[-6]; ns[:, :3] = ns[:, 3:4]; ns[:, -3:] = ns[:, -4:-3]; bl = lambda s: gaussian_filter(hs, s, mode=('wrap', 'nearest')); con = np.clip((hs - bl(9 * K)) / .0016, -1, 1) * .65 + np.clip((hs - bl(2.2 * K)) / .0006, -1, 1) * .35
    r1, r2, r3 = f(38, 4), f(620, 3), f(16, 4); fil = np.clip(con * 1.1 + (r2 - .5) * .8 + (r1 - .5) * .9 - .10, 0, 1); hon = np.clip(-con, 0, 1); g = lambda a: a[..., None]
    C = np.array([.082, .086, .062]) * g(1 + (r1 - .5) * .7) * g(1 + (r2 - .5) * .35); C = C + (np.array([.20, .195, .150]) - C) * g(fil * .42); pv = np.clip((r3 - .45) * 3.2, 0, 1); C = C + (np.array([.19, .155, .105]) - C) * g(pv * .34)
    man = np.clip((f(21, 4) - .55) * 9, 0, 1) * np.clip(r1 * 2 - .5, 0, 1); C *= g(1 - .26 * man); C *= g(1 - .16 * hon); C = C + (np.array([.20, .19, .145]) - C) * g(cosm * .7); R = .93 - .10 * man - .04 * fil; AO = np.clip(1 - .42 * hon, .2, 1)
    # luz que se pierde hacia el fondo del puño
    col[:hv], nor[:hv], orm[:hv] = C, ns, np.stack([AO, R, AO * 0], -1); val[:hv] = True
    dd, ii = distance_transform_edt(~val, return_indices=True); le = np.clip((dd - 10 * K) / (8 * K), 0, 1)[..., None]; col, orm, nor = (a[ii[0], ii[1]] * (1 - le) + (np.array([0, 0, 1.]) if a is nor else a[val].mean(0)) * le for a in (col, orm, nor))
    red = lambda a: a.reshape(L, K, L, K, 3).mean((1, 3)); col, orm, nor = red(col), red(orm), red(nor); nor /= np.linalg.norm(nor, axis=-1, keepdims=True); gm = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
    for n, a in (('color', gm(col)), ('normal', nor * .5 + .5), ('orm', orm)): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{B}/mano_{n}.png')


if __name__ == '__main__': main()
