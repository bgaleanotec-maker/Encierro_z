"""Combatiente de Guerra: cuerpo humano real (cuerpo.py), uniforme que cae con física de tela y equipo propio modelado sobre él.
Sin insignias, banderas, marcas ni uniforme de un ejército real. Lo que empieza por eq_ se pinta en el juego con el color del equipo.
Se arma en Blender. Vista rápida: python soldado.py salida.png [--fino]      Horneado: python hornear.py TRABAJO soldado"""
import sys, os, subprocess; A_ = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, A_)
from zombi import *
sys.path.append(A_ + '/../armas3d'); import sdf as K
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates, gaussian_filter
ARMAS = os.environ.get('ARMAS', '/home/claude/mh/ar')             # de aquí sale el rifle ya horneado (hornear.py de armas3d)
if 'arma' not in C.ORDEN: C.ORDEN.append('arma'); C.PADRE['arma'] = 'pecho'
F = np.float32; v3 = K.v3; I_ = C.ORDEN.index
FORMAS = [G('caucasian-male-young', 1.), G('universal-male-young-maxmuscle-averageweight', .55), G('universal-male-young-averagemuscle-averageweight', .45)]
nm = lambda v: np.asarray(v, float) / np.linalg.norm(v)
# colores del equipo (lineales) y aspereza
UNIF, CHAL, PLACA, CASCO, PLAST, CORREA, LENTE, CUERO_, BLANCO = range(9)
COL = np.array([(.105, .108, .080), (.036, .040, .030), (.046, .050, .037), (.066, .070, .052), (.022, .023, .024), (.030, .031, .026), (.012, .014, .016), (.040, .030, .022), (.80, .80, .78)])
RUG = np.array([.92, .90, .86, .66, .50, .88, .07, .74, .80])


def camuflaje(p):
    """Manchas grandes de cuatro tonos, dibujo propio: se tienen que leer a diez metros. Lo usan la tela y los bolsillos."""
    p = np.asarray(p, F) * v3(1, 1, 1.55); n = [K.fbm(p + F(9.7 * k), e, 5) for k, e in enumerate((8., 10., 15.))]; c = np.repeat(np.array([[.158, .142, .094]], F), len(p), 0)
    for k, (corte, col) in enumerate(((.535, (.060, .071, .040)), (.575, (.076, .055, .037)), (.610, (.022, .023, .018)))): b = np.clip((n[k] - corte) / .012 + .5, 0, 1)[:, None]; c = c * (1 - b) + np.array(col, F) * b
    return c


def manos_listas(V):
    """Alinea cada mano con su antebrazo, con la palma hacia adentro, y cierra los dedos como quien sostiene un rifle."""
    B = C.rig('game_engine'); cab = lambda b: C.cubo(V, B[b]['head']['cube_name']); gi = {}
    for l, s in (('l', 1), ('r', -1)):
        h, m = cab(f'hand_{l}'), cab(f'middle_01_{l}'); a = nm(m - h); la = cab(f'pinky_01_{l}') - cab(f'index_01_{l}'); la = nm(la - a * (la @ a)); n = np.cross(a, la); n = n if n[0] * s < 0 or abs(n[0]) < .1 else -n      # palma
        cu = nm(cab(f'middle_03_{l}') - cab(f'middle_02_{l}')) - nm(cab(f'middle_02_{l}') - m); n = n if n @ cu > 0 else -n
        a1 = nm(h - cab(f'lowerarm_{l}')); n1 = np.array([-s, 0, 0.]); n1 = nm(n1 - a1 * (n1 @ a1)); M = np.stack([a1, n1, np.cross(a1, n1)], 1) @ np.stack([a, n, np.cross(a, n)], 1).T
        an = np.arccos(np.clip((np.trace(M) - 1) / 2, -1, 1)); e = np.array([M[2, 1] - M[1, 2], M[0, 2] - M[2, 0], M[1, 0] - M[0, 1]]); gi[f'hand_{l}'] = (e, an); gi['_' + l] = (a, n)
    V = C.posar(V, {k: v for k, v in gi.items() if k[0] != '_'}); gd = {}
    for l in 'lr':
        for d in ('index', 'middle', 'ring', 'pinky'):
            j = [cab(f'{d}_0{k}_{l}') for k in (1, 2, 3)]; a = nm(j[1] - j[0]); s = 1 if l == 'l' else -1; ej = np.cross(a, np.array([-s, 0, 0.]))
            for k, x in zip((1, 2, 3), {'r': (.95, 1.25, .7) if d != 'index' else (.35, .55, .3), 'l': (.65, .95, .55)}[l]): gd[f'{d}_0{k}_{l}'] = (ej, x)
        a = nm(cab(f'thumb_03_{l}') - cab(f'thumb_01_{l}')); s = 1 if l == 'l' else -1; ej = np.cross(a, np.array([-s, 0, 0.])); gd[f'thumb_01_{l}'] = (ej, .35); gd[f'thumb_02_{l}'] = (ej, .35); gd[f'thumb_03_{l}'] = (ej, .4)
    return C.posar(V, gd)


