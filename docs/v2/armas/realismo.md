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

| | Archivo | Antes (normal + 4 GB o menos) | Triángulos con todas sus piezas |
|---|---|---|---|
| Pistola | 373 KB | 684 KB + 432 KB | 17.280 |
| Escopeta | 466 KB | 810 KB + 510 KB | 22.146 |
| Rifle | 507 KB | 853 KB + 530 KB | 24.092 |
| Magnum | 407 KB | 751 KB + 475 KB | 17.872 |

- Cada archivo trae arma, mano derecha, mano de apoyo, mano que recarga (con su cargador, cartucho o balas) y las piezas de los cinco niveles.
- **En la app** se cargan primero la que está en la mano y luego, de a una, las que el jugador lleva. **En la web** solo la que saque, para no gastar datos. Mientras una llega, se ve su dibujo de siempre.
- Memoria de video de las texturas (cálculo): unos 16 MB por arma, 64 MB las cuatro; con 4 GB o menos, 4 y 16 MB.
- El puño y la patada siguen en 2D.
- **Pintura:** hueso con franjas de peligro, línea roja y código de encierro (EZ·17, EZ·12, EZ·09). El rifle lleva la mira con aumento: [mira.md](mira.md). Los aspectos de la tienda también tiñen el arma 3D; antes solo cambiaban el dibujo 2D.
- **Diseño:** propio. El rifle tiene guardamanos de ocho lados y culata abierta; la escopeta, culata que cae; el revólver, cañón de seis caras. Ninguno copia un modelo real.

## Zombis y rival de Guerra en 3D

![Rival de Guerra, antes y después](realismo/guerra-mejorada.jpg)
![Zombis, antes y después](realismo/zombis-mejorados.jpg)

**Interruptor:** `FIGURAS_3D` en `www/js/armas3d/encender-figuras.js`. En `'no'` no se dibujan ni se descargan; en `'auto'`, si el celular puede. En la web, `?figuras3d=si | no` (`si` se salta la prueba; con `?armas3d=si` para ver todo de una vez).

| Archivo | Peso | Qué trae |
|---|---|---|
| `zombi/zombi.glb` | 721 KB (antes 1.183) | Un cuerpo, dos cabezas y cinco ropas: siete combinaciones entre caminante, corredor, bruto y bata |
| `soldado/soldado.glb` | 512 KB (antes 793) | Combatiente de Guerra; casco, chaleco, brazaletes y rodilleras toman el color del equipo |

- **Cuándo se prenden:** después de las armas y solo si esas pasaron. Se mide la base, se baja lo que pide el modo (rival o zombis, no los dos) y se compara. Si va lento, prueba con la mitad de figuras; si sigue lento, queda el dibujo de siempre y se recuerda. Si baja la calidad durante la partida, se apagan primero las figuras y vuelven con menos; las armas solo se tocan si sigue lento sin ellas.
- **Si va muy lento, no se espera:** tres segundos casi seguidos por encima de 24 ms y 35 % peor que la base bastan para pasar a la mitad de figuras o, si ni así alcanzaría, al dibujo de siempre. Antes un celular justo pasaba unos 20 segundos a tirones; ahora unos 7 (`tests/rendimiento/figuras3d.mjs`, con celulares simulados).
- **Lo que pide en la peor escena** (M, con WebGL que solo cuenta): 14 zombis y ráfaga, 25 dibujos por cuadro; 7 rivales y 14 zombis, 42. Con 4 GB o menos, 17 y 29. Triángulos: 101 y 174 mil; 83 y 144 mil. Texturas con las cuatro armas, zombis y rival: 96 MB, o 25 con 4 GB o menos (antes 56), más unos 36 del lienzo. Al apagarse se devuelven. Cuánto tarda en un celular no se sabe hasta medirlo.
- **Descarga del invitado en Guerra:** 1,05 MB en 3D (antes 1,6), ya empezada la partida.
- **A distancia:** tres niveles de detalle en el mismo archivo, según el alto en pantalla. Zombi: 14.228, 4.858 y 1.704 triángulos. Rival: 15.640, 5.284 y 1.838. De lejos la postura se calcula cada dos cuadros.
- **Tope:** 8 figuras a la vez, 5 en celulares con 4 GB o menos. Las más lejanas salen con el dibujo de siempre.
- **Reglas intactas:** los tiros se calculan igual que antes; las figuras se acomodan a las zonas de cabeza y cuerpo que ya usa el juego.
- **El bruto** es el mismo cuerpo, ensanchado al cargar: no suma peso.
- **Estados del rival:** apunta, camina, dispara, recibe un tiro, cae y reaparece. «Guerra en el mismo cuarto» no dibuja rivales, así que no lo usa.
- **Orden de dibujo (ya era así):** en Guerra con zombis, `game.js` pinta los rivales después de los zombis, así que uno lejano se ve por encima de un zombi que está cerca. En 3D se nota más.
- **Trabajo gráfico de la mejora** (M, por software, tres figuras cerca; solo sirve para comparar): con 4 GB o menos baja de 19,4 a 16,3 ms; en los demás sube de 22,9 a 25,3, cerca de 10 %.
- **Falta:** medir en celulares reales la tarjeta gráfica, el calor y la batería. Si se apagan del todo, conviene sacar los dos archivos del APK (1,2 MB).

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
- **Texturas:** AVIF. En la pistola y el rival, con 43 % menos peso, el relieve se desvía 9 grados en promedio contra 9,6 en WebP. Lo leen Chrome y Android WebView desde la versión 85 y Safari desde iOS 16; con uno más viejo queda el dibujo de siempre. KTX2 usa de 4 a 8 veces menos memoria de video (D), pero su lector suma unos 245 KB comprimidos (M) y las normales pesan más que en JPG (D). Conviene cuando haya varias armas o zombis en 3D a la vez. No se midió un KTX2 real: la versión disponible de la herramienta no lo genera.

