"""Hospital: sala de urgencias abandonada. Tubos verdosos que fallan, camillas, cortinas y baldosas manchadas."""
from cosas import *
from ficha_hospital import *
SEMILLA = 29; BRILLOS = []; ALTO = 3.3; LX, LY = 13., 17.
def baldosa(nombre, a, b, paso, junta_, eje='z', mugre=.8, pel=0.):
    m = Mat(nombre); p = m.pos(); X, Y, Z = (m.eje(p, i) for i in range(3)); u_, v_ = (X, Y) if eje == 'z' else (X, Z) if eje == 'y' else (Y, Z); fu, fv = m.op('FRACT', m.op('MULTIPLY', u_, paso)), m.op('FRACT', m.op('MULTIPLY', v_, paso)); h = lambda t: m.op('ABSOLUTE', m.op('SUBTRACT', t, .5)); ju = m.rampa(m.op('MAXIMUM', h(fu), h(fv)), .478, .492); iu, iv = m.op('FLOOR', m.op('MULTIPLY', u_, paso)), m.op('FLOOR', m.op('MULTIPLY', v_, paso)); az = m.op('FRACT', m.op('MULTIPLY', m.op('SINE', m.op('ADD', m.op('MULTIPLY', iu, 12.98), m.op('MULTIPLY', iv, 78.23))), 43758.5)); aj = m.op('MODULO', m.op('ABSOLUTE', m.op('ADD', iu, iv)), 2.)
    g = m.ruido(1.1, 9, .7, .5); c = m.mezcla(m.op('GREATER_THAN', aj, .5), a, b); c = m.mezcla(m.op('MULTIPLY', az, .30), c, tuple(x * .55 for x in a)); c = m.mezcla(m.op('MULTIPLY', m.rampa(g, .45, .70), mugre), c, (.050, .042, .028)); c = m.mezcla(m.op('MULTIPLY', m.rampa(m.ruido(6, 8, .75), .5, .75), .5 * mugre), c, (.040, .034, .024)); c = m.mezcla(ju, c, junta_); r = m.mezcla(m.rampa(g, .42, .66), .16, .62); fal = m.op('GREATER_THAN', az, 1.01 - pel)
    if pel: c = m.mezcla(fal, c, (.11, .10, .085)); r = m.mezcla(fal, r, .95)
    m.relieve(m.op('ADD', m.op('MULTIPLY', m.op('MAXIMUM', ju, fal), -1.), m.op('MULTIPLY', az, .25)), .004, 1.); return m.pon(c, r, esp=.5)
def camilla(mats, sab, r, sucia=None, cabecera=True):
    cr, ne, col = mats; ob = [caja((.78, 1.95, .05), (0, 0, .62), mat=cr, bisel=.01), rugosa(caja((.74, 1.88, .13), (0, 0, .71), mat=col, bisel=.04, seg=3), 2, .02, 4)]
    for x in (-.36, .36):
        for y in (-.88, .88): ob += [tubo([(x, y, .12), (x, y * .97, .62)], .018, cr), torno([(.0, -.02), (.055, -.02), (.06, 0), (.055, .02), (0, .02)], ne, 14, (x, y, .06), (0, math.pi / 2, 0))]
        ob += [tubo([(x * 1.08, -.70, .78), (x * 1.08, -.70, .98), (x * 1.08, .35, .98), (x * 1.08, .35, .78)], .011, cr), tubo([(x * 1.08, -.18, .65), (x * 1.08, -.18, .98)], .009, cr)]
    ob += [tubo([(-.36, y, .35), (.36, y, .35)], .013, cr) for y in (-.86, .86)] + [tubo([(-.38, .97, .5), (-.38, 1.0, 1.05), (.38, 1.0, 1.05), (.38, .97, .5)], .016, cr)]
    if sab: ob += [rugosa(caja((.46, .34, .10), (0, .70, .82), (.1, 0, r.gauss(0, .2)), sab, .05, 3), 3, .05, 4), pano(sab, .92, 1.25, r, (0, -.25, .795))]
    if sucia: ob.append(pano(sucia, .5, .6, r, (.05, -.05, .815)))
    return junta(ob)
