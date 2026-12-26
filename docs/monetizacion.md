# Cobro de Encierro Z

Revisado el 26 dic 2026. **Hoy la tienda es simulada: no se cobra nada.** Falta la cuenta de Play Console.

Este es el único documento del cobro. Las cuentas de ingresos y costos se llevan fuera del repositorio, que es público. No es asesoría tributaria.

## Qué se vende

- **Prueba gratis de 3 días:** armas, modos y escenarios abiertos, con munición normal. Empieza en la primera partida, no al instalar. Sin tarjeta y sin cobro al terminar.
- **Duelo de Guerra de 2, gratis siempre:** con todas las armas, por enlace o en el mismo cuarto. Es la puerta de entrada: quien juega trae a otro.
- **Pase de 1 año:** Guerra de 3 a 8 jugadores, crear salas, todas las armas y todos los lugares. **Es un solo pago y no se renueva solo.** Comprarlo otra vez suma otro año.
- **Munición ilimitada 24 horas:** no se acaba ni hay que recargar. Cuenta desde la compra; otra compra suma 24 horas.
- **Kit de supervivencia:** en 3 partidas, +2 granadas, +1 botiquín y +1 vida.
- **Aspectos:** Óxido, Camuflaje y Oro, para todas las armas y para siempre. Cambian el dibujo y el brillo del arma, nada más.
- **Sellos de victoria:** Sirena, Cuarentena y Garra. Los ve el rival cuando pierde en Guerra. Para siempre.

| | Prueba (3 días) | Gratis después | Con Pase |
|---|---|---|---|
| Armas en Zombis | Todas | Pistola. En la sala de un amigo, también escopeta | Todas |
| Escenarios | Todos | Tu casa, Apagón y Noche de niebla | Todos |
| Polígono | Sí | Sí, con todas las armas | Sí |
| Entrar a la sala de un amigo | Sí | Sí | Sí |
| Duelo de Guerra de 2, crear la sala incluida | Sí | Sí, con todas las armas | Sí |
| Crear salas de Guerra de 3 a 8 | Sí | No | Sí |
| Crear salas de Zombis | Sí | No, por decidir | Sí |
| Munición, kit, aspectos y sellos | Se compran aparte | Se compran aparte | Se compran aparte |

Reglas fijas:

- La munición y el kit funcionan solo en Zombis. En Guerra todos llevan las mismas armas, hayan pagado o no.
- El invitado en el navegador no ve tienda, no gasta prueba y no crea partidas.
- Al terminar una partida de Guerra puede salir una tarjeta con un aspecto, un sello o el Pase: con su precio, debajo de «Revancha», se cierra con un toque y sale como mucho en una de cada dos partidas.
- La tienda no se abre sola en medio de una partida. Lo que estaba abierto o activo al empezar dura hasta que la partida termine.
- No hay cajas sorpresa.

## Cómo cambiar algo

Todo está en **`www/js/cobro-config.js`**.

| Para | Cambia |
|---|---|
| Encender el cobro | `proveedor: 'play'` (antes, «Pasar de simulado a real») |
| Alargar la prueba | `prueba.dias`. Los textos se ajustan solos |
| Cambiar lo que queda gratis | `reglas.armasGratis`, `escenariosGratis`, `modosGratis`, `crearSalaGratis` (Zombis) y `guerraGratisHasta` (jugadores de Guerra gratis: 0, 2 u 8) |
| Cambiar lo que dura el Pase | `plan.periodo` y un `plan.id` nuevo, y el nombre en `FICHAS_PLAY`. Los textos de la tienda se ajustan solos |
| Cambiar el kit o las horas de la munición | `da.contenido`, `cargas` u `horas`, y su texto en `FICHAS_PLAY` y `www/i18n` |
| Vender un Pase con renovación automática | Otro plan base en Play Console, y aquí su `id` con `renovable: true`. La tienda cambia sus textos sola |
| Agregar un producto | Una entrada en `productos`, su ficha, sus textos y su precio de referencia |
| Retirar un producto | `activo: false`. No borres la entrada: quien lo compró lo perdería |
| Cambiar un precio | **Solo en Play Console.** No hace falta actualizar la app |

El precio y la moneda salen siempre de Google Play según el país. Las cifras del archivo de configuración son para la demostración web, donde se rotulan «Precio de referencia», y para la tabla de abajo.

Después de un cambio: `npm run cobro:lista`, que actualiza las tablas de esta página, y las pruebas del final.

## Los dos caminos de cobro

Con `proveedor: 'play'`, el juego escoge el camino según dónde corre. No hay que cambiar nada más en el código.

