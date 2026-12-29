"""Junta las fotos de fotos-combate.mjs: www/modelos/fotos/combate.avif (el soldado), combate-color.webp (dónde va el
color del equipo) y combate.json. python3 fotos-combate.py carpeta"""
import sys, os, json
import numpy as np
from PIL import Image
D = sys.argv[1]; S = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../www/modelos/fotos'); I = json.load(open(f'{D}/combate.json')); M = I['m']
pw, ph = round(I['pie']['w'] * M), round(I['pie']['h'] * M); cw, ch = round(I['cae']['w'] * M), round(I['cae']['h'] * M)
cols = I['pasos'] + 2; L = len(I['lados']); C = len(I['caidas']); T = len(I['tm'])
W = max(cols * pw, T * cw); H = L * ph + C * ch; hoja = np.zeros((H, W, 4), np.float32); color = np.zeros((H, W), np.float32)
GAMA = 1.25 # un poco más claro: sin la luz del 3D se pierde en los lugares oscuros
def poner(n, x, y, w, h):
    a, b = [np.asarray(Image.open(f'{D}/{n}-{k}.png').convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')).astype(np.float32) for k in 'nb']
    rgb = 255 * (a[..., :3] / 255) ** (1 / GAMA)
    m = np.clip(((b[..., :3] - a[..., :3]).mean(-1) - 6) * 1.2, 0, 255); color[y:y + h, x:x + w] = m * a[..., 3] / 255
    hoja[y:y + h, x:x + w, :3] = rgb * (1 - 0.8 * np.minimum(1, m / 150))[..., None]; hoja[y:y + h, x:x + w, 3] = a[..., 3] # ahí manda el color del equipo
for l in range(L):
    for i in range(cols): poner(f'p{l}-{i}', i * pw, l * ph, pw, ph)
for l in range(C):
    for i in range(T): poner(f'c{l}-{i}', i * cw, L * ph + l * ch, cw, ch)
Image.fromarray(hoja.round().clip(0, 255).astype(np.uint8), 'RGBA').save(f'{S}/combate.avif', 'AVIF', quality=48, speed=2, subsampling='4:2:0')
z = np.zeros((H, W, 4), np.uint8); z[..., :3] = 255; z[..., 3] = color.astype(np.uint8)
Image.fromarray(z, 'RGBA').resize((W // 2, H // 2), Image.BOX).save(f'{S}/combate-color.webp', quality=1, method=6, alpha_quality=60)
json.dump({k: I[k] for k in ('m', 'pasos', 'pie', 'cae', 'lados', 'caidas', 'tm', 'boca')}, open(f'{S}/combate.json', 'w'), separators=(',', ':'))
for f in ('combate.avif', 'combate-color.webp', 'combate.json'): print(f, os.path.getsize(f'{S}/{f}') // 1024, 'KB')
print(W, H)
