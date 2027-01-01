"""Manga larga en reposo, sobre un antebrazo de medidas reales. python brazo_base.py BASE  (usa bpy, después de manos_base.py)
La tela es propia: se simula sobre el brazo un poco doblado, con tela de sobra solo donde de verdad se junta (detrás del puño y en el codo),
y después se endereza. Deja manga.npz: anillos q[largo, vuelta, 3] con x a lo largo del brazo, y lo grueso de la muñeca, z lo ancho,
y S, los metros desde la muñeca (negativos: encima del guante). manos.py la dobla con cada muñeca."""
import sys, os, numpy as np, bpy
from scipy.ndimage import gaussian_filter
T = sys.argv[1]; COD = np.radians(38); LF = .250; rd = .060; TOT = .46; S0 = -.018; PU = .024      # antebrazo, codo, largo total, borde y fin del puño
# medio ancho (z) y medio grueso (y) del brazo: la muñeca es ovalada y delgada, lo más grueso queda cerca del codo
TS = [-.02, 0, .03, .08, .13, .18, .23, .28, .36, .46]; AZ = [.0350, .0310, .0285, .0330, .0385, .0415, .0420, .0425, .0460, .0500]; AY = [.0255, .0225, .0225, .0290, .0355, .0395, .0410, .0420, .0455, .0490]
HO = ([S0, PU, PU + .010, .060, .120, .200, .250, TOT], [.0050, .0050, .0095, .0100, .0060, .0060, .0080, .0070])              # cuánto más ancha es la manga
NL = 170; NA = 76; S = np.linspace(S0, TOT, NL); an = np.arange(NA) / NA * 2 * np.pi
def eje(s):
    a0 = LF - rd * np.tan(COD / 2); ar = rd * COD
    if s < a0: return np.array([s, 0, 0.]), 0.
    if s < a0 + ar: t = (s - a0) / rd; return np.array([a0 + rd * np.sin(t), rd * (1 - np.cos(t)), 0]), t
    d = np.array([np.cos(COD), np.sin(COD), 0]); return np.array([a0 + rd * np.sin(COD), rd * (1 - np.cos(COD)), 0]) + d * (s - a0 - ar), COD
EJ = [eje(s) for s in S]; C = np.array([e[0] for e in EJ]); G = np.array([e[1] for e in EJ]); D = np.stack([np.cos(G), np.sin(G), G * 0], 1); U = np.stack([-np.sin(G), np.cos(G), G * 0], 1); Z = np.array([0, 0, 1.])
def tubo(mas=0.): return C[:, None] + U[:, None] * (np.cos(an) * (np.interp(S, TS, AY)[:, None] + mas))[..., None] + Z * (np.sin(an) * (np.interp(S, TS, AZ)[:, None] + mas))[..., None]
def obj(n, v, F): m = bpy.data.meshes.new(n); m.from_pydata(np.asarray(v, float).reshape(-1, 3).tolist(), [], F); m.update(); o = bpy.data.objects.new(n, m); bpy.context.scene.collection.objects.link(o); return o
bpy.ops.wm.read_factory_settings(use_empty=True); caras = [(i * NA + j, i * NA + (j + 1) % NA, (i + 1) * NA + (j + 1) % NA, (i + 1) * NA + j) for i in range(NL - 1) for j in range(NA)]
ch = obj('brazo', tubo(), caras); ch.modifiers.new('c', 'COLLISION'); ch.collision.thickness_outer = .0020; ch.collision.cloth_friction = 20
fr = sum(np.sin(S[:, None] * k + p + np.sin(an * m + p2)[None] * 1.5) * a for k, p, m, p2, a in ((62, 0, 1, 1, 1.), (95, 2, 2, .3, .7), (38, 4, 1, 3, .8)))
m = obj('manga', tubo((np.interp(S, *HO)[:, None] + fr * .0022 * np.clip((S - PU) / .015, 0, 1)[:, None])), caras); fijo, sobra = m.vertex_groups.new(name='fijo'), m.vertex_groups.new(name='sobra')
gr = lambda c, a: np.exp(-((S - c) / a) ** 2)
for i, s in enumerate(S):
    x = max(1 - max(s - PU, 0) / .005, 1 - (TOT - s) / .012, 0); fila = list(range(i * NA, i * NA + NA))
    if x > 0: fijo.add(fila, float(min(1, x)), 'REPLACE')
    sobra.add(fila, float(np.clip(gr(.050, .030)[i] + .75 * gr(.245, .050)[i], 0, 1)), 'REPLACE')
POCA, MUCHA, DOBLA, FIN = (float(x) for x in os.environ.get('TELA', '.06,.18,65,38').split(',')); FIN = int(FIN)
cl = m.modifiers.new('tela', 'CLOTH'); s_ = cl.settings; s_.quality = 6; s_.mass = .3; s_.tension_stiffness = s_.compression_stiffness = 30; s_.shear_stiffness = 10; s_.bending_stiffness = DOBLA; s_.air_damping = 2.; s_.vertex_group_mass = 'fijo'; s_.pin_stiffness = 1; s_.vertex_group_shrink = 'sobra'; s_.shrink_min = -POCA; s_.shrink_max = -MUCHA
cl.collision_settings.collision_quality = 3; cl.collision_settings.distance_min = .0016; cl.collision_settings.use_self_collision = True; cl.collision_settings.self_distance_min = .0016; cl.point_cache.frame_end = FIN
sc = bpy.context.scene; sc.gravity = (0, -3., 0); sc.frame_end = FIN
for k in range(1, FIN + 1): sc.frame_set(k)
ev = m.evaluated_get(bpy.context.evaluated_depsgraph_get()); t = np.empty(NL * NA * 3, np.float32); ev.data.vertices.foreach_get('co', t); t = t.reshape(NL, NA, 3).astype(float)
# enderezar: cada punto, por su sitio a lo largo del eje y alrededor de él
q = np.empty_like(t)
for i in range(NL):
    for j in range(NA):
        k = np.argmin(((C[max(0, i - 25):i + 26] - t[i, j]) ** 2).sum(1)) + max(0, i - 25); d = t[i, j] - C[k]; q[i, j] = S[k] + d @ D[k], d @ U[k], d[2]
q[..., 0] = gaussian_filter(q[..., 0], (1.2, 1), mode=('nearest', 'wrap')); r = np.hypot(q[..., 1], q[..., 2]); rs = gaussian_filter(r, (9, 9), mode=('nearest', 'wrap')); f = 1 + .22 * (r - rs) / rs * np.clip((S - PU) / .01, 0, 1)[:, None]; q[..., 1:] *= f[..., None]      # los pliegues, más hondos: es lo que se lee en un celular
np.savez(T + '/manga.npz', q=q, S=S); r = np.hypot(q[..., 1], q[..., 2]); print('manga: radio', r.mean(1)[::20].round(4), 'pliegues', r.std(1)[::20].round(4), np.isfinite(q).all())
