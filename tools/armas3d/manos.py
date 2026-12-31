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
GUV = (.655, .465)                                             # escala del guante en la textura y dónde empieza; debajo va la manga


def rot(e, a):
    e = nm(e); K = np.array([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def rvec(r): a = np.linalg.norm(r); return np.eye(3) if a < 1e-9 else rot(r, a)


class Mano:
    """lado: 1 derecha, -1 izquierda (la misma, en espejo)."""
    def __init__(self, base, lado):
        b = np.load(base + '/mano.npz'); e = np.array([1, 1, lado]); self.lado = lado
        self.v, self.n, self.h, self.p, self.w, self.vi, self.uv, self.t = b['v'] * e, b['n'] * e, b['h'] * e, b['puntas'] * e, b['w'].copy(), b['vi'], b['uv'], b['t']
        if lado < 0: self.t = self.t[:, ::-1]
        self.t = self.t[(self.v[self.vi][self.t][..., 0] > -.022).any(1)]                                              # lo que tapa la manga no se dibuja
        self.v = self.v + self.n * .0009; q, S = piel(base, np.pi / 2); i = np.where(self.v[:, 0] < -.006)[0]; y, z_ = self.v[i, 1], self.v[i, 2] * lado; s_ = -self.v[i, 0]     # el guante entra en la manga
        an = np.arctan2(z_ - CEN[1], y - CEN[0]) / 2 / np.pi % 1; r = np.linalg.norm(q[:, :, 1:] - np.array(CEN), axis=2); r = np.concatenate([r, r[:, :1]], 1); r = map_coordinates(r, [np.interp(s_, S, np.arange(len(S))), an * q.shape[1]], order=1) - .0012
        k = np.clip((s_ - .002) / .010, 0, 1); k = k * k * (3 - 2 * k); self.v[i, 1] += (CEN[0] + r * np.cos(an * 2 * np.pi) - y) * k; self.v[i, 2] += (CEN[1] + r * np.sin(an * 2 * np.pi) - z_) * k * lado
        self.w = np.concatenate([self.w, np.zeros((len(self.v), 1))], 1)
        k = np.clip((.012 - self.v[:, 0]) / .024, 0, 1); k = k * k * (3 - 2 * k); self.w *= (1 - k)[:, None]; self.w[:, 16] += k           # muñeca: gira hacia el antebrazo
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
        f = Rg.T @ self.brazo; a = np.array([-1., 0, 0]); c = np.cross(a, f); s = np.linalg.norm(c)          # el antebrazo, hacia donde va el brazo
        if s > 1e-6: M = rot(c, np.arctan2(s, a @ f)); R[16] = Rg @ M; T[16] = T[0]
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


def cerrar(m, D, meta, x0, libre=(), pasos=60, pulgar=None, techo=None):
    """Acomoda la mano: no se mete en el arma, las yemas y la palma la tocan, y queda cerca de una pose cómoda. meta: [(vértices, punto, peso)]."""
    sub = np.unique(np.concatenate([np.arange(0, len(m.v), 3)] + [y[::2] for y in m.yema])); pen = np.isin(sub, np.where(m.v[:, 0] > -.01)[0])
    yem = [np.searchsorted(sub, y[::2]) for y in m.yema]; pal = np.searchsorted(sub, np.intersect1d(sub, m.palma)); met = [(np.unique(np.searchsorted(sub, np.intersect1d(sub, a))), np.array(p), w) for a, p, w in meta]
    com = np.array([0] * 6 + [.25, .45, .2, .35, .35] + [.05, .75, .9, .5] + [0, .85, 1., .55] + [-.04, .9, 1., .55] + [-.10, .95, .95, .5]); com = x0.copy() if x0 is not None else com
    pes = np.array([45., 45, 45, 1.6, 1.6, 1.6] + [.5, .5, .8, .5, .5] + [1.8, .28, .28, .5] * 4)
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
CEN = (.0005, -.0025)                                           # centro de la muñeca dentro del guante
def piel(base, fi, s=1, tela=None):
    """El antebrazo sin guante, en anillos que empiezan por el lado de la palma. fi: hacia dónde queda el ancho de la mano (z), visto a lo
    largo del brazo; s: 1 si y va 90 grados antes que z, -1 si va después. La muñeca gira con la mano y el codo no.
    tela: anillos de la manga; los devuelve con el mismo giro, para que la tela acompañe a la muñeca."""
    ramp = lambda S, a, b_: (lambda t: t * t * (3 - 2 * t))(np.clip((S - a) / (b_ - a), 0, 1)); b = np.load(base + '/brazo.npz'); q, S = b['q'].astype(float)[..., 1:], b['S']; suave = lambda a, b_: ramp(S, a, b_); c = q.mean(1, keepdims=True); p = q - c; NA = q.shape[1]
    _, _, v = np.linalg.svd(p[S < .03].reshape(-1, 2), full_matrices=False); al = np.arctan2(v[0, 1], v[0, 0]); gi = (fi - al + np.pi / 2) % np.pi - np.pi / 2; e1, e2 = np.array([np.cos(al), np.sin(al)]), np.array([-np.sin(al), np.cos(al)])
    ini = fi - s * np.pi / 2; ce = np.array([np.cos(ini), np.sin(ini)]) * CEN[0] + np.array([np.cos(fi), np.sin(fi)]) * CEN[1]
    if tela is not None:
        x = tela[..., 0]; g = gi * (1 - ramp(x, .05, .21)); h = 1 - ramp(x, .04, .15); k = .955 + .045 * ramp(x, .05, .12); o = np.stack([np.interp(x, S, c[:, 0, i]) for i in (0, 1)], -1); d = (tela[..., 1:] - o) * k[..., None]
        return np.concatenate([x[..., None], o * (1 - h)[..., None] + ce * h[..., None] + np.stack([d[..., 0] * np.cos(g) - d[..., 1] * np.sin(g), d[..., 0] * np.sin(g) + d[..., 1] * np.cos(g)], -1)], -1)
    k = suave(0, .15); p = (p @ e1 * (.96 + .13 * k)[:, None])[..., None] * e1 + (p @ e2 * (.95 + .13 * k)[:, None])[..., None] * e2; h = 1 - suave(.04, .15); g = gi * (1 - suave(.05, .21)); Q = np.zeros((len(S), NA, 3)); Q[..., 0] = S[:, None]
    for i in range(len(S)):
        t = (np.arctan2(p[i, :, 1], p[i, :, 0]) + g[i]) % (2 * np.pi); o = np.argsort(t); x = ini - gi + g[i] + np.arange(NA) / NA * 2 * np.pi * s; r = np.interp(x % (2 * np.pi), t[o], np.linalg.norm(p[i][o], axis=1), period=2 * np.pi)
        Q[i, :, 1:] = c[i, 0] * (1 - h[i]) + ce * h[i] + r[:, None] * np.stack([np.cos(x), np.sin(x)], -1)
    return Q, S
AM = np.array([0, .0015, .021, .0405, .0425, .047, .053, .060, .067, .075, .083, .092, .101, .110, .120, .131, .142, .154, .167, .181, .196, .212, .230, .250, .272, .296, .325, .362, .405, .460])    # anillos de la manga, desde el borde del puño
NR = 21
def manga_base(base):
    """La tela simulada, para repartir en pocos anillos; el detalle fino queda para la textura."""
    b = np.load(base + '/manga.npz'); q, S = b['q'].astype(float), b['S']; q = np.concatenate([q[:, -8:], q, q[:, :8]], 1); q = gaussian_filter1d(gaussian_filter1d(q, 1.0, axis=0, mode='nearest'), 1.2, axis=1)[:, 8:-8]
    return q, S
def rejilla(q, S, s, nr): # q en los anillos s y nr columnas, con la costura cerrada
    NA = q.shape[1]; I = np.meshgrid(np.interp(s, S, np.arange(len(S))), np.linspace(0, NA, nr + 1), indexing='ij'); Q = np.stack([map_coordinates(np.concatenate([q, q[:, :1]], 1)[..., k], I, order=1) for k in range(3)], -1)
    d1, d2 = np.gradient(Q, axis=0), np.gradient(np.concatenate([Q[:, -2:-1], Q, Q[:, 1:2]], 1), axis=1)[:, 1:-1]; N = np.cross(d2, d1); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-12
    if ((Q - Q[:, :-1].mean(1, keepdims=True)) * N).sum() < 0: N = -N
    return Q, N
def manga(base, W, dir, codo, lado, fin, ancho, guante, corre=-.011):
    """Manga. W: muñeca. dir: hacia dónde va el antebrazo. codo: hacia dónde dobla el brazo. ancho: el eje del ancho de la mano.
    guante: sus puntos y normales ya puestos; el puño se abre donde haga falta para quedar siempre por fuera."""
    x = nm(dir); y = nm(np.asarray(codo) - x * (x @ codo)); M = np.stack([x, y, np.cross(x, y)], 1); an = M.T @ ancho * (1, 1, lado); L = []
    q, S = manga_base(base); q = piel(base, np.arctan2(an[2], an[1]), -1, q); s = AM[AM < max(fin - S[0], .06) + .02]; Q, N = rejilla(q, S, S[0] + s, NR); uv = np.stack(np.broadcast_arrays((s / (S[-1] - S[0]))[:, None], np.arange(NR + 1)[None] / NR * (GUV[1] - .006) + .003), -1); c = Q[:1, :-1].mean(1, keepdims=True)
    lab = Q[:1] + (c - Q[:1]) * .30 + (.014, 0, 0); N[0] = N[0] * .7 + (-.7, 0, 0); L.append((np.concatenate([lab, Q]), np.concatenate([N[:1] * 0 + (-1, 0, 0) - N[1:2] * .5, N]), np.concatenate([uv[:1] + (.010, 0), uv])))   # el borde entra hacia el guante
    V, N, U, t, o = [], [], [], [], 0
    for Q, n_, u in L:
        I = o + np.arange(Q.shape[0] * Q.shape[1]).reshape(Q.shape[:2]); f = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4); t.append(np.concatenate([f[:, :3], f[:, [0, 2, 3]]])); o += I.size; V.append(Q.reshape(-1, 3)); N.append(n_.reshape(-1, 3)); U.append(u.reshape(-1, 2))
    caras = t; V, N, U, t = map(np.concatenate, (V, N, U, t)); N = N / np.linalg.norm(N, axis=1, keepdims=True); m = np.array([1, 1, lado]); V, N = (V * m + (corre, 0, 0)) @ M.T + W, N * m @ M.T
    P = V.reshape(-1, NR + 1, 3); V0 = P[1, 0].copy(); kd = cKDTree(guante[0]); cae = np.clip((.058 - np.concatenate([[0], s])) / .016, 0, 1)
    def fuera(p): d, i = kd.query(p, k=3); h = np.median(((p[..., None, :] - guante[0][i]) * guante[1][i]).sum(-1), -1); return np.where(d[..., 0] < .02, h, .01)      # cuánto sobresale del guante
    for _ in range(12):                                                                                                                                # si la muñeca va muy doblada, el puño empieza un poco más atrás
        if fuera(P[1:4, :-1]).min() > -.0030: break
        P += x * .0015
    if True:
        f = np.clip(.0018 - fuera(P[1:7, :-1]).min(0), 0, .006); f = np.maximum(f, gaussian_filter1d(np.max([np.roll(f, k) for k in (-1, 0, 1)], 0), 1., mode='wrap')); f = np.append(f, f[0])
        c = P[:, :-1].mean(1, keepdims=True); r = P - c; P += r / np.linalg.norm(r, axis=-1, keepdims=True) * (f[None] * cae[:, None])[..., None] * (np.arange(len(P)) > 0)[:, None, None]
    print('   puño corrido', round(float((P[1, 0] - V0) @ x) * 1e3, 1), 'mm; queda fuera del guante', (fuera(P[1:7, :-1]).min(1) * 1e3).round(1))
    fn = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]]); mal = (fn * (N[t[:, 0]] + N[t[:, 1]] + N[t[:, 2]])).sum(1) < 0
    pz = np.repeat(np.arange(len(L)), [len(f) for f in caras]); t = np.concatenate([f[:, ::-1] if mal[pz == i].mean() > .5 else f for i, f in enumerate(caras)])      # cada pieza, mirando hacia afuera
    return V, N, U, t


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
        m = Mano(base, c['lado']); m.brazo = nm(c['brazo']); a, p = nm(c['dedos']), np.array(c['palma'], float); p = nm(p - a * (a @ p)); m.R0 = np.stack([a, p, np.cross(a, p) * 1.], 1); m.P0 = np.array(c['centro']) - m.R0 @ np.array([c.get('largo', .078), .018, 0])
        ce = np.array(c['centro']); D0 = (lambda p: np.full(len(p), .05)) if 'fija' in c else Dist(mod, c.get('toca') or fija, ce - .15, ce + .15, pool, guarda=f'{T}/{n}.dist.npz'); D = D0; O = hechas.get(c.get('sobre'))
        if O: # encima de la otra mano
            kd = cKDTree(O[0]); D = lambda p, kd=kd, O=O, D0=D0: np.minimum(D0(p), (lambda d, i: np.where(d < .045, ((p - O[0][i]) * O[1][i]).sum(1), .045))(*kd.query(p)))
        if 'fija' in c: poses[n] = [0] * 6 + list(c['fija'])
        elif n in solo or n not in poses:
            print(n); x0 = np.array([0] * 6 + [.25, .45, .2, .35, .35] + [.05, .75, .9, .5] + [0, .85, 1., .55] + [-.04, .9, 1., .55] + [-.10, .95, .95, .5]); x0[6:] = np.where(np.isnan(q := np.array(c.get('pose', [np.nan] * 21), float)), x0[6:], q)
            x = cerrar(m, D, [(m.yema[j - 1], q, w) for j, q, w in c.get('meta', ())], x0, [j - 1 for j in c.get('libre', ())], pulgar=c.get('pulgar'), techo=c.get('techo')); poses[n] = x.tolist()
        x = np.array(poses[n]); V, N = m.malla(x, nor=True); R, W = m.poner(x); an = R[16] @ np.array([0, 0, 1.]); W = R[0] @ m.h[0] + W[0]
        # el relieve grueso del guante también está en la silueta; la luz la pone la textura
        hechas[n] = (V, N); r = base + '/relieve.npy'; V = V + N * np.load(r)[:, None] if os.path.exists(r) else V
        uv = m.uv * GUV[0] + (0, GUV[1]); k = sombra(V, N, [D]); z = dict(v=V[m.vi], n=N[m.vi], uv=uv, t=m.t.copy(), c=k[m.vi])
        f = z['v'][m.t]; do = (np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]) * z['n'][m.t].sum(1)).sum(1); do = (do * np.sign(np.median(do)) < 0) & (m.v[m.vi][m.t][..., 0].mean(1) < .03); z['t'][do] = z['t'][do][:, ::-1]     # la muñeca muy doblada voltea caras: sin esto quedan huecos
        np.savez(f'{T}/{n}.npz', **z)
        V, N, uv, t = manga(base, W, m.brazo, c['codo'], c['lado'], c.get('fin', .47), an * c['lado'], hechas[n]); np.savez(f'{T}/{n}_manga.npz', v=V, n=N, uv=uv, t=t, c=sombra(V, N, [D]))
    json.dump(poses, open(guarda, 'w'))


if __name__ == '__main__': main()
