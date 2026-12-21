# Seguridad de los datos (Data safety), permisos y aviso de cámara — Encierro Z

Play Console → *Política y programas → Contenido de la app → Seguridad de los datos*. Este formulario es obligatorio aunque la app no recopile nada, y exige el enlace a la política de privacidad (https://support.google.com/googleplay/android-developer/answer/10787469).

## Cómo se analizó cada dato

Definiciones de Google: **recopilar** = transmitir datos fuera del dispositivo del usuario; **compartir** = transferirlos a un tercero. No hay que declarar: lo que se procesa solo en el dispositivo; lo que el usuario envía a otro usuario por una acción suya que espera (no cuenta como «compartir»); lo cifrado de extremo a extremo que nadie más puede leer; y lo que recibe un proveedor de servicios que actúa por cuenta del desarrollador (no cuenta como «compartir»).

| Dato | ¿Sale del dispositivo? | Tipo en el formulario | Conclusión |
|---|---|---|---|
| Imagen de la cámara | No | — | **No se declara** (solo en el dispositivo). |
| Giroscopio / acelerómetro | No | — | **No se declara**. |
| Mejor puntaje | No (almacenamiento local) | — | **No se declara**. |
| Nombre de jugador (apodo) | Sí, al celular del compañero, por WebRTC | Información personal → **Nombre** («cómo se refiere a sí mismo el usuario… o apodo») | Se declara como **recopilado** (opción conservadora, ver abajo); **no compartido** (lo envía el propio usuario a quien él invita). |
| Estado de la partida (vida, puntaje, mira, disparos) | Sí, al celular del compañero | Actividad en la app → **Interacciones con la app** | Igual que el nombre. |
| IP y código de sala aleatorio | Sí, al servidor de señalización PeerJS | Google no tiene un tipo «dirección IP»; solo exige declararla según su uso (p. ej. como ubicación aproximada si se usa para ubicar). El código de sala es aleatorio por partida, no identifica el dispositivo. | **No se declara** como tipo, porque no se usa para ubicar ni identificar. Sí está explicada en la política de privacidad. |

### Por qué la opción conservadora (declarar Nombre e Interacciones)
Se podría argumentar que WebRTC cifra de extremo a extremo y que nada debe declararse. Pero las huellas criptográficas de WebRTC viajan por el servidor de señalización de un tercero (PeerJS), así que no se puede asegurar que **ningún** intermediario pueda leer los datos, que es lo que exige la exención. Declarar de más no tiene sanción; declarar de menos sí. La etiqueta resultante dirá «Nombre» e «Interacciones con la app», procesados de forma efímera y solo para funcionar.

## Respuestas exactas sugeridas

### Paso 1 — Recopilación y seguridad de los datos
| Pregunta | Respuesta |
|---|---|
| ¿Tu app recopila o comparte alguno de los tipos de datos del usuario obligatorios? | **Sí** |
| ¿Todos los datos del usuario que recopila tu app están encriptados en tránsito? | **Sí** — WebRTC cifra los datos entre jugadores con DTLS y la señalización va por HTTPS/WSS. *Verificar en el código que la conexión a PeerJS use `secure: true` (wss://).* |
| ¿Cuál de los siguientes métodos de creación de cuentas admite tu app? | **Mi app no permite que los usuarios creen cuentas** (o «Ninguno»). Con eso no se exige URL de eliminación de cuenta. |
| ¿Proporcionas una forma para que los usuarios soliciten la eliminación de sus datos? | **Sí** — por correo a [PENDIENTE: correo de soporte]; además, los datos no se guardan en servidores y el puntaje se borra limpiando los datos de la app. Solo marca Sí si ese correo va a funcionar y se responderá. |

### Paso 2 — Tipos de datos
Marca solo:
- **Información personal → Nombre**
- **Actividad en la app → Interacciones con la app**

Todo lo demás (ubicación, información financiera, salud, mensajes, fotos y videos, audio, archivos, calendario, contactos, búsquedas web, IDs del dispositivo, información de la app y rendimiento, etc.): **sin marcar**.

> Ojo con «Fotos y videos»: no se marca, porque la imagen de la cámara nunca sale del dispositivo. Si algún día se agrega captura o envío de pantallazos, hay que cambiar esto.

### Paso 3 — Uso y manejo (repetir para Nombre y para Interacciones con la app)
| Pregunta | Respuesta |
|---|---|
| ¿Este dato se recopila, se comparte o ambos? | **Recopilado** (no compartido: lo transfiere el propio usuario a la persona que él invitó) |
| ¿Este dato se procesa de forma efímera? | **Sí** — solo vive en memoria durante la partida, no se guarda |
| ¿La recopilación es obligatoria o el usuario puede elegir? | **Los usuarios pueden elegir** — solo ocurre si el usuario elige jugar en cooperativo |
| ¿Por qué se recopila? | **Funcionalidad de la app** (nada más: ni analítica, ni publicidad, ni personalización, ni prevención de fraude) |

### Paso 4 — Otras respuestas
| Pregunta | Respuesta |
|---|---|
| Revisión de seguridad independiente (MASA) | **No** |
| Compromiso con la Política de Familias | No aplica (público objetivo 13+) |
| URL de la política de privacidad | [PENDIENTE: URL pública de la política de privacidad] |

## Permisos de Android y su justificación

| Permiso | Tipo | Para qué se usa | Justificación que puedes dar si Play la pide |
|---|---|---|---|
| `android.permission.CAMERA` | Peligroso (se pide en tiempo de ejecución) | Mostrar el entorno real como fondo y dibujar encima a los zombis. | «La cámara se usa como fondo de realidad aumentada del juego. La imagen se procesa solo en el dispositivo; no se graba, no se guarda y no se envía.» |
| `android.permission.VIBRATE` | Normal | Vibración al disparar y al recibir golpes. | Retroalimentación háptica. |
| `android.permission.INTERNET` | Normal | Modo cooperativo (WebRTC y servidor de señalización). | Partidas en pareja por internet. |
| `android.permission.ACCESS_NETWORK_STATE` | Normal | Saber si hay conexión antes de crear o unirse a una sala y avisar si no la hay. | Mensajes de conexión en el cooperativo. |

Notas técnicas para el manifiesto:
- Declarar `<uses-feature android:name="android.hardware.camera" android:required="false" />` si el juego funciona sin cámara; `true` si no, para que Play no lo instale en equipos sin cámara.
- El giroscopio no necesita permiso. Si el juego no se puede jugar sin él, declarar `<uses-feature android:name="android.hardware.sensor.gyroscope" android:required="true" />` evita malas reseñas en equipos sin giroscopio.
- No incluir permisos que no se usen (ubicación, almacenamiento, micrófono): Play los revisa contra la ficha y el formulario. Revisar que ningún plugin de Capacitor los agregue al AAB final (`aapt dump permissions` o el *App bundle explorer* de Play Console).

## Aviso destacado de cámara (texto dentro de la app)

Se muestra **dentro del juego, antes** de que Android pida el permiso, como pantalla propia y no escondido en un menú. Debe tener una acción afirmativa para continuar; salir o tocar fuera **no** cuenta como aceptar. Así lo exige la política de Datos del Usuario de Google Play (https://support.google.com/googleplay/android-developer/answer/10144311).

**Español**

> **Usa tu cámara como campo de batalla**
>
> Encierro Z usa la cámara de tu celular para mostrar tu entorno real y dibujar a los zombis encima.
>
> La imagen se procesa solo en tu celular: **no se graba, no se guarda y no se envía a nadie**, ni siquiera a tu compañero de juego.
>
> Puedes retirar el permiso cuando quieras en los ajustes del teléfono.
>
> [ Activar cámara ]  [ Ahora no ]
>
> Política de privacidad

**English**

> **Turn your camera into the battlefield**
>
> Encierro Z uses your phone's camera to show your real surroundings and draw the zombies on top.
>
> The image is processed only on your phone: **it is never recorded, stored or sent to anyone**, not even your co-op partner.
>
> You can revoke this permission at any time in your phone settings.
>
> [ Turn on camera ]  [ Not now ]
>
> Privacy policy

Comportamiento esperado:
- «Activar cámara» → recién ahí se llama a la solicitud del sistema (`getUserMedia` / permiso CAMERA).
- «Ahora no» → no se pide el permiso; el juego explica qué pasa sin cámara y ofrece volver a intentarlo.
- «Política de privacidad» abre [PENDIENTE: URL pública de la política de privacidad].

### Aviso corto para el modo cooperativo (recomendado)
Antes de crear o abrir una sala:

> Al jugar en pareja, tu nombre de jugador y el estado de la partida se envían directo al celular de tu compañero. Para conectarlos usamos un servidor que ve tu dirección IP y un código de sala aleatorio. [ Entendido, crear sala ]

> In co-op, your player name and the game state are sent directly to your partner's phone. To connect you, a server sees your IP address and a random room code. [ Got it, create room ]