# ---------------------------------------------------------------- formas del equipo, por distancias
class Cuerpo:
    """Distancia al cuerpo ya vestido, alisada: el equipo se apoya encima y sigue la forma."""
    def __init__(self, obs, h=.007, suav=1.6, desde=-9):
        P = np.concatenate([co(o) for o in obs]); N = np.concatenate([nor(o) for o in obs]); i = P[:, 2] > desde; P, N = P[i], N[i]; self.lo = P.min(0) - .12; self.h = h; n = np.ceil((P.max(0) + .12 - self.lo) / h).astype(int)
        g = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3) * h + self.lo; d, i = cKDTree(P).query(g, workers=4, distance_upper_bound=.13); le = i == len(P); i[le] = 0; s = ((g - P[i]) * N[i]).sum(1); d = np.where(le, .13, np.where(s < 0, -d, d)); self.g = gaussian_filter(d.reshape(n).astype(F), suav)
    def __call__(self, p): return map_coordinates(self.g, ((p - self.lo) / self.h).T, order=1, mode='nearest').astype(F)


def equipo(H, D, cr, PI):
    """Devuelve {pieza: (función, caja, hueso, triángulos, paso)}. p en ejes de Blender: z arriba, frente -y."""
    ej = lambda p: (p[:, 0], p[:, 2], -p[:, 1]); fb = lambda p, e, o: K.fbm(p.astype(F), e, o) - .5; pec = H['pecho']; cu = H['cuello'][2]; yv = cu - .185                           # centro del chaleco
    box = lambda a, b, c, r: np.sqrt(np.maximum(a + r, 0) ** 2 + np.maximum(b + r, 0) ** 2 + np.maximum(c + r, 0) ** 2) + np.minimum(np.maximum(np.maximum(a, b), c) + r, 0) - r
    une, cruza = K.une, K.cruza
    class S: # suma de piezas con su material
        def __init__(s, n): s.d = np.full(n, 9., F); s.m = np.zeros(n, np.int8)
        def mas(s, d, m, k=0.): s.m = np.where(d < s.d, m, s.m).astype(np.int8); s.d = une(s.d, d, k) if k else np.minimum(s.d, d)
        def menos(s, d, k=.0008): s.d = np.maximum(s.d, -d) if not k else cruza(s.d, -d, k)
    def chaleco(p):
        X, y, z = ej(p); x = np.abs(X); d = D(p); P = S(len(p)); g = fb(p, 22, 3)
        he = x * .74 + (y - yv) * .67 - .172; fr = box(x - .138, np.abs(y - yv) - .150, np.abs(d - .014) - .013, .008); fr = cruza(np.maximum(fr, .02 - z), he, .010); at = cruza(np.maximum(box(x - .142, np.abs(y - yv) - .160, np.abs(d - .014) - .013, .008), z + .02), he - .004, .010)
        P.mas(np.maximum(np.maximum(np.abs(d - .010) - .008, np.abs(y - yv + .085) - .058), x - .172), CHAL, .002)                     # faja
        tir = np.maximum(yv + .10 - y, y - cu - .022); P.mas(np.maximum(np.maximum(np.abs(d - .013) - .0095, np.abs(x - .092 - np.abs(z) * .08) - .025), tir), CHAL, .004); P.mas(np.maximum(np.maximum(np.abs(d - .024) - .005, np.abs(x - .092 - np.abs(z) * .08) - .020), np.maximum(np.maximum(yv + .165 - y, tir), np.abs(z) - .07)), PLACA, .002)
        P.mas(fr, PLACA, .002); P.mas(at, PLACA, .002)
        k = np.round((y - yv) / .026); cin = np.abs(np.abs(y - yv - k * .026) - .0095); P.menos(np.maximum(cin - .0012, np.abs(d - .028) - .003), .0008)                                # cintas cosidas a lo ancho
        for cx in (-.086, 0., .086): # portacargadores con tapa y tirador
            q = np.abs(X - cx) - .036; P.mas(box(q, np.abs(y - yv + .088) - .062, np.maximum(np.abs(d - .040) - .020, .02 - z), .007) - g * .004, CHAL, .003); P.mas(box(q - .0015, np.abs(y - yv + .036) - .020, np.maximum(np.abs(d - .043) - .020, .02 - z), .006), PLACA, .001); P.mas(box(np.abs(X - cx) - .008, np.abs(y - yv + .062) - .014, np.maximum(np.abs(d - .0635) - .0025, .02 - z), .002), CORREA)
        P.mas(box(np.abs(X + .098) - .024, np.abs(y - yv - .062) - .046, np.maximum(np.abs(d - .036) - .018, .02 - z), .006), PLAST, .001); a = np.array([-.112, .0, yv + .10]); f0 = -.13; P.mas(K.capsula(p, (.112 * -1, f0, yv + .09), (-.128, f0 + .015, yv + .235), .0045, .0030), PLAST)      # radio y antena
        P.mas(box(np.abs(X - .058) - .050, np.abs(y - yv - .058) - .030, np.maximum(np.abs(d - .032) - .010, .02 - z), .006) - g * .003, CHAL, .002)
        P.mas(box(np.abs(X) - .106, np.abs(y - yv - .015) - .135, np.maximum(np.abs(d - .056) - .034, z + .02), .026) - g * .010, CHAL, .004); P.mas(box(np.abs(X) - .080, np.abs(y - yv + .045) - .066, np.maximum(np.abs(d - .098) - .014, z + .02), .012) - g * .006, PLACA, .003)
        for xx in (-.05, .05): P.mas(np.maximum(np.maximum(np.abs(X - xx) - .008, np.abs(y - yv - .02) - .125), np.maximum(np.abs(d - .092) - .004, z + .02)), CORREA, .001)
        return P.d, P.m
    yc = H['pelvis'][2] + .050
    def cinturon(p):
        X, y, z = ej(p); x = np.abs(X); d = D(p); P = S(len(p)); g = fb(p, 26, 3); P.mas(np.maximum(np.abs(d - .008) - .007, np.abs(y - yc) - .024), CORREA, .001); P.mas(box(x - .026, np.abs(y - yc) - .019, np.maximum(np.abs(d - .017) - .006, -z), .004), PLAST, .001)
        for cx, cz, w, al, gr in ((-.150, .055, .030, .050, .024), (.150, -.040, .040, .056, .026), (.115, .085, .026, .046, .020), (-.09, -.10, .036, .052, .024)): P.mas(box(np.hypot(X - cx, z - cz) - w - .006, np.abs(y - yc + .018) - al, np.abs(d - .014 - gr) - gr, .010) - g * .004, CHAL, .002); P.mas(box(np.hypot(X - cx, z - cz) - w - .008, np.abs(y - yc - .012) - .018, np.abs(d - .016 - gr) - gr, .008), PLACA, .001)
        return P.d, P.m
    r0, a0 = H['piernaD'], H['pieD']; md = H['musloD']; me = lambda t: md + (r0 - md) * t
    def funda(p): # pistolera del muslo derecho
        X, y, z = ej(p); d = D(p); P = S(len(p)); m = me(.42); g = X - m[0]; yy = y - m[2]
        P.mas(box(np.abs(z + m[1] - .005) - .034, np.abs(yy) - .080, np.maximum(np.abs(d - .020) - .017, g + .02), .009), PLAST, .001); P.mas(box(np.abs(z + m[1] + .006) - .015, np.abs(yy - .098) - .030, np.maximum(np.abs(d - .022) - .012, g + .02), .006), PLAST, .002)
        for o in (.050, -.055): P.mas(np.maximum(np.maximum(np.abs(d - .004) - .0045, np.abs(yy - o) - .011), X + .008), CORREA)
        return P.d, P.m
    def rodillera(s):
        k = H['piernaD'] * (s, 1, 1)
        def f(p):
            X, y, z = ej(p); d = D(p); P = S(len(p)); dx, dy = X + k[0] * -1, y - k[2] - .006; fr = z + k[1]; lad = np.where(np.sign(X) == np.sign(k[0]), 0, 1.)
            con = box(np.hypot(dx / .92, dy / 1.45) - .056, -9 * np.ones_like(d), np.abs(d - .014 - .010 * np.exp(-(dx / .030) ** 2 - (dy / .045) ** 2)) - .009, .006); P.mas(np.maximum(con, .012 - fr) + lad, PLAST); P.menos(np.maximum(np.abs(np.abs(dy) - .034) - .0016, d * -1 + .021), .001)
            for o in (.052, -.046): P.mas(np.maximum(np.abs(d - .005) - .0045, np.abs(dy - o) - .010) + lad, CORREA, .001)
            return P.d, P.m
        return f
    def codera(s):
        k = H['antebrazoD'] * (s, 1, 1)
        def f(p): q = p - k.astype(F); q = q - v3(s * -.004, .012, -.004); r = np.sqrt((q * q).sum(1)); d = D(p); return np.maximum(np.maximum(np.abs(d - .010) - .008, r - .052), -(q[:, 1] * .8 - q[:, 2] * .35 + .004)), np.where(r < .040, PLAST, CORREA).astype(np.int8)
        return f
    # cabeza: las medidas del cráneo mandan
    c, r = cr; E = lambda p, k, c_=c: (lambda q: (lambda k0, k1: k0 * (k0 - 1) / k1)(np.sqrt(((q / (r + k)) ** 2).sum(1)), np.sqrt(((q / (r + k) ** 2) ** 2).sum(1)) + 1e-9))(p - c_).astype(F); oj = PI['ojo']
    cz = c + (0, .002, .004)
    def casco(p):
        X, y, z = ej(p); x = np.abs(X); P = S(len(p)); z0 = -c[1]; k = E(p, .024, cz); e2 = oj[2] + .034; frente = z - z0
        bo = np.where(frente > .02, e2 + (frente - .02) * .14, np.where(frente > -.045, e2 + .002, e2 + .002 - (-.045 - frente) * 1.0)); bo = np.maximum(bo, oj[2] - .040); d = np.maximum(cruza(k, bo - y, .004), -E(p, .010, cz)); d = une(d, cruza(np.abs(k + .001) - .0060, np.abs(y - bo - .003) - .0038, .002), .003); P.mas(d, CASCO)
        P.menos(np.maximum(np.abs(x - .036 + (y - c[2]) * .1) - .0011, np.abs(k) - .003), .001); P.menos(np.maximum(np.abs(np.abs(frente + .03) - .035) - .0010, np.maximum(np.abs(k) - .003, .050 - x)), .001)                 # paneles de tela pegada
        P.mas(np.maximum(np.maximum(np.abs(k - .004) - .006, np.abs(y - oj[2] - .055 - frente * .10) - .009), np.maximum(np.abs(frente + .012) - .052, .06 - x)), PLAST, .001)                                                       # riel
        P.mas(K.caja(p, (0, -(z0 + r[1] + .026), c[2] + .048), (.018, .009, .019), .003), PLAST, .002); P.mas(K.caja(p, (0, -(z0 - r[1] - .030), c[2] + .030), (.030, .012, .022), .005), CHAL, .002)
        # audífonos, micrófono, barbuquejo
        a = K.caja(np.stack([x, p[:, 1], p[:, 2]], 1).astype(F), (r[0] + .012, c[1] + .010, oj[2] - .012), (.013, .026, .034), .011); P.mas(a, PLAST); P.mas(K.caja(np.stack([x, p[:, 1], p[:, 2]], 1).astype(F), (r[0] + .025, c[1] + .010, oj[2] - .012), (.003, .014, .020), .003), CORREA, .002)
        P.mas(K.cadena(p, [(-r[0] - .010, c[1] + .004, oj[2] - .034), (-r[0] * .86, -(z0 + .045), oj[2] - .066), (-.030, -(z0 + r[1] + .006), oj[2] - .074)], [.0030, .0026, .0062], .003), PLAST)
        P.mas(np.maximum(np.abs(PI['cab'](p) - .006) - .0022, np.maximum(np.abs(frente - .012 - (y - oj[2]) * -.25) - .008, y - oj[2])), CORREA)
        # gafas de una sola lente, con marco ancho y banda
        g = PI['cab'](p); al = y - oj[2] + .001; nz = np.maximum(.013 - x, 0) * 1.1 * (al < 0); an = np.abs(al) - .026 + nz; P.mas(np.maximum(np.maximum(np.abs(g - .017) - .0135, an), .040 - frente), PLAST, .001); P.mas(np.maximum(np.maximum(np.abs(g - .024) - .0100, an + .0075), .046 - frente), LENTE)
        P.mas(np.maximum(np.maximum(np.abs(E(p, .029, cz)) - .0022, np.abs(al - .010 + frente * .05) - .011), frente - .050), CORREA)
        return P.d, P.m
    def eq_casco(p): X, y, z = ej(p); fr = z + c[1]; k = np.abs(E(p, .0265, cz)) - .0022; return np.minimum(np.maximum(k, np.abs(y - c[2] - .036 - fr * .05) - .0095), np.maximum(np.maximum(k, np.abs(X) - .013), np.maximum(c[2] + .036 - y, -9))), np.full(len(p), BLANCO, np.int8)
    def eq_cuerpo(p):
        X, y, z = ej(p); x = np.abs(X); d = D(p); q = np.stack([-x, p[:, 1], p[:, 2]], 1); b, a = H['brazoD'], H['antebrazoD']; t = ((q - b) @ (a - b)) / ((a - b) @ (a - b))
        br = np.maximum(np.maximum(np.abs(d - .004) - .0036, np.abs(t - .46) - .125), .22 - x); pe = np.maximum(np.maximum(np.abs(d - .0285) - .0030, np.abs(y - yv - .108) - .017), np.maximum(np.abs(X - .045) - .058, .02 - z)); es = np.maximum(np.maximum(np.abs(d - .0915) - .0034, np.abs(y - yv - .118) - .020), np.maximum(x - .088, z + .02))
        return np.minimum(np.minimum(br, pe), es), np.full(len(p), BLANCO, np.int8)
    def eq_piernas(p): X, y, z = ej(p); x = np.abs(X); m = me(.60); d = D(p); return np.maximum(np.maximum(np.abs(d - .004) - .0036, np.abs(y - m[2]) - .021), .012 - x), np.full(len(p), BLANCO, np.int8)
    def bolsillo(q, w, al, y0, d, lado, g): # caja de fuelle con tapa y botón: q a lo ancho, y0 a lo alto
        cu_ = np.maximum(box(np.abs(q) - w, np.abs(y0) - al, np.abs(d - .010) - .014 - .006 * np.exp(-(q / w) ** 2 - (y0 / al) ** 2), .007) - g * .007, lado); cu_ = cruza(cu_, -(np.maximum(np.abs(np.abs(q) - w * .42) - .0022, .020 - d)), .002)
        return np.minimum(cu_, np.minimum(np.maximum(box(np.abs(q) - w - .004, np.abs(y0 - al + .018) - .024, np.abs(d - .015) - .015, .005) - g * .004, lado), 9.))
    def bolsillosP(p): # muslo izquierdo por fuera, derecho bajo la pistolera, y los de atrás
        X, y, z = ej(p); d = D(p); g = fb(p, 24, 3); mi = md * (-1, 1, 1); ki = r0 * (-1, 1, 1); a = mi + (ki - mi) * .30; b = me(.80); at = H['pelvis']
        r_ = np.minimum(bolsillo(z + a[1] - .008, .066, .070, y - a[2], d, .03 + a[0] - X, g), bolsillo(z + b[1] - .006, .058, .046, y - b[2] - .006, d, X - b[0] + .03, g)); r_ = np.minimum(r_, np.maximum(bolsillo(np.abs(X) - .082, .046, .056, y - at[2] + .060, d + .004, z + .03, g), 0 * d - 9)); return r_, np.full(len(p), UNIF, np.int8)
    def bolsillosB(p): # hombros
        X, y, z = ej(p); d = D(p); q = np.stack([-np.abs(X), p[:, 1], p[:, 2]], 1); b, a = H['brazoD'], H['antebrazoD']; e = (a - b) / np.linalg.norm(a - b); t = (q - b) @ e; ar = np.cross(e, (0, 1, 0)); ar = ar if ar[2] > 0 else -ar; return np.maximum(bolsillo((q - b)[:, 1] + .004, .046, .042, .052 - t, d + .002, .01 - (q - b) @ ar, fb(p, 24, 3)), .19 - np.abs(X)), np.full(len(p), UNIF, np.int8)
    L = lambda c_, *h: (np.array(c_) - h, np.array(c_) + h); hx = H['pelvis']; k = H['piernaD']; e = H['antebrazoD']
    P = {'casco': (casco, L(c + (0, 0, -.030), .135, .185, .170), 'cabeza', 2500, .0016), 'eq_casco': (eq_casco, L(c, .125, .155, .150), 'cabeza', 420, .0014), 'chaleco': (chaleco, L((0, 0, yv), .26, .27, .27), 'pecho', 3300, .0020), 'cinturon': (cinturon, L((0, 0, yc - .015), .25, .24, .10), 'pelvis', 1100, .0020), 'funda': (funda, L((me(.42)[0] - .02, me(.42)[1], me(.42)[2] + .01), .14, .16, .15), 'musloD', 420, .0018),
         'bolsillosP': (bolsillosP, ((-.30, -.22, me(.80)[2] - .08), (.30, .26, H['pelvis'][2] + .03)), None, 800, .0022), 'bolsillosB': (bolsillosB, ((-.46, -.16, H['brazoD'][2] - .20), (.46, .16, H['brazoD'][2] + .10)), None, 420, .0022),
         'eq_cuerpo': (eq_cuerpo, ((-.46, -.24, yv - .17), (.46, .26, yv + .20)), None, 620, .0018), 'eq_piernas': (eq_piernas, ((-.28, -.18, me(.6)[2] - .035), (.28, .20, me(.6)[2] + .035)), None, 260, .0018)}
    for s, l in ((1, 'D'), (-1, 'I')): P['rodillera' + l] = (rodillera(s), L(k * (s, 1, 1), .10, .13, .10), 'pierna' + l, 300, .0018); P['codera' + l] = (codera(s), L(e * (s, 1, 1), .075, .085, .075), 'antebrazo' + l, 130, .0018)
    return P


