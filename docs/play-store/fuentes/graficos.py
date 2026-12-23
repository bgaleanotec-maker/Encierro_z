#!/usr/bin/env python3
"""Arma lo que se sube a la ficha: ícono, gráfico destacado y 7 capturas con título, en español e inglés.

Uso: python3 docs/play-store/fuentes/graficos.py CARPETA
CARPETA trae: escena-guerra.jpg, 01, 03 y 02-guerra-*.jpg (guerra.mjs), 05 y 06-*.jpg (capturas.mjs),
sala-es.png y sala-en.png (pantalla «Jugar con amigos» tomada del sitio publicado) y
poligono-es.png, poligono-en.png (tests/juego/v2-poligono.mjs en cada idioma).
El título ocupa menos del 20 % de la imagen, como recomienda Google.
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, "..", "..", ".."))
OUT = os.path.join(AQUI, "..", "graficos")
MARCA = json.load(open(os.path.join(RAIZ, "marca.json"), encoding="utf-8"))
ROJO, HUESO = (200, 16, 46), (242, 238, 230)
INTER = "/usr/share/fonts/opentype/inter/"
LEMA = {"es": "Reta a tus amigos con un enlace.\nO defiéndete de los zombis.",
        "en": "Challenge friends with a link.\nOr hold off the zombies."}
CAPTURAS = [
    ("01-guerra-en-tu-sala", "Guerra entre amigos,\nen tu sala", "War with friends,\nin your living room"),
    ("02-guerra-equipos", "Todos contra todos\no por equipos", "Free for all\nor in teams"),
    ("03-guerra-granada", "Vidas, heridas\ny granadas", "Lives, wounds\nand grenades"),
    ("04-sala", "Manda el enlace\ny entran a jugar", "Send the link\nand they're in"),
    ("05-zombis-en-casa", "¿Sin rival?\nLlegan los zombis", "No rival?\nHere come the zombies"),
    ("06-cuarentena", "Cinco escenarios\npara elegir", "Five scenarios\nto choose from"),
    ("07-poligono", "Mejora tu puntería", "Sharpen your aim"),
]


def fuente(nombre, tam):
    p = INTER + nombre
    return ImageFont.truetype(p if os.path.exists(p) else "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", tam)


def velo_arriba(im, alto, fuerza=225):
    """Oscurece la parte de arriba para que el título se lea sobre cualquier fondo."""
    m = Image.new("L", (1, im.height), 0)
    for y in range(alto):
        m.putpixel((0, y), int(fuerza * min(1, (1 - y / alto) * 1.7)))
    return Image.composite(Image.new("RGB", im.size, (9, 9, 11)), im, m.resize(im.size))


carpeta = sys.argv[1]
Image.open(os.path.join(RAIZ, "resources", "play-icon-512.png")).convert("RGBA").save(os.path.join(OUT, "icono-512.png"), optimize=True)

for idioma in ("es", "en"):
    os.makedirs(os.path.join(OUT, idioma), exist_ok=True)
    for nombre, es, en in CAPTURAS:
        origen = {"04-sala": f"sala-{idioma}.png", "07-poligono": f"poligono-{idioma}.png"}.get(nombre, nombre + ".jpg")
        im = Image.open(os.path.join(carpeta, origen)).convert("RGB")
        im = im.resize((1080, 1920), Image.LANCZOS)
        if nombre == "04-sala":  # se baja y se achica un poco para dejar lugar al título
            chica = im.resize((972, 1728), Image.LANCZOS)
            im = Image.new("RGB", (1080, 1920), (6, 8, 10))
            im.paste(chica, (54, 192))
        im = velo_arriba(im, 240 if nombre == "07-poligono" else 470)  # el Polígono trae su propio aviso debajo
        d = ImageDraw.Draw(im)
        d.rectangle([72, 92, 168, 100], fill=ROJO)
        d.multiline_text((70, 120), es if idioma == "es" else en, font=fuente("InterDisplay-Black.otf", 82), fill=HUESO, spacing=12)
        im.save(os.path.join(OUT, idioma, nombre + ".jpg"), quality=92)

W, H, S = 1024, 500, 2
esc = Image.open(os.path.join(carpeta, "escena-guerra.jpg")).convert("RGB").resize((W * S, H * S), Image.LANCZOS)
velo = Image.new("L", (W * S, 1))
for x in range(W * S):
    velo.putpixel((x, 0), int(235 * max(0, min(1, (0.62 - x / (W * S)) / 0.34))))
base = Image.composite(Image.new("RGB", esc.size, (9, 9, 11)), esc, velo.resize(esc.size))
for idioma, txt in LEMA.items():
    im = base.copy()
    d = ImageDraw.Draw(im)
    f, x, y = fuente("InterDisplay-Black.otf", 76 * S), 58 * S, 148 * S
    nombre = MARCA["nombre"].upper()
    d.text((x, y), nombre, font=f, fill=HUESO)
    b = d.textbbox((x, y), nombre, font=f)
    d.rectangle([x, b[3] + 14 * S, x + 104 * S, b[3] + 20 * S], fill=ROJO)
    d.multiline_text((x, b[3] + 40 * S), txt, font=fuente("Inter-Medium.otf", 27 * S), fill=(214, 209, 200), spacing=9 * S)
    im.resize((W, H), Image.LANCZOS).save(os.path.join(OUT, f"destacado-{idioma}.png"), optimize=True)
