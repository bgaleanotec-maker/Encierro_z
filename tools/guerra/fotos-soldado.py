"""Junta las tres poses de fotos-soldado.mjs en www/modelos/fotos/soldados.webp. python3 fotos-soldado.py carpeta"""
import sys, os
from PIL import Image
D = sys.argv[1]; hoja = Image.new('RGBA', (1488, 804))
for i in range(3):
    im = Image.open(f'{D}/soldado-{i}.png').crop((102, 435, 722, 1440)).resize((496, 804), Image.LANCZOS); hoja.paste(im, (496 * i, 0))
s = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../www/modelos/fotos/soldados.webp'); hoja.save(s, quality=80, method=6, alpha_quality=85); print(os.path.getsize(s))