def mallar(f, lo, hi, paso, B=8):
    """Superficie de una forma por distancias, sin evaluar donde no hay nada."""
    from skimage.measure import marching_cubes
    lo = np.array(lo, F); n = (np.ceil((np.array(hi) - lo) / paso / B)).astype(int) * B; nb = n // B; ib = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing='ij'), -1).reshape(-1, 3); d = f((lo + (ib * B + (B - 1) / 2) * paso).astype(F))[0]; ce = np.abs(d) < B * paso * 1.5
    vol = np.repeat(np.repeat(np.repeat(np.asarray(d, F).reshape(nb), B, 0), B, 1), B, 2).copy(); o = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3); ic = ib[ce]
    for s in range(0, len(ic), 300): i = (ic[s:s + 300, None] * B + o).reshape(-1, 3); vol[i[:, 0], i[:, 1], i[:, 2]] = f((lo + i * paso).astype(F))[0]
    vol[[0, -1]] = vol[:, [0, -1]] = vol[:, :, [0, -1]] = 1e-3; v, t, _, _ = marching_cubes(vol, 0.); return v * paso + lo, t


def liviana(v, t, tri, tmp):
    """La misma forma con pocos triángulos (meshoptimizer)."""
    a, b = tmp + '.fina', tmp + '.leve'; open(a, 'wb').write(np.array([len(v), len(t)], np.uint32).tobytes() + v.astype(F).tobytes() + t.astype(np.uint32).tobytes()); e = subprocess.run(['node', A_ + '/../armas3d/simplifica.mjs', a, b, str(tri)], capture_output=True, text=True)
    if e.returncode: raise RuntimeError(e.stderr[-400:])
    q = open(b, 'rb').read(); nv, nt = np.frombuffer(q, np.uint32, 2); os.remove(a); os.remove(b); return np.frombuffer(q, F, nv * 3, 8).reshape(-1, 3), np.frombuffer(q, np.uint32, nt * 3, 8 + nv * 12).reshape(-1, 3)


