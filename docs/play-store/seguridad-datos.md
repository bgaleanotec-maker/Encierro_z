# Seguridad de los datos: respuestas propuestas

*Policy and programs > App content > Data safety*. Google pide este formulario desde la prueba cerrada. Es una declaración de Brian: la revisa y la envía él.

## Qué hace el código de verdad

Revisado en `main` (339e681) y `v2` (b34c073) el 22 de diciembre de 2026.

| Dato | ¿Sale del celular? | Dónde se ve en el código | En el formulario |
|---|---|---|---|
| Imagen de la cámara | **No** | `camera.js` la muestra en un video de la página. Nada la copia, graba ni envía. No pide micrófono. | No se declara |
| Giroscopio y acelerómetro | No | `aim.js`, `input.js` | No se declara |
| Medidas del cuarto (v2) | No | `calibracion.js`, almacenamiento local | No se declara |
| Ajustes, récord, opciones de sala | No | `settings.js`, `lobby.js`, `escenarios.js` | No se declara |
| Nombre de jugador | **Sí**, al entrar a una sala | `net.js`, `coop.js` | Información personal > **Nombre** |
| Vida, puntos, posición virtual, disparos | **Sí**, en una sala | `coop.js`, `modos/` | Actividad en la app > **Otras acciones** (Google pone ahí las acciones de juego) |
| Dirección IP y datos de conexión | **Sí**, en una sala. La ven los servidores de PeerJS y de Google (STUN), y **puede verla otro jugador** | `net.js` | Google no tiene casilla para la IP. Solo pide declararla si se usa para ubicar a la persona, y no se usa. Va explicada en la política. |
| Compras | La 1.0 no vende nada | `cuenta.js` solo tiene la estructura | Ver «Al activar los cobros» |

**Por qué declarar nombre y acciones de juego.** Viajan cifrados entre celulares, pero pasan por el celular de quien creó la sala y a veces por un servidor de retransmisión ajeno. No se puede asegurar que nadie intermedio pueda leerlos, que es lo que exige la excepción de Google. Declararlos es lo prudente.

## Versión de la prueba (1.0, sin compras)

| Pregunta | Respuesta |
|---|---|
| ¿Recopila o comparte datos? | **Sí** |
| ¿Van cifrados en tránsito? | **Sí** (DTLS entre celulares, HTTPS y WSS con los servidores) |
| ¿Se pueden crear cuentas? | **No** |
| ¿Se puede pedir que borren los datos? | **Sí**, por el correo de soporte. Marca Sí solo si alguien lo va a responder. |
| Tipos de datos | **Nombre** y **Otras acciones**. Nada más. |

Para cada uno de los dos:

| Pregunta | Respuesta |
|---|---|
| ¿Recopilado o compartido? | **Recopilado.** No compartido: la persona decide entrar a la sala y espera que los demás lo vean |
| ¿Se procesa de forma efímera? | **Sí**, solo en memoria durante la partida |
| ¿Obligatorio u opcional? | **Opcional**: solo al jugar con otros |
| ¿Para qué? | **Funcionalidad de la app** |

No marques ubicación, fotos y videos, audio, contactos, archivos ni identificadores.

## Versión 2 (revisada en v2, d2c14ae)

Sale más información que en la 1.0. A lo anterior se suma:

| Dato | ¿Sale del celular? | En el formulario |
|---|---|---|
| Identificador al azar de la instalación | **Sí**, a los celulares de la sala, que lo guardan para contar invitados | **Identificadores del dispositivo u otros.** Recopilado, **no** efímero, opcional, para funcionalidad |
| Nombre y mejor puntaje en la tabla de amigos | **Sí**, y se guardan en el celular de los compañeros | El **Nombre** y las **Otras acciones** dejan de ser efímeros: responde **No** en esa pregunta |
| Posición dentro del cuarto (Guerra en el mismo cuarto) | **Sí**, a los celulares de la sala | Otras acciones. No es ubicación geográfica: se mide desde una marca en el piso |
| Detección de personas con la cámara | No, se analiza en el celular | No se declara |
| Foto en la tarjeta de resultado | Solo si la persona marca la casilla y la comparte | No se declara: la envía ella, a quien ella elige |
| Fecha de la prueba gratis, reto diario, contadores | No | No se declara |

## Al activar los cobros

La versión 2 cobra con Google Play y **comprueba cada compra en un servidor propio**, que aún no existe (`docs/monetizacion.md`). Mientras `proveedor` sea `'simulado'` no se declara nada. **Antes** de subir la versión que cobra, agrega:

| Dato | En el formulario |
|---|---|
| Producto comprado, comprobante de Google e identificador al azar | Información financiera > **Historial de compras.** Recopilado, **no** efímero, opcional, para funcionalidad y prevención de fraude |
| Identificador al azar de la instalación | Suma «prevención de fraude» a los fines de **Identificadores del dispositivo u otros** |

Como ese servidor guarda datos, el botón o correo para pedir que se borren también debe cubrirlo.

Los datos de tarjeta nunca pasan por el juego.

Si se agrega inicio de sesión, Google exige poder borrar la cuenta desde el juego y desde una página web.

## Permisos

| Permiso | Justificación si Google la pide |
|---|---|
| Cámara | «Se usa como fondo del juego. La imagen se procesa solo en el celular, no se graba ni se envía.» |
| Vibración | Respuesta al disparar y recibir golpes |
| Internet y estado de la red | Salas con otras personas |

La cámara, el giroscopio y el acelerómetro están marcados como opcionales, así que el juego se ofrece también a celulares que no los tienen.

## Texto para explicar la cámara antes de pedirla

La versión 2 ya muestra una tarjeta antes de pedirla (`crecimiento/permisos.js`); la 1.0 no. Texto propuesto, con el enlace a la política que aún falta:

> **Encierro Z usa tu cámara para poner a los zombis en tu casa.** La imagen se queda en tu celular: no se graba ni se envía.
> [Activar cámara] [Jugar sin cámara] · Política de privacidad

> **Encierro Z uses your camera to put the zombies in your home.** The image stays on your phone: it isn't recorded or sent.
> [Turn on camera] [Play without camera] · Privacy policy

Aviso antes de crear o entrar a una sala:

> Los demás verán tu nombre de jugador. Para conectarlos, un servidor ve tu dirección de internet (IP), y otros jugadores podrían verla también.

> Others will see your player name. To connect you, a server sees your internet address (IP), and other players might see it too.

Fuentes, leídas el 22 de diciembre de 2026: [formulario](https://support.google.com/googleplay/android-developer/answer/10787469), [datos del usuario](https://support.google.com/googleplay/android-developer/answer/10144311).
