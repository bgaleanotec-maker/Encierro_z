# Destrucción y sensación del disparo

Pedido de Brian (26 dic 2026): estudiar Black (Criterion, PlayStation 2 y Xbox, 2006) y llevar esa sensación a Encierro Z, con las
armas y los disparos primero. Se estudió solo desde afuera, con entrevistas, reseñas y análisis públicos. No se abrió el
juego ni se usó nada suyo: el código, las imágenes, los sonidos y las animaciones de aquí son propios.

## Qué hace Black

**Comprobado, con su fuente**

| Qué | Fuente |
|---|---|
| Cada bala deja su hueco y levanta polvo; a las piedras les saltan partículas; a los enemigos les vuela polvo y relleno del chaleco, sin sangre | [1] |
| Los casquillos salen hacia la izquierda para que crucen la vista del jugador | [1], [4] |
| Los enemigos se ponen cerca de cosas que se rompen | [1] |
| Los objetos ya venían partidos en pedazos de fábrica; no se calculan en el momento | [1] |
| El sonido va exagerado: un solo tiro debe sentirse como lo más grande del mundo; el primer segundo va en alta calidad | [1] |
| «Coro de armas»: cada enemigo dispara con un tono distinto | [1], [2] |
| Fogonazos enormes | [3] |
| Al recargar, el arma queda nítida y todo lo demás se desenfoca; la recarga es teatral y de cerca | [2], [3], [4] |
| Tiro al casco: suena un golpe metálico | [5] |
| Las columnas pierden pedazos, la madera suelta astillas, el humo es translúcido y las explosiones lanzan a los enemigos | [5] |
| Los huecos y los casquillos se quedan; el eco de los tiros sigue unos segundos; fallar debe ser casi tan emocionante como acertar | [6] |

**Deducido por nosotros, sin fuente directa:** los tiempos exactos (cuánto dura el fogonazo, cuánto tarda el polvo en irse),
los tamaños y que el golpe del arma sea sobre todo hacia atrás. Se ajustaron a ojo, comparando nuestras propias capturas.

[1] Burly Bird Media, entrevista a los autores: https://burlybirdmedia.com/archive/criterionsblackfeature
[2] Wikipedia: https://en.wikipedia.org/wiki/Black_(video_game)
[3] GameSpew: https://www.gamespew.com/2015/07/back-black-criterions-signature-shooter/
[4] IMFDB: https://www.imfdb.org/wiki/Black
[5] GBAtemp: https://gbatemp.net/blogs/a-retrospective-analysis-of-black-ps2-xbox.14802/
[6] Beyond3D, citas de un avance de prensa: https://forum.beyond3d.com/threads/criterions-shooter-black-impressions-inside.10723/

## Qué se adaptó y qué no

| Situación | Sirve | No sirve, y qué se hizo |
|---|---|---|
| Con la cámara | Huecos con el color de tu pared, ladrillo a la vista tras varios tiros juntos, polvo, pedazos que caen al piso | La casa de verdad no se puede romper: todo se dibuja encima, y se borra al salir |
| Lugares 3D sin cámara | Lo mismo, contra las paredes del lugar | `lugar3d.js` saca de la foto de distancias dónde pega la bala y para dónde mira esa superficie, y de su luz el color del polvo. A más de 28 m no hay huella |
| Guerra | 8 cosas iguales para todos: barriles, cajas y muros. Tapan balas de verdad | Mandar cada hueco y cada pedazo llenaría la red. Solo viaja un mensaje cuando algo se rompe; los huecos, el polvo y las balas que te pasan cerca los inventa cada celular |
| Todos | Fogonazo, casquillos, retroceso, recarga de cerca, sonido | La cámara no tiembla (marea): el golpe es solo del arma. Los destellos grandes siguen en máximo 3 por segundo |

## Cómo está hecho

`www/js/destruccion/`, que se descarga con la primera partida: `tiro.js` (el arma), `huellas.js` (huecos, polvo, pedazos,
explosión), `objetos.js` (barril, caja, muro), `sonidos.js`, `sitio.js` (contra qué pega la bala) y `arte.js`. `index.js` lo
engancha. Los disparos y las piezas de metal se generan en `armas/sintesis.js`.

Con `?destruccion=no` el juego queda con sus dibujos de antes, para comparar (el sonido nuevo de las armas se queda). Ajustes nuevos: «Fondo borroso al recargar». El
retroceso más fuerte se apaga con «Temblor de pantalla», y los destellos con «Destellos».

**Ganchos en archivos comunes.** `gun.js`: `capaTiro.m` (golpe, recarga, humo, llama, casquillos, desenfoque). `fx.js`: `Des.m`.
`enemies.js`: `fallo()` y empuje al caer. `granadas.js`: `estallar()` y sonido. `game.js`: descarga, `tapa()` antes de cada bala,
orden de dibujo y oleadas. `versus.js`: reparto de las cosas, mensaje `rz` y chaleco en vez de sangre. `duelo.js`: voz de cada rival.

