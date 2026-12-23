"""PNG -> AVIF y mallas .npz -> .uv para empacar.mjs. Uso: python texturas.py arma trabajo [lado_orm] [lado_mano]"""
import sys, json, importlib, numpy as np
from concurrent.futures import ThreadPoolExecutor
from avif import guardar
T, lo, lm = sys.argv[2], *map(int, (sys.argv[3:] + [512, 512])[:2])
PARTES = [z.nombre for z in importlib.import_module(sys.argv[1]).PARTES]
with ThreadPoolExecutor(4) as e:
    list(e.map(lambda k: guardar(f'{T}/{k[0]}_{k[1]}.png', f'{T}/{k[0]}_{k[1]}.avif', k[1], min(lo if k[1] == 'orm' else 4096, lm if k[0] == 'mano' else 4096)), [(a, n) for a in ('arma', 'mano') for n in ('color', 'normal', 'orm')]))
M = {}
for n in PARTES:
    z = np.load(f'{T}/{n}.npz')
    open(f'{T}/{n}.uv', 'wb').write(np.concatenate([z['v'], z['n'], z['uv']], 1).astype(np.float32).tobytes() + z['t'].astype(np.uint32).tobytes())
    M[n] = dict(nv=len(z['v']), nt=len(z['t']))
json.dump(M, open(f'{T}/mallas.json', 'w'))
