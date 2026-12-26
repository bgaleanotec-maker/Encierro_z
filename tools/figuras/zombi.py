"""Zombis del juego: cuerpo humano real (cuerpo.py), ropa que cae con física de tela y piel, sangre y mugre por código.
Se arma en Blender (bpy). Lo usan ver.py (vista rápida), hornear.py (texturas) y fotos.py (imágenes de respaldo)."""
import sys, os; A = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [A, A + '/../mundo3d']
from base import *
import cuerpo as C
ALTO = 1.78
G = lambda n, k: ('macrodetails/' + n, k)
CARA = 'expression/units/caucasian/'
def lados(n, k): return [(n.replace('*', 'l'), k), (n.replace('*', 'r'), k)]
# ---------------------------------------------------------------- quiénes son
TIPOS = {
 'caminante': dict(formas=[G('caucasian-male-old', .45), G('caucasian-male-young', .55), G('universal-male-old-averagemuscle-minweight', .65), G('universal-male-young-averagemuscle-averageweight', .2),
     *lados('cheek/*-cheek-volume-decr', 1.), *lados('cheek/*-cheek-inner-decr', .7), *lados('cheek/*-cheek-bones-incr', .8), *lados('eyes/*-eye-bag-incr', .8), *lados('eyes/*-eye-push1-in', .6), ('forehead/forehead-temple-decr', .8), ('head/head-fat-decr', .8), ('neck/neck-scale-horiz-decr', .3),
     (CARA + 'mouth-open', .45), (CARA + 'mouth-upward-retraction', .95), (CARA + 'mouth-depression-retraction', .8), (CARA + 'mouth-parling', .5), (CARA + 'eyebrows-left-down', .6), (CARA + 'eyebrows-right-down', .8), (CARA + 'nose-left-elevation', .6), (CARA + 'eye-left-opened-up', .9), (CARA + 'eye-right-opened-up', .35)], semilla=3),
 'vieja': dict(formas=[G('caucasian-female-old', .8), G('caucasian-female-young', .2), G('universal-female-old-averagemuscle-minweight', .7), *lados('cheek/*-cheek-volume-decr', .9), *lados('eyes/*-eye-bag-incr', 1.), ('head/head-fat-decr', .6), ('nose/nose-hump-incr', .5), ('chin/chin-prominent-incr', .4),
     (CARA + 'mouth-open', .7), (CARA + 'mouth-depression', .5), (CARA + 'eyebrows-left-inner-up', .5), (CARA + 'eyebrows-right-down', .7), (CARA + 'eye-right-opened-up', .6)], semilla=8),
 'bruto': dict(formas=[G('african-male-young', .7), G('caucasian-male-old', .3), G('universal-male-young-maxmuscle-maxweight', .8), G('universal-male-old-averagemuscle-maxweight', .2), ('head/head-square', .5), ('chin/chin-width-incr', .7), ('neck/neck-scale-horiz-incr', .6), ('forehead/forehead-nubian-incr', .4),
     (CARA + 'mouth-open', .5), (CARA + 'mouth-upward-retraction', .6), (CARA + 'eyebrows-left-down', 1.), (CARA + 'eyebrows-right-down', 1.)], semilla=5),
 # quemado: sin pelo ni labios, media cabeza en carne viva, nariz comida
 'quemado': dict(formas=[G('caucasian-male-young', .8), G('caucasian-male-old', .2), G('universal-male-young-averagemuscle-minweight', .7), ('head/head-fat-decr', 1.), ('head/head-rectangular', .5), *lados('cheek/*-cheek-volume-decr', 1.), *lados('cheek/*-cheek-inner-decr', 1.), *lados('cheek/*-cheek-bones-incr', .6), *lados('eyes/*-eye-push1-in', .8), *lados('eyes/*-eye-bag-incr', .5),
     *lados('ears/*-ear-scale-decr', .9), ('nose/nose-point-up', .8), ('nose/nose-volume-decr', 1.), ('nose/nose-scale-depth-decr', .8), ('mouth/mouth-upperlip-height-decr', 1.), ('mouth/mouth-lowerlip-height-decr', 1.), ('chin/chin-width-decr', .6), ('eyebrows/eyebrows-trans-down', .6),
     (CARA + 'mouth-open', .75), (CARA + 'mouth-upward-retraction', 1.), (CARA + 'mouth-depression-retraction', 1.), (CARA + 'mouth-parling', .8), (CARA + 'eye-left-opened-up', 1.), (CARA + 'eye-right-opened-up', .7)], semilla=12),
}
def garra(s):
    """Dedos torcidos, cada uno distinto. s: 1 izquierda, -1 derecha."""
    l = 'l' if s > 0 else 'r'; g = {}; r = random.Random(4 if s > 0 else 9)
    for i, d in enumerate(('index', 'middle', 'ring', 'pinky')):
        for k, a in ((1, .25), (2, .75), (3, .55)): g[f'{d}_0{k}_{l}'] = ((.25, 1, s * .9), s * (a + r.uniform(-.22, .28) + (.12 * i if k == 1 else 0)) * -1)
    g[f'thumb_02_{l}'] = ((1, .3, 0), -.35); g[f'hand_{l}'] = ((0, 1, 0), -s * .15); return g
