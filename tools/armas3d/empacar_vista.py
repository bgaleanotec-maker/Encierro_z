"""Une en un GLB, sin librerías, lo que el jugador ve de sí mismo. python empacar_vista.py garra|golpe TRABAJO salida.glb

garra: una sola malla sirve para las dos manos; la izquierda es un nodo en espejo. Lleva la otra postura (dedos
cerrados) como diferencia de cada punto, y el juego mezcla las dos.
golpe: el puño y la pierna, cada uno por su lado; la pierna sale ya acostada, con la punta hacia arriba.
"""
import sys, json, struct, os, numpy as np
from concurrent.futures import ThreadPoolExecutor
from avif import guardar

QUE, T, SAL = sys.argv[1:4]
ATLAS = 'zombi' if QUE == 'garra' else 'mano'
TEX = [('color', 0, -1), ('normal', 0, -8), ('orm', 512, -2)]      # nombre, lado máximo, calidad extra
with ThreadPoolExecutor(3) as e: list(e.map(lambda k: guardar(f'{T}/{ATLAS}_{k[0]}.png', f'{T}/{k[0]}.avif', k[0], k[1], k[2]), TEX))

bin_, vistas, acc = bytearray(), [], []
def vista(b, destino=None, paso=None):
    while len(bin_) % 4: bin_.append(0)
    vistas.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b), **({'byteStride': paso} if paso else {}), **({'target': destino} if destino else {})}); bin_.extend(b); return len(vistas) - 1
def atributo(a, comp, tipo, norm=False, **k):
    n = a.shape[1]; q = a
    if a.itemsize * n % 4: q = np.concatenate([a, np.zeros((len(a), (4 - a.itemsize * n % 4) // a.itemsize), a.dtype)], 1)
    acc.append({'bufferView': vista(q.tobytes(), 34962, q.itemsize * q.shape[1]), 'componentType': comp, 'count': len(a), 'type': tipo, **({'normalized': True} if norm else {}), **k}); return len(acc) - 1

def normales(v, t):
    f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n = np.zeros_like(v)
    _, iv = np.unique(np.round(v * 1e6).astype(int), axis=0, return_inverse=True); iv = iv.ravel(); s = np.zeros((iv.max() + 1, 3))      # por posición: sin costura entre islas
    for j in range(3): np.add.at(s, iv[t[:, j]], f)
    n = s[iv]; return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-20)

if QUE == 'garra': import garra
Z = np.array([1, 1, -1.0]); mallas = []; tri = 0
def malla(nombres, cierra, E=.32, mover=None):
    global tri
    V, N, U, I, V2 = [], [], [], [], []; o = 0
    for n in nombres:
        z = np.load(f'{T}/{n}.npz'); v, nn = z['v'].astype(float), z['n'].astype(float)
        if mover: v, nn = mover(v, True), mover(nn, False)
        V.append(v); N.append(nn); U.append(z['uv']); I.append(z['t'].astype(int) + o); V2.append(garra.cerrada(v) if cierra and n == 'brazo' else v); o += len(v)
    v, n, uv, t, v2 = (np.concatenate(k) for k in (V, N, U, I, V2)); s16 = lambda a: np.clip(np.round(a / E * 32767), -32767, 32767).astype(np.int16); s8 = lambda a: np.clip(np.round(a * 127), -127, 127).astype(np.int8)
    P = v * Z / E
    pr = {'attributes': {'POSITION': atributo(s16(v * Z), 5122, 'VEC3', True, min=[float(k) for k in P.min(0)], max=[float(k) for k in P.max(0)]), 'NORMAL': atributo(s8(n * Z), 5120, 'VEC3', True),
                         'TEXCOORD_0': atributo(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16), 5123, 'VEC2', True)}, 'material': 0}
    if cierra:
        d = (v2 - v) * Z; dn = (normales(v2, t) - normales(v, t)) * Z
        pr['targets'] = [{'POSITION': atributo(s16(d), 5122, 'VEC3', True, min=[float(k) for k in (d / E).min(0)], max=[float(k) for k in (d / E).max(0)]), 'NORMAL': atributo(s8(np.clip(dn, -1, 1)), 5120, 'VEC3', True)}]
    ix = t[:, [0, 2, 1]].astype(np.uint16); acc.append({'bufferView': vista(ix.tobytes(), 34963), 'componentType': 5123, 'count': ix.size, 'type': 'SCALAR'}); pr['indices'] = len(acc) - 1; tri += len(ix)
    mallas.append({'name': nombres[0], 'primitives': [pr], **({'weights': [0]} if cierra else {})}); return len(mallas) - 1

if QUE == 'garra':
    a, b = malla(['brazo', 'manga'], True), malla(['pulsera'], False)
    NODOS = [('derecha', a, [.32, .32, .32], 'base'), ('izquierda', a, [-.32, .32, .32], 'manoi'), ('pulsera', b, [.32, .32, .32], 'base')]
else:
    from golpe import LADO
    acuesta = lambda v, punto: np.stack([v[:, 0] - (LADO if punto else 0), v[:, 2], -v[:, 1]], 1)
    NODOS = [('puno', malla(['puno', 'manga_p'], False, .40), [.40] * 3, 'base'), ('pierna', malla(['bota', 'pantalon'], False, .60, acuesta), [.60] * 3, 'manoi')]
geo = len(bin_)
im = [{'name': k[0], 'mimeType': 'image/avif', 'bufferView': vista(open(f'{T}/{k[0]}.avif', 'rb').read())} for k in TEX]
while len(bin_) % 4: bin_.append(0)
G = {'asset': {'version': '2.0', 'generator': 'Encierro Z, tools/armas3d', 'copyright': 'Diseño propio de Encierro Z'},
     'extensionsUsed': ['EXT_texture_avif', 'KHR_mesh_quantization'], 'extensionsRequired': ['EXT_texture_avif', 'KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': list(range(len(NODOS)))}],
     'nodes': [{'name': n, 'mesh': m, 'scale': e, 'extras': {'mueve': g}} for n, m, e, g in NODOS],
     'meshes': mallas, 'accessors': acc, 'bufferViews': vistas, 'buffers': [{'byteLength': len(bin_)}], 'images': im, 'samplers': [{'magFilter': 9729, 'minFilter': 9987}],
     'textures': [{'sampler': 0, 'extensions': {'EXT_texture_avif': {'source': i}}} for i in range(3)],
     'materials': [{'name': 'garra' if QUE == 'garra' else 'mano', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}}, 'normalTexture': {'index': 1}, 'occlusionTexture': {'index': 2}}]}
j = json.dumps(G, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4)
os.makedirs(os.path.dirname(SAL) or '.', exist_ok=True)
open(SAL, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(bin_)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
print(dict(total=os.path.getsize(SAL), geometria=geo, triangulos=tri, **{k[0]: os.path.getsize(f'{T}/{k[0]}.avif') for k in TEX}))