| | App de Android actual (Capacitor) | App abierta con Chrome (TWA) |
|---|---|---|
| Qué vende | Todo | Todo, **solo si hay servidor** |
| Servidor | No hace falta | Obligatorio |
| Quién confirma la compra en 3 días (si nadie lo hace, Google devuelve el dinero) | La app, desde el celular | El servidor: la herramienta de Chrome no lo permite |
| Realidad aumentada con WebXR | No | Sí, por confirmar en celulares |
| Requisitos | Android 7 | Chrome 101 |
| Pieza | `@capgo/native-purchases` 7.19.3 | `playBilling` en Bubblewrap |

Las compras van con la cuenta de Google y el identificador de la app: pasar después de un camino al otro no las pierde. Ambas piezas usan la versión 8 de la biblioteca de cobro, que Google acepta hasta el 31 de agosto de 2027.

En `localhost` la tienda hace compras de prueba con el aviso «Compra de prueba — no se cobra nada». En la web pública dice «Disponible en la app».

### Pasar de simulado a real, en la app actual

1. `npm run cobro:app`, una sola vez. Agrega la pieza de cobro y sube el mínimo a Android 7. Hoy no está incluida, para no pedir el permiso de pagos en una versión que no vende.
2. Compilar y subir ese paquete a prueba interna. Play Console solo deja crear productos después de recibir uno con la pieza de cobro.
3. Crear los productos de la lista de abajo.
4. Poner `proveedor: 'play'`, compilar y probar con cuentas de prueba de licencia: compra, pago rechazado, pago en proceso, reinstalación y reembolso.

**Nada de esto se ha probado contra Google ni compilado con la pieza de cobro.** Las pruebas del repositorio usan una imitación.

### Pasar de simulado a real, en la TWA

Los pasos 3 y 4, más un servidor que cumpla el contrato de abajo, con su dirección en `verificarUrl`, y `playBilling` activado (`docs/v2/twa.md`).

## Productos para Play Console

Google no deja cambiar ni reutilizar un identificador. Por eso no llevan precio ni duración.

<!-- productos:inicio (lo escribe npm run cobro:lista) -->
**Suscripción** `pase_encierro`, con un solo plan base: `prepago-1a`, **prepago**, 1 año, sin ofertas.

| | Español | Inglés |
|---|---|---|
| Nombre | Pase Encierro 1 año | Encierro Pass 1 year |
| Beneficio 1 | Guerra de 3 a 8 jugadores | War with 3 to 8 players |
| Beneficio 2 | Crea salas para tus amigos | Create rooms for your friends |
| Beneficio 3 | Todas las armas | Every weapon |
| Beneficio 4 | Todos los lugares | Every place |

**Productos únicos**, cada uno con una opción de compra «Comprar» (no «Alquilar»).

| Identificador | Nombre ES | Nombre EN | Descripción ES | Descripción EN |
|---|---|---|---|---|
| `municion_ilimitada` | Munición ilimitada 24 h | Unlimited ammo 24 h | Dispara sin recargar y sin quedarte sin balas durante 24 horas desde la compra. Solo en Zombis. Si ya está activa, suma 24 h. No se renueva. | Shoot without reloading or running out of ammo for 24 hours from purchase. Zombies only. If already active, adds 24 h. Does not renew. |
| `kit_supervivencia` | Kit de supervivencia | Survival kit | Para 3 partidas de Zombis: cada una empieza con +2 granadas, +1 botiquín y +1 vida. No se renueva. | For 3 Zombies matches: each starts with +2 grenades, +1 medkit and +1 life. Does not renew. |
| `aspecto_oxido` | Aspecto Óxido | Rust skin | Acabado oxidado para todas tus armas, para siempre. Solo se ve: no da ventaja. | Rusty finish for all your weapons, forever. Looks only: no advantage. |
| `aspecto_camuflaje` | Aspecto Camuflaje | Camo skin | Camuflaje verde para todas tus armas, para siempre. Solo se ve: no da ventaja. | Green camo for all your weapons, forever. Looks only: no advantage. |
| `aspecto_oro` | Aspecto Oro | Gold skin | Acabado dorado para todas tus armas, para siempre. Solo se ve: no da ventaja. | Gold finish for all your weapons, forever. Looks only: no advantage. |
| `sello_sirena` | Sello Sirena | Siren seal | Cuando ganas en Guerra, tu rival ve la alarma del encierro con tu nombre. Para siempre. Solo se ve: no da ventaja. | When you win in War, your rival sees the lockdown alarm with your name. Forever. Looks only: no advantage. |
| `sello_cuarentena` | Sello Cuarentena | Quarantine seal | Cuando ganas en Guerra, la pantalla de tu rival queda clausurada con cintas y tu nombre. Para siempre. Solo se ve: no da ventaja. | When you win in War, your rival’s screen gets sealed with tape and your name. Forever. Looks only: no advantage. |
| `sello_garra` | Sello Garra | Claw seal | Cuando ganas en Guerra, tres zarpazos rasgan la pantalla de tu rival. Para siempre. Solo se ve: no da ventaja. | When you win in War, three claw marks tear your rival’s screen. Forever. Looks only: no advantage. |

