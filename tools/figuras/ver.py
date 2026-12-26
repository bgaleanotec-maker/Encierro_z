"""Vista rápida. python ver.py caminante franela salida.png [cuerpo|cara|manos|espalda] [muestras] [--fino]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zombi import *
tipo, ropa, sal, plano = sys.argv[1:5]; spp = int(sys.argv[5]) if len(sys.argv) > 5 else 24
cab = os.environ.get('CAB') or None; P, H = armar(tipo, ropa, '--fino' not in sys.argv, cab); s = bpy.context.scene
P.pop('_')
for k, o in P.items(): print('PIEZA', k, len(o.data.vertices), len(o.data.polygons))
if '--guardar' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=sal[:-4] + '.blend')
rect((-1.6, -2.4, 2.6), (.6, 1, -.5), (1, .95, .88), 75, (1.2, 1.2)); rect((2.2, 1.6, 2.2), (-1, -.8, -.4), (.55, .7, 1), 130, (.8, 1.8)); rect((1.8, -2.2, 1.0), (-.7, 1, .1), (.8, .85, 1), 22, (1.5, 1.5)); cielo((.06, .07, .08), .6)
malla('p', [(-4, -4, 0), (4, -4, 0), (4, 4, 0), (-4, 4, 0)], [(0, 1, 2, 3)], concreto('piso', (.12, .12, .12)))
def cam(de, a, fov, w, h, f):
    cd = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cd); s.collection.objects.link(o); s.camera = o; o.location = de; o.rotation_euler = (Vector(a) - Vector(de)).to_track_quat('-Z', 'Y').to_euler(); cd.angle = math.radians(fov); s.render.resolution_x, s.render.resolution_y = w, h; s.render.filepath = f; bpy.ops.render.render(write_still=True)
s.cycles.samples = spp; s.cycles.use_denoising = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .6
z = H['cabeza'][2] + .06
if 'cuerpo' in plano: cam((-.9, -3.4, 1.35), (0, 0, .92), 33, 520, 900, sal)
if 'cara' in plano: cam((-.22, -.80, z + .02), (0, 0, z), 24, 700, 800, sal.replace('.png', '_cara.png'))
if 'espalda' in plano: cam((1.2, 3.2, 1.5), (0, 0, .92), 33, 520, 900, sal.replace('.png', '_esp.png'))
if 'manos' in plano: q = H['manoD']; cam((q[0] - .1, q[1] - .55, q[2] + .1), tuple(q + np.array([0, -.05, -.03])), 30, 700, 600, sal.replace('.png', '_mano.png'))
