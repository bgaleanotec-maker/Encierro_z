# Encierro Z 2 — revisión de usabilidad (heurísticas de Nielsen)

Recorrido hecho sobre el código (rama `v2`, 22 dic 2026): título, tutorial, ajustes, calibración del piso, permisos, sala (crear / unirse por enlace), HUD, pausa, fin de partida y avisos de la app/tienda. Falta repetirlo en celulares reales (ver al final).

Severidad: 0 no es problema · 1 cosmético · 2 menor · 3 mayor (arreglar antes de la prueba cerrada) · 4 catástrofe (bloquea el uso o la descarga).

## Meta principal: tiempo hasta el primer disparo (TTFS)

**Meta: ≤ 10 s desde que el invitado abre el enlace de WhatsApp hasta su primer disparo** (con el anfitrión ya en la sala), sin registro ni instalación. Para quien juega solo por primera vez: ≤ 15 s desde "Jugar solo".

Presupuesto para el invitado (4G, Android de gama baja):

| Paso | Toques | Tiempo |
|---|---|---|
| Carga de la página (hoy: ~680 KB de JS en módulos sin empaquetar, ~210 KB con gzip, + PeerJS 88 KB) | 0 | ≤ 3 s |
| "Te invitaron a jugar": nombre opcional + **Entrar** | 1 | ≤ 2 s |
| Tarjeta previa de cámara (**Activar cámara**) + permiso del sistema (**Permitir**) — en paralelo con la conexión a la sala | 2 | ≤ 3 s |
| El anfitrión toca Empezar → primer zombi visible → primer disparo | 1 | ≤ 2 s |

Se mide solo en el teléfono: `localStorage['sv.crec.metricas.v1'].ttfs` (últimos 10, en ms desde que abrió la página, con `enlace: true` si llegó por invitación). Mediana con `medianaTtfs()` en `www/js/crecimiento/metricas.js`.

## Los 10 problemas principales

| # | Heurística | Dónde | Problema | Sev. | Estado |
|---|---|---|---|---|---|
| 1 | Visibilidad del estado / control del usuario | Jugar solo, Entrar a una sala | El permiso de cámara del sistema aparecía sin explicación. En Android una negación sin contexto suele ser definitiva: el juego pierde su gracia (tu casa como escenario). | 4 | **Arreglado**: tarjeta previa "Tu cuarto será el escenario — Usamos la cámara solo en tu celular para ver tu cuarto; nada se graba ni se envía", con **Activar cámara** / **Jugar sin cámara**. Solo aparece si el permiso está sin decidir; si ya está concedido va directo. En "Noche de niebla" (sin cámara) ya no se pide la cámara. En iPhone sin cámara se explica el permiso de movimiento. |
| 2 | Ayudar a reconocer y recuperarse de errores | Cámara negada u ocupada | Solo salía un aviso de 4 s ("jugarás en un lugar oscuro… desde los ajustes") sin pasos ni forma de reintentar. | 3 | **Arreglado**: tarjeta "La cámara está bloqueada" con la ruta exacta (Chrome: candado › Permisos › Cámara › Permitir; app: Ajustes › Aplicaciones › Encierro Z › Permisos › Cámara) y **Reintentar** / **Seguir sin cámara**. Mensajes propios para cámara ocupada por otra app, celular sin cámara y página sin https. Si una partida sola arrancó debajo de la tarjeta, se pausa hasta responder. |
| 3 | Ayuda y documentación | Invitado que entra por enlace | El invitado nunca ve el tutorial (la partida la empieza el anfitrión): no sabe que se apunta moviendo el celular. | 3 | **Arreglado**: pista en el HUD al empezar su primera partida ("Mueve el celular para apuntar · tu pulgar en DISPARAR"). |
| 4 | Estética y diseño minimalista | Tutorial | Tres tarjetas con textos largos antes del primer disparo (contra la meta de TTFS). | 2 | **Arreglado en parte**: textos más cortos y directos. Pendiente (recomendado): cambiar las tarjetas por indicaciones dentro de la partida y dejar las tarjetas en Ajustes › "Cómo se juega" (las pruebas `solo.mjs` y `rotacion.mjs` esperan 3 tarjetas: cambiarlas a la vez). |
| 5 | Flexibilidad y eficiencia | Antes de la primera partida sola | Se ofrece "Calibrar piso" en la primera partida: un paso más antes de disparar. | 2 | Recomendado (dueño: `escenarios-ui.js`): ofrecer la calibración desde la 2.ª partida o tras la primera oleada. |
| 6 | Correspondencia con el mundo real | Mensaje de WhatsApp sin nombre | "Tu pareja te reta…": en Colombia "pareja" es pareja sentimental. | 2 | **Arreglado**: "Un amigo te reta…" / "A friend". (Queda el texto de respaldo de `net.js`, que solo se usa si no llega texto traducido.) |
| 7 | Visibilidad del estado | Sala del anfitrión | "Esperando a que entren tus amigos…" no decía qué hacer. | 1 | **Arreglado**: "…Envíales el enlace por WhatsApp." |
| 8 | Prevención de errores | Pausa › Salir al menú | Sale sin confirmar y se pierde la partida (y en sala, saca a todos si eres anfitrión). | 2 | Recomendado (dueño: pantallas de pausa): confirmar solo si la partida lleva > 30 s o hay sala ("¿Salir? Se pierde esta partida"). |
| 9 | Reconocer antes que recordar | Fin de partida | Tras perder, "Otra vez" dominaba y "Invitar" era secundario; nada recordaba el reto ni el progreso. | 2 | **Arreglado**: en solo, **Invitar a alguien** va primero (verde WhatsApp), "Otra vez" segundo; en sala, "Volver a la sala" manda. Panel con el reto del día y su barra, racha, tabla con amigos y "Compartir resultado". |
| 10 | Estética y diseño minimalista | HUD en vertical | 7 controles en pantalla (apuntar, vendar, botiquín, recargar, granada, bengala, disparar) más la barra de armas en un celular de 5,5". Riesgo de toques falsos y de tapar la mira. | 2 | Recomendado (dueños: HUD/combate): esconder vendar/botiquín hasta que haya herida o falte vida; granada y bengala en un solo botón de "equipo". Probar con 5 personas que nunca jugaron. |

