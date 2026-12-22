# Encierro Z en Google Play

Empieza por `checklist-publicacion.md`. Revisado con la ayuda oficial el 22 de diciembre de 2026.

| Archivo | Para qué |
|---|---|
| `checklist-publicacion.md` | Guía paso a paso, calendario, países y lo que queda permanente |
| `prueba-cerrada.md` | Mensajes de WhatsApp, lista diaria de 14 días y borrador para pedir producción |
| `ficha.md` | Textos ES y EN de la prueba y del lanzamiento, palabras de búsqueda e imágenes |
| `graficos/` | Ícono, gráfico destacado y capturas |
| `privacidad.html` | Borrador de la política para la versión 1.0 |
| `privacidad-v2-prueba.html` | Borrador para probar la versión 2, sin ventas |
| `privacidad-lanzamiento.html` | Borrador para el lanzamiento: versión 2 con compras |
| `seguridad-datos.md` | Respuestas propuestas de seguridad de los datos |
| `clasificacion.md` | Respuestas propuestas de edad, clasificación y anuncios |
| `pendientes-del-juego.md` | Lo que el código debe corregir para pasar la revisión |

**Qué juego de documentos usar:** el que corresponda al paquete que subes. Si la prueba cerrada arranca con la versión 2, usa `privacidad-v2-prueba.html`, la sección «Versión 2» de `seguridad-datos.md` y los textos de lanzamiento de la ficha **sin** el bloque «Gratis para empezar» hasta que los cobros funcionen. Revisado contra `v2` en 598f0f6: si el juego cambia lo que envía, hay que revisar otra vez.

## Decide Brian

1. Edad: 16+ propuesta.
2. Nombre de desarrollador: Cumpliasoft Games propuesto.
3. Correo, dirección y teléfono públicos.
4. Aprobar la política.
5. Países de la primera ola.

## Volver a generar

```bash
python3 docs/play-store/render.py          # ficha y política, desde plantillas/, marca.json y datos.json
```

Los datos personales no van en este repositorio, que es público. Ponlos en un archivo aparte y corre `DATOS_PRIVADOS=/ruta/privado.json python3 docs/play-store/render.py`; después no subas el resultado, salvo la política ya aprobada.

Imágenes: `fuentes/cuarto.py` dibuja los cuartos inventados, `fuentes/capturas.mjs` hace las capturas con el código del juego y `fuentes/graficos.py` arma el ícono y el gráfico destacado. Medidas usadas: capturas con el cuarto a 540 × 960, inclinación -0.16 y altura 1.6 (prueba) o 1.35 (lanzamiento), campo visual 1.2217 rad; destacado a 1024 × 500 e inclinación -0.08.