def persona(tipo, cabeza=None):
    """Devuelve la malla en metros ya con la boca abierta y las manos torcidas."""
    t = TIPOS[tipo]; V, f, g = C.formar(t['formas'])
    if cabeza and cabeza != tipo: # la cabeza de otra persona, fundida en el cuello
        B, _, _ = C.formar(TIPOS[cabeza]['formas']); w = C.pesos18(V); k = w[:, C.ORDEN.index('cabeza')] + w[:, C.ORDEN.index('quijada')] + .35 * w[:, C.ORDEN.index('cuello')]; B += C.cubo(V, 'joint-head') - C.cubo(B, 'joint-head'); V = V + (B - V) * k[:, None]
    V = C.posar(V, {**garra(1), **garra(-1)}); q = C.pesos('default')['jaw']
    a = np.array(q).reshape(-1, 2); w = np.zeros(len(V)); w[a[:, 0].astype(int)] = a[:, 1]; w[C.grupo('helper-lower-teeth')] = 1; w[C.grupo('helper-tongue')] = 1; o = C.cubo(V, 'joint-mouth'); R_ = C.rot((1, 0, 0), .20); V = V + ((V - o) @ R_.T + o - V) * w[:, None]
    V[C.grupo('helper-upper-teeth')] += (0, -.045, .055); V[C.grupo('helper-lower-teeth')] += (0, .035, .045); V[C.grupo('helper-tongue')] += (0, -.05, -.06); M = C.mundo(V); e = ALTO / M[C.grupo('body')][:, 2].max(); return M * e, f, g, C.pesos18(V), {k: v * e for k, v in C.huesos(M).items()}
# ---------------------------------------------------------------- materiales
def salpica(m, focos, e=1., v=None):
    """Sangre: 0..1 alrededor de unos puntos, con bordes rotos y chorreada hacia abajo. focos: (x, y, z, radio)."""
    v = v or m.pos(); tot = None; n = m.ruido(16 * e, 8, .7, .5, v); n2 = m.ruido(5 * e, 5, .6, .3, v); ch = m.ruido(1., 5, .6, v=_escala(m, v, (46, 46, 5)))
    for x, y, z, r in focos:
        d = m.nodo('ShaderNodeVectorMath', operation='SUBTRACT'); m.L.new(v, d.inputs[0]); d.inputs[1].default_value = (x, y, z); s = _escala(m, d.outputs[0], (1, 1, .72)); l = m.nodo('ShaderNodeVectorMath', operation='LENGTH'); m.L.new(s, l.inputs[0])
        k = m.op('SUBTRACT', 1.35, m.op('DIVIDE', l.outputs['Value'], r)); tot = k if tot is None else m.op('MAXIMUM', tot, k)
    k = m.op('ADD', tot, m.op('ADD', m.op('MULTIPLY', m.op('SUBTRACT', n2, .5), 1.9), m.op('ADD', m.op('MULTIPLY', m.op('SUBTRACT', n, .5), 1.7), m.op('MULTIPLY', m.op('SUBTRACT', ch, .5), 1.1))))
    return m.rampa(k, .44, .74)
def _escala(m, v, e): n = m.nodo('ShaderNodeVectorMath', operation='MULTIPLY'); m.L.new(v, n.inputs[0]); n.inputs[1].default_value = e; return n.outputs[0]
SANGRE, SECA = (.085, .0045, .004), (.032, .006, .0045)
def _sangre(m, c, r, k, seco=.5):
    s = m.mezcla(m.rampa(m.ruido(11, 7, .68), .30 + .25 * seco, .62 + .25 * seco), SECA, SANGRE); return m.mezcla(k, c, s), m.mezcla(k, r, m.op('MULTIPLY_ADD', m.ruido(22, 5), .45, .12))
def oclu(m, d): n = m.nodo('ShaderNodeAmbientOcclusion', samples=8); n.inputs['Distance'].default_value = d; return n.outputs['AO']
def piel(focos, tono=(.30, .27, .19), zonas=None):
    """Piel muerta: base verdosa, manchas moradas, mugre en los pliegues, costras y poro. Los atributos de la malla dicen labios, ojeras, uñas y carne viva."""
    m = Mat('piel'); g = m.ruido(5, 8, .65, .4); f = m.ruido(38, 7, .7); at = lambda n: m.nodo('ShaderNodeAttribute', attribute_name=n).outputs['Fac']; t = lambda *k: tuple(x * y for x, y in zip(tono, k))
    c = m.mezcla(m.rampa(g, .30, .70), t(.52, .50, .50), t(1.1, 1.05, 1.)); c = m.mezcla(m.op('MULTIPLY', m.rampa(m.ruido(13, 6, .7, .6), .42, .72), .6), c, t(.95, .62, .50))
    mor = m.rampa(m.ruido(4.2, 7, .66, .9, _escala(m, m.pos(), (1, 1, .8))), .46, .66); c = m.mezcla(m.op('MULTIPLY', mor, .85), c, (.066, .026, .036)); c = m.mezcla(m.op('MULTIPLY', m.rampa(m.ruido(7, 7, .68, .3, _escala(m, m.pos(), (1.1, 1, 1))), .54, .72), .6), c, (.075, .082, .030))
    ve = m.op('ABSOLUTE', m.op('SUBTRACT', m.ruido(9, 3, .45, 2.2), .5)); ve = m.op('MULTIPLY', m.rampa(ve, .0, .030, True), m.rampa(m.ruido(5, 3), .48, .62)); c = m.mezcla(m.op('MULTIPLY', ve, .34), c, (.050, .040, .070))
    c = m.mezcla(m.op('MULTIPLY', m.rampa(f, .52, .78), .55), c, t(.28, .22, .20)); c = m.mezcla(m.op('MULTIPLY', at('ojera'), .90), c, (.040, .014, .017)); c = m.mezcla(m.op('MULTIPLY', at('labio'), .85), c, (.052, .014, .014)); c = m.mezcla(m.op('MULTIPLY', at('una'), .85), c, (.030, .022, .012))
    ao = m.rampa(oclu(m, .016), .35, .95, True); c = m.mezcla(m.op('MULTIPLY', ao, .85), c, (.030, .013, .009))
    r = m.op('MULTIPLY_ADD', f, .34, .30); cr = at('carne'); mu = m.ruido(1., 5, .6, .4, _escala(m, m.pos(), (150, 150, 26))); vi = m.mezcla(m.rampa(mu, .35, .65), (.060, .003, .003), (.26, .030, .022)); bor = m.op('MULTIPLY', m.rampa(cr, .02, .35), m.rampa(cr, .35, .75, True)); c = m.mezcla(m.rampa(cr, .30, .55), c, vi); c = m.mezcla(m.op('MULTIPLY', bor, .8), c, (.030, .006, .005)); r = m.mezcla(m.rampa(cr, .3, .55), r, .20)
    pe = m.op('MULTIPLY', m.rampa(m.op('ADD', at('cuero'), m.op('MULTIPLY', m.op('SUBTRACT', m.ruido(1., 5, .7, .6, _escala(m, m.pos(), (260, 90, 60))), .5), 1.3)), .42, .62), .92); c = m.mezcla(pe, c, (.020, .016, .012)); r = m.mezcla(pe, r, .55)
    k = salpica(m, focos); c, r = _sangre(m, c, r, k, .55)
    arr = m.ruido(1., 5, .65, .5, _escala(m, m.pos(), (55, 55, 170))); m.relieve(m.op('ADD', m.op('MULTIPLY', m.ruido(520, 3, .6), .55), m.op('ADD', m.op('MULTIPLY', f, 1.2), m.op('MULTIPLY', arr, .8))), .0019, 1.); m.relieve(m.op('ADD', g, m.op('MULTIPLY', ve, .25)), .004, .8); m.relieve(m.op('MULTIPLY', m.rampa(cr, .3, .55), m.op('SUBTRACT', mu, 1.4)), .005, 1.)
    m.pon(c, r, esp=.45); m.b.inputs['Subsurface Weight'].default_value = .10; m.b.inputs['Subsurface Radius'].default_value = (.010, .004, .002); return m.m
