"""Cómo se revela la casa abandonada. No necesita Blender."""
import numpy as np
from ficha_niebla import cielo_ as _c
LUNA = (-.52, -.55, .55)
NIEBLA = dict(dens=.022, alto=2.2, aire=.003, color=(.016, .023, .036), sube=.3, luna=(LUNA, (.06, .08, .11)), faroles=[((.3, 12.4, 1.8), (1., .35, .12), .55), ((-2.2, 12.6, 7.6), (1., .5, .17), .4)], velo=(.9, .95, 1.))
def cielo_(D, ruido3, suave):
    import ficha_niebla as N; a = N.LUNA; N.LUNA = LUNA
    try: return _c(D, ruido3, suave)
    finally: N.LUNA = a
EXPO = dict(A=3.3, C=1.1); CALIDAD = (80, 70, 74)
JUEGO = dict(tinte=(0.58, 0.64, 0.78), linterna=dict(color=(1.0, 0.95, 0.86), fuerza=0.6, ancho=0.38), bruma=0.55, tiro=0.75, brazo=2.2, niebla=dict(dens=0.022), vel=1, libre=None, velo=0.01, claro=1.3, corre=(0.42, 0.44), piso=dict(fuerza=0.55, escala=1.5, tono=0.6, seco=(0.1, 0.3, 90, 99)), cerca=2)
