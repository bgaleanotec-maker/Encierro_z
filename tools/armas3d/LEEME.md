# Armas y personajes 3D: de la forma al archivo del juego

La forma se escribe como código: cajas, cilindros y cápsulas que se unen y se restan. Hay un archivo por modelo (`pistola.py`, `escopeta.py`, `rifle.py`, `magnum.py`, `zombi.py`); manos, mangas, materiales y accesorios comunes están en `comun.py`. Lo demás sale solo.

```
pip install numpy scipy scikit-image xatlas pillow
npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer   # fuera del repo; enlazar node_modules aquí y quitar el enlace antes de subir
python ver.py rifle vista.png                               # vista rápida para diseñar (10 a 15 s)
python mallas.py rifle TRABAJO [pieza ...]                  # malla fina -> malla liviana
python hornear.py rifle TRABAJO 1024 1024 [arma|mano]       # desgaste, normales, sombra y materiales
python texturas.py rifle TRABAJO 82 84 78 512 512           # WebP
node empacar.mjs TRABAJO ../../www/modelos/rifle/rifle.glb
```

- **Revisar siempre** el error que imprime `mallas.py`: si pasa de unos 3 mm, subir los triángulos de esa pieza.
- **Cambiar una pieza:** editar su función y repetir los pasos (unos 90 segundos por arma).
- **Agregar una mejora:** función nueva + `Pz(...)` en `PARTES` con `mejora='mira'`, el mismo nombre que usa `armas-niveles.js`.
- **Agregar un arma:** archivo como `rifle.py`, con las medidas de esa arma en `gun.js`, y su nombre en `MODELOS` (`visor.js`).
- **Versión liviana:** lo mismo con las texturas de `arma` a 512 y `texturas.py rifle TRABAJO 80 84 76 256 512`.
- **Modelo hecho en Blender o comprado:** sirve igual si exporta GLB con los mismos `extras`: `mueve`, `mejora`, `sin` (se esconde con esa mejora) y `apoyo` (mano que suelta el arma al recargar).

## Personaje con huesos

```
python mallas.py zombi TRABAJO
python hornear.py zombi TRABAJO 1024 0 zombi
# pasar zombi_color, zombi_normal y zombi_orm (512) a WebP con calidad 82, 82 y 76
python pesos.py zombi TRABAJO
node empacar-personaje.mjs TRABAJO ../../www/modelos/zombi/zombi.glb
```

`HUESOS` y `pesos()` de `zombi.py` dicen dónde está cada hueso y cuánto mueve a cada punto. El movimiento está en `www/js/armas3d/zombi.js` (`posar`).

## Capturas y medidas

- `capturas.mjs` (armas) y `capturas-zombi.mjs` sacan antes y después sin navegador; necesitan el paquete `gl` y `xvfb-run`.
- `medir.mjs` compara la fluidez en simulación con el dibujo de siempre y con el 3D (`ARMA=rifle`).
