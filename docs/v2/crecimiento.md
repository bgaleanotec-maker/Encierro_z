# Encierro Z 2 — crecimiento

Meta del dueño: que mucha gente lo descargue y lo use. Prioridad: que la partida se sienta bien en un Android barato antes que la tienda. El motor de crecimiento es el enlace de WhatsApp: el amigo juega en el navegador sin instalar y después baja la app.

## 1. Qué hay en el juego (www/js/crecimiento/)

Todo es local (localStorage), sin servidor y sin datos personales. ~49 KB de código, sin imágenes ni librerías nuevas.

| Archivo | Qué hace |
|---|---|
| `permisos.js` | Tarjeta previa a la cámara y caminos de negación (ver `docs/v2/ux-revision.md`). |
| `invitaciones.js` | Premio por invitar: +1 día de prueba completa para los dos, más insignia de reclutador (bronce 1, plata 3, oro 10 amigos). |
| `reto-diario.js` | Reto del día, igual en todos los teléfonos (sale de un hash de la fecha), y cuántos lleva cumplidos. Rangos, misiones y medallas: `docs/v2/carrera.md`. |
| `amigos.js` | "Tu tabla con amigos": mejor puntaje y bajas de cada compañero de sala (máx. 20). |
| `compartir.js` | Tarjeta de resultado (imagen 720×900 en canvas) por la hoja de compartir del celular; si no se puede, texto por WhatsApp. |
| `post-partida.js` | Panel del fin: premio, reto con barra, tabla con amigos, Compartir; **Invitar a alguien** primero y en verde. Aviso del reto en el título (al tocarlo elige el escenario del reto). |
| `metricas.js` | Contadores locales: aperturas, llegadas por enlace, partidas, partidas en sala, invitaciones enviadas, compartidos, TTFS. |
| `index.js` | Conexión con el juego: envuelve `G.ui.fin`, mira el estado cada 250 ms, saluda en la sala con el id anónimo. |

### Premio por invitar: regla
- Cuenta solo la pareja anfitrión ↔ invitado: el anfitrión cuenta a cada invitado; el invitado, al anfitrión que lo invitó.
- Identidad: id anónimo de instalación (`cuenta.js` → `getPlayer().id`), enviado en la sala como `{t:'crec', v:1, id}`. Sin nombre, sin teléfono.
- La partida debe terminar y durar ≥ 90 s. Un amigo premia una sola vez. Máx. 3 premios por día y 30 en total.
- **Conexión con la prueba de 3 días (pendiente):** `prueba.js` debe sumar `diasExtraPrueba() × 24 h` a su duración y llamar `conectarPremio()` (ambos en `invitaciones.js`). Mientras no lo haga, la interfaz **no promete días**: muestra "¡Ana jugó contigo por tu enlace! Tu insignia de reclutador: bronce" y el botón dice "Invitar a alguien". Los días se acumulan igual. También se emite el evento `encierroz:recompensa` en `window`.
- Ojo: en Capacitor el almacenamiento del WebView no es el de Chrome; en la TWA sí es el mismo origen. El invitado que ganó el día en el navegador lo tendrá en la app solo con la TWA (o con cuenta en servidor).
- **Límite honesto:** borrando datos se puede repetir. Antes de que el premio valga dinero hay que validarlo en un servidor: id firmado por instalación (Play Integrity en la app), registro de la partida en el servidor de salas y tope por cuenta de Google.

### Reto diario
Tipos (con peso): eliminar N con pistola en un escenario (4), eliminar N en un escenario (2), llegar a la oleada N (2), jugar una partida con un amigo (1, empuja a invitar). Solo pide armas y lugares que siguen gratis después de la prueba. El progreso suma entre partidas del día; los cumplidos se acumulan y no se pierden por faltar. Las bajas se atribuyen al arma en la mano en ese momento (una granada cuenta para el arma en la mano: aceptable).

### Compartir
- Texto: "Hice 2450 puntos en Apagón (Solo) en Encierro Z. ¿Me superas? Juega desde el celular, sin instalar: …/?ref=tarjeta".
- La foto de la cámara **nunca** va por defecto. Solo con "Incluir foto de la jugada" marcado, con aviso: "La foto muestra tu casa. Revisa que no salgan personas, papeles ni la dirección." Se toma en el momento de compartir (cámara + lo dibujado del juego encima) y no se guarda.

## 2. Play Store

