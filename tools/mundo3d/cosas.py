"""Muebles, carros y edificios para los lugares (diseño propio, sin marcas)."""
from base import *
def perfil(secciones, mat, nombre='perfil', sub=2, eje='y'):
    """Une secciones [(posición, [(ancho, alto), ...])] con una piel lisa."""
    n = len(secciones[0][1]); V = [(a, p, b) for p, s in secciones for a, b in s]; m = len(secciones); C = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)] + [tuple(range(n)), tuple(range((m - 1) * n + n - 1, (m - 1) * n - 1, -1))]
    o = malla(nombre, V, C, mat, True); s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = sub; return o
def vidrio(nombre='vidrio', color=(.010, .012, .013), sucio=.5):
    m = Mat(nombre); g = m.ruido(6, 8, .7); return m.pon(m.mezcla(m.op('MULTIPLY', m.rampa(g, .45, .7), sucio), color, (.05, .046, .038)), m.op('MULTIPLY_ADD', g, .35, .02), esp=.6)
def latoneria(nombre, color, oxido=.35):
    m = Mat(nombre); v = m.pos(objeto=True); g = m.ruido(2.4, 9, .7, .2, v); po = m.op('MULTIPLY', m.rampa(m.ruido(5, 8, .7, v=v), .35, .7), .6); c = m.mezcla(po, color, (.075, .066, .052)); o = m.rampa(g, .70 - .22 * oxido, .73 - .20 * oxido); c = m.mezcla(o, c, m.mezcla(m.ruido(16, 7, .7, v=v), (.05, .017, .008), (.20, .07, .022))); m.relieve(o, .003, .6); return m.pon(c, m.mezcla(o, m.op('MULTIPLY_ADD', po, .5, .20), .9), esp=.55)
def carro(color, mats, tipo='sedan', abierta=False):
    """Carro genérico viejo. Largo sobre y, frente hacia -y, piso en z = 0."""
    lat = latoneria('lata', color, .55); vi, go, ne, fa, st = mats; W = .86
    def s(w, z0, z1, k=.80): return [(-w * .93, z0), (-w, z0 + (z1 - z0) * .35), (-w * .985, z0 + (z1 - z0) * .75), (-w * k, z1), (w * k, z1), (w * .985, z0 + (z1 - z0) * .75), (w, z0 + (z1 - z0) * .35), (w * .93, z0)]
    alto = {'sedan': 1.42, 'furgon': 1.95}[tipo]; ob = []
    ob.append(perfil([(-2.22, s(W * .86, .36, .66)), (-2.16, s(W * .93, .27, .74)), (-1.6, s(W, .24, .84)), (-.95, s(W, .22, .92)), (0, s(W, .22, .93)), (1.1, s(W, .22, .94)), (1.7, s(W * .99, .25, .97)), (2.12, s(W * .93, .30, .93)), (2.20, s(W * .86, .40, .84))], lat, sub=3))
    if tipo == 'sedan': cab = [(-1.05, .80, .90, .72), (-.35, .77, alto - .06, .60), (.30, .77, alto, .60), (.85, .77, alto - .03, .59), (1.72, .80, .95, .72)]
    else: cab = [(-1.75, .80, .92, .72), (-1.15, .80, alto - .05, .66), (.3, .82, alto, .70), (1.6, .82, alto, .70), (2.14, .80, alto - .08, .70)]
    ob.append(perfil([(y, [(-wb, .86), (-wb * .99, .93), (-wt, max(.93, z - .05)), (-wt * .86, z), (wt * .86, z), (wt, max(.93, z - .05)), (wb * .99, .93), (wb, .86)]) for y, wb, z, wt in cab], vi, sub=3))
    te = [(y, z, wt) for y, _, z, wt in cab[1:-1]]; ob.append(perfil([(y, [(-wt * 1.02, z - .045), (-wt * .88, z + .012), (wt * .88, z + .012), (wt * 1.02, z - .045)]) for y, z, wt in te], lat, sub=3))
    for sx in (-1, 1): # parales
        c = cab; ob.append(tubo([(sx * c[0][1] * .97, c[0][0] + .02, c[0][2] - .01), (sx * c[1][3] * .99, c[1][0], c[1][2] - .03)], .032, lat)); ob.append(tubo([(sx * c[-1][1] * .97, c[-1][0] - .02, c[-1][2] - .01), (sx * c[-2][3] * .99, c[-2][0], c[-2][2] - .03)], .045, lat)); ym = .28; ob.append(tubo([(sx * .83, ym, .90), (sx * .60 if tipo == 'sedan' else sx * .70, ym + .02, alto - .03)], .032, lat))
        ob.append(tubo([(sx * (W + .004), y, .60 + .0 * y) for y in (-1.9, -.9, 0, .9, 1.9)], .012, ne)); ob.append(caja((.10, .06, .07), (sx * (W + .02), .12, .80), mat=st, bisel=.01)); ob.append(perfil([(-.92, [(sx * .84, .90), (sx * .98, .93), (sx * .98, 1.02), (sx * .86, 1.02)]), (-.82, [(sx * .84, .90), (sx * .96, .93), (sx * .96, 1.02), (sx * .86, 1.02)])], lat, sub=1))
        for y in (-1.36, 1.36):
            ob.append(torno([(.20, -.10), (.30, -.105), (.325, -.08), (.33, .0), (.325, .08), (.30, .105), (.20, .10)], go, 36, (sx * .74, y, .325), (0, math.pi / 2, 0))); ob.append(torno([(.0, .055), (.05, .06), (.06, .045), (.15, .035), (.19, .07), (.205, .085), (.205, -.08)], st, 24, (sx * .75, y, .325), (0, sx * math.pi / 2, 0))); ob.append(cil(.36, .30, (sx * .70, y, .40), (0, math.pi / 2, 0), ne, 28))
        ob.append(caja((.30, .06, .15), (sx * .60, -2.17, .64), (.12, 0, sx * .16), fa, .02)); ob.append(caja((.26, .05, .13), (sx * .62, 2.16, .78), (0, 0, -sx * .12), Mat('stop').pon((.10, .004, .004), .2), .02))
    ob.append(caja((.74, .05, .13), (0, -2.20, .62), mat=ne, bisel=.01)); ob.append(caja((1.66, .13, .15), (0, -2.20, .40), mat=st, bisel=.05)); ob.append(caja((1.66, .13, .15), (0, 2.19, .46), mat=st, bisel=.05)); ob.append(caja((.36, .02, .13), (0, 2.27, .60), mat=Mat('placa').pon((.35, .33, .26), .5), bisel=.004))
    return junta(ob, 'carro')
