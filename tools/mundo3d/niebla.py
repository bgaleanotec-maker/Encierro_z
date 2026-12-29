"""Noche de niebla: el camino de un cementerio viejo, entre tumbas y árboles secos."""
from base import *
from ficha_niebla import *
SEMILLA = 7; BRILLOS = []
def camino(x, y): return x - 1.1 * np.sin(y * .09) - .5 * np.sin(y * .21 + 1)       # distancia al centro del camino
def altura(x, y):
    c = np.abs(camino(x, y)); lejos = rampa(np.hypot(x, y), 14, 60)
    h = .16 * rampa(c, 1.2, 3.0) + .34 * (fbm(x, y, .10, 4) - .5) * rampa(c, 1.5, 6) + .085 * (fbm(x, y, .9, 5) - .5) + .035 * (fbm(x, y, 5, 5, .6) - .5) + lejos * 1.6 * (fbm(x, y, .035, 3, .5, .3) - .35)
    for q in (-.62, .66): h -= .075 * np.exp(-((camino(x, y) - q) / .17) ** 2) * (.6 + .8 * fbm(x, y, .8, 2, .5, .7)) # huellas de carreta
    return h - rampa(1 - np.hypot(x, y) / 1.5, 0, 1) * .02 - .02
def piso():
    m = Mat('tierra'); p = m.pos(); g = m.ruido(.7, 8, .62); f = m.ruido(7, 9, .7); a = m.nodo('ShaderNodeAttribute', attribute_name='pasto').outputs['Fac']; ag = m.nodo('ShaderNodeAttribute', attribute_name='agua').outputs['Fac']
    barro = m.mezcla(m.rampa(f, .3, .72), (.020, .0145, .0095), (.095, .072, .050)); verde = m.mezcla(m.rampa(m.ruido(11, 8, .7), .3, .7), (.012, .016, .006), (.070, .078, .030)); hojas = m.mezcla(m.celdas(34, 'F1', 'Color'), (.045, .022, .010), (.16, .085, .035)); hm = m.rampa(m.op('MULTIPLY_ADD', m.celdas(34), -1.1, g), .18, .30)
    c = m.mezcla(m.rampa(m.op('MULTIPLY_ADD', f, .5, a), .55, .85), barro, verde); c = m.mezcla(m.op('MULTIPLY', hm, .75), c, hojas); c = m.mezcla(m.op('MULTIPLY', ag, .75), c, (.010, .009, .008))
    r = m.mezcla(ag, m.op('MULTIPLY_ADD', g, -.5, 1.05), .045); q = m.op('SUBTRACT', 1., ag)
    m.relieve(m.op('MULTIPLY', q, m.op('ADD', m.op('MULTIPLY', m.ruido(16, 9, .72), 1.), m.op('MULTIPLY', m.celdas(23), .5))), .035, .9); m.relieve(m.op('MULTIPLY', q, m.ruido(120, 4, .7)), .004, .6)
    return m.pon(c, r)
def lapida(tipo, mat, r):
    w, h, g = r.uniform(.50, .74), r.uniform(.72, 1.15), r.uniform(.11, .17)
    if tipo == 'cruz':
        b = caja((.17, .15, h * 1.15), (0, 0, h * .575), mat=mat, bisel=.018); t = caja((.62, .148, .16), (0, 0, h * .86), mat=mat, bisel=.018); z = caja((.52, .40, .22), (0, 0, .08), mat=mat, bisel=.025); o = junta([b, t, z])
    elif tipo == 'obelisco':
        z = caja((.62, .62, .40), (0, 0, .2), mat=mat, bisel=.03); y = caja((.48, .48, .22), (0, 0, .5), mat=mat, bisel=.02); b = cil(.30, 1.55, (0, 0, 1.38), (0, 0, math.pi / 4), mat, 4, .17); t = cil(.17, .20, (0, 0, 2.25), (0, 0, math.pi / 4), mat, 4, .005); o = junta([z, y, b, t])
    else:
        n = 14; per = [(-w / 2, 0), (w / 2, 0)]
        if tipo == 'arco': per += [(w / 2 * math.cos(a), h - w / 2 + w / 2 * math.sin(a)) for a in [math.pi * i / n for i in range(n + 1)]]
        elif tipo == 'punta': per += [(w / 2, h * .72)] + [(w / 2 * (1 - k) * (1 + .25 * math.sin(k * math.pi)), h * (.72 + .28 * k)) for k in [i / 7 for i in range(1, 7)]] + [(0, h)] + [(-w / 2 * (1 - k) * (1 + .25 * math.sin(k * math.pi)), h * (.72 + .28 * k)) for k in [i / 7 for i in range(6, 0, -1)]] + [(-w / 2, h * .72)]
        else: per += [(w / 2, h * .8), (w * .36, h * .8), (w * .30, h), (-w * .30, h), (-w * .36, h * .8), (-w / 2, h * .8)]
        k = len(per); V = [(x, -g / 2, z) for x, z in per] + [(x, g / 2, z) for x, z in per]; C = [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [(i, k + i, k + (i + 1) % k, (i + 1) % k) for i in range(k)]
        o = malla('l', V, C, mat); b = o.modifiers.new('b', 'BEVEL'); b.width = .016; b.segments = 2; z = caja((w * 1.28, g * 2.3, .16), (0, 0, .05), mat=mat, bisel=.02)
        # placa hundida
        pl = caja((w * .62, .012, h * .34), (0, -g / 2 - .002, h * .52), mat=mat, bisel=.004); o = junta([o, z, pl])
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .013; t = bpy.data.textures.new('r', 'CLOUDS'); t.noise_scale = .12; t.noise_depth = 5; d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = .022; d.mid_level = .5; d.texture_coords = 'LOCAL'; m.use_smooth_shade = True
    o = junta([o]); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); return o
