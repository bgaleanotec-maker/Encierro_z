"""Cómo se revela el hospital. No necesita Blender."""
NIEBLA = dict(dens=.012, alto=5., aire=.003, color=(.010, .015, .012), sube=0., faroles=[((0, 16.2, 2.7), (1., .08, .04), .5), ((0, -16.2, 2.7), (.10, 1., .35), .4)], velo=(.95, 1., .95))
FAROLES_B = []
EXPO = dict(A=2.4, B=1.6, C=1.4); CALIDAD = (86, 73, 77)
JUEGO = dict(tinte=(0.62, 0.76, 0.66), linterna=dict(color=(1.0, 0.95, 0.86), fuerza=0.7, ancho=0.4), parpadeo=dict(tipo='tubo', color=(1.0, 1.0, 1.0)), bruma=0.25, tiro=0.42, brazo=2.0, niebla=dict(dens=0.012), vel=1, libre=None, velo=0.008, claro=3.5, corre=(0.1, -0.14), piso=dict(fuerza=0.12, escala=3, tono=0.14, seco=(1.0, 2.4, 90, 99)), cerca=2)
