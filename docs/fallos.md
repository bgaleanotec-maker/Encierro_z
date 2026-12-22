# Enterarse de los fallos

## Lo que hay desde la primera versión

**1. Informe en el celular** (`www/js/errores.js`). Guarda los últimos 20 errores y **no los envía a nadie**. El jugador toca *Ajustes > Copiar informe de fallos* y lo pega donde quiera.

- Anota: errores de JavaScript, promesas sin atender, archivos que no cargan, pérdida del lienzo y lo que el juego escribe como error en la consola.
- Agrega, en Android 11 o posterior, por qué se cerró la app: falta de memoria, fallo nativo o "no respondía".
- Cada renglón: fecha, versión, pantalla, mensaje y archivo:línea. Arriba: Android, visor web, modelo del celular y tamaño de pantalla.
- Borra antes de guardar: nombre del jugador, código de sala, IP, correos, identificadores y claves.
- Si el juego no alcanza a cargar, muestra qué hacer en vez de una pantalla negra.

**2. Android vitals** (Play Console > *Calidad*). No hay que instalar nada.

| | Android vitals | Informe del celular |
|---|---|---|
| La app se cierra sola (Java o nativo) | Sí | Solo el motivo (Android 11+) |
| La app no responde (ANR) | Sí | Solo el motivo (Android 11+) |
| Cierres por falta de memoria | Sí | Sí (Android 11+) |
| Error de JavaScript (botón que no hace nada, partida trabada) | **No** | Sí |
| Llega solo | Sí | No, el jugador lo copia |
| De quién | Instaladas desde Google Play, con permiso del usuario para compartir datos, y si hay datos suficientes | De quien lo mande |

Que vitals no ve los errores de JavaScript es una deducción: la página oficial no menciona el JavaScript, y esos errores no cierran la app. Casi todo el juego es JavaScript, así que **con vitals solo no basta**. En la prueba cerrada habrá pocos datos en vitals: pide a los probadores el informe.

## Si más adelante se quiere que lleguen solos

| | Firebase Crashlytics | Servidor propio |
|---|---|---|
| Costo | Sin costo | El del servidor |
| Qué pide | Cuenta de Firebase de Brian, `google-services.json` y una pieza para pasarle los errores de JavaScript | Una ruta que los reciba, con límite de envíos |
| Datos | Los recibe Google. Hay que declararlos en *Seguridad de los datos* y en la política | Hay que declararlos igual |
| Ventaja | Agrupa y avisa | Sirve también para la web del invitado |

Las dos opciones cambian lo que hoy se promete ("no se envía nada"): necesitan el sí de Brian y actualizar la política **antes** de publicar.

Fuentes: [Android vitals](https://developer.android.com/vitals), [datos que declara Firebase](https://firebase.google.com/docs/android/play-data-disclosure).
