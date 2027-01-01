"""Cómo se revela la noche de niebla. No necesita Blender."""
import numpy as np
LUNA = (.55, .62, .52)
FAR = [((2.34, 8.4, 3.0), (1., .60, .28), .42), ((-3.24, -9.5, 3.0), (1., .60, .28), .30), ((2.24, 23., 3.1), (1., .60, .28), .36), ((-1.2, 35, 2.8), (1., .5, .2), .22)]
NIEBLA = dict(dens=.047, alto=2.6, aire=.006, color=(.013, .020, .031), sube=.4, luna=(LUNA, (.10, .125, .16)), faroles=FAR, velo=(.9, .95, 1.))
EXPO = dict(A=2.2, C=1.); CALIDAD = (74, 58, 60)
def cielo_(D, ruido3, suave):
    L = np.array(LUNA, np.float32); L /= np.linalg.norm(L); m = D @ L; z = np.clip(D[..., 2], .02, 1)[..., None]; p = np.concatenate([D[..., :2] / (z + .18) * 1.5, z * 0 + .3], -1)
    n = suave(ruido3(p + .55 * ruido3(p * 1.7 + 5, 4)[..., None], 6, .55), .36, .68); disco = suave(m, .99925, .99945)
    halo = np.exp(-(1 - m) * 900) * .30 + np.exp(-(1 - m) * 60) * .16 + np.exp(-(1 - m) * 9) * .06
    azul = np.array((.0075, .0115, .019)) * (1 + 1.2 * np.exp(-3 * z)); nube = np.array((.030, .040, .058)) * (.25 + 1.0 * n[..., None] ** 1.4)
    x = azul * (1 - n[..., None]) + nube * n[..., None] * (.55 + 9 * halo[..., None]); return (x + (1 - .72 * n)[..., None] * (halo[..., None] * np.array((.75, .88, 1.)) * .55 + disco[..., None] * np.array((1.5, 1.6, 1.6)))).astype(np.float32)

JUEGO = dict(tinte=(0.62, 0.62, 0.66), linterna=dict(color=(1.0, 0.95, 0.86), fuerza=0.55, ancho=0.36), bruma=0.5, tiro=0.75, brazo=2.2, niebla=dict(dens=0.03), vel=1, libre=None, velo=0.02, claro=1.1, corre=(-0.4, -0.45), piso=dict(fuerza=0.55, escala=1.5, tono=0.6, seco=(0.1, 0.4, 90, 99)), cerca=2)
