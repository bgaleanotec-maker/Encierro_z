# Encierro Z en Google Play

Empieza por `checklist-publicacion.md`. Revisado con la ayuda oficial el 22 de diciembre de 2026.

| Archivo | Para qué |
|---|---|
| `checklist-publicacion.md` | Guía paso a paso, calendario, países y lo que queda permanente |
| `prueba-cerrada.md` | Mensajes de WhatsApp, lista diaria de 14 días y borrador para pedir producción |
| `ficha.md` | Textos ES y EN de la prueba y del lanzamiento, palabras de búsqueda e imágenes |
| `graficos/` | Ícono, gráfico destacado y capturas |
| `privacidad.html` | Borrador de la política para la versión 2 sin ventas. `npm run marca` la copia a `www/privacidad.html` |
| `privacidad-lanzamiento.html` | Borrador para cuando se active el cobro: compras y servidor que las comprueba |
| `seguridad-datos.md` | Respuestas propuestas de seguridad de los datos |
| `clasificacion.md` | Respuestas propuestas de edad, clasificación y anuncios |
| `pendientes-del-juego.md` | Lo que el código debe corregir para pasar la revisión |

**Qué juego de documentos usar:** el que corresponda al paquete que subes. Para la prueba cerrada con la versión 2 usa `privacidad.html`, la sección «Versión 2» de `seguridad-datos.md` y los textos de lanzamiento de la ficha **sin** el bloque «Gratis para empezar» hasta que los cobros funcionen. Al activar el cobro (`proveedor: 'play'`), `www/privacidad.html` debe salir de `privacidad-lanzamiento.html`. Mientras falten nombre, dirección, teléfono y correo, o la aprobación de Brian, `v2` no debe pasar a `main`: `main` publica el sitio solo. Revisado contra `v2` en d2c14ae: si el juego cambia lo que envía, hay que revisar otra vez.

## Decide Brian

1. Edad: 18+ (Brian, 24 dic). El juego pregunta «¿Tienes 18 años o más?» la primera vez.
2. Nombre de desarrollador: Encierro Studio propuesto.
3. Correo, dirección y teléfono públicos.
4. Aprobar la política.
5. Países de la primera ola.

## Volver a generar

```bash
python3 docs/play-store/render.py          # ficha y política, desde plantillas/, marca.json y datos.json
```

Los datos personales no van en este repositorio, que es público. Ponlos en un archivo aparte y corre `DATOS_PRIVADOS=/ruta/privado.json python3 docs/play-store/render.py`; después no subas el resultado, salvo la política ya aprobada.

Imágenes: `fuentes/cuarto.py` dibuja los cuartos inventados, `fuentes/capturas.mjs` hace las capturas con el código del juego y `fuentes/graficos.py` arma el ícono y el gráfico destacado. Medidas usadas: capturas con el cuarto a 540 × 960, inclinación -0.16 y altura 1.6 (prueba) o 1.35 (lanzamiento), campo visual 1.2217 rad; destacado a 1024 × 500 e inclinación -0.08.