def pintado():
    """Material que lee color y aspereza por punto, con mugre fina y sombra encima."""
    m = Mat('equipo'); a = m.nodo('ShaderNodeAttribute', attribute_name='color'); r = m.nodo('ShaderNodeAttribute', attribute_name='rug').outputs['Fac']; g = m.ruido(420, 4, .65); c = m.mezcla(m.op('MULTIPLY', m.rampa(oclu(m, .02), .25, .9, True), .7), a.outputs['Color'], (.010, .010, .008)); m.relieve(m.op('ADD', g, m.op('MULTIPLY', m.ruido(60, 5), .8)), .0010, .6); m.pon(c, r); return m.m
def uniforme_(m):
    """Tela militar lisa, desteñida en los dobleces. El mismo tono de las mangas del jugador."""
    g = m.ruido(5, 7, .68); return m.mezcla(m.rampa(g, .32, .68), (.070, .073, .052), (.128, .130, .094))
def tejido(n, c1, c2, e=900):
    m = Mat(n); g = m.ruido(9, 7, .7); c = m.mezcla(m.rampa(g, .3, .7), c1, c2); ao = m.rampa(oclu(m, .012), .3, .95, True); c = m.mezcla(m.op('MULTIPLY', ao, .7), c, tuple(x * .25 for x in c1)); c = m.mezcla(m.op('MULTIPLY', m.rampa(m.ruido(30, 6, .7), .52, .75), .35), c, (.16, .135, .10)); m.relieve(m.op('ADD', m.ruido(e, 2), m.op('MULTIPLY', m.ruido(55, 5), 1.6)), .0016, .9); m.pon(c, .88); return m.m


