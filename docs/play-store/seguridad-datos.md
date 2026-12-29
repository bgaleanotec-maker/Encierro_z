# Seguridad de los datos: respuestas propuestas

*Policy and programs > App content > Data safety*. Google pide este formulario desde la prueba cerrada. Es una declaración de Brian: la revisa y la envía él.

Revisado el 29 de diciembre de 2026 contra la 1.0.15 (`main` 3d19c0b) y contra los arreglos del PR 42, que salen en la 1.0.16, con el servidor de salas propio, la carrera, los avisos de misiones y el reconocimiento de personas. **Las respuestas no cambian**: siguen siendo tres tipos de datos. Si el juego cambia lo que envía, hay que revisarlo otra vez.

## Lo que marcas

| Pregunta | Respuesta |
|---|---|
| ¿Recopila o comparte datos? | **Sí** |
| ¿Van cifrados en tránsito? | **Sí** (DTLS entre celulares, HTTPS y WSS con los servidores, incluido el de salas) |
| ¿Se pueden crear cuentas? | **No** |
| ¿Se puede pedir que borren los datos? | **Sí**, por el correo de soporte. Marca Sí solo si alguien lo va a responder. Además, casi todo se borra en el juego: Ajustes > Borrar mis datos. |

Tipos de datos, tres y ninguno más. **Las ideas nuevas no agregan ninguno**: el enlace del reto lleva dos que ya estaban, el nombre y las acciones de juego.

| Tipo en el formulario | Qué es en el juego |
|---|---|
| Información personal > **Nombre** | El nombre de jugador, que puede ser un apodo |
| Actividad en la app > **Otras acciones** | Vida, puntos, disparos, posición en el juego, hacia dónde se ven personas en el mismo cuarto, rango y medalla. Google pone ahí las acciones de juego |
| **Identificadores del dispositivo u otros** | Un identificador al azar de la instalación, para contar una sola vez a cada amigo invitado |

Para cada uno de los tres:

| Pregunta | Respuesta |
|---|---|
| ¿Recopilado o compartido? | **Recopilado.** No compartido: la persona decide entrar a la sala y espera que los demás lo vean |
| ¿Se procesa de forma efímera? | **No.** El nombre, el mejor puntaje y el identificador quedan guardados en los celulares de los compañeros |
| ¿Obligatorio u opcional? | **Opcional**: solo al jugar con otros |
| ¿Para qué? | **Funcionalidad de la app** |

No marques ubicación, fotos y videos, audio, contactos, archivos, información financiera ni diagnóstico.

## Por qué, dato por dato

