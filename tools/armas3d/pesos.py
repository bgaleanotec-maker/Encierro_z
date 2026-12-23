"""Personaje: mallas horneadas + huesos -> .uv con pesos y esqueleto. Uso: python pesos.py zombi TRABAJO [q_color q_normal q_orm]"""
import sys, json, importlib, numpy as np
M = importlib.import_module(sys.argv[1]); T = sys.argv[2]
N = [h[0] for h in M.HUESOS]; info = {}
for z in M.PARTES:
    g = np.load(f'{T}/{z.nombre}.npz'); v = g['v']; W = M.pesos(z.nombre, v)
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w = np.where(w < .02, 0, w); w /= w.sum(1)[:, None]
    q = np.round(w * 255); q[:, 0] += 255 - q.sum(1)
    open(f'{T}/{z.nombre}.uv', 'wb').write(np.concatenate([v, g['n'], g['uv']], 1).astype(np.float32).tobytes() + g['t'].astype(np.uint32).tobytes() + np.where(q > 0, i, 0).astype(np.uint8).tobytes() + q.astype(np.uint8).tobytes())
    info[z.nombre] = dict(nv=len(v), nt=len(g['t']), malla=z.mejora or getattr(M, 'MALLA', {}).get(z.nombre, 'cuerpo'))
json.dump(dict(piezas=info, huesos=[dict(n=a, padre=N.index(b) if b else -1, p=[float(x) for x in c]) for a, b, c in M.HUESOS]), open(f'{T}/mallas.json', 'w'))

# texturas a WebP: normales a tamaño completo; sombra y otras pinturas a la mitad
import glob, os
from PIL import Image
for f in glob.glob(f'{T}/zombi_*.png'):
    n = os.path.basename(f)[6:-4]; im = Image.open(f)
    if n != 'normal' and n != 'color': im = im.resize((im.width // 2, im.height // 2), Image.BOX)
    im.save(f[:-3] + 'webp', quality=82 if n[:3] != 'orm' else 76, method=6, use_sharp_yuv=True)