def pano(mat, w, l, r, loc):
    n = 28; s = r.uniform(0, 9); V = []
    for j in range(n):
        for i in range(n):
            x, y = (i / (n - 1) - .5) * w * 1.25, (j / (n - 1) - .5) * l; e = max(0, abs(x) - .39); z = .035 * noise.noise(Vector((x * 5 + s, y * 4, 1))) + .018 * noise.noise(Vector((x * 14 + s, y * 11, 2))) - 1.25 * e; V.append((x if e == 0 else math.copysign(.39 + e * .25, x), y + .04 * noise.noise(Vector((x * 3, y * 3 + s, 4))), z))
    o = malla('pano', V, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)], mat, True); o.location = loc; return o
def cortina(mat, a, b, r, z1=2.35, z0=.35, abre=1.):
    n = 160; a, b = Vector((*a, 0)), Vector((*b, 0)); d = b - a; L = d.length; t = Vector((-d.y, d.x, 0)) / L; s = r.uniform(0, 9); V = []; K = 9
    for i in range(n):
        u_ = i / (n - 1)
        for k in range(K): w = k / (K - 1); p = a + d * u_ * abre + t * (.055 + .03 * w) * math.sin(u_ * L * 21 + .8 * math.sin(u_ * 9 + s) + .4 * w); V.append((p.x, p.y, z1 + (z0 - z1) * w + .03 * math.sin(u_ * L * 7 + s) * w))
    return malla('cort', V, [(i * K + k, (i + 1) * K + k, (i + 1) * K + k + 1, i * K + k + 1) for i in range(n - 1) for k in range(K - 1)], mat, True)
