"""Casa abandonada: el patio de una casona de madera de noche, con luna, maizal seco, cobertizo y una sola ventana prendida."""
from cosas import *
from ficha_casa import *
SEMILLA = 19; BRILLOS = []
def altura(x, y):
    d = np.hypot(x, y); h = .075 * (fbm(x, y, .9, 5) - .5) + .03 * (fbm(x, y, 5, 5, .6) - .5) + .30 * (fbm(x, y, .10, 4) - .5) * rampa(d, 5, 14) + 1.4 * (fbm(x, y, .035, 3, .5, .3) - .4) * rampa(d, 30, 65)
    for q in (4.3, 5.9): h -= .06 * np.exp(-((x - q - .5 * np.sin(y * .16)) / .16) ** 2)
    return h * (1 - rampa(y, 10.5, 12.5) * (np.abs(x + 1) < 9) * rampa(26 - y, 0, 3)) - rampa(1 - d / 1.5, 0, 1) * .02
def tablas(nombre, color, sucio=.6, paso=5.2):
    """Fachada de tablas horizontales con la pintura caída."""
    m = Mat(nombre); p = m.pos(); z = m.eje(p, 2); t = m.op('FRACT', m.op('MULTIPLY', z, paso)); ju = m.rampa(t, .0, .10); fi = m.op('FLOOR', m.op('MULTIPLY', z, paso)); g = m.ruido(1., 8, .7, .4, m.pos((2.2, 2.2, 14))); k = m.rampa(m.op('ADD', m.ruido(1.6, 9, .72), m.op('MULTIPLY', m.op('SUBTRACT', m.op('FRACT', m.op('MULTIPLY', m.op('SINE', m.op('MULTIPLY', fi, 12.98)), 43758.)), .5), .16)), .44, .50)
    c = m.mezcla(k, m.mezcla(m.rampa(g, .3, .7), (.055, .045, .036), (.17, .145, .115)), m.mezcla(m.ruido(3, 6), tuple(x * .7 for x in color), color)); es = m.ruido(1., 6, .6, v=m.pos((5, 5, .35))); c = m.mezcla(m.op('MULTIPLY', m.rampa(es, .45, .75), sucio), c, (.03, .025, .018)); c = m.mezcla(ju, (.012, .010, .008), c); m.relieve(m.op('ADD', m.op('MULTIPLY', t, -1.), m.op('MULTIPLY', ju, .8)), .02, 1.); m.relieve(m.op('ADD', g, m.op('MULTIPLY', k, .4)), .006, .7); return m.pon(c, .82)
def ventana(x, z, w, h, y, mats, r, rota=True, luz=None, tapiada=0):
    vi, ma, ne, tb = mats; ob = [caja((w, .05, h), (x, y + .02, z), mat=luz or (ne if rota else vi), bisel=0)] + [caja((w + .24, .10, .12), (x, y - .04, z + s * (h / 2 + .05)), mat=ma, bisel=.01) for s in (-1, 1)] + [caja((.12, .10, h + .2), (x + s * (w / 2 + .05), y - .04, z), mat=ma, bisel=.01) for s in (-1, 1)] + [caja((.045, .05, h), (x, y - .02, z), mat=ma, bisel=0), caja((w, .05, .045), (x, y - .02, z), mat=ma, bisel=0)]
    for i in range(tapiada): ob.append(caja((w + .55, .035, .19), (x + r.gauss(0, .03), y - .12, z - h * .32 + h * .64 * i / max(1, tapiada - 1)), (0, r.gauss(0, .16), 0), tb, .008))
    if not tapiada: [ob.append(caja((.34, .05, h + .1), (x + s * (w / 2 + .32), y - .05, z - (.09 if s > 0 and r.random() < .4 else 0)), (0, s * .10 if r.random() < .4 else 0, 0), ma, .01)) for s in (-1, 1) if r.random() < .85]
    return ob
