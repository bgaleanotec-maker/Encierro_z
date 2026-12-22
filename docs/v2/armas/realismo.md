# Armas que se vean reales con poco peso

Rama `v2-armas-reales`, sale de `v2` (3124f01). Muestra con la pistola. **No está unida ni encendida en el juego.**

## Recomendación

Armas en 3D (archivo GLB) con Three.js, que el proyecto ya trae para el modo AR. Se descarga solo el arma en uso, después de empezar la partida; mientras llega, o si el celular no puede, queda el dibujo actual.

![Antes y muestra](realismo/antes-despues.jpg)

| Pistola de muestra | Medido |
|---|---|
| Archivo completo: arma, mano, manga y piezas de los cinco niveles | **686 KB** (texturas 512 KB, malla 175 KB) |
| Misma arma con texturas a la mitad, para gama baja | 347 KB |
| Triángulos en pantalla | 12.754 básica, 14.874 en nivel 5 |
| Llamadas de dibujo por cuadro | 5 básica, 8 en nivel 5 (el dibujo 2D hace 739 rellenos y 347 trazos) |
| Memoria de video de las texturas (cálculo: ancho × alto × 4 × 1,33) | 16,8 MB; 5,2 MB en la versión de gama baja |
| Código que hay que cargar, comprimido | Three 179 KB (ya está en la app) + lector GLB 20 KB + visor 5 KB |
| Fluidez en celular | **sin medir**: no se ha probado en ningún teléfono ni navegador |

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

Diseño y texturas propios, hechos por código; ver `www/modelos/pistola/LICENCIA.md`. Sin nombres, logos ni copia de un arma de marca. El fondo de las capturas también es propio (un cuarto generado), no una foto de celular.

**Paquete pago:** no conviene ahora. El de menor precio que se revisó es "PBR Weapons Pack Low Poly" de Unity Asset Store, US$49: 940 MB sin optimizar y no se comprobó que su licencia permita usarlo fuera de Unity. Otro más completo (US$52 personal, US$231 profesional) usa nombres de armas reales. Si más adelante se quiere un acabado de estudio, mejor encargar un modelo propio.

## Etapas

**Antes de la prueba cerrada: nada obligatorio.** El lanzamiento no depende de esto. Si ingeniería termina con tiempo, puede entrar la pistola 3D apagada por defecto, para medirla en 3 o 4 celulares de los probadores.

1. **Medir (primera actualización de la prueba):** pistola 3D en gama baja, media y alta. Pasa si mantiene la fluidez de hoy (meta 50 a 60 cuadros por segundo) y no calienta. Si no pasa, versión de 347 KB; si tampoco, queda el 2D en ese celular.
2. **Completar (actualización siguiente):** escopeta, rifle y magnum; mano izquierda de recarga, puño y patada en 3D, que hoy siguen en 2D; aspectos de la tienda como cambio de color y textura.
3. **Después del lanzamiento:** KTX2, sombra sobre la mano y zombis con el mismo método.

## Para integrar (una sola persona, después de `v2-ingenieria`)

Archivos existentes que cambian:

- `www/js/gun.js`: `capa3d` y `dibujar3d()` antes de "luz y color"; el bucle de piezas de `dibujarArma0` pregunta primero por la capa 3D; `dibujarPuntoRojo` recibe `soloPunto`.
- `www/js/armas-niveles.js`: `ASPECTOS` lleva también `cargador: n >= 2`.
- `www/vendor/three/README.md`: explica `gltf.min.js`.

Falta conectar, a propósito, porque toca archivos de ingeniería:

- Encender en `main.js`, ya en partida y fuera del escalón de ahorro: `import('./armas3d/visor.js').then(async (v) => { if (await v.activar()) v.pedir('pistola'); })`.
- Pasarle la cámara cuando `verCamara()` sea cierto: `v.luzDesde(video, video.videoWidth, video.videoHeight)`; sin cámara, `v.luzDesde(null)`.
- `rendimiento.js`: en los escalones 2 en adelante, `v.desactivar()` o `v.ponerPixeles(350000)`.
- Al volver al menú: `v.soltar()`.
- Minificado: no renombrar `modelos/` ni separar `gltf.min.js` de los otros dos archivos de Three; que el empaquetado copie `www/modelos/`.
- Modo AR: no tener dos contextos WebGL a la vez; llamar `v.desactivar()` y `v.soltar()` al entrar.

Riesgo por comprobar en teléfono: copiar el lienzo 3D al del juego en cada cuadro. Si resulta lento en algún equipo, se deja como capa propia entre el juego y los controles.

## Pruebas

`tests/armas/arma3d.mjs` (21 comprobaciones): peso, piezas, licencia y respaldo al 2D. Las 18 pruebas del juego corren con estos cambios; `tests/juego/coop.mjs` falla a veces ("vuelve con 35 de vida") y falla igual en `v2` sin tocar. Las capturas salen del juego real con WebGL por software, con el doble de resolución.

## Fuentes

- Formatos de textura: https://www.donmccurdy.com/2024/02/11/web-texture-formats/
- Meshopt: https://github.com/zeux/meshoptimizer
- Three.js r178 y `KTX2Loader`: https://github.com/mrdoob/three.js