## Cómo queda inmersiva

- **Luz del cuarto:** cada 0,4 s se mide la cámara reducida a 12×12 y se ajustan brillo, color y lado de la luz.
- **Disparo:** el fogonazo ilumina el arma, el guante y la manga.
- **Sombras:** el contacto entre piezas va grabado en la textura. Las figuras proyectan su silueta en el piso (las cuatro más cercanas) y su cabeza, sus brazos y su rifle dan sombra sobre el cuerpo, salvo con 4 GB o menos.
- **Trama de tela, poro de piel, borde de la ropa y pliegues sin sol:** los calcula `materiales.js`; no se descargan.
- **Disparos:** el fogonazo del rival lo ilumina a él, y el del jugador, a quien tenga cerca.
- **Retroceso, recarga, sonido, vibración, casquillos y humo:** los mismos de `gun.js`, con la misma posición. No se duplicó nada.

## Licencias y marcas

Diseño y texturas propios, hechos por código; ver `LICENCIA.md` en cada carpeta de `www/modelos/`. Sin nombres, logos ni copia de un arma de marca. El fondo de las capturas también es propio (un cuarto generado), no una foto de celular.

**Paquete pago:** no conviene ahora. El de menor precio que se revisó es "PBR Weapons Pack Low Poly" de Unity Asset Store, US$49: 940 MB sin optimizar y no se comprobó que su licencia permita usarlo fuera de Unity. Otro más completo (US$52 personal, US$231 profesional) usa nombres de armas reales. Si más adelante se quiere un acabado de estudio, mejor encargar un modelo propio.

## Etapas

**Antes de la prueba cerrada: nada obligatorio.** El lanzamiento no depende de esto. La pistola 3D puede entrar para medirla en los celulares de los probadores: si uno no puede, vuelve sola al dibujo de siempre.

1. **Medir (primera actualización de la prueba):** pistola 3D en gama baja, media y alta. Pasa si mantiene la fluidez de hoy (meta 50 a 60 cuadros por segundo) y no calienta. Si no pasa, versión liviana; si tampoco, queda el 2D en ese celular.
2. **Completar (actualización siguiente):** escopeta, rifle, magnum y mano de recarga ya están hechos. Faltan puño y patada en 3D, y los aspectos de la tienda como cambio de color y textura.
3. **Después del lanzamiento:** KTX2, sombra sobre la mano.

## Cómo funciona en el juego

