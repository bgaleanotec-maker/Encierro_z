# Compilar y publicar en Google Play

El juego es web (`www/`) empaquetado como app Android con Capacitor 7. Google Play pide un **AAB firmado** con `targetSdk` 36 (Android 16), obligatorio para apps nuevas y actualizaciones desde el 31 de agosto de 2026. El proyecto ya compila contra API 36 (AGP 8.10.1, Gradle 8.11.1, JDK 21).

## 0. Una sola vez: la llave de subida

```bash
bash scripts/crear-llave.sh            # crea ~/llaves-android/upload.jks (alias "upload")
```

En Windows sin Git Bash, el mismo comando en PowerShell:

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore $HOME\llaves-android\upload.jks -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

Guarda el `.jks` y la contraseña en tu gestor de contraseñas. **Nunca** lo subas al repositorio.

**Play App Signing:** al crear la app en Play Console deja activada la firma de apps de Google Play (viene por defecto). Google guarda la llave final y tú solo firmas con la llave de subida. Si pierdes la de subida, se pide un cambio desde Play Console sin perder la app.

## Ruta A: GitHub Actions (cuando exista el repositorio privado)

1. En el repositorio: *Settings > Secrets and variables > Actions*, crea:
   - `ANDROID_KEYSTORE_BASE64`: salida de `base64 -w0 upload.jks` (PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\llaves-android\upload.jks"))`)
   - `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`upload`), `ANDROID_KEY_PASSWORD` (la misma contraseña)
2. *Actions > Android (AAB + APK) > Run workflow*, o sube una etiqueta: `git tag v1.0.0 && git push origin v1.0.0`.
3. Al terminar, descarga los artefactos: `…-release-aab` (para Play) y `…-debug-apk` (para probar).

Sin los secretos el flujo igual corre, pero el AAB sale sin firmar y Play lo rechaza.

## Ruta B: Android Studio en tu PC con Windows

1. Instala [Node.js 22](https://nodejs.org) y [Android Studio](https://developer.android.com/studio). En el primer arranque deja que instale el SDK.
2. En la carpeta del proyecto:
   ```bash
   npm i
   npm run marca
   npx cap sync android
   ```
3. Abre la carpeta `android/` en Android Studio (o `npx cap open android`) y espera a que termine *Gradle Sync*.
4. *Build > Generate Signed App Bundle or APK > Android App Bundle*, elige `upload.jks`, alias `upload`, variante **release**.
5. El AAB queda en `android/app/release/app-release.aab`. Súbelo en Play Console > *Pruebas internas* o *Producción*.

Atajo por terminal (después de poner las 4 variables en `%USERPROFILE%\.gradle\gradle.properties`, como explica `scripts/crear-llave.sh`): `npm run aab:release`. Queda en `android/app/build/outputs/bundle/release/`.

## Probar en tu celular (APK de depuración)

- Activa *Opciones de desarrollador > Depuración USB*, conecta el celular y en Android Studio pulsa ▶ (Run), o
- `npm run apk:debug` y copia `android/app/build/outputs/apk/debug/app-debug.apk` al celular para instalarlo (o usa el APK del artefacto de GitHub Actions).
- La primera vez el juego pide permiso de cámara: acéptalo. Se juega en horizontal y con la pantalla siempre encendida.

## Cambiar el nombre del juego

1. Edita **solo** `marca.json`: `nombre` (máx. 30 caracteres, título en Play), `nombreCorto` (ícono del celular, ideal 12), `lema`, `appId`, colores.
2. `npm run marca` (actualiza config del juego, Capacitor, Android y manifiesto web).
3. `npm run iconos` (rehace el gráfico destacado con el nombre nuevo, los íconos y el splash; requiere Python con Pillow: `pip install pillow`).
4. `npx cap sync android` y vuelve a compilar.

**Ojo con `appId`:** es la identidad de la app en Play y **no se puede cambiar después de la primera publicación**. Cambiar `nombre` sí se puede siempre. El paquete Java interno (`co.cumpliasoft.survivor`) es fijo a propósito y no hay que tocarlo.

Antes de cada publicación sube `versionCode` en 1 (y `version` si quieres, por ejemplo 1.0.1).

## Archivos para la ficha de Play

- Ícono 512×512: `resources/play-icon-512.png`
- Gráfico destacado 1024×500: `resources/feature-graphic.png`
- Capturas: tómalas del celular jugando, en horizontal.
- Seguridad de datos: declara para qué se usa la cámara. Si solo se muestra de fondo y ninguna imagen sale del celular, eso es lo que se declara.

## Notas técnicas

- Cámara en el WebView: `getUserMedia` funciona porque Capacitor (`BridgeWebChromeClient.onPermissionRequest`) pide el permiso `CAMERA` en tiempo de ejecución y lo concede al WebView; el permiso está declarado en `AndroidManifest.xml`. Capacitor ya permite reproducir audio y video sin toque previo (`setMediaPlaybackRequiresUserGesture(false)`).
- Cámara y giroscopio están marcados como opcionales (`required=false`) para no excluir equipos en Play.
- Con `targetSdk` 36, Android 16 ignora el bloqueo a horizontal en pantallas grandes (tablets, plegables abiertos): el juego debe verse bien también en vertical ahí.
- Pantalla completa inmersiva y pantalla siempre encendida: `MainActivity.java`. La interfaz debe respetar `env(safe-area-inset-*)` por el notch.
