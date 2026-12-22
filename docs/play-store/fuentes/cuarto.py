#!/usr/bin/env python3
"""Genera los cuartos que hacen de "imagen de la cámara" en las capturas de la ficha.

Son cuartos inventados, dibujados por computador (Mitsuba 3). No hay fotos de ninguna casa real.
La cámara virtual usa la misma altura, inclinación y campo visual que el juego, para que los
zombis queden apoyados en el piso igual que en el celular.

Uso:  python3 -m pip install mitsuba pillow numpy
      python3 docs/play-store/fuentes/cuarto.py --cuarto sala --ancho 1080 --alto 1920 \
              --altura 1.35 --pitch -0.16 --salida sala.png
"""
import argparse
import math

import mitsuba as mi
import numpy as np
from PIL import Image, ImageFilter

mi.set_variant("scalar_rgb")
T = mi.ScalarTransform4f


def madera(rng, base=(0.36, 0.22, 0.13), tablas=9, n=1024):
    img = np.zeros((n, n, 3), np.float32)
    ancho = n // tablas
    y = np.arange(n)
    for i in range(tablas + 1):
        x0 = i * ancho
        x1 = min(n, x0 + ancho)
        if x0 >= n:
            break
        corte = rng.integers(0, n)
        for k in range(2):
            tono = 0.78 + 0.4 * rng.random()
            fase = rng.random() * 9
            xs = np.arange(x0, x1)
            veta = 1 + 0.10 * np.sin((xs - x0)[None, :] * 0.35 + 2.2 * np.sin(y[:, None] * 0.006 + fase)) \
                + 0.05 * np.sin((xs - x0)[None, :] * 1.7 + y[:, None] * 0.01 + fase)
            filas = (y < corte) if k == 0 else (y >= corte)
            for c in range(3):
                bloque = base[c] * tono * veta
                img[filas, x0:x1, c] = bloque[filas]
        img[max(0, corte - 1):corte + 2, x0:x1] *= 0.35
        img[:, x0:x0 + 2] *= 0.3
    return np.clip(img, 0.004, 1)


