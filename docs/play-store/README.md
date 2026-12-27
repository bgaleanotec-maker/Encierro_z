# Encierro Z en Google Play

Empieza por `checklist-publicacion.md`. Revisado con la ayuda oficial el 22 de diciembre de 2026.

| Archivo | Para qué |
|---|---|
| `checklist-publicacion.md` | Guía paso a paso, calendario, países y lo que queda permanente |
| `prueba-cerrada.md` | Mensajes de WhatsApp, lista diaria de 14 días y borrador para pedir producción |
| `ficha.md` | Textos ES y EN con Guerra primero, palabras de búsqueda e imágenes |
| `graficos/` | Ícono, gráfico destacado y 7 capturas por idioma |
| `privacidad.html` | Borrador de la política para la versión actual, sin ventas. `npm run marca` la copia a `www/` solo con `politicaPublicada: true` |
| `privacidad-lanzamiento.html` | Borrador para cuando se active el cobro con Google Play |
| `seguridad-datos.md` | Respuestas propuestas de seguridad de los datos |
| `clasificacion.md` | Respuestas propuestas de edad, clasificación y anuncios |
| `pendientes-del-juego.md` | Lo que el código debe corregir para pasar la revisión |

**Contra qué versión están escritos:** la 1.0.11, publicada el 26 de diciembre de 2026 (`main` 0e96441), más el cambio de puntería de Guerra en el mismo cuarto que sale en la 1.0.12 (PR 37), con todo abierto y sin ventas. Sirven igual para la prueba cerrada y para el lanzamiento. Si el juego cambia lo que envía, lo que vende o lo que muestra, hay que revisarlos otra vez.

**Al activar el cobro** (`proveedor: 'play'`): la política sale de `privacidad-lanzamiento.html`, la ficha suma el párrafo del punto 3 y «Compras digitales» pasa a Sí en la clasificación. Seguridad de los datos no cambia, porque la app cobra sin servidor propio.

## Pendiente de Brian

1. La edad ya está decidida: 18 años en adelante. El juego ya la pregunta al entrar.
2. El nombre del responsable ya está confirmado; va en los datos privados hasta que apruebe la política.
3. Leer y aprobar la política.
4. Confirmar el identificador propuesto, `com.encierroz.juego`. El nombre de desarrollador ya quedó en la cuenta: Encierro Studio.
5. Crear la llave de firma nueva (`checklist-publicacion.md`).
6. Países de la primera ola.

## Volver a generar

```bash
python3 docs/play-store/render.py          # ficha y política, desde plantillas/, marca.json y datos.json
```

Los datos personales no van en este repositorio, que es público. Ponlos en un archivo aparte y corre `DATOS_PRIVADOS=/ruta/privado.json python3 docs/play-store/render.py`; después no subas el resultado, salvo la política ya aprobada.

Imágenes: `fuentes/cuarto.py` dibuja los cuartos inventados; `fuentes/guerra.mjs`, `fuentes/capturas.mjs` y `fuentes/poligono.mjs` hacen las escenas con el código del juego, y `fuentes/tresd.mjs` les pone las armas y figuras 3D (necesita un WebGL2 para Node, como `gl`); `fuentes/graficos.py` les pone el título y arma el ícono y el gráfico destacado. Los cuartos van a 540 × 960, inclinación -0.16, altura 1.35 y campo visual 1.2217 rad.
