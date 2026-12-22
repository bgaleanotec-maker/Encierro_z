# Armas 3D: de la forma al archivo del juego

La forma se escribe como código (`pistola.py`): cajas, cilindros y cápsulas que se unen y se restan. Lo demás sale solo.

```
pip install numpy scipy scikit-image xatlas pillow
npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer   # fuera del repo; NODE_PATH no sirve con ESM: enlazar node_modules aquí
python ver.py vista.png                               # vista rápida para diseñar (13 s)
python mallas.py TRABAJO [pieza ...]                  # malla fina -> malla liviana (18 s)
python hornear.py TRABAJO 1024 1024 [arma|mano]       # desgaste, normales, sombra y materiales (30 s cada uno)
python texturas.py TRABAJO 82 86 78 512 512           # WebP
node empacar.mjs TRABAJO ../../www/modelos/pistola/pistola.glb
```

- **Cambiar una pieza:** editar su función y repetir los pasos.
- **Agregar una mejora:** función nueva + renglón en `PARTES` + nombre en `empacar.mjs` y en `visible()` de `visor.js`.
- **Agregar un arma:** archivo como `pistola.py`, con las medidas de esa arma en `gun.js`, y un renglón en `MODELOS` (`visor.js`).
- **Modelo hecho en Blender o comprado:** sirve igual si exporta GLB con los mismos nombres de nodo y `extras.mueve` / `extras.mejora`.
- `capturas.mjs` saca antes y después sin navegador (necesita el paquete `gl` y `xvfb-run`).
- `medir.mjs` compara la fluidez en simulación con el dibujo de siempre y con el 3D.
- La versión liviana sale igual, con las texturas de `arma` a 512 y `texturas.py TRABAJO 80 84 76 512 256`.
