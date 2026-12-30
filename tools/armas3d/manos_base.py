"""Guante en reposo: malla, huesos y UV. python manos_base.py TRABAJO  (usa bpy; el brazo y la manga, en brazo_base.py)
La mano sale del cuerpo CC0 de tools/figuras/cuerpo.py; el guante y sus dibujos son propios. manos.py la acomoda en cada arma."""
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