def tela(nombre, dibujo, focos, trama=700, rug=.86, mugre=.6, seco=.7, relieve=.0011):
    """dibujo(m) -> color. Encima: trama, desgaste en los dobleces, barro abajo y sangre."""
    m = Mat(nombre); c = dibujo(m); g = m.ruido(4.5, 8, .66, .5); f = m.ruido(30, 6, .7); c = m.mezcla(m.op('MULTIPLY', m.rampa(g, .42, .74), mugre), c, (.040, .030, .019)); c = m.mezcla(m.op('MULTIPLY', m.rampa(f, .45, .8), .35), c, (.022, .018, .013))
    z = m.eje(m.pos(), 2); ba = m.op('MULTIPLY', m.rampa(m.op('ADD', z, m.op('MULTIPLY', g, .35)), .20, .62, True), .85); c = m.mezcla(ba, c, (.050, .035, .021)); c = m.mezcla(m.op('MULTIPLY', m.rampa(oclu(m, .05), .35, .95, True), .75), c, (.012, .009, .007)); k = salpica(m, focos, 1.); hal = salpica(m, [(x_, y_, z_, r_ * 1.22) for x_, y_, z_, r_ in focos], .8); c = m.mezcla(m.op('MULTIPLY', hal, .55), c, (.045, .010, .007)); r = m.op('MULTIPLY_ADD', f, .10, rug - .05); c, r = _sangre(m, c, r, k, seco); r = m.mezcla(k, rug, m.op('MULTIPLY_ADD', f, .4, .35))
    m.relieve(m.op('ADD', m.op('MULTIPLY', f, 1.3), m.op('MULTIPLY', m.ruido(170, 4, .7), .8)), relieve * 1.6, .7); return m.pon(c, r, esp=.25)
def franela(c1=(.17, .022, .018), c2=(.030, .028, .030), linea=(.30, .25, .19)):
    def d(m):
        uv = m.nodo('ShaderNodeAttribute', attribute_name='tela').outputs['Vector']; x, y = m.eje(uv, 0), m.eje(uv, 1); fr = lambda t, e, a: m.rampa(m.op('ABSOLUTE', m.op('SUBTRACT', m.op('FRACT', m.op('MULTIPLY', t, e)), .5)), a - .012, a + .012)
        a, b = fr(x, 13, .25), fr(y, 13, .25); s = m.op('MULTIPLY', m.op('ADD', a, b), .5); c = m.mezcla(s, c1, c2); li = m.op('MAXIMUM', fr(m.op('ADD', x, .0192), 13, .478), fr(m.op('ADD', y, .0192), 13, .478)); return m.mezcla(m.op('MULTIPLY', li, .55), c, linea)
    return d
def abotonada(d0, corbata=None):
    """Encima de la tela: la tapa con botones al frente y, si se pide, una corbata floja."""
    def d(m):
        p = m.pos(); X, Y, Z = (m.eje(p, i) for i in range(3)); fr = m.op('LESS_THAN', Y, 0.); ax = m.op('ABSOLUTE', X); c = d0(m); c = m.mezcla(m.op('MULTIPLY', fr, m.rampa(m.op('ABSOLUTE', m.op('SUBTRACT', ax, .017)), .0008, .0024, True)), c, (.012, .010, .008))
        zb = m.op('SUBTRACT', m.op('FRACT', m.op('MULTIPLY', Z, 10.5)), .5); bo = m.op('SQRT', m.op('ADD', m.op('POWER', X, 2.), m.op('POWER', m.op('DIVIDE', zb, 10.5), 2.))); c = m.mezcla(m.op('MULTIPLY', fr, m.rampa(bo, .0055, .0066, True)), c, (.32, .28, .20)); c = m.mezcla(m.op('MULTIPLY', fr, m.rampa(m.op('ABSOLUTE', m.op('SUBTRACT', bo, .0066)), .0006, .002, True)), c, (.01, .008, .006))
        if corbata:
            q = m.op('ADD', X, m.op('MULTIPLY', m.op('SUBTRACT', 1.40, Z), .10)); w = m.op('ADD', .013, m.op('MULTIPLY', m.op('MAXIMUM', 0., m.op('SUBTRACT', 1.38, Z)), .085)); k = m.op('MULTIPLY', m.op('MULTIPLY', fr, m.op('GREATER_THAN', Z, 1.06)), m.rampa(m.op('SUBTRACT', m.op('ABSOLUTE', q), w), -.001, .001, True)); ra = m.op('GREATER_THAN', m.op('FRACT', m.op('MULTIPLY', m.op('ADD', Z, X), 26.)), .72); c = m.mezcla(k, c, m.mezcla(ra, corbata, tuple(x * 2.6 for x in corbata)))
        return c
    return d
