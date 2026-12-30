"""Antebrazo y manga remangada en reposo. python brazo_base.py BASE  (usa bpy, después de manos_base.py)
El antebrazo sale del mismo cuerpo CC0 que la mano, con el codo doblado; la manga es tela propia que cae y se arruga encima.
Deja brazo.npz (piel) y manga.npz: anillos q[largo, vuelta, 3] y S, los metros desde la muñeca. x: hacia el codo, y: hacia donde dobla."""
import sys, os, numpy as np, bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.ndimage import gaussian_filter
A = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [A + '/../figuras']
import cuerpo as C
T = sys.argv[1]; COD = np.radians(66); nm = lambda v: np.asarray(v, float) / np.linalg.norm(v)
FORMAS = [('macrodetails/caucasian-male-young', 1.), ('macrodetails/universal-male-young-maxmuscle-averageweight', 1.)]
V, f, g = C.formar(FORMAS); W = C.mundo(V); e = 1.82 / W[C.grupo('body')][:, 2].max(); W *= e; B = C.rig('game_engine')
cab = lambda W, b: C.cubo(W, B[b]['head']['cube_name'])
# doblar el codo hasta COD: el eje es el que ya tiene el codo en reposo
h, c, a = cab(W, 'hand_r'), cab(W, 'lowerarm_r'), cab(W, 'upperarm_r'); ej = nm(np.cross(nm(a - c), nm(h - c))); ang = np.arccos(nm(c - a) @ nm(h - c))
mejor = min((C.posar(W, {'lowerarm_r': (ej * s, COD - ang)}) for s in (1, -1)), key=lambda w: abs(np.arccos(nm(cab(w, 'lowerarm_r') - cab(w, 'upperarm_r')) @ nm(cab(w, 'hand_r') - cab(w, 'lowerarm_r'))) - COD)); W = mejor
h, c, a = cab(W, 'hand_r'), cab(W, 'lowerarm_r'), cab(W, 'upperarm_r'); LF = np.linalg.norm(c - h); x = (c - h) / LF; y = nm((a - c) - x * ((a - c) @ x)); z = -np.cross(x, y); R = np.stack([x, y, z]); print('antebrazo', LF.round(3), 'brazo', np.linalg.norm(a - c).round(3))
bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(n, v, F): m = bpy.data.meshes.new(n); m.from_pydata(np.asarray(v, float).tolist(), [], F); m.update(); o = bpy.data.objects.new(n, m); bpy.context.scene.collection.objects.link(o); return o
cu = [q for q, k in zip(f, g) if k == 'body']; us = np.unique(np.concatenate(cu)); L = (W[us] - h) @ R.T; ok = np.linalg.norm(L - [.15, .03, 0], axis=1) < .36; us, L = us[ok], L[ok]; nu = -np.ones(len(V), int); nu[us] = np.arange(len(us)); F_ = [nu[list(q)].tolist() for q in cu if (nu[list(q)] >= 0).all()]
o = obj('cuerpo', L, F_); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 3; ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); vs = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', vs); bvh = BVHTree.FromPolygons([tuple(p) for p in vs.reshape(-1, 3).tolist()], [tuple(p.vertices) for p in me.polygons])
LB = .20; rd = .060
def centro(s):
    a0 = LF - rd * np.tan(COD / 2); ar = rd * COD
    if s < a0: return np.array([s, 0, 0.]), np.array([1., 0, 0])
    if s < a0 + ar: t = (s - a0) / rd; return np.array([a0 + rd * np.sin(t), rd * (1 - np.cos(t)), 0]), np.array([np.cos(t), np.sin(t), 0])
    d = np.array([np.cos(COD), np.sin(COD), 0]); return np.array([a0 + rd * np.sin(COD), rd * (1 - np.cos(COD)), 0]) + d * (s - a0 - ar), d
def rayos(S, na):
    q = np.zeros((len(S), na, 3)); r = np.zeros((len(S), na)); k = np.zeros((len(S), 3))
    for i, s in enumerate(S):
        c_, d = centro(s); u = np.array([-d[1], d[0], 0]); w = np.array([0, 0, 1.])
        for _ in range(3): # al centro de la carne, no del hueso
            th = np.arange(16) / 16 * 2 * np.pi; pt = []
            for t in th:
                v = np.cos(t) * u + np.sin(t) * w; p = bvh.ray_cast(Vector(c_), Vector(v), .09)[0]; pt.append(np.array(p) if p else c_ + v * .045)
            n_ = np.mean(pt, 0); c_ = c_ + (n_ - c_) - d * ((n_ - c_) @ d)
        k[i] = c_
    k = gaussian_filter(k, (3, 0), mode='nearest')
    for i, s in enumerate(S):
        _, d = centro(s); u = np.array([-d[1], d[0], 0]); w = np.array([0, 0, 1.])
        for j in range(na): t = j / na * 2 * np.pi; v = np.cos(t) * u + np.sin(t) * w; p = bvh.ray_cast(Vector(k[i]), Vector(v), .09)[0]; r[i, j] = np.linalg.norm(np.array(p) - k[i]) if p else np.nan
    for i in range(len(S)): b = np.isnan(r[i]); r[i][b] = np.nanmedian(r[i])
    r = gaussian_filter(r, (1.2, 1.0), mode=('nearest', 'wrap'))
    for i, s in enumerate(S): _, d = centro(s); u = np.array([-d[1], d[0], 0]); w = np.array([0, 0, 1.]); t = np.arange(na) / na * 2 * np.pi; q[i] = k[i] + (np.cos(t)[:, None] * u + np.sin(t)[:, None] * w) * r[i][:, None]
    return q, r
