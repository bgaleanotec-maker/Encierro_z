# Armas y personajes 3D: de la forma al archivo del juego

La forma se escribe como código: cajas, cilindros y cápsulas que se unen y se restan. Hay un archivo por modelo (`pistola.py`, `escopeta.py`, `rifle.py`, `magnum.py`, `zombi.py`, `zombi_b.py`, `soldado.py`); manos, mangas, materiales y accesorios comunes están en `comun.py`. Lo demás sale solo.

```
pip install numpy scipy scikit-image xatlas pillow
npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer   # fuera del repo; enlazar node_modules aquí y quitar el enlace antes de subir
python ver.py rifle vista.png                               # vista rápida para diseñar (10 a 15 s)
python mallas.py rifle TRABAJO [pieza ...]                  # malla fina -> malla liviana
python hornear.py rifle TRABAJO 1024 1024 [arma|mano]       # desgaste, normales, sombra y materiales
python texturas.py rifle TRABAJO                            # AVIF (calidades en avif.py)
node empacar.mjs TRABAJO ../../www/modelos/rifle/rifle.glb
```

- **Revisar siempre** el error que imprime `mallas.py`: si pasa de unos 3 mm, subir los triángulos de esa pieza.
- **Cambiar una pieza:** editar su función y repetir los pasos (unos 90 segundos por arma).
- **Agregar una mejora:** función nueva + `Pz(...)` en `PARTES` con `mejora='mira'`, el mismo nombre que usa `armas-niveles.js`.
- **Agregar un arma:** archivo como `rifle.py`, con las medidas de esa arma en `gun.js`, y su nombre en `MODELOS` (`visor.js`).
- **Gama baja:** no lleva archivo aparte; el juego achica las texturas al cargarlas.
- **Modelo hecho en Blender o comprado:** sirve igual si exporta GLB con los mismos `extras`: `mueve`, `mejora`, `sin` (se esconde con esa mejora) y `apoyo` (mano que suelta el arma al recargar).

- **Metal gastado:** `PAVON` (acero oscuro) y `ACERO` se pelan solos en los filos y llevan rayones, golpes, grasa y huellas; se ajusta en `tono()` de `hornear.py`. `ensancha(pieza, k)` hace una pieza más gruesa sin rehacerla.
- **Tamaño en pantalla:** el tercer número de `cadera` en `gun.js`: más cerca, más grande.

## Personajes con huesos

```
python mallas.py soldado TRABAJO
python hornear.py soldado TRABAJO 1024 0 zombi            # siempre "zombi" al final; zombi_b va a 512. El zombi saca una textura por ropa (VARIANTES)
python pesos.py soldado TRABAJO                           # huesos, pesos y AVIF
node empacar-personaje.mjs ../../www/modelos/soldado/soldado.glb TRABAJO
node empacar-personaje.mjs ../../www/modelos/zombi/zombi.glb TRABAJO_ZOMBI cabezaB=TRABAJO_ZOMBI_B
```

- `HUESOS` y `pesos()` dicen dónde está cada hueso y cuánto mueve a cada punto. Las posturas están en `www/js/armas3d/poses.js`; el dibujo, en `figuras.js`; cuándo se prenden, en `encender-figuras.js`.
- **Otra ropa:** un nombre más en `VARIANTES` y sus colores en `tono()`. **Otra cara:** un archivo como `zombi_b.py`, con solo la cabeza.
- El empacador deja tres niveles de detalle en el mismo archivo.

## Manos del zombi (Infección)

```
python mallas.py garra TRABAJO
python hornear.py garra TRABAJO 1024 0 zombi
python empacar_vista.py garra TRABAJO ../../www/modelos/garras/garras.glb      # GLB sin librerías
GL=... xvfb-run -a node foto-vista.mjs garra garra.png                   # foto de respaldo; guardarla como www/modelos/garras/garra.webp
```

El puño y la pierna del golpe se hacen igual con `golpe` en vez de `garra`; al hornear: `python hornear.py golpe TRABAJO 64 1024 mano`. Las costuras y surcos van solo en la textura (`FINO`).

- `garra.py` tiene la forma, los huesos de cada dedo, las heridas y los colores. `cerrada()` hace la postura de dedos cerrados que el juego mezcla.
- Los gestos (reposo, acecho, carga y zarpazo) son listas de números en `www/js/modos/garras.js`.
- El archivo actual se hizo con versiones propias y mínimas de `marching_cubes`, `xatlas` y el simplificador, porque esas librerías no estaban en el equipo. Con las de la lista de arriba debería salir igual, con otro acomodo de la textura; falta comprobarlo.

## Capturas y medidas

- `capturas.mjs` (armas) y `capturas-figuras.mjs` (zombis y rival) sacan antes y después sin navegador; necesitan el paquete `gl` y `xvfb-run`.
- `medir.mjs` compara la fluidez en simulación con el dibujo de siempre y con el 3D (`ARMA=rifle`).
- `capturas-juego.mjs` saca el juego como se ve en la mano, de lado o de pie, con cámara, rivales y mira. Con `VIDEO=1` hace un guion fijo de 9 segundos, cuadro por cuadro. `R=/otra/copia` captura otra versión con la misma escena.

## Pintura y rótulos

- La pintura clara es el material `HUESO` de `comun.py`; `pinta()` marca dónde va y `rotulo()` escribe el código de cada arma (EZ·17, EZ·09, EZ·12). Son códigos inventados: nada de nombres ni siluetas de marcas reales.
- El vidrio de la mira es `VIDRIO`, con reflejo de verde a ámbar. Los colores de cada material están en `tono()` (`hornear.py`).
