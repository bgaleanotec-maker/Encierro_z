#!/usr/bin/env python3
"""Genera íconos, splash y gráfico destacado desde marca.json (solo Pillow, arte propio).

Uso:  npm run iconos      (o: python3 scripts/iconos.py)

Salidas:
  resources/icon-1024.png          ícono maestro
  resources/play-icon-512.png      ícono para la ficha de Google Play (512x512, sin transparencia)
  resources/feature-graphic.png    gráfico destacado de Play (1024x500) con el nombre del juego
  www/icons/icon-192.png, icon-512.png, icon-maskable-512.png   (PWA / enlace web)
  android/app/src/main/res/mipmap-*/ic_launcher*.png             (legacy, redondo y adaptativo)
  android/app/src/main/res/mipmap-anydpi-v26/ic_launcher*.xml
  android/app/src/main/res/drawable*/splash.png
Al renombrar el juego basta con volver a correrlo: el gráfico destacado toma el nombre y el lema de marca.json.
"""
import json
import math
import os
import sys

try:
    from PIL import Image, ImageDraw, ImageFilter, ImageFont
except ImportError:  # pragma: no cover
    sys.exit("Falta Pillow: pip install pillow")

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
MARCA = json.load(open(os.path.join(RAIZ, "marca.json"), encoding="utf-8"))
RES = os.path.join(RAIZ, "android", "app", "src", "main", "res")


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


FONDO = hex_rgb(MARCA.get("colorFondo", "#0b0b0d"))
ROJO = hex_rgb(MARCA.get("colorPrimario", "#c8102e"))
ROJO_OSCURO = tuple(int(c * 0.45) for c in ROJO)
HUESO = (242, 238, 230)
SS = 4  # supermuestreo para bordes suaves


def guardar(img, *ruta):
    p = os.path.join(RAIZ, *ruta)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    img.save(p, optimize=True)
    return p


# ---------------------------------------------------------------- arte
def fondo(n, vineta=True):
    """Cuadrado oscuro con resplandor rojo tenue al centro."""
    img = Image.new("RGB", (n, n), FONDO)
    if vineta:
        glow = Image.new("L", (n, n), 0)
        d = ImageDraw.Draw(glow)
        r = n * 0.46
        d.ellipse([n / 2 - r, n / 2 - r, n / 2 + r, n / 2 + r], fill=120)
        glow = glow.filter(ImageFilter.GaussianBlur(n * 0.16))
        img = Image.composite(Image.new("RGB", (n, n), ROJO_OSCURO), img, glow)
    return img


def zarpazo(d, p0, p1, ancho, color):
    """Rasguño: trazo afilado en ambos extremos, más grueso en el centro y con borde irregular."""
    (x0, y0), (x1, y1) = p0, p1
    dx, dy = x1 - x0, y1 - y0
    largo = math.hypot(dx, dy)
    nx, ny = -dy / largo, dx / largo
    pasos = 28
    arriba, abajo = [], []
    for i in range(pasos + 1):
        t = i / pasos
        perfil = math.sin(math.pi * t) ** 0.7  # afilado en las puntas
        ruido = 1 + 0.10 * math.sin(t * 37.0) + 0.06 * math.sin(t * 91.0)
        w = ancho / 2 * perfil * ruido
        cx, cy = x0 + dx * t, y0 + dy * t
        arriba.append((cx + nx * w, cy + ny * w))
        abajo.append((cx - nx * w * 0.8, cy - ny * w * 0.8))
    d.polygon(arriba + abajo[::-1], fill=color)


