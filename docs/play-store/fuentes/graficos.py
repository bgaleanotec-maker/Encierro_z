#!/usr/bin/env python3
"""Ícono de 32 bits y gráfico destacado (ES y EN) a partir de las capturas y de la marca.

Uso: python3 docs/play-store/fuentes/graficos.py ESCENA.png   (escena apaisada hecha con capturas.mjs destacado)
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, "..", "..", ".."))
OUT = os.path.join(AQUI, "..", "graficos")
MARCA = json.load(open(os.path.join(RAIZ, "marca.json"), encoding="utf-8"))
ROJO, HUESO = (200, 16, 46), (242, 238, 230)
INTER = "/usr/share/fonts/opentype/inter/"
TEXTO = {"es": "Zombis en tu propia casa.\nApunta moviendo el celular.", "en": "Zombies in your own home.\nAim by moving your phone."}


def fuente(nombre, tam):
    p = INTER + nombre
    return ImageFont.truetype(p if os.path.exists(p) else "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", tam)


Image.open(os.path.join(RAIZ, "resources", "play-icon-512.png")).convert("RGBA").save(os.path.join(OUT, "icono-512.png"), optimize=True)

W, H, S = 1024, 500, 2
esc = Image.open(sys.argv[1]).convert("RGB").resize((W * S, H * S), Image.LANCZOS)
velo = Image.new("L", (W * S, 1))
for x in range(W * S):
    t = x / (W * S)
    velo.putpixel((x, 0), int(235 * max(0, min(1, (0.62 - t) / 0.34))))
base = Image.composite(Image.new("RGB", esc.size, (9, 9, 11)), esc, velo.resize(esc.size))
for idioma, txt in TEXTO.items():
    im = base.copy()
    d = ImageDraw.Draw(im)
    f, x, y = fuente("InterDisplay-Black.otf", 76 * S), 58 * S, 148 * S
    nombre = MARCA["nombre"].upper()
    d.text((x, y), nombre, font=f, fill=HUESO)
    b = d.textbbox((x, y), nombre, font=f)
    d.rectangle([x, b[3] + 14 * S, x + 104 * S, b[3] + 20 * S], fill=ROJO)
    d.multiline_text((x, b[3] + 40 * S), txt, font=fuente("Inter-Medium.otf", 27 * S), fill=(214, 209, 200), spacing=9 * S)
    im.resize((W, H), Image.LANCZOS).save(os.path.join(OUT, f"destacado-{idioma}.png"), optimize=True)
