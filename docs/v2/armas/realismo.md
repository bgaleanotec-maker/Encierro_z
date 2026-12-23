# Armas que se vean reales con poco peso

Comparación y muestra: rama `v2-armas-reales`. Pistola adaptada a la versión unida: rama `v2-pistola-3d`, sale de `v2` (d4fc15f). Escopeta, rifle, magnum y zombi de muestra: rama `v2-armas-3d`, sale de `v2-candidata-pistola` (b82fc0c). **Las armas se prenden solas en los celulares que pueden; los demás siguen con el dibujo de siempre. El zombi viene apagado.**

## Recomendación

Armas en 3D (archivo GLB) con Three.js, que el proyecto ya trae para el modo AR. Se descarga solo el arma en uso, después de empezar la partida; mientras llega, o si el celular no puede, queda el dibujo actual.

![Antes y muestra](realismo/antes-despues.jpg)

| Pistola de muestra | Medido |
|---|---|
| Archivo completo: arma, mano, manga y piezas de los cinco niveles | **686 KB** (texturas 512 KB, malla 175 KB) |
| Misma arma con texturas a la mitad, para gama baja | 347 KB (432 KB desde que trae la mano que recarga) |
| Triángulos en pantalla | 12.754 básica, 14.874 en nivel 5 |
| Llamadas de dibujo por cuadro | 5 básica, 8 en nivel 5 (el dibujo 2D hace 739 rellenos y 347 trazos) |
| Memoria de video de las texturas (cálculo: ancho × alto × 4 × 1,33) | 16,8 MB; 5,2 MB en la versión de gama baja |
| Código que hay que cargar, comprimido | Three 179 KB (ya está en la app) + lector GLB 20 KB + visor 5 KB |
| Fluidez en celular | **sin medir**: no se ha probado en ningún teléfono ni navegador |

## Las cuatro armas

![Antes y después](realismo/armas-antes-despues.jpg)

| | Archivo | Versión para 4 GB o menos | Triángulos con todas sus piezas |
|---|---|---|---|
| Pistola | 684 KB | 432 KB | 17.280 |
| Escopeta | 810 KB | 510 KB | 22.146 |
| Rifle | 853 KB | 530 KB | 23.292 |
| Magnum | 751 KB | 475 KB | 17.872 |

- Cada archivo trae arma, mano derecha, mano de apoyo, mano que recarga (con su cargador, cartucho o balas) y las piezas de los cinco niveles.
- **En la app** se cargan primero la que está en la mano y luego, de a una, las que el jugador lleva. **En la web** solo la que saque, para no gastar datos. Mientras una llega, se ve su dibujo de siempre.
- Memoria de video de las texturas (cálculo): unos 17 MB por arma, 67 MB las cuatro; en la versión liviana, unos 6 y 25 MB.
- El puño y la patada siguen en 2D.
- **Diseño:** propio. El rifle tiene guardamanos de ocho lados y culata abierta; la escopeta, culata que cae; el revólver, cañón de seis caras. Ninguno copia un modelo real.

## Zombi de muestra

![Antes y después](realismo/zombi-antes-despues.jpg)

Es el caminante, para comparar antes de hacer los demás. **Solo se ve con `?zombi3d=si` en la dirección** (`www/js/armas3d/zombi.js`); en la app no aparece. Se puede combinar con `?armas3d=si`.

- **Peso:** 794 KB, un archivo para todos los caminantes. 14.228 triángulos, 18 huesos, un dibujo por zombi.
- **Movimiento:** los huesos siguen los datos que ya tenía `enemies.js`: paso, cojera, ataque, golpe en la cabeza o el cuerpo, y la caída con física. Al acercarse estira los brazos.
- **Puntería:** no cambia. La cabeza del modelo queda dentro del círculo de impacto en la cabeza en todo el paso (a menos de medio radio del centro).
- **Falta antes de usarlo en serio:** medirlo en celulares con 5 a 10 zombis; una versión con menos triángulos para los lejanos; variantes de ropa y cara (hoy todos son iguales); corredor y bruto; compartir el WebGL con las armas, porque hoy usa otro.

## Alternativas

M = medido aquí. E = estimado. D = dato de la documentación.