NA = 80; TOT = LF + LB; Sp = np.linspace(-.002, TOT, 170); q, r = rayos(Sp, NA); print('radio cada 5 cm', r.mean(1)[::18].round(4)); i = Sp <= .235; np.savez(T + '/brazo.npz', q=q[i], S=Sp[i], LF=LF)
# ---------------------------------------------------------------- manga remangada: empieza bajo el codo, con tela de más
S0 = .172; NL = 130; S = np.linspace(S0, TOT, NL); caras = lambda nl: [(i * NA + j, i * NA + (j + 1) % NA, (i + 1) * NA + (j + 1) % NA, (i + 1) * NA + j) for i in range(nl - 1) for j in range(NA)]
ch = obj('brazo', q.reshape(-1, 3), caras(len(Sp))); ch.modifiers.new('c', 'COLLISION'); ch.collision.thickness_outer = .0025; ch.collision.cloth_friction = 14
qs = np.stack([[np.interp(S, Sp, q[:, j, k]) for k in range(3)] for j in range(NA)], 0).transpose(2, 0, 1); ce = qs.mean(1, keepdims=True); n = (qs - ce) / np.linalg.norm(qs - ce, axis=2, keepdims=True); ho = np.interp(S, [S0, S0 + .06, S0 + .12, TOT], [.0055, .0075, .0110, .0130])
fr = sum(np.sin(S[:, None] * k_ + p + np.sin(np.arange(NA) / NA * 2 * np.pi * m_ + p2)[None] * 1.4) * a_ for k_, p, m_, p2, a_ in ((90, 0, 1, 1, 1.), (140, 2, 2, .3, .8), (60, 4, 1, 3, .8), (210, 1, 3, 2, .4))); v0 = qs + n * (ho[:, None] + fr * .0012)[..., None]
m = obj('manga', v0.reshape(-1, 3), caras(NL)); gp = m.vertex_groups.new(name='fijo')
for i, s in enumerate(S):
    x_ = max(1 - max(s - S0 - .046, 0) / .010, 1 - (TOT - s) / .012, 0)
    if x_ > 0: gp.add(list(range(i * NA, i * NA + NA)), float(min(1, x_)), 'REPLACE')
cl = m.modifiers.new('tela', 'CLOTH'); s_ = cl.settings; s_.quality = 8; s_.mass = .3; s_.tension_stiffness = s_.compression_stiffness = 30; s_.shear_stiffness = 10; s_.bending_stiffness = 1.1; s_.air_damping = 2.; s_.vertex_group_mass = 'fijo'; s_.pin_stiffness = 1; s_.shrink_min = s_.shrink_max = -.20
cl.collision_settings.collision_quality = 4; cl.collision_settings.distance_min = .0016; cl.collision_settings.use_self_collision = True; cl.collision_settings.self_distance_min = .0016; cl.point_cache.frame_end = 34
sc = bpy.context.scene; sc.gravity = (0, -3., 0); sc.frame_end = 34
for k_ in range(1, 35): sc.frame_set(k_)
ev = m.evaluated_get(bpy.context.evaluated_depsgraph_get()); t = np.empty(NL * NA * 3, np.float32); ev.data.vertices.foreach_get('co', t); t = t.reshape(NL, NA, 3).astype(float)
# el doblez: tres vueltas de tela, un poco torcidas, con el borde redondo hacia adentro
an = np.arange(NA) / NA * 2 * np.pi; sk = S[:, None] - S0 - .0045 * np.sin(an + .7)[None] - .002 * np.sin(2 * an + 2)[None]; an_ = .050; k = np.clip(sk / an_, 0, 1.3); alto = .0095 * (1 - np.clip((sk - an_) / .004, 0, 1)) * np.sqrt(np.clip(sk / .005, 0, 1)) ; lomo = .0016 * np.abs(np.sin(np.clip(sk / an_, 0, 1) * np.pi * 3)) ** .6 * (sk < an_)
c0 = gaussian_filter(t, (3, 0, 0), mode='nearest').mean(1, keepdims=True); nn = (t - c0) / np.linalg.norm(t - c0, axis=2, keepdims=True); ar = .0012 * np.sin(an * 7 + 40 * sk) * np.sin(an * 3 + 1)
t = t + nn * (alto + lomo + ar * (sk < an_ + .01))[..., None]; np.savez(T + '/manga.npz', q=t, S=S, doblez=an_); print('manga', np.linalg.norm(t - c0, axis=2).mean(1)[::16].round(4), np.isfinite(t).all())
