# Survivor (nombre comercial en `marca.json`)

Juego de disparos en realidad aumentada para Android (cámara + giroscopio), hecho en web (`www/`) y empaquetado con Capacitor 7.

## Cambiar el nombre, el id o los colores

`marca.json` es el **único** archivo que se edita. Después:

```bash
npm run marca     # propaga a www/js/config.js, www/manifest.webmanifest, capacitor.config.json,
                  # strings/colores de Android, applicationId/versionCode/versionName de build.gradle
                  # y plantillas docs/**/*.tpl.md -> *.md ({{nombre}}, {{appId}}, ...)
npm run iconos    # íconos, splash y gráfico destacado de Play con el nombre nuevo (Python + Pillow)
```

Ambos son idempotentes. El paquete Java (`co.cumpliasoft.survivor`) es interno y fijo; la identidad en Play es `appId` y no se puede cambiar tras la primera publicación.

## Compilar

Ver [docs/compilar.md](docs/compilar.md) (GitHub Actions o Android Studio, firma y Play App Signing).

## Política de privacidad (interruptor único)
`marca.json > politicaPublicada` vale `false` mientras falten los datos de Brian. Así la política no se copia a `www/` ni aparece enlazada en el juego.
Para publicarla: completa los datos en `docs/play-store/` (correo, responsable), pon `"politicaPublicada": true` y corre `npm run marca`. El script falla si la política aún dice PENDIENTE o borrador. La prueba `tests/marca/sin-borrador.mjs` vigila que `www/` nunca lleve esos textos.

## Derechos

Código propietario. Todos los derechos reservados: no se concede permiso para copiarlo, modificarlo ni distribuirlo. Las librerías de terceros en `www/vendor/` conservan sus propias licencias.
