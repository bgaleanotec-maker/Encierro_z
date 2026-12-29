# Que el enlace de invitación abra la app

El enlace que se manda por WhatsApp es `https://encierro-z.onrender.com/?sala=XXXXX`. El de un duelo que espera es `https://encierro-z.onrender.com/#reto=…` y sigue el mismo camino.

## Qué ya está hecho

- `AndroidManifest.xml` declara ese sitio (sale de `marca.json > webUrl`), solo la página principal.
- `MainActivity.java` toma el código de sala y el juego lo pide al abrir (`www/js/sistema.js`).
- Desde el menú lleva directo a "Tu nombre". Con una partida o una sala en curso no interrumpe: avisa y entra al volver al menú.

## Qué pasa mientras falta la verificación

- **Android 12 o posterior:** el enlace se abre en el navegador, igual que antes.
- **Android 11 o anterior:** Android pregunta con qué abrirlo.
- **Botón "Ya tengo la app: abrir ahí":** sale en la página del invitado, en Android, cuando `playStoreUrl` ya no esté vacío. Funciona sin verificación.

## Lo que falta (cuando la app exista en Play Console)

1. Play Console > tu app > *Integridad de la app* > *Firma de apps*: copia la huella **SHA-256** del certificado de la clave de firma de apps.
2. La de tu llave de subida, para que también sirva el APK que instalas tú: `keytool -list -v -keystore upload.jks -alias upload`.
3. En `marca.json`: `"huellasFirma": ["AB:CD:…", "12:34:…"]`. Las huellas son públicas, no son una clave.
4. `npm run marca` crea `www/.well-known/assetlinks.json`. Publica el sitio y abre `https://encierro-z.onrender.com/.well-known/assetlinks.json`: debe verse el archivo.
5. Instala la app **después** de publicarlo; Android verifica al instalar o actualizar. Para revisar: `adb shell pm get-app-links com.encierroz.juego` debe decir `verified`.

Si cambia la dirección del sitio, cambia `webUrl`, corre `npm run marca` y publica una versión nueva: el sitio va dentro de la app.

Fuente: [Verificar Android App Links](https://developer.android.com/training/app-links/verify-applinks).
