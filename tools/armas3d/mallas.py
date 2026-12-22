"""SDF -> malla fina -> malla liviana. Uso: python mallas.py carpeta_trabajo"""
import sys, os, subprocess, numpy as np
from concurrent.futures import ProcessPoolExecutor
from skimage.measure import marching_cubes
from sdf import F, largo
from pistola import PARTES

AQUI = os.path.dirname(os.path.abspath(__file__))


def rejilla(f, lo, hi, paso, B=8):
    n = (np.ceil((np.array(hi) - lo) / paso / B).astype(int)) * B
    lo = np.array(lo, F)
    vol = np.empty(n, F)
    nb = n // B
    ib = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing='ij'), -1).reshape(-1, 3)
    d = f(lo + (ib * B + (B - 1) / 2).astype(F) * F(paso))[0]
    cerca = np.abs(d) < B * paso * 0.87 * 1.6
    vol = np.repeat(np.repeat(np.repeat(d.reshape(nb), B, 0), B, 1), B, 2).copy()
    o = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
    ic = ib[cerca]
    for s in range(0, len(ic), 400):
        i = (ic[s:s + 400, None] * B + o).reshape(-1, 3)
        vol[i[:, 0], i[:, 1], i[:, 2]] = f(lo + i.astype(F) * F(paso))[0]
    return vol, lo


def hacer(nombre, dir):
    f, lo, hi, tri = PARTES[nombre][:4]
    paso = 0.0011 if nombre == 'manga' else 0.0007 if nombre == 'mano' else 0.00038
    vol, o = rejilla(f, np.array(lo) - 0.002, np.array(hi) + 0.002, paso)
    vol[[0, -1]] = vol[:, [0, -1]] = 1e-3; vol[:, :, [0, -1]] = 1e-3
    v, c, _, _ = marching_cubes(vol, 0.0)
    v = (v * paso + o).astype(F)
    a, b = f'{dir}/{nombre}.fina', f'{dir}/{nombre}.leve'
    with open(a, 'wb') as h:
        h.write(np.array([len(v), len(c)], np.uint32).tobytes() + v.tobytes() + c.astype(np.uint32).tobytes())
    e = subprocess.run(['node', f'{AQUI}/simplifica.mjs', a, b, str(tri)], capture_output=True, text=True)
    if e.returncode: raise RuntimeError(e.stderr)
    r = np.fromfile(b, np.uint32, 2)
    os.remove(a)
    return f'{nombre}: {len(c)} -> {r[1]} triangulos, error {e.stdout.strip()} mm'


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(hacer, sys.argv[2:] or PARTES, [sys.argv[1]] * len(PARTES)): print(r, flush=True)
