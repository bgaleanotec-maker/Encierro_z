#!/usr/bin/env python3
"""Genera los documentos de Play Store con el nombre y datos actuales de marca.json.

Uso:  python3 render.py            (desde cualquier carpeta)
      python3 render.py --check    (solo verifica, no escribe)

Lee /home/user/survivor/marca.json (o la ruta en la variable MARCA_JSON),
reemplaza los marcadores {{...}} de plantillas/ y escribe el resultado en esta carpeta.
Verifica los límites de caracteres de la ficha y avisa si quedan marcadores sin valor.
"""
import json, os, re, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
PLANTILLAS = os.path.join(AQUI, "plantillas")
MARCA = os.environ.get("MARCA_JSON", os.path.normpath(os.path.join(AQUI, "..", "..", "marca.json")))

# marcador -> claves posibles en marca.json (se acepta notación con puntos para objetos anidados)
CLAVES = {
    "nombre": ["nombre", "name", "app_name", "appName", "titulo"],
    "desarrollador": ["desarrollador", "developer", "empresa", "company", "developer_name"],
    "email_soporte": ["email_soporte", "support_email", "soporte", "email", "contacto.email"],
    "url_privacidad": ["url_privacidad", "privacy_url", "privacidad", "politica_privacidad"],
    "paquete": ["paquete", "package", "appId", "app_id", "package_name", "id_paquete"],
    "sitio_web": ["sitio_web", "website", "web", "url"],
    "domicilio": ["domicilio", "direccion", "address", "ciudad"],
}
PENDIENTE = {
    "url_privacidad": "[PENDIENTE: URL pública de la política de privacidad]",
    "email_soporte": "[PENDIENTE: correo de soporte]",
    "sitio_web": "[PENDIENTE: sitio web, opcional]",
    "domicilio": "[PENDIENTE: domicilio, p. ej. Bogotá D.C., Colombia]",
    "paquete": "[PENDIENTE: identificador de paquete]",
}
# Solo se usan si marca.json no existe o no trae la clave (se avisa en pantalla).
# nombre: recomendado en docs/nombre.md; desarrollador: el indicado para el proyecto.
RESPALDO = {
    "nombre": "Encierro Z",
    "desarrollador": "Cumpliasoft S.A.S.",
    "domicilio": "Bogotá D.C., Colombia",
}
LIMITES = {"titulo": 30, "breve": 80, "completa": 4000}
ARCHIVOS = ["ficha.md", "privacidad.html", "clasificacion.md", "seguridad-datos.md", "checklist-publicacion.md"]


def buscar(d, ruta):
    for parte in ruta.split("."):
        if not isinstance(d, dict) or parte not in d:
            return None
        d = d[parte]
    return d if isinstance(d, str) and d.strip() else None


def cargar_marca():
    if not os.path.exists(MARCA):
        print(f"AVISO: no existe {MARCA}; los marcadores quedan como [PENDIENTE].")
        return {}
    with open(MARCA, encoding="utf-8") as f:
        datos = json.load(f)
    valores = {}
    for marcador, claves in CLAVES.items():
        for c in claves:
            v = buscar(datos, c)
            if v:
                valores[marcador] = v.strip()
                break
    return valores


def completar(valores):
    for k, v in RESPALDO.items():
        if k not in valores:
            print(f"AVISO: '{k}' no está en marca.json; se usa el valor de respaldo «{v}».")
            valores[k] = v
    return valores


def escapar_html(v):
    return v.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def reemplazar(texto, valores, html=False):
    def sub(m):
        k = m.group(1)
        v = valores.get(k) or PENDIENTE.get(k) or f"[PENDIENTE: {k}]"
        return escapar_html(v) if html else v
    return re.sub(r"\{\{(\w+)\}\}", sub, texto)


def campos(texto):
    return {m.group(1): m.group(2).strip("\n")
            for m in re.finditer(r"<!-- campo:(\w+) -->\n(.*?)\n<!-- /campo -->", texto, re.S)}


def tabla_conteo(plantilla, render, nombre):
    filas = ["| Campo | Límite | Caracteres (con el nombre actual) | Estado |", "|---|---|---|---|"]
    errores = []
    for k, v in campos(render).items():
        lim = LIMITES[k.rsplit("_", 1)[0]]
        n = len(v)
        ok = n <= lim
        if not ok:
            errores.append(f"{k}: {n} > {lim}")
        filas.append(f"| {k} | {lim} | {n} | {'OK' if ok else 'EXCEDE'} |")
    # margen del nombre en el título: cuántos caracteres puede tener el nombre
    lineas = ["", f"Nombre actual: «{nombre}» ({len(nombre)} caracteres)."]
    for k, v in campos(plantilla).items():
        if k.startswith("titulo"):
            resto = len(v.replace("{{nombre}}", ""))
            lineas.append(f"- {k}: el nombre puede tener hasta **{30 - resto}** caracteres con este texto; si es más largo, usa solo el nombre como título.")
    lineas.append("")
    lineas.append("Conteo hecho con `len()` de Python sobre el texto exacto (los saltos de línea cuentan como 1 carácter).")
    return "\n".join(filas + lineas), errores


def main():
    solo_ver = "--check" in sys.argv
    valores = completar(cargar_marca())
    nombre = valores.get("nombre", "[PENDIENTE: nombre]")
    errores = []
    for a in ARCHIVOS:
        with open(os.path.join(PLANTILLAS, a), encoding="utf-8") as f:
            plantilla = f.read()
        salida = reemplazar(plantilla, valores, html=a.endswith(".html"))
        if a == "ficha.md":
            tabla, err = tabla_conteo(plantilla, salida, nombre)
            errores += err
            salida = salida.replace("<!-- tabla-conteo -->", tabla)
            print(tabla)
        pend = sorted(set(re.findall(r"\[PENDIENTE: [^\]]+\]", salida)))
        if pend:
            print(f"{a}: quedan sin valor -> {', '.join(pend)}")
        if not solo_ver:
            with open(os.path.join(AQUI, a), "w", encoding="utf-8") as f:
                f.write(salida)
    if errores:
        print("ERROR de longitud: " + "; ".join(errores))
        sys.exit(1)
    print("Listo." if not solo_ver else "Verificación terminada.")


if __name__ == "__main__":
    main()
