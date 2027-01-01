# Encierro Z 2 — tecnología del modo AR

## Recomendación

**WebXR `immersive-ar` en Chrome Android (ARCore) con three.js**, empaquetado como **Trusted Web Activity (TWA)** cuando exista el sitio con HTTPS. El modo actual (cámara + giroscopio) queda como respaldo para celulares sin ARCore, iPhone y la app Capacitor.

Ya está construido en `www/js/xr/` y se prueba solo en `www/ar.html`.

## Qué hace el modo AR

1. **Escanear:** retícula sobre el piso real con *hit-test*. Solo acepta superficies horizontales a la altura del piso (descarta mesas, camas y paredes). Mensaje: «Mueve el celular despacio sobre el piso».
2. **Colocar:** un toque pone la **Puerta del encierro** y hasta 3 puntos de misión (botiquín, munición, generador). Cada uno queda fijado con un *anchor*, que ARCore va corrigiendo.
3. **Jugar:** los zombis salen del piso por la Puerta y caminan sobre el piso real hacia el celular, con sombra bajo los pies. El disparo sale del centro de la pantalla, con esferas de impacto en cabeza (x2,5) y cuerpo. Si el celular mide profundidad, los muebles tapan a los zombis y las balas pegan en la pared.
4. **Seguridad:** si te alejas más de 3 m del punto de inicio, la pantalla se pone gris con «Vuelve al área de juego» y el juego se pausa.

## Celulares compatibles

- Necesita un celular de la lista de ARCore: <https://developers.google.com/ar/devices>, con «Servicios de Google Play para AR» instalado, Chrome y la página servida por HTTPS (o `localhost`). Fuente: <https://developers.google.com/ar/develop/webxr/requirements>.
- La *Depth API* (oclusión) solo existe en parte de esos celulares. Sin ella el juego funciona igual, pero los muebles no tapan a los zombis.

## Qué funciona dónde

| Función | Chrome Android (y TWA) | WebView (Capacitor, app actual) | iPhone (Safari) |
|---|---|---|---|
| WebXR `immersive-ar` | Sí | No | No |
| Hit test (piso) | Sí | — | — |
| Anchors | Sí | — | — |
| Depth API (oclusión) | Sí, en celulares con profundidad | — | — |
| Estimación de luz | Sí | — | — |
| Detección de planos | Sí, desde Chrome 147 (abril de 2026) | — | — |
| Modo cámara + giroscopio | Sí | Sí | Sí |

Fuentes: ARCore en WebXR (Chrome) marca *Hit Test, Anchors, Depth API, Lighting Estimation* como «Shipped» y *Plane Detection* como «Developer Trial» (<https://developers.google.com/ar/develop/webxr/arcore-comparison>), pero esa página es de 2024: los datos de MDN la dan por incluida desde Chrome 147 (<https://github.com/mdn/browser-compat-data/blob/main/api/XRPlane.json>). Detalle en cuarto-real.md. En caniuse, la API WebXR (`XRView`) figura como soportada en Chrome para Android y no soportada en «Android Browser», la columna del WebView (<https://caniuse.com/mdn-api_xrview>). Una TWA muestra el contenido con el navegador del usuario, «exactamente como en el navegador, pero a pantalla completa» (<https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities>).

**Por confirmar en el celular:** ninguna fuente dice explícitamente «WebXR funciona dentro de una TWA». Se espera que sí, porque la TWA usa Chrome. Hay que probarlo con el primer APK de TWA.

## Opciones comparadas

| | **TWA + WebXR** (recomendada) | Capacitor (actual) | Unity + AR Foundation |
|---|---|---|---|
| AR real (piso, anclas, oclusión) | Sí | No (el WebView no tiene WebXR) | Sí, la más completa (paredes, malla) |
| Invitado de WhatsApp juega en el navegador | Sí, mismo código | Sí, sin AR | No |
| Peso del APK | Mínimo (el juego vive en la web) | Pequeño (el juego va dentro) | Grande (incluye el motor) |
| Actualizar el juego | Publicar el sitio, sin pasar por Play | Nuevo APK | Nuevo APK |
| Trabajo | Ya hecho (`www/js/xr/`) | — | Reescribir todo |
| Requisitos | Sitio con HTTPS + `assetlinks.json` | Ninguno extra | Unity, más tiempo de compilación |

## Riesgos

- **Hosting obligatorio:** sin sitio HTTPS no hay TWA ni AR fuera de pruebas. Para probar antes sin hosting: Chrome en el PC + cable USB + `chrome://inspect` con *port forwarding* a `localhost` (WebXR acepta `localhost` como contexto seguro).
- **WebXR en TWA** sin confirmación escrita: probar en el celular antes de publicar.
- **Precisión del piso:** en pisos lisos, brillantes o con poca luz, ARCore tarda en encontrarlos. El juego no deja empezar hasta tener piso estable.
- **Profundidad ruidosa:** la oclusión por CPU es gruesa (esconde al zombi completo). La de GPU recorta por píxel, pero depende del celular.
- **Formato de la profundidad en GPU:** el shader asume `luminance-alpha` o `float32`, según la especificación. Si un celular entrega otro formato, se apaga la oclusión (no se rompe el juego).
- **Seguridad física:** aviso al entrar, límite de 3 m y pausa automática. Jugar caminando en casa sigue teniendo riesgo: recomendar el modo quieto.
- **Peso:** three.js agrega ~700 kB y se descarga solo al entrar en AR. En la app Capacitor también viaja dentro del APK aunque allí no se use.
- **Orientación:** WebXR maneja la orientación por su cuenta. En la TWA no existe el puente nativo de Capacitor; el juego usa `screen.orientation.lock()` (ruta web de `orientacion.js`). Ojo: `manifest.webmanifest` todavía dice `"orientation": "landscape"` y la TWA hereda ese valor si se genera desde él.

## Archivos

- `www/js/xr/index.js`: API (`arSoportado`, `iniciarAR`, `precargarAR`).
- `controlador.js`: sesión WebXR. `logica.js`: reglas (sin WebXR, se prueba en Node). `profundidad.js`: oclusión. `vista3d.js` y `zombi3d.js`: dibujo con three.js. `capa.js`: botones y mensajes (DOM Overlay).
- `www/ar.html`: página de prueba. `www/vendor/three/`: three.js r178 (MIT).
- Pruebas: `node tests/xr/mock-xr.mjs` (WebXR simulado) y `node tests/xr/modelo-zombi.mjs` (modelo 3D sin WebGL).