| País | Moneda | Pase | Munición y kit (cada uno) | Cada aspecto |
|---|---|---:|---:|---:|
| Colombia | COP | 9.000 | 5.000 | 3.900 |
| Estados Unidos | USD | 4,99 | 1,99 | 1,49 |
| Ecuador | USD | 4,99 | 1,99 | 1,49 |
| Panamá | USD | 4,99 | 1,99 | 1,49 |
| El Salvador | USD | 4,99 | 1,99 | 1,49 |
| México | MXN | 99 | 35 | 25 |
| Chile | CLP | 4.990 | 1.790 | 1.290 |
| Brasil | BRL | 28,90 | 8,90 | 6,90 |
| España y zona euro | EUR | 4,99 | 1,99 | 1,49 |
| Perú (no abrir todavía) | PEN | 17,90 | 6,90 | 4,90 |
<!-- productos:fin -->

- Decidido por Brian: los precios de Colombia y el Pase de un año a 9.000 pesos o 5 dólares (26 dic 2026). En los demás países el Pase es el equivalente a 5 dólares con el cambio del 24 de diciembre de 2026, redondeado. El resto son sugerencias: revísalas con el conversor de Play Console.
- **Perú:** no abrir las ventas hasta que el contador confirme el IGV, que ahí declara el desarrollador.
- Los países que no están en la tabla usan la conversión automática de Google desde el precio en dólares.

Al crearlos:

1. **Pase:** Monetizar → Productos → Suscripciones. Deja un solo plan base activo: el camino por Chrome no puede escoger entre dos.
2. **Los demás:** Productos únicos, con opción «Comprar». «Alquilar» dura máximo 60 días.
3. **Tarifa del 15 %:** inscribe la cuenta antes de vender. No es automática: pide crear un grupo de cuentas y aceptar sus términos. Sin eso, la tarifa general llega al 30 %. El 15 % sin inscripción es para suscripciones con renovación automática, y este Pase no se renueva.

## Cómo se maneja una compra

| Caso | Qué pasa |
|---|---|
| Orden | Pagar, comprobar si hay servidor, guardar en el celular y confirmar a Google. Lo que falle se repite al abrir la app |
| Paquetes | Se gastan en Google apenas quedan guardados, para poder comprarlos otra vez. Cada comprobante se entrega una sola vez |
| Fin del Pase | Lo lleva Google. Sin servidor, la app no sabe la fecha exacta: dice «Pase activo» y enlaza a Google Play |
| Celular nuevo | El Pase y los aspectos vuelven solos con la misma cuenta de Google, o con «Restaurar compras». La munición activa y las partidas del kit no pasan, y la tienda lo avisa |
| Pago en proceso (PSE, efectivo) | No se entrega nada hasta que Google lo aprueba. Llega solo al volver a la app |
| Sin internet | El Pase sigue 7 días (`diasSinConexion`) |
| Vencido o reembolsado | Se quita 48 horas después de que Google deja de listarlo (`horasGracia`). La espera existe porque la pieza de Android responde una lista vacía cuando la consulta falla |
| Pagó y el servidor no respondió | La app dice que el pago llegó y que no hay que pagar otra vez. Lo activa al volver la conexión |

### Lo que no se puede impedir sin servidor

- **Repetir la prueba:** borrar los datos o reinstalar reinicia los 3 días. Atrasar el reloj no sirve.
- **Engañar a la app:** alguien con conocimientos técnicos puede hacerlo en su propio celular. No le cobra a nadie ni afecta a otros jugadores.

Recomendación: aceptarlo al lanzar y medirlo.

### Servidor de comprobación

Opcional en la app actual, obligatorio en la TWA. **Escrito y probado con un Google de mentira en `servidor-compras/`; sin desplegar.** Está en Python, no guarda nada y no usa archivo de clave. Cómo publicarlo: `servidor-compras/README.md`.

```
POST {verificarUrl}
{ "paquete": "com.encierroz.juego", "itemId": "pase_encierro", "purchaseToken": "…", "tipo": "suscripcion" | "consumible" | "permanente" }

200 { "ok": true, "expira": 1808222400000 }      // ms, o null si no vence
200 { "ok": false, "razon": "pendiente" | "reembolsada" | "invalida" }
otro código                                       // no se sabe: el juego vuelve a preguntar después
```

El servidor consulta `purchases.subscriptionsv2.get` (Pase) o `purchases.products.get` (lo demás) y confirma el Pase y los aspectos. Los paquetes los gasta la app después de guardarlos.

