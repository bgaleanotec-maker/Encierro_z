#!/usr/bin/env python3
"""Genera los documentos de Play Store a partir de plantillas/, marca.json y datos.json.

Uso:  python3 docs/play-store/render.py            (desde cualquier carpeta)
      python3 docs/play-store/render.py --check    (solo verifica, no escribe)

- marca.json (raíz del repositorio): nombre del juego e identificador.
- datos.json (esta carpeta): manda sobre marca.json. Los datos personales no se suben al repositorio:
  se pueden dar en otro archivo con DATOS_PRIVADOS=/ruta/privado.json, que manda sobre los dos.
- Bloques <!-- si:compras --> ... <!-- /si --> y <!-- si:v2 --> ... <!-- /si -->: solo salen en las
  versiones que los usan: privacidad.html (versión 2 sin ventas; es la que `npm run marca` copia a www/) y
  privacidad-lanzamiento.html (versión 2 con ventas y servidor de compras).
Falla si un texto de la ficha pasa el límite de Google.
"""
import json
import os
import re
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
PLANTILLAS = os.path.join(AQUI, "plantillas")
RAIZ = os.path.normpath(os.path.join(AQUI, "..", ".."))
PENDIENTE = {
    "responsable": "[PENDIENTE: nombre completo del titular de la cuenta]",
    "direccion": "[PENDIENTE: dirección]",
    "telefono": "[PENDIENTE: teléfono]",
    "email_soporte": "[PENDIENTE: correo de soporte]",
    "verificador_compras": "[PENDIENTE: servicio que aloja el servidor de compras]",
}
LIMITES = {"titulo": 30, "breve": 80, "completa": 4000, "novedades": 500, "alt": 140}
# plantilla -> [(archivo de salida, bloques activos)]
SALIDAS = {
    "ficha.md": [("ficha.md", {"compras", "v2"})],
    "privacidad.html": [("privacidad.html", {"v2"}), ("privacidad-lanzamiento.html", {"compras", "v2"})],
}


def leer(ruta):
    if not ruta or not os.path.exists(ruta):
        return {}
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def valores():
    m = leer(os.path.join(RAIZ, "marca.json"))
    v = {"nombre": m.get("nombre", "Encierro Z"), "paquete": m.get("appId", "")}
    for fuente in (leer(os.path.join(AQUI, "datos.json")), leer(os.environ.get("DATOS_PRIVADOS"))):
        v.update({k: x for k, x in fuente.items() if isinstance(x, str) and x.strip() and not k.startswith("_")})
    return v


def bloques(texto, activos):
    def sub(m):
        return m.group(2) if m.group(1) in activos else ""
    texto = re.sub(r"^<!-- si:(\w+) -->\n(.*?)^<!-- /si -->\n", sub, texto, flags=re.S | re.M)
    return re.sub(r"<!-- si:(\w+) -->(.*?)<!-- /si -->", sub, texto, flags=re.S)


def reemplazar(texto, v, html):
    def sub(m):
        x = v.get(m.group(1)) or PENDIENTE.get(m.group(1)) or f"[PENDIENTE: {m.group(1)}]"
        return x.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;") if html else x
    return re.sub(r"\{\{(\w+)\}\}", sub, texto)


def contar(texto):
    filas, errores = ["| Campo | Límite | Caracteres |", "|---|---|---|"], []
    for m in re.finditer(r"<!-- campo:(\w+) -->\n(.*?)\n<!-- /campo -->", texto, re.S):
        campo, n = m.group(1), len(m.group(2).strip("\n"))
        lim = LIMITES[campo.split("_")[0]]
        if n > lim:
            errores.append(f"{campo}: {n} de {lim}")
        filas.append(f"| {campo} | {lim} | {n} |")
    return "\n".join(filas), errores


def main():
    v, errores = valores(), []
    for plantilla, salidas in SALIDAS.items():
        with open(os.path.join(PLANTILLAS, plantilla), encoding="utf-8") as f:
            base = f.read()
        for nombre, activos in salidas:
            t = reemplazar(bloques(base, activos), v, nombre.endswith(".html"))
            if nombre == "ficha.md":
                tabla, err = contar(t)
                errores += err
                t = t.replace("<!-- tabla-conteo -->", tabla)
                print(tabla)
            pend = sorted(set(re.findall(r"\[PENDIENTE: [^\]]+\]", t)))
            print(f"{nombre}: " + (f"faltan {', '.join(pend)}" if pend else "completo"))
            if "--check" not in sys.argv:
                with open(os.path.join(AQUI, nombre), "w", encoding="utf-8") as f:
                    f.write(t)
    if errores:
        sys.exit("Texto demasiado largo: " + "; ".join(errores))


if __name__ == "__main__":
    main()