Carga (sev. 2, recomendado): empaquetar y minificar `www/js` (p. ej. esbuild, un solo archivo) y servir con gzip/brotli y caché larga; decenas de módulos sueltos cuestan idas y vueltas en 3G/4G. Los módulos de crecimiento suman ~49 KB sin comprimir.

Otros hallazgos menores (sev. 1): el título muestra "Cargando…" hasta que corre el JS (aceptable); la descripción de la página no hablaba de zombis ni de WhatsApp (**arreglado** en `index.html`); el aviso de "Más armas en la app" en el título del navegador compite con los dos botones principales (dueño: título/tienda).

## Permisos: especificación

- **Cuándo:** justo al tocar "Jugar solo", "Entrar" (invitado) o "Crear sala" (anfitrión: se resuelve mientras espera a sus amigos, así no tapa una partida que ya corre para todos), nunca al abrir la página.
- **Tarjeta previa** solo si el permiso está *sin decidir* (`navigator.permissions` → `prompt`, o desconocido la primera vez en la sesión). Si está concedido, no hay pantalla extra. Si está bloqueado, se salta directo a la tarjeta de bloqueo (el sistema ya no preguntará).
- **Texto:** "Usamos la cámara solo en tu celular para ver tu cuarto; nada se graba ni se envía." Nota: "El movimiento del celular sirve para apuntar. Puedes jugar sin cámara, con fondo oscuro."
- **Negación:** el juego sigue siempre (fondo oscuro; si el jugador no había elegido escenario, el de por defecto pasa a Noche de niebla). En la sesión no se vuelve a insistir; en la siguiente sesión se vuelve a explicar.
- **iPhone:** el permiso de movimiento se pide dentro del mismo toque de "Activar cámara".
- Código: `www/js/crecimiento/permisos.js` (decisión pura `decidir()` y textos de error `claveError()`), llamado desde `prepararSensores()` en `screens.js`.

## Qué falta probar en celulares reales

1. Android Chrome (gama baja, p. ej. 2–3 GB de RAM): TTFS por enlace con 4G real; que la tarjeta previa se vea antes del diálogo del sistema; negar → tarjeta de bloqueo → permitir en el candado → Reintentar funciona sin recargar.
2. App (Capacitor/TWA): que `navigator.permissions.query({name:'camera'})` responda en el WebView; si no, igual cae en "desconocido" y explica una vez por sesión.
3. iPhone Safari: permiso de movimiento dentro del toque.
4. Compartir: hoja nativa con imagen (Android Chrome soporta archivos); WhatsApp como respaldo en navegadores sin `navigator.share`.
5. Prueba de 5 usuarios nuevos (Nielsen): darles solo el enlace de WhatsApp y cronometrar hasta el primer disparo; anotar dónde dudan.
