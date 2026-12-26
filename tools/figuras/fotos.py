"""Fotos de respaldo a AVIF con transparencia. python fotos.py entrada/ www/modelos/fotos"""
import sys, os, shutil; from PIL import Image
import numpy as np
def claro(i, g): a = np.asarray(i).astype(np.float32); a[..., :3] = 255 * (a[..., :3] / 255) ** (1 / g); return Image.fromarray(a.round().astype(np.uint8))
E, S = sys.argv[1:3]; os.makedirs(S, exist_ok=True)
for n, q in (('zombis', 42), ('armas', 56)): claro(Image.open(f'{E}/{n}.png').convert('RGBA'), 1.35 if n == 'zombis' else 1.).save(f'{S}/{n}.avif', 'AVIF', quality=q, speed=2, subsampling='4:2:0'); print(n, os.path.getsize(f'{S}/{n}.avif') // 1024, 'KB')
shutil.copy(f'{E}/fotos.json', S)
