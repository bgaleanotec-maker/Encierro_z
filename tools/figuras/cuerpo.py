"""Cuerpo humano de base (malla de MakeHuman, licencia CC0) con las formas que se pidan. Metros, z arriba, el frente es -y.
Los datos salen del paquete anny de PyPI (carpeta anny/data/mpfb2); MPFB2 dice dónde quedaron descomprimidos."""
import os, json, gzip, numpy as np
D = os.environ.get('MPFB2', '/home/claude/mh/dl/a/anny/data/mpfb2'); F = np.float64
GR = json.load(open(D + '/mesh_metadata/basemesh_vertex_groups.json'))
def base():
    v, f, g, act = [], [], [], ''
    for l in open(D + '/3dobjs/base.obj'):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): act = l.split()[1]
        elif l.startswith('f '): f.append([int(x.split('/')[0]) - 1 for x in l.split()[1:]]); g.append(act)
    return np.array(v, F), f, np.array(g)
def objetivo(n, V, k=1.):
    p = f'{D}/targets/{n}.target.gz'
    a = np.array([[float(x) for x in l.split()] for l in gzip.open(p, 'rt') if l.strip() and l[0] != '#'], F).reshape(-1, 4); V[a[:, 0].astype(int)] += a[:, 1:4] * k
def formar(formas):
    V, f, g = base()
    for n, k in formas: objetivo(n, V, k)
    return V, f, g
def cubo(V, n): a, b = GR[n][0]; return V[a:b + 1].mean(0)
def grupo(n): a, b = GR[n][0]; return np.arange(a, b + 1)
def pesos(rig): return json.load(open(f'{D}/rigs/standard/weights.{rig}.json'))['weights']
def rig(n): r = json.load(open(f'{D}/rigs/standard/rig.{n}.json')); return r.get('bones', r)
def mundo(V):
    """De MakeHuman (dm, y arriba, z al frente) a metros con z arriba y el frente en -y; pies en 0."""
    W = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1) * .1; W[:, 2] -= cubo(W, 'joint-ground')[2]; return W
def rot(eje, a):
    e = np.array(eje, F); e /= np.linalg.norm(e); K = np.array([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def posar(V, giros, r='game_engine', rp=None):
    """giros: {hueso: (eje, ángulo)} en el espacio del cuerpo. Mueve la malla entera (con sus ayudas)."""
    B, W = rig(r), pesos(rp or r); O = {}
    def cab(b, k): h = B[b][k]; return cubo(V, h['cube_name']) if h['strategy'] == 'CUBE' else V[h['vertex_index']] if h['strategy'] == 'VERTEX' else V[h['vertex_indices']].mean(0)
    def total(b):
        if b in O: return O[b]
        P = B[b].get('parent'); M = total(P) if P else np.eye(4); L = np.eye(4)
        if b in giros: h = cab(b, 'head'); L[:3, :3] = rot(*giros[b]); L[:3, 3] = h - L[:3, :3] @ h
        O[b] = M @ L; return O[b]
    S = np.zeros((len(V), 4, 4)); T = np.zeros(len(V))
    for b, l in W.items():
        if b not in B: continue
        a = np.array(l, F).reshape(-1, 2)
        if len(a): S[a[:, 0].astype(int)] += a[:, 1][:, None, None] * total(b); T[a[:, 0].astype(int)] += a[:, 1]
    m = T > 1e-6; S[m] /= T[m][:, None, None]; S[~m] = np.eye(4); return np.einsum('nij,nj->ni', S, np.concatenate([V, np.ones((len(V), 1))], 1))[:, :3]
# los 18 huesos del juego y de qué huesos del cuerpo salen
MAPA = {'pelvis': ['pelvis'], 'vientre': ['spine_01'], 'pecho': ['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'], 'cuello': ['neck_01'], 'cabeza': ['head']}
for l, L in (('l', 'I'), ('r', 'D')): # la izquierda del cuerpo es I
    MAPA.update({'brazo' + L: ['upperarm_' + l], 'antebrazo' + L: ['lowerarm_' + l], 'mano' + L: ['hand_' + l] + [f'{d}_0{k}_{l}' for d in ('thumb', 'index', 'middle', 'ring', 'pinky') for k in (1, 2, 3)], 'muslo' + L: ['thigh_' + l], 'pierna' + L: ['calf_' + l], 'pie' + L: ['foot_' + l, 'ball_' + l]})
ORDEN = ['pelvis', 'vientre', 'pecho', 'cuello', 'cabeza', 'quijada', 'brazoD', 'antebrazoD', 'manoD', 'musloD', 'piernaD', 'pieD', 'brazoI', 'antebrazoI', 'manoI', 'musloI', 'piernaI', 'pieI']
PADRE = dict(pelvis=None, vientre='pelvis', pecho='vientre', cuello='pecho', cabeza='cuello', quijada='cabeza', **{a + l: b + (l if b not in ('pecho', 'pelvis') else '') for l in 'DI' for a, b in (('brazo', 'pecho'), ('antebrazo', 'brazo'), ('mano', 'antebrazo'), ('muslo', 'pelvis'), ('pierna', 'muslo'), ('pie', 'pierna'))})
def pesos18(V):
    n = len(V); W = np.zeros((n, 18)); P = pesos('game_engine')
    for h, l in MAPA.items():
        for b in l:
            a = np.array(P.get(b, []), F).reshape(-1, 2); np.add.at(W[:, ORDEN.index(h)], a[:, 0].astype(int), a[:, 1])
    j = np.zeros(n); a = np.array(pesos('default')['jaw'], F).reshape(-1, 2); j[a[:, 0].astype(int)] = a[:, 1]
    lt = grupo('helper-lower-teeth'); j[lt] = 1; j[grupo('helper-tongue')] = 1; q, c = ORDEN.index('quijada'), ORDEN.index('cabeza')
    for h in ('helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue', 'helper-l-eye', 'helper-r-eye', 'helper-hair'): W[grupo(h)] = 0; W[grupo(h), c] = 1
    W[:, q] = W[:, c] * j; W[:, c] *= 1 - j; W /= np.maximum(W.sum(1, keepdims=True), 1e-9); return W
def huesos(V):
    """Posición de cada hueso del juego, en metros (z arriba)."""
    B = rig('game_engine'); G = {h: l[0] for h, l in MAPA.items()}; P = {}
    for h, b in G.items(): P[h] = cubo(V, B[b]['head']['cube_name'])
    P['quijada'] = cubo(V, 'joint-mouth'); return P
