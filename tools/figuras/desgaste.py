"""Mugre, uso y salpicaduras sobre la ropa ya horneada, sin volver a hornear.
python desgaste.py horneado/ salida/
Trabaja en el espacio del cuerpo (la mancha sigue de una pieza de tela a la otra) y marca los pliegues con el mapa de relieve."""
import sys, os, json, glob, shutil, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt
F = np.float32; E, S = sys.argv[1:3]; os.makedirs(S, exist_ok=True); info = json.load(open(E + '/mallas.json'))['piezas']; N = 1024
_g = np.random.default_rng(9).random((48, 48, 48)).astype(F)
def ruido(p, oct=5, rug=.55):
    r = 0; a = 1; t = 0
    for _ in range(oct): r = r + a * map_coordinates(_g, (p % 47.).reshape(-1, 3).T, order=1, mode='wrap').reshape(p.shape[:-1]); t += a; a *= rug; p = p * 2.03 + 7.1
    return r / t
suave = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def pintar(k):
    """Posición en el cuerpo de cada punto de la textura de una pieza."""
    d = info[k]; b = open(f'{E}/{k}.uv', 'rb').read(); v = np.frombuffer(b, F, d['nv'] * 8).reshape(-1, 8); t = np.frombuffer(b, np.uint32, d['nt'] * 3, d['nv'] * 32).reshape(-1, 3); P = np.zeros((N, N, 3), F); M = np.zeros((N, N), bool)
    for q in t:
        u = v[q, 6:8] * N; x0, y0 = np.maximum(np.floor(u.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(u.max(0)).astype(int) + 2, N); X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        a, b_, c = u; D = (b_[1] - c[1]) * (a[0] - c[0]) + (c[0] - b_[0]) * (a[1] - c[1])
        if abs(D) < 1e-9: continue
        w0 = ((b_[1] - c[1]) * (X - c[0]) + (c[0] - b_[0]) * (Y - c[1])) / D; w1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / D; w2 = 1 - w0 - w1; m = (w0 > -.02) & (w1 > -.02) & (w2 > -.02)
        P[y0:y1, x0:x1][m] = (w0[..., None] * v[q[0], :3] + w1[..., None] * v[q[1], :3] + w2[..., None] * v[q[2], :3])[m]; M[y0:y1, x0:x1] |= m
    d_, i = distance_transform_edt(~M, return_indices=True); return P[i[0], i[1]], d_
nor = np.asarray(Image.open(E + '/zombi_normal.png').convert('RGB').resize((N, N), Image.LANCZOS)).astype(F) / 127.5 - 1
gx, gy = nor[..., 0], -nor[..., 1]; div = sum(gaussian_filter(np.gradient(gx, axis=1) + np.gradient(gy, axis=0), s) * s for s in (1.2, 3.)); pli = np.clip(div / (np.percentile(np.abs(div), 97) + 1e-6), -1, 1) # >0: lomo del pliegue
T_ = {k: pintar(k) for k in info if info[k]['malla'] == 'cuerpo' or k in ('cara', 'pelo')}; cerca = np.min([d for _, d in T_.values()], 0); piezas = {} # el margen de cada isla también, o la orla vieja asoma en los bordes
for k in ('camisa', 'pantalon'): m = (T_[k][1] <= cerca) & (cerca < 16); piezas[k] = (T_[k][0][m], m)
for f in sorted(glob.glob(E + '/zombi_color*.png')):
    im = Image.open(f); alfa = im.getchannel('A') if im.mode == 'RGBA' else None; c = np.asarray(im.convert('RGB').resize((N, N), Image.LANCZOS)).astype(F) / 255
    sem = sum(map(ord, os.path.basename(f))) % 31
    for k, (P, M) in piezas.items():
        y = P[..., 1]; p = P + sem * .37; c0 = c[M]; pl = pli[M]; q = c0.copy(); san = suave(c0[..., 0] - np.maximum(c0[..., 1], c0[..., 2]) * 1.9, .02, .16)
        san = np.where((c0[..., 0] > c0[..., 2] * 3.2) & (c0[..., 1] > .28), 0, san)
        g = ruido(p * 7., 6, .62); m1 = suave(g, .47, .66); borde = suave(np.abs(g - .47), .02, .0) # mancha grande, con el cerco seco
        fina = ruido(p * 38., 4, .7); roce = ruido(p * np.array((160., 18., 160.), F), 3, .6); hilo = ruido(p * 330., 2, .8) - .5
        bajo = suave(y, 1.04, .84) * suave(ruido(p * 11., 4), .30, .62) if k == 'camisa' else suave(y, .62, .10) * suave(ruido(p * 13., 5), .25, .60)
        cuello = suave(y, 1.34, 1.46) * .5 if k == 'camisa' else 0
        lim = q.mean(-1, keepdims=True); q = q + (lim - q) * .16 # tela lavada mil veces
        mug = np.clip(.62 * m1 + .85 * bajo + cuello * suave(fina, .35, .6) + .22 * suave(fina, .52, .72), 0, .9)[..., None]
        tierra = np.array((.205, .165, .120), F); q = q * (1 - mug) + (q * tierra * 2.1 + tierra * .22) * mug
        q *= (1 - .22 * borde[..., None]) * (1 - .15 * suave(roce, .56, .74)[..., None]) * (1 + .20 * hilo[..., None]) * .86
        q *= 1 + np.where(pl > 0, .12 * pl, .30 * pl)[..., None]
        # gotas y salpicaduras secas, más densas arriba y al frente
        go = np.zeros(len(P), F); r = np.random.default_rng(sem); n = 260 if k == 'camisa' else 120
        cen = np.stack([r.normal(0, .15, n), r.normal(1.18, .15, n) if k == 'camisa' else r.normal(.72, .22, n), -np.abs(r.normal(.10, .06, n))], 1); rad = .0022 + .008 * r.random(n) ** 4
        for a, b in zip(cen, rad): v_ = P - a.astype(F); v_[..., 1] *= .62; e = (v_ ** 2).sum(-1); j = np.flatnonzero(e < (b * 1.5) ** 2); go[j] = np.maximum(go[j], suave(np.sqrt(e[j]) * (.8 + .5 * fina[j]), b * 1.15, b * .8))
        sg = np.array((.165, .026, .020), F); q = q * (1 - go[..., None] * .88) + sg * go[..., None] * .88
        # la sangre que ya estaba: costra oscura con lomos húmedos y corrimientos
        cor = ruido(p * np.array((46., 6., 46.), F), 4, .6); sang = c0 * (.62 + .75 * (cor - .3))[..., None] * (1 + .35 * pl[..., None]); q = q + (sang - q) * san[..., None]
        c[M] = np.clip(q, 0, 1)
    o = Image.fromarray((c * 255 + .5).astype(np.uint8)).resize(im.size, Image.LANCZOS)
    if alfa: o.putalpha(alfa)
    o.save(S + '/' + os.path.basename(f))
for f in os.listdir(E):
    if not os.path.exists(S + '/' + f) and not f.endswith('.avif'): shutil.copy(E + '/' + f, S + '/' + f)
