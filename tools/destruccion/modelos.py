"""Objetos que se rompen, pedazos y casquillos: formas propias hechas con código y dibujadas con Blender (Cycles).
  pip install bpy numpy pillow scipy
  python modelos.py SALIDA            deja un PNG con transparencia por pieza; los junta atlas.py"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, noise, Matrix
SAL = sys.argv[1] if len(sys.argv) > 1 else '.'
SOLO = sys.argv[2].split(',') if len(sys.argv) > 2 else None
os.makedirs(SAL, exist_ok=True)

def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 48; s.cycles.use_denoising = False
    s.render.film_transparent = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.70, 0.80, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.55
    for rot, e, c, tam in (((48, 0, -38), 3.6, (1, 0.95, 0.86), 0.15), ((70, 0, 130), 0.9, (0.7, 0.8, 1), 0.8)):
        l = bpy.data.lights.new('sol', 'SUN'); l.energy = e; l.color = c; l.angle = tam
        o = bpy.data.objects.new('sol', l); o.rotation_euler = [math.radians(a) for a in rot]; s.collection.objects.link(o)
    return s

def material(nombre, base, base2=None, rug=0.7, metal=0.0, escala=8, relieve=0.2, detalle=8, oxido=None, umbral=0.55, borde=None):
    """Color con manchas, relieve, óxido en parches y cantos gastados."""
    m = bpy.data.materials.new(nombre); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = rug; b.inputs['Metallic'].default_value = metal
    co = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = escala; n.inputs['Detail'].default_value = detalle; n.inputs['Roughness'].default_value = 0.65
    L.new(co.outputs['Object'], n.inputs['Vector'])
    r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = 0.32; r.color_ramp.elements[1].position = 0.68
    r.color_ramp.elements[0].color = (*(base2 or [c * 0.6 for c in base]), 1); r.color_ramp.elements[1].color = (*base, 1); L.new(n.outputs[0], r.inputs[0]); col = r.outputs[0]
    def mezclar(col, fac, otro):
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; L.new(fac, x.inputs[0]); L.new(col, x.inputs[6]); x.inputs[7].default_value = (*otro, 1); return x.outputs[2]
    if oxido:
        o = N.new('ShaderNodeTexNoise'); o.inputs['Scale'].default_value = escala * 0.55; o.inputs['Detail'].default_value = 12; o.inputs['Roughness'].default_value = 0.72; L.new(co.outputs['Object'], o.inputs['Vector'])
        q = N.new('ShaderNodeValToRGB'); q.color_ramp.elements[0].position = umbral; q.color_ramp.elements[1].position = umbral + 0.05; L.new(o.outputs[0], q.inputs[0]); col = mezclar(col, q.outputs[0], oxido)
    if borde:
        g = N.new('ShaderNodeNewGeometry'); q = N.new('ShaderNodeValToRGB'); q.color_ramp.elements[0].position = 0.53; q.color_ramp.elements[1].position = 0.60; L.new(g.outputs['Pointiness'], q.inputs[0]); col = mezclar(col, q.outputs[0], borde)
    L.new(col, b.inputs['Base Color'])
    f = N.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value = escala * 5; f.inputs['Detail'].default_value = 6; L.new(co.outputs['Object'], f.inputs['Vector'])
    bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = relieve; bu.inputs['Distance'].default_value = 0.02; L.new(f.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    return m

def objeto(nombre, bm, m, liso=False):
    me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o)
    for x in (m if isinstance(m, list) else [m]): me.materials.append(x)
    if liso:
        for p in me.polygons: p.use_smooth = True
    return o
def bisel(o, w=0.01, seg=3):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; return o
def caja(nombre, dx, dy, dz, pos, m, rot=(0, 0, 0), w=0.006, cortes=0, abolla=0.0, sem=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    if cortes: bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cortes, use_grid_fill=True)
    for v in bm.verts:
        v.co = Vector((v.co.x * dx, v.co.y * dy, v.co.z * dz))
        if abolla: v.co += noise.noise_vector(v.co * 7 + Vector((sem, sem * 2, 0))) * abolla
    o = objeto(nombre, bm, m); o.location = pos; o.rotation_euler = rot; return bisel(o, w)
def torno(nombre, perfil, m, seg=64, liso=True):
    bm = bmesh.new(); an = []
    for r, z in perfil: an.append([bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    for a, b in zip(an, an[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.faces.new(an[-1]); bm.faces.new(an[0][::-1]); return objeto(nombre, bm, m, liso)

def camara(s, w, h, ancho_m, centro_z, dist=6.5, ojo=1.6, orto=False):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o
    if orto: c.type = 'ORTHO'; c.ortho_scale = ancho_m; o.location = (0, -dist, 0); o.rotation_euler = (math.radians(90), 0, 0)
    else:
        o.location = (0, -dist, ojo); d = Vector((0, 0, centro_z)) - o.location; o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'HORIZONTAL'; c.angle = 2 * math.atan(ancho_m / 2 / dist)
    s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100
def foto(s, n):
    s.render.filepath = os.path.join(SAL, n + '.png'); bpy.ops.render.render(write_still=True); print('✔', n)
def quiere(n): return not SOLO or any(n.startswith(x) for x in SOLO)
def letrero(txt, tam, pos, rot, m):
    c = bpy.data.curves.new('t', 'FONT'); c.body = txt; c.size = tam; c.align_x = 'CENTER'; c.align_y = 'CENTER'; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); o.location = pos; o.rotation_euler = rot; c.materials.append(m); return o

# ------------------------------------------------------------------ objetos
def barril():
    s = limpiar(); rojo = material('rojo', (0.33, 0.026, 0.014), (0.16, 0.014, 0.009), 0.55, 0.0, 4, 0.16, oxido=(0.115, 0.048, 0.024), umbral=0.525, borde=(0.35, 0.33, 0.31))
    am = material('franja', (0.50, 0.35, 0.04), (0.28, 0.19, 0.03), 0.6, 0, 5, 0.14, oxido=(0.115, 0.05, 0.026), umbral=0.515); ne = material('tapa', (0.10, 0.10, 0.10), None, 0.5, 0.7, 9, 0.2)
    R = 0.285; H = 0.88; p = [(R - 0.014, 0)]
    def nervio(z): return [(R, z - 0.028), (R + 0.013, z - 0.012), (R + 0.013, z + 0.012), (R, z + 0.028)]
    p += [(R + 0.008, 0.0), (R + 0.008, 0.022), (R, 0.032)] + nervio(0.30) + [(R, 0.36), (R, 0.52)] + nervio(0.58) + [(R, H - 0.032), (R + 0.008, H - 0.022), (R + 0.008, H), (R - 0.010, H), (R - 0.016, H - 0.022), (0.02, H - 0.022)]
    o = torno('barril', p, [rojo, am]); sub = o.data
    for f in sub.polygons:
        z = f.center.z
        if 0.36 < z < 0.52: f.material_index = 1
    d = o.modifiers.new('s', 'SUBSURF'); d.levels = 1; d.render_levels = 2
    tx = bpy.data.textures.new('ab', 'CLOUDS'); tx.noise_scale = 0.30; di = o.modifiers.new('d', 'DISPLACE'); di.texture = tx; di.strength = 0.052; di.mid_level = 0.5; di.texture_coords = 'GLOBAL'
    t = torno('tapon', [(0.03, H - 0.022), (0.03, H - 0.004), (0.022, H)], ne, 24); t.location = (0.14, 0.05, 0)
    camara(s, 192, 256, 0.72, 0.44); foto(s, 'barril')
def caja_madera():
    s = limpiar(); r = random.Random(4); ms = [material('m%d' % i, tuple(c * r.uniform(0.75, 1.15) for c in (0.235, 0.145, 0.078)), tuple(c * r.uniform(0.35, 0.5) for c in (0.235, 0.145, 0.078)), 0.85, 0, 5, 0.35) for i in range(4)]
    for m in ms: # veta a lo largo
        N = m.node_tree.nodes; mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.5, 6, 6); co = [n for n in N if n.type == 'TEX_COORD'][0]
        for n in [n for n in N if n.type == 'TEX_NOISE']: m.node_tree.links.new(mp.outputs[0], n.inputs['Vector'])
        m.node_tree.links.new(co.outputs['Object'], mp.inputs['Vector'])
    ac = material('acero', (0.20, 0.20, 0.20), None, 0.45, 0.85, 9, 0.2, oxido=(0.15, 0.06, 0.03), umbral=0.55, borde=(0.5, 0.5, 0.5)); neg = material('pintura', (0.03, 0.03, 0.03), None, 0.8, 0, 9, 0.1)
    A = 0.76; base = bpy.data.objects.new('g', None); s.collection.objects.link(base); hijos = []
    def tabla(*a, **k): o = caja(*a, **k); o.parent = base; hijos.append(o)
    for cara in range(2):
        for i in range(5):
            z = (i + 0.5) * A / 5; L = A - 0.02
            if cara == 0: tabla('t', L, 0.022, A / 5 - 0.010, (r.uniform(-.003, .003), -A / 2, z), r.choice(ms), (0, 0, 0), 0.004, 3, 0.004, i)
            else: tabla('t', L, 0.022, A / 5 - 0.010, (A / 2, 0, z), r.choice(ms), (0, 0, math.pi / 2), 0.004, 3, 0.004, i + 9)
        for q in (-1, 1):
            if cara == 0: tabla('p', 0.10, 0.026, A + 0.01, (q * (A / 2 - 0.045), -A / 2 - 0.022, A / 2), r.choice(ms), (0, 0, 0), 0.005, 2, 0.003, q)
            else: tabla('p', 0.10, 0.026, A + 0.01, (A / 2 + 0.022, q * (A / 2 - 0.045), A / 2), r.choice(ms), (0, 0, math.pi / 2), 0.005, 2, 0.003, q + 5)
    tabla('diag', A * 1.08, 0.022, 0.085, (0, -A / 2 - 0.021, A / 2), ms[1], (0, math.radians(43), 0), 0.005, 3, 0.003, 3)
    for i in range(5): tabla('techo', A + 0.05, A / 5 - 0.006, 0.022, (0, -A / 2 + (i + 0.5) * A / 5, A + 0.012), r.choice(ms), (0, 0, 0), 0.004, 3, 0.003, i + 20)
    for x in (-1, 1):
        for z in (0.05, A - 0.05): tabla('esq', 0.11, 0.012, 0.11, (x * (A / 2 - 0.04), -A / 2 - 0.040, z), ac, (0, 0, 0), 0.004)
    t = letrero('EZ·17', 0.115, (-0.04, -A / 2 - 0.0135, 0.60), (math.pi / 2, 0, 0), neg); t.parent = base
    base.rotation_euler = (0, 0, math.radians(-24)); camara(s, 256, 256, 1.18, 0.40); foto(s, 'caja')
def muro():
    s = limpiar(); c = material('concreto', (0.36, 0.34, 0.31), (0.19, 0.178, 0.16), 0.94, 0, 3.2, 0.6); am = material('am', (0.47, 0.31, 0.04), (0.30, 0.20, 0.04), 0.88, 0, 6, 0.4, oxido=(0.29, 0.275, 0.25), umbral=0.49)
    pf = [(-0.29, 0), (-0.29, 0.10), (-0.15, 0.32), (-0.095, 0.86), (0.095, 0.86), (0.15, 0.32), (0.29, 0.10), (0.29, 0)]; L = 1.25; bm = bmesh.new(); n = 40; an = []
    for i in range(n + 1): an.append([bm.verts.new((-L / 2 + L * i / n, y, z)) for y, z in pf])
    for a, b in zip(an, an[1:]):
        for j in range(len(pf)): bm.faces.new((a[j], a[(j + 1) % 8], b[(j + 1) % 8], b[j]))
    bm.faces.new(an[0]); bm.faces.new(an[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > 0.1], cuts=6, use_grid_fill=True)
    for v in bm.verts:
        k = noise.noise(v.co * 5) * 0.008 + noise.noise(v.co * 14) * 0.004; v.co += Vector((0, -k, k * 0.6))
        if v.co.z > 0.80 and noise.noise(Vector((v.co.x * 6, 3, 0))) > 0.28: v.co.z -= 0.035; v.co.y += 0.01
    o = objeto('muro', bm, [c, am]); o.data.update()
    for f in o.data.polygons:
        if f.normal.y < -0.5 and 0.55 < f.center.z < 0.72: f.material_index = 1
    bisel(o, 0.012, 2); camara(s, 320, 224, 1.45, 0.41); foto(s, 'muro')

# ------------------------------------------------------------------ pedazos y casquillos (vistos de frente, para girarlos en el juego)
def piedra(i):
    s = limpiar(); r = random.Random(i); m = material('c', (0.50, 0.475, 0.44), (0.33, 0.31, 0.29), 0.95, 0, 9, 0.6); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.5)
    for _ in range(9):
        n = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * r.uniform(0.18, 0.40), plane_no=n, clear_outer=True); e = [x for x in bm.edges if x.is_boundary]
        if e: bmesh.ops.contextual_create(bm, geom=e)
    e = (r.uniform(0.75, 1.0), r.uniform(0.6, 1.0), r.uniform(0.5, 0.95))
    for v in bm.verts: v.co = Vector((v.co.x * e[0], v.co.y * e[1], v.co.z * e[2])) + noise.noise_vector(v.co * 4) * 0.03
    o = objeto('p', bm, m); bisel(o, 0.02, 2); camara(s, 64, 64, 0.95, 0, 4, 0, True); foto(s, 'piedra%d' % i)
def astilla(i):
    s = limpiar(); r = random.Random(i + 50); m = material('m', (0.52, 0.335, 0.175), (0.36, 0.215, 0.105), 0.85, 0, 5, 0.4); N = m.node_tree.nodes; mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.4, 5, 5); co = [n for n in N if n.type == 'TEX_COORD'][0]
    for n in [n for n in N if n.type == 'TEX_NOISE']: m.node_tree.links.new(mp.outputs[0], n.inputs['Vector'])
    m.node_tree.links.new(co.outputs['Object'], mp.inputs['Vector']); an = [0.13, 0.22, 0.08, 0.16][i % 4]; n = 9; bm = bmesh.new(); F = []
    for cara in (-1, 1):
        fila = []
        for j in range(n): fila.append((bm.verts.new((-0.46 + r.uniform(0, 0.24), cara * 0.035, -an + 2 * an * j / (n - 1))), bm.verts.new((0.46 - r.uniform(0, 0.24), cara * 0.035, -an + 2 * an * j / (n - 1)))))
        F.append(fila)
        for a, b in zip(fila, fila[1:]): bm.faces.new((a[0], a[1], b[1], b[0]))
    A, B = F
    for j in range(n - 1): bm.faces.new((A[j][0], A[j + 1][0], B[j + 1][0], B[j][0])); bm.faces.new((A[j][1], B[j][1], B[j + 1][1], A[j + 1][1]))
    bm.faces.new((A[0][0], B[0][0], B[0][1], A[0][1])); bm.faces.new((A[-1][0], A[-1][1], B[-1][1], B[-1][0])); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = objeto('a', bm, m); o.rotation_euler = (math.radians(-28), 0, 0); camara(s, 96, 48, 1.0, 0, 4, 0, True); foto(s, 'astilla%d' % i)
def lata(i):
    s = limpiar(); r = random.Random(i + 90); m = material('m', (0.42, 0.035, 0.02), (0.26, 0.02, 0.012), 0.4, 0.1, 4, 0.1, oxido=(0.13, 0.12, 0.115), umbral=0.50, borde=(0.5, 0.48, 0.45)); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=14, y_segments=14, size=0.5)
    for v in bm.verts:
        a = math.atan2(v.co.y, v.co.x); q = 0.62 + 0.38 * noise.noise(Vector((math.cos(a) * 1.7, math.sin(a) * 1.7, i * 3.3))) + 0.12 * noise.noise(Vector((math.cos(a) * 6, math.sin(a) * 6, i))); L = max(abs(v.co.x), abs(v.co.y)); v.co *= q * (L / max(1e-6, v.co.length)) if v.co.length > 0 else 1
        v.co.z = 0.20 * math.sin(v.co.x * 3.1 + i) + 0.16 * noise.noise(v.co * 3 + Vector((i, 0, 0)))
    o = objeto('l', bm, m, True); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = 0.012; o.rotation_euler = (math.radians(68), 0, math.radians(r.uniform(0, 360))); camara(s, 64, 64, 1.0, 0, 4, 0, True); foto(s, 'lata%d' % i)
def casquillo(n, largo, r1, r2, color, base=None, w=64, h=40, ceja=0.0):
    """Vaina vacía de metal macizo: culote con ceja y fulminante picado, boca abierta y oscura por dentro. ceja: cuánto sobresale (revólver)."""
    s = limpiar(); L = largo; s.cycles.samples = 96
    # un cielo claro arriba y piso oscuro abajo: sin eso el metal refleja un gris parejo y parece vidrio
    nt = s.world.node_tree; N = nt.nodes; co = N.new('ShaderNodeTexCoord'); se = N.new('ShaderNodeSeparateXYZ'); r = N.new('ShaderNodeValToRGB'); nt.links.new(co.outputs['Generated'], se.inputs[0]); nt.links.new(se.outputs[2], r.inputs[0]); nt.links.new(r.outputs[0], N['Background'].inputs[0])
    e = r.color_ramp.elements; e[0].position = 0.30; e[0].color = (0.13, 0.11, 0.09, 1); e[1].position = 0.86; e[1].color = (1, 0.98, 0.94, 1); N['Background'].inputs[1].default_value = 0.9
    laton = (0.84, 0.54, 0.19); m = material('laton', color, tuple(c * 0.8 for c in color), 0.3, 1.0 if not base else 0.0, 14, 0.03); mb = material('b', laton, None, 0.3, 1.0, 14, 0.03)
    osc = material('hueco', (0.012, 0.009, 0.006), None, 1, 0, 5, 0); cob = material('fulminante', (0.72, 0.36, 0.16), None, 0.35, 1.0, 9, 0.03)
    k = r1 * 0.1; R = r1 + ceja
    pf = [(R - k, 0), (R, k), (R, 0.0014), (r1 * 0.88, 0.0018), (r1 * 0.88, 0.0026), (r1, 0.0034), (r1, 0.26 * L)] + ([(r1, 0.70 * L), (r2, 0.80 * L)] if r2 < r1 else []) + [(r2, L), (r2 * 0.9, L), (r2 * 0.88, 0.3 * L)]
    o = torno('c', pf, [m, mb, osc], 64)
    for f in o.data.polygons:
        z = f.center.z
        if base and z < 0.26 * L: f.material_index = 1
        if math.hypot(f.center.x, f.center.y) < r2 * 0.895 and z > 0.25 * L: f.material_index = 2
    fu = torno('f', [(r1 * 0.44, 0.0002), (r1 * 0.44, -0.00012), (r1 * 0.13, -0.00012), (r1 * 0.06, 0.0007)], [cob], 32)
    g = bpy.data.objects.new('g', None); s.collection.objects.link(g)
    for x in (o, fu): x.parent = g; x.location = (0, 0, -L / 2); q = x.modifiers.new('filo', 'EDGE_SPLIT'); q.split_angle = math.radians(35)
    camara(s, w, h, L * 1.16, 0, 1, 0, True)
    for i, gr in enumerate((-72, -42, -14, 16, 44, 74)): # da media vuelta: primero asoma la boca, al final el culote
        g.matrix_world = Matrix.Rotation(math.radians(gr), 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'Y')
        foto(s, '%s%d' % (n, i))
T = {'barril': barril, 'caja': caja_madera, 'muro': muro}
for n, f in T.items():
    if quiere(n): f()
for i in range(6):
    if quiere('piedra'): piedra(i)
for i in range(4):
    if quiere('astilla'): astilla(i)
for i in range(3):
    if quiere('lata'): lata(i)
if quiere('cas'):
    L = (0.84, 0.54, 0.19)
    casquillo('casr', 0.045, 0.0048, 0.0032, L); casquillo('casp', 0.019, 0.0048, 0.0048, L); casquillo('case', 0.066, 0.0102, 0.0102, (0.50, 0.035, 0.025), True); casquillo('casm', 0.033, 0.0048, 0.0048, L, None, 96, 60, 0.0008)
