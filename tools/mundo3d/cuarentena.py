"""Cuarentena: cruce de calles de noche, mojado por la lluvia, con vallas, carros abandonados y una baliza que gira."""
from cosas import *
from ficha_cuarentena import *
SEMILLA = 13; BRILLOS = []; A_ = 6.2 # media calzada
def edificio(x, y, w, d, h, mat, r, vent, luz, marco, caras):
    """Caja con ventanas hundidas en las caras pedidas ('N','S','E','O')."""
    ob = [caja((w, d, h), (x, y, h / 2), mat=mat, bisel=.03), caja((w + .5, d + .5, .35), (x, y, h + .1), mat=marco, bisel=.04), caja((w + .3, d + .3, .22), (x, y, 3.7), mat=marco, bisel=.03)]
    for c in caras:
        L = w if c in 'NS' else d; n = int(L / 2.3); ej = {'S': (0, -1), 'N': (0, 1), 'E': (1, 0), 'O': (-1, 0)}[c]
        for i in range(n):
            t = (i + .5) / n * L - L / 2
            for k in range(int((h - 4.2) / 3.1)):
                z = 5.4 + 3.1 * k; m = luz if r.random() < .07 else vent; p = (x + (t if c in 'NS' else ej[0] * w / 2), y + (ej[1] * d / 2 if c in 'NS' else t)); s = lambda a, b, e: (a, e, b) if c in 'NS' else (e, a, b)
                ob.append(caja(s(1.15, 1.65, .06), (*p, z), mat=m, bisel=0)); ob += [caja(s(1.40, .12, .30), (*p, z - .88), mat=marco, bisel=.01), caja(s(1.36, .14, .20), (*p, z + .88), mat=marco, bisel=.01), caja(s(.06, 1.65, .12), (*p, z), mat=marco, bisel=0), caja(s(1.15, .05, .12), (*p, z + .1), mat=marco, bisel=0)]
                if r.random() < .16: q = r.uniform(.2, .7); ob.append(caja(s(1.5, .24, .10), (*p, z - .3 + q), (0, r.gauss(0, .12), 0) if c in 'NS' else (r.gauss(0, .12), 0, 0), marco, .01))
    junta(ob)
def local(x, y, c, ancho, r, mats, abierto=False, nombre=None):
    """Frente de tienda en el primer piso: cortina metálica o vitrina rota, con aviso."""
    cort, vi, ne, blk, col, let = mats; g = {'S': 0, 'N': math.pi, 'E': math.pi / 2, 'O': -math.pi / 2}[c]; ob = [caja((ancho, .10, 2.7), (0, -.04, 1.40), mat=ne, bisel=0), caja((.16, .3, 2.9), (-ancho / 2, -.10, 1.45), mat=blk, bisel=.01), caja((.16, .3, 2.9), (ancho / 2, -.10, 1.45), mat=blk, bisel=.01)]
    if abierto: ob += [caja((ancho * .47, .03, 1.9), (-ancho * .24, -.14, 1.55), mat=vi, bisel=0), caja((ancho, .22, .5), (0, -.12, .28), mat=blk, bisel=.02)] + [caja((ancho * .98, .05, .20), (0, -.18, z), (0, r.gauss(0, .10), 0), Mat('tabla').pon((.12, .075, .045), .8), .01) for z in (1.1, 1.75, 2.35)]
    else: ob += [caja((ancho - .1, .05, .10), (0, -.12, 2.72 - i * .108), (.3, 0, 0), cort, .012) for i in range(25)]
    ob += cartel(nombre or 'TIENDA', ancho * .96, (0, -.24, 3.18), (0, 0, 0), col, let, .62); o = junta(ob); o.location = (x, y, .14); o.rotation_euler = (0, 0, g); return o
