# Invitado sin la app: solo la sala del enlace

Regla del producto: quien **no tiene la app** y abre un enlace de sala (`https://encierro-z.onrender.com/?sala=CODIGO`) juega **solo en esa sala**. No crea salas, no juega solo, no abre la tienda y no empieza la prueba de 3 días. Todo lo demás lo invita a descargar la app.

Código: `www/js/acceso.js` (quién es quién), `www/js/invitado.js` (presentación y descarga), `www/js/screens.js` (qué pantallas ve). Prueba: `node tests/juego/v2-invitado.mjs`.

## Qué ve cada uno

| Situación | Web pública sin la app | App (Capacitor o TWA) |
|---|---|---|
| Abre `/?sala=CODIGO` | Solo "Te invitaron a jugar": nombre y **Entrar**. Sin "Volver". | Igual, y "Volver" lleva al menú. |
| Abre `/` sin sala | **Presentación**: nombre, lema, 3 dibujos, botón de Google Play y enlace a la política de privacidad. Nada más. | Menú completo. |
| Sala vencida o llena | Presentación con el motivo y **Pedir otro enlace** (abre WhatsApp). | El botón dice **Pedir otro enlace** (no "Reintentar"). |
| Termina la partida | **Volver a la sala** (si sigue abierta) y **Descargar la app**. | Otra vez, Invitar, Menú. |
| Sale de la sala o el anfitrión la cierra | Pantalla de **descarga**: "Descarga Encierro Z para jugar cuando quieras, crear salas y tener todas las armas", el botón de Google Play y, si la sala sigue, "Volver a la sala". | Menú. |
| `ar.html` | Vuelve a la presentación. | Modo AR. |
| Tienda y prueba de 3 días | No se cargan. | Sí. |

El premio por invitar sigue igual: en la sala cada uno manda su id anónimo de instalación (`crecimiento/invitaciones.js`); no se pide ningún dato personal más.

## Botón de Google Play

`marca.json > playStoreUrl`:

- `""` (hoy): todos los botones de descarga dicen **"Muy pronto en Google Play"** y no llevan a ningún lado (antes llevaban a una página de error de Play).
- Al publicar: `"https://play.google.com/store/apps/details?id=co.cumpliasoft.encierroz"` y correr `npm run marca` (lo copia a `www/js/config.js`). Durante la prueba cerrada conviene dejarlo vacío: un invitado que no es probador no puede descargarla.

## Cómo se reconoce la app

1. **Capacitor**: `window.Capacitor.isNativePlatform()`.
2. **TWA** (cuando se publique así): en la primera carga, `document.referrer` empieza por `android-app://co.cumpliasoft.encierroz` (Chrome lo pone al abrir una TWA), **o** la dirección trae `?origen=app`. `twa/twa-manifest.plantilla.json` ya usa `"startUrl": "/?origen=app"`. La marca se guarda en `sessionStorage`, así que sigue valiendo al ir a `ar.html` o cuando el juego limpia la dirección.
3. **Desarrollo**: en `localhost` / `127.0.0.1` por http, `?app=1` simula la app. En localhost sin nada se ve el menú completo; `?invitado=1` simula al invitado.

## Qué tan fácil es saltarlo (y por qué está bien)

Cualquiera puede escribir `?origen=app` en la dirección y ver el menú completo en el navegador. Es **una barrera de mercadeo, no de seguridad**: su objetivo es que el invitado entienda que el juego completo está en la app y la descargue.

Lo que vale dinero no depende de esto:

- Las compras (Pase de 3 meses, paquetes) se hacen con Google Play Billing y **se verifican en el servidor** con la Google Play Developer API (`docs/monetizacion.md`). En el navegador el proveedor es `'web'` ("Disponible en la app") y no cobra ni entrega nada.
- Las armas "solo app" siguen pidiendo la app en el navegador aunque se salte la presentación (salvo con `?origen=app`, que es el mismo caso: quien hace eso juega una versión web sin compras).

## Que el enlace abra la app instalada (Android App Links)

Con la TWA publicada, el enlace `https://encierro-z.onrender.com/?sala=X` abre **la app** si está instalada, y el navegador si no:

1. `www/.well-known/assetlinks.json` en el sitio, generado con `node twa/generar.mjs --sha256 <huella_play> --sha256 <huella_subida>` (ver `docs/v2/twa.md`). La relación `delegate_permission/common.handle_all_urls` es la que verifica el dominio.
2. Bubblewrap agrega solo el filtro de intents verificado para el `host` del `twa-manifest.json` (todas las rutas). Queda así en el `AndroidManifest.xml` que genera:

   ```xml
   <intent-filter android:autoVerify="true">
     <action android:name="android.intent.action.VIEW" />
     <category android:name="android.intent.category.DEFAULT" />
     <category android:name="android.intent.category.BROWSABLE" />
     <data android:scheme="https" android:host="encierro-z.onrender.com" />
   </intent-filter>
   ```

   No hay que activar nada extra en Bubblewrap; basta con que `host` sea el del sitio y que `assetlinks.json` tenga la huella de la llave con que Play firma la app.
3. Al abrir así, la TWA carga la dirección del enlace (`/?sala=X`), no `startUrl`. Por eso la app se reconoce también por el `referrer` `android-app://…` y no solo por `?origen=app`.
4. Comprobar en el celular: `adb shell pm get-app-links co.cumpliasoft.encierroz` debe decir `verified` para el dominio. WhatsApp abre los enlaces en su navegador interno a veces; si el enlace se queda en el navegador, tocar "Abrir en Chrome" o el menú ⋮ › "Abrir en la app".

La app Capacitor actual **no** abre estos enlaces (su origen es `https://localhost`). Si se quisiera, haría falta el mismo filtro con `autoVerify` en `android/app/src/main/AndroidManifest.xml` y el `assetlinks.json` con su huella; no se hizo porque la TWA la reemplazará.
