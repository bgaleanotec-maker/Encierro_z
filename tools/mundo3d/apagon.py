"""Apagón: parqueadero de sótano a oscuras. Solo queda una luz de emergencia y la linterna, que falla."""
from cosas import *
from ficha_apagon import *
SEMILLA = 11; BRILLOS = []; ALTO = 2.9
def armar():
    r = random.Random(8); mp = concreto('piso', (.17, .165, .155), .75, .85, .9); mt = concreto('techo', (.20, .19, .18), .6, 0, .8); mc = pintura('columna', (.42, .40, .34), (.26, .25, .23), .6, .6, .7); am = pintura('amarillo', (.50, .30, .03), (.25, .24, .22), .75, .6, .7); muro = pintura('muro', (.23, .24, .23), (.20, .19, .18), .7, .7, .9, 1.0)
    L = 27.; caja((2 * L, 2 * L, .3), (0, 0, -.15), mat=mp, bisel=0); caja((2 * L, 2 * L, .3), (0, 0, ALTO + .15), mat=mt, bisel=0)
    for s in (-1, 1): caja((2 * L, .3, ALTO), (0, s * L, ALTO / 2), mat=muro, bisel=0); caja((.3, 2 * L, ALTO), (s * L, 0, ALTO / 2), mat=muro, bisel=0)
    nq = Mat('negro').pon((.02, .02, .02), .7); bl = pintura('linea', (.42, .40, .34), (.17, .165, .155), .95, .7, .6)
    XS, YS = [-21, -12.6, -4.2, 4.2, 12.6, 21], [-20.5, -12.3, -4.1, 4.1, 12.3, 20.5]
    for x in XS:
        for y in YS:
            junta([caja((.55, .55, ALTO), (x, y, ALTO / 2), mat=mc, bisel=.03), caja((.565, .565, .55), (x, y, .75), mat=am, bisel=.03), caja((.57, .57, .12), (x, y, .62), mat=nq, bisel=.03), caja((.57, .57, .12), (x, y, .88), mat=nq, bisel=.03)])
    for x in XS: caja((.40, 2 * L, .45), (x, 0, ALTO - .22), mat=mt, bisel=.02)
    for y in YS: caja((2 * L, .35, .38), (0, y, ALTO - .19), mat=mt, bisel=.02)
    # tubería y ductos
    tu = metal('tubo', (.30, .06, .04), .5, .5, True); ga = metal('ducto', (.30, .31, .32), .4, .45)
    for x, k in ((-6.4, tu), (-6.65, ga), (7.3, tu), (15.5, ga)): tubo([(x, -L, ALTO - .55), (x, L, ALTO - .55)], .055, k, res=10)
    junta([caja((.8, 10, .36), (6.2, -18 + 10.1 * i, ALTO - .72), mat=ga, bisel=.01) for i in range(4)] + [caja((.86, .06, .48), (6.2, -23 + 5.05 * i, ALTO - .72), mat=ga, bisel=.005) for i in range(9)])
    for i in range(7): y = -22 + 7 * i; tubo([(-L, y, ALTO - .42), (L, y, ALTO - .42)], .03, tu, res=8)
    # carros en las bahías de los lados
    mk = mats_carro(); col = [(.055, .010, .008), (.05, .055, .06), (.14, .14, .135), (.012, .020, .040), (.018, .020, .018), (.10, .075, .040)]; mo = [molde(carro(c, mk, 'furgon' if i == 5 else 'sedan')) for i, c in enumerate(col)]
    for s in (-1, 1):
        for i in range(-9, 10):
            x, y = s * 9.6, i * 2.75
            if abs(y) < 23 and all(abs(y - q) > .5 for q in YS): caja((4.6, .10, .006), (x, y + 1.37, .003), mat=bl, bisel=0)
        for y in (-19.5, -16.4, -10.6, -7.9, -1.4, 1.5, 6.2, 9.0, 15.1, 18.0):
            if r.random() < .22: continue
            copia(r.choice(mo), (s * (9.8 + r.gauss(0, .15)), y + r.gauss(0, .1), 0), (0, 0, s * math.pi / 2 * (1 if r.random() < .8 else -1) + r.gauss(0, .04)))
    for y in (-17, -8, 0, 7.5, 16): copia(r.choice(mo), (17.6, y, 0), (0, 0, math.pi / 2)); copia(r.choice(mo), (-17.5, y + 2.6, 0), (0, 0, -math.pi / 2))
    copia(mo[1], (1.6, 18.2, 0), (0, 0, 2.45)); copia(mo[5], (-2.3, -17.0, 0), (0, 0, .5)) # atravesados
    # charcos, papeles, escombro, sangre
    ag = Mat('agua'); ag.pon((.010, .010, .009), .02, esp=.6)
    for i, (x, y, q) in enumerate(((1.5, 6.4, 1.1), (-2.4, 9.8, .8), (-1.2, -7, 1.3), (5.8, -2.2, .8), (-5.6, 3.4, .9), (.8, 13, 1.4), (3.2, -12.5, .9))): mancha(ag.m, x, y, q, i + 3, .003, 1.4, i)
    sg = sangre_mat(); mancha(sg, -1.5, 5.0, .42, 21); [mancha(sg, -1.5 + .16 * i, 5.4 + .42 * i, .17, 30 + i, .004, 2.6, 1.2) for i in range(9)]; mancha(sg, 3.9, -5.2, .5, 41)
    papeles(150, 1.2, 22); escombro(mt, 1500, 1, 24)
    cn = Mat('cono').pon((.40, .075, .015), .6); bk = Mat('b').pon((.42, .41, .38), .6)
    for x, y, t in ((-1.9, 7.6, 0), (2.6, 8.0, 1), (2.9, -8.1, 0), (-3.0, -6.0, 0)): o = junta([caja((.36, .36, .03), (0, 0, .015), mat=cn, bisel=.01), cil(.135, .62, (0, 0, .33), mat=cn, r2=.03), cil(.103, .12, (0, 0, .36), mat=bk, r2=.078)]); o.location = (x, y, .13 if t else 0); o.rotation_euler = (1.45 if t else 0, 0, r.uniform(0, 6))
    # rampa de salida al norte con cortina a medio cerrar y luz de calle
    ne = Mat('hueco').pon((.002, .002, .002), .9); cort = metal('cortina', (.22, .22, .21), .7, .5); caja((5.2, .1, 2.5), (0, L - .18, 1.25), mat=ne, bisel=0); junta([caja((5.0, .06, .09), (0, L - .26, 2.45 - i * .10), (.25, 0, 0), cort, .01) for i in range(13)])
    # avisos y luces: emergencia roja, salida verde y un tubo que falla
    ro = luz_mat('emergencia', (1., .06, .03), 1.); ve = luz_mat('salida', (.10, 1., .35), 1.); tb = luz_mat('tubo', (.80, .95, 1.), 1.); blk = Mat('caj').pon((.05, .05, .05), .5)
    cartel('SALIDA', 1.0, (3.6, L - .45, 2.35), (0, 0, 0), ve, Mat('l').pon((.002, .01, .004), .6), .32)
    cartel('SÓTANO 2', 1.9, (-4.2, 3.80, 1.75), (0, 0, 0), Mat('az').pon((.02, .045, .10), .5), bk, .42)
    for x, y in ((-4.2, 12.0), (12.6, -4.4), (-12.6, -12.6)): junta([cil(.075, .10, (x, y - .32, 2.15), (math.pi / 2, 0, 0), ro, 20), cil(.095, .05, (x, y - .29, 2.15), (math.pi / 2, 0, 0), blk, 20)])
    tubos = [(0, 8.2), (0, -8.2), (-8.4, 0), (8.4, 16.4)]
    for x, y in tubos: o = junta([caja((1.3, .16, .06), (0, 0, .05), mat=blk, bisel=.01), cil(.016, 1.2, (0, -.045, 0), (0, math.pi / 2, 0), tb, 12), cil(.016, 1.2, (0, .045, 0), (0, math.pi / 2, 0), tb, 12)]); o.location = (x, y, 2.38); o.rotation_euler = (0, .10 if y > 0 else 0, .4 if x else 0)
    BRILLOS[:] = [(ro, 'A', 30.), (ve, 'A', 5.), (tb, 'B', 26.)]
    A = [foco((-4.2, 11.6, 2.15), (1., .05, .02), 34, .05), foco((12.6, -4.85, 2.15), (1., .05, .02), 30, .05), foco((-12.6, -13.0, 2.15), (1., .05, .02), 30, .05), foco((3.6, L - .8, 2.2), (.10, 1., .35), 16, .2), rect((0, L - .6, .75), (0, -1, -.05), (.45, .62, 1.), 150, (4.6, 1.0)), rect((0, 0, ALTO - .5), (0, 0, -1), (.35, .48, .70), 10, (18, 18))]
    Bq = [rect((x, y, 2.33), (0, 0, -1), (.80, .95, 1.), 46, (1.2, .12)) for x, y in tubos]
    cielo((.02, .025, .03), .10); return {'A': A, 'B': Bq}