def piedra():
    m = Mat('piedra'); v = m.pos(objeto=True); g = m.ruido(4, 9, .7, .3, v); a = m.azar(); c = m.mezcla(m.rampa(g, .3, .7), (.10, .098, .090), (.36, .35, .32)); c = m.mezcla(m.op('MULTIPLY', a, .55), c, (.13, .12, .105))
    nz = m.normal_z(); mus = m.op('MULTIPLY', m.rampa(m.op('MULTIPLY_ADD', nz, .35, m.ruido(7, 9, .72)), .56, .74), .9); c = m.mezcla(mus, c, (.045, .058, .018)); c = m.mezcla(m.op('MULTIPLY', m.rampa(m.ruido(1, 6, .6, v=m.pos((9, 9, .8))), .5, .72), .75), c, (.030, .028, .024)); lq = m.rampa(m.celdas(26, v=v), .16, .10); c = m.mezcla(m.op('MULTIPLY', lq, m.rampa(m.ruido(3, 4, v=v), .5, .6)), c, (.42, .41, .33))
    m.relieve(m.ruido(26, 8, .7, v=v), .010, .8); return m.pon(c, .86)
def verja(mat, a, b, alto=1.9):
    a, b = Vector(a), Vector(b); L = (b - a).length; d = (b - a) / L; ob = []; n = int(L / .15)
    for i in range(n + 1):
        p = a + d * (L * i / n); k = R.random()
        if k < .05: continue
        h = alto * (1 + .04 * math.sin(i * 1.7)); t = R.gauss(0, .012); z = altura(np.array([p.x]), np.array([p.y]))[0]
        ob.append(tubo([(p.x, p.y, z - .1), (p.x + t, p.y + t, z + h * .5), (p.x + 2.4 * t, p.y, z + h)], .0095, mat, res=4)); ob.append(cil(.021, .13, (p.x + 2.4 * t, p.y, z + h + .06), mat=mat, n=6, r2=.001))
    for h in (.28, alto - .28):
        pts = []; m = max(2, int(L / 1.5))
        for i in range(m + 1): p = a + d * (L * i / m); z = altura(np.array([p.x]), np.array([p.y]))[0]; pts.append((p.x, p.y, z + h))
        ob.append(tubo(pts, .016, mat, res=4))
    return junta(ob)
