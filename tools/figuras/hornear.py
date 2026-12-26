"""Del zombi detallado al del juego: menos triángulos, un solo juego de texturas y los 18 huesos.
python hornear.py TRABAJO cuerpo            -> cuerpo, cabeza y todas las ropas
python hornear.py TRABAJO cabeza vieja      -> otra cabeza, con sus propias texturas
python hornear.py TRABAJO soldado           -> el combatiente de Guerra (soldado.py)
Deja los archivos que lee tools/armas3d/empacar-personaje.mjs."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zombi import *
from PIL import Image
T, modo = sys.argv[1:3]; otra = sys.argv[3] if len(sys.argv) > 3 and sys.argv[3][0] != '-' else None; RAP = '--rapido' in sys.argv; os.makedirs(T, exist_ok=True)
LADO = 768 if modo == 'cabeza' else 1024; BK = LADO if RAP else LADO * 2
SOLO = [a[7:] for a in sys.argv if a.startswith('--solo=')]            # solo estas pinturas, sobre un horneado que ya está
ROPAS = SOLO or [] if modo == 'soldado' else SOLO or (['oficina', 'corredor', 'bruto', 'hospital', 'obrero', 'militar'] if modo == 'cuerpo' else ['oficina'] if otra in (None, 'vieja') else [])
if modo == 'soldado':
    import soldado as Sd; P, H, (V, W), LIV = Sd.armar_soldado(RAP, T + '/'); P['_'] = (V, None, None, W); S = bpy.context.scene
else: P, H = armar('caminante', 'franela', RAP, otra); S = bpy.context.scene
V, f, g, W = P.pop('_'); cl = H['cuello'][2]; print('ARMADO', flush=True)
def dejar(o, m):
    """Copia del objeto solo con las caras cuyos puntos cumplen m."""
    n = o.copy(); n.data = o.data.copy(); S.collection.objects.link(n); cortar(n, ~m); return n
def bajar(o, tris):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; m.use_collapse_triangulate = True; aplica(o)
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); return o
cu = P['cuerpo']; q = co(cu); w = pesos_de(cu); bra = w[:, [C.ORDEN.index(h) for h in ('brazoD', 'brazoI', 'antebrazoD', 'antebrazoI', 'manoD', 'manoI')]].sum(1)
es_cab = (np.abs(q[:, 0]) < .13) & (q[:, 2] > cl - .055); cabeza = {}; cuerpo_ = {}
if modo == 'soldado':
    c = dejar(cu, es_cab & (q[:, 2] > cl - .03)); c.name = 'b_cara'; cuerpo_['cara'] = (bajar(c, 800), [cu], 1.25)
    for k, t, e in (('camisa', 3000, 1.), ('pantalon', 2700, .95), ('zapatos', 1150, .8), ('guanteD', 1000, 1.25), ('guanteI', 1000, 1.25)): o = P[k].copy(); o.data = o.data.copy(); S.collection.objects.link(o); cuerpo_[k] = (bajar(o, t), [P[k]], e)
    for k, (o, hu) in LIV.items():
        o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
        if hu: g_ = o.vertex_groups.new(name=hu); g_.add(list(range(len(o.data.vertices))), 1, 'REPLACE')
        else: # las franjas siguen a la tela que tienen debajo
            from scipy.spatial import cKDTree; pr = P['camisa' if k in ('eq_cuerpo', 'bolsillosB') else 'pantalon']; ww = pesos_de(pr)[cKDTree(co(pr)).query(co(o))[1]]; grupos_peso(o, ww, np.arange(len(ww)))
            if k == 'eq_cuerpo': z = co(o); vg = o.vertex_groups['pecho']; [g_.remove(np.where(np.abs(z[:, 0]) < .14)[0].tolist()) for g_ in o.vertex_groups]; vg.add(np.where(np.abs(z[:, 0]) < .14)[0].tolist(), 1, 'REPLACE')
        cuerpo_[k] = (o, [P[k]], {'casco': 1.5, 'eq_casco': 1., 'chaleco': 1.15, 'eq_cuerpo': .9, 'eq_piernas': .7}.get(k, .9))
    o, b = Sd.rifle(P, H, bajar); cuerpo_['arma'] = (b, [o], 1.2)
else:
    c = dejar(cu, es_cab); c.name = 'b_cara'; bajar(c, 3500); cabeza['cara'] = (c, [cu], 2.5)
    for k, t, e in (('ojo_l', 90, 2.6), ('ojo_r', 90, 2.6), ('dientes_a', 150, 2.6), ('dientes_b', 150, 2.6), ('lengua', 60, 1.2)):
        o = P[k].copy(); o.data = o.data.copy(); S.collection.objects.link(o)
        if k[:3] == 'ojo': z = co(o); cortar(o, z[:, 1] > z[:, 1].mean() + .002)
        cabeza[k] = (bajar(o, t), [P[k]], e)
    r = random.Random(4); quien = otra or 'caminante'; cabello(P, V, f, g, W, H, quien, r, False, 330 if quien != 'vieja' else 440, 3.4 if quien != 'vieja' else 6.2, 4, 'peloB') if quien != 'bruto' else None
    if modo == 'cuerpo':
        c = dejar(cu, (~es_cab) & ((np.abs(q[:, 0]) > .30) | (q[:, 2] < 1.0) | (bra < .3))); cuerpo_['piel'] = (bajar(c, 3000), [cu], 1.35)
        for k, t, e in (('camisa', 3700, 1.), ('pantalon', 2300, .92), ('zapatos', 620, .8)): o = P[k].copy(); o.data = o.data.copy(); S.collection.objects.link(o); cuerpo_[k] = (bajar(o, t), [P[k]], e)
B = {**cabeza, **cuerpo_}
# ---- coordenadas de textura: cada pieza se abre sola, se agranda según importe y se acomodan todas juntas
def activo(l, a=None):
    bpy.ops.object.select_all(action='DESELECT') if bpy.context.object is None or bpy.context.object.mode == 'OBJECT' else None
    for o in l: o.select_set(True)
    bpy.context.view_layer.objects.active = a or l[0]
for k, (o, _, e) in B.items():
    for u_ in list(o.data.uv_layers): o.data.uv_layers.remove(u_)
    o.data.uv_layers.new(name='uv')
def cortes(o, dirs, minimo):
    """Marca costuras: agrupa caras por hacia dónde miran (con la forma suavizada) y junta los pedazos sueltos con su vecino."""
    me = o.data; nv = len(me.vertices); ed = np.empty(len(me.edges) * 2, int); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2); n = nor(o); gr = np.bincount(ed.ravel(), minlength=nv)[:, None]
    for _ in range(14): m = n * .5; np.add.at(m, ed[:, 0], n[ed[:, 1]]); np.add.at(m, ed[:, 1], n[ed[:, 0]]); n = m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
    F_ = [list(p.vertices) for p in me.polygons]; fn = np.array([n[v].sum(0) for v in F_]); lab = np.argmax(fn @ np.array(dirs, float).T, 1); ar = {}
    for i, v in enumerate(F_):
        for k in range(len(v)): ar.setdefault((min(v[k], v[k - 1]), max(v[k], v[k - 1])), []).append(i)
    ve = [[] for _ in F_]
    for l in ar.values():
        if len(l) == 2: ve[l[0]].append(l[1]); ve[l[1]].append(l[0])
    while True:
        com = -np.ones(len(F_), int); L = []
        for i in range(len(F_)):
            if com[i] >= 0: continue
            com[i] = len(L); pila = [i]; t = []
            while pila:
                j = pila.pop(); t.append(j)
                for x in ve[j]:
                    if com[x] < 0 and lab[x] == lab[i]: com[x] = com[i]; pila.append(x)
            L.append(t)
        cam_ = 0
        for t in sorted(L, key=len):
            if len(t) >= minimo: break
            c_ = [lab[x] for j in t for x in ve[j] if com[x] != com[j]]
            if c_: lab[t] = np.bincount(c_).argmax(); cam_ = 1; break
        if not cam_: break
    se = {k for k, l in ar.items() if len(l) == 2 and lab[l[0]] != lab[l[1]]}
    for e in me.edges: e.use_seam = tuple(sorted(e.vertices)) in se
    return len(L)
FB = [(0, -1, 0), (0, 1, 0)]; SEIS = FB + [(1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1)]; CORTE = dict(cara=(FB, 60), piel=(SEIS, 30), camisa=(FB, 50), pantalon=(FB, 60), zapatos=(SEIS, 25), dientes_a=(FB, 20), dientes_b=(FB, 20), lengua=(FB, 20), ojo_l=(FB, 90), ojo_r=(FB, 90))
if modo == 'soldado': CORTE = {k: ((FB, 40) if k in ('camisa', 'pantalon', 'cara') else (SEIS, 14)) for k in B}
L_ = [o for o, _, _ in B.values()]; print('ISLAS', {k: cortes(o, *CORTE[k]) for k, (o, _, _) in B.items()}, flush=True)
activo(L_); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0.); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.minimize_stretch(iterations=60); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
# densidad real pareja: smart_project acomoda, así que se mide y se corrige
def area_uv(o):
    u_ = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers['uv'].data.foreach_get('uv', u_); u_ = u_.reshape(-1, 2); a3 = sum(p.area for p in o.data.polygons); a2 = 0
    for p in o.data.polygons: q_ = u_[list(p.loop_indices)]; a2 += abs(np.sum(q_[:, 0] * np.roll(q_[:, 1], -1) - q_[:, 1] * np.roll(q_[:, 0], -1))) / 2
    return u_, math.sqrt(a2 / a3)
for k, (o, _, e) in B.items(): u_, d = area_uv(o); u_ = u_ * e / d; o.data.uv_layers['uv'].data.foreach_set('uv', u_.ravel().astype(np.float32))
# primero las islas separadas entre sí: el acomodo final junta lo que se monte (hace falta para las mechas) y mezclaría dientes con cara
activo(L_); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=False, merge_overlap=False, margin_method='FRACTION', margin=.0035, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
if 'peloB' in P: # las mechas comparten seis tiras de textura
    o = P['peloB']; n = len(o.data.vertices) // 8; uv = o.data.uv_layers.new(name='uv'); u_ = np.zeros((len(o.data.loops), 2), np.float32); lv = np.empty(len(o.data.loops), int); o.data.loops.foreach_get('vertex_index', lv)
    h = (lv // 8) % 6; j = (lv % 8) // 2; s_ = lv % 2; u_[:, 0] = 30 + h * .06 + s_ * .035; u_[:, 1] = j / 3 * .22; uv.data.foreach_set('uv', u_.ravel()); B['pelo'] = (o, None, 1.); L_.append(o)
activo(L_); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, merge_overlap=True, margin_method='FRACTION', margin=.0035, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
print('UV', {k: round(area_uv(o)[1] * LADO / 100, 2) for k, (o, _, _) in B.items()}, 'px/cm', flush=True)
# ---- horneado
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.render.bake.margin = 10 if not RAP else 5; S.render.bake.use_clear = False
def imagen(n, fondo): i = bpy.data.images.new(n, BK, BK, alpha=False, float_buffer=True, is_data=True); i.generated_color = (*fondo, 1); return i
def salida(mat, cual):
    """Manda un dato del material a la superficie, sin luz. Devuelve cómo dejarlo igual."""
    t = mat.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); s = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); e = t.nodes.new('ShaderNodeEmission'); i = b.inputs[cual]
    if i.is_linked: t.links.new(i.links[0].from_socket, e.inputs[0])
    else: v = i.default_value; e.inputs[0].default_value = tuple(v) if hasattr(v, '__len__') else (v, v, v, 1)
    ant = s.inputs[0].links[0].from_socket; t.links.new(e.outputs[0], s.inputs[0]); return lambda: (t.links.new(ant, s.inputs[0]), t.nodes.remove(e))
LISO = bpy.data.materials.new('liso'); LISO.use_nodes = True
def hornear(img, tipo, piezas, muestras=8):
    S.cycles.samples = muestras; S.cycles.use_denoising = False; ml = bpy.data.materials.new('destino'); ml.use_nodes = True; n = ml.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; ml.node_tree.nodes.active = n
    for k in piezas:
        o, alt, _ = B[k]; propios = [m for m in o.data.materials]; tod = {m for a in (alt or [o]) for m in a.data.materials}; des = [salida(m, tipo) for m in tod] if tipo in ('Base Color', 'Roughness') else []
        if alt: o.data.materials.clear(); o.data.materials.append(ml)
        else: # el pelo se hornea de sí mismo
            m = propios[0]; nn = m.node_tree.nodes.new('ShaderNodeTexImage'); nn.image = img; m.node_tree.nodes.active = nn
        for x in bpy.data.objects: x.hide_render = x not in [o] + (alt or []) and not (tipo == 'AO' and x in list(P.values()) and x.name != 'peloB')
        liso = [(a, i, a.data.materials[i]) for a in (alt or []) for i in range(len(a.data.materials))] if tipo == 'AO' else []      # la sombra no necesita los materiales: sin ellos va muchas veces más rápido
        for a, i, _ in liso: a.data.materials[i] = LISO
        activo([o] + (alt or []), o); bpy.ops.object.bake(type={'Normal': 'NORMAL', 'AO': 'AO'}.get(tipo, 'EMIT'), use_selected_to_active=bool(alt), cage_extrusion=.006 if k in cabeza else .005 if modo == 'soldado' and k not in ('camisa', 'pantalon') else .010, max_ray_distance=.0, margin=S.render.bake.margin, use_clear=False)
        for a, i, m_ in liso: a.data.materials[i] = m_
        if alt: o.data.materials.clear(); [o.data.materials.append(m) for m in propios]
        else: m.node_tree.nodes.remove(nn)
        for d in des: d()
def px(img): a = np.empty(BK * BK * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(BK, BK, 4)[::-1, :, :3]
def guardar(a, n, l=LADO): a = np.asarray(a); k = a.shape[0] // l; a = a[:l * k, :l * k].reshape(l, k, l, k, -1).mean((1, 3)); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8).squeeze()).save(f'{T}/zombi_{n}.png')
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)
TODO = list(B)
if SOLO: ao = (np.asarray(Image.open(T + '/zombi_orm.png').convert('RGB').resize((BK, BK), Image.BICUBIC))[..., 0] / 255. - .15) / .85
else: i = imagen('no', (.5, .5, 1)); hornear(i, 'Normal', [k for k in TODO if k != 'pelo'], 1); nn = px(i) * 2 - 1; nn /= np.maximum(np.linalg.norm(nn, axis=2, keepdims=True), 1e-6); guardar(nn * .5 + .5, 'normal'); print('NORMAL', flush=True)
if not SOLO: i = imagen('ao', (1, 1, 1)); hornear(i, 'AO', TODO, 12 if RAP else 48); ao = px(i)[..., 0]; i = imagen('ru', (.8, .8, .8)); hornear(i, 'Roughness', TODO, 2); ru = px(i)[..., 0]; guardar(np.stack([ao * .85 + .15, ru, ru * 0], -1), 'orm'); print('ORM', flush=True)
def color(n): i = imagen('c' + n, (.05, .04, .035)); hornear(i, 'Base Color', TODO, 4 if RAP or modo == 'soldado' else 10); a = px(i); guardar(srgb(a * (.55 + .45 * ao[..., None])), 'color' + ('_' + n if n else '')); print('COLOR', n, flush=True)
if not SOLO: color('')
fo = list(cu['focos']) if ROPAS else []; fo = [tuple(fo[j:j + 4]) for j in range(0, len(fo), 4)]
for ropa in ROPAS:
    cu.data.materials[0] = piel(fo if ropa in ('bruto', 'obrero') else fo[1:4] + [(x, y, z, r_ * .8) for x, y, z, r_ in fo[:1] + fo[4:]], TONOS[ropa])
    if modo == 'cuerpo': a, b = telas_de(ropa, H); P['camisa'].data.materials[0] = a; P['pantalon'].data.materials[0] = b
    color(ropa)
if SOLO: T += '/solo'; os.makedirs(T, exist_ok=True)                      # las mallas quedan aparte, para comprobar que son las mismas
# ---- mallas para el empacador: x a la derecha del zombi, y arriba, z al revés (él la voltea)
info = {}
for k, (o, _, _) in B.items():
    me = o.data; me.calc_loop_triangles(); nl = len(me.loops); cn = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3); u_ = np.empty(nl * 2, np.float32); me.uv_layers['uv'].data.foreach_get('uv', u_); u_ = u_.reshape(-1, 2); lv = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', lv); tr = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tr); v3_ = co(o); wv = pesos_de(o)
    todo = np.concatenate([v3_[lv], cn, u_], 1); _, pri, inv = np.unique(np.round(np.concatenate([v3_[lv] * 1e5, cn * 60, u_ * 8192], 1)).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); a = todo[pri]; ww = wv[lv[pri]]
    ii = np.argsort(-ww, 1)[:, :4]; wt = np.take_along_axis(ww, ii, 1); wt = np.where(wt < .02, 0, wt); wt /= np.maximum(wt.sum(1)[:, None], 1e-6); qz = np.round(wt * 255); qz[:, 0] += 255 - qz.sum(1); t = inv[tr].reshape(-1, 3)[:, [0, 2, 1]]
    J = np.stack([-a[:, 0], a[:, 2], -a[:, 1], -a[:, 3], a[:, 5], -a[:, 4], a[:, 6], 1 - a[:, 7]], 1).astype(np.float32)
    open(f'{T}/{k}.uv', 'wb').write(J.tobytes() + t.astype(np.uint32).tobytes() + np.where(qz > 0, ii, 0).astype(np.uint8).tobytes() + qz.astype(np.uint8).tobytes()); info[k] = dict(nv=len(a), nt=len(t), malla='cabeza' if k in cabeza or k == 'pelo' else 'equipo' if k[:3] == 'eq_' else 'cuerpo')
jue = lambda p: [round(float(x), 5) for x in (-p[0], p[2], -p[1])]
hs = [dict(n=h, padre=C.ORDEN.index(C.PADRE[h]) if C.PADRE[h] else -1, p=jue(H[h])) for h in C.ORDEN]; hs[0]['p'][1] = .960
json.dump(dict(piezas=info, huesos=hs), open(T + '/mallas.json', 'w')); print('LISTO', {k: v['nt'] for k, v in info.items()}, flush=True)
