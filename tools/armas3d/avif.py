"""PNG -> AVIF para el juego. A igual peso guarda el relieve bastante mejor que WebP (docs/v2/armas/realismo.md)."""
from PIL import Image

# calidad y colores por tipo: el relieve y el ORM llevan datos distintos en cada canal, así que van 4:4:4
# El zombi y el rival se guardaron con 52, 42 y 44: si se rehacen con estas calidades, revisar la cara de cerca
TIPOS = {'color': dict(quality=47, subsampling='4:2:0'), 'normal': dict(quality=36, subsampling='4:4:4'), 'orm': dict(quality=40, subsampling='4:4:4')}


def guardar(png, sal, tipo, lado=0, extra=0):
    im = Image.open(png).convert('RGB')
    if lado and im.width > lado: im = im.resize((lado, lado), Image.BOX)
    o = dict(TIPOS[tipo]); o['quality'] += extra
    im.save(sal, 'AVIF', speed=2, range='full', **o)