def arte(n, fondo_transparente=False, escala=1.0):
    """Z de tres zarpazos con una mira encima. n = lado final en px; escala = tamaño relativo del dibujo."""
    N = n * SS
    capa = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)

    def P(x, y):  # coordenadas normalizadas (0..1) alrededor del centro, con escala
        return (N / 2 + (x - 0.5) * N * escala, N / 2 + (y - 0.5) * N * escala)

    g = 0.105 * N * escala  # grosor de los zarpazos
    sombra = (0, 0, 0, 160)
    for off in (0.012,):
        o = off
        zarpazo(d, P(0.22 + o, 0.30 + o), P(0.79 + o, 0.27 + o), g, sombra)
        zarpazo(d, P(0.76 + o, 0.29 + o), P(0.24 + o, 0.73 + o), g * 1.1, sombra)
        zarpazo(d, P(0.21 + o, 0.74 + o), P(0.80 + o, 0.71 + o), g, sombra)
    rojo = ROJO + (255,)
    zarpazo(d, P(0.22, 0.30), P(0.79, 0.27), g, rojo)
    zarpazo(d, P(0.76, 0.29), P(0.24, 0.73), g * 1.1, rojo)
    zarpazo(d, P(0.21, 0.74), P(0.80, 0.71), g, rojo)
    # gotas bajo el trazo inferior
    for (x, y, r) in ((0.36, 0.80, 0.016), (0.58, 0.79, 0.012), (0.66, 0.83, 0.009)):
        cx, cy = P(x, y)
        rr = r * N * escala
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=rojo)
        d.polygon([(cx - rr * 0.8, cy - rr * 0.4), (cx + rr * 0.8, cy - rr * 0.4), (cx, cy - rr * 2.6)], fill=rojo)

    # mira
    c = P(0.5, 0.5)
    hueso = HUESO + (240,)
    t = 0.022 * N * escala
    R = 0.30 * N * escala
    d.ellipse([c[0] - R, c[1] - R, c[0] + R, c[1] + R], outline=hueso, width=int(t))
    r_in, r_out = 0.11 * N * escala, 0.41 * N * escala
    for ang in (0, 90, 180, 270):
        a = math.radians(ang)
        ux, uy = math.cos(a), math.sin(a)
        d.line([(c[0] + ux * r_in, c[1] + uy * r_in), (c[0] + ux * r_out, c[1] + uy * r_out)], fill=hueso, width=int(t))
    rp = 0.022 * N * escala
    d.ellipse([c[0] - rp, c[1] - rp, c[0] + rp, c[1] + rp], fill=hueso)

    capa = capa.resize((n, n), Image.LANCZOS)
    if fondo_transparente:
        return capa
    base = fondo(n).convert("RGBA")
    base.alpha_composite(capa)
    return base


def mascara_redondeada(n, radio):
    m = Image.new("L", (n * SS, n * SS), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, n * SS - 1, n * SS - 1], radius=radio * SS, fill=255)
    return m.resize((n, n), Image.LANCZOS)


def mascara_circulo(n):
    m = Image.new("L", (n * SS, n * SS), 0)
    ImageDraw.Draw(m).ellipse([0, 0, n * SS - 1, n * SS - 1], fill=255)
    return m.resize((n, n), Image.LANCZOS)


def recortar(img, mascara):
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    out.paste(img, (0, 0), mascara)
    return out


# ---------------------------------------------------------------- fuente
def fuente(tam):
    for f in (
        "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf",
        "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf",
        "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "/Library/Fonts/Arial Bold.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    ):
        if os.path.exists(f):
            return ImageFont.truetype(f, tam)
    return ImageFont.load_default(size=tam)


def fuente_normal(tam):
    for f in (
        "/usr/share/fonts/opentype/inter/Inter-Medium.otf",
        "/usr/share/fonts/opentype/inter/Inter-Regular.otf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "/Library/Fonts/Arial.ttf",
    ):
        if os.path.exists(f):
            return ImageFont.truetype(f, tam)
    return ImageFont.load_default(size=tam)


def ajustar(texto, cargar, max_ancho, tam_max, tam_min):
    for tam in range(tam_max, tam_min - 1, -2):
        f = cargar(tam)
        if f.getbbox(texto)[2] <= max_ancho:
            return f
    return cargar(tam_min)


def partir(texto, f, max_ancho, max_lineas=2):
    palabras, lineas, actual = texto.split(), [], ""
    for p in palabras:
        prueba = (actual + " " + p).strip()
        if f.getbbox(prueba)[2] <= max_ancho or not actual:
            actual = prueba
        else:
            lineas.append(actual)
            actual = p
    if actual:
        lineas.append(actual)
    return lineas[:max_lineas]