Google recomienda además guardar cada comprobante para detectar el que se usa en muchos celulares. Este servidor no lo hace, para no guardar datos de nadie: agrégalo solo si se ve ese abuso.

## Qué cambia en las declaraciones de Play Store

| | App actual, sin servidor | Con servidor (TWA u opcional) |
|---|---|---|
| Seguridad de los datos | Las compras no agregan nada | Historial de compras, e identificador de la instalación también para prevenir fraude |
| Política de privacidad | Compras en Google Play y en el celular. **Sin servidor propio** | Nombrar el servidor y quién lo aloja |
| Permisos | Se suma `com.android.vending.BILLING` | Igual |
| Clasificación | Sí hay compras digitales. No hay azar pagado | Igual |
| Términos | Pase de un solo pago, sin renovación ni cancelación | Igual |
| Celulares compatibles | Android 7 en adelante | Android 7 en adelante |

## Por revisar con un contador o abogado

- En Colombia el desarrollador declara el IVA de las ventas a compradores del país. Si no es responsable de IVA, Google suma 19 % de IVA sobre su comisión.
- Para ser «no responsable», el parágrafo 3 del artículo 437 del Estatuto Tributario pide, entre otras cosas, no superar 3.500 UVT y no explotar intangibles. Hay que definir si vender un juego cae en esa última condición.
- Cómo se atiende el derecho de retracto en contenido digital, y las compras hechas por menores.
- El texto «Cómo pedir una devolución» de la tienda (`devol.*` en `www/i18n`). Lo que dice de Google sale de su ayuda, leída el 26 de diciembre de 2026: [48 horas y después el desarrollador](https://support.google.com/googleplay/answer/15574908?hl=es-419), [pasos y tiempo de respuesta](https://support.google.com/googleplay/answer/15574897?hl=es) y [cobros no autorizados, 120 días](https://support.google.com/googleplay/answer/2479637?hl=es-419). Falta que un abogado diga si hay que nombrar el retracto de 5 días hábiles, qué plazo propio damos después de las 48 horas y si basta con la frase sobre la ley de cada país.
- La ficha de Google Play debe tener el correo de contacto antes de cobrar: el texto manda a los jugadores allá.

## Archivos y pruebas

| Archivo | Qué hace |
|---|---|
| `www/js/cobro-config.js` | Lo único que se cambia |
| `www/js/cuenta.js` | Qué tiene el jugador, entrega y restauración. Camino por Chrome |
| `www/js/tienda-app.js` | Camino de la app de Android, sin servidor |
| `www/js/tienda.js` · `tienda-ui.js` | Escoge el camino y carga precios · pantalla y bloqueos |
| `www/js/prueba.js` | Los 3 días |

```
node tests/cuenta/cobro-config.test.mjs   # configuración válida y esta página al día
node tests/cuenta/cuenta.test.mjs         # derechos, Zombis y Guerra, compras por Chrome
node tests/tienda/tienda-app.test.mjs     # compras en la app sin servidor
node tests/tienda/tienda.test.mjs         # elección del camino; ningún precio fijo en el código
node tests/tienda/prueba.test.mjs         # los 3 días y el reloj
node tests/tienda/ui.mjs                  # la tienda dentro del juego
node tests/tienda/ui-fin.mjs              # al terminar la prueba
node tests/tienda/ui-app.mjs              # el juego como app, con el cobro encendido y una tienda imitada
python3 servidor-compras/prueba_main.py   # el servidor de comprobación
```

## Fuentes

- Plan prepago de 1 año (Google admite de 1 día a 1 año) y límites de texto: https://support.google.com/googleplay/android-developer/answer/140504?hl=en
- Productos únicos: https://support.google.com/googleplay/android-developer/answer/1153481 · Comprar y alquilar: https://support.google.com/googleplay/android-developer/answer/16430488
- Confirmar compras y planes prepagos: https://developer.android.com/google/play/billing/subscriptions · https://developer.android.com/google/play/billing/integrate
- Cobro en la app con Chrome: https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing
- Fechas de la biblioteca de cobro: https://developer.android.com/google/play/billing/deprecation-faq?hl=en
- Tarifas: https://support.google.com/googleplay/android-developer/answer/112622?hl=en · Inscripción al 15 %: https://support.google.com/googleplay/android-developer/answer/10632485?hl=en
- Impuestos: https://support.google.com/googleplay/android-developer/answer/138000?hl=en · Pagos en la app: https://support.google.com/googleplay/android-developer/answer/9858738?hl=en
- Cloudflare Workers: https://developers.cloudflare.com/workers/platform/pricing/ · Render gratis: https://render.com/docs/free
