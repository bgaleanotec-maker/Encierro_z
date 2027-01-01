"""Junta todo en tres imágenes livianas y escribe dónde quedó cada pieza.
  python modelos.py PIEZAS && python atlas.py PIEZAS ../../www/modelos/destruccion ../../www/js/destruccion/sitios.js"""
import sys, os
from multiprocessing import Pool
import numpy as np
from PIL import Image
import volumen as V, marcas as M, fuego as F
PZ, SAL, JS = sys.argv[1:4]; os.makedirs(SAL, exist_ok=True)
def hacer(a):
    n, i, lado = a
    r = {'nube': lambda: V.nube([31, 33, 34, 37][i]), 'lado': lambda: V.fogonazo_lado(i), 'frente': lambda: V.fogonazo_frente(i),
         'yeso': lambda: M.agujero(i + 1, 'yeso'), 'concreto': lambda: M.agujero(i + 1, 'concreto'), 'madera': lambda: M.agujero(i + 1, 'madera'), 'lata': lambda: M.agujero(i + 1, 'lata'),
         'boquete': lambda: M.boquete(i + 1), 'mordisco': lambda: M.mordisco(i + 1), 'quemado': F.quemado}[n]()
    im = Image.fromarray((np.clip(r, 0, 1) * 255 + 0.5).astype('uint8'), 'RGBA')
    if n == 'nube': # sin aire alrededor: se recorta y se deja cuadrada
        b = im.getbbox(); im = im.crop(b).resize(lado, Image.LANCZOS)
        a = np.asarray(im).astype(float); h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; r = np.hypot((x - w / 2 + .5) / (w / 2), (y - h / 2 + .5) / (h / 2))
        k = np.clip((r - .38) / .60, 0, 1); a[..., 3] = 255 * (a[..., 3] / 255) ** 1.25 * (1 - k * k * (3 - 2 * k)); im = Image.fromarray(a.astype('uint8'), 'RGBA') # orilla que se pierde: muchas encimadas no dibujan aros
    return n + str(i), im.resize(lado, Image.LANCZOS)
LISTA = [('nube', i, (112, 112)) for i in range(4)] + [('lado', i, (192, 96)) for i in range(4)] + [('frente', i, (128, 128)) for i in range(4)] \
    + [(t, i, (96, 96)) for t in ('yeso', 'concreto') for i in range(3)] + [(t, i, (80, 80)) for t in ('madera', 'lata') for i in range(2)] + [('boquete', i, (224, 224)) for i in range(3)] + [('mordisco', i, (96, 96)) for i in range(3)] + [('quemado', 0, (160, 160))]
if __name__ == '__main__':
    with Pool(4) as p: E = p.map(hacer, LISTA, chunksize=1)
    lee = lambda n: (n, Image.open(os.path.join(PZ, n + '.png')).convert('RGBA'))
    C = [lee('piedra%d' % i) for i in range(6)] + [lee('astilla%d' % i) for i in range(4)] + [lee('lata%d' % i) for i in range(3)] + [lee('cas%s%d' % (t, k)) for t in 'rpe' for k in range(6)]
    O = []
    for n in ('barril', 'caja', 'muro'): o = lee(n)[1]; O.append((n, o.crop(o.getbbox())))
    S = {}
    for nombre, L, w, q in (('efectos', E, 1024, 74), ('cosas', C + O, 776, 82)):
        H, s = F.acomodar(L, w); H = F.rebosar(H); f = os.path.join(SAL, nombre + '.webp'); H.save(f, quality=q, alpha_quality=80, method=6); S[nombre] = s; print(nombre, H.size, round(os.path.getsize(f) / 1024), 'KB')
    S['fuego'] = F.hoja(SAL); F.sitios(JS, S)