def armar():
    r = random.Random(17)
    asf = Mat('asfalto'); g = asf.ruido(.33, 7, .62, .3); f = asf.ruido(60, 6, .75); p = asf.pos(); X, Y = asf.op('ABSOLUTE', asf.eje(p, 0)), asf.op('ABSOLUTE', asf.eje(p, 1)); agua = asf.rampa(g, .50, .555)
    c = asf.mezcla(asf.rampa(f, .3, .75), (.012, .012, .013), (.052, .050, .048)); c = asf.mezcla(asf.op('MULTIPLY', asf.rampa(asf.ruido(1.3, 8, .7), .5, .7), .6), c, (.022, .020, .017))
    # pintura del piso: cebras y líneas, gastadas
    def franja(t, a, b): return asf.op('MULTIPLY', asf.op('GREATER_THAN', t, a), asf.op('LESS_THAN', t, b))
    ce1 = asf.op('MULTIPLY', franja(Y, 7.2, 10.2), asf.op('MULTIPLY', asf.op('GREATER_THAN', asf.op('FRACT', asf.op('MULTIPLY', asf.eje(p, 0), .95)), .5), asf.op('LESS_THAN', X, A_ - .4))); ce2 = asf.op('MULTIPLY', franja(X, 7.2, 10.2), asf.op('MULTIPLY', asf.op('GREATER_THAN', asf.op('FRACT', asf.op('MULTIPLY', asf.eje(p, 1), .95)), .5), asf.op('LESS_THAN', Y, A_ - .4)))
    li = asf.op('MAXIMUM', asf.op('MULTIPLY', asf.op('GREATER_THAN', Y, 11.4), asf.op('MULTIPLY', asf.op('LESS_THAN', X, .10), asf.op('GREATER_THAN', asf.op('FRACT', asf.op('MULTIPLY', Y, .22)), .42))), asf.op('MULTIPLY', asf.op('GREATER_THAN', X, 11.4), asf.op('MULTIPLY', asf.op('LESS_THAN', Y, .10), asf.op('GREATER_THAN', asf.op('FRACT', asf.op('MULTIPLY', X, .22)), .42))))
    pin = asf.op('MULTIPLY', asf.op('MAXIMUM', asf.op('MAXIMUM', ce1, ce2), li), asf.rampa(asf.ruido(3.5, 9, .75), .40, .56)); c = asf.mezcla(asf.op('MULTIPLY', pin, .85), c, (.30, .29, .26)); c = asf.mezcla(asf.op('MULTIPLY', agua, .7), c, (.008, .008, .008))
    q = asf.op('SUBTRACT', 1., agua); asf.relieve(asf.op('MULTIPLY', q, f), .004, .8); asf.relieve(asf.op('MULTIPLY', q, asf.ruido(5, 6, .7)), .010, .5); asf.pon(c, asf.mezcla(agua, asf.op('MULTIPLY_ADD', f, .30, .28), .025), esp=.55)
    malla('calle', [(-90, -90, 0), (90, -90, 0), (90, 90, 0), (-90, 90, 0)], [(0, 1, 2, 3)], asf.m)
    an = concreto('anden', (.20, .19, .175), .7, .6, 1.6); bo = concreto('bordillo', (.26, .25, .23), .6, .3, 2.); T = 42.
    for sx in (-1, 1):
        for sy in (-1, 1): caja((T, T, .28), (sx * (A_ + .15 + T / 2), sy * (A_ + .15 + T / 2), 0), mat=an, bisel=.03); caja((T, .16, .31), (sx * (A_ + T / 2), sy * A_, 0), mat=bo, bisel=.03); caja((.16, T, .31), (sx * A_, sy * (A_ + T / 2), 0), mat=bo, bisel=.03)
    # manzanas
    mat_e = [ladrillo('lad1', (.16, .060, .040), (.09, .042, .032), (.11, .10, .09)), ladrillo('lad1y', (.16, .060, .040), (.09, .042, .032), (.11, .10, .09), 'y'), pintura('ed2', (.21, .19, .155), (.15, .14, .13), .6, .7, .9), pintura('ed3', (.10, .125, .13), (.15, .14, .13), .6, .7, .9), concreto('ed4', (.17, .165, .155), .8)]
    vent = vidrio('vent', (.006, .007, .009), .6); luz = luz_mat('ventluz', (1., .52, .20), 1.); marco = concreto('marco', (.15, .145, .135), .7, 0, 2.); F0 = A_ + 3.6
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx = 'O' if sx > 0 else 'E'; cy = 'S' if sy > 0 else 'N'; pos = F0
            for i, (w, h) in enumerate(((13, r.choice((10.6, 13.7))), (11, r.choice((13.7, 16.8))), (14, 10.6))): edificio(sx * (pos + w / 2), sy * (F0 + 6.5), w - .06, 13, h + r.uniform(0, .6), mat_e[(i * 2 + (sx > 0) + 2 * (sy > 0)) % 5 if i else 2 + (sx * sy > 0)], r, vent, luz, marco, cy + (cx if not i else '')); pos += w
            pos = F0 + 13
            for i, (d, h) in enumerate(((12, r.choice((13.7, 10.6))), (13, 13.7))): edificio(sx * (F0 + 6.5), sy * (pos + d / 2), 13, d - .06, h + r.uniform(0, .6), mat_e[(1 + i * 3 + (sy > 0)) % 5], r, vent, luz, marco, cx); pos += d
    ma = (metal('cortina', (.17, .18, .18), .75, .5), vent, Mat('ne').pon((.003, .003, .003), .9), Mat('blk').pon((.05, .05, .048), .6)); le = Mat('letra').pon((.42, .38, .28), .5); av = [Mat('av%d' % i).pon(k, .5) for i, k in enumerate(((.10, .012, .010), (.012, .045, .055), (.015, .05, .022), (.05, .035, .012)))]
    no = ['FARMACIA', 'PANADERÍA', 'MERCADO', 'FERRETERÍA', 'DROGUERÍA', 'CAFÉ', 'LAVANDERÍA', 'HOTEL', 'ZAPATERÍA', 'LICORES']; k = 0
    for sx in (-1, 1):
        for sy in (-1, 1):
            for t in (3.2, 8.7, 14.8, 20.5): local(sx * (F0 + t), sy * F0, 'S' if sy > 0 else 'N', 4.4, r, (*ma, av[k % 4], le), k % 3 == 1, no[k % 10]); k += 1
            for t in (3.4, 9.0, 15.5, 21.5): local(sx * F0, sy * (F0 + t), 'O' if sx > 0 else 'E', 4.4, r, (*ma, av[(k + 1) % 4], le), k % 3 == 0, no[(k * 7 + 3) % 10]); k += 1
    # postes, cables y semáforos apagados
    po = metal('poste', (.10, .105, .10), .5, .5); na = luz_mat('sodio', (1., .55, .18), 1.); Ls = []
    for i, (x, y, dx, dy, on) in enumerate(((7.0, 11.5, -1, 0, 1), (-7.0, -12.5, 1, 0, 1), (-13.0, 7.0, 0, -1, 0), (15.0, -7.0, 0, 1, 1), (-7.0, 27, 1, 0, 1), (7.0, -29, -1, 0, 0), (32, 7.0, 0, -1, 1), (-31, -7.0, 0, 1, 1))):
        junta([torno([(.13, 0), (.13, .5), (.085, .6), (.055, 6.6)], po, 16, (x, y, .14)), tubo([(x, y, 6.6), (x + dx * .5, y + dy * .5, 7.05), (x + dx * 1.9, y + dy * 1.9, 7.2)], .035, po), caja((.62 if dx else .22, .22 if dx else .62, .12), (x + dx * 2.0, y + dy * 2.0, 7.17), mat=po, bisel=.03), caja((.44 if dx else .15, .15 if dx else .44, .03), (x + dx * 2.0, y + dy * 2.0, 7.10), mat=na if on else vent, bisel=.0)])
        if on: Ls.append(cono((x + dx * 2, y + dy * 2, 7.05), (0, 0, -1), (1., .52, .17), 1250, 150, .10, .6))
    for a, b in (((7, 11.5), (-13, 7)), ((-13, 7), (-7, -12.5)), ((-7, -12.5), (15, -7)), ((15, -7), (7, 11.5)), ((-7, 27), (7, 11.5)), ((15, -7), (32, 7))):
        for j in range(3): pts = [(a[0] + (b[0] - a[0]) * s / 14, a[1] + (b[1] - a[1]) * s / 14 + .10 * j, 6.75 - .15 * j - (1.0 + .2 * j) * (1 - (2 * s / 14 - 1) ** 2)) for s in range(15)]; tubo(pts, .010, ma[2], res=4)
    for x, y, a in ((6.8, 6.8, 0), (-6.8, -6.8, math.pi), (-6.8, 6.8, math.pi / 2), (6.8, -6.8, -math.pi / 2)): o = junta([cil(.055, 3.6, (0, 0, 1.8), mat=po, n=14), caja((.32, .26, .95), (-.02, -.05, 3.2), mat=ma[3], bisel=.03)] + [cil(.10, .05, (-.02, -.20, 3.2 + z), (math.pi / 2, 0, 0), Mat('l').pon(cc, .2), 20) for z, cc in ((.29, (.12, .01, .01)), (0, (.12, .07, .01)), (-.29, (.01, .08, .03)))]); o.location = (x, y, .14); o.rotation_euler = (0, .06, a)
    # vallas de cuarentena, sacos y alambre al norte y al occidente
    am = Mat('valla'); pv = am.pos(objeto=True); s_ = am.op('GREATER_THAN', am.op('FRACT', am.op('MULTIPLY', am.op('ADD', am.eje(pv, 0), am.eje(pv, 2)), 2.6)), .5); am.pon(am.mezcla(am.op('MULTIPLY', am.rampa(am.ruido(7, 8, .7, v=pv), .45, .7), .6), am.mezcla(s_, (.40, .38, .33), (.33, .030, .018)), (.05, .04, .03)), .55)
    saco = Mat('saco'); saco.relieve(saco.ruido(220, 2), .004, .7); saco.pon(saco.mezcla(saco.azar(), (.10, .080, .050), (.17, .14, .092)), .95); sm = molde(junta([rugosa(caja((.62, .34, .19), mat=saco.m, bisel=.085, seg=3), 2, .05, 4)]))
    def valla(x, y, a, letra=None):
        ob = [caja((2.1, .035, .26), (0, 0, z), mat=am.m, bisel=.008) for z in (.96, .56)] + [tubo([(sx * .85, sy * .30, 0), (sx * .85, 0, 1.12)], .022, po) for sx in (-1, 1) for sy in (-1, 1)]; o = junta(ob); o.location = (x, y, 0); o.rotation_euler = (0, 0, a)
    for x, y, a in ((-4.2, 14.4, .06), (-1.9, 14.8, -.05), (3.9, 14.3, .22), (-14.2, 3.6, 1.62), (-14.6, 1.2, 1.5), (-14.1, -3.9, 1.4), (13.6, -4.6, 1.3), (4.6, -15.8, 3.0), (2.2, -16.0, 3.2)): valla(x, y, a)
    for bx, by, a, n in ((-3.4, 16.4, 0, 9), (4.6, 16.6, 0, 5), (-16.5, 2.4, math.pi / 2, 8), (-16.4, -4.3, math.pi / 2, 4)):
        for z in range(5):
            for i in range(n - z // 2):
                t = (i - n / 2 + .5 * (z % 2)) * .60; copia(sm, (bx + math.cos(a) * t + r.gauss(0, .02), by + math.sin(a) * t + r.gauss(0, .02), .09 + .165 * z), (r.gauss(0, .05), r.gauss(0, .05), a + r.gauss(0, .06)), r.uniform(.95, 1.08))
    for bx, by, a, L in ((-3.4, 16.4, 0, 5.4), (-16.5, 2.4, math.pi / 2, 4.6)): # alambre en espiral
        pts = [(bx + math.cos(a) * (L * (i / 260 - .5)) - math.sin(a) * .26 * math.cos(i * .62), by + math.sin(a) * (L * (i / 260 - .5)) + math.cos(a) * .26 * math.cos(i * .62), 1.10 + .26 * math.sin(i * .62)) for i in range(261)]; tubo(pts, .006, po, res=4)
    cartel('CUARENTENA', 2.3, (.9, 14.15, 1.55), (0, 0, .05), Mat('c').pon((.42, .30, .02), .6), Mat('d').pon((.012, .012, .012), .6), .62); [tubo([(.9 + s * .9, 14.18, 0), (.9 + s * .9, 14.18, 1.8)], .025, po) for s in (-1, 1)]
    # carros: uno volcado contra el poste, patrulla con baliza, bus al fondo
    mk = mats_carro(); mo = [molde(carro(k, mk, t)) for k, t in (((.060, .010, .008), 'sedan'), ((.15, .15, .145), 'sedan'), ((.012, .022, .045), 'sedan'), ((.10, .085, .055), 'furgon'), ((.02, .022, .020), 'sedan'))]
    for i, x, y, a, inc in ((0, 3.4, 9.0, .9, 0), (4, -5.0, 20.5, 2.9, 0), (1, 9.2, -3.2, 1.35, 0), (3, -10.5, -4.6, -1.9, 0), (0, 4.9, -20, .1, 0), (1, -4.9, -11.5, 3.05, 0), (4, 21, 4.9, 1.6, 0), (3, 4.9, 24, .05, 0), (1, 24, -4.8, -1.55, 0), (2, -23, 4.8, 1.7, 0), (0, -26, -4.7, -1.5, 0), (4, -4.8, -27, 3.1, 0)): copia(mo[i], (x, y, 0), (0, 0, a))
    copia(mo[4], (12.6, 4.0, .88), (0, math.pi / 2, .5)) # de lado
    P_ = (-3.6, 11.0); copia(mo[1], (*P_, 0), (0, 0, 2.3)); ba = luz_mat('baliza', (1., 1., 1.), 1.); junta([caja((1.1, .28, .06), (0, 0, 0), mat=ma[3], bisel=.02), caja((.46, .22, .12), (-.27, 0, .08), mat=ba, bisel=.04), caja((.46, .22, .12), (.27, 0, .08), mat=ba, bisel=.04)]).location = (*P_, 1.46)
    papeles(420, 1.4, 34); escombro(an, 1300, 1, 32, (.01, .055)); sg = sangre_mat(); mancha(sg, 1.6, 6.2, .55, 5, .005); [mancha(sg, 1.6 + .32 * i, 6.6 + .22 * i, .16, 50 + i, .005, 2.8, .6) for i in range(7)]; mancha(sg, -4.4, 2.6, .4, 8, .005); mancha(sg, 5.6, -4.4, .5, 9, .005)
    bol = Mat('bolsa'); bol.relieve(bol.ruido(9, 6, .6, .6), .05, 1.); bol.pon((.012, .012, .014), .28); bm = molde(junta([rugosa(caja((.6, .5, .5), mat=bol.m, bisel=.2, seg=3), 2, .10, 2.5)]))
    for x, y in ((7.6, 9.2), (8.1, 9.7), (7.7, 10.1), (-7.6, 8.4), (-8.0, 7.8), (7.8, -9.4), (8.3, -8.8), (-8.2, -9.6), (-7.7, -10.2), (8.2, 9.4)): copia(bm, (x, y, .38), (r.gauss(0, .2), r.gauss(0, .2), r.uniform(0, 6)), r.uniform(.8, 1.3))
    ca = metal('caneca', (.06, .09, .07), .6, .5, True); [torno([(.0, .0), (.24, .0), (.27, .85), (.29, .87), (.29, .92), (.22, .98), (0, .99)], ca, 24, (x, y, .14)) for x, y in ((7.4, 13.2), (-7.5, 12.0), (-12, -7.4))]
    BRILLOS[:] = [(luz, 'A', 1.4), (na, 'A', 60.), (ba, 'B', 40.)]
    Ls += [sol((-.45, .60, -.62), (.42, .58, .95), .75, 2.), foco((9.5, 14, 2.4), (1., .5, .2), 40, .3), foco((-14, -11, 2.4), (.5, .8, 1.), 30, .3)]
    cielo((.050, .066, .10), .75); return {'A': Ls, 'B': [foco((P_[0], P_[1], 1.85), (1., 1., 1.), 1500, .10)]}
