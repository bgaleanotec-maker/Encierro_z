"""PNG -> AVIF y mallas .npz -> .uv para empacar.mjs. Uso: python texturas.py arma trabajo [lado_orm] [lado_mano]"""
import sys, json, importlib, numpy as np
from concurrent.futures import ThreadPoolExecutor
from avif import guardar
T, lo, lm = sys.argv[2], *map(int, (sys.argv[3:] + [512, 512])[:2])
MOD = importlib.import_module(sys.argv[1]); PARTES = [z.nombre for z in MOD.PARTES]; MANOS = getattr(MOD, 'MANOS', {})
if MANOS: # las piezas que hizo manos.py
    pt = json.load(open(f'{T}/partes.json')); pt = {k: v for k, v in pt.items() if k in PARTES}
    for n, c in MANOS.items():
        for k in (n, n + '_manga'): PARTES.append(k); pt[k] = dict(mueve='manoi' if c.get('sale') else c.get('mueve', 'base'), atlas='mano', mejora='', sin='', apoyo=n == 'apoyo')
    json.dump(pt, open(f'{T}/partes.json', 'w'))
EN = getattr(MOD, 'EN_MANO', None)
with ThreadPoolExecutor(4) as e:
    list(e.map(lambda k: guardar(f'{T}/{k[0]}_{k[1]}.png', f'{T}/{k[0]}_{k[1]}.avif', k[1], min(lo if k[1] == 'orm' else 4096, lm if k[0] == 'mano' else 4096)), [(a, n) for a in ('arma', 'mano') for n in ('color', 'normal', 'orm')]))
M = {}
for n in PARTES + (['municion'] if EN else []):
    z = dict(np.load(f'{T}/{EN[0] if n == "municion" and EN else n}.npz'))
    if hasattr(MOD, 'pone'): z['v'], z['n'] = MOD.pone(n, z['v'], True), MOD.pone(n, z['n'], False)
    if n == 'municion' and EN: z['v'] = z['v'] + np.array(EN[1])                            # el mismo cargador, en la mano izquierda
    if 'c' in z: z['c'].astype(np.float32).tofile(f'{T}/{n}.luz')
    open(f'{T}/{n}.uv', 'wb').write(np.concatenate([z['v'], z['n'], z['uv']], 1).astype(np.float32).tobytes() + z['t'].astype(np.uint32).tobytes())
    M[n] = dict(nv=len(z['v']), nt=len(z['t']))
json.dump(M, open(f'{T}/mallas.json', 'w'))
if EN: pt = json.load(open(f'{T}/partes.json')); pt['municion'] = dict(mueve='manoi', atlas='arma', mejora='', sin='', apoyo=False); json.dump(pt, open(f'{T}/partes.json', 'w'))
