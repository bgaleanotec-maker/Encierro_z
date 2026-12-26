"""Cómo se revela el apagón. No necesita Blender."""
NIEBLA = dict(dens=.020, alto=6., aire=.004, color=(.006, .008, .011), sube=0., faroles=[((-4.2, 11.5, 2.15), (1., .05, .02), .5), ((12.6, -4.9, 2.15), (1., .05, .02), .4), ((-12.6, -13.0, 2.15), (1., .05, .02), .4), ((0, 26.2, 1.0), (.45, .62, 1.), 1.0)], velo=(1., .96, .9))
FAROLES_B = [((0, 8.2, 2.3), (.8, .95, 1.), .5), ((0, -8.2, 2.3), (.8, .95, 1.), .5), ((-8.4, 0, 2.3), (.8, .95, 1.), .5), ((8.4, 16.4, 2.3), (.8, .95, 1.), .4)]
EXPO = dict(A=3., B=2., C=1.6); CALIDAD = (87, 74, 78)
JUEGO = dict(tinte=(0.62, 0.6, 0.58), linterna=dict(color=(1.0, .95, .86), fuerza=1.1, ancho=.42, falla=1), parpadeo=dict(tipo='tubo', color=(1., 1., 1.)), bruma=.35, tiro=1.3, brazo=2.4, niebla=dict(dens=.018), vel=1, libre=None)