def casona(r):
    X, Y = -1., 13.; W, D, H1 = 11., 8., 6.2; pa = tablas('fachada', (.34, .33, .29)); ma = pintura('marco', (.30, .30, .27), (.10, .085, .07), .6, .7, .7); te = concreto('teja', (.055, .050, .052), .7, 0, 3.); tb = madera('tabla', (.17, .115, .070)); ne = Mat('ne').pon((.003, .003, .003), .9); vi = vidrio('vi', (.007, .008, .010), .7); mats = (vi, ma, ne, tb); lu = luz_mat('ventana', (1., .50, .17), 1.); lp = luz_mat('puerta', (1., .30, .10), 1.)
    ob = [caja((W, D, H1), (X, Y + D / 2, .4 + H1 / 2), mat=pa, bisel=.02), caja((W + .3, D + .3, .5), (X, Y + D / 2, .25), mat=ladrillo('base', (.12, .10, .09), (.08, .07, .065)), bisel=.02)]
    z0 = .4 + H1; hx = 3.9; V = [(X - W / 2 - .5, Y - .5, z0 - .1), (X + W / 2 + .5, Y - .5, z0 - .1), (X - W / 2 - .5, Y + D + .5, z0 - .1), (X + W / 2 + .5, Y + D + .5, z0 - .1), (X - W / 2 - .5, Y + D / 2, z0 + hx - .6), (X + W / 2 + .5, Y + D / 2, z0 + hx - .6)]; o = malla('techo', V, [(0, 1, 5, 4), (2, 4, 5, 3)], te); s = o.modifiers.new('g', 'SOLIDIFY'); s.thickness = .16; ob.append(o); ob.append(malla('hastial', [(X - W / 2, Y, z0 - .1), (X - W / 2, Y + D, z0 - .1), (X - W / 2, Y + D / 2, z0 + hx - .8), (X + W / 2, Y, z0 - .1), (X + W / 2, Y + D, z0 - .1), (X + W / 2, Y + D / 2, z0 + hx - .8)], [(0, 1, 2), (3, 5, 4)], pa))
    # buhardilla con ventana redonda y chimenea
    bx = X - 1.2; ob += [malla('buh', [(bx - 1.3, Y - .15, z0), (bx + 1.3, Y - .15, z0), (bx + 1.3, Y - .15, z0 + 1.3), (bx, Y - .15, z0 + 2.5), (bx - 1.3, Y - .15, z0 + 1.3), (bx - 1.3, Y + 3, z0), (bx + 1.3, Y + 3, z0), (bx + 1.3, Y + 3, z0 + 1.3), (bx, Y + 3, z0 + 2.5), (bx - 1.3, Y + 3, z0 + 1.3)], [(0, 1, 2, 3, 4), (0, 4, 9, 5), (1, 6, 7, 2)], pa)]
    o = malla('buht', [(bx - 1.65, Y - .5, z0 + 1.0), (bx, Y - .5, z0 + 2.62), (bx + 1.65, Y - .5, z0 + 1.0), (bx - 1.65, Y + 3.2, z0 + 1.0), (bx, Y + 3.2, z0 + 2.62), (bx + 1.65, Y + 3.2, z0 + 1.0)], [(0, 1, 4, 3), (1, 2, 5, 4)], te); s = o.modifiers.new('g', 'SOLIDIFY'); s.thickness = .10; ob.append(o); ob += ventana(bx, z0 + 1.05, .8, 1.15, Y - .16, mats, r, luz=lu, tapiada=0)
    ob += [caja((.9, .8, 3.2), (X + 3.6, Y + D / 2 + .6, z0 + 3.1), mat=ladrillo('chim', (.15, .06, .045), (.09, .045, .035)), bisel=.02)]
    for i, (x, t) in enumerate(((X - 4.1, 3), (X - 1.4, 0), (X + 1.5, 2), (X + 4.2, 0))): ob += ventana(x, 5.05, 1.05, 1.7, Y, mats, r, rota=i % 2 == 0, tapiada=t)
    for i, (x, t) in enumerate(((X - 4.0, 0), (X - 1.9, 4), (X + 4.0, 3))): ob += ventana(x, 2.0, 1.1, 1.8, Y, mats, r, rota=True, tapiada=t)
    px = X + 1.3; ob += [caja((1.15, .06, 2.3), (px, Y + .01, 1.65), mat=lp, bisel=0), caja((.95, .05, 2.2), (px + .82, Y - .36, 1.6), (0, .03, 1.15), tb, .01)] + [caja((.14, .14, 2.5), (px + s * .66, Y - .03, 1.7), mat=ma, bisel=.01) for s in (-1, 1)] + [caja((1.5, .14, .16), (px, Y - .03, 2.93), mat=ma, bisel=.01)]
    # porche
    ob += [caja((.145, 2.6, .05), (X - W / 2 + .15 + i * .15, Y - 1.3, .47 + r.gauss(0, .004)), (r.gauss(0, .006), 0, 0), tb, .005) for i in range(72) if r.random() > .05]; ob += [caja((W, .12, .30), (X, Y - 2.55, .28), mat=tb, bisel=.01)]
    for i, x in enumerate((X - 5.3, X - 2.9, X - .5, X + 2.9, X + 5.3)): ob += [caja((.15, .15, 2.7), (x, Y - 2.45, 1.8), (0, .02 * (i - 2), 0), ma, .015), caja((.30, .10, .10), (x + .16, Y - 2.45, 3.0), (0, .75, 0), ma, .01)]
    for a, b in ((X - 5.3, X - 2.9), (X - 2.9, X - .5), (X + 2.9, X + 5.3)): ob += [caja((b - a, .07, .06), ((a + b) / 2, Y - 2.45, 1.32), (0, r.gauss(0, .02), 0), ma, .01)] + [caja((.045, .045, .82), (a + (b - a) * (k + .5) / 14, Y - 2.45, .92), (0, r.gauss(0, .04), 0), ma, .005) for k in range(14) if r.random() > .14]
    o = malla('techop', [(X - W / 2 - .3, Y - 2.95, 3.12), (X + W / 2 + .3, Y - 2.95, 3.02), (X + W / 2 + .3, Y, 3.75), (X - W / 2 - .3, Y, 3.75)], [(0, 1, 2, 3)], te); s = o.modifiers.new('g', 'SOLIDIFY'); s.thickness = .12; ob.append(o); ob += [caja((2.1, .34, .15), (px, Y - 2.75 - .34 * i, .38 - .15 * i), mat=tb, bisel=.01) for i in range(3)]
    junta(ob); BRILLOS[:] = [(lu, 'A', 3.2), (lp, 'A', .55)]
    me = junta([caja((.10, .10, .9), (0, 0, .45), mat=tb), caja((.5, .45, .06), (0, -.1, .45), mat=tb), caja((.5, .05, .7), (0, .16, .8), (-.25, 0, 0), tb), tubo([(-.22, -.45, .05), (-.22, 0, .0), (-.22, .45, .08)], .02, tb), tubo([(.22, -.45, .05), (.22, 0, .0), (.22, .45, .08)], .02, tb)]); me.location = (X - 3.7, Y - 1.4, .5); me.rotation_euler = (0, 0, .4)
    return (px, Y), (bx, Y, z0 + 1.05)