liso_ = lambda c, v=.75: (lambda m: m.mezcla(m.rampa(m.ruido(2.4, 6, .6), .3, .7), tuple(x * v for x in c), c))
def jean(c=(.050, .072, .115)):
    def d(m): g = m.ruido(1., 6, .7, v=_escala(m, m.pos(), (90, 90, 9))); return m.mezcla(m.rampa(g, .3, .7), tuple(x * .55 for x in c), tuple(x * 1.5 for x in c))
    return d
def cuero(): m = Mat('cuero'); g = m.ruido(14, 8, .7); m.relieve(m.op('ADD', m.celdas(170), g), .002, .8); c = m.mezcla(m.rampa(g, .35, .7), (.020, .013, .009), (.075, .047, .028)); c = m.mezcla(m.op('MULTIPLY', m.rampa(m.ruido(6, 7, .7), .45, .65), .8), c, (.060, .045, .030)); return m.pon(c, m.op('MULTIPLY_ADD', g, .4, .38))
def ojo():
    m = Mat('ojo'); u_ = m.nodo('ShaderNodeAttribute', attribute_name='ojo').outputs['Fac']; g = m.ruido(1., 5, .6, 1.4, _escala(m, m.pos(), (330, 330, 330))); ve = m.op('MULTIPLY', m.rampa(m.op('ABSOLUTE', m.op('SUBTRACT', g, .5)), .0, .04, True), m.rampa(u_, .5, .9)); b = m.mezcla(m.op('MULTIPLY', ve, .75), (.36, .27, .15), (.20, .012, .010)); iris = m.mezcla(m.rampa(u_, .16, .34), (.09, .085, .07), m.mezcla(m.ruido(1., 4, v=_escala(m, m.pos(), (900, 900, 900))), (.26, .30, .28), (.52, .56, .50))); c = m.mezcla(m.rampa(u_, .40, .47), iris, b); c = m.mezcla(m.rampa(u_, .37, .43), c, c); return m.pon(c, .07, esp=.6)
def diente():
    """La malla es una tira: aquí se separan los dientes y se pinta la encía. Atributos: arco (ancho, en dientes) y encia 0..1."""
    m = Mat('diente'); g = m.ruido(110, 6, .7); at = lambda n: m.nodo('ShaderNodeAttribute', attribute_name=n).outputs['Fac']; x = at('arco'); e = at('encia'); h = m.op('ABSOLUTE', m.op('SUBTRACT', m.op('FRACT', x), .5)); u_ = m.op('FLOOR', x); al = m.op('FRACT', m.op('MULTIPLY', m.op('SINE', m.op('MULTIPLY', u_, 12.9898)), 43758.5))
    c = m.mezcla(m.rampa(g, .3, .75), (.10, .060, .022), (.42, .33, .17)); c = m.mezcla(m.op('MULTIPLY', al, .65), c, (.13, .085, .035)); k = m.rampa(m.ruido(55, 6, .7, .4), .46, .62); c = m.mezcla(m.op('MULTIPLY', k, .75), c, (.070, .006, .005))
    lin = m.rampa(m.op('ADD', h, m.op('MULTIPLY', m.op('SUBTRACT', 1., e), .0)), .40, .48); c = m.mezcla(lin, c, (.012, .003, .002)); fal = m.op('GREATER_THAN', al, .86); c = m.mezcla(m.op('MULTIPLY', fal, .93), c, (.010, .002, .002)); en = m.rampa(m.op('ADD', e, m.op('MULTIPLY', h, .5)), .52, .62); c = m.mezcla(en, c, (.105, .016, .015)); m.relieve(m.op('SUBTRACT', 1., m.op('MAXIMUM', lin, m.op('MULTIPLY', en, .3))), .002, 1.); return m.pon(c, .24)
def carne(): m = Mat('boca'); g = m.ruido(70, 6, .65); return m.pon(m.mezcla(m.rampa(g, .3, .7), (.014, .002, .002), (.070, .008, .007)), .22)
def pelo(c=(.030, .024, .019)): m = Mat('pelo'); return m.pon(m.mezcla(m.azar(), tuple(x * .5 for x in c), c), .42)
# ---------------------------------------------------------------- mallas
def objeto(n, V, f, idx, mat=None):
    """Objeto con solo las caras cuyos puntos están en idx. Guarda el número original de cada punto."""
    s = np.zeros(len(V), bool); s[idx] = True; cs = [c for c in f if all(s[i] for i in c)]; us = np.unique(np.concatenate([np.array(c) for c in cs])); m = -np.ones(len(V), int); m[us] = np.arange(len(us)); o = malla(n, V[us], [[m[i] for i in c] for c in cs], mat, True); o['src'] = n; a = o.data.attributes.new('origen', 'INT', 'POINT'); a.data.foreach_set('value', us.astype(np.int32)); return o, us