def armar_soldado(rapido=False, tmp='/tmp/sold'):
    limpio(9); V, f, g = C.formar(FORMAS); V = manos_listas(V); M = C.mundo(V); e = 1.80 / M[C.grupo('body')][:, 2].max(); V = M * e; W = np.concatenate([C.pesos18(V), np.zeros((len(V), 1))], 1); H = {k: v * e for k, v in C.huesos(M).items()}; P = {}
    r = random.Random(2)
    cu, us = objeto('cuerpo', V, f, C.grupo('body')); grupos_peso(cu, W, us); cu.data.materials.append(tejido('pasamontanas', (.016, .017, .018), (.040, .041, .042)))
    # pasamontañas: la cara, tapada y un poco más gorda, sin el hueco de los ojos ni la boca
    B = V[us]; ojo_ = (C.cubo(V, 'joint-l-eye') + C.cubo(V, 'joint-r-eye')) / 2; hc = H['cuello'][2]; cab = B[:, 2] > hc + .02; q = co(cu); ed = np.empty(len(cu.data.edges) * 2, int); cu.data.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2); gr = np.bincount(ed.ravel(), minlength=len(q))[:, None]; ore = np.abs(q[:, 0]) > .066
    for k in range(26): m = np.zeros_like(q); np.add.at(m, ed[:, 0], q[ed[:, 1]]); np.add.at(m, ed[:, 1], q[ed[:, 0]]); u_ = cab & ((k < 9) | ore); q[u_] = q[u_] * .4 + (m / gr)[u_] * .6
    pon_co(cu, q); q += nor(cu) * np.where(cab, .0060, 0)[:, None]; pon_co(cu, q); subdiv(cu, 1 if rapido else 2); q = co(cu); q += nor(cu) * (.0022 * ruido3(q * (1, 1, 2.6), 30, 4) * (q[:, 2] > hc - .03))[:, None]; pon_co(cu, q); P['cuerpo'] = cu
    cr_ = q[(q[:, 2] > ojo_[2] + .035)]; c0 = np.array([0, (cr_[:, 1].min() + cr_[:, 1].max()) / 2, ojo_[2] + .030]); r0 = np.array([np.abs(cr_[:, 0]).max(), (cr_[:, 1].max() - cr_[:, 1].min()) / 2, cr_[:, 2].max() - c0[2]])
    # uniforme: el cuerpo inflado, cae con física
    tg = C.grupo('helper-tights'); w = W[tg]; x = V[tg]; tr = w[:, [I_('pecho'), I_('vientre'), I_('pelvis')]].sum(1); br = w[:, [I_('brazoD'), I_('brazoI'), I_('antebrazoD'), I_('antebrazoI')]].sum(1); mu = w[:, [I_('musloD'), I_('musloI'), I_('piernaD'), I_('piernaI')]].sum(1); zc = H['pelvis'][2]; mn = abs(H['manoD'][0])
    zr = H['piernaD'][2]; cin = lambda z, *k: np.max([np.exp(-((z - a) / .016) ** 2) for a in k], 0)     # dónde aprietan las correas: ahí la tela se recoge y encima hace bolsa
    def camo(m): return m.nodo('ShaderNodeAttribute', attribute_name='camo').outputs['Color']
    def prenda(n, sel, infla, fijo, rig):
        o, u = objeto(n, V, f, tg[sel]); grupos_peso(o, W, u); q, nn = co(o), nor(o); pon_co(o, q + nn * infla(q)[:, None]); subdiv(o, 2); q = co(o); q += nor(o) * (.0100 * ruido3(q, 11, 3) + .005 * ruido3(q, 26, 1))[:, None]; pon_co(o, q); o.data.materials.append(tela(n, camo, [(0, 0, -9, .01)], 900, .92, .38, .7)); P[n] = o; return o, fijo(co(o)), rig
    ent = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1); yv_ = hc - .185
    cam_ = prenda('camisa', ((tr > .5) & (x[:, 2] > zc - .06) | (br > .3)) & (x[:, 2] < hc + .03) & (np.abs(x[:, 0]) < mn - .012), lambda q: .013 + .016 * (np.abs(q[:, 0]) > .20) * ent(mn - np.abs(q[:, 0]), .03, .08) + .010 * ent(yv_ - .10 - q[:, 2], 0, .05) * ent(q[:, 2] - zc, .03, .07),
        lambda q: np.max([np.clip((q[:, 2] - (hc - .02)) / .02, 0, 1) * (np.abs(q[:, 0]) < .1), np.clip((np.abs(q[:, 0]) - (mn - .045)) / .02, 0, 1), .8 * (np.abs(q[:, 0]) < .15) * (q[:, 2] > yv_ - .13), 1. * (q[:, 2] < zc + .055) * (np.abs(q[:, 0]) < .25)], 0), .75)
    pan = prenda('pantalon', ((mu > .4) | (w[:, I_('pelvis')] > .35)) & (x[:, 2] < zc + .09) & (x[:, 2] > .19), lambda q: (.012 + .026 * ent(q[:, 2], .20, .28) * ent(zc - q[:, 2], .02, .12)) * (1 - .75 * cin(q[:, 2], zr + .058, zr - .040)),
        lambda q: np.max([ent(q[:, 2], zc + .04, zc + .065), ent(.235 - q[:, 2], 0, .02), .9 * cin(q[:, 2], zr + .058, zr - .040)], 0), .9)
    ch, _ = objeto('choque', V, f, C.grupo('body')); subdiv(ch, 1); coser([cam_, pan], ch, 14 if rapido else 34, .13); bpy.data.objects.remove(ch)
    for k in ('camisa', 'pantalon'):
        if not rapido: subdiv(P[k], 1)
        a = P[k].data.attributes.new('camo', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([camuflaje(co(P[k])), np.ones((len(P[k].data.vertices), 1), F)], 1).astype(F).ravel())
    # botas: el pie y la caña, más gordas, con suela
    F_ = np.where(((W[:13380, I_('pieD')] + W[:13380, I_('pieI')] > .35) | (V[:13380, 2] < .255)) & (V[:13380, 2] < .255))[0]; o, u = objeto('zapatos', V, f, F_); grupos_peso(o, W, u); q, nn = co(o), nor(o); pon_co(o, q + nn * .013); tapar(o); W3 = pesos_de(o); q3 = co(o); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0055; m = o.modifiers.new('l', 'SMOOTH'); m.factor = .6; m.iterations = 20; aplica(o); q = co(o); nn = nor(o)
    s_ = q[:, 2] < .034; q += nn * np.where(s_, .0095, .004)[:, None] ; cor = np.abs(((q[:, 2] - .085) / .017) % 1 - .5) < .20; ce = np.sign(q[:, 0]) * abs(H['pieD'][0]); q += nn * (.0032 * cor * (np.abs(q[:, 0] - ce * 1.12) < .024) * (nn[:, 1] < -.3) * (q[:, 2] > .08) * (q[:, 2] < .225))[:, None]; q += nn * (.004 * (np.abs(q[:, 2] - .236) < .012))[:, None]; q[:, 2] = np.where(q[:, 2] < .016, q[:, 2] * .25 + .001, q[:, 2]); pon_co(o, q)
    kd = cKDTree(q3); o.vertex_groups.clear(); grupos_peso(o, W3[kd.query(q)[1]], np.arange(len(q))); o.data.materials.clear(); m = Mat('bota'); g_ = m.ruido(16, 8, .7); z_ = m.eje(m.pos(), 2); c = m.mezcla(m.rampa(g_, .35, .7), (.030, .024, .018), (.070, .055, .040)); c = m.mezcla(m.op('MULTIPLY', m.rampa(z_, .02, .16, True), m.rampa(m.ruido(9, 6, .7), .35, .65)), c, (.150, .125, .090)); c = m.mezcla(m.rampa(z_, .026, .032, True), c, (.012, .012, .012)); m.relieve(m.op('ADD', m.celdas(210), g_), .0016, .7); o.data.materials.append(m.pon(c, .72)); P['zapatos'] = o
    # guantes: la mano, con refuerzos y dedos listos para agarrar
    for l, s in (('D', -1), ('I', 1)):
        i = np.where((V[:13380, 0] * s > 0) & (W[:13380, I_('mano' + l)] > .02) & (np.abs(V[:13380, 0]) > mn - .035))[0]; o, u = objeto('guante' + l, V, f, i); grupos_peso(o, W, u); subdiv(o, 2); q = co(o); nn = nor(o); q += nn * .0026; pon_co(o, q); o.data.materials.append(tejido('guante' + l, (.024, .025, .026), (.058, .058, .056))); P['guante' + l] = o
    D = Cuerpo([P['camisa'], P['pantalon'], P['zapatos']]); Dc = Cuerpo([P['cuerpo']], .005, 1.2, hc); mat = pintado(); livianas = {}
    for n, (fn, (lo, hi), hu, tri, paso) in equipo(H, D, (c0, r0), dict(ojo=ojo_, cab=Dc)).items():
        v, t = mallar(fn, lo, hi, paso * (1.6 if rapido else 1)); o = malla(n, v, t, mat, True); m = fn(v.astype(F))[1]; nn = nor(o); fr = fn((v + nn * .004).astype(F))[0]; bor = np.clip((fr - .0030) / .0010, -1, 1) if len(v) else 0      # 1 en lo que sobresale
        n1, n2, n3 = (K.fbm(v.astype(F), *a) for a in ((60, 4), (300, 3), (14, 4))); d1 = fn((v - nn * .004).astype(F))[0]; con = np.clip((d1 + .004) / .0016 - .15, 0, 1); fil = np.clip(con + (n2 - .5) * 1.2 + (n1 - .5) * 1.2 - .25, 0, 1); c = COL[m] * (1 + (n1 - .5) * .7)[:, None] * (1 + (n2 - .5) * .3)[:, None]; cl = COL[m] * 1.4 + .040; c += (cl - c) * (fil * np.where(m == LENTE, 0, .55))[:, None]; c += (np.array([.19, .155, .105]) - c) * (np.clip((n3 - .47) * 3.2, 0, 1) * np.where(m == LENTE, .10, np.where(m == BLANCO, .10, .20)))[:, None]; c = np.where((m == UNIF)[:, None], camuflaje(v) * (1 + (n2 - .5) * .5)[:, None] * (.80 + .25 * con)[:, None], c)
        if n[:3] == 'eq_': c *= (1 - .35 * np.clip((n1 - .52) * 6, 0, 1))[:, None]
        a = o.data.attributes.new('color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([np.clip(c, 0, 1), np.ones((len(v), 1))], 1).astype(F).ravel()); atr(o, 'rug', np.clip(RUG[m] + (n1 - .5) * .2 - fil * .08, .05, 1)); P[n] = o
        if not rapido: lv, lt = liviana(v, t, tri, tmp + n); b = malla('b_' + n, lv, lt, None, True); livianas[n] = (b, hu)
    return P, H, (V, W), livianas


def rifle(P, H, bajar):
    """El mismo rifle del jugador, en una pieza: detallado (con sus texturas) y liviano. El hueso queda entre las dos manos."""
    H['arma'] = H['pecho'] + np.array([0, -.254, .075]); of = np.array([0, -.074, .120]); V_, T_, U_, n = [], [], [], 0
    for k in ('cajon', 'corredera', 'canon', 'culata', 'pistolete', 'guardamanos', 'cargador', 'mira_cerco'):
        q = np.load(f'{ARMAS}/rifle/{k}.npz'); v = q['v'] - of; V_.append(np.stack([-v[:, 0], -v[:, 2], v[:, 1]], 1) + H['arma']); T_.append(q['t'][:, ::-1].astype(int) + n); U_.append(q['uv'][q['t'][:, ::-1].ravel()]); n += len(v)
    m = Mat('rifle'); im = lambda c: (lambda t: (setattr(t, 'image', bpy.data.images.load(f'{ARMAS}/rifle/arma_{c}.png')), t)[1])(m.nodo('ShaderNodeTexImage')); uv = m.nodo('ShaderNodeUVMap', uv_map='uv0').outputs[0]; a, b = im('color'), im('orm'); b.image.colorspace_settings.name = 'Non-Color'; [m.L.new(uv, x.inputs[0]) for x in (a, b)]; s = m.nodo('ShaderNodeSeparateColor'); m.L.new(b.outputs[0], s.inputs[0])
    m.pon(m.mezcla(m.op('MULTIPLY', s.outputs[2], .45), a.outputs[0], (.030, .031, .033)), s.outputs[1]); o = malla('rifle', np.concatenate(V_), np.concatenate(T_), m.m, True); u = o.data.uv_layers.new(name='uv0'); q = np.concatenate(U_).copy(); q[:, 1] = 1 - q[:, 1]; u.data.foreach_set('uv', q.astype(F).ravel()); P['rifle'] = o
    e = o.copy(); e.data = o.data.copy(); bpy.context.scene.collection.objects.link(e); w = e.modifiers.new('w', 'WELD'); w.merge_threshold = .0004; aplica(e); bajar(e, 1500); e.data.materials.clear(); g = e.vertex_groups.new(name='arma'); g.add(list(range(len(e.data.vertices))), 1, 'REPLACE'); return o, e


if __name__ == '__main__':
    P, H, _, _ = armar_soldado('--fino' not in sys.argv); s = bpy.context.scene; sal = sys.argv[1]
    for k, o in P.items(): print('PIEZA', k, len(o.data.polygons), co(o).min(0).round(2), co(o).max(0).round(2))
    rect((-1.6, -2.4, 2.6), (.6, 1, -.5), (1, .95, .88), 75, (1.2, 1.2)); rect((2.2, 1.6, 2.2), (-1, -.8, -.4), (.55, .7, 1), 130, (.8, 1.8)); rect((1.8, -2.2, 1.0), (-.7, 1, .1), (.8, .85, 1), 22, (1.5, 1.5)); malla('p', [(-4, -4, 0), (4, -4, 0), (4, 4, 0), (-4, 4, 0)], [(0, 1, 2, 3)], concreto('piso', (.12, .12, .12)))
    s.cycles.samples = 24; s.cycles.use_denoising = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .8
    def cam(de, a, fov, w, h, f): cd = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cd); s.collection.objects.link(o); s.camera = o; o.location = de; o.rotation_euler = (Vector(a) - Vector(de)).to_track_quat('-Z', 'Y').to_euler(); cd.angle = math.radians(fov); s.render.resolution_x, s.render.resolution_y = w, h; s.render.filepath = f; bpy.ops.render.render(write_still=True)
    s.render.engine = 'CYCLES'; cam((-1.3, -3.3, 1.35), (0, 0, .92), 33, 560, 900, sal.replace('.png', '_a.png')); cam((1.6, 3.0, 1.6), (0, 0, .92), 33, 560, 900, sal.replace('.png', '_b.png')); cam((-.35, -1.05, 1.62), (0, 0, 1.50), 34, 700, 900, sal.replace('.png', '_c.png'))