| Dato | ¿Sale del celular? | Dónde se ve en el código | ¿Se declara? |
|---|---|---|---|
| Imagen de la cámara | **No** | `camera.js` la muestra y mide su brillo en una muestra de 32 × 18 puntos que no se guarda. No pide micrófono. | No |
| Reconocimiento de personas y partes del cuerpo (Guerra en el mismo cuarto, siempre activo salvo con AR) | **No.** Hasta 8 imágenes por segundo, reducidas, se analizan en la memoria del celular y se descartan. Devuelve recuadros y, de la persona más cercana a la mira, 33 puntos de postura (BlazePose Lite). No identifica a nadie. Los puntos tampoco se envían | `deteccion/personas.js`, `modos/cuerpo-calculo.js` y `trabajador.js`, que cierra cualquier pedido a otro servidor. El motor (MediaPipe 0.10.21, sin métricas) y los modelos vienen con el juego: en el navegador bajan de Render, unos 12 MB la primera vez; no se piden a Google | No. Lo que se procesa solo en el celular no se declara |
| Resultado de un tiro en el mismo cuarto: a quién, en qué parte del cuerpo y si el celular ve a los demás | **Sí**, a los celulares de la sala. Nunca la imagen ni los puntos | `guerra-cuarto.js` | Sí, en Otras acciones |
| Hacia dónde y a cuántos metros ve personas el celular, hasta cinco, jueguen o no | **Sí**, a los celulares de la sala, unas 10 veces por segundo, solo números. Si no se unen directo, pasa por el servidor de salas sin guardarse | `guerra-cuarto.js` (`vp`) | Sí, en Otras acciones. No es ubicación geográfica ni dice quién es nadie |
| Giroscopio y acelerómetro | No | `aim.js`, `input.js` | No |
| Medidas del cuarto | No | `calibracion.js` | No |
| Ajustes, récord, reto, niveles, contadores | No | Almacenamiento del celular | No |
| Informes de fallos y de conexión | No salen solos. La persona los copia y los manda si quiere | `errores.js` | No |
| Foto en la tarjeta de resultado | Solo si la persona marca la casilla y la comparte | `crecimiento/compartir.js` | No: la envía ella, a quien ella elige |
| Reto grabado (`#reto=`): nombre, movimientos, disparos, momentos cubierto, escenario, penitencia y sello | **Sí**, en el enlace que la persona envía | `modos/reto-codigo.js`, `modos/reto-ui.js`. Se empaca sin cifrar: quien tenga el enlace puede leerlo. Va después de `#`, así que el navegador no lo manda a Render | **Sí**, en Nombre y Otras acciones. Lo comparte ella a propósito; declararlo es lo prudente |
| Mensaje e imagen del resultado: nombres, marcador, penitencia | Solo si la persona los comparte | `modos/reto-ui.js`, `crecimiento/compartir.js` | No: los envía ella, a quien ella elige |
| Nota para volver tras recargar: sala, llave al azar, nombre, munición | La llave y el nombre, al celular del anfitrión | `coop.js`, `net.js`. Queda en la pestaña y sirve unos 30 segundos. Desde la 1.0.16 (PR 42), la llave y el código de la sala quedan también en el celular y sirven una hora; «Borrar mis datos» los quita | El nombre ya está declarado |
| Respuesta «tengo 18 años o más» | No | `armas/aviso.js`: solo guarda que respondió que sí. No pide fecha de nacimiento | No |
| Copia de seguridad de Android | A la cuenta de Google del propio jugador, si la tiene activa | `copia_reglas.xml` y `copia_reglas_11.xml`: solo cifrada y desde Android 9 | No: no la recibimos ni podemos leerla. Va explicada en la política |
| Color y luz del cuarto para iluminar las armas | No | `armas3d/luz.js`, con la misma muestra de 32 × 18 puntos | No |
| Nombre, estado de la partida | **Sí**, a los celulares de la sala. Si no se unen directo, pasa por el servidor de salas de Brian en Cloudflare, que lo reenvía sin guardarlo | `net.js`, `puente.js`, `coop.js`, `modos/`, `servidor-salas/` | **Sí** |
| Rango y medalla que se lucen | **Sí**, a los celulares de la sala | `carrera/insignias.js` | **Sí**, en Otras acciones |
| Misiones, medallas, sello del mes | No | `carrera/`, en el celular | No |
| Avisos de misiones nuevas (llegan con la próxima app) | No. Los programa el celular, vienen apagados y el permiso se pide al activarlos. Si algún día salieran de un servidor, habría que cambiar este formulario y la política | `carrera/avisos.js` | No |
| Código de la sala y nombre, para reabrirla si Android cierra el juego | No: quedan en el celular y sirven 10 minutos | `net.js` | No |
| Posición dentro del cuarto (Guerra en el mismo cuarto, solo con AR) | **Sí**, a los celulares de la sala | `guerra-cuarto.js` | Sí, en Otras acciones. No es ubicación geográfica: se mide desde una marca en el piso |
| Identificador al azar de la instalación | **Sí**, a los celulares de la sala | `crecimiento/almacen.js`. Es uno propio, distinto del que usa la tienda | **Sí** |
| Dirección IP | **Sí.** La ven el servidor de salas en Cloudflare, PeerJS, Google y Cloudflare (STUN) y Render, que la app consulta al abrirse para saber si hay que actualizar. Otro jugador también puede verla | `net.js`, `version.js` | Google no tiene casilla para la IP. Solo pide declararla si se usa para ubicar a la persona, y no se usa. Va explicada en la política |

**Borrado.** El botón de Ajustes limpia el celular del jugador (`datos.js`), menos el idioma, las compras y la fecha de la prueba. Lo que ya salió en un enlace no se puede retirar, porque el juego no guarda copia. Si alguien pide borrarlo, respóndele eso y dile que borre el mensaje del chat.

**Por qué declarar lo que viaja entre celulares.** Va cifrado en cada tramo, pero pasa por el celular de quien creó la sala y, si no hay conexión directa, por el servidor de salas, que lo abre un instante para reenviarlo. La excepción de Google exige que nadie intermedio pueda leerlo, así que no aplica. Declararlo es lo prudente.

## Al activar los cobros

Hoy la app no vende nada. Cuando venda, la app de Android cobra con Google Play **desde el celular, sin pasar por un servidor nuestro** (`tienda-app.js`): la compra queda en el celular y en Google. **No agrega nada a este formulario**, porque los pagos los procesa Google. Los datos de tarjeta nunca pasan por el juego.

Solo cambiaría si más adelante se monta un servidor que compruebe las compras (`verificarUrl` en `cobro-config.js`). Entonces se agrega, **antes** de subir esa versión, Información financiera > **Historial de compras**: recopilado, no efímero, para funcionalidad y prevención de fraude.

Si se agrega inicio de sesión, Google exige poder borrar la cuenta desde el juego y desde una página web.

## Permisos

| Permiso | Justificación si Google la pide |
|---|---|
| Cámara | «Se usa como fondo del juego. La imagen se procesa solo en el celular, no se graba ni se envía. En Guerra en el mismo cuarto se analiza ahí mismo para ubicar a la persona y saber dónde pegó el tiro, sin identificarla.» |
| Vibración | Respuesta al disparar y recibir golpes |
| Notificaciones, y volver a programarlas al reiniciar | Avisos opcionales de misiones nuevas. Apagados hasta que la persona los active. Los programa el celular, sin servidor |
| Internet y estado de la red | Salas con otras personas y aviso de actualización |

La cámara, el giroscopio y el acelerómetro están marcados como opcionales, así que el juego se ofrece también a celulares que no los tienen.

Fuentes, leídas el 22 de diciembre de 2026: [formulario](https://support.google.com/googleplay/android-developer/answer/10787469), [datos del usuario](https://support.google.com/googleplay/android-developer/answer/10144311).