def atr(o, n, v): a = o.data.attributes.new(n, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(v, np.float32))
def aplica(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); o.modifiers.clear(); o.data = me; return o
def subdiv(o, n): m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = n; return aplica(o)
def co(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3).astype(np.float64)
def nor(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3).astype(np.float64)
def pon_co(o, v): o.data.vertices.foreach_set('co', np.asarray(v, np.float32).ravel()); o.data.update()
def grupos_peso(o, W, us):
    """Pasa los 18 pesos como grupos de vértices: se conservan al subdividir."""
    for j, h in enumerate(C.ORDEN):
        vg = o.vertex_groups.new(name=h); w = W[us, j]
        for i in np.where(w > .002)[0]: vg.add([int(i)], float(w[i]), 'REPLACE')
def pesos_de(o):
    n = len(o.data.vertices); W = np.zeros((n, len(C.ORDEN))); nm = {g.index: C.ORDEN.index(g.name) for g in o.vertex_groups if g.name in C.ORDEN}
    for v in o.data.vertices:
        for g in v.groups:
            if g.group in nm: W[v.index, nm[g.group]] = g.weight
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)
def ruido3(p, e, s=0): return np.array([noise.noise(Vector((q[0] * e + s, q[1] * e, q[2] * e))) for q in p])
def coser(prendas, cuerpo_, cuadros=45, crece=0.):
    """La tela cae sobre el cuerpo. prendas: [(objeto, puntos fijos 0..1, rigidez)]. crece: tela de más (0.1 = 10 %), para que haga pliegues."""
    s = bpy.context.scene; col = cuerpo_.modifiers.new('col', 'COLLISION'); cuerpo_.collision.thickness_outer = .004; cuerpo_.collision.cloth_friction = 12; s.frame_start = 1; s.frame_end = cuadros
    for o, fijo, rig in prendas:
        g = o.vertex_groups.new(name='fijo')
        for i in np.where(fijo > .01)[0]: g.add([int(i)], float(fijo[i]), 'REPLACE')
        m = o.modifiers.new('tela', 'CLOTH'); t = m.settings; t.quality = 7; t.mass = .32; t.tension_stiffness = t.compression_stiffness = 18 * rig; t.shear_stiffness = 6 * rig; t.bending_stiffness = .35 * rig; t.air_damping = 1.5; t.vertex_group_mass = 'fijo'; t.shrink_min = -crece; t.pin_stiffness = 1; m.point_cache.frame_start = 1; m.point_cache.frame_end = cuadros; m.collision_settings.distance_min = .004; m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .003
    for k in range(1, cuadros + 1): s.frame_set(k)
    for o, _, _ in prendas: aplica(o)
    cuerpo_.modifiers.remove(col)
def cortar(o, fuera):
    """Quita las caras con algún punto marcado: así salen los rotos."""
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.verts[i] for i in np.where(fuera)[0]], context='VERTS'); b.to_mesh(o.data); b.free(); o.data.update()

def tapar(o):
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0); b.to_mesh(o.data); b.free(); o.data.update()
def armar(tipo='caminante', ropa='franela', rapido=False, cabeza=None):
    limpio(TIPOS[tipo]['semilla']); V, f, g, W, H = persona(tipo, cabeza); cabeza = cabeza or tipo; r = random.Random(TIPOS[tipo]['semilla']); P = {}
    cu, us = objeto('cuerpo', V, f, C.grupo('body')); grupos_peso(cu, W, us)
    # zonas de la cara y las manos, sobre la malla gruesa
    B = V[us]; ojL, ojR, bo = C.cubo(V, 'joint-l-eye'), C.cubo(V, 'joint-r-eye'), V[C.grupo('helper-upper-teeth')].mean(0); d = lambda q: np.linalg.norm(B - q, axis=1)
    atr(cu, 'ojera', np.clip(1.95 - np.minimum(d(ojL), d(ojR)) / .0175, 0, 1)); labios = np.zeros(len(us)); L_ = np.concatenate([V[C.grupo('helper-upper-teeth')], V[C.grupo('helper-lower-teeth')]]); dl = np.min(np.linalg.norm(B[:, None] - L_[None], axis=2), 1); labios = np.clip(1.5 - dl / .009, 0, 1); atr(cu, 'labio', labios)
    pu = [C.cubo(V, f'joint-{s}-finger-{i}-4') for s in 'lr' for i in range(1, 6)]; atr(cu, 'una', np.clip(1.5 - np.min([d(q) for q in pu], 0) / .010, 0, 1))
    # carne viva: media mejilla y un mordisco en el cuello
    mej = ojR + np.array([-.006, .022, -.052]); cuello = H['cuello'] + np.array([.052, -.012, .015]); atr(cu, 'carne', np.clip(1.45 - np.minimum(d(mej) / .020, d(cuello) / .034), 0, 1))
    if cabeza == 'quemado': # la quemadura: del cráneo a la mandíbula por un lado, con bordes rotos
        hz = H['cabeza'][2]; k = np.clip((B[:, 0] * -1 + .035) / .05, 0, 1) * 1.1 + np.clip((B[:, 2] - hz - .13) / .05, 0, 1) * .8 + .9 * ruido3(B, 24, 7) + .5 * ruido3(B, 60, 2); cu.data.attributes['carne'].data.foreach_set('value', np.maximum(np.clip((k - .55) * 1.8, 0, 1) * (B[:, 2] > H['cuello'][2] - .02), np.clip(1.45 - d(cuello) / .034, 0, 1)).astype(np.float32))
    subdiv(cu, 1 if rapido else 2); q = co(cu); n = nor(cu); a = np.empty(len(q), np.float32); cu.data.attributes['carne'].data.foreach_get('value', a); a = np.clip(a, 0, 1); q -= n * (a * .0055 + .0016 * a * ruido3(q, 160))[:, None]
    cab = q[:, 2] > H['cuello'][2]; q += n * (.0011 * ruido3(q, 75) * cab + .0018 * ruido3(q, 22))[:, None]; pon_co(cu, q)
    bc = (bo[0], bo[1] - .01, bo[2] - .012); F_c = [(*bc, .042), (bc[0], bc[1] + .015, bc[2] - .06, .055), (*mej, .020), (*cuello, .045), (H['manoD'][0] - .03, H['manoD'][1] - .06, H['manoD'][2] - .06, .10), (H['manoI'][0] + .02, H['manoI'][1] - .08, H['manoI'][2] - .08, .07)]
    cu['focos'] = [x for q_ in F_c for x in q_]; cu.data.materials.append(piel(F_c, TONOS.get(ropa, TONOS['franela']))); P['cuerpo'] = cu
    # ojos, dientes, lengua
    mo, md, mb = ojo(), diente(), carne()
    for l, e in (('l', ojL), ('r', ojR)):
        o, u2 = objeto('ojo_' + l, V, f, C.grupo(f'helper-{l}-eye')); grupos_peso(o, W, u2); c0 = V[u2].mean(0); rr = np.linalg.norm(V[u2] - c0, axis=1).mean(); subdiv(o, 2); q = co(o); vis = np.array([(.10 if l == 'l' else -.16), -1, .05]); vis /= np.linalg.norm(vis); u_ = q - q.mean(0); u_ /= np.linalg.norm(u_, axis=1)[:, None]; atr(o, 'ojo', np.arccos(np.clip(u_ @ vis, -1, 1))); o.data.materials.append(mo); P['ojo_' + l] = o
    for k, gr in (('dientes_a', 'helper-upper-teeth'), ('dientes_b', 'helper-lower-teeth'), ('lengua', 'helper-tongue')):
        o, u2 = objeto(k, V, f, C.grupo(gr)); grupos_peso(o, W, u2); subdiv(o, 2 if 'dien' in k else 1); q = co(o); c0 = q.mean(0); atr(o, 'arco', np.arctan2(q[:, 0], -(q[:, 1] - q[:, 1].max())) / .235 + 20.5); z0, z1 = q[:, 2].min(), q[:, 2].max(); atr(o, 'encia', (q[:, 2] - z0) / (z1 - z0) if k == 'dientes_a' else (z1 - q[:, 2]) / (z1 - z0)); o.data.materials.append(md if 'dien' in k else mb); P[k] = o
    cabello(P, V, f, g, W, H, cabeza, r, rapido)
    vestir(P, V, f, W, H, tipo, ropa, r, rapido)
    P['_'] = (V, f, g, W); return P, H
