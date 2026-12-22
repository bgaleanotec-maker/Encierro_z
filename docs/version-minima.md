# Versión mínima: obligar a actualizar

Sirve para el día en que una versión vieja deje de funcionar (por ejemplo, si cambia la forma de conectar las salas). Hoy no bloquea a nadie.

## Cómo se usa

`marca.json > versionMinima`: las apps con `versionCode` menor ven "Actualiza el juego" con un solo botón a Google Play.

1. Sube `versionCode`, compila y publica la versión nueva en Google Play.
2. Comprueba en un celular que Play **ya la ofrece al 100 %** (la revisión y la publicación gradual tardan).
3. Pon `versionMinima` en ese número, `npm run marca` y publica el sitio.

Si se sube antes, la gente queda en una pantalla que pide una actualización que todavía no existe. Se deshace bajando el número: la app se desbloquea sola la próxima vez que abra con internet.

**Antes de la primera versión pública:** `playStoreUrl` debe estar lleno. Va dentro de la app; una app compilada con ese campo vacío nunca podrá pedir que la actualicen.

## Qué hace la app

- Al abrir lee `https://<sitio>/version.json`, sin demorar el menú, con límite de 4 segundos.
- Sin internet, con error o con una respuesta rara, deja jugar. Recuerda el último mínimo que recibió bien.
- Nunca sale en medio de una partida ni en una sala: espera al menú.
- El botón usa la dirección que trae la app, no una que llegue por internet. Un mínimo mayor que la versión publicada se ignora.
- Usa el HTTP nativo de Capacitor, porque el sitio no manda permiso CORS para `https://localhost`.

Es una medida de funcionamiento, no de seguridad: quien modifique la app la puede saltar.

## Comparación con las actualizaciones dentro de la app de Google Play

| | `version.json` (lo que hay) | API de Google Play (*in-app updates*) |
|---|---|---|
| Qué agrega a la app | Nada | Biblioteca `com.google.android.play:app-update` y código Java |
| Se actualiza sin salir del juego | No, abre Google Play | Sí (inmediata a pantalla completa, o en segundo plano) |
| Cuándo se decide | En cualquier momento, cambiando un número | Al publicar: la prioridad (0 a 5) no se puede cambiar después y se pone por la API de Play Console |
| ¿Obliga? | Sí | No por sí sola: el jugador puede cancelar y la app decide qué hacer |
| Sabe si Play ya la tiene | No: hay que comprobarlo a mano | Sí |
| Funciona fuera de Play | Sí | No |

Recomendación: quedarse con `version.json` para el lanzamiento. Más adelante, la modalidad en segundo plano de Google Play serviría para avisar de versiones nuevas sin obligar.

Fuentes: [Actualizaciones en la app](https://developer.android.com/guide/playcore/in-app-updates), [implementación](https://developer.android.com/guide/playcore/in-app-updates/kotlin-java).