| | Dibujo por código mejorado | Imágenes pregrabadas por ángulo | **GLB con Three.js** | Otro motor |
|---|---|---|---|---|
| Realismo | Bajo: caras planas, sin reflejos (M, es lo de hoy) | Alto en una luz fija; no responde al cuarto ni al fogonazo | Alto: metal, tela, desgaste, luz de la cámara y del disparo (M en capturas) | Igual que Three o mejor |
| Descarga | 0 extra | 10 KB por cuadro (M) × unos 40 cuadros × 6 aspectos = 2,4 MB por arma (E) | 0,69 MB por arma con todos sus niveles (M); 2,7 MB las cuatro (E) | Motor: PlayCanvas 773 KB, Babylon 2 MB comprimidos (M); más las mismas armas |
| Memoria | Mínima | 1 MB por cuadro abierto (M): unos 40 MB por aspecto (E) | 17 MB por arma, 5 en gama baja (M por cálculo) | Similar a Three, más el motor |
| Gama baja | Carga el procesador; crece con cada detalle | Fluida, con tirones al abrir imágenes (E) | Carga la tarjeta gráfica; debe ir bien con un arma (E, falta probar) | Peor arranque (E) |
| Cambiar un arma | Programar cada cara | Volver a sacar cientos de imágenes | Cambiar una pieza y regenerar: unos 2 minutos (M) | Igual que GLB, más rehacer el juego |
| Cinco niveles | Una pieza dibujada por nivel | Multiplica todo por seis | Piezas del mismo archivo que se prenden | Igual que GLB |
| Con la cámara | Ya funciona | Fácil | Se dibuja aparte, transparente, y se copia encima | Unreal y Unity obligan a otra app y rompen el enlace de invitado |

Three alcanza para una sola arma en pantalla. Unreal y Unity se descartan por peso y porque el invitado entra por un enlace sin instalar.

### Compresión

- **Malla:** Meshopt. Su lector pesa poco y ya va dentro de `gltf.min.js`. Draco necesita otro decodificador y no justifica el cambio con 15.000 triángulos.
- **Texturas:** WebP por ahora. KTX2 usa de 4 a 8 veces menos memoria de video (D), pero su lector suma unos 245 KB comprimidos (M) y las normales pesan más que en JPG (D). Conviene cuando haya varias armas o zombis en 3D a la vez. No se midió un KTX2 real: la versión disponible de la herramienta no lo genera.

## Cómo queda inmersiva

- **Luz del cuarto:** cada 0,4 s se mide la cámara reducida a 12×12 y se ajustan brillo, color y lado de la luz.
- **Disparo:** el fogonazo ilumina el arma, el guante y la manga.
- **Sombras:** van grabadas en la textura (contacto entre piezas). No hay sombra móvil sobre el piso ni sobre la mano.
- **Retroceso, recarga, sonido, vibración, casquillos y humo:** los mismos de `gun.js`, con la misma posición. No se duplicó nada.

## Licencias y marcas

Diseño y texturas propios, hechos por código; ver `LICENCIA.md` en cada carpeta de `www/modelos/`. Sin nombres, logos ni copia de un arma de marca. El fondo de las capturas también es propio (un cuarto generado), no una foto de celular.

**Paquete pago:** no conviene ahora. El de menor precio que se revisó es "PBR Weapons Pack Low Poly" de Unity Asset Store, US$49: 940 MB sin optimizar y no se comprobó que su licencia permita usarlo fuera de Unity. Otro más completo (US$52 personal, US$231 profesional) usa nombres de armas reales. Si más adelante se quiere un acabado de estudio, mejor encargar un modelo propio.

## Etapas

**Antes de la prueba cerrada: nada obligatorio.** El lanzamiento no depende de esto. La pistola 3D puede entrar para medirla en los celulares de los probadores: si uno no puede, vuelve sola al dibujo de siempre.

1. **Medir (primera actualización de la prueba):** pistola 3D en gama baja, media y alta. Pasa si mantiene la fluidez de hoy (meta 50 a 60 cuadros por segundo) y no calienta. Si no pasa, versión liviana; si tampoco, queda el 2D en ese celular.
2. **Completar (actualización siguiente):** escopeta, rifle, magnum y mano de recarga ya están hechos. Faltan puño y patada en 3D, y los aspectos de la tienda como cambio de color y textura.
3. **Después del lanzamiento:** KTX2, sombra sobre la mano y zombis con el mismo método, si gusta la muestra.

