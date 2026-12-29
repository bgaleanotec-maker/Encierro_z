"""Guante y manga en reposo: malla, huesos, UV y pliegues simulados. python manos_base.py TRABAJO  (usa bpy)
La mano sale del cuerpo CC0 de tools/figuras/cuerpo.py; el guante, la manga y sus dibujos son propios. manos.py la acomoda en cada arma."""
import sys, os, numpy as np, bpy
A = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [A + '/../figuras']
import cuerpo as C
T = sys.argv[1]; os.makedirs(T, exist_ok=True); SOLO = sys.argv[2] if len(sys.argv) > 2 else ''
FORMAS = [('macrodetails/caucasian-male-young', 1.), ('macrodetails/universal-male-young-maxmuscle-averageweight', .8)]
V, f, g = C.formar(FORMAS); W = C.mundo(V); e = 1.82 / W[C.grupo('body')][:, 2].max(); W *= e
P, B = C.pesos('game_engine'), C.rig('game_engine')
DED = ['thumb', 'index', 'middle', 'ring', 'pinky']; HU = ['hand_r'] + [f'{d}_0{k}_r' for d in DED for k in (1, 2, 3)]
cab = lambda b: C.cubo(W, B[b]['head']['cube_name'])
w = np.zeros((len(V), len(HU) + 1))
for i, b in enumerate(HU + ['lowerarm_r']):
    a = np.array(P[b]).reshape(-1, 2); w[a[:, 0].astype(int), i] += a[:, 1]