def farol(mat, p, ang, vidrio):
    x, y = p; z = altura(np.array([x]), np.array([y]))[0]; c, s = math.cos(ang), math.sin(ang)
    ob = [torno([(.17, 0), (.17, .07), (.13, .10), (.115, .32), (.07, .40), (.055, .52), (.046, .60), (.040, 2.9), (.052, 2.95), (.040, 3.0), (.035, 3.25)], mat, 20, (x, y, z - .02))]
    pts = [(x, y, z + 3.1), (x + .10 * c, y + .10 * s, z + 3.42), (x + .34 * c, y + .34 * s, z + 3.55), (x + .60 * c, y + .60 * s, z + 3.46), (x + .66 * c, y + .66 * s, z + 3.30)]; ob.append(tubo(pts, .022, mat, res=6))
    q = (x + .66 * c, y + .66 * s, z + 3.02); ob += [cil(.045, .10, (q[0], q[1], q[2] + .24), mat=mat, n=12), cil(.20, .16, (q[0], q[1], q[2] + .15), mat=mat, n=6, r2=.05)]
    for i in range(6): t = i * math.pi / 3; ob.append(tubo([(q[0] + .19 * math.cos(t), q[1] + .19 * math.sin(t), q[2] + .08), (q[0] + .12 * math.cos(t), q[1] + .12 * math.sin(t), q[2] - .24)], .008, mat, res=4))
    ob.append(cil(.13, .03, (q[0], q[1], q[2] - .25), mat=mat, n=6)); junta(ob)
    b = cil(.055, .15, (q[0], q[1], q[2] - .06), mat=vidrio, n=12); b.visible_shadow = False; return q
def capilla(mp, mt, mv):
    """Capilla al fondo del camino."""
    x0, y0 = -1.2, 37.; ob = [caja((8, 11, 5.4), (x0, y0 + 5.5, 2.6), mat=mp, bisel=.05), caja((2.7, 2.7, 9.6), (x0, y0 - .8, 4.7), mat=mp, bisel=.05), caja((3.1, 3.1, .3), (x0, y0 - .8, 6.2), mat=mp, bisel=.05), caja((3.0, 3.0, .25), (x0, y0 - .8, 9.5), mat=mp, bisel=.05)]
    ob.append(cil(2.2, 4.2, (x0, y0 - .8, 11.6), (0, 0, math.pi / 4), mt, 4, .03)); ob += [caja((.10, .10, 1.3), (x0, y0 - .8, 14.2), mat=mt, bisel=0), caja((.7, .10, .10), (x0, y0 - .8, 14.4), mat=mt, bisel=0)]
    t = malla('techo', [(x0 - 4.5, y0 - .3, 5.2), (x0 + 4.5, y0 - .3, 5.2), (x0, y0 - .3, 9.0), (x0 - 4.5, y0 + 11.4, 5.2), (x0 + 4.5, y0 + 11.4, 5.2), (x0, y0 + 11.4, 9.0)], [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)], mt); ob.append(t)
    for sx in (-1, 1): ob += [caja((.7, .8, 4.4), (x0 + sx * 4.1, y0 + 1 + k * 3.6, 2.1), mat=mp, bisel=.05) for k in range(3)]
    junta(ob)
    def ojiva(x, y, z, w, h, mat):
        n = 8; per = [(-w / 2, 0), (w / 2, 0)] + [(w / 2 - w * (1 - math.cos(a)), h * .6 + w * .9 * math.sin(a)) for a in [math.radians(60) * i / n for i in range(1, n + 1)]] + [(-w / 2 + w * (1 - math.cos(a)), h * .6 + w * .9 * math.sin(a)) for a in [math.radians(60) * i / n for i in range(n - 1, 0, -1)]]
        return malla('o', [(x + a, y, z + b) for a, b in per], [tuple(range(len(per)))], mat)
    neg = Mat('hueco').pon((.004, .004, .004), 1.); ojiva(x0, y0 - 2.17, 0, 1.3, 2.9, neg); ojiva(x0, y0 - 2.17, 4.2, .6, 1.5, mv); ojiva(x0, y0 - 2.17, 7.2, .8, 1.7, neg)
    for sx in (-1, 1): ojiva(x0 + sx * 2.6, y0 - .03, 1.5, .8, 2.6, mv)
    for sx in (-1, 1):
        for w in (-.26, 0, .26): caja((.035, .06, 2.7), (x0 + sx * 2.6 + w, y0 - .06, 2.7), mat=mt, bisel=0)
        for h in (1.9, 2.5, 3.1): caja((.8, .06, .035), (x0 + sx * 2.6, y0 - .06, h), mat=mt, bisel=0)