## Cómo funciona en el juego

- **Encendido (`www/js/armas3d/encender.js`):** ya jugando, mide 6 segundos con el dibujo de siempre; descarga Three y el arma que está en la mano; espera 3 segundos y mide otros 6 en 3D. Si el cuadro dura 12 % más y baja de 54 por segundo, vuelve al 2D y lo recuerda hasta la próxima versión.
- **No se intenta:** sin WebGL2, con menos de 3 GB de memoria, con ahorro de datos, en 2G o 3G, o con "Ahorro de batería".
- **Se pausa:** si el gobernador de calidad baja dos escalones. Vuelve tras 15 segundos bien; a la tercera pausa queda en 2D.
- **Versión liviana:** con 4 GB o menos usa los archivos `-ligera.glb` y pinta menos píxeles.
- **Foto del arma:** se conserva. Quieta, el 3D se pinta una vez dentro de la foto y se copia. Al disparar, recargar o girar rápido se pinta directo.
- **Luz:** usa la muestra de 32 × 18 que `camera.js` ya toma; no vuelve a leer el video. En las primeras capturas de la muestra la medición no estaba actuando: el arma salía con la luz mínima. Aquí ya responde al brillo y al color.

![La misma pistola con tres luces](realismo/pistola-luz.jpg)

- **Modo AR:** es otra página (`ar.html`). Al salir del juego se suelta el WebGL, así que nunca hay dos.
- **Memoria:** se suelta tras 30 segundos en el menú o si Android se la lleva; se recarga hasta dos veces.
- **Interruptor general:** `ARMAS_3D = 'no'` en `encender.js`. En la web, `?armas3d=no` o `?armas3d=si`.
- **Para medir en la prueba cerrada:** Ajustes, "Mostrar FPS". La línea agrega "3D" cuando el arma se ve en 3D.

Archivos de otros que cambian: `gun.js` (capa 3D y foto), `camera.js` (guarda la última muestra), `game.js` (marca "3D" en los FPS), `main.js` (una línea de arranque) `armas-niveles.js` (`cargador` en los aspectos) y `enemies.js` (capa del zombi de muestra).

## Fluidez en simulación

`tools/armas3d/medir.mjs`, pistola, 360 × 800, sin zombis. JavaScript del juego completo por cuadro:

| | Dibujo de siempre | 3D |
|---|---|---|
| En reposo | 0,07 ms; 7 órdenes | 0,08 ms; 7 órdenes; se repinta 0,4 veces por segundo |
| Jugando: girar, apuntar, 2 tiros por segundo | 0,58 ms; 281 órdenes y 35 degradados | 0,22 ms; 13 órdenes, 3 degradados y 2,5 dibujos WebGL; se repinta 30 veces por segundo |

Con las otras armas, jugando, sin contar el trabajo de la tarjeta gráfica: escopeta 0,51 ms en 2D y 0,19 en 3D; rifle 0,40 y 0,13; magnum 0,84 y 0,14. Con 8 zombis a la vez, dibujarlos toma cerca de 1,0 ms en 2D y entre 0,6 y 1,5 ms con la muestra 3D.

El procesador trabaja menos con las armas y parecido con los zombis. **La carga de la tarjeta gráfica no se puede medir aquí** (con WebGL por software, jugando sube a 1,1 ms): por eso el juego se prueba solo en cada celular.

## Pruebas

`tests/armas/arma3d.mjs` (119 comprobaciones): peso, piezas y licencia de las cuatro armas y del zombi, respaldo al 2D, foto y encendido automático. Todas las pruebas de Node pasan con estos cambios (`npm run probar`; dos necesitan navegador y se omiten). El camino completo (medir, descargar, probar, quedarse) también se corrió con el juego de `www/` y con el construido, con WebGL por software: el arma apareció a los 7 segundos y luego llegaron las otras tres. Las capturas salen del juego real con WebGL por software, con el doble de resolución.

## Fuentes

- Formatos de textura: https://www.donmccurdy.com/2024/02/11/web-texture-formats/
- Meshopt: https://github.com/zeux/meshoptimizer
- Three.js r178 y `KTX2Loader`: https://github.com/mrdoob/three.js
