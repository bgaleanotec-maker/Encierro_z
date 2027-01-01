# Armas y personajes 3D: de la forma al archivo del juego

La forma se escribe como código: cajas, cilindros y cápsulas que se unen y se restan. Hay un archivo por modelo (`pistola.py`, `escopeta.py`, `rifle.py`, `magnum.py`, `golpe.py`, `garra.py`); materiales y accesorios comunes están en `comun.py`. La mano con guante sale de un cuerpo humano libre (CC0); la manga es propia. Ver «Manos que sostienen». `zombi.py` y `zombi_b.py` son los zombis de antes; los de ahora y el soldado están en `tools/figuras`. Lo demás sale solo.

```
pip install numpy scipy scikit-image xatlas pillow
npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer   # fuera del repo; enlazar node_modules aquí y quitar el enlace antes de subir
python ver.py rifle vista.png                               # vista rápida para diseñar (10 a 15 s)
python mallas.py rifle TRABAJO [pieza ...]                  # malla fina -> malla liviana
python hornear.py rifle TRABAJO 1024 1024 [arma|mano]       # desgaste, normales, sombra y materiales
python manos_base.py BASE && python brazo_base.py BASE       # una sola vez para todas las armas (necesita bpy y MPFB2; unos 3 minutos)
python guante.py BASE && node empacar-mano.mjs BASE ../../www/modelos/mano/mano.glb   # la textura de guante y manga
python manos.py rifle TRABAJO BASE                           # dedos cerrados sobre el arma, brazo y sombra de contacto
python texturas.py rifle TRABAJO 512                         # AVIF (calidades en avif.py)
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

Los zombis y el soldado de Guerra se hacen en `tools/figuras` (ver su LEEME) y se empacan con `empacar-personaje.mjs`.

- `HUESOS` y `pesos()` dicen dónde está cada hueso y cuánto mueve a cada punto. Las posturas están en `www/js/armas3d/poses.js`; el dibujo, en `figuras.js`; cuándo se prenden, en `encender-figuras.js`.
- **Otra ropa:** un nombre más en `VARIANTES` y sus colores en `tono()`. **Otra cara:** un archivo como `zombi_b.py`, con solo la cabeza.
- El empacador deja tres niveles de detalle en el mismo archivo.

## Manos que sostienen

- Cada arma dice en `MANOS` dónde va la palma, hacia dónde salen los dedos, qué tan cerrados van y por dónde cae el codo. `manos.py` cierra cada dedo hasta tocar el arma sin atravesarla.
- `mueve='manoi'` es la mano de apoyo: se suelta para recargar. El recorrido está en `datos3d.suelta` (`gun.js`) y `visor.js`.
- La manga es una sola pieza que nace encima del guante y sigue hasta más arriba del codo, sin piel a la vista ni hueco, sea cual sea el giro de la muñeca. `brazo_base.py` simula la tela sobre un antebrazo de medidas reales: afina en la muñeca y solo junta tela detrás del puño y en el codo (unos 70 segundos). `TELA=poca,mucha,rigidez,cuadros` cambia cuánta sobra lejos y cerca de esos dos sitios; más rigidez da pliegues más grandes, que son los que se leen en un celular.
- `manga()` en `manos.py` pone la manga en cada mano: el puño sigue a la mano y el brazo toma su dirección poco a poco, en curva, para que la muñeca no se quiebre. `pegar()` saca guante y tela de dentro del arma. `GRANDE` y `FLACA` son el tamaño de la mano y el grueso del brazo; `AM`, los anillos que quedan en el modelo; lo fino va en la textura.
- `cierra=(1, 2, 3)` en una mano recuesta la punta de esos dedos (medio, anular, meñique) sobre el arma, para que rodeen la empuñadura y no se vean como bolitas. Hoy solo lo usa la escopeta.
- Guante y manga comparten una sola textura para las cuatro armas y el puño. Vive en `www/modelos/mano/mano.glb`, se descarga una vez y `visor.js` se la pone a todas: cambiar colores o relieve es repetir `guante.py` y `empacar-mano.mjs`, sin tocar las armas (salvo el relieve grueso del guante, que también va en la silueta: ahí hay que repetir `manos.py`).
- Al cambiar las manos, rehacer las fotos para celulares sin 3D: `fotos.mjs` (con `SOLO=armas` deja los zombis como están) más `tools/figuras/fotos.py`, y `foto-vista.mjs puno`.

## Manos del zombi (Infección)

```
python mallas.py garra TRABAJO
python hornear.py garra TRABAJO 1024 0 zombi
python empacar_vista.py garra TRABAJO ../../www/modelos/garras/garras.glb      # GLB sin librerías
GL=... xvfb-run -a node foto-vista.mjs garra garra.png                   # foto de respaldo; guardarla como www/modelos/garras/garra.webp
```

El puño y la pierna del golpe van por el camino de las armas: `mallas.py golpe`, `hornear.py golpe TRABAJO 512 64 arma`, `manos.py`, `texturas.py` y `empacar.mjs`.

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
