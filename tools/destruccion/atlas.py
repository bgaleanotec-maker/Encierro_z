<<<<<<< HEAD
"""Junta todo en dos imágenes livianas y escribe dónde quedó cada pieza.
  python modelos.py PIEZAS && python atlas.py PIEZAS ../../www/modelos/destruccion ../../www/js/destruccion/sitios.js
  python modelos.py PIEZAS cas && python atlas.py PIEZAS ../../www/modelos/destruccion ../../www/js/destruccion/sitios.js cas   cambia solo las vainas"""
import sys, os, json
=======
"""Junta todo en tres imágenes livianas y escribe dónde quedó cada pieza.
  python modelos.py PIEZAS && python atlas.py PIEZAS ../../www/modelos/destruccion ../../www/js/destruccion/sitios.js"""
import sys, os
>>>>>>> x-explosion2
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
<<<<<<< HEAD
LISTA = [('fuego', i, (160, 160)) for i in range(CUADROS)] + [('nube', i, (112, 112)) for i in range(4)] + [('lado', i, (192, 96)) for i in range(4)] + [('frente', i, (128, 128)) for i in range(4)] \
    + [(t, i, (96, 96)) for t in ('yeso', 'concreto') for i in range(3)] + [(t, i, (80, 80)) for t in ('madera', 'lata') for i in range(2)] + [('boquete', i, (224, 224)) for i in range(3)] + [('mordisco', i, (96, 96)) for i in range(3)] + [('quemado', 0, (160, 160)), ('humo', 0, (112, 112)), ('humo', 1, (96, 96))]
def acomodar(piezas, ancho):
    x = y = fila = 0; S = {}
    for n, im in sorted(piezas, key=lambda p: -p[1].height):
        if x + im.width > ancho: x = 0; y += fila + 2; fila = 0
        S[n] = [x, y, im.width, im.height]; x += im.width + 2; fila = max(fila, im.height)
    H = Image.new('RGBA', (ancho, (y + fila + 3) // 4 * 4)); [H.paste(im, tuple(S[n][:2])) for n, im in piezas]; return H, S
def rebosar(im, n=3): # el color sigue un poco más allá del borde: sin orlas oscuras al achicar
    a = np.asarray(im).astype(float); al = a[..., 3] > 0; c = a[..., :3] * al[..., None]
    for _ in range(n):
        s = sum(np.roll(np.roll(c, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1)); k = sum(np.roll(np.roll(al, i, 0), j, 1).astype(float) for i in (-1, 0, 1) for j in (-1, 0, 1)); q = ~al & (k > 0); c[q] = (s[q].T / k[q]).T; al = al | q
    a[..., :3] = np.where(a[..., 3:] > 0, a[..., :3], c); return Image.fromarray(a.astype('uint8'), 'RGBA')
def escribir(S):
    with open(JS, 'w') as f:
        f.write('// Lo escribe tools/destruccion/atlas.py: [x, y, ancho, alto] de cada pieza en modelos/destruccion/*.webp.\nexport const SITIOS = {\n' + ''.join('  %s: %s,\n' % (k, json.dumps(v, separators=(',', ':')).replace('"', '')) for k, v in S.items()) + '};\n')
def cambiar(pref): # pone las piezas de PIEZAS que empiezan por pref en la hoja 'cosas' que ya existe; las nuevas van en una fila al final
    import re
    S = json.loads(re.sub(r'(\w+):', r'"\1":', re.sub(r',\s*}', '}', open(JS).read().split('SITIOS = ')[1].rstrip().rstrip(';')))); s = S['cosas']; f = os.path.join(SAL, 'cosas.webp'); H = Image.open(f).convert('RGBA')
    P = {n[:-4]: Image.open(os.path.join(PZ, n)).convert('RGBA') for n in sorted(os.listdir(PZ)) if n.startswith(pref) and n[:-4][-1:].isdigit()}
    N = {n: i for n, i in P.items() if n not in s}
    if N:
        y = max(v[1] + v[3] for v in s.values()) + 2; x = 0; G = Image.new('RGBA', (H.width, (y + max(i.height for i in N.values()) + 3) // 4 * 4)); G.paste(H.crop((0, 0, H.width, min(H.height, y)))); H = G
        for n, i in N.items(): s[n] = [x, y, i.width, i.height]; x += i.width + 2
        assert x <= H.width + 2
    for n, i in P.items(): x, y, w, h = s[n]; assert i.size == (w, h), n; H.paste(i, (x, y))
    H = rebosar(H); H.save(f, quality=86, alpha_quality=90, method=6); escribir(S); print('cosas', H.size, round(os.path.getsize(f) / 1024), 'KB', len(P), 'piezas')
if __name__ == '__main__' and len(sys.argv) > 4: cambiar(sys.argv[4])
elif __name__ == '__main__':
=======
LISTA = [('nube', i, (112, 112)) for i in range(4)] + [('lado', i, (192, 96)) for i in range(4)] + [('frente', i, (128, 128)) for i in range(4)] \
    + [(t, i, (96, 96)) for t in ('yeso', 'concreto') for i in range(3)] + [(t, i, (80, 80)) for t in ('madera', 'lata') for i in range(2)] + [('boquete', i, (224, 224)) for i in range(3)] + [('mordisco', i, (96, 96)) for i in range(3)] + [('quemado', 0, (160, 160))]
if __name__ == '__main__':
>>>>>>> x-explosion2
    with Pool(4) as p: E = p.map(hacer, LISTA, chunksize=1)
    lee = lambda n: (n, Image.open(os.path.join(PZ, n + '.png')).convert('RGBA'))
    C = [lee('piedra%d' % i) for i in range(6)] + [lee('astilla%d' % i) for i in range(4)] + [lee('lata%d' % i) for i in range(3)] + [lee('cas%s%d' % (t, k)) for t in 'rpem' for k in range(6)]
    O = []
    for n in ('barril', 'caja', 'muro'): o = lee(n)[1]; O.append((n, o.crop(o.getbbox())))
    S = {}
    for nombre, L, w, q in (('efectos', E, 1024, 74), ('cosas', C + O, 776, 82)):
<<<<<<< HEAD
        H, s = acomodar(L, w); H = rebosar(H); f = os.path.join(SAL, nombre + '.webp'); H.save(f, quality=q, alpha_quality=80, method=6); S[nombre] = s; print(nombre, H.size, round(os.path.getsize(f) / 1024), 'KB')
    escribir(S)
=======
        H, s = F.acomodar(L, w); H = F.rebosar(H); f = os.path.join(SAL, nombre + '.webp'); H.save(f, quality=q, alpha_quality=80, method=6); S[nombre] = s; print(nombre, H.size, round(os.path.getsize(f) / 1024), 'KB')
    S['fuego'] = F.hoja(SAL); F.sitios(JS, S)
>>>>>>> x-explosion2