def cabello(P, V, f, g, W, H, tipo, r, rapido, n_=None, ancho=1., N_=5, nombre='pelo'):
    """Mechones ralos y sucios: tiras que nacen del cuero cabelludo."""
    cu = P['cuerpo']; q, n = co(cu), nor(cu); hc = q[q[:, 2] > H['cuello'][2] + .03]; top = hc[:, 2].max(); oj = C.cubo(V, 'joint-l-eye'); orej = oj[1] + .085
    linea = top - .062 + np.clip((q[:, 1] - (oj[1] + .01)) / .10, 0, 1) * -.055; ok = (q[:, 2] > linea) & (q[:, 1] > oj[1] + .018 - .0 * q[:, 2]); cand = np.where(ok)[0]; k = ruido3(q[cand], 26, 5); cand = cand[k > (-.06 if tipo != 'vieja' else -.35)]
    marca = np.zeros(len(q)); marca[ok] = np.clip((q[ok][:, 2] - linea[ok]) / .02, 0, 1) * {'bruto': .45, 'quemado': .12}.get(tipo, 1); atr(cu, 'cuero', marca * np.clip(1.25 + 2.2 * ruido3(q, 26, 5), .25, 1) if tipo != 'vieja' else marca)
    if tipo in ('bruto', 'quemado'): return
    VV, FF = [], []; largo_ = .055 if tipo != 'vieja' else .17
    for i in r.choices(list(cand), k=n_ or (2300 if tipo != 'vieja' else 2800)):
        p = Vector(q[i]) - Vector(n[i]) * .001; nn = Vector(n[i]); t = Vector((r.gauss(0, .35) + p.x * 3, (.35 if p.y > oj[1] + .06 else -.25) + r.gauss(0, .25), -.75)); t = (t - nn * t.dot(nn)).normalized(); L = largo_ * r.uniform(.45, 1.25); w = r.uniform(.0007, .0019) * ancho; lat = nn.cross(t).normalized() * w; k0 = len(VV); d = (nn * .55 + t).normalized(); c = p.copy()
        for j in range(N_):
            s = 1 - (j / (N_ - 1)) ** 2 * .85; VV += [c - lat * s, c + lat * s]; d = (d + Vector((0, 0, -.28 if tipo != 'vieja' else -.62)) + Vector((r.gauss(0, .10), r.gauss(0, .10), 0)) - nn * .10).normalized(); c = c + d * (L / (N_ - 1)); m = (Vector((c.x, c.y, c.z)) - Vector((0, oj[1] + .075, top - .10)))
            if m.length < .098: c = c + m.normalized() * (.098 - m.length) * .6
        FF += [(k0 + 2 * j, k0 + 2 * j + 1, k0 + 2 * j + 3, k0 + 2 * j + 2) for j in range(N_ - 1)]
    o = malla(nombre, VV, FF, pelo((.035, .028, .022) if tipo != 'vieja' else (.24, .22, .19)), True); vg = o.vertex_groups.new(name='cabeza'); vg.add(list(range(len(VV))), 1, 'REPLACE'); P[nombre] = o
