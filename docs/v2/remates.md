# Remates y caídas

Qué pasa cuando alguien cae: en Guerra, el remate en cámara lenta; en Zombis, el remate de las bajas que cuentan; y en cualquier
partida, la caída normal en pleno combate. Nadie cae igual dos veces seguidas. Diseño, nombres y código propios.

**Lo que no se hace:** no se parten cuerpos, no hay sangre ni heridas en el soldado, y nada de esto se dibuja sobre la persona que
ve la cámara. Los remates son del soldado y de los zombis del juego. No dan puntos ni ventaja.

## Guerra: once remates (`guerra/remates.js`)

| Arma | A la cabeza | Al torso |
|---|---|---|
| Rifle | Trompo | Último cerco |
| Magnum | Estatua: se vuelve piedra y se desmorona | Campanazo: queda en el aire y la cámara lo rodea |
| Escopeta | Voltereta | Portazo |
| Pistola | Punto final | Tres golpes |

Con cualquier arma: **Manos vacías** (al brazo), **Barrida** (a la pierna) y **Cielo abierto** (granada). Dura entre 1,5 y 2 s; en la baja
que decide la partida se suma el cerco que se cierra y el soldado se va en brasas (`BRASAS`, 1,4 s). Cuándo sale y quién lo ve lo sigue
decidiendo `verVital` en `versus.js`; brazo, pierna y granada solo cuando hay soldado en 3D. Sin 3D queda el remate dibujado de antes.

## Zombis: diez remates (`remate-zombi.js`)

Salen en la última baja de la oleada, en un bruto, y en una baja vistosa de cerca (cabeza, escopeta, granada, golpe); entre uno y otro
pasan al menos 14 s (6 s un bruto, 3 s la última). El mundo se frena 1,2 a 1,5 s y la vista se acerca un poco, **pero la mira sigue al
celular a la velocidad de siempre**. Con otros jugadores se ve la coreografía y el tiempo no se frena. Respeta «Quitar animaciones» y, para
el acercamiento, «Temblor de pantalla».

## Caídas en combate (`armas3d/coreografia.js`, `CAIDAS`)

Nueve, según dónde pegó, cuánto empuja el arma y quién es, con espejo para los dos lados. El cuerpo sale de la postura que traía, se va
hacia donde lo empujaron y termina acostado. Queda 2,4 s y no tapa a los que siguen de pie: si no caben todos en 3D, van primero los vivos.

## Cómo se arma uno

Una coreografía es una lista de posturas y otra de por dónde va el cuerpo; todo sale del segundo que se pide, sin guardar el cuadro
anterior, así que se puede ver lento, saltar o repetir. Cada cuadro se busca el punto más bajo del cuerpo y ese toca el piso: nadie se
hunde ni flota. La piedra, las grietas, las brasas y los trozos son del material (`materiales.js`, `remate: true`): no pesan texturas.

- Verlos en hojas: `tools/guerra/escena.mjs remates salida` (Guerra), `tools/armas3d/remate-zombi.mjs` y `tools/armas3d/caidas.mjs`.
- En video con sonido: `SONIDO=1 … tools/guerra/escena.mjs remates-video salida` y `tools/destruccion/video.mjs salida remates`.
- Pruebas: `tests/armas/coreografia.mjs`.
