# Empaquetar Encierro Z como Trusted Web Activity (TWA)

Una TWA es una app Android mínima que abre el sitio del juego en **Chrome** a pantalla completa, sin barra de dirección. Así el juego tiene WebXR (AR real), que el WebView de Capacitor no tiene.

> Fuentes: «el contenido de una TWA lo muestra el navegador del usuario, exactamente como lo vería en el navegador, pero a pantalla completa»; disponible en Chrome Android 72 o superior; la app y el sitio se verifican con Digital Asset Links (<https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities>). Que WebXR funcione dentro de la TWA hay que **confirmarlo en el celular**: ninguna fuente lo dice de forma explícita.

## Decisión: cómo convive con Capacitor

- **La TWA reemplaza a la app Capacitor en Play cuando exista el sitio con HTTPS.** Usa el mismo `packageId` (`co.cumpliasoft.encierroz`) y la misma llave de subida, así que llega como una **actualización** de la misma ficha de Play (con `versionCode` mayor al último publicado).
- **Capacitor queda como respaldo** en el repositorio (`android/`). Sigue sirviendo si la TWA falla en algún celular o si algún día se necesita algo nativo. No se borra nada.
- La TWA usa `fallbackType: "customtabs"`. **No uses `"webview"`**: el WebView no tiene WebXR.

## Requisitos (los decide Brian)

1. Un sitio estático con HTTPS que sirva `www/` (Render Static Site gratis u otro). Después, poner la dirección en `marca.json > webUrl` y correr `npm run marca`.
2. Cuenta de Play Console (la misma de la app actual).
3. Node.js. Bubblewrap descarga el JDK y el SDK de Android la primera vez (<https://developer.chrome.com/docs/android/trusted-web-activity/quick-start>).

## Pasos

```bash
# 1. Instalar Bubblewrap (una vez, sin sudo)
npm i -g @bubblewrap/cli

# 2. Huellas SHA-256
#    a) Play Console > tu app > Integridad de la app > Firma de apps > "Certificado de la clave de firma de apps" > SHA-256
#    b) Tu llave de subida (para el APK que instalas tú):
keytool -list -v -keystore ~/llaves-android/upload.jks -alias upload   # copia la línea SHA256:

# 3. Generar los dos archivos desde marca.json
node twa/generar.mjs --sha256 <huella_play> --sha256 <huella_subida> --llave ~/llaves-android/upload.jks
#    → twa/salida/twa-manifest.json y twa/salida/assetlinks.json

# 4. Publicar assetlinks.json en el sitio, exactamente en:
#    https://<tu-sitio>/.well-known/assetlinks.json
#    (poner las huellas en marca.json > huellasFirma y correr `npm run marca`; no copiarlo a mano, porque marca lo retira)

# 5. Crear el proyecto Android de la TWA en una carpeta aparte (fuera de android/)
mkdir -p ../encierroz-twa && cp twa/salida/twa-manifest.json ../encierroz-twa/
cd ../encierroz-twa && bubblewrap update && bubblewrap build
#    → app-release-bundle.aab (para Play) y app-release-signed.apk (para probar)
```

`bubblewrap init --manifest=https://<tu-sitio>/manifest.webmanifest` también sirve para empezar desde cero; luego conviene reemplazar su `twa-manifest.json` por el generado aquí, que ya trae el `packageId` correcto (<https://unpkg.com/@bubblewrap/cli@1.24.1/README.md>).

## Comprobar en el celular

1. Instala `app-release-signed.apk`. Si arriba aparece una barra con la dirección, `assetlinks.json` no coincide con la huella de la llave con que se firmó el APK.
2. En el menú, toca **Modo AR**. Solo aparece si Chrome tiene WebXR AR.
3. Debe pedir el permiso de cámara para AR, mostrar la retícula en el piso y dejar poner la Puerta.
4. Si en la TWA no aparece el botón pero en Chrome normal sí: WebXR no está disponible dentro de la TWA en ese celular. Anótalo; el modo cámara + giroscopio sigue funcionando.

## Plantillas (`twa/`)

- `twa-manifest.plantilla.json`: `startUrl: "/?origen=app"` (así el juego sabe que corre en la app y muestra el menú completo; ver `docs/v2/invitado.md`), `packageId` `co.cumpliasoft.encierroz`, `host` desde `marca.json > webUrl`, `display: fullscreen`, `orientation: default` (el juego fija vertical u horizontal según los ajustes), `fallbackType: customtabs`, `minSdkVersion: 24` (Android 7, lo mínimo de ARCore).
- `assetlinks.plantilla.json`: relación `delegate_permission/common.handle_all_urls` con las dos huellas.
- `generar.mjs`: llena las dos plantillas; valida el formato de las huellas y avisa si la dirección todavía es la de ejemplo.
- `salida/` no se sube al repositorio.

## Cobros dentro de la TWA (Play Billing)

Google Play exige su sistema de pagos para contenido digital. En una TWA se hace desde la web:

- Activar la función `playBilling` en `features` de `twa-manifest.json` y correr `bubblewrap update` + `bubblewrap build`.
- En la página: `window.getDigitalGoodsService('https://play.google.com/billing')` (Digital Goods API) para precios, y `PaymentRequest` con el método `https://play.google.com/billing` para comprar.
- Hace falta Chrome 101 o superior, productos creados en Play Console y un servidor que verifique y **reconozca cada compra en menos de 3 días** (si no, Google la reembolsa).
- Para probar fuera de Play: Android 9+, la marca `#enable-debug-for-store-billing` en `chrome://flags` y HTTPS.

Fuente: <https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing>. Por ahora `features` va vacío: no se activa hasta que se decida qué se vende.