def chaleco():
    """Chaleco de obra: naranja con cintas que brillan."""
    def d(m):
        z = m.eje(m.pos(), 2); x = m.op('ABSOLUTE', m.eje(m.pos(), 0)); ci = m.op('MAXIMUM', m.rampa(m.op('ABSOLUTE', m.op('SUBTRACT', z, 1.13)), .026, .030, True), m.op('MULTIPLY', m.rampa(m.op('ABSOLUTE', m.op('SUBTRACT', x, .095)), .022, .026, True), m.op('GREATER_THAN', z, 1.13))); br = m.op('GREATER_THAN', x, .215); c = m.mezcla(ci, (.36, .085, .012), (.42, .42, .34)); return m.mezcla(br, c, (.055, .060, .070))
    return d
def uniforme():
    """Uniforme de soldado con el chaleco puesto: cintas, bolsillos de cargadores y hombreras."""
    def d(m):
        p = m.pos(); z = m.eje(p, 2); x = m.eje(p, 0); ax = m.op('ABSOLUTE', x); E = lambda a, lo, hi: m.op('MULTIPLY', m.rampa(a, lo - .002, lo + .002), m.rampa(a, hi - .002, hi + .002, True)); M_ = lambda *k: k[0] if len(k) == 1 else m.op('MULTIPLY', k[0], M_(*k[1:]))
        g = m.ruido(6, 6, .65); tela_ = m.mezcla(m.rampa(g, .35, .65), (.060, .066, .042), (.115, .118, .080)); placa = m.op('MAXIMUM', M_(E(ax, -1, .150), E(z, .985, 1.335)), M_(E(ax, .055, .115), E(z, 1.30, 1.52))); base = m.mezcla(m.ruido(30, 5), (.022, .023, .019), (.042, .042, .034)); c = m.mezcla(placa, tela_, base)
        fr = lambda a, paso: m.op('FRACT', m.op('DIVIDE', a, paso)); cin = M_(E(fr(z, .038), .10, .55), E(ax, -1, .145), E(z, 1.16, 1.32)); c = m.mezcla(m.op('MULTIPLY', cin, .85), c, (.085, .082, .060))
        bol = M_(E(fr(m.op('ADD', x, .52), .080), .07, .93), E(ax, -1, .120), E(z, 1.005, 1.130)); c = m.mezcla(bol, c, m.mezcla(m.ruido(40, 5), (.052, .050, .036), (.100, .094, .068))); tapa = M_(E(fr(m.op('ADD', x, .52), .080), .07, .93), E(ax, -1, .120), E(z, 1.092, 1.100)); return m.mezcla(tapa, c, (.012, .012, .010))
    return d
def sudadera(c, c2):
    def d(m): x = m.op('ABSOLUTE', m.eje(m.pos(), 0)); return m.mezcla(m.rampa(m.op('ABSOLUTE', m.op('SUBTRACT', m.eje(m.pos(), 2), 1.27)), .030, .034, True), m.mezcla(m.ruido(3, 6), tuple(k * .6 for k in c), c), c2)
    return d
FCAM = [(0, -.13, 1.30, .13), (.05, -.12, 1.12, .10), (.10, -.10, 1.40, .07), (-.08, -.10, .98, .06)]
TONOS = dict(franela=(.30, .27, .19), oficina=(.27, .26, .20), hospital=(.29, .28, .235), bruto=(.17, .135, .095), corredor=(.23, .185, .13), obrero=(.20, .155, .105), militar=(.25, .22, .155))
def telas_de(ropa, H):
    fc = FCAM + [(*(H['manoD'] + np.array([.02, 0, .05])), .10)]
    if ropa in ('oficina', 'corredor'): fc = [(.06, -.12, 1.36, .10), (-.09, -.11, 1.10, .13), (.02, -.12, 1.0, .06), (.20, .05, 1.35, .08)]
    if ropa == 'militar': fc = [(-.10, -.12, 1.33, .07), (.09, -.12, 1.02, .07), (.0, .12, 1.25, .10)]
    if ropa in ('hospital', 'obrero'): fc = [(-.04, -.12, 1.20, .12), (.10, -.10, 1.36, .06), (.0, .12, 1.25, .13)]
    fp = [(-.10, -.12, .80, .09), (.12, -.10, .55, .08), (.05, -.12, .95, .08)] if ropa in ('franela', 'bruto') else [(.10, -.12, .74, .11), (-.12, -.06, .42, .08)]
    d = {'franela': ((abotonada(franela()),), (jean(),)), 'oficina': ((abotonada(liso_((.40, .385, .33)), (.050, .012, .016)), 900), (liso_((.040, .040, .048)), 800)), 'hospital': ((liso_((.21, .32, .30)), 800), (liso_((.21, .32, .30)), 800)), 'bruto': ((liso_((.10, .105, .075)), 500), (liso_((.075, .062, .042)), 500)), 'corredor': ((sudadera((.030, .038, .060), (.26, .26, .24)), 600), (jean((.030, .032, .038)),)), 'obrero': ((chaleco(), 500), (jean((.060, .058, .050)),)), 'militar': ((uniforme(), 500), (liso_((.066, .070, .046)), 500))}[ropa]
    return tela('camisa', d[0][0], fc, *d[0][1:]), tela('pantalon', d[1][0], fp, *d[1][1:])
