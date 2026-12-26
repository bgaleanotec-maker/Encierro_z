"""Del render a los archivos del juego: niebla con luz, cielo, exposición y compresión.
python revelar.py niebla renders/ salida/ [--ver imagen.png]
Cada cara guarda la luz como raíz de x/4: el juego la eleva al cuadrado, suma la linterna y los destellos, y ahí revela."""
import sys, os, json, importlib, numpy as np
from PIL import Image
OJO = 1.6; F = np.float32
EJES = dict(N=((0, 1, 0), (1, 0, 0), (0, 0, 1)), E=((1, 0, 0), (0, -1, 0), (0, 0, 1)), S=((0, -1, 0), (-1, 0, 0), (0, 0, 1)), O=((-1, 0, 0), (0, 1, 0), (0, 0, 1)), U=((0, 0, 1), (1, 0, 0), (0, -1, 0)), D=((0, 0, -1), (1, 0, 0), (0, 1, 0)))
def rayos(c, n):
    f, d, u = (np.array(v, F) for v in EJES[c]); q = (np.arange(n, dtype=F) + .5) / n * 2 - 1
    r = f + q[None, :, None] * d - q[:, None, None] * u; return r / np.linalg.norm(r, axis=-1, keepdims=True)
_g = np.random.default_rng(4).random((64, 64, 64)).astype(F)
def ruido3(p, oct=5, rug=.5):
    r = 0; a = 1; tot = 0
    for _ in range(oct):
        i = np.floor(p).astype(int); w = p - i; w = w * w * (3 - 2 * w); s = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1): s = s + _g[(i[..., 0] + dx) & 63, (i[..., 1] + dy) & 63, (i[..., 2] + dz) & 63] * (w[..., 0] if dx else 1 - w[..., 0]) * (w[..., 1] if dy else 1 - w[..., 1]) * (w[..., 2] if dz else 1 - w[..., 2])
        r = r + a * s; tot += a; a *= rug; p = p * 2.03 + 11.7
    return r / tot
suave = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def niebla(rgb, z, D, N):
    """N: dict(dens, alto, color, faroles=[(pos, color, fuerza)], sube). Capa que se espesa hacia el piso, más el halo de cada luz."""
    z = np.minimum(z, N.get('tope', 90.)); dz = D[..., 2]; h = N['alto']; k = dz / h; k = np.where(np.abs(k) < 1e-4, 1e-4, k)
    op = N['dens'] * np.exp(-OJO / h) * (1 - np.exp(-np.clip(z * k, -30, 60))) / k + N.get('aire', .004) * z
    T = np.exp(-op)[..., None]; amb = np.array(N['color'], F) * (1 + N.get('sube', .0) * np.clip(dz, 0, 1))[..., None]
    if 'luna' in N: L = np.array(N['luna'][0], F); L /= np.linalg.norm(L); m = np.clip(D @ L, 0, 1); amb = amb + np.array(N['luna'][1], F) * (.25 * m ** 6 + .75 * m ** 60)[..., None]
    out = rgb * T + amb * (1 - T)
    for p, c, w in N.get('faroles', []):
        p = np.array(p, F) - np.array((0, 0, OJO), F); t0 = D @ p; q = np.sqrt(np.maximum(p @ p - t0 ** 2, 0) + .02); out = out + (np.array(c, F) * w * N['dens'])[None, None] * ((np.arctan((z - t0) / q) + np.arctan(t0 / q)) / q * np.exp(-.5 * N['dens'] * np.sqrt(p @ p)))[..., None]
    return out, T[..., 0]
def aces(x): x = np.maximum(x, 0) * .72; return np.clip(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2)
def guardar(x, f, q, sub='4:2:0'): Image.fromarray((np.clip(x, 0, 1) * 255 + np.random.default_rng(1).random(x.shape) * .99).astype(np.uint8)).save(f, 'AVIF', quality=q, subsampling=sub, speed=3, range='full')
def agranda(a, n):
    if a.shape[0] == n: return a.astype(F)
    if a.ndim == 2: a = a[..., None]
    return np.stack([np.asarray(Image.fromarray(a[..., i].astype(F)).resize((n, n), Image.BICUBIC if n > a.shape[0] else Image.BOX)) for i in range(a.shape[-1])], -1).squeeze()
def cargar(R, g, c):
    f = f'{R}/{g}_{c}.npz'
    if not os.path.exists(f): return None, None
    d = np.load(f); return np.nan_to_num(d['c'].astype(F)), d['z'].astype(F)
