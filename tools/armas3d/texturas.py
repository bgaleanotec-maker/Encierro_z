"""PNG -> WebP y mallas .npz -> .uv para empacar.mjs. Uso: python texturas.py arma trabajo q_color q_normal q_orm lado_orm lado_mano"""
import sys, json, importlib, numpy as np
from PIL import Image
T, qc, qn, qo, lo, lm = sys.argv[2], *map(int, sys.argv[3:8])
PARTES = [z.nombre for z in importlib.import_module(sys.argv[1]).PARTES]
for a in ('arma', 'mano'):
    for n, q in (('color', qc), ('normal', qn), ('orm', qo)):
        im = Image.open(f'{T}/{a}_{n}.png')
        l = min(im.width, lm if a == 'mano' else im.width, lo if n == 'orm' else im.width)
        if im.width > l: im = im.resize((l, l), Image.BOX)
        im.save(f'{T}/{a}_{n}.webp', quality=q, method=6, **({'use_sharp_yuv': True}))
M = {}
for n in PARTES:
    z = np.load(f'{T}/{n}.npz')
    open(f'{T}/{n}.uv', 'wb').write(np.concatenate([z['v'], z['n'], z['uv']], 1).astype(np.float32).tobytes() + z['t'].astype(np.uint32).tobytes())
    M[n] = dict(nv=len(z['v']), nt=len(z['t']))
json.dump(M, open(f'{T}/mallas.json', 'w'))