mu, co_ = cab('hand_r'), cab('lowerarm_r'); eje = (mu - co_) / np.linalg.norm(mu - co_); s = (W - mu) @ eje
ok = (w[:, :-1].sum(1) > .001) & (s > -.045) | ((w[:, -1] > .1) & (s > -.045) & (s < .02))
q = [x for x, k in zip(f, g) if k == 'body' and ok[x].all()]; us = np.unique(np.concatenate(q)); nu = -np.ones(len(V), int); nu[us] = np.arange(len(us))
F_ = [[int(nu[i]) for i in x][::-1] for x in q]; Vm = W[us]; w = w[us]; w[:, 0] += w[:, -1]; w = w[:, :-1]; w /= w.sum(1, keepdims=True)
H = np.array([cab(b) for b in HU]); # punta de cada dedo: el punto más lejano de su última falange
puntas = []
for d in range(5): b = 3 + d * 3; m = w[:, b] > .5; dd = H[b] - H[b - 1]; dd /= np.linalg.norm(dd); puntas.append(Vm[m][np.argmax((Vm[m] - H[b]) @ dd)])
# ejes de la mano: a hacia los dedos, n sale de la palma, s del índice al meñique
a = H[7] - H[0]; a /= np.linalg.norm(a); s_ = H[13] - H[4]; s_ -= a * (s_ @ a); s_ /= np.linalg.norm(s_); n = np.cross(a, s_); cur = (H[9] - H[8]) / np.linalg.norm(H[9] - H[8]) - (H[8] - H[7]) / np.linalg.norm(H[8] - H[7]); n *= np.sign(n @ cur)
R = np.stack([a, n, s_]); Vm = (Vm - H[0]) @ R.T; pun = (np.array(puntas) - H[0]) @ R.T; ante = (co_ - H[0]) @ R.T; H = (H - H[0]) @ R.T
print('mano', len(Vm), 'puntos', len(F_), 'caras; largo', pun[:, 0].round(3), 'ancho', H[4], H[13], 'antebrazo', ante.round(3), 'mano dcha: det', np.linalg.det(R))
# UV: dorso y palma, con costura por el costado de los dedos
bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(nom, V, F): m = bpy.data.meshes.new(nom); m.from_pydata([tuple(map(float, x)) for x in V], [], F); m.update(); o = bpy.data.objects.new(nom, m); bpy.context.scene.collection.objects.link(o); return o
def activo(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
o = obj('mano', Vm, F_); me = o.data; nv = np.zeros((len(Vm), 3)); me.vertices.foreach_get('normal', (nn := np.empty(len(Vm) * 3, np.float32))); nn = nn.reshape(-1, 3)
ed = np.array([x.vertices[:] for x in me.edges]); ns = nn.copy()
for _ in range(6): k = ns * .6; np.add.at(k, ed[:, 0], ns[ed[:, 1]]); np.add.at(k, ed[:, 1], ns[ed[:, 0]]); ns = k / np.linalg.norm(k, axis=1, keepdims=True)
# en cada dedo, dorso y yema se miden contra la flexión de ese dedo, no contra la palma
nd = np.tile([0., 1., 0.], (len(Vm), 1)); dt = pun[0] - H[1]; dt /= np.linalg.norm(dt); tn = np.cross([0, 0, -1.], dt); tn = tn if tn[1] > 0 else -tn; pt = w[:, 1:4].sum(1)[:, None]; tn = tn * .55 + np.array([0, .3, .75]); tn /= np.linalg.norm(tn); nd = nd * (1 - pt) + tn * pt
cara = np.array([np.mean([ns[i] @ nd[i] for i in x]) for x in F_]) > .12; ar = {}
for i, x in enumerate(F_):
    for k in range(len(x)): ar.setdefault((min(x[k], x[k - 1]), max(x[k], x[k - 1])), []).append(i)
for _ in range(8): # sin islotes: la mayoría de los vecinos manda
    vo = np.zeros(len(F_)); c = np.zeros(len(F_))
    for l in ar.values():
        if len(l) == 2: vo[l[0]] += cara[l[1]]; vo[l[1]] += cara[l[0]]; c[l[0]] += 1; c[l[1]] += 1
    cara = np.where(vo >= 3, True, np.where(c - vo >= 3, False, cara))
for x in me.edges: l = ar[tuple(sorted(x.vertices))]; x.use_seam = bool(len(l) == 2 and cara[l[0]] != cara[l[1]])
me.uv_layers.new(name='uv'); activo(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0.); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.minimize_stretch(iterations=80); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=.008, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['uv'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); me.calc_loop_triangles(); tr = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tr)
_, pri, inv = np.unique(np.concatenate([lv[:, None], np.round(uv * 8192)], 1).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
np.savez(T + '/mano.npz', v=Vm, w=w, n=nn, h=H, puntas=pun, ante=ante, vi=lv[pri], uv=uv[pri], t=inv[tr].reshape(-1, 3), palma=np.array(cara), uvlado=uv.max(0))
print('uv', uv.min(0), uv.max(0), 'islas dorso/palma', (~cara).sum(), cara.sum())
# ---------------------------------------------------------------- manga: un tubo de tela de más, sobre un brazo doblado
NA, NL = 80, 150; LF, LB = .272, .20; COD = np.radians(62)     # antebrazo, tramo del brazo y doblez del codo
def centro(s):
    """s en metros desde la muñeca. El antebrazo va por +x; en el codo dobla hacia +y."""
    r = .055; a0 = LF - r * np.tan(COD / 2); ar_ = r * COD
    if s < a0: return np.array([s, 0, 0]), np.array([1., 0, 0])
    if s < a0 + ar_: t = (s - a0) / r; return np.array([a0 + r * np.sin(t), r * (1 - np.cos(t)), 0]), np.array([np.cos(t), np.sin(t), 0])
    d = np.array([np.cos(COD), np.sin(COD), 0]); return np.array([a0 + r * np.sin(COD), r * (1 - np.cos(COD)), 0]) + d * (s - a0 - ar_), d
TOT = LF + LB; S = np.linspace(0, TOT, NL)
brazo_r = lambda s: np.interp(s, [0, .05, .12, .19, .25, .30, .36, .5], [.029, .031, .038, .042, .042, .043, .046, .051])
tela_r = lambda s: np.interp(s, [0, .035, .05, .12, .20, .28, .36, .5], [.0355, .0368, .0395, .0465, .0515, .0545, .0565, .061])
def tubo(rad, S, na, aplana=.88):
    v = []
    for s in S:
        c, d = centro(s); u = np.array([-d[1], d[0], 0]); z = np.array([0, 0, 1.]); th = np.arange(na) / na * 2 * np.pi; r = rad(s); v.append(c + (np.cos(th)[:, None] * u * (aplana + (1 - aplana) * min(1, s / .15)) + np.sin(th)[:, None] * z) * r)
    return np.concatenate(v)
def caras(nl, na): return [(i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j) for i in range(nl - 1) for j in range(na)]
Sc = np.linspace(-.02, TOT + .02, 120); ch = obj('brazo', tubo(brazo_r, Sc, 48), caras(120, 48)); ch.modifiers.new('c', 'COLLISION'); ch.collision.thickness_outer = .0025; ch.collision.cloth_friction = 12
v0 = tubo(tela_r, S, NA); r_ = np.random.default_rng(3); fr = sum(np.sin(S[:, None] * k + p + np.sin(np.arange(NA) / NA * 2 * np.pi * m + p2)[None] * 1.4) * a_ for k, p, m, p2, a_ in ((90, 0, 1, 1, 1.), (140, 2, 2, .3, .8), (60, 4, 1, 3, .8), (210, 1, 3, 2, .4)))
m_ = obj('manga', v0, caras(NL, NA)); me = m_.data; me.vertices.foreach_get('normal', (nn2 := np.empty(len(v0) * 3, np.float32))); nn2 = nn2.reshape(-1, 3); sg = np.sign(np.mean(np.einsum('ij,ij->i', nn2[:NA], v0[:NA] - centro(0)[0]))); me.vertices.foreach_set('co', (v0 + nn2 * sg * (fr * .0012).reshape(-1, 1)).astype(np.float32).ravel())
gp = m_.vertex_groups.new(name='fijo')
for i, s in enumerate(S):
    x = max(1 - max(s - .040, 0) / .012, 1 - (TOT - s) / .012) if (s < .052 or s > TOT - .012) else 0
    if x > 0: gp.add(list(range(i * NA, i * NA + NA)), float(min(1, x)), 'REPLACE')
cl = m_.modifiers.new('tela', 'CLOTH'); q_ = cl.settings; q_.quality = 7; q_.mass = .32; q_.tension_stiffness = 34; q_.compression_stiffness = 34; q_.shear_stiffness = 12; q_.bending_stiffness = 2.2; q_.air_damping = 2.; q_.tension_damping = 14; q_.vertex_group_mass = 'fijo'; q_.pin_stiffness = 1; q_.shrink_min = q_.shrink_max = -.13       # la tela crece: le sobra largo y se arruga
cl.collision_settings.collision_quality = 4; cl.collision_settings.distance_min = .0016; cl.collision_settings.use_self_collision = True; cl.collision_settings.self_distance_min = .0016; cl.point_cache.frame_end = 34
sc = bpy.context.scene; sc.gravity = (0, -3., 0); sc.frame_end = 34
for fr_ in range(1, 35): sc.frame_set(fr_)
ev = m_.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = np.empty(len(v0) * 3, np.float32); ev.data.vertices.foreach_get('co', q); q = q.reshape(NL, NA, 3)
np.savez(T + '/manga.npz', q=q, S=S, LF=LF, codo=COD, base=v0.reshape(NL, NA, 3)); print('manga', np.abs(q - v0.reshape(NL, NA, 3)).max(), np.isfinite(q).all())