def componer(M, R, g, c, n=0):
    """Luz lineal ya expuesta de un grupo en una cara."""
    x, z = cargar(R, g, c)
    if x is None: return None, None
    if n: x, z = agranda(x, n), agranda(np.minimum(z, 300), n)
    D = rayos(c, x.shape[0]); N = M.NIEBLA
    if g == 'A':
        if hasattr(M, 'cielo_'): x = np.where((z > 250)[..., None], M.cielo_(D, ruido3, suave), x)
        x, _ = niebla(x, z, D, N)
    elif g == 'B': x, _ = niebla(x, z, D, {**N, 'color': (0, 0, 0), 'faroles': getattr(M, 'FAROLES_B', []), 'luna': ((0, 0, 1), (0, 0, 0))})
    else: # la linterna: la niebla la apaga y devuelve un velo cerca
        h = N['alto']; op = (N['dens'] * np.exp(-OJO / h) + N.get('aire', .004)) * np.minimum(z, 60); x = x * np.exp(-2 * op)[..., None] / 1. + np.array(N.get('velo', (1, .95, .88)), F) * (N['dens'] * .55 * np.exp(-.5 * op) * np.minimum(1, z / 4))[..., None]
    x = np.maximum(x, 0) * M.EXPO.get(g, 1); m = x.max(-1) > 1.6 # bombillos: su borde salía en escalera
    if m.any():
        from scipy.ndimage import gaussian_filter, binary_dilation
        k = gaussian_filter(binary_dilation(m, iterations=2).astype(F), 1.)[..., None]; y = np.minimum(x, 2.2); y = np.stack([gaussian_filter(y[..., i], .85) for i in range(3)], -1); x = np.minimum(x, 2.2) * (1 - k) + y * k
    return x, z
if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    lugar, R, S = sys.argv[1:4]
    M = importlib.import_module("ficha_" + lugar)
    if '--ver' in sys.argv:
        I = []
        for c in 'ONES':
            x, _ = componer(M, R, 'A', c); y, _ = componer(M, R, 'C', c, x.shape[0]); b, _ = componer(M, R, 'B', c, x.shape[0]); t = x + (b if b is not None and '--b' in sys.argv else 0)
            if y is not None and '--linterna' in sys.argv: D = rayos(c, x.shape[0]); t = t + y * (suave(D[..., 1], .80, .97) + .05)[..., None]
            I.append(aces(t))
        Image.fromarray((np.concatenate(I, 1) * 255).astype(np.uint8)).save(sys.argv[sys.argv.index('--ver') + 1]); sys.exit()
    os.makedirs(S, exist_ok=True); peso = 0
    for g, q, lados in (('A', M.CALIDAD[0], (1280, 640)), ('B', M.CALIDAD[1], (640, 320)), ('C', M.CALIDAD[2], (640, 320))):
        for c in 'NESOUD':
            n = lados[1] if c == 'U' or (c == 'D' and g != 'A') else lados[0]; x, z = componer(M, R, g, c, 0)
            if x is None: continue
            x = agranda(x, n); f = f'{S}/{g.lower()}{c.lower()}.avif'; guardar(np.cbrt(np.clip(x / 4, 0, 1)), f, q); peso += os.path.getsize(f)
    # distancia: 512 por lado, escala logarítmica de 0,5 a 80 m
    Z = np.concatenate([np.clip(np.log(np.maximum(agranda(np.minimum(cargar(R, 'A', c)[1], 200), 512), .5) / .5) / np.log(160), 0, 1) for c in 'NESOUD'], 1); f = S + '/z.avif'; guardar(Z, f, 72); peso += os.path.getsize(f)
    # la franja para los celulares sin WebGL: vuelta completa, de -45 a 45 grados, ya revelada y con algo de linterna
    an, al = 2048, 652; az_ = (np.arange(an, dtype=F) + .5) / an * 2 * np.pi; tv = 1 - (np.arange(al, dtype=F) + .5) / al * 2
    D = np.stack([np.sin(az_)[None].repeat(al, 0), np.cos(az_)[None].repeat(al, 0), tv[:, None].repeat(an, 1)], -1); out = np.zeros((al, an, 3), F)
    for c in 'NESO':
        f, d, _ = (np.array(v, F) for v in EJES[c]); k = D @ f; m = k > np.abs(D @ d) - 1e-6; x = componer(M, R, 'A', c)[0]; y = componer(M, R, 'C', c, x.shape[0])[0]; b = componer(M, R, 'B', c, x.shape[0])[0]
        x = x + (.35 * M.JUEGO['linterna']['fuerza'] * y if y is not None else 0) + (.6 * b * np.array(M.JUEGO['parpadeo']['color']) if b is not None else 0); n = x.shape[0]
        u_ = np.clip((((D @ d) / np.maximum(k, 1e-3) + 1) / 2 * n).astype(int), 0, n - 1); v_ = np.clip(((1 - D[..., 2] / np.maximum(k, 1e-3)) / 2 * n).astype(int), 0, n - 1); x = np.asarray([np.asarray(Image.fromarray(x[..., i]).resize((n // 2, n // 2), Image.BOX).resize((n, n), Image.BILINEAR)) for i in range(3)]).transpose(1, 2, 0) if n > 700 else x
        out[m] = x[v_[m], u_[m]]
    f = S + '/franja.avif'; guardar(aces(out), f, 42)
    json.dump({**M.JUEGO, 'lado': 1280, 'ladoC': 640}, open(S + '/ficha.json', 'w'), separators=(',', ':'))
    print(lugar, 'KB', round(peso / 1024), {f: round(os.path.getsize(S + '/' + f) / 1024) for f in sorted(os.listdir(S))})
