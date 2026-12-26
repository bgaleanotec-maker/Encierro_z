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
