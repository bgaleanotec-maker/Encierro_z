"""Manos y brazos de cada arma. python manos.py arma TRABAJO BASE   (BASE: lo que dejó manos_base.py)
Toma la mano en reposo, la acomoda y cierra los dedos hasta que tocan el arma (la forma exacta, por distancias), le pone la manga
y escribe las piezas para empacar.mjs. Ejes del arma: x derecha, y arriba, z adelante. Todas las manos usan la misma textura (guante.py)."""
import sys, os, json, importlib, numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy.ndimage import map_coordinates, gaussian_filter, gaussian_filter1d
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
A = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, A)
nm = lambda v: np.asarray(v, float) / np.linalg.norm(v)
GRANDE = .90                                                   # la mano del cuerpo base es de 21 cm: se baja a una de 19
GUV = (.655, .465)                                             # escala del guante en la textura y dónde empieza; debajo va la manga


def rot(e, a):
    e = nm(e); K = np.array([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def rvec(r): a = np.linalg.norm(r); return np.eye(3) if a < 1e-9 else rot(r, a)


class Mano:
    """lado: 1 derecha, -1 izquierda (la misma, en espejo)."""
    def __init__(self, base, lado):
        b = np.load(base + '/mano.npz'); e = np.array([1, 1, lado]); self.lado = lado; g = e * GRANDE
        self.v, self.n, self.h, self.p, self.w, self.vi, self.uv, self.t = b['v'] * g, b['n'] * e, b['h'] * g, b['puntas'] * g, b['w'].copy(), b['vi'], b['uv'], b['t']
        if lado < 0: self.t = self.t[:, ::-1]
        self.t = self.t[(self.v[self.vi][self.t][..., 0] > -.006).any(1)]; self.v = self.v + self.n * .0009                # lo que tapa la manga no se dibuja
        k = np.clip((.004 - self.v[:, 0]) / .03, 0, 1)[:, None]; self.v = self.v * [1, 1, 1] - np.stack([k[:, 0] * 0, self.v[:, 1] * k[:, 0] * .25, self.v[:, 2] * k[:, 0] * .25], 1)     # la muñeca del guante se afina dentro del puño
        self.w = np.concatenate([self.w, np.zeros((len(self.v), 1))], 1)
        self.ej = np.zeros((16, 3)); self.hu = np.zeros((16, 3))
        for d in range(5):
            c = [self.h[1 + d * 3 + k] for k in range(3)] + [self.p[d]]
            for k in range(3):
                b_ = nm(c[k + 1] - c[k]); self.hu[1 + d * 3 + k] = b_
                y = nm(np.array([0, .62, .78 * lado])) if d == 0 else np.array([0., 1, 0])      # hacia dónde se dobla: el pulgar, cruzando la palma
                self.ej[1 + d * 3 + k] = nm(np.cross(b_, nm(y - b_ * (y @ b_))))
        # yemas: lo que mira hacia el lado que se dobla
        self.yema = []
        for j in range(1, 16):
            y = np.cross(self.ej[j], self.hu[j]); self.yema.append(np.where((self.w[:, j] > .6) & (self.n @ y > .55))[0])
        self.palma = np.where((self.w[:, 0] > .6) & (self.n[:, 1] > .6) & (self.v[:, 0] > .02))[0]

    def poner(self, x):
        """x: posición(3) giro(3) | pulgar: abrir, cruzar, torcer, 2, 3 | cuatro dedos: abrir, 1, 2, 3 | muñeca(3). Devuelve matrices por hueso."""
        R = np.empty((17, 3, 3)); T = np.empty((17, 3)); Rg = rvec(x[3:6]) @ self.R0; R[0] = Rg; T[0] = self.P0 + x[:3]
        def gira(j, pa, M): o = self.h[j]; R[j] = R[pa] @ M; T[j] = R[pa] @ o + T[pa] - R[j] @ o
        L = self.lado
        gira(1, 0, rot(self.hu[1], x[8] * L) @ rot((0, 0, L), x[7] * 1.) @ rot((0, 1, 0), -x[6] * L)); gira(2, 1, rot(self.ej[2], x[9])); gira(3, 2, rot(self.ej[3], x[10]))
        for d in range(4):
            q = x[11 + d * 4:15 + d * 4]; j = 4 + d * 3
            gira(j, 0, rot((0, 1, 0), -q[0] * L) @ rot(self.ej[j], q[1])); gira(j + 1, j, rot(self.ej[j + 1], q[2])); gira(j + 2, j + 1, rot(self.ej[j + 2], q[3]))
        R[16], T[16] = R[0], T[0]
        return R, T

    def malla(self, x, idx=slice(None), nor=False):
        R, T = self.poner(x); w, v = self.w[idx], self.v[idx]
        V = np.einsum('ij,jab,ib->ia', w, R, v, optimize=True) + w @ T
        if not nor: return V, R, T
        N = np.einsum('ij,jab,ib->ia', w, R, self.n[idx], optimize=True); return V, N / np.linalg.norm(N, axis=1, keepdims=True)


# ---------------------------------------------------------------- el arma, como distancias en una rejilla
PASO = .0020
def _trozo(a):
    mod, noms, off, p = a; M = importlib.import_module(mod); PZ = {z.nombre: z for z in M.PARTES}; d = np.full(len(p), .05, np.float32); q = (p + np.asarray(off)).astype(np.float32)
    for n in noms:
        z = PZ.get(n); f = z.f if z else getattr(M, n); i = np.ones(len(q), bool) if not z else ((q > np.array(z.lo) - .02) & (q < np.array(z.hi) + .02)).all(1)     # lejos de la pieza no hace falta
        if i.any(): r = f(q[i]); r = r[0] if isinstance(r, tuple) else r; d[i] = np.minimum(d[i], r)
    return d
class Dist:
    def __init__(self, mod, noms, lo, hi, pool, off=(0, 0, 0), guarda=''):
        self.lo = np.array(lo)
        if guarda and os.path.exists(guarda) and np.allclose((z := np.load(guarda))['lo'], lo): self.g = z['g']; return
        n = np.ceil((np.array(hi) - lo) / PASO).astype(int); g = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3) * PASO + self.lo
        self.g = gaussian_filter(np.concatenate(list(pool.map(_trozo, [(mod, noms, off, c) for c in np.array_split(g, 32)]))).reshape(n), .5)
        if guarda: np.savez(guarda, g=self.g, lo=self.lo)
    def __call__(self, p): return map_coordinates(self.g, ((p - self.lo) / PASO).T, order=1, mode='nearest')


def cerrar(m, D, meta, x0, libre=(), pasos=60, pulgar=None, techo=None, cierra=()):
    """Acomoda la mano: no se mete en el arma, las yemas y la palma la tocan, y queda cerca de una pose cómoda. meta: [(vértices, punto, peso)]."""
    sub = np.unique(np.concatenate([np.arange(0, len(m.v), 3)] + [y[::2] for y in m.yema])); pen = np.isin(sub, np.where(m.v[:, 0] > -.01)[0])
    yem = [np.searchsorted(sub, y[::2]) for y in m.yema]; pal = np.searchsorted(sub, np.intersect1d(sub, m.palma)); met = [(np.unique(np.searchsorted(sub, np.intersect1d(sub, a))), np.array(p), w) for a, p, w in meta]
    com = np.array([0] * 6 + [.25, .45, .2, .35, .35] + [.05, .75, .9, .5] + [0, .85, 1., .55] + [-.04, .9, 1., .55] + [-.10, .95, .95, .5]); com = x0.copy() if x0 is not None else com
    pes = np.array([26., 26, 26, 1.6, 1.6, 1.6] + [.5, .5, .8, .5, .5] + [1.8, .28, .28, .5] * 4)
    lo = np.array([-.03] * 3 + [-.7] * 3 + [-.5, -.6, -.6, -.35, -.3] + [-.25, -.35, 0, 0] * 4); hi = np.array([.03] * 3 + [.7] * 3 + [1.0, 1.3, 1.0, 1.1, 1.3] + [.25, 1.65, 1.85, 1.3] * 4)
    if pulgar: com[6:11] = pulgar; pes[6:11] = .6, .6, 1.2, 1., 1.; hi[8] = 1.6      # el pulgar da la vuelta y apoya toda la yema, como quien agarra
    def res(x):
        V, R, T = m.malla(x, sub); d = D(V); r = [np.minimum(d[pen] + .0006, 0) * 420]
        if techo is not None: r.append(np.minimum(techo - V[:, 1], 0) * 260)                # la mano no tapa la línea de mira
        for j, y in enumerate(yem):
            if len(y) and j not in libre: r.append([np.sort(d[y])[:max(3, len(y) // 5)].mean() * (190 if j % 3 else 80)])
        if pulgar: r.append(d[yem[2]] * 420 / len(yem[2]) ** .5); r.append(d[yem[1]] * 160 / len(yem[1]) ** .5)
        r.append([np.sort(d[pal])[:len(pal) // (2 if pulgar else 4)].mean() * 260]); r += [(V[a].mean(0) - p) * w for a, p, w in met]
        J = [np.array([R[j] @ m.h[j] + T[j] for j in range(4 + d_ * 3, 7 + d_ * 3)] + [R[6 + d_ * 3] @ m.p[d_ + 1] + T[6 + d_ * 3]]) for d_ in range(4)]
        if cierra: r.append(np.maximum(D(np.array([J[k][3] for k in cierra])) - .0085, 0) * 900); r.append(np.maximum(D(np.array([J[k][2] for k in cierra])) - .0105, 0) * 500)      # la punta se recuesta sobre el arma, no mira hacia afuera
        for a, b in zip(J, J[1:]):                              # los dedos vecinos no se cruzan
            ma, mb = (a[:-1] + a[1:]) / 2, (b[:-1] + b[1:]) / 2; r.append(np.minimum(np.linalg.norm(ma[:, None] - mb[None], axis=-1).min(1) - .0175, 0) * 220)
        r.append([(x[13 + 4 * k + 1] - x[13 + 4 * k] * .6) * .5 for k in range(4)]); r.append((x - com) * pes); return np.concatenate([np.ravel(q) for q in r])
    ab = np.array([0] * 6 + [.35, .2, .1, .05, .05] + [.05, .30, .15, .05, 0, .30, .15, .05, -.04, .30, .15, .05, -.10, .30, .15, .05]); mejor = None
    if pulgar: ab[6:11] = .2, .1, pulgar[2], .1, .1
    for k in (0., .35, .7):                                     # entra con la mano abierta y se cierra; se queda con el mejor intento
        s = least_squares(res, np.clip(ab * (1 - k) + com * k, lo + 1e-4, hi - 1e-4), bounds=(lo, hi), max_nfev=pasos, x_scale=np.array([.01] * 3 + [.2] * 24)); mejor = s if mejor is None or s.cost < mejor.cost else mejor
    s = mejor; V, _, _ = m.malla(s.x); d = D(V); i = d < -.003; print('   metidos', {j: (int((i & (m.w[:, j] > .5)).sum()), round(float(d[m.w[:, j] > .5].min() * 1e3), 1)) for j in range(16) if (i & (m.w[:, j] > .5)).any()})
    print(f'   costo {s.cost:.2f}  se mete {-d[m.v[:, 0] > 0].min() * 1e3:.1f} mm  yemas a', ' '.join(f'{np.sort(d[y])[:4].mean() * 1e3:.1f}' for y in m.yema), ' palma', round(np.sort(d[m.palma])[:20].mean() * 1e3, 1)); return s.x


# ---------------------------------------------------------------- manga larga
AM = np.array([0, .0015, .021, .0405, .0425, .047, .053, .060, .067, .075, .083, .092, .101, .111, .122, .134, .147, .161, .176, .192, .210, .229, .249, .270, .292, .318, .350, .405, .478])    # anillos de la manga, desde el borde del puño
NR = 22; FLACA = .86
EN_S, EN_U = (0, .249, .478), (0, .72, 1)                       # cuánto de la textura le toca a cada tramo: más nitidez del puño al antebrazo, que es lo que se ve
def manga_base(base):
    """La tela simulada, para repartir en pocos anillos; el detalle fino queda para la textura."""
    b = np.load(base + '/manga.npz'); q, S = b['q'] * np.array([1, FLACA, FLACA]), b['S']; q = np.concatenate([q[:, -8:], q, q[:, :8]], 1); q = gaussian_filter1d(gaussian_filter1d(q, 1.0, axis=0, mode='nearest'), 1.2, axis=1)[:, 8:-8]
    return q, S
def rejilla(q, S, s, nr): # q en los anillos s y nr columnas, con la costura cerrada
    NA = q.shape[1]; I = np.meshgrid(np.interp(s, S, np.arange(len(S))), np.linspace(0, NA, nr + 1), indexing='ij'); Q = np.stack([map_coordinates(np.concatenate([q, q[:, :1]], 1)[..., k], I, order=1) for k in range(3)], -1)
    d1, d2 = np.gradient(Q, axis=0), np.gradient(np.concatenate([Q[:, -2:-1], Q, Q[:, 1:2]], 1), axis=1)[:, 1:-1]; N = np.cross(d2, d1); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-12
    if ((Q - Q[:, :-1].mean(1, keepdims=True)) * N).sum() < 0: N = -N
    return Q, N
DOBLEZ = (-.010, .085)                                          # entre qué metros de la manga se reparte el giro de la muñeca
def manga(base, W, mano, dir, codo, lado, fin, guante):
    """Manga. W: muñeca; mano: sus ejes (dedos, palma, ancho); dir: hacia dónde va el antebrazo; codo: hacia dónde dobla el brazo.
    El puño va derecho con la mano, encima del guante, y de ahí la tela se curva de a poco hasta seguir el antebrazo: no hay corte ni hueco con ninguna muñeca.
    guante: sus puntos y normales ya puestos; el puño se abre donde haga falta para quedar siempre por fuera."""
    x = nm(dir); x0 = -mano[:, 0]; eje = np.cross(x0, x); ang = np.arctan2(np.linalg.norm(eje), x0 @ x); eje = nm(eje) if ang > 1e-4 else mano[:, 1]
    q, S = manga_base(base); s = AM[AM < max(fin - S[0], .06) + .02]; Q, N = rejilla(q, S, S[0] + s, NR); uv = np.stack(np.broadcast_arrays(np.interp(s, EN_S, EN_U)[:, None], np.arange(NR + 1)[None] / NR * (GUV[1] - .006) + .003), -1)
    # el eje de la manga, curvado: el giro crece de la muñeca hacia atrás
    u = np.linspace(-.03, .5, 1061); k = np.clip((u - DOBLEZ[0]) / (DOBLEZ[1] - DOBLEZ[0]), 0, 1); k = k * k * (3 - 2 * k); T_ = np.array([rot(eje, ang * a) @ x0 for a in k]); E = np.concatenate([[x0 * 0], np.cumsum((T_[1:] + T_[:-1]) / 2 * np.diff(u)[:, None], 0)]); E -= [np.interp(0, u, E[:, i]) for i in range(3)]
    # alrededor: la parte ancha de la muñeca sigue a la mano y los pliegues del codo, al codo
    y0 = -mano[:, 1]; z0 = mano[:, 2] * lado; yc = nm(np.asarray(codo) - x * (x @ codo)); R1 = rot(eje, ang); gi = np.arctan2(yc @ (R1 @ z0), yc @ (R1 @ y0)); gi = np.clip(gi, -1.9, 1.9)
    lab = Q[:1] * (1, .72, .72) + (.012, 0, 0); N[0] = N[0] * .7 + (-.7, 0, 0); Q = np.concatenate([lab, Q]); N = np.concatenate([(-1, 0, 0) - N[1:2] * .5, N]); uv = np.concatenate([uv[:1] + (.010, 0), uv])     # el borde entra hacia el guante
    def curva(P, punto):
        a = xs; kk = np.interp(a, u, k); ge = gi * (lambda t: t * t * (3 - 2 * t))(np.clip((a - .06) / .16, 0, 1)); c, n_ = np.cos(ge), np.sin(ge); py, pz = P[..., 1] * c - P[..., 2] * n_, P[..., 1] * n_ + P[..., 2] * c; o = np.empty(P.shape)
        for i in np.ndindex(P.shape[:2]): M = rot(eje, ang * kk[i]) if ang > 1e-4 else np.eye(3); o[i] = M @ (x0 * (0 if punto else P[i][0]) + y0 * py[i] + z0 * pz[i]) + (np.array([np.interp(a[i], u, E[:, j]) for j in range(3)]) if punto else 0)
        return o
    xs = Q[..., 0]; P = curva(Q, True) + W; V0 = None; N = curva(N, False); I = np.arange(Q.shape[0] * Q.shape[1]).reshape(Q.shape[:2]); f = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4); t = np.concatenate([f[:, :3], f[:, [0, 2, 3]]])
    kd = cKDTree(guante[0]); cae = np.clip((.060 - np.concatenate([[0], s])) / .020, 0, 1)
    def fuera(p): d, i = kd.query(p, k=3); h = np.median(((p[..., None, :] - guante[0][i]) * guante[1][i]).sum(-1), -1); return np.where(d[..., 0] < .02, h, .01)      # cuánto sobresale del guante
    f_ = np.clip(.0022 - fuera(P[1:7, :-1]).min(0), 0, .010); f_ = np.maximum(f_, gaussian_filter1d(np.max([np.roll(f_, j) for j in (-1, 0, 1)], 0), 1., mode='wrap')); f_ = np.append(f_, f_[0])
    c = P[:, :-1].mean(1, keepdims=True); r = P - c; P = P + r / np.linalg.norm(r, axis=-1, keepdims=True) * (f_[None] * cae[:, None])[..., None] * (np.arange(len(P)) > 0)[:, None, None]
    print('   muñeca doblada', round(float(np.degrees(ang))), 'grados; puño abierto', round(float(f_.max()) * 1e3, 1), 'mm; queda fuera del guante', (fuera(P[1:7, :-1]).min(1) * 1e3).round(1))
    V, N, U = P.reshape(-1, 3), N.reshape(-1, 3), uv.reshape(-1, 2); N = N / np.linalg.norm(N, axis=1, keepdims=True); fn = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]])
    if ((fn * (N[t[:, 0]] + N[t[:, 1]] + N[t[:, 2]])).sum(1) < 0).mean() > .5: t = t[:, ::-1]      # mirando hacia afuera
    return V, N, U, t


def pegar(V, N, D, cuales, lados, aire=.0016, hasta=.013):
    """La tela que quedó dentro del arma se apoya en su superficie, y arrastra a la vecina: el guante cede y el arma no asoma a través de él."""
    V0, V = V, V.copy(); e = .0015; i0 = np.where(cuales)[0]
    for _ in range(3):
        for _ in range(6):
            d = D(V[i0]); i = i0[(d < aire - .0002) & (d > -hasta)]
            if not len(i): break
            g = np.stack([D(V[i] + np.eye(3)[k] * e) - D(V[i] - np.eye(3)[k] * e) for k in range(3)], 1); l = np.linalg.norm(g, axis=1, keepdims=True); g = np.where(l > 1e-5, g / (l + 1e-9), N[i])
            V[i] += g * np.clip(aire - D(V[i]), 0, .005)[:, None]
        u = V - V0; c = np.linalg.norm(u, axis=1); a, b = lados.T; m = u.copy(); t = c.copy()                   # el vecino sube casi lo mismo
        for x, y in ((a, b), (b, a)):
            o = np.argsort(c[y]); x, y = x[o], y[o]; k = c[y] * .72 > t[x]; m[x[k]] = u[y[k]] * .72; t[x[k]] = c[y[k]] * .72
        V = V0 + m
    return V


def sombra(V, N, Ds):
    """Cuánta luz deja pasar lo que está cerca: el arma y la otra mano."""
    k = np.ones(len(V))
    for s, p in ((.006, .5), (.014, .5), (.030, .35)): k *= 1 - p * np.clip(1 - np.min([D(V + N * s) for D in Ds], 0) / s, 0, 1)
    return np.clip(k, .18, 1)


def main():
    mod, T, base = sys.argv[1:4]; M = importlib.import_module(mod); pool = ProcessPoolExecutor(4); os.makedirs(T, exist_ok=True); sal = {}
    fija = [z.nombre for z in M.PARTES if not z.mejora and z.mueve != 'manoi']
    solo = sys.argv[4:] or list(M.MANOS); guarda = T + '/poses.json'; poses = json.load(open(guarda)) if os.path.exists(guarda) else {}; hechas = {}
    for n, c in M.MANOS.items():
        m = Mano(base, c['lado']); m.brazo = nm(c['brazo']); a, p = nm(c['dedos']), np.array(c['palma'], float); p = nm(p - a * (a @ p)); m.R0 = np.stack([a, p, np.cross(a, p) * 1.], 1); m.P0 = np.array(c['centro']) - m.R0 @ np.array([c.get('largo', .078) * GRANDE, .018 * GRANDE, 0])
        ce = np.array(c['centro']); D0 = (lambda p: np.full(len(p), .05)) if 'fija' in c else Dist(mod, c.get('toca') or fija, ce - .15, ce + .15, pool, guarda=f'{T}/{n}.dist.npz'); D = D0; O = hechas.get(c.get('sobre'))
        if O: # encima de la otra mano
            kd = cKDTree(O[0]); D = lambda p, kd=kd, O=O, D0=D0: np.minimum(D0(p), (lambda d, i: np.where(d < .045, ((p - O[0][i]) * O[1][i]).sum(1), .045))(*kd.query(p)))
        if 'fija' in c: poses[n] = [0] * 6 + list(c['fija'])
        elif n in solo or n not in poses:
            print(n); x0 = np.array([0] * 6 + [.25, .45, .2, .35, .35] + [.05, .75, .9, .5] + [0, .85, 1., .55] + [-.04, .9, 1., .55] + [-.10, .95, .95, .5]); x0[6:] = np.where(np.isnan(q := np.array(c.get('pose', [np.nan] * 21), float)), x0[6:], q)
            x = cerrar(m, D, [(m.yema[j - 1], q, w) for j, q, w in c.get('meta', ())], x0, [j - 1 for j in c.get('libre', ())], pulgar=c.get('pulgar'), techo=c.get('techo'), cierra=c.get('cierra', ())); poses[n] = x.tolist()
        x = np.array(poses[n]); V, N = m.malla(x, nor=True); R, W = m.poner(x); W = R[0] @ m.h[0] + W[0]
        LA = np.unique(np.sort(np.concatenate([m.vi[m.t[:, [0, 1]]], m.vi[m.t[:, [1, 2]]], m.vi[m.t[:, [2, 0]]]]), 1), axis=0); V = pegar(V, N, D0, m.v[:, 0] > -.012, LA)
        # el relieve grueso del guante también está en la silueta; la luz la pone la textura
        hechas[n] = (V, N); r = base + '/relieve.npy'; V = V + N * np.load(r)[:, None] * GRANDE if os.path.exists(r) else V
        V = pegar(V, N, D0, m.v[:, 0] > -.012, LA); uv = m.uv * GUV[0] + (0, GUV[1]); k = sombra(V, N, [D]); z = dict(v=V[m.vi], n=N[m.vi], uv=uv, t=m.t.copy(), c=k[m.vi])
        f = z['v'][m.t]; do = (np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]) * z['n'][m.t].sum(1)).sum(1); do = (do * np.sign(np.median(do)) < 0) & (m.v[m.vi][m.t][..., 0].mean(1) < .03); z['t'][do] = z['t'][do][:, ::-1]     # la muñeca muy doblada voltea caras: sin esto quedan huecos
        np.savez(f'{T}/{n}.npz', **z)
        V, N, uv, t = manga(base, W, R[0], m.brazo, c['codo'], c['lado'], c.get('fin', .47), hechas[n]); V = pegar(V, N, D0, np.ones(len(V), bool), np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0)); np.savez(f'{T}/{n}_manga.npz', v=V, n=N, uv=uv, t=t, c=sombra(V, N, [D]))
    json.dump(poses, open(guarda, 'w'))


if __name__ == '__main__': main()