def armar():
    r = random.Random(5); P = piso(); suelo = terreno(altura, 75, P)
    co = np.empty(len(suelo.data.vertices) * 3); suelo.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3); x, y, z = co.T; c = np.abs(camino(x, y))
    pasto = rampa(c + 1.6 * (fbm(x, y, .8, 4) - .5), 1.3, 2.6); hoyo = fbm(x, y, .62, 4, .5, .45); ag = rampa(hoyo - .10 * rampa(c, .9, 1.7) - .5 * rampa(c, 1.5, 2.1), .60, .625) * rampa(np.hypot(x, y), 2.6, 4) * (np.hypot(x, y) < 40)
    z2 = z.copy(); w = ag > .02; z2[w] = z[w] * (1 - ag[w]) + (altura(x * 0, y) - .035)[w] * ag[w]; co[:, 2] = z2; suelo.data.vertices.foreach_set('co', co.ravel())
    for n, v in (('pasto', pasto), ('agua', ag)): a = suelo.data.attributes.new(n, 'FLOAT', 'POINT'); a.data.foreach_set('value', v)
    H = lambda X, Y: float(altura(np.array([X]), np.array([Y]))[0])
    # tumbas en hileras torcidas a los dos lados
    ms = piedra(); moldes = [molde(lapida(t, ms, r)) for t in ('arco', 'arco', 'punta', 'hombro', 'cruz', 'obelisco', 'arco', 'cruz')]
    for lado in (-1, 1):
        for fila in range(6):
            for k in range(-13, 15):
                X = lado * (4.4 + fila * 3.3) + r.gauss(0, .30) + 1.1 * math.sin(k * 2.6 * .09); Y = k * 2.7 + r.gauss(0, .3) + fila * .7; d = math.hypot(X, Y)
                if d < 4.2 or r.random() < .30 or d > 42 or (lado < 0 and 17 < d and -4 < Y < 8 and X < -15): continue
                caida = r.random() < .10; copia(moldes[r.randrange(8)], (X, Y, H(X, Y) - .06), (r.gauss(0, .06) - (1.45 if caida else 0), r.gauss(0, .07), math.pi / 2 * (1 if lado > 0 else -1) * -1 + r.gauss(0, .12)), r.uniform(.85, 1.2))
    # montículos y fosa abierta
    mc = corteza(); arboles = [molde(arbol(mc, 7.5, s, .19, 9, 4)) for s in (3, 8, 21)]
    for (X, Y, e) in ((7.4, 10.5, 1.15), (-10.5, 8.2, 1.0), (12.5, -7, 1.2), (-7.2, -12.5, 1.1), (18, 20, 1.3), (-17, 24, 1.35), (24, 3, 1.3), (-25, -9, 1.4), (4.8, -21, 1.25), (-20, 14, 1.2)): copia(r.choice(arboles), (X, Y, H(X, Y)), (0, 0, r.uniform(0, 6.28)), e)
    for i in range(90): # bosque al fondo
        a = r.uniform(0, 6.283); d = r.uniform(33, 68); X, Y = d * math.sin(a), d * math.cos(a)
        if Y > 30 and abs(X + 1) < 8: continue
        copia(r.choice(arboles), (X, Y, H(X, Y)), (0, 0, r.uniform(0, 6.28)), r.uniform(1.2, 2.0))
    # pasto, hojas y piedritas
    mp = Mat('hoja'); a = mp.azar(); mp.pon(mp.mezcla(a, (.030, .038, .012), (.115, .105, .045)), .75, Transmission_Weight=0.); mv = [mata(mp.m, 30, .36, .17, 3), mata(mp.m, 22, .24, .20, 4), mata(mp.m, 40, .50, .20, 9, .007)]
    for j, mo in enumerate(mv):
        P_, G, E = [], [], []
        for _ in range((9000, 9000, 3800)[j]):
            d = 1.2 + 34 * r.random() ** .75; t = r.uniform(0, 6.283); X, Y = d * math.sin(t), d * math.cos(t); q = abs(float(camino(X, Y)))
            if q < 1.35 + r.uniform(0, .8) or r.random() > .25 + .9 * float(fbm(np.array([X]), np.array([Y]), .5, 3, .5, .4)[0]): continue
            P_.append((X, Y, H(X, Y) - .015)); G.append((r.gauss(0, .12), r.gauss(0, .12), r.uniform(0, 6.28))); E.append(r.uniform(.6, 1.35))
        siembra(mo, P_, G, E)
    mh = Mat('hojaseca'); a = mh.azar(); mh.pon(mh.mezcla(a, (.050, .024, .010), (.19, .105, .045)), .7); hs = malla('hs', [(-.035, 0, .004), (0, -.021, .012), (.045, 0, .002), (0, .021, .012), (.0, 0, .0)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], mh.m)
    P_, G, E = [], [], []
    for _ in range(26000): d = .5 + 24 * r.random() ** .8; t = r.uniform(0, 6.283); X, Y = d * math.sin(t), d * math.cos(t); P_.append((X, Y, H(X, Y) + .006)); G.append((r.gauss(0, .35), r.gauss(0, .35), r.uniform(0, 6.28))); E.append(r.uniform(.6, 1.5))
    siembra(hs, P_, G, E)
    pd = rugosa(caja((1, .8, .5), mat=ms, bisel=.2, seg=3), 2, .3, 1.6); pd = junta([pd]); P_, G, E = [], [], []
    for _ in range(3200): d = .7 + 22 * r.random() ** .9; t = r.uniform(0, 6.283); X, Y = d * math.sin(t), d * math.cos(t); P_.append((X, Y, H(X, Y))); G.append((r.uniform(0, 6), r.uniform(0, 6), r.uniform(0, 6))); E.append(.018 + .075 * r.random() ** 4)
    siembra(pd, P_, G, E)
    hierro = metal('hierro', (.035, .035, .038), .45, .5)
    for a, b in (((-24, 29.5), (-3.6, 29.5)), ((2.2, 29.5), (24, 29.5)), ((27, 29), (27, -25)), ((-27, 29), (-27, -25))): verja(hierro, (*a, 0), (*b, 0))
    lad = ladrillo('pilar', (.17, .085, .065), (.10, .06, .05))
    for X in (-3.2, 1.8): junta([caja((.75, .75, 2.7), (X, 29.5, 1.3), mat=lad, bisel=.02), caja((.95, .95, .16), (X, 29.5, 2.72), mat=ms, bisel=.03), torno([(.0, .55), (.12, .52), (.22, .40), (.25, .26), (.20, .12), (.10, .04), (.14, 0)], ms, 20, (X, 29.5, 2.8))])
    verja(hierro, (-2.7, 29.6, 0), (-3.6, 27.6, 0), 2.3); verja(hierro, (1.3, 29.6, 0), (2.0, 27.5, 0), 2.3)  # portón abierto
    # panteón al occidente
    mz = piedra(); X, Y, Z0 = -21, 2, H(-21, 2); junta([caja((4.4, 4.2, 3.0), (X, Y, Z0 + 1.5), mat=mz, bisel=.04), caja((4.9, 4.7, .28), (X, Y, Z0 + 3.05), mat=mz, bisel=.05), malla('fr', [(X - 2.4, Y - 2.3, Z0 + 3.2), (X - 2.4, Y + 2.3, Z0 + 3.2), (X - 2.4, Y, Z0 + 4.3), (X + 2.4, Y - 2.3, Z0 + 3.2), (X + 2.4, Y + 2.3, Z0 + 3.2), (X + 2.4, Y, Z0 + 4.3)], [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2)], mz)] + [cil(.19, 2.7, (X + 2.35, Y + q, Z0 + 1.45), mat=mz, n=20, r2=.16) for q in (-1.7, -.85, .85, 1.7)] + [caja((.8 + .5 * k, 3.8, .16), (X + 2.6 + .0 * k, Y, Z0 + .40 - .16 * k), mat=mz, bisel=.02) for k in range(3)])
    caja((.06, 1.15, 2.1), (X + 2.23, Y, Z0 + 1.25), mat=Mat('negro').pon((.004, .004, .004), .9), bisel=0)
    ventana = luz_mat('ventana', (1., .42, .12), 1.); capilla(ladrillo('muro', (.16, .14, .12), (.09, .082, .075), (.11, .10, .09)), concreto('pizarra', (.045, .047, .055), .5, 0, 3.), ventana)
    bomb = luz_mat('bombillo', (1., .62, .30), 1.); BRILLOS[:] = [(ventana, 'A', 2.2), (bomb, 'A', 90.)]
    q = farol(hierro, (3.0, 8.4), math.pi * .97, bomb); q2 = farol(hierro, (-3.9, -9.5), .1, bomb); q3 = farol(hierro, (2.9, 23.), math.pi, bomb)
    A = [foco((*a[:2], a[2] - .06), (1., .60, .28), w, .06) for a, w in ((q, 210), (q2, 150), (q3, 170))]
    A += [sol((-.55, -.62, -.52), (.55, .70, 1.), .55, 1.6), rect((-1.2, 34, 2.8), (0, -1, -.1), (1., .45, .15), 30, (4, 2))]
    cielo((.10, .15, .24), .16)
    return {'A': A}
