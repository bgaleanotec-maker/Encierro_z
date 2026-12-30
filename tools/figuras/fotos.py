"""Fotos de respaldo a AVIF con transparencia. python fotos.py entrada/ www/modelos/fotos"""
import sys, os, shutil; from PIL import Image
import numpy as np
def claro(i, g): a = np.asarray(i).astype(np.float32); a[..., :3] = 255 * (a[..., :3] / 255) ** (1 / g); return Image.fromarray(a.round().astype(np.uint8))
def orilla(i): # el color del borde sigue por debajo de lo transparente: sin esto el AVIF deja un hilo claro alrededor
    from scipy.ndimage import distance_transform_edt
    a = np.asarray(i).copy(); m = a[..., 3] < 200; d, (y, x) = distance_transform_edt(m, return_indices=True); c = d <= 5; a[m & c, :3] = a[y, x][m & c, :3]; a[~c, :3] = 48; return Image.fromarray(a)
E, S = sys.argv[1:3]; os.makedirs(S, exist_ok=True)
for n, q in [('zombis', 42)] + [('arma-' + a, 40) for a in ('pistola', 'escopeta', 'rifle', 'magnum')]:
    if not os.path.exists(f'{E}/{n}.png'): continue
    (claro(Image.open(f'{E}/{n}.png').convert('RGBA'), 1.35) if n == 'zombis' else orilla(Image.open(f'{E}/{n}.png').convert('RGBA'))).save(f'{S}/{n}.avif', 'AVIF', quality=q, speed=2, subsampling='4:2:0'); print(n, os.path.getsize(f'{S}/{n}.avif') // 1024, 'KB')
shutil.copy(f'{E}/fotos.json', S)
