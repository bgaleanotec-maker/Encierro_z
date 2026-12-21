# Orientación de la pantalla y mano dominante

## Qué se decidió

- **Por defecto se juega en vertical**: el celular de pie, sostenido como un arma real. La cámara de atrás mira al frente y la pantalla mira al jugador.
- **Ajustes** (título y pausa):
  - **Orientación**: Vertical (por defecto), Horizontal o Automática.
  - **Mano que dispara**: Derecha (por defecto) o Izquierda. La izquierda pone los controles en espejo y también dibuja el arma en espejo.
- Las dos opciones se guardan en `localStorage` (`sv.ajustes.v1`, campos `orientacion` y `mano`) y se aplican al momento.

## Cómo se fija la orientación

| Dónde | Cómo |
|---|---|
| App Android | `AndroidManifest.xml` usa `screenOrientation="fullUser"`, así que la actividad puede rotar. El puente nativo `OrientacionPlugin.java` no agrega dependencias y fija la orientación elegida con `setRequestedOrientation`: vertical = `USER_PORTRAIT`, horizontal = `USER_LANDSCAPE`, automática = `FULL_USER`. También la guarda en `SharedPreferences`, y `MainActivity` la aplica al abrir la app, antes de que cargue el juego. Desde JS se llama con `Capacitor.nativePromise('Orientacion', 'bloquear', { modo })`. Si la app instalada es vieja y no tiene el puente, la llamada falla sin hacer ruido. |
| Web | Se usa `screen.orientation.lock()` si el navegador lo permite, y solo funciona en pantalla completa. En celulares, los botones grandes (Jugar, Empezar, Otra vez…) piden pantalla completa y luego el bloqueo. Si algo falla, no pasa nada. |
| Siempre | El diseño se adapta a la forma real de la pantalla. Si no coincide con lo elegido, aparece un aviso pequeño, **"Gira el celular a vertical / de lado"**, que no bloquea el juego. |

Por qué un puente propio y no un plugin: el WebView de Android no implementa `screen.orientation.lock()`. El plugin oficial `@capacitor/screen-orientation` habría sido una dependencia más. El puente son unas 40 líneas.

## Qué pasa al rotar en plena partida

`www/js/orientacion.js` escucha `resize`, `orientationchange`, `screen.orientation` `change`, `visualViewport` y `fullscreenchange`. También revisa con retraso, a los 60, 250 y 700 ms, porque en algunos Android `innerWidth`/`innerHeight` cambian unos cuadros después del evento. Además hay una red de seguridad que revisa cada 500 ms. Cuando la pantalla cambia de forma:

1. **Lienzo**: `redimensionar()` recalcula el tamaño y el DPR. La focal se recalcula en cada cuadro (`world.js`): el campo de visión de 70° se aplica al lado **largo**, es decir, vertical cuando el celular está de pie y horizontal cuando está de lado. Así los zombis se ven del mismo tamaño en las dos orientaciones.
2. **HUD**: se reacomoda solo con CSS (`@media (orientation: portrait)` y `body.zurdo`). La imagen de la cámara usa `object-fit: cover` y por eso también se ajusta sola.
3. **Toques**: `cancelarToques()` (input.js) suelta todos los punteros, los botones sostenidos, el gatillo y la mira. Así no queda nada disparando si el sistema no envía `pointerup` al rotar. Lo mismo pasa al perder el foco.
4. **Puntería**: el yaw y el pitch salen de la dirección de la cámara trasera, que no depende de cómo esté girado el contenido de la pantalla. Por eso no saltan al rotar.
5. **Horizonte**: `aim.js` calcula el giro del celular respecto a la gravedad, usando como referencia el "arriba" de la pantalla según `screen.orientation.angle` (0/90/180/270). Con cámara, `game.js` gira el dibujo del mundo (zombis y efectos) alrededor de la mira, de modo que queda nivelado con la imagen real aunque se incline el celular. Al rotar, el ángulo se toma de inmediato, sin animar los 90°. Sin cámara no se gira nada.
6. **Pausa**: el dibujo sigue en pausa, así que rotar en pausa también reacomoda todo.

## Controles en vertical (mano derecha; en espejo con la izquierda)

- Arriba: pausa, vida y puntos a la izquierda; oleada y lista del equipo a la derecha; barra de armas debajo de la vida.
- Abajo a la derecha: el botón grande **DISPARAR**, donde cae el pulgar. **Recargar** queda a su izquierda, un poco arriba, y la munición encima.
- Abajo a la izquierda: **APUNTAR** (mantener presionado) para la otra mano. Con **doble toque** en cualquier parte se activa o desactiva la mira, para jugar con una sola mano.
- Gestos: en el lado del pulgar que dispara, deslizar hacia abajo recarga y deslizar de lado cambia de arma. En la otra mitad, arrastrar mueve la vista; esto sirve cuando no hay giroscopio, por ejemplo en un visor del navegador. Sacudir el celular también recarga.

## Pruebas

`node tests/juego/rotacion.mjs` revisa:

- que vertical sea el valor por defecto;
- el tutorial vertical, el zurdo y el horizontal;
- el arrastre sin giroscopio en vertical;
- recargar deslizando y la mira con doble toque;
- rotar a mitad de partida con el dedo en DISPARAR: los toques se sueltan, el lienzo se reacomoda, la puntería no salta y el horizonte queda nivelado;
- el aviso "Gira el celular" y que se pueda seguir jugando y matando después de rotar;
- la mano izquierda.

Las capturas quedan en `docs/capturas/vertical-*.png`.

Para correr las demás pruebas en vertical o en horizontal:

```
W=1080 H=2400 node tests/juego/solo.mjs
W=2400 H=1080 node tests/juego/coop.mjs
```
