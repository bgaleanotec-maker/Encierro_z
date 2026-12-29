# Los lugares que se ven sin cámara

El jugador no camina, solo gira. Por eso cada escenario es una foto de 360 grados hecha en Blender con luz calculada de verdad: el celular la pinta con un solo dibujo por cuadro y se ve mejor que un modelo 3D en vivo.

Cada lugar trae capas que `www/js/mundo3d/vista.js` suma en vivo:

| Archivo | Qué es |
|---|---|
| `a?.avif` | luz fija (seis caras: n, e, s, o, u arriba, d abajo) |
| `b?.avif` | luz que parpadea o gira, si el lugar la tiene |
| `c?.avif` | el lugar alumbrado por la linterna; el juego deja ver solo el cono que sigue a la mira, y con ella pinta el fogonazo |
| `z.avif` | distancia de cada punto: bruma que se mueve, zombis que quedan detrás de lo que tienen delante y rumbos despejados por donde salen |
| `franja.avif` | la misma foto en una tira, para celulares sin WebGL y mientras llega lo demás |
| `ficha.json` | linterna, parpadeo, bruma, luz del arma y tinte de las fotos de respaldo |

## Rehacer o crear un lugar

```bash
python3 -m venv e && e/bin/pip install bpy numpy pillow OpenEXR scipy
cd tools/mundo3d
python render.py niebla /tmp/niebla 1280 26 NESOUD AC     # A, B y C: grupos de luz; unos 15 a 40 minutos
python revelar.py niebla /tmp/niebla ../../www/mundo/niebla
python revelar.py niebla /tmp/niebla x --ver vista.png --linterna   # solo mirar
```

`<lugar>.py` arma la escena (norte = +y, arriba = +z, el ojo a 1,6 m) y `ficha_<lugar>.py` dice cómo se revela: niebla, cielo, exposición, calidad. Cambiar la ficha no obliga a repetir el render. Para mirar rápido: 360 de lado y 12 muestras.

Para que un escenario nuevo use un lugar basta con que la carpeta se llame como su id en `escenarios.js`.