### ASO (palabras clave)
- **Título (máx. 30):** "Encierro Z: Zombis en tu casa" (29).
- **Descripción corta (máx. 80):** "Zombis en tu casa con la cámara. Apunta moviendo el celular. Juega con amigos." (78)
- **ES:** zombis, juego de zombis, realidad aumentada, AR, disparos, shooter, FPS, cámara, terror, supervivencia, cooperativo, multijugador, jugar con amigos, sin internet (solo si aplica), juego de miedo, apocalipsis zombi.
- **EN:** zombie, zombie shooter, AR game, augmented reality, FPS, camera game, horror, survival, co-op, multiplayer, play with friends.
- Repetir las 3–4 principales en la descripción larga (Play indexa el texto), sin relleno. Ficha en español (es-419) e inglés (en-US) desde el inicio.
- Categoría: Acción. Clasificación: completar el cuestionario IARC con honestidad (violencia fantástica con sangre estilizada; meta 16+, ver concepto).

### Video corto (15–30 s, vertical, grabado en una casa real)
1. 0–3 s: puerta del cuarto entreabierta, un zombi asoma (gancho sin texto).
2. 3–10 s: la persona gira con el celular como un arma, dispara, cae el zombi.
3. 10–18 s: llega un amigo por WhatsApp ("entra sin instalar"), juegan juntos.
4. 18–25 s: tarjeta del resultado y "Descárgalo gratis · 3 días con todo".
Grabar la pantalla real del juego (no animaciones falsas: Play las rechaza en el video de la ficha). Versión para TikTok/Reels con el mismo material.

### Prueba cerrada: 12 testers rápido
Cuentas personales nuevas de Play Console deben tener **12 testers durante 14 días seguidos** en una prueba cerrada antes de producción.
- Fuente 1: los primeros 12 que jueguen por el enlace de WhatsApp (el enlace ya funciona en el navegador). Al final de la partida, a quienes llegan por enlace: "¿Quieres probar la app antes que nadie?" → formulario con su correo de Google (solo si aceptan).
- Fuente 2: familia, amigos, compañeros de la universidad; un grupo de WhatsApp "Probadores Encierro Z" para avisos.
- Usar un **Grupo de Google** como lista de testers (agregar correos sin tocar Play Console cada vez) y pedir 15–20 para que nunca bajen de 12.
- Pedirles abrir el juego al menos 3 veces en esos 14 días (el reto diario sirve para eso) y dejar comentarios privados en Play.

### Referidos por enlace
- Hoy: el enlace de la sala (`/?sala=CODIGO`) y el de la tarjeta (`/?ref=tarjeta`). En la app, el botón de WhatsApp manda a jugar en el navegador; al terminar, el invitado ve "Descargar la app".
- Siguiente paso: Play Install Referrer (gratis) para saber qué instalaciones vienen de una sala, pasando `referrer=sala_CODIGO` en el enlace a Play.

### Pedir reseña (Google Play In-App Review API)
- Solo en la app, nunca en el navegador ni durante la partida.
- Momento: en la pantalla de fin **después de una victoria o un récord**, a partir de la 3.ª partida y del 2.º día de uso; como máximo una vez cada 30 días (Google además limita cuántas veces se muestra).
- Nunca preguntar antes "¿te gusta?" para filtrar (Google lo prohíbe) ni premiar la reseña.
- Implementación: plugin de Capacitor para In-App Review (o la API desde la TWA vía app nativa) — pendiente.

## 3. Métricas a vigilar

| Métrica | Meta inicial | Cómo |
|---|---|---|
| Retención D1 / D7 | ≥ 35 % / ≥ 12 % | Play Console (estadísticas) + analítica |
| Tiempo al primer disparo (mediana) | ≤ 10 s por enlace; ≤ 15 s solo | `sv.crec.metricas.v1.ttfs` (hoy local) |
| Tasa de invitación | ≥ 20 % de jugadores invita en su 1.ª sesión | `invitaciones / aperturas` |
| Conversión del invitado | ≥ 50 % de los que abren el enlace llegan a jugar | `partidasSala` del invitado / `porEnlace` |
| Sesiones sin fallos (crash-free) | ≥ 99,5 % | Android vitals en Play Console |
| ANR | < 0,47 % (umbral de Google) | Android vitals |
| Permiso de cámara aceptado | ≥ 70 % | agregar contador al aceptar/negar |
| Reto diario cumplido | ≥ 25 % de usuarios activos | `sv.crec.reto.v1` |

Hoy todo queda solo en el teléfono. Para verlo agregado hace falta una analítica (p. ej. Firebase Analytics en la app) con aviso de privacidad y sin enviar imágenes ni nombres; decisión de Brian.

## 4. Qué necesita un servidor o un celular real
- Premio por invitar con valor real (anti-abuso): servidor.
- Conectar los días extra con `prueba.js`: una línea en la prueba (ver arriba).
- Métricas agregadas: analítica.
- Compartir con imagen, permisos y TTFS: probar en Android Chrome, la app y iPhone.
- Install Referrer e In-App Review: código nativo en la app.

Pruebas: `node tests/crecimiento/reto.mjs`, `invitaciones.mjs`, `compartir.mjs`, `permisos.mjs`, `fin.mjs`.