# ---------------------------------------------------------------- salidas
def main():
    hechos = []
    maestro = arte(1024).convert("RGB")
    hechos.append(guardar(maestro, "resources", "icon-1024.png"))
    hechos.append(guardar(maestro.resize((512, 512), Image.LANCZOS), "resources", "play-icon-512.png"))

    # PWA
    for n in (192, 512):
        hechos.append(guardar(maestro.resize((n, n), Image.LANCZOS), "www", "icons", f"icon-{n}.png"))
    hechos.append(guardar(arte(512, escala=0.78).convert("RGB"), "www", "icons", "icon-maskable-512.png"))

    # Gráfico destacado 1024x500
    W, H = 1024, 500
    fg = Image.new("RGB", (W, H), FONDO)
    glow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(glow).ellipse([-120, -60, 560, 560], fill=150)
    glow = glow.filter(ImageFilter.GaussianBlur(90))
    fg = Image.composite(Image.new("RGB", (W, H), ROJO_OSCURO), fg, glow).convert("RGBA")
    ic = arte(380, fondo_transparente=True)
    fg.alpha_composite(ic, (40, (H - 380) // 2))
    d = ImageDraw.Draw(fg)
    x0, ancho = 450, W - 450 - 48
    nombre = MARCA["nombre"].upper()
    f_nombre = ajustar(nombre, fuente, ancho, 104, 40)
    lineas = partir(nombre, f_nombre, ancho, 2)
    lema = MARCA.get("lema", "")
    f_lema = fuente_normal(30)
    lineas_lema = partir(lema, f_lema, ancho, 2) if lema else []
    alto_nombre = sum(f_nombre.getbbox(l)[3] for l in lineas) + 10 * (len(lineas) - 1)
    alto_lema = sum(f_lema.getbbox(l)[3] + 8 for l in lineas_lema)
    y = (H - alto_nombre - (24 + alto_lema if lineas_lema else 0)) // 2
    for l in lineas:
        d.text((x0 + 3, y + 3), l, font=f_nombre, fill=(0, 0, 0))
        d.text((x0, y), l, font=f_nombre, fill=HUESO)
        y += f_nombre.getbbox(l)[3] + 10
    d.rectangle([x0, y + 4, x0 + 120, y + 10], fill=ROJO)
    y += 24
    for l in lineas_lema:
        d.text((x0, y), l, font=f_lema, fill=(200, 194, 186))
        y += f_lema.getbbox(l)[3] + 8
    hechos.append(guardar(fg.convert("RGB"), "resources", "feature-graphic.png"))

    if not os.path.isdir(RES):
        print("⚠ no existe android/; se omiten mipmaps y splash")
    else:
        dens = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
        for nombre_d, f in dens.items():
            n = int(48 * f)
            legacy = arte(n)
            hechos.append(guardar(recortar(legacy, mascara_redondeada(n, int(n * 0.18))), "android", "app", "src", "main", "res", f"mipmap-{nombre_d}", "ic_launcher.png"))
            hechos.append(guardar(recortar(legacy, mascara_circulo(n)), "android", "app", "src", "main", "res", f"mipmap-{nombre_d}", "ic_launcher_round.png"))
            a = int(108 * f)
            # Adaptativo: el dibujo cabe en la zona segura (66dp de 108dp ≈ 61%; la mira ocupa ~59%).
            hechos.append(guardar(arte(a, fondo_transparente=True, escala=0.72), "android", "app", "src", "main", "res", f"mipmap-{nombre_d}", "ic_launcher_foreground.png"))
            hechos.append(guardar(fondo(a), "android", "app", "src", "main", "res", f"mipmap-{nombre_d}", "ic_launcher_background.png"))
        xml = (
            '<?xml version="1.0" encoding="utf-8"?>\n'
            '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
            '    <background android:drawable="@mipmap/ic_launcher_background"/>\n'
            '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
            "</adaptive-icon>\n"
        )
        for nombre_x in ("ic_launcher.xml", "ic_launcher_round.xml"):
            p = os.path.join(RES, "mipmap-anydpi-v26", nombre_x)
            with open(p, "w", encoding="utf-8") as fh:
                fh.write(xml)
            hechos.append(p)

        # Splash (fondo de marca + dibujo centrado)
        tamanos = {
            "drawable": (480, 320),
            "drawable-land-mdpi": (480, 320), "drawable-land-hdpi": (800, 480), "drawable-land-xhdpi": (1280, 720),
            "drawable-land-xxhdpi": (1600, 960), "drawable-land-xxxhdpi": (1920, 1280),
            "drawable-port-mdpi": (320, 480), "drawable-port-hdpi": (480, 800), "drawable-port-xhdpi": (720, 1280),
            "drawable-port-xxhdpi": (960, 1600), "drawable-port-xxxhdpi": (1280, 1920),
        }
        for carpeta, (w, h) in tamanos.items():
            s = Image.new("RGBA", (w, h), FONDO + (255,))
            lado = int(min(w, h) * 0.55)
            s.alpha_composite(arte(lado, fondo_transparente=True), ((w - lado) // 2, (h - lado) // 2))
            hechos.append(guardar(s.convert("RGB"), "android", "app", "src", "main", "res", carpeta, "splash.png"))

    print(f"✔ {len(hechos)} archivos de íconos/splash generados para \"{MARCA['nombre']}\"")


if __name__ == "__main__":
    main()