def armar():
    import niebla as N; r = random.Random(23); H = lambda X, Y: float(altura(np.array([X]), np.array([Y]))[0]); terreno(altura, 75, N.piso.__call__() if False else None)
    su = bpy.data.objects[-1] if False else next(o for o in bpy.data.objects if o.name.startswith('suelo')); su.data.materials.clear(); su.data.materials.append(N.piso()); co = np.empty(len(su.data.vertices) * 3); su.data.vertices.foreach_get('co', co); x, y, _ = co.reshape(-1, 3).T; via = np.minimum(np.minimum(np.abs(x - 5.1 - .5 * np.sin(y * .16)) - .9, np.hypot(x, y) - 2.4), np.where((y > 0) & (y < 11), np.abs(x - .1 - .02 * y) - .5, 9)); pas = rampa(via + 1.8 * (fbm(x, y, .8, 4) - .5), .2, 1.7)
    for n, v in (('pasto', pas), ('agua', x * 0)): a = su.data.attributes.new(n, 'FLOAT', 'POINT'); a.data.foreach_set('value', v)
    (px, py), bu = casona(r); tb = madera('tab2', (.15, .11, .075)); hi = metal('hierro', (.10, .10, .10), .9, .6)
    # maizal seco al sur, al occidente y detrás
    mh = Mat('maiz'); a = mh.azar(); g = mh.ruido(9, 6); mh.pon(mh.mezcla(a, mh.mezcla(g, (.075, .058, .026), (.20, .155, .075)), mh.mezcla(g, (.055, .055, .024), (.14, .13, .055))), .72); mm = []
    for s in (2, 5, 9):
        q = random.Random(s); al = q.uniform(2.1, 2.6); ob = [tubo([(q.gauss(0, .02) * k, q.gauss(0, .02) * k, al * k / 6) for k in range(7)], [.014 - .0015 * k for k in range(7)], mh.m, res=4)]
        for k in range(9):
            z = .35 + (al - .5) * k / 9; t = k * 2.4 + q.gauss(0, .4); L = q.uniform(.5, .85); n = 7; V, C = [], []
            for i in range(n): e = i / (n - 1); rr = L * e; zz = z + .32 * L * math.sin(e * 2.2) - .55 * L * e * e; w = .034 * math.sin(math.pi * min(.97, e * .9 + .1)); c, s_ = math.cos(t + e * .3), math.sin(t + e * .3); V += [(rr * c - w * s_, rr * s_ + w * c, zz), (rr * c + w * s_, rr * s_ - w * c, zz + .015)]
            C = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n - 1)]; ob.append(malla('hj', V, C, mh.m, True))
        ob += [tubo([(0, 0, al), (q.gauss(0, .10), q.gauss(0, .10), al + .30)], .006, mh.m, res=4) for _ in range(5)]; mm.append(junta(ob))
    T = [[], [], []]
    for i in range(-44, 45):
        for j in range(-60, 40):
            X, Y = i * .78 + r.gauss(0, .06), j * .42 + r.gauss(0, .08); d = math.hypot(X, Y)
            if not ((Y < -7.5 - .6 * math.sin(X * .3) or X < -13.5 - .6 * math.sin(Y * .4)) and abs(X - 5.1) > 2.0) or d > 34 or (Y > 10 and X > -9) or r.random() < .10: continue
            T[r.randrange(3)].append((X, Y, H(X, Y) - .03))
    for m_, P_ in zip(mm, T): siembra(m_, P_, [(r.gauss(0, .07), r.gauss(0, .07), r.uniform(0, 6.28)) for _ in P_], [r.uniform(.8, 1.12) for _ in P_])
    # espantapájaros a la entrada del maizal
    ro = tela_ = Mat('trapo'); ro.relieve(ro.ruido(14, 6, .6, .8), .03, 1.); ro.pon(ro.mezcla(ro.ruido(5, 7), (.045, .032, .022), (.15, .115, .080)), .95); ex, ey = -4.6, -6.9
    junta([caja((.07, .07, 2.3), (0, 0, 1.15), mat=tb), caja((1.7, .06, .06), (0, 0, 1.62), (0, .05, 0), tb), rugosa(caja((.52, .30, .78), (0, 0, 1.32), mat=ro.m, bisel=.12, seg=3), 3, .06, 5), rugosa(caja((.62, .17, .19), (-.48, 0, 1.60), (0, .10, 0), ro.m, .07, 3), 3, .05, 6), rugosa(caja((.62, .17, .19), (.48, 0, 1.56), (0, .16, 0), ro.m, .07, 3), 3, .05, 6), rugosa(caja((.28, .28, .32), (.03, -.03, 1.96), (.2, .15, 0), ro.m, .12, 3), 3, .05, 5), torno([(.0, .30), (.09, .29), (.13, .12), (.15, .06), (.30, .02), (.31, .0), (.14, .03)], ro.m, 20, (.05, -.02, 2.06), (.2, .22, 0))]).location = (ex, ey, H(ex, ey)); bpy.data.objects[-1]
    # cerca de estacas, cobertizo, camioneta, pozo, columpio, tendedero
    pi = pintura('cerca', (.30, .29, .26), (.11, .095, .08), .7, .7, .8, .35)
    def cerca(a, b):
        a, b = Vector((*a, 0)), Vector((*b, 0)); L = (b - a).length; d = (b - a) / L; ang = math.atan2(d.y, d.x); ob = []
        for i in range(int(L / .17)):
            if r.random() < .09: continue
            p = a + d * .17 * i; z = H(p.x, p.y); ob.append(malla('es', [(-.045, -.012, 0), (.045, -.012, 0), (.045, -.012, .92), (0, -.012, 1.02), (-.045, -.012, .92), (-.045, .012, 0), (.045, .012, 0), (.045, .012, .92), (0, .012, 1.02), (-.045, .012, .92)], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4), (4, 9, 5, 0)], pi)); ob[-1].location = (p.x, p.y, z - .03); ob[-1].rotation_euler = (r.gauss(0, .05), r.gauss(0, .035) + (.5 if r.random() < .03 else 0), ang)
        for h in (.30, .72):
            for i in range(int(L / 2)): p = a + d * (2 * i + 1); ob.append(caja((2.02, .035, .07), (p.x, p.y, H(p.x, p.y) + h), (0, r.gauss(0, .02), ang), pi, .004))
        return junta(ob)
    cerca((9.6, -6), (9.6, 9)); cerca((-12.2, 8.5), (-6.8, 9.4)); cerca((6.8, -6.8), (9.6, -6.4)); cerca((-12.4, -6.2), (-12.2, 8.5))
    ch = metal('zinc', (.20, .20, .20), .95, .5); sx, sy = 15.5, 3.; pt = tablas('granero', (.16, .035, .025), .7, 0.01) if False else madera('granero', (.17, .055, .040)); ob = [caja((.05, .24, 3.1 + .0 * i), (sx - 2.6, sy - 3.4 + .25 * i, 1.5), (r.gauss(0, .01), 0, 0), pt, .005) for i in range(28) if not 10 < i < 18 and r.random() > .05] + [caja((.24, .05, 3.1), (sx - 2.5 + .25 * i, sy - 3.45, 1.5), mat=pt, bisel=.005) for i in range(21)]; ne = Mat('ne2').pon((.003, .003, .003), .9); ob += [caja((.02, 7, 3), (sx - 2.4, sy, 1.5), mat=ne, bisel=0), caja((.06, 1.9, 2.5), (sx - 3.4, sy + 1.5, 1.3), (0, 0, .9), pt, .01)]; junta(ob); V = []; [V.extend([(sx - 3.1, sy - 3.9 + .05 * i, 2.95 + .03 * math.sin(i * 1.05)), (sx + 3, sy - 3.9 + .05 * i, 4.1 + .03 * math.sin(i * 1.05))]) for i in range(158)]; malla('zinc', V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(157)], ch, True)
    mk = mats_carro(); ca = carro((.045, .075, .070), mk, 'furgon'); ca.location = (8.0, 5.6, H(8, 5.6) - .08); ca.rotation_euler = (0, .025, .35); c2 = carro((.13, .10, .065), mk); c2.location = (6.4, -11.5, -.05); c2.rotation_euler = (0, 0, 2.8)
    ms = N.piedra(); wx, wy = -8.6, 3.4; junta([torno([(.62, 0), (.95, 0), (.97, .4), (.93, .82), (.64, .84), (.62, .3)], ms, 28, (wx, wy, H(wx, wy) - .05))] + [caja((.12, .12, 2.1), (wx + s * .85, wy, 1.05), (0, .04 * s, 0), tb, .01) for s in (-1, 1)] + [cil(.07, 1.7, (wx, wy, 1.75), (0, math.pi / 2, 0), tb), malla('tp', [(wx - 1.2, wy - .75, 2.05), (wx + 1.2, wy - .75, 2.0), (wx + 1.2, wy, 2.62), (wx - 1.2, wy, 2.62), (wx - 1.2, wy + .75, 2.05), (wx + 1.2, wy + .75, 2.05)], [(0, 1, 2, 3), (3, 2, 5, 4)], tb), tubo([(wx, wy, 1.7), (wx, wy, .95)], .012, tb), cil(.14, .26, (wx, wy, .85), mat=hi, r2=.17)])
    mc = N.corteza(); ar = [molde(arbol(mc, 8.5, s, .26, 10, 4)) for s in (3, 8, 21)]; copia(ar[1], (-7.0, 7.0, H(-7, 7)), (0, 0, 1.), 1.15); copia(ar[0], (11.6, 10.5, H(11.6, 10.5)), (0, 0, 2.), 1.2)
    ob = [tubo([(-7.0 + .9, 7.0 - 2.4, 4.4), (-6.9 + .9, 7.0 - 2.45, .62)], .010, tb, res=4), tubo([(-7.0 + 1.45, 7.0 - 2.4, 4.4), (-6.9 + 1.35, 7.0 - 2.35, .55)], .010, tb, res=4), caja((.62, .22, .035), (-6.9 + 1.12, 4.6, .58), (0, .12, .1), tb)]; junta(ob)
    for i in range(70):
        t = r.uniform(0, 6.283); d = r.uniform(36, 68); X, Y = d * math.sin(t), d * math.cos(t); copia(r.choice(ar), (X, Y, H(X, Y)), (0, 0, r.uniform(0, 6.28)), r.uniform(1.1, 1.8))
    # pasto alto y hojas
    mp = Mat('hoja'); a = mp.azar(); mp.pon(mp.mezcla(a, (.040, .042, .016), (.15, .125, .058)), .75); mv = [mata(mp.m, 34, .42, .18, 3), mata(mp.m, 24, .26, .20, 4), mata(mp.m, 44, .62, .22, 9, .007)]
    for j, mo in enumerate(mv):
        P_, G, E = [], [], []
        for _ in range((9000, 9000, 3600)[j]):
            d = 1.6 + 26 * r.random() ** .8; t = r.uniform(0, 6.283); X, Y = d * math.sin(t), d * math.cos(t); v = min(abs(X - 5.1) - .9, d - 2.4, (abs(X - .1 - .02 * Y) - .55) if 0 < Y < 11 else 9)
            if v < r.uniform(0, 1.2) or (10.2 < Y < 21.4 and -7 < X < 5) or r.random() > .2 + .9 * float(fbm(np.array([X]), np.array([Y]), .5, 3, .5, .4)[0]): continue
            P_.append((X, Y, H(X, Y) - .015)); G.append((r.gauss(0, .12), r.gauss(0, .12), r.uniform(0, 6.28))); E.append(r.uniform(.6, 1.35))
        siembra(mo, P_, G, E)
    hs = Mat('hojaseca'); a = hs.azar(); hs.pon(hs.mezcla(a, (.050, .026, .012), (.17, .10, .05)), .7); hm = malla('hs', [(-.035, 0, .004), (0, -.021, .012), (.045, 0, .002), (0, .021, .012), (0, 0, 0)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], hs.m); P_ = []
    for _ in range(15000): d = .5 + 18 * r.random() ** .8; t = r.uniform(0, 6.283); X, Y = d * math.sin(t), d * math.cos(t); P_.append((X, Y, H(X, Y) + .006)) if not (10.2 < Y < 21.4 and -7 < X < 5) else 0
    siembra(hm, P_, [(r.gauss(0, .35), r.gauss(0, .35), r.uniform(0, 6.28)) for _ in P_], [r.uniform(.6, 1.5) for _ in P_])
    cielo((.09, .13, .21), .22)
    return {'A': [sol((.52, .55, -.55), (.55, .72, 1.), 1.05, 1.2), rect((px, py - .35, 1.7), (0, -1, -.35), (1., .32, .10), 26, (1.0, 2.0)), rect((bu[0], bu[1] - .3, bu[2]), (0, -1, -.4), (1., .50, .17), 16, (.8, 1.1))]}
