"""Cómo se revela la calle en cuarentena. No necesita Blender."""
import numpy as np
L_ = [(5.0, 11.5), (-5.0, -12.5), (15, -5.), (-5, 27), (32, 5.), (-31, -5.)]
NIEBLA = dict(dens=.015, alto=9., aire=.003, color=(.020, .026, .038), sube=.3, faroles=[((x, y, 6.9), (1., .55, .20), 1.1) for x, y in L_], velo=(1., .95, .88))
FAROLES_B = [((-3.6, 11.0, 1.7), (1., 1., 1.), 2.6)]
def cielo_(D, ruido3, suave):
    z = np.clip(D[..., 2], .02, 1)[..., None]; p = np.concatenate([D[..., :2] / (z + .15) * 1.1, z * 0 + .7], -1); n = suave(ruido3(p + .4 * ruido3(p * 1.5 + 3, 4)[..., None], 6, .55), .30, .72)[..., None]
    return ((np.array((.022, .027, .040)) + np.array((.050, .042, .036)) * np.exp(-5 * z)) * (.45 + 1.1 * n)).astype(np.float32)
EXPO = dict(A=2.5, B=1.0, C=1.2); CALIDAD = (89, 76, 80)
JUEGO = dict(tinte=(0.72, 0.64, 0.56), linterna=dict(color=(1.0, 0.95, 0.86), fuerza=0.6, ancho=0.38), parpadeo=dict(tipo='baliza', color=(0.85, 0.16, 0.1), color2=(0.12, 0.28, 0.85), vel=4.2, en=(-3.65, 11.5)), bruma=0.5, tiro=0.8, brazo=2.0, niebla=dict(dens=0.022), vel=1, libre=None, velo=0.008, claro=0.8, corre=(-0.2, -0.45), piso=dict(fuerza=0.6, escala=3, tono=0.62, seco=(0.3, 0.5, 1.3, 2.0)), cerca=2)
