# Cinco ideas para Guerra

Están en la rama `v2-cinco-ideas`, que sale de `v2-mira-propia`: subir esta sube también la mira nueva.

| Idea | Dónde está | Cómo funciona |
|---|---|---|
| Duelo que espera | `www/js/modos/reto.js`, `reto-ui.js`, `reto-codigo.js` | Quien reta juega 45 s contra un soldado de práctica. Sus movimientos, sus disparos y cuándo se cubrió van en el enlace (`/#reto=…`, unas 400 a 700 letras). El otro pelea contra esa partida cuando pueda. Los dos llevan pistola y escopeta. |
| El que pierde | `www/js/modos/penitencias.js` | Lista cerrada de penitencias. Se escoge en la sala o al dejar el reto, y sale en el resultado, en el mensaje y en la imagen para compartir. |
| Sello de victoria | `www/js/modos/sello.js`, `SELLOS` en `cuenta.js` | Animación de 2,6 s que ven todos cuando alguien gana. `cerco` es de todos; `sirena`, `cuarentena` y `garra` son productos (`cobro-config.js`). |
| Cúbrete de verdad | `www/js/cubrirse.js` | Bajar el celular 54° pone una barricada y recarga. Aguanta 3 s y se repone al descubrirse. Para balas; no para granadas ni garras. En Zombis solo recarga. Se apaga en Ajustes. |
| Infección | `www/js/modos/infeccion.js`, regla en `versus.js` | Guerra a distancia de 3 a 8. Una vida; quien cae vuelve como zombi, camina hacia donde mira y ataca de cerca. Gana el último en pie. |

## Manos del zombi

En Infección, quien cae ve sus propias manos en 3D (`www/modelos/garras`, `www/js/modos/garras.js`): piel seca, heridas, uñas partidas, manga de la misma franela del caminante y una pulsera de cuarentena en una sola mano. Se descargan solo al jugar ese modo, después del arma. Un celular sin 3D ve una foto del mismo modelo (18 KB). No aparecen en ningún otro modo.

## Puño y patada contra zombis

También son 3D (`www/modelos/golpe`, `www/js/armas/golpe-vista.js`), con el guante, la manga y la pintura clara de las armas. Se descargan con el primer zombi de la partida (265 KB, o dos fotos de 20 KB sin 3D). El daño y los tiempos no cambian.

## Reglas que se cuidaron

- Nada de esto da ventaja por pagar: el sello solo se ve.
- El invitado sin la app abre y repite el reto que le mandaron. No puede crear uno: se le ofrece la app.
- Crear un reto pide el Pase en los mismos casos que crear una sala de Guerra (`guerraGratis` en `cobro-config.js`).
- El enlace del reto no lleva cámara, sonido, ubicación ni el identificador de la instalación. Va después de `#`, así que el navegador no lo manda al servidor. Lo que sí lleva: el nombre que escribió el jugador.
- El enlace se puede alterar, como cualquier partida guardada en el celular del otro. Se revisa al leerlo y un reto no da premios ni cuenta para el récord.
- En las salas, quien se cubre decide si la bala lo tocó, y se rechazan zarpazos de quien no es zombi, desde lejos o demasiado seguidos.

## Pendiente de decidir

- El precio de los tres sellos. Están como los aspectos de arma (desde $3.900 COP) hasta que Brian lo confirme.
- La política de privacidad todavía no menciona el enlace del reto.

## Sin comprobar

- Bajar el celular de verdad (ángulo y comodidad), el sonido de los sellos y la fluidez en un celular real.
- Que WhatsApp deje tocar completo un enlace de 700 letras en Android y iPhone.
- La app de Android abriendo un reto: el cambio en `SistemaPlugin.java` no se ha compilado.

Pruebas: `node tests/juego/reto.mjs` y `node tests/guerra/cinco.mjs`. Imágenes: `tools/armas3d/capturas-cinco.mjs` (necesita `gl@9.0.0-rc.10`, que trae WebGL2).