- **Encendido (`www/js/armas3d/encender.js`):** ya jugando, mide 6 segundos con el dibujo de siempre; descarga Three y el arma que está en la mano; espera 3 segundos y mide otros 6 en 3D. Si el cuadro dura 12 % más y baja de 54 por segundo, vuelve al 2D y lo recuerda hasta la próxima versión.
- **No se intenta:** sin WebGL2, con menos de 3 GB de memoria, con ahorro de datos, en 2G o 3G, o con "Ahorro de batería".
- **Se pausa:** si el gobernador de calidad baja dos escalones. Vuelve tras 15 segundos bien; a la tercera pausa queda en 2D.
- **Versión liviana:** ya no hay archivos aparte. Con 4 GB o menos, el juego achica las texturas a la mitad al cargarlas (la cuarta parte de la memoria gráfica) y pinta menos píxeles.
- **Foto del arma:** se conserva. Quieta, el 3D se pinta una vez dentro de la foto y se copia. Al disparar, recargar o girar rápido se pinta directo.
- **Luz:** usa la muestra de 32 × 18 que `camera.js` ya toma; no vuelve a leer el video. En las primeras capturas de la muestra la medición no estaba actuando: el arma salía con la luz mínima. Aquí ya responde al brillo y al color.

![La misma pistola con tres luces](realismo/pistola-luz.jpg)

- **Modo AR:** es otra página (`ar.html`). Al salir del juego se suelta el WebGL, así que nunca hay dos.
- **Memoria:** se suelta tras 30 segundos en el menú o si Android se la lleva; se recarga hasta dos veces.
- **Interruptor general:** `ARMAS_3D = 'no'` en `encender.js`. En la web, `?armas3d=no` o `?armas3d=si`.
- **Para medir en la prueba cerrada:** Ajustes, "Mostrar FPS". La línea agrega "3D" cuando el arma se ve en 3D.

Archivos de otros que cambian: `gun.js` (capa 3D y foto), `camera.js` (guarda la última muestra), `game.js` (marca "3D" en los FPS), `main.js` (una línea de arranque) `armas-niveles.js` (`cargador` en los aspectos) y, para las figuras, `enemies.js`, `avatares.js` y `modos/versus.js`.

## Fluidez en simulación

`tools/armas3d/medir.mjs`, pistola, 360 × 800, sin zombis. JavaScript del juego completo por cuadro:

| | Dibujo de siempre | 3D |
|---|---|---|
| En reposo | 0,07 ms; 7 órdenes | 0,08 ms; 7 órdenes; se repinta 0,4 veces por segundo |
| Jugando: girar, apuntar, 2 tiros por segundo | 0,58 ms; 281 órdenes y 35 degradados | 0,22 ms; 13 órdenes, 3 degradados y 2,5 dibujos WebGL; se repinta 30 veces por segundo |

Con las otras armas, jugando, sin contar el trabajo de la tarjeta gráfica: escopeta 0,51 ms en 2D y 0,19 en 3D; rifle 0,40 y 0,13; magnum 0,84 y 0,14. Con 8 zombis a la vez, el cuadro toma de 1,2 a 1,4 ms en 2D y cerca de 1,0 en 3D; con 8 rivales, de 0,6 a 0,8 en 2D y de 1,3 a 1,5 en 3D.

El procesador trabaja menos con las armas y parecido con los zombis. **La carga de la tarjeta gráfica no se puede medir aquí** (con WebGL por software, jugando sube a 1,1 ms): por eso el juego se prueba solo en cada celular.

## Pruebas

`tests/armas/arma3d.mjs` (165 comprobaciones): peso, piezas y licencia de las cuatro armas y de las figuras, respaldo al 2D, foto y encendido automático. Todas las pruebas de Node pasan con estos cambios (`npm run probar`; dos necesitan navegador y se omiten). El camino completo (medir, descargar, probar, quedarse) también se corrió con el juego de `www/` y con el construido, con WebGL por software: el arma apareció a los 7 segundos y luego llegaron las otras tres. Las capturas salen del juego real con WebGL por software, con el doble de resolución.

## Fuentes

- Formatos de textura: https://www.donmccurdy.com/2024/02/11/web-texture-formats/
- Meshopt: https://github.com/zeux/meshoptimizer
- Three.js r178 y `KTX2Loader`: https://github.com/mrdoob/three.js