def vestir(P, V, f, W, H, tipo, ropa, r, rapido):
    I = C.ORDEN.index; tg = C.grupo('helper-tights'); w = W[tg]; x = V[tg]; cu = P['cuerpo']
    tr = w[:, [I('pecho'), I('vientre'), I('pelvis')]].sum(1); br = w[:, [I('brazoD'), I('brazoI')]].sum(1); an = w[:, [I('antebrazoD'), I('antebrazoI')]].sum(1); mu = w[:, [I('musloD'), I('musloI'), I('piernaD'), I('piernaI')]].sum(1); cl = H['cuello'][2]
    zc = H['pelvis'][2]
    def prenda(n, sel, infla, fijo, mat, sub, rig=1., infl2=None):
        o, us = objeto(n, V, f, tg[sel]); grupos_peso(o, W, us); q, nn = co(o), nor(o); q += nn * (infla if np.isscalar(infla) else infla(q))[:, None] if not np.isscalar(infla) else nn * infla
        pon_co(o, q); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub; m.subdivision_type = 'CATMULL_CLARK'; aplica(o); q = co(o); q += nor(o) * (.006 * ruido3(q, 9, 3))[:, None]; pon_co(o, q)
        # coordenadas de tela: alrededor del cuerpo y a lo alto, para el dibujo a cuadros
        t = np.stack([np.arctan2(q[:, 0] * (np.abs(q[:, 0]) < .2) + (np.abs(q[:, 0]) >= .2) * (q[:, 2] - 1.2), -q[:, 1]) * .17, q[:, 2] * (np.abs(q[:, 0]) < .2) + (np.abs(q[:, 0]) >= .2) * np.abs(q[:, 0]) * 1.2, q[:, 0] * 0], 1); a = o.data.attributes.new('tela', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', t.astype(np.float32).ravel())
        o.data.materials.append(mat); P[n] = o; return o, fijo(q), rig
    telas = telas_de(ropa, H)
    corta = ropa in ('bruto',); sub = 2
    camisa = prenda('camisa', (((tr > .5) & (x[:, 2] > zc - .10)) | (br > .3) | ((an > .3) & (not corta))) & (x[:, 2] < cl + .02) & (np.abs(x[:, 0]) < abs(H['manoD'][0]) - .02), lambda q: .010 + .016 * np.clip((1.30 - q[:, 2]) / .3, 0, 1) + .010 * (np.abs(q[:, 0]) > .22), lambda q: np.clip((q[:, 2] - (cl - .045)) / .03, 0, 1) * (np.abs(q[:, 0]) < .12), telas[0], sub, 1.)
    pant = prenda('pantalon', ((mu > .4) | (w[:, I('pelvis')] > .35)) & (x[:, 2] < zc + .075) & (x[:, 2] > .085), lambda q: .008 + .012 * np.clip((.75 - q[:, 2]) / .5, 0, 1), lambda q: np.clip((q[:, 2] - (zc + .03)) / .025, 0, 1), telas[1], sub, 1.6)
    choque, _ = objeto('choque', V, f, C.grupo('body')); subdiv(choque, 1); coser([camisa, pant], choque, 14 if rapido else 38); bpy.data.objects.remove(choque)
    if not rapido:
        for o, _, _ in (camisa, pant): subdiv(o, 1)
    # rotos: el ruedo de la camisa, las mangas, una rodilla y un hueco en el costado
    for n, foc, ruedo in (('camisa', [(.115, -.09, 1.16, .042), (H['antebrazoI'][0], H['antebrazoI'][1], H['antebrazoI'][2], .045)], 1), ('pantalon', [(H['piernaD'][0], H['piernaD'][1] - .06, H['piernaD'][2] - .01, .055), (H['musloI'][0] + .03, -.09, .70, .028)], 0)):
        o = P[n]; q = co(o); k = np.full(len(q), 9.)
        for a in foc: k = np.minimum(k, np.linalg.norm((q - np.array(a[:3])) * (1, 1, .75), axis=1) / a[3])
        k += .55 * ruido3(q, 34, 1) + .3 * ruido3(q, 90, 2); fuera = k < .8; z0 = q[:, 2].min()
        if ruedo: fuera |= (np.abs(q[:, 0]) < .24) & (q[:, 2] < zc - .055 + .045 * ruido3(q, 15) + .03 * ruido3(q, 50)); fuera |= np.abs(q[:, 0]) > (.300 if corta else .425) + .03 * ruido3(q, 22) + .018 * ruido3(q, 70) - .055 * (q[:, 0] > 0)
        else: fuera |= q[:, 2] < .100 + .040 * ruido3(q, 18) + .02 * ruido3(q, 60) + .045 * (q[:, 0] < 0)
        cortar(o, fuera)
    # zapatos: el pie, más gordo y con suela
    F_ = np.where((W[:13380, I('pieD')] + W[:13380, I('pieI')] > .35) | ((V[:13380, 2] < .13)))[0]; o, us = objeto('zapatos', V, f, F_); grupos_peso(o, W, us); q, nn = co(o), nor(o); q += nn * .010; pon_co(o, q); tapar(o); W3 = pesos_de(o); q3 = co(o); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0065; m = o.modifiers.new('l', 'SMOOTH'); m.factor = .6; m.iterations = 22; aplica(o); q = co(o); q += nor(o) * .0045; q[:, 2] = np.where(q[:, 2] < .020, q[:, 2] * .25 + .002, q[:, 2]); q[:, 2] += .012 * np.clip((-q[:, 1] - .12) / .08, 0, 1); pon_co(o, q)
    from mathutils.kdtree import KDTree; kd = KDTree(len(q3)); [kd.insert(p, i) for i, p in enumerate(q3)]; kd.balance(); o.vertex_groups.clear(); grupos_peso(o, W3[[kd.find(p)[1] for p in q]], np.arange(len(q))); o.data.materials.clear(); o.data.materials.append(cuero()); P['zapatos'] = o
    # lo que tapa la ropa no se necesita: se quita del cuerpo
    q = co(cu); w2 = pesos_de(cu); tapa = (w2[:, [I('pecho'), I('vientre'), I('pelvis')]].sum(1) > .6) & (q[:, 2] < cl - .07) & ~((np.linalg.norm((q - (.115, -.09, 1.16)) * (1, 1, .75), axis=1) < .075)); tapa |= (q[:, 2] < .10); mus = w2[:, [I('musloD'), I('musloI')]].sum(1) > .8; tapa |= mus & (np.linalg.norm(q - (H['musloI'][0] + .03, -.09, .70), axis=1) > .06); cortar(cu, tapa)