def pared(rng, base, n=512):
    r = Image.fromarray((rng.random((n, n)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))
    r = (np.asarray(r).astype(np.float32) / 255 - 0.5) * 0.16 + 1
    g = Image.fromarray((rng.random((8, 8)) * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC)
    g = (np.asarray(g).astype(np.float32) / 255 - 0.5) * 0.10 + 1
    return np.clip(np.stack([b * r * g for b in base], -1), 0.004, 1).astype(np.float32)


def tex(a, esc=(1, 1)):
    return {"type": "bitmap", "bitmap": mi.Bitmap(a), "raw": True, "to_uv": T().scale([esc[0], esc[1], 1])}


def mate(c):
    return {"type": "twosided", "b": {"type": "diffuse", "reflectance": {"type": "rgb", "value": list(c)} if not isinstance(c, dict) else c}}


def brillo(c, rug=0.25):
    r = {"type": "rgb", "value": list(c)} if not isinstance(c, dict) else c
    return {"type": "twosided", "b": {"type": "roughplastic", "diffuse_reflectance": r, "alpha": rug}}


def caja(x0, x1, y0, y1, z0, z1, mat, giro=0.0):
    cx, cy, cz = (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2
    t = T().translate([cx, cy, cz]).rotate([0, 1, 0], giro).scale([(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2])
    return {"type": "cube", "to_world": t, "bsdf": mat}


def bola(x, y, z, sx, sy, sz, mat):
    return {"type": "sphere", "to_world": T().translate([x, y, z]).scale([sx, sy, sz]), "bsdf": mat}


def tubo(p0, p1, r, mat):
    return {"type": "cylinder", "p0": list(p0), "p1": list(p1), "radius": r, "bsdf": mat}


def luz(x0, x1, y0, y1, z, rad, hacia=-1):
    t = T().translate([(x0 + x1) / 2, (y0 + y1) / 2, z])
    if hacia < 0:
        t = t.rotate([0, 1, 0], 180)
    t = t.scale([(x1 - x0) / 2, (y1 - y0) / 2, 1])
    return {"type": "rectangle", "to_world": t, "e": {"type": "area", "radiance": {"type": "rgb", "value": rad}}}


def escena(nombre, h, rng):
    f = -h
    e = {"type": "scene", "integrator": {"type": "path", "max_depth": 7}}
    X, Zb, top = 2.35, 4.4, f + 2.5
    if nombre == "sala":
        muro, piso = (0.60, 0.56, 0.49), madera(rng)
    else:  # pasillo
        X, Zb = 1.15, 6.2
        muro, piso = (0.50, 0.54, 0.53), madera(rng, (0.30, 0.20, 0.13), 7)
    m_muro = mate(tex(pared(rng, muro)))
    blanco = mate((0.78, 0.76, 0.72))
    e["piso"] = {"type": "rectangle", "to_world": T().translate([0, f, 2]).rotate([1, 0, 0], -90).scale([4, 5, 1]),
                 "bsdf": brillo(tex(piso, (2.4, 3)), 0.22)}
    e["techo"] = caja(-4, 4, top, top + 0.1, -3, 8, blanco)
    e["izq"] = caja(-X - 0.1, -X, f, top, -3, 8, m_muro)
    e["der"] = caja(X, X + 0.1, f, top, -3, 8, m_muro)
    e["zoc1"] = caja(-X, -X + 0.015, f, f + 0.09, -3, Zb, blanco)
    e["zoc2"] = caja(X - 0.015, X, f, f + 0.09, -3, Zb, blanco)
    e["atras"] = caja(-4, 4, f, top, -3.1, -3, m_muro)
    puerta = brillo((0.23, 0.13, 0.075), 0.3)
    metal = {"type": "roughconductor", "material": "Al", "alpha": 0.2}
    if nombre == "sala":
        # pared del fondo con vano a un pasillo oscuro (por ahí "entran")
        dx0, dx1, dh = 0.55, 1.5, f + 2.08
        e["f1"] = caja(-X, dx0, f, top, Zb, Zb + 0.12, m_muro)
        e["f2"] = caja(dx1, X, f, top, Zb, Zb + 0.12, m_muro)
        e["f3"] = caja(dx0, dx1, dh, top, Zb, Zb + 0.12, m_muro)
        for i, (a, b, c, d) in enumerate([(dx0 - 0.07, dx0, f, dh + 0.07), (dx1, dx1 + 0.07, f, dh + 0.07), (dx0, dx1, dh, dh + 0.07)]):
            e[f"marco{i}"] = caja(a, b, c, d, Zb - 0.025, Zb + 0.13, blanco)
        e["hoja"] = caja(dx1 - 0.04, dx1 + 0.0, f + 0.01, dh - 0.01, Zb + 0.14, Zb + 1.0, puerta)
        e["fondo"] = caja(-3, 3, f, top, Zb + 2.2, Zb + 2.3, m_muro)
        e["zf"] = caja(-X, dx0 - 0.07, f, f + 0.09, Zb - 0.015, Zb, blanco)
        e["zf2"] = caja(dx1 + 0.07, X, f, f + 0.09, Zb - 0.015, Zb, blanco)
        # sofá contra la pared izquierda
        tela, tela2 = mate((0.13, 0.19, 0.21)), mate((0.17, 0.24, 0.26))
        e["s0"] = caja(-X + 0.03, -X + 0.95, f + 0.12, f + 0.42, 1.75, 3.75, tela)
        e["s1"] = caja(-X + 0.03, -X + 0.28, f + 0.12, f + 0.86, 1.75, 3.75, tela)
        for i, z in enumerate((1.95, 2.88)):
            e[f"coj{i}"] = caja(-X + 0.26, -X + 0.97, f + 0.42, f + 0.55, z, z + 0.88, tela2)
            e[f"resp{i}"] = caja(-X + 0.24, -X + 0.42, f + 0.55, f + 0.92, z + 0.02, z + 0.86, tela2, 0)
        e["br1"] = caja(-X + 0.03, -X + 0.97, f + 0.12, f + 0.64, 1.6, 1.8, tela)
        e["br2"] = caja(-X + 0.03, -X + 0.97, f + 0.12, f + 0.64, 3.72, 3.92, tela)
        e["alm"] = bola(-X + 0.58, f + 0.72, 3.5, 0.22, 0.2, 0.11, mate((0.55, 0.30, 0.12)))
        # mesa de centro y tapete
        e["tap"] = caja(-1.05, 0.75, f, f + 0.012, 2.15, 3.75, mate((0.42, 0.36, 0.30)))
        # mueble bajo con lámpara, cuadros
        e["mb"] = caja(-1.35, 0.15, f + 0.12, f + 0.55, Zb - 0.42, Zb - 0.02, brillo((0.30, 0.18, 0.10), 0.3))
        e["mbl"] = caja(-0.61, -0.60, f + 0.14, f + 0.53, Zb - 0.425, Zb - 0.40, mate((0.02, 0.02, 0.02)))
        for i, x in enumerate((-1.3, 0.1)):
            e[f"pt{i}"] = tubo((x, f, Zb - 0.36), (x, f + 0.14, Zb - 0.36), 0.018, metal)
        e["lb"] = bola(-1.05, f + 0.66, Zb - 0.22, 0.09, 0.11, 0.09, brillo((0.55, 0.50, 0.42), 0.15))
        e["lt"] = tubo((-1.05, f + 0.75, Zb - 0.22), (-1.05, f + 0.86, Zb - 0.22), 0.008, metal)
        e["lp"] = {"type": "cylinder", "p0": [-1.05, f + 0.84, Zb - 0.22], "p1": [-1.05, f + 1.06, Zb - 0.22], "radius": 0.13,
                   "bsdf": mate((0.8, 0.7, 0.5)), "e": {"type": "area", "radiance": {"type": "rgb", "value": [5.2, 3.3, 1.55]}}}
        for i, (x0, x1, y0, y1, c) in enumerate([(-0.62, -0.12, 1.25, 1.9, (0.20, 0.30, 0.33)), (-1.55, -1.2, 1.4, 1.85, (0.45, 0.30, 0.16))]):
            e[f"cu{i}"] = caja(x0, x1, f + y0, f + y1, Zb - 0.03, Zb - 0.005, mate((0.03, 0.03, 0.03)))
            e[f"cv{i}"] = caja(x0 + 0.03, x1 - 0.03, f + y0 + 0.03, f + y1 - 0.03, Zb - 0.034, Zb - 0.02, mate((0.75, 0.73, 0.68)))
            e[f"cw{i}"] = caja(x0 + 0.09, x1 - 0.09, f + y0 + 0.10, f + y1 - 0.10, Zb - 0.037, Zb - 0.02, mate(c))
        # libros
        for i in range(7):
            x = -0.42 + i * 0.05
            alto = 0.17 + 0.07 * rng.random()
            e[f"lib{i}"] = caja(x, x + 0.043, f + 0.55, f + 0.55 + alto, Zb - 0.30, Zb - 0.12, mate(tuple(0.08 + 0.4 * rng.random(3))))
        # ventana lateral fuera de cuadro: luz fría de noche; luz tenue del pasillo
        e["ven"] = {"type": "rectangle", "to_world": T().translate([X - 0.02, f + 1.5, 1.3]).rotate([0, 1, 0], -90).scale([0.7, 0.7, 1]),
                    "e": {"type": "area", "radiance": {"type": "rgb", "value": [2.0, 2.5, 3.2]}}}
        e["tec"] = {"type": "rectangle", "to_world": T().translate([0, top - 0.02, 0.4]).rotate([1, 0, 0], 90).scale([0.5, 0.5, 1]),
                    "e": {"type": "area", "radiance": {"type": "rgb", "value": [3.6, 3.1, 2.4]}}}
    else:
        e["f"] = caja(-X, X, f, top, Zb, Zb + 0.1, m_muro)
        # puerta del fondo y puertas laterales
        def pta(n, x0, x1, z0, z1, eje):
            e[n] = caja(x0, x1, f, f + 2.05, z0, z1, puerta)
        pta("p0", -0.45, 0.45, Zb - 0.05, Zb - 0.01, "z")
        e["mp0"] = caja(-0.52, 0.52, f + 2.05, f + 2.13, Zb - 0.06, Zb, blanco)
        e["mp1"] = caja(-0.52, -0.45, f, f + 2.13, Zb - 0.06, Zb, blanco)
        e["mp2"] = caja(0.45, 0.52, f, f + 2.13, Zb - 0.06, Zb, blanco)
        e["chapa"] = bola(0.34, f + 1.0, Zb - 0.09, 0.03, 0.03, 0.03, metal)
        for i, (s, z) in enumerate([(-1, 1.9), (1, 3.1), (-1, 4.5)]):
            x = s * X
            a, b = (x, x + 0.03) if s < 0 else (x - 0.03, x)
            pta(f"pl{i}", a, b, z, z + 0.85, "x")
            a, b = (x, x + 0.045) if s < 0 else (x - 0.045, x)
            e[f"ml{i}a"] = caja(a, b, f, f + 2.12, z - 0.07, z, blanco)
            e[f"ml{i}b"] = caja(a, b, f, f + 2.12, z + 0.85, z + 0.92, blanco)
            e[f"ml{i}c"] = caja(a, b, f + 2.05, f + 2.12, z, z + 0.85, blanco)
            e[f"ch{i}"] = bola(x - s * 0.06, f + 1.0, z + 0.1, 0.028, 0.028, 0.028, metal)
        for i, z in enumerate((3.5, 2.55)):
            s = -1 if i == 0 else 1
            x = s * X
            a, b = (x, x + 0.02) if s < 0 else (x - 0.02, x)
            e[f"cp{i}"] = caja(a, b, f + 1.3, f + 1.75, z, z + 0.38, mate((0.04, 0.04, 0.04)))
            a, b = (x, x + 0.024) if s < 0 else (x - 0.024, x)
            e[f"cpi{i}"] = caja(a, b, f + 1.36, f + 1.69, z + 0.05, z + 0.33, mate((0.55, 0.50, 0.42)))
        for i, z in enumerate((0.6, 4.9)):
            r = [6.5, 5.6, 4.3] if i == 0 else [5.5, 4.4, 3.0]
            e[f"lz{i}"] = {"type": "disk", "to_world": T().translate([0, top - 0.03, z]).rotate([1, 0, 0], 90).scale([0.16, 0.16, 1]),
                           "e": {"type": "area", "radiance": {"type": "rgb", "value": [c * 2.2 for c in r]}}}
    return e


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--cuarto", default="sala", choices=["sala", "pasillo"])
    a.add_argument("--ancho", type=int, default=1080)
    a.add_argument("--alto", type=int, default=1920)
    a.add_argument("--altura", type=float, default=1.35)
    a.add_argument("--pitch", type=float, default=-0.16)
    a.add_argument("--yaw", type=float, default=0.0)
    a.add_argument("--fov", type=float, required=True, help="campo visual del juego (rad) en el lado largo")
    a.add_argument("--spp", type=int, default=96)
    a.add_argument("--exposicion", type=float, default=1.0)
    a.add_argument("--salida", required=True)
    o = a.parse_args()
    rng = np.random.default_rng(7)
    e = escena(o.cuarto, o.altura, rng)
    cp, sp, cy, sy = math.cos(o.pitch), math.sin(o.pitch), math.cos(o.yaw), math.sin(o.yaw)
    e["cam"] = {
        "type": "perspective", "fov": math.degrees(o.fov), "fov_axis": "larger", "near_clip": 0.05,
        "to_world": T().look_at(origin=[0, 0, 0], target=[sy * cp, sp, cy * cp], up=[0, 1, 0]),
        "film": {"type": "hdrfilm", "width": o.ancho, "height": o.alto, "rfilter": {"type": "gaussian"}, "pixel_format": "rgb"},
        "sampler": {"type": "independent", "sample_count": o.spp},
    }
    img = np.array(mi.render(mi.load_dict(e))).astype(np.float32)
    img = img[:, ::-1]  # Mitsuba usa x hacia la izquierda; el juego, hacia la derecha
    img = np.clip(img * o.exposicion, 0, None)
    img = img * (1 + img / 9) / (1 + img)            # curva suave de luces, como un celular
    s = np.clip(img, 0, 1) ** (1 / 2.2)
    im = Image.fromarray((s * 255).astype(np.uint8))
    try:
        import cv2
        im = Image.fromarray(cv2.fastNlMeansDenoisingColored(np.asarray(im), None, 5, 5, 5, 15))
    except ImportError:
        im = im.filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    arr = np.asarray(im).astype(np.float32)
    arr += np.asarray(Image.fromarray(rng.normal(128, 7, arr.shape[:2]).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))).astype(np.float32)[..., None] - 128
    Image.fromarray(arr.clip(0, 255).astype(np.uint8)).save(o.salida)


if __name__ == "__main__":
    main()
