# Lugares y zombis que se vean reales

Pedido de Brian (26 dic 2026): "El mundo se sigue viendo muy muy mal y los zombies nada que ver".

## Lugares sin cámara

| Escenario | Lugar |
|---|---|
| Niebla | camino de un cementerio, capilla prendida al fondo |
| Tu casa | patio de una casona abandonada, maizal y luna |
| Apagón | sótano de parqueadero; los tubos y la linterna fallan |
| Cuarentena | cruce de calles mojado con vallas y una baliza que gira |
| Hospital | sala de urgencias con tubos que titilan |

**Por qué una foto de 360 grados y no un modelo en vivo.** El jugador no camina. Una foto calculada con luz de verdad cuesta un dibujo por cuadro, sin triángulos, y pesa lo que una canción corta. Un cuarto en 3D con sombras y reflejos parecidos no lo mueve un celular económico.

**Lo que está vivo encima:** linterna que sigue a la mira, luz que parpadea o gira, fogonazo que alumbra más lo cercano, bruma que se mueve y grano de imagen.

**La luz que cambia (31 dic).** La baliza son dos haces opuestos que giran alrededor del carro, rojo y azul, sin mezclarse; figuras y dibujo usan el mismo giro. `Lugar.estallido(x, z, k)` alumbra medio segundo desde donde fue la explosión: la capa de la linterna, por la distancia al cuadrado, dice de qué color es cada cosa. Cuenta en el límite de 3 destellos por segundo (`destelloMayor`) y manda sobre los tiros. El piso lleva grano con relieve: cada luz lo alumbra por su lado y los charcos quedan lisos.

**Cómo se unen los zombis al lugar** (`mundo3d/vista.js`, `armas3d/figuras.js`, `armas3d/materiales.js`):
- salen por un rumbo despejado y, si el lugar es más chico, más cerca;
- lo que está adelante los tapa (con la distancia de cada punto de la foto);
- la bruma de esa dirección los cubre según la distancia, y la luz del piso donde están parados les da brillo y color;
- el arma toma la luz del lugar igual que la tomaba de la cámara.

Con cámara nada de esto se usa: se ve el cuarto real.

## Zombis

Cuerpo humano de licencia libre (CC0), ropa que cayó con física de tela, siete combinaciones de ropa y dos cabezas; el bruto usa la misma malla engordada. Los balazos quedan marcados en el cuerpo. Cómo rehacerlos: `tools/figuras/LEEME.md`.

### Más creíbles (1 ene 2027)

Solo técnicas públicas; nada de arte, modelos ni código ajeno. Las duraciones y los grados son nuestros.

| Qué hace | De dónde sale la idea |
|---|---|
| El tiro entra con la pose completa en el mismo cuadro y sale como un resorte con freno, sumado al paso (`coreografia.js: acusarZombi`): latigazo de cuello, giro de hombro, se dobla por el vientre, cae sobre la rodilla y queda cojo | [Peyman Massoudi: animaciones en los golpes](https://gamedeveloper.com/programming/the-role-of-animations-in-hit-effects); [The Last of Us Part II, GDC 2024](https://media.gdcvault.com/gdc2024/Slides/GDC+slide+presentations/Mattson_Derek_ASecondShot_Notes.pdf) |
| Paso disparejo por semilla: pierna corta, cadera caída, cadencia que cambia, tropiezos, brazos a distinta altura | [Resident Evil 2, Kadoi: caminar sin patrón repetido](https://www.siliconera.com/resident-evil-2-remake-devs-talk-about-their-focus-on-making-zombies-scary-again/) |
| La cabeza te busca con retraso y tope; tics de cuello al esperar | [The Last of Us, Naughty Dog: tic en reposo](https://naughtydog.com/blog/the_last_of_us_part_i_hbo_tv_show_clickers) |
| Turnos: nadie pega junto con otro, y el brazo se alza 0,42 s antes | [Bart Vossen: IA de cuerpo a cuerpo](https://gamedeveloper.com/design/enemy-design-and-enemy-ai-for-melee-combat-systems); [TLOU Part II: avisos largos](https://gamedeveloper.com/design/how-naughty-dog-defined-melee-attacks-and-behaviors-in-i-the-last-of-us-part-ii-i-) |
| Piel húmeda a parches, ropa seca, herida casi negra al centro y granate al borde | [Resident Evil 2: «humedad» y «oscuridad»](https://wccftech.com/resident-evil-2-graphics-movie-like/amp/); [Left 4 Dead 2, heridas](https://www.slideshare.net/slideshow/gdc-2010-left4dead2-wounds/3431259) |
| El enemigo lejano lleva un filo de luz en el contorno, que crece desde 2 m | [Left 4 Dead, Valve: la silueta manda](https://gamedeveloper.com/art/in-depth-how-valve-makes-art-to-enhance-gameplay) |
| Nadie repite pinta con otro que esté en pie; estatura ±5 % | [Left 4 Dead 2, tabla de ropa y piel](https://developer.valvesoftware.com/wiki/Infected_(shader)) |

**La dificultad es la misma.** El que espera su turno descuenta la espera de su siguiente golpe; el tropiezo y los tirones promedian la velocidad de siempre, y el que cae sobre la rodilla recupera después lo que no anduvo. `tests/armas/zombis.mjs` lo mide contra la versión anterior (tope ±5 %). Para rehacer la referencia: `MEDIR=1`.

**La zona de tiro sigue a la cabeza que se ve** (con el 3D prendido): baja de rodillas y se corre si camina en diagonal. La herida se pinta donde el rayo de la mira cruza el cuerpo tal como está puesto (`figuras.js: toca`).

**En el piso:** mancha oscura que crece unos 5 s (`enemies.js: charco`), los pies caen cada uno por su lado, y en los remates que mandan el cuerpo por el aire se va en diagonal: derecho hacia atrás se veía sin torso ni cabeza. El escopetazo en el pecho lo tira torcido y bajo (pose `azote`): con los brazos y las piernas al frente parecía un salto.

## Si el celular no puede con el 3D

1. Sin WebGL: franja de la misma foto en 2D.
2. Zombis y armas: fotos sacadas de los modelos 3D (`armas3d/fotos.js`). También se ven mientras el 3D carga o se pausa.
3. Solo si nada de eso carga, el dibujo de siempre.

## Peso y trabajo por cuadro (26 dic)

| | Antes (e63a802) | Ahora |
|---|---|---|
| Zombi 3D | 721 KB | 663 KB |
| Carpeta `www` completa | 5,6 MB | 8,1 MB |
| Cada lugar, solo al elegirlo | no había | 0,3 a 0,75 MB |
| Código por cuadro, 6 zombis sin cámara (simulación) | 0,57 ms | 0,74 ms |
| Dibujos de WebGL por cuadro | 16 | 17 |

La simulación no mide la tarjeta gráfica: los cuadros por segundo de un celular real están sin medir.
