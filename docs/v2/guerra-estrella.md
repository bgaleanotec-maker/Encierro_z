# Guerra, el modo estrella

Cómo se vive una partida de Guerra a distancia y dónde entra la compra. Precios y qué es gratis: `docs/monetizacion.md`.

## De principio a fin

| Momento | Qué se ve | Dónde |
|---|---|---|
| Entrada, 2,8 s | Los soldados de la sala, frente a frente, con su nombre, color y rango | `guerra/teatro.js` |
| Cuenta, 2,4 s | 3, 2, 1: el cerco se cierra alrededor de tu mira. Se puede apuntar; nadie dispara ni recibe | `guerra/teatro.js`, `modos/versus.js` (`entrada`) |
| Cada baja | A quién, con qué arma, a cuántos metros, si fue a la cabeza, y doble, racha o venganza | `guerra/teatro.js` |
| Última vida | Las cuatro esquinas laten en rojo, solo en tu pantalla | `guerra/teatro.js` |
| Baja final | Franjas de cine y un acercamiento corto | `guerra/teatro.js` |
| Final | El sello del ganador, su soldado de pie y el que cayó al lado | `modos/sello.js`, `guerra/teatro.js` |
| Resultado | Marcador, tres cosas que hiciste bien, tu rango y «Revancha» de primera | `guerra/resultado.js` |
| Revancha | Solo la cuenta, con el marcador de la serie | `modos/versus.js` |

- La entrada la decide el anfitrión (`en` en el mensaje de inicio) y dura lo mismo en todos los celulares. El reloj de la partida empieza después de «¡Guerra!».
- Quien vuelve después de recargar entra directo, sin presentación. En «Mismo cuarto» la preparación sigue siendo la de siempre.
- `guerra/` baja aparte, al abrir la sala. Si no llega o falla, la partida sigue con los letreros de antes.
- Con «Quitar animaciones» en el celular, todo sale quieto.

## El tiro vital, en cámara lenta
`www/js/guerra/vital.js` (lo pone `teatro.js`; decide `verVital` en `versus.js`). La bala sale y la cámara la sigue; corte de lado, entra
despacio y la armadura del soldado se rompe donde pegó. Después viene el
remate, uno distinto por arma y parte del cuerpo (`docs/v2/remates.md`), y en la baja que decide la partida el cerco se cierra y el
soldado se deshace en brasas. Siempre es el soldado del juego, nunca la persona de la cámara.

- Una bala en la **cabeza o el torso**; con el soldado en 3D, también brazo, pierna y granada. Ni infección ni desangrarse.
- **La baja que decide**: la ven todos (unos 4 s con el remate). El resultado ya no cambia: `v.sinDano` corta el daño a los 1,3 s,
  que es lo que ya se esperaba por si dos se dieron a la vez.
- **Las demás bajas**: solo quien la hizo, y solo en un duelo de dos sin zombis (unos 2,5 s). El otro está caído y vuelve después.
- **En pleno combate** un tiro vital que no elimina solo cierra un arco corto en la mira (0,24 s). No frena a nadie.
- Se salta con un toque, se apaga en Ajustes (*Cámara lenta en el tiro que decide*), y con «Quitar animaciones» es un cuadro
  quieto. Sin 3D se ve igual con la foto del soldado.
- Para verlo: `tools/guerra/escena.mjs vital salida`.

## Rango

De Recluta a General (`modos/rango.js`). Sube jugando, gane o pierda, nunca baja, no se compra y no da ventaja. Se guarda en el celular y el rival lo ve en la entrada.

## La compra

- **En la sala:** «Tu estilo» muestra el aspecto y el sello que llevas, y abre la tienda en «Para Guerra».
- **Al pedir de 3 a 8 jugadores** sin el Pase, o cuando un amigo más no cabe: se dice que el duelo de 2 es gratis y que con el Pase caben hasta 8.
- **Al terminar:** una sola tarjeta debajo de «Revancha», con su precio. Nunca en la primera partida, máximo en una de cada dos y, después de tres «ahora no» seguidos, en una de cada seis. Si el rival te firmó con un sello que no tienes, ofrece ese.
- Nunca se ofrece algo que ya tienes, algo que dé ventaja ni un descuento o plazo inventado. Mientras el cobro no esté encendido, la tarjeta no sale.

## Agregar un aspecto

1. `www/js/cobro-config.js`: el producto, su ficha en `FICHAS_PLAY` y su precio de referencia. Sus textos en `www/i18n`.
2. `www/js/armas3d/materiales.js`: un número en `PIELES` y su dibujo en `PIEL`. No se descargan imágenes para el arma.
3. La foto de la tienda: `tools/guerra/aspectos.mjs`, a `www/modelos/tienda/<id>.webp` (480×270).
4. `npm run cobro:lista` y las pruebas.

Un sello nuevo se agrega como dice la primera parte de `www/js/modos/sello.js`.

## Revisarlo

- Pruebas: `tests/guerra/entrada.mjs` (los dos celulares, de la entrada a la revancha) y `tests/tienda/oferta.mjs` (cuándo sale la tarjeta).
- Fotos y video sin celular: `tools/guerra/escena.mjs` con `pelicula` o `aspectos`. Pantallas con botones: `tools/visor/demo.html?ver=final`, `derrota` o `tienda`.

## Los soldados desde la primera partida

- En la sala de espera de Guerra se adelanta la carga en 3D (`adelantar` en `armas3d/encender.js` y `encender-figuras.js`). La prueba de fluidez se hace igual en el combate: si va lento, primero se quitan los soldados y luego las armas.
- Si el celular no puede con el 3D, la presentación y el final usan fotos del mismo soldado (`www/modelos/fotos/soldados.webp`, 86 KB, solo se pide en Guerra). Si cambia el modelo del soldado, se rehacen con `tools/guerra/fotos-soldado.mjs` y `fotos-soldado.py`.
- En el combate, sin 3D, el rival también sale en foto (`guerra/foto-rival.js`): de pie, caminando, golpeado y cayendo, con el color de su equipo y la luz del lugar. Son `combate.avif`, `combate-color.webp` y `combate.json` (200 KB, solo en Guerra y en el reto). También cubren a los rivales que no caben en 3D. Si cambia el modelo del soldado, se rehacen con `tools/guerra/fotos-combate.mjs` y `fotos-combate.py`.
