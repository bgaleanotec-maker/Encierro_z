"""Fotografía un lugar en 360 grados desde los ojos del jugador: seis caras de un cubo, por grupos de luces.
python render.py niebla salida/ lado muestras [caras NESOUD] [grupos ABC]
Grupos: A = luz fija · B = luz que parpadea o gira · C = la linterna del jugador (sin recortar: el juego la recorta)."""
import sys, os, importlib, math, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy; from mathutils import Vector
import base as B, OpenEXR
lugar, sal, lado, spp = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); caras = sys.argv[5] if len(sys.argv) > 5 else 'NESOUD'; grupos = sys.argv[6] if len(sys.argv) > 6 else 'ABC'
MIRA = dict(N=((0, 1, 0), 0), E=((1, 0, 0), 0), S=((0, -1, 0), 0), O=((-1, 0, 0), 0), U=((0, 0, 1), 0), D=((0, 0, -1), 0))
os.makedirs(sal, exist_ok=True); L = importlib.import_module(lugar); s = B.limpio(L.SEMILLA)
luces = L.armar()       # {'A': [objetos], 'B': [...]} ; el cielo va en A
s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .03
s.cycles.max_bounces = 5; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 3; s.cycles.transmission_bounces = 4; s.cycles.transparent_max_bounces = 12; s.cycles.sample_clamp_indirect = 4; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False; s.cycles.blur_glossy = .5
s.render.use_persistent_data = True; s.view_settings.view_transform = 'Raw' if 'Raw' in [x.identifier for x in s.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); s.collection.objects.link(cam); s.camera = cam; cam.location = (0, 0, B.OJO); cd.clip_start = .03; cd.clip_end = 400; cd.sensor_width = cd.sensor_height = 36
s.render.resolution_x = s.render.resolution_y = lado; s.render.resolution_percentage = 100
vl = s.view_layers[0]; vl.use_pass_z = True
i = s.render.image_settings
try: i.media_type = 'MULTI_LAYER_IMAGE'
except Exception: pass
i.file_format = 'OPEN_EXR_MULTILAYER'; i.color_depth = '16'; i.exr_codec = 'ZIP'
fondo = next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND'); f0 = fondo.inputs[1].default_value
def quedan(g):
    for k, l in luces.items():
        for o in l: o.hide_render = k != g
    fondo.inputs[1].default_value = f0 if g == 'A' else 0
    for m, g2, f in L.BRILLOS if hasattr(L, 'BRILLOS') else []:   # materiales que emiten: solo con su grupo
        next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Emission Strength'].default_value = f if g2 == g else 0
if 'C' in grupos: # la linterna va un poco a la derecha y abajo del ojo: así deja sombras
    luces['C'] = [B.foco((.22, .0, B.OJO - .16), (1, .93, .82), 900, .035, 'linterna')]
CB = 80 # abre un poquito más de 90 grados y se recorta: sin costuras
for g in grupos:
    if g != 'C' and not luces.get(g) and g != 'A': continue
    quedan(g); s.cycles.samples = spp if g != 'C' else max(16, spp // 2)
    l2 = lado if g == 'A' or lado <= 512 else getattr(L, 'LADO', {}).get(g, lado // 2); s.render.resolution_x = s.render.resolution_y = l2
    for c in caras:
        l3 = l2 // 2 if c == 'U' and l2 > 512 else l2; s.render.resolution_x = s.render.resolution_y = l3 # el techo o el cielo, a la mitad
        t = time.time(); d = Vector(MIRA[c][0]); r = d.to_track_quat('-Z', 'Y') if c in 'NESO' else None
        cam.rotation_mode = 'XYZ'; cam.rotation_euler = r.to_euler() if r else ((math.pi, 0, 0) if c == 'U' else (0, 0, 0)); cd.lens_unit = 'FOV'; cd.angle = math.pi / 2
        f = f'{sal}/{g}_{c}.exr'; s.render.filepath = f; bpy.ops.render.render(write_still=True); print('CARA', g, c, l2, round(time.time() - t), 's', flush=True)
        ch = {}; [ch.update({(p_.name() or '') + '/' + k: v for k, v in p_.channels.items()}) for p_ in OpenEXR.File(f, separate_channels=False).parts] # una parte por pase
        cm = next((v.pixels for k, v in ch.items() if 'Combined' in k), None); z = next((v.pixels for k, v in ch.items() if 'Depth' in k or k.split('.')[-1] in 'ZV' or '.Z' in k), None)
        if cm is None or z is None: print('ERROR canales:', list(ch)); sys.exit(1)
        if z.ndim == 3: z = z[..., 0]
        q = (np.arange(l3) + .5) / l3 * 2 - 1; z = z * np.sqrt(1 + q[None] ** 2 + q[:, None] ** 2) # distancia real, no a lo hondo
        np.savez(f'{sal}/{g}_{c}.npz', c=cm[..., :3].astype(np.float16), z=np.minimum(z, 1000).astype(np.float16)); os.remove(f)