**Reglas.** Barril: explota como una granada (el mismo daño y alcance) y prende al de al lado; en Zombis nunca aparece a menos de
3,2 m. Caja: 85 de vida. Muro: el primer tiro lo descascara, el segundo en el mismo sitio lo atraviesa y por ahí pasa la bala.
No hay cosas en el Polígono, en los retos ni en Guerra en el mismo cuarto.

**Barril, caja y muro en 3D** (1 ene 2027). `hechuras.js` arma por código las mallas (72 a 640 triángulos enteras; los trozos, hasta 1.600) y las pinturas (512 × 512 con
relieve; 256 en gama baja); `cosas3d.js` las pinta en el WebGL de las armas y guarda una foto de cada una en un solo lienzo. La foto se
repite solo si cambió a la vista el ángulo, la distancia, la luz o un daño: quietos, cero fotos; al girar o caminar, a lo sumo 2 a 4 por
cuadro según la calidad. La luz sale de `mundo3d/vista.js` (`figura`, `luzHacia`) y la sombra, de la huella de la base. En el muro los
huecos se calculan en el sombreador, inclinados como iba la bala: se ve el grosor y por ahí mismo pasa el tiro. Con 3D la bala pega en el
cuerpo que se ve, con su giro; sin 3D, en la lámina de siempre (con la luz del lugar). Al romperse, `trozos.js` suelta 2, 4 o 5 pedazos
grandes que caen y se van a los 16 s, y un resto bajo que no tapa balas; `Ob.deshacer(o, { x, z })` recibe el centro de la explosión en la arena.

**Acabado de las cosas** (1 ene 2027, segunda tanda). *Revelado del sitio*: `ambiente()` (`cosas3d.js`) saca de la foto del lugar su color medio y con él, al final
del sombreador, baja la saturación (64 %; el barril, 82 %, para reconocerlo), el contraste (84 %) y el brillo, y lee la pintura un poco borrosa: la nitidez de la foto 360
es de 14 px por grado y la caja traía el triple. Con la cámara casi no se toca. *Concreto*: cada corte plano se divide y se corre con ruido según el punto, sin salirse de las caras
de afuera que toca (`correr`), así el borde queda mordido y dos caras vecinas siguen pegadas; por dentro, grava por celdas en el sombreador y varillas dobladas que no cuentan
para apoyarse (`fin`). Es lo que Houdini llama Edge Detail e Interior Detail ([Concrete, documentación de SideFX](https://sidefx.com/docs/houdini/destruction/concrete.html)). *Madera*: puntas en astillas desiguales,
con madera clara. *Barril*: cada punto sabe cuánto falta para el rasgón y el sombreador recorta el filo con ruido. *Apoyo*: cada pedazo guarda sus puntas más salidas
(`pisa`) y descansa en ellas. *Polvo*: sale a lo largo de la rotura, y otro poco donde cae cada pedazo. Cada trozo se arma en su propio cuadro al cargar, y mientras vuela su
foto se toma con la mitad de los puntos.

**Explosión.** 16 cuadros de fuego hechos con `tools/destruccion/fuego.py` (cambia solo esos cuadros de la hoja; no pide Blender ni scipy), un
resplandor que se suma 0,16 s, chispas y humo negro que aparece cuando el fuego se apaga. `granadas.js` pide UN permiso de destello y con él alumbran
pantalla, bola, lugar (`Lugar.estallido`) y, con la cámara, las figuras (`armas3d/luz.js`): máximo tres grandes por segundo.

**Pedazos.** Salen del centro hacia afuera (`Hu.soplar`), dan vueltas con un segundo giro que los aplasta y oscurece de canto, ruedan, se acuestan de a
poco y van ordenados por distancia con zombis y rivales. `desliza` (`fisica.js`) es solo para ellos y los casquillos: las granadas siguen con fricción pura,
porque en Guerra deben caer igual en todos los celulares. `luzEn(x, z)` da la luz del sitio al polvo y a los pedazos.
`Ob.deshacer(o, centro)`: centro {x, z} en la arena, como o.x y o.z; null si la rompió una bala.

**Costo.** Unos 195 KB de imágenes, que bajan ya empezada la primera partida: el inicio no pesa más. `tests/destruccion/destruccion.mjs` mide el
cálculo por cuadro y cuántos píxeles se pintan, con calidad alta y mínima. En la mínima hay menos huellas, nubes y pedazos, y no
hay desenfoque.

**Capturas y video.** `tools/destruccion/capturas.mjs` y `video.mjs` corren el juego sin navegador; `audio-node.mjs` saca su sonido
real; `oir.mjs` guarda los sonidos en un .wav.

## Falta

- Probarlo en un celular de verdad: el calor, los cuadros por segundo y cómo suena en su parlante.
- Una partida entre dos celulares con las cosas de la arena.
- Pedido al trabajo de armas: metal con más desgaste en los bordes y un arma algo más grande en pantalla.
