"""Cómo se revela el hospital. No necesita Blender."""
NIEBLA = dict(dens=.012, alto=5., aire=.003, color=(.010, .015, .012), sube=0., faroles=[((0, 16.2, 2.7), (1., .08, .04), .5), ((0, -16.2, 2.7), (.10, 1., .35), .4)], velo=(.95, 1., .95))
FAROLES_B = []
EXPO = dict(A=2.4, B=1.6, C=1.4); CALIDAD = (72, 58, 60)
JUEGO = dict(tinte=(0.62, 0.76, 0.66), linterna=dict(color=(1.0, .95, .86), fuerza=.7, ancho=.40), parpadeo=dict(tipo='tubo', color=(1., 1., 1.)), bruma=.25, tiro=1.2, brazo=2.0, niebla=dict(dens=.012), vel=1, libre=None)
