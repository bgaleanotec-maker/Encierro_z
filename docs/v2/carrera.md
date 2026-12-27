# Carrera: misiones del mes, medallas y rango

Pedido de Brian (26 dic 2026): estudiar por qué la gente vuelve y compra en Fortnite, y llevarlo al juego. Límite acordado: que enganche por divertido y no por trampas.

Código en `www/js/carrera/`: `calculo.js` (cuentas, sin pantalla), `insignias.js` (medallas en SVG) e `index.js` (pantallas). Se descarga aparte, con el menú ya pintado: la primera carga no crece. Lo conecta `www/js/crecimiento/index.js`. Prueba: `node tests/crecimiento/carrera.mjs`.

## Cómo funciona

- **Rango:** uno solo, el de `modos/rango.js` (Recluta a General). Cada Guerra lo sube, gane o pierda. La carrera le suma méritos por las misiones (60), el reto de hoy (20), los retos dejados o aceptados y, menos, por Zombis.
- **Misiones:** 12 al mes, en grupos de tres que se abren los días 1, 8, 15 y 22. Dos de cada tres son de Guerra. Salen de la fecha: son iguales en todos los celulares y no necesitan servidor.
- **Medalla del mes:** bronce con 3 misiones, plata con 6 y oro con 9. Siempre sobran tres.
- **Se ve:** la insignia y la medalla van junto al nombre en la sala y en la tabla del final. También las ve el invitado de la web, que no lleva carrera propia porque la perdería al instalar la app.
- **Volver:** si pasaron 4 días o más, la primera partida da el doble de méritos.
- **Descanso:** al juntar 20 minutos sin una pausa de 10, la pantalla de fin propone parar, con «Terminar por hoy» a la vista.

## Reglas que no se cambian sin pensarlo

1. No entrar no quita nada. Por eso se quitó la racha del reto diario, que volvía a cero: siete estudios encontraron que ver una racha rota desanima más que no tenerla intacta (Silverman y Barasch, 2023).
2. Ninguna misión ni reto pide algo del Pase. Si cambia lo que queda gratis en `cobro-config.js`, la prueba avisa.
3. Los méritos y las medallas no se venden y no dan ventaja.
4. Sin cuentas regresivas. Se dice la fecha en que cierran las misiones, y es la de verdad.

## Qué se puede trampear

Todo vive en el celular (`sv.carrera.v1` y `sv.rango.v1`), sin cuentas ni servidor. Quien sepa puede ponerse otro rango, adelantar la fecha para abrir misiones o repetir partidas cortas con un amigo. Solo cambia un dibujo: por eso no hay tabla mundial ni premios que valgan plata. Borrar los datos o cambiar de celular borra la carrera. Un premio que se venda en la tienda no debe salir de aquí hasta que haya un servidor que lo compruebe.

Lo que llega de otro celular se valida en `leerTarjeta()` y solo se dibuja.

## Mensaje en la sala

El saludo `{ t: 'crec', v: 1, id }` lleva ahora `r: [rango, 'AAAA-MM', metal]`. Las versiones anteriores lo ignoran.

A quien saluda se le contesta con el mismo saludo y `re: 1`, que ya no pide respuesta. Hace falta porque el anfitrión saluda apenas alguien entra, cuando esa persona todavía no está escuchando. Prueba: `node tests/crecimiento/insignias-sala.mjs`.

## Sello del mes

La medalla que luces firma tus victorias de Guerra (`modos/sello.js`). Su id trae el mes y el metal: `mes12.2` es diciembre, plata (`cuenta.js`: `esSelloMes`). Se pone solo al ganar la medalla, salvo que lleves uno comprado o te lo hayas quitado. Sale en la tienda junto a los que se venden, sin precio. Una versión anterior del juego lo ve como el sello de todos. En «Dejar un reto» el rival también ve el de todos, porque el enlace solo tiene cuatro bits para el sello.

## Fin de semana de Guerra

Uno al mes, de viernes a domingo, desde el primer viernes a partir del 15. Las reglas rotan: una sola vida, con zombis sueltos y tres minutos. Son opciones que la sala ya tenía y sirven con dos jugadores, así que no piden el Pase. Se anuncia en la tarjeta de Guerra desde el lunes. Terminar dos partidas vale como una misión más del mes; el oro se alcanza sin él. Al volver al menú, las reglas que el jugador tenía en sus salas quedan como estaban. Para cambiar fechas o reglas: `finde()` y `REGLAS_FINDE` en `calculo.js`.

## Ayuda en Zombis

Después de dos partidas seguidas en solitario que terminan en la oleada 3 o antes, la siguiente arranca con zombis 20 % más lentos y más espaciados. Se avisa al empezar. Baja a la mitad en la oleada 4 y desaparece desde la 5. No aplica en cooperativo, Guerra ni Polígono. Por qué: en un experimento con más de 300.000 jugadores, bajar la dificultad a quien estaba por irse lo hizo volver más ([Columbia](https://business.columbia.edu/research-brief/digital-future/easier-games-more-revenue)). El porcentaje es una elección nuestra y no se ha probado con jugadores.

## Aviso de misiones nuevas

Brian lo aprobó el 26 dic 2026. Código en `www/js/carrera/avisos.js`; la pieza es `@capacitor/local-notifications` (versión fija). Prueba: `node tests/crecimiento/avisos.mjs`.

- **Solo en la app de Android.** En el sitio el interruptor no sale, porque la pieza no existe ahí. Una app compilada antes tampoco lo tiene.
- **Apagado de entrada.** Se activa en «Tu carrera», debajo de las misiones. El permiso de Android se pide en ese toque, nunca antes. Si Android lo bloquea, ofrece abrir los ajustes.
- **Cuándo llega:** hacia las 6 de la tarde del día en que se abren tres misiones (1, 8, 15 y 22). Máximo cuatro al mes, sin sonido desde Android 8.
- **Cuándo no llega:** si ese día ya abrió el juego. Si deja de abrirlo, se callan después de tres.
- **La hora es aproximada.** No se pide el permiso de alarmas exactas, que Google limita a relojes y calendarios. Con el celular quieto puede llegar más tarde.
- Tocar el aviso abre «Tu carrera».
- **«Borrar mis datos»** también quita los programados: los guarda Android, no el juego. Si Android no contesta en segundo y medio, los datos se borran igual.

Lo programa el propio celular. No hay servidor, no usa Firebase y no sale ningún dato.

### Lo que cambia para Google Play

La pieza agrega tres permisos al paquete: `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED` (volver a programar los avisos cuando se reinicia el celular) y `WAKE_LOCK`. Ninguno pide formulario especial. **Seguridad de los datos no cambia**, porque no se recoge nada.

Para la política de privacidad, en «Permisos en Android»:

> **Notificaciones (opcional):** si activas los avisos, para decirte cuándo llegan misiones nuevas. Los programa tu propio celular y no nos envía nada. Los apagas en «Tu carrera» o en los ajustes del celular.

> **Notifications (optional):** if you turn them on, to tell you when new missions arrive. Your own phone schedules them and nothing is sent to us. You can turn them off in “Your career” or in your phone’s settings.

Y en la tabla de datos, dentro de «Ajustes, récord y opciones de sala», sumar «si activaste los avisos».