def mats_carro(): return vidrio('vcarro'), Mat('goma').pon((.012, .012, .012), .85), Mat('neg').pon((.008, .008, .009), .6), vidrio('faro', (.30, .30, .28), .8), metal('cromo', (.30, .30, .30), .35, .25)
def papeles(n, r0, r1, H=lambda x, y: 0, semilla=2, esc=1.):
    r = random.Random(semilla); m = Mat('papel'); a = m.azar(); g = m.ruido(5, 6); m.pon(m.mezcla(m.op('MULTIPLY', g, .8), m.mezcla(a, (.32, .30, .25), (.20, .16, .10)), (.05, .04, .03)), .85); h = malla('papel', [(-.10, -.14, .004), (0, -.142, .02), (.10, -.14, .006), (-.10, 0, .016), (0, 0, .004), (.10, 0, .022), (-.10, .14, .006), (0, .14, .024), (.10, .138, .004)], [(0, 1, 4, 3), (1, 2, 5, 4), (3, 4, 7, 6), (4, 5, 8, 7)], m.m, True); P, G, E = [], [], []
    for _ in range(n): d = r.uniform(r0, r1); t = r.uniform(0, 6.283); x, y = d * math.sin(t), d * math.cos(t); P.append((x, y, H(x, y) + .003)); G.append((r.gauss(0, .06), r.gauss(0, .06), r.uniform(0, 6.28))); E.append(r.uniform(.5, 1.2) * esc)
    return siembra(h, P, G, E)
def escombro(mat, n, r0, r1, tam=(.015, .07), semilla=4, donde=None):
    r = random.Random(semilla); p = junta([rugosa(caja((1, .8, .5), mat=mat, bisel=.1, seg=2), 1, .3, 1.6)]); P, G, E = [], [], []
    for _ in range(n):
        d = r0 + (r1 - r0) * r.random() ** .8; t = r.uniform(0, 6.283); x, y = d * math.sin(t), d * math.cos(t)
        if donde and not donde(x, y): continue
        P.append((x, y, 0)); G.append((r.uniform(0, 6), r.uniform(0, 6), r.uniform(0, 6))); E.append(tam[0] + (tam[1] - tam[0]) * r.random() ** 3)
    return siembra(p, P, G, E)
def sangre_mat():
    m = Mat('sangre'); g = m.ruido(6, 7, .65); return m.pon(m.mezcla(m.rampa(g, .3, .7), (.018, .002, .002), (.075, .005, .004)), m.op('MULTIPLY_ADD', g, .5, .08), esp=.6)
def mancha(mat, x, y, r, semilla=1, z=.004, estira=1., ang=0.):
    q = random.Random(semilla); n = 72; f = [(q.uniform(1, 4), q.uniform(0, 6.28), q.uniform(.05, .20)) for _ in range(6)]; V = [(0, 0, 0)]; c, s = math.cos(ang), math.sin(ang)
    for i in range(n): t = 6.2832 * i / n; k = r * (1 + sum(a * math.sin(int(e * 2 + 1) * t + p) for e, p, a in f)) * (1.25 if q.random() < .07 else 1); a, b = k * math.cos(t) * estira, k * math.sin(t); V.append((a * c - b * s, a * s + b * c, 0))
    o = malla('mancha', V, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], mat, True); o.location = (x, y, z); return o
def cartel(texto, ancho, loc, rot, fondo, letra, alto=None, borde=.0):
    """Letrero con letras de Blender (fuente incluida, libre)."""
    ob = [caja((ancho, .02, alto or ancho * .3), loc, rot, fondo, .004)]; cu = bpy.data.curves.new('t', 'FONT'); cu.body = texto; cu.align_x = cu.align_y = 'CENTER'; cu.extrude = .001; o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(letra); bpy.context.view_layer.update(); k = min(ancho * .88 / max(o.dimensions.x, 1e-3), (alto or ancho * .3) * .8 / max(o.dimensions.y, 1e-3)); o.scale = (k, k, k); R_ = Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(math.pi / 2, 4, 'X'); o.rotation_euler = R_.to_euler(); n = Matrix.Rotation(rot[2], 3, 'Z') @ Vector((0, -.013, 0)); o.location = Vector(loc) + n; return ob + [o]
