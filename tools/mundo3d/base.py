"""Piezas comunes para armar los lugares del juego en Blender (paquete bpy de PyPI). Todo es propio y sale de código.
Metros. x derecha, y al frente (el norte del juego), z arriba. El jugador está en el origen, con los ojos a 1,60 m."""
import bpy, math, random, numpy as np
from mathutils import Vector, Matrix, Euler, noise
OJO = 1.6
R = random.Random(7)
def u(a, b): return R.uniform(a, b)

def limpio(semilla=7):
    R.seed(semilla); bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    return s

# ---------------------------------------------------------------- materiales
class Mat:
    """Atajo para armar nodos: m = Mat('piso'); m.ruido(3) devuelve una salida."""
    def __init__(s, nombre):
        s.m = bpy.data.materials.new(nombre); s.m.use_nodes = True; s.t = s.m.node_tree; s.N = s.t.nodes; s.L = s.t.links
        s.b = next(n for n in s.N if n.type == 'BSDF_PRINCIPLED'); s.sal = next(n for n in s.N if n.type == 'OUTPUT_MATERIAL')
        s._p = None
    def nodo(s, tipo, **k):
        n = s.N.new(tipo)
        for a, v in k.items(): setattr(n, a, v)
        return n
    def une(s, a, b):
        if isinstance(a, (int, float)): b.default_value = a if not hasattr(b.default_value, '__len__') else (a, a, a, 1)[:len(b.default_value)]
        elif isinstance(a, (tuple, list)): b.default_value = (*a, 1)[:len(b.default_value)]
        else: s.L.new(a, b)
    def pos(s, esc=(1, 1, 1), objeto=False):
        """Coordenadas del mundo (o del objeto), escaladas."""
        g = s.nodo('ShaderNodeTexCoord').outputs['Object'] if objeto else s.nodo('ShaderNodeNewGeometry').outputs['Position']
        if esc == (1, 1, 1): return g
        m = s.nodo('ShaderNodeVectorMath', operation='MULTIPLY'); s.L.new(g, m.inputs[0]); m.inputs[1].default_value = esc; return m.outputs[0]
    def ruido(s, e, det=6, rug=.55, dist=0, v=None, col=False):
        n = s.nodo('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = e; n.inputs['Detail'].default_value = det; n.inputs['Roughness'].default_value = rug; n.inputs['Distortion'].default_value = dist
        s.L.new(v or s.pos(), n.inputs['Vector']); return n.outputs['Color' if col else 'Fac']
    def celdas(s, e, modo='F1', sal='Distance', v=None, al=1):
        n = s.nodo('ShaderNodeTexVoronoi', feature=modo); n.inputs['Scale'].default_value = e; n.inputs['Randomness'].default_value = al; s.L.new(v or s.pos(), n.inputs['Vector']); return n.outputs[sal]
    def rampa(s, x, a, b, inv=False):
        n = s.nodo('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); s.une(x, n.inputs['Value']); n.inputs['From Min'].default_value = a; n.inputs['From Max'].default_value = b
        if inv: n.inputs['To Min'].default_value = 1; n.inputs['To Max'].default_value = 0
        return n.outputs[0]
    def op(s, o, a, b=0., c=None):
        n = s.nodo('ShaderNodeMath', operation=o); s.une(a, n.inputs[0]); s.une(b, n.inputs[1])
        if c is not None: s.une(c, n.inputs[2])
        return n.outputs[0]
    def mezcla(s, f, a, b, modo='MIX'):
        n = s.nodo('ShaderNodeMix', data_type='RGBA', blend_type=modo); s.une(f, n.inputs[0]); s.une(a, n.inputs[6]); s.une(b, n.inputs[7]); return n.outputs[2]
    def eje(s, v, k):
        n = s.nodo('ShaderNodeSeparateXYZ'); s.L.new(v, n.inputs[0]); return n.outputs[k]
    def normal_z(s): return s.eje(s.nodo('ShaderNodeNewGeometry').outputs['Normal'], 2)
    def azar(s): return s.nodo('ShaderNodeObjectInfo').outputs['Random']
    def relieve(s, h, dist=.01, f=1.):
        n = s.nodo('ShaderNodeBump'); n.inputs['Strength'].default_value = f; n.inputs['Distance'].default_value = dist; s.L.new(h, n.inputs['Height'])
        if s._p: s.L.new(s._p, n.inputs['Normal'])
        s._p = n.outputs[0]; s.L.new(s._p, s.b.inputs['Normal'])
    def pon(s, color=None, rug=None, metal=None, esp=None, **k):
        for v, n in ((color, 'Base Color'), (rug, 'Roughness'), (metal, 'Metallic'), (esp, 'Specular IOR Level')):
            if v is not None: s.une(v, s.b.inputs[n])
        for n, v in k.items(): s.une(v, s.b.inputs[n.replace('_', ' ')])
        return s.m

def luz_mat(nombre, color, fuerza):
    m = Mat(nombre); m.pon(color=(0, 0, 0), Emission_Color=color, Emission_Strength=fuerza); return m.m

def concreto(nombre='concreto', base=(.30, .29, .27), mugre=.55, humedo=0., esc=1., verde=0.):
    m = Mat(nombre); g = m.ruido(.8 * esc, 8, .62); f = m.ruido(9 * esc, 8, .7); g2 = m.ruido(2.7 * esc, 6, .6, .6)
    c = m.mezcla(m.rampa(g, .3, .72), tuple(x * .62 for x in base), tuple(min(1, x * 1.22) for x in base))
    c = m.mezcla(m.op('MULTIPLY', m.rampa(g2, .5, .75), mugre), c, (.055, .048, .038))
    c = m.mezcla(m.op('MULTIPLY', m.rampa(f, .35, .8), .35), c, tuple(x * .5 for x in base))
    if verde: c = m.mezcla(m.op('MULTIPLY', m.rampa(m.ruido(3.1, 9, .7), .5, .66), verde), c, (.050, .070, .022))
    r = m.op('SUBTRACT', m.op('MULTIPLY_ADD', f, .25, .72), m.op('MULTIPLY', m.rampa(g, .45, .62), humedo))
    gr = m.celdas(1.1 * esc, 'DISTANCE_TO_EDGE', v=m.nodo_deforma(.22, 2.)); gr = m.rampa(gr, .0, .012); grs = m.op('MAXIMUM', gr, m.rampa(m.ruido(.55, 3), .42, .56, True))
    c = m.mezcla(grs, (.03, .026, .022), c)
    m.relieve(m.op('ADD', m.op('MULTIPLY', f, .6), m.op('MULTIPLY', grs, 1.2)), .012, .8); m.relieve(m.ruido(90 * esc, 3), .0025, .5)
    return m.pon(c, r)
def _deforma(s, k, e):
    a = s.nodo('ShaderNodeVectorMath', operation='SCALE'); s.L.new(s.ruido(e, 4, .6, col=True), a.inputs[0]); a.inputs['Scale'].default_value = k * 2
    b = s.nodo('ShaderNodeVectorMath', operation='ADD'); s.L.new(s.pos(), b.inputs[0]); s.L.new(a.outputs[0], b.inputs[1]); return b.outputs[0]
Mat.nodo_deforma = _deforma

def pintura(nombre, color, piel=(.33, .31, .28), pelado=.5, rug=.55, sucio=.6, alto=None):
    """Pared pintada, descascarada y con escurridos."""
    m = Mat(nombre); g = m.ruido(1.3, 9, .68); k = m.rampa(m.ruido(2.2, 10, .72, .4), .62 - .14 * pelado, .635 - .14 * pelado)
    esc = m.ruido(1.0, 6, .6, v=m.pos((7, 7, .55)))
    c = m.mezcla(m.rampa(g, .3, .75), tuple(x * .72 for x in color), color); c = m.mezcla(m.op('MULTIPLY', m.rampa(esc, .5, .78), sucio), c, (.045, .035, .024))
    if alto is not None: c = m.mezcla(m.rampa(m.op('MULTIPLY_ADD', g, .7, m.eje(m.pos(), 2)), .2, alto, True), c, (.05, .042, .030)) # humedad que sube del piso
    c = m.mezcla(k, c, m.mezcla(g, tuple(x * .6 for x in piel), piel)); m.relieve(m.op('MULTIPLY', k, -1.), .004, 1.); m.relieve(m.ruido(28, 6, .6), .003, .4)
    return m.pon(c, m.mezcla(k, rug, .9))

def metal(nombre, color=(.25, .25, .26), oxido=.5, rug=.42, pintado=False):
    m = Mat(nombre); v = m.pos(objeto=True); g = m.ruido(3.3, 10, .7, .3, v); o = m.rampa(g, .66 - .28 * oxido, .74 - .22 * oxido)
    ox = m.mezcla(m.ruido(14, 8, .7, v=v), (.055, .018, .008), (.25, .085, .025)); c = m.mezcla(o, m.mezcla(m.ruido(2, 5, v=v), tuple(x * .75 for x in color), color), ox)
    m.relieve(m.op('ADD', m.op('MULTIPLY', o, .5), m.ruido(30, 6, .7, v=v)), .003, .5)
    return m.pon(c, m.mezcla(o, m.op('MULTIPLY_ADD', g, .3, rug - .15), .88), m.op('MULTIPLY', m.op('SUBTRACT', 1., o), 0. if pintado else .9))

def madera(nombre, color=(.16, .095, .055), rug=.6):
    m = Mat(nombre); v = m.pos((1, 1, 1), True); w = m.nodo('ShaderNodeVectorMath', operation='MULTIPLY'); m.L.new(v, w.inputs[0]); w.inputs[1].default_value = (22, 22, 1.6)
    g = m.ruido(1., 8, .62, 1.2, w.outputs[0]); a = m.azar(); c = m.mezcla(m.rampa(g, .3, .7), tuple(x * .35 for x in color), color); c = m.mezcla(m.op('MULTIPLY', a, .5), c, tuple(x * .4 for x in color))
    m.relieve(g, .003, .7); return m.pon(c, m.op('MULTIPLY_ADD', g, .25, rug - .1))

def ladrillo(nombre, c1=(.20, .075, .05), c2=(.11, .05, .038), junta=(.17, .155, .135), eje='x', esc=1.):
    m = Mat(nombre); p = m.pos(); c = m.nodo('ShaderNodeCombineXYZ'); m.L.new(m.eje(p, 0 if eje == 'x' else 1), c.inputs[0]); m.L.new(m.eje(p, 2), c.inputs[1])
    b = m.nodo('ShaderNodeTexBrick'); m.L.new(c.outputs[0], b.inputs['Vector']); b.inputs['Scale'].default_value = 4 / esc; b.inputs['Color1'].default_value = (*c1, 1); b.inputs['Color2'].default_value = (*c2, 1); b.inputs['Mortar'].default_value = (*junta, 1); b.inputs['Mortar Size'].default_value = .022; b.inputs['Mortar Smooth'].default_value = .35; b.inputs['Row Height'].default_value = .25 * 1.15; b.inputs['Brick Width'].default_value = .95
    g = m.ruido(5, 9, .7); cc = m.mezcla(m.rampa(g, .35, .8), b.outputs['Color'], (.035, .03, .026)); esc_ = m.ruido(1., 6, .6, v=m.pos((5, 5, .4))); cc = m.mezcla(m.op('MULTIPLY', m.rampa(esc_, .48, .75), .7), cc, (.03, .027, .02))
    m.relieve(m.op('ADD', m.op('MULTIPLY', b.outputs['Fac'], -1.), m.op('MULTIPLY', m.ruido(24, 7, .7), .5)), .012, 1.); return m.pon(cc, .88)

# ---------------------------------------------------------------- mallas
def malla(nombre, v, c, mat=None, suave=False, col=None):
    me = bpy.data.meshes.new(nombre); me.from_pydata([tuple(map(float, p)) for p in v], [], [tuple(map(int, q)) for q in c]); me.update()
    o = bpy.data.objects.new(nombre, me); (col or bpy.context.scene.collection).objects.link(o)
    if mat: me.materials.append(getattr(mat, 'm', mat))
    if suave: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o
def copia(o, loc, rot=(0, 0, 0), esc=1.):
    n = o.copy(); bpy.context.scene.collection.objects.link(n); n.location = loc; n.rotation_euler = rot; n.scale = (esc,) * 3 if isinstance(esc, (int, float)) else esc; n.hide_render = False; return n
def molde(o): o.hide_render = True; o.location = (0, 0, -50); return o

def caja(t, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bisel=.006, seg=2, nombre='caja'):
    x, y, z = (a / 2 for a in t); v = [(i * x, j * y, k * z) for k in (-1, 1) for j in (-1, 1) for i in (-1, 1)]
    o = malla(nombre, v, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], mat)
    o.location = loc; o.rotation_euler = rot
    if bisel: b = o.modifiers.new('b', 'BEVEL'); b.width = bisel; b.segments = seg; b.limit_method = 'NONE'; b.harden_normals = False
    return o
def cil(r, h, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, n=24, r2=None, tapa=True, bisel=0., nombre='cil'):
    r2 = r if r2 is None else r2; a = [2 * math.pi * i / n for i in range(n)]
    v = [(r * math.cos(t), r * math.sin(t), -h / 2) for t in a] + [(r2 * math.cos(t), r2 * math.sin(t), h / 2) for t in a]
    c = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + ([tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] if tapa else [])
    o = malla(nombre, v, c, mat); o.location = loc; o.rotation_euler = rot
    if bisel: b = o.modifiers.new('b', 'BEVEL'); b.width = bisel; b.segments = 2; b.limit_method = 'ANGLE'
    liso(o); return o
def liso(o, ang=40):
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    try: o.data.set_sharp_from_angle(angle=math.radians(ang))
    except Exception: pass
def torno(perfil, mat=None, n=32, loc=(0, 0, 0), rot=(0, 0, 0), nombre='torno'):
    m = len(perfil); v = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n) for r, z in perfil]
    c = [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + j + 1, i * m + j + 1) for i in range(n) for j in range(m - 1)]
    o = malla(nombre, v, c, mat); liso(o); o.location = loc; o.rotation_euler = rot; return o