def armar():
    r = random.Random(31); pi = baldosa('piso', (.23, .25, .225), (.12, .16, .145), 1.65, (.035, .032, .025), 'z', .85, .02); paY = baldosa('muroy', (.25, .29, .255), (.25, .29, .255), 6.2, (.07, .065, .05), 'y', .75, .05); paX = baldosa('murox', (.25, .29, .255), (.25, .29, .255), 6.2, (.07, .065, .05), 'x', .75, .05); al = pintura('muroa', (.24, .27, .225), (.27, .26, .235), .7, .7, .9); fr = Mat('franja').pon((.020, .10, .085), .5); ne = Mat('ne').pon((.003, .003, .003), .9); cr = metal('cromo', (.34, .34, .33), .4, .3); go = Mat('goma').pon((.02, .02, .02), .8); col = Mat('colchon'); col.pon(col.mezcla(col.ruido(5, 7), (.02, .035, .045), (.045, .07, .08)), .5)
    caja((2 * LX, 2 * LY, .2), (0, 0, -.1), mat=pi, bisel=0)
    def muro(a, b, mat, z=1.45): # zócalo de baldosa, franja y pintura
        x, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; w = max(.2, abs(b[0] - a[0])); d = max(.2, abs(b[1] - a[1])); caja((w, d, z), (x, y, z / 2), mat=mat, bisel=0); caja((w + .012 * (w < .3), d + .012 * (d < .3), .10), (x, y, z + .05), mat=fr, bisel=0); caja((w, d, ALTO - z - .1), (x, y, (ALTO + z + .1) / 2), mat=al, bisel=0); caja((w + .03 * (w < .3), d + .03 * (d < .3), .12), (x, y, .06), mat=ne, bisel=.005)
    for s in (-1, 1):
        muro((-LX, s * LY), (-1.5, s * LY), paY); muro((1.5, s * LY), (LX, s * LY), paY); caja((3., .2, ALTO - 2.5), (0, s * LY, (ALTO + 2.5) / 2), mat=al, bisel=0); muro((s * LX, -LY), (s * LX, 2.), paX); muro((s * LX, 4.6), (s * LX, LY), paX); caja((.2, 2.6, ALTO - 2.4), (s * LX, 3.3, (ALTO + 2.4) / 2), mat=al, bisel=0)
        # pasillos que siguen a oscuras
        for q in (-1, 1): caja((.2, 12, ALTO), (q * 1.6, s * (LY + 6), ALTO / 2), mat=paX, bisel=0); caja((9, .2, ALTO), (s * (LX + 4.5), 3.3 + q * 1.4, ALTO / 2), mat=paY, bisel=0)
        caja((3.2, 12, .2), (0, s * (LY + 6), -.1), mat=pi, bisel=0); caja((9, 2.8, .2), (s * (LX + 4.5), 3.3, -.1), mat=pi, bisel=0); caja((3.4, 12, .2), (0, s * (LY + 6), ALTO - .4), mat=al, bisel=0); caja((9, 3, .2), (s * (LX + 4.5), 3.3, ALTO - .4), mat=al, bisel=0); caja((3.4, .2, ALTO), (0, s * (LY + 12), ALTO / 2), mat=ne, bisel=0); caja((.2, 3, ALTO), (s * (LX + 9), 3.3, ALTO / 2), mat=ne, bisel=0)
    # cielo falso con láminas caídas
    lam = concreto('lamina', (.30, .30, .26), .95, 0, 1.4); hu = concreto('hueco', (.055, .053, .05), .6); caja((2 * LX, 2 * LY, .1), (0, 0, ALTO + .75), mat=hu, bisel=0); [caja((.1, 2 * LY, .8), (s * LX, 0, ALTO + .35), mat=hu, bisel=0) for s in (-1, 1)]; [caja((2 * LX, .1, .8), (0, s * LY, ALTO + .35), mat=hu, bisel=0) for s in (-1, 1)]
    tb = luz_mat('tubo', (.72, 1., .80), 1.); tf = luz_mat('tubofijo', (.72, 1., .80), 1.); apa = Mat('apagado').pon((.20, .20, .19), .4); bl = Mat('caja').pon((.25, .26, .24), .5); W_, D_ = 1.2, 1.2; ob = []; luA, luB = [], []; fijos = {(-4, 5), (4, -5), (6, 5), (-6, -8)}; malos = {(0, 3), (2, -3), (-6, -1), (4, 11), (-2, 10), (-2, -11)}
    for i in range(-10, 11):
        for j in range(-14, 15):
            x, y = i * W_ + .0, j * D_
            if abs(x) > LX or abs(y) > LY: continue
            if i % 2 == 0 and j % 4 in (1, 3) and (j - 1) % 4 == (0 if (i // 2) % 2 == 0 else 2) or (i, j) in fijos | malos:
                m_ = tf if (i, j) in fijos else tb if (i, j) in malos else apa; dx = r.gauss(0, .01); ob += [caja((W_ - .04, D_ - .04, .10), (x, y, ALTO + .06), mat=bl, bisel=.005)] + [cil(.018, 1.05, (x + q * .28, y, ALTO - .005), (math.pi / 2, 0, 0), m_, 10) for q in (-1, 0, 1)]
                if m_ is not apa: (luA if m_ is tf else luB).append(rect((x, y, ALTO - .03), (0, 0, -1), (.72, 1., .80), 62 if m_ is tf else 85, (.9, .9)))
                continue
            if r.random() < .075: # lámina que cuelga o ya cayó
                if r.random() < .5: ob.append(caja((W_ - .03, D_ - .03, .02), (x + .25, y, ALTO - .42), (0, 1.05 + r.gauss(0, .15), 0), lam, .003))
                elif math.hypot(x, y) > 2.5: ob.append(caja((W_ - .1, D_ - .1, .02), (x, y, .03), (r.gauss(0, .02), r.gauss(0, .03), r.uniform(0, 3)), lam, .003))
                continue
            ob.append(caja((W_ - .02, D_ - .02, .02), (x, y, ALTO + .015 + r.gauss(0, .003)), (r.gauss(0, .004), r.gauss(0, .004), 0), lam, .002))
    ob += [caja((.028, 2 * LY, .03), (i * W_ - W_ / 2, 0, ALTO), mat=bl, bisel=0) for i in range(-10, 12)] + [caja((2 * LX, .028, .03), (0, j * D_ - D_ / 2, ALTO), mat=bl, bisel=0) for j in range(-14, 16)]; junta(ob)
    for x, y in ((1.3, 6.4), (1.6, 6.2), (-5.1, -2.2), (3.4, -7.1), (3.7, -7.3), (-2.0, 11.6)): tubo([(x, y, ALTO + .7), (x + .05, y, ALTO - .3), (x + r.gauss(0, .15), y + .1, ALTO - r.uniform(.7, 1.3))], .008, ne)
    # columnas
    for x in (-5.6, 5.6):
        for y in (-9.4, 0.6, 10.2): muro((x - .28, y - .28), (x + .28, y + .28), paX if False else paY)
    # cubículos con cortinas a los lados
    te = Mat('tela'); g = te.ruido(2.2, 8, .7); p = te.eje(te.pos(), 2); te.pon(te.mezcla(te.op('MULTIPLY', te.rampa(te.op('MULTIPLY_ADD', g, .8, p), .55, 1.35, True), .75), te.mezcla(te.rampa(g, .35, .7), (.10, .16, .13), (.21, .29, .24)), (.045, .035, .022)), .9); te.b.inputs['Transmission Weight'].default_value = 0; te.b.inputs['Subsurface Weight'].default_value = .0
    sa = Mat('sabana'); g = sa.ruido(3, 8, .7); sa.pon(sa.mezcla(sa.rampa(g, .42, .62), (.33, .33, .28), (.15, .125, .080)), .9); ss = Mat('sabanas'); g = ss.ruido(6, 8, .7, .4); ss.pon(ss.mezcla(ss.rampa(g, .40, .52), (.050, .006, .005), (.24, .20, .15)), .8); mats = (cr, go, col); mo = [molde(camilla(mats, sa, r, ss)), molde(camilla(mats, sa, r)), molde(camilla(mats, None, r)), molde(camilla(mats, sa, r, ss))]
    for s in (-1, 1):
        for k, y in enumerate((-14.4, -11.2, -8.0, -4.8, -1.6, 7.2, 10.4, 13.6)):
            tubo([(s * LX, y + 1.55, 2.42), (s * 8.4, y + 1.55, 2.42), (s * 8.4, y - 1.55, 2.42)], .014, cr, res=8); cortina(te.m, (s * (LX - .1), y + 1.55), (s * 8.5, y + 1.55), r, abre=r.uniform(.55, 1.)) if r.random() < .85 else 0
            if r.random() < .55: cortina(te.m, (s * 8.4, y + 1.5), (s * 8.4, y - 1.5), r, abre=r.uniform(.3, .75))
            copia(mo[r.randrange(4)], (s * (LX - 1.35) + r.gauss(0, .1), y + r.gauss(0, .12), 0), (0, 0, -s * math.pi / 2 + r.gauss(0, .12))) if r.random() < .85 else 0
            if r.random() < .8: # suero
                X, Y = s * (LX - .9), y - .95; junta([tubo([(X, Y, .05), (X, Y, 2.0)], .012, cr), tubo([(X - .13, Y, 1.93), (X - .13, Y, 2.0), (X + .13, Y, 2.0), (X + .13, Y, 1.93)], .006, cr)] + [tubo([(X, Y, .10), (X + .28 * math.cos(q), Y + .28 * math.sin(q), .04)], .012, cr) for q in [6.283 * e / 5 for e in range(5)]] + [caja((.12, .035, .22), (X - .13, Y, 1.80), mat=Mat('suero').pon((.28, .26, .18), .15), bisel=.03)])
            mu = junta([caja((.48, .45, .78), (0, 0, .45), mat=bl, bisel=.015)] + [caja((.42, .02, .20), (0, -.235, .22 + .235 * q), mat=bl, bisel=.01) for q in range(3)] + [caja((.14, .03, .018), (0, -.255, .27 + .235 * q), mat=cr, bisel=.004) for q in range(3)]); mu.location = (s * (LX - .4), y + 1.05, 0); mu.rotation_euler = (0, 0, s * math.pi / 2 * -1)
    # en la mitad: camillas atravesadas, silla de ruedas, sillas de espera, recepción
    copia(mo[0], (-2.7, 5.6, 0), (0, 0, .5)); copia(mo[3], (3.6, 9.0, 0), (0, 0, -1.1)); copia(mo[2], (-3.1, -7.2, .40), (0, math.pi / 2, 1.)); copia(mo[1], (4.4, -4.4, 0), (0, 0, 2.7))
    def ruedas(x, y, a):
        ob = [caja((.44, .42, .04), (0, 0, .50), mat=go, bisel=.01), caja((.44, .04, .46), (0, .23, .76), (-.1, 0, 0), go, .01)]
        for s in (-1, 1): ob += [tubo([(s * .28, .10 + .30 * math.cos(q), .31 + .30 * math.sin(q)) for q in [6.283 * e / 28 for e in range(28)]], .014, go, cierra=True)] + [tubo([(s * .28, .10, .31), (s * .28, .10 + .30 * math.cos(q), .31 + .30 * math.sin(q))], .003, cr, res=4) for q in [6.283 * e / 12 for e in range(12)]] + [tubo([(s * .24, .24, .45), (s * .24, .28, 1.0), (s * .24, .40, 1.02)], .012, cr), tubo([(s * .24, .24, .72), (s * .24, -.16, .72), (s * .24, -.20, .45), (s * .22, -.42, .16)], .012, cr), caja((.14, .16, .015), (s * .12, -.46, .14), (.2, 0, 0), go, .004), torno([(0, -.015), (.08, -.015), (.08, .015), (0, .015)], go, 14, (s * .24, -.28, .08), (0, math.pi / 2, 0))]
        o = junta(ob); o.location = (x, y, 0); o.rotation_euler = (0, 0, a)
    ruedas(1.7, 5.2, .5); ruedas(-4.6, -3.4, 2.4)
    si = Mat('silla').pon((.035, .075, .085), .4)
    for x, y, a, caida in ((-7.0, 3.3, math.pi / 2, 0), (6.9, 4.4, -math.pi / 2, 0), (2.6, -11.8, 3.0, 1)):
        ob = []
        for i in range(4): ob += [rugosa(caja((.46, .44, .035), (i * .54 - .8, 0, .44), (.05, 0, 0), si, .015), 2, .01, 3), rugosa(caja((.46, .035, .46), (i * .54 - .8, .25, .74), (-.18, 0, 0), si, .015), 2, .01, 3)]
        ob += [caja((2.2, .05, .05), (0, .05, .38), mat=cr, bisel=.01)] + [tubo([(s * .8, -.2, .02), (s * .8, .05, .38), (s * .8, .28, .02)], .018, cr) for s in (-1, 1)]; o = junta(ob); o.location = (x, y, .5 if caida else 0); o.rotation_euler = (1.5 if caida else 0, 0, a)
    mad = madera('mostrador', (.13, .085, .05), .5); junta([caja((4.6, .75, 1.08), (-4.6, 14.6, .54), mat=paY, bisel=.02), caja((4.8, .95, .06), (-4.6, 14.6, 1.12), mat=mad, bisel=.015), caja((.45, .30, .38), (-5.4, 14.6, 1.36), (0, 0, .3), ne, .03), caja((.36, .26, .25), (-3.7, 14.7, 1.28), (0, .1, -.4), bl, .02)])
    ro = luz_mat('urg', (1., .07, .04), 1.); ve = luz_mat('sal', (.10, 1., .35), 1.); blk = Mat('letra').pon((.40, .40, .36), .5); cartel('URGENCIAS', 2.5, (0, LY - .16, 2.82), (0, 0, 0), ro, blk, .42); cartel('SALIDA', 1.0, (0, -LY + .16, 2.78), (0, 0, math.pi), ve, Mat('l2').pon((.002, .01, .004), .6), .32); cartel('PEDIATRÍA', 1.7, (LX - .16, 3.3, 2.65), (0, 0, -math.pi / 2), Mat('azc').pon((.02, .05, .10), .5), blk, .30); cartel('RAYOS X', 1.7, (-LX + .16, 3.3, 2.65), (0, 0, math.pi / 2), Mat('azc2').pon((.02, .05, .10), .5), blk, .30)
    # sangre arrastrada, papeles, escombro, agua
    sg = sangre_mat(); mancha(sg, .9, 6.6, .55, 3, .004); [mancha(sg, .9 - .10 * i, 6.9 + .55 * i, .20, 60 + i, .004, 2.7, 1.75) for i in range(17)]; mancha(sg, -3.0, -5.7, .6, 12, .004); mancha(sg, 5.0, -3.1, .45, 14, .004); [mancha(sg, 5.2 + .25 * i, -3.0 + .12 * i, .12, 90 + i, .004, 2.2, .5) for i in range(8)]
    ag = Mat('agua'); ag.pon((.010, .011, .009), .02, esp=.6); [mancha(ag.m, x, y, q, i + 70, .003, 1.4, i) for i, (x, y, q) in enumerate(((2.2, 3.2, .8), (-2.0, -3.6, 1.0), (.6, -9.6, 1.1), (-1.6, 9.2, .9), (6.7, 7.8, .7)))]
    papeles(260, 1.2, 15.5, semilla=5); escombro(lam, 1500, .9, 16, (.01, .06), donde=lambda x, y: abs(x) < LX - .2 and abs(y) < LY - .2)
    BRILLOS[:] = [(tf, 'A', 9.), (tb, 'B', 13.), (ro, 'A', 3.2), (ve, 'A', 3.2)]
    A = luA + [foco((0, LY - .6, 2.7), (1., .07, .04), 16, .3), foco((0, -LY + .6, 2.7), (.10, 1., .35), 12, .3), rect((0, 0, ALTO + .5), (0, 0, -1), (.5, .75, .62), 14, (16, 22)), foco((0, LY + 9, 2.2), (.5, .8, .7), 10, .2), foco((-LX - 6, 3.3, 2.2), (1., .4, .2), 9, .2)]
    cielo((.02, .03, .025), .10); return {'A': A, 'B': luB}