def tubo(puntos, r, mat=None, nombre='tubo', res=6, cierra=False, suave=True):
    """Curva con grosor. r: número o lista."""
    cu = bpy.data.curves.new(nombre, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.; cu.bevel_resolution = max(1, res // 2); cu.use_fill_caps = True
    s = cu.splines.new('POLY'); s.points.add(len(puntos) - 1); s.use_cyclic_u = cierra
    for i, p in enumerate(puntos): s.points[i].co = (*p, 1); s.points[i].radius = r[i] if hasattr(r, '__len__') else r
    s.use_smooth = suave
    o = bpy.data.objects.new(nombre, cu); bpy.context.scene.collection.objects.link(o)
    if mat: cu.materials.append(getattr(mat, 'm', mat))
    return o
def junta(objs, nombre='junta'):
    """Une varios objetos (con sus modificadores aplicados) en una malla."""
    dg = bpy.context.evaluated_depsgraph_get(); V = []; C = []; I = []; S = []; mats = []; k = 0
    for o in objs:
        ev = o.evaluated_get(dg); me = ev.to_mesh(); M = o.matrix_world if o.parent else Matrix.LocRotScale(o.location, o.rotation_euler, o.scale)
        idx = []
        for mt in (me.materials or [None]):
            mt = mt.original if mt else None # el evaluado se borra al terminar
            if mt not in mats: mats.append(mt)
            idx.append(mats.index(mt))
        V += [tuple(M @ v.co) for v in me.vertices]
        for p in me.polygons: C.append(tuple(i + k for i in p.vertices)); I.append(idx[min(p.material_index, len(idx) - 1)] if idx else 0); S.append(p.use_smooth)
        k += len(me.vertices); ev.to_mesh_clear()
    for o in objs: bpy.data.objects.remove(o, do_unlink=True)
    r = malla(nombre, V, C)
    for mt in mats: r.data.materials.append(mt)
    r.data.polygons.foreach_set('material_index', I); r.data.polygons.foreach_set('use_smooth', S)
    if any(S):
        try: r.data.set_sharp_from_angle(angle=math.radians(40))
        except Exception: pass
    return r
def rugosa(o, sub=3, f=.02, e=3., det=5):
    """Subdivide y desplaza: piedra gastada."""
    a = o.modifiers.new('s', 'SUBSURF'); a.subdivision_type = 'SIMPLE'; a.levels = a.render_levels = sub
    t = bpy.data.textures.new('r', 'CLOUDS'); t.noise_scale = 1 / e; t.noise_depth = det
    d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = f; d.mid_level = .5; d.texture_coords = 'GLOBAL'; return o

_REJ = {}
def _rejillas(s):
    k = int(s * 1000) + 11
    if k not in _REJ: rg = np.random.default_rng(k); _REJ[k] = [rg.random((256, 256)) for _ in range(12)]
    return _REJ[k]
def fbm(x, y, e=1., oct=5, rug=.5, s=0.):
    """Ruido suave en numpy (rejilla de valores)."""
    rj = _rejillas(s); r = np.zeros_like(x, dtype=np.float64); a = 1.; tot = 0
    for n_ in range(oct):
        g = rj[n_]; X = x * e + 1000.3; Y = y * e + 777.7; i = np.floor(X).astype(int); j = np.floor(Y).astype(int); u_ = X - i; w = Y - j; u_ = u_ * u_ * (3 - 2 * u_); w = w * w * (3 - 2 * w)
        q = lambda a_, b_: g[a_ & 255, b_ & 255]
        r += a * ((q(i, j) * (1 - u_) + q(i + 1, j) * u_) * (1 - w) + (q(i, j + 1) * (1 - u_) + q(i + 1, j + 1) * u_) * w); tot += a; a *= rug; e *= 2.03
    return r / tot
def rampa(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def terreno(f, radio=70, mat=None, nombre='suelo', n1=300, n2=360):
    """Suelo en anillos: muy fino cerca del jugador. f(x, y) -> altura."""
    rr = np.concatenate([[0], .25 * (radio / .25) ** (np.arange(n1) / (n1 - 1))]); th = np.arange(n2) * 2 * np.pi / n2
    X = np.concatenate([[0], (rr[1:, None] * np.sin(th)).ravel()]); Y = np.concatenate([[0], (rr[1:, None] * np.cos(th)).ravel()]); Z = f(X, Y)
    c = [(0, 1 + i, 1 + (i + 1) % n2) for i in range(n2)]
    for a in range(n1 - 1):
        b = 1 + a * n2; c += [(b + i, b + n2 + i, b + n2 + (i + 1) % n2, b + (i + 1) % n2) for i in range(n2)]
    o = malla(nombre, np.stack([X, Y, Z], 1), c, mat, True); return o

def siembra(molde_, puntos, rots, escs):
    """Miles de copias livianas (instancias por vértice)."""
    n = len(puntos); me = bpy.data.meshes.new('p'); V = []; F = []
    for i, (p, r, e) in enumerate(zip(puntos, rots, escs)): # una cara chica por copia: da lugar, giro y tamaño
        M = Matrix.Translation(p) @ Euler(r).to_matrix().to_4x4(); h = e / 2
        V += [tuple(M @ Vector(q)) for q in ((-h, -h, 0), (h, -h, 0), (h, h, 0), (-h, h, 0))]; F.append((4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3))
    me.from_pydata(V, [], F); o = bpy.data.objects.new('siembra', me); bpy.context.scene.collection.objects.link(o)
    o.instance_type = 'FACES'; o.use_instance_faces_scale = True; o.show_instancer_for_render = False; molde_.parent = o; molde_.location = (0, 0, 0); molde_.hide_render = False; return o

# ---------------------------------------------------------------- cosas
def arbol(mat, alto=7., semilla=1, grosor=.17, ramas=7, prof=4, caida=.1):
    """Árbol seco: tronco que se parte en ramas cada vez más finas."""
    r = random.Random(semilla); objs = []
    def rama(p, d, largo, g, nivel):
        n = max(4, int(largo / (.22 if nivel else .30))); pts = [p.copy()]; rr = [g]; q = p.copy(); dd = d.normalized()
        for i in range(n):
            k = (i + 1) / n; t = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))) * (.13 + .06 * nivel); dd = (dd + t + Vector((0, 0, (.06 if nivel < 2 else -caida)))).normalized(); q = q + dd * (largo / n)
            pts.append(q.copy()); rr.append(max(.0035, g * (1 - .78 * k ** .9)))
        objs.append((pts, rr, nivel))
        if nivel < prof:
            m = ramas - nivel if nivel == 0 else r.randint(3, 5)
            for j in range(m):
                k = r.uniform(.38 if nivel == 0 else .2, .98); i = min(n - 1, int(k * n)); eje = (pts[i + 1] - pts[i]).normalized(); lat = eje.cross(Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1)))).normalized(); a = r.uniform(.55, 1.05)
                rama(pts[i], eje * math.cos(a) + lat * math.sin(a), largo * r.uniform(.40, .66) * (1.08 - .5 * k), rr[i] * r.uniform(.45, .68), nivel + 1)
    rama(Vector((0, 0, -.2)), Vector((r.uniform(-.12, .12), r.uniform(-.12, .12), 1)), alto * .78, grosor, 0)
    cu = bpy.data.curves.new('arbol', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.; cu.bevel_resolution = 1; cu.use_fill_caps = True; cu.materials.append(mat)
    for pts, rr, _ in objs:
        s = cu.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_smooth = True
        for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = rr[i] * (1 + (.9 * math.exp(-i * 1.1) if _ == 0 else 0))
    o = bpy.data.objects.new('arbol', cu); bpy.context.scene.collection.objects.link(o); return o
def corteza():
    m = Mat('corteza'); v = m.pos((9, 9, 1.8)); g = m.ruido(1., 9, .72, .8, v); c = m.mezcla(m.rampa(g, .3, .72), (.012, .010, .008), (.105, .088, .070)); c = m.mezcla(m.op('MULTIPLY', m.rampa(m.ruido(2.5, 6), .5, .7), .5), c, (.055, .062, .036)); m.relieve(g, .05, 1.); return m.pon(c, .92)
def mata(mat, hojas=26, alto=.34, abre=.16, semilla=3, ancho=.008):
    """Mata de pasto."""
    r = random.Random(semilla); V = []; C = []
    for _ in range(hojas):
        a = r.uniform(0, 6.28); b = r.uniform(0, abre) ** 1.; x0, y0 = math.cos(a) * b * .5, math.sin(a) * b * .5; h = alto * r.uniform(.45, 1.1); d = r.uniform(0, 6.28); cae = r.uniform(.15, .9) * h; w = ancho * r.uniform(.6, 1.2); px, py = -math.sin(d) * w, math.cos(d) * w; k0 = len(V)
        for i in range(5):
            k = i / 4; x = x0 + math.cos(d) * cae * k * k; y = y0 + math.sin(d) * cae * k * k; z = h * (k - .32 * k * k * cae / h); s = 1 - k ** 1.6 * .92; V += [(x - px * s, y - py * s, z), (x + px * s, y + py * s, z)]
        C += [(k0 + 2 * i, k0 + 2 * i + 1, k0 + 2 * i + 3, k0 + 2 * i + 2) for i in range(4)]
    return malla('mata', V, C, mat, True)

# ---------------------------------------------------------------- luces y salida
def foco(loc, color, w, r=.05, nombre='foco'):
    l = bpy.data.lights.new(nombre, 'POINT'); l.energy = w; l.color = color; l.shadow_soft_size = r; o = bpy.data.objects.new(nombre, l); o.location = loc; bpy.context.scene.collection.objects.link(o); return o
def rect(loc, hacia, color, w, t=(1, .2), nombre='rect'):
    l = bpy.data.lights.new(nombre, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = t; l.energy = w; l.color = color; o = bpy.data.objects.new(nombre, l); o.location = loc
    o.rotation_euler = Vector(hacia).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o); return o
def cono(loc, hacia, color, w, ang=60, r=.05, borde=.4, nombre='cono'):
    l = bpy.data.lights.new(nombre, 'SPOT'); l.energy = w; l.color = color; l.spot_size = math.radians(ang); l.spot_blend = borde; l.shadow_soft_size = r; o = bpy.data.objects.new(nombre, l); o.location = loc
    o.rotation_euler = Vector(hacia).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o); return o
def sol(hacia, color, w, ang=1.):
    l = bpy.data.lights.new('sol', 'SUN'); l.energy = w; l.color = color; l.angle = math.radians(ang); o = bpy.data.objects.new('sol', l); o.rotation_euler = Vector(hacia).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o); return o
def cielo(color, f):
    n = bpy.context.scene.world.node_tree.nodes; b = next(x for x in n if x.type == 'BACKGROUND'); b.inputs[0].default_value = (*color, 1); b.inputs[1].default_value = f
