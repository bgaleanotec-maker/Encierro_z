# Multijugador (2 a 8 jugadores)

## Cómo funciona
1. El anfitrión crea una sala con un código de 5 letras (ej. `K7QXM`).
2. Comparte el enlace por WhatsApp (`https://wa.me/?text=...`). El enlace es `CONFIG.webUrl/?sala=CODIGO`.
3. Cada amigo lo abre en el navegador del celular, sin instalar nada, y entra a la sala.
4. **Topología en estrella:** cada invitado se conecta directo (WebRTC) solo con el anfitrión, y el anfitrión reenvía
   los mensajes a los demás. Si el anfitrión se va, la partida termina para todos. Si un invitado quiere su propia partida, descarga la app.

Código: `www/js/net.js`. Usa PeerJS (`www/vendor/peerjs.min.js`, licencia MIT), que se carga solo cuando hace falta.

- Máximo 8 jugadores (anfitrión + 7). `createRoom({name, max})` acepta de 2 a 8; por defecto `CONFIG.maxJugadores` o 8.
  El que sobra ve "La sala está llena (máximo 8)." (código `sala-llena`).
- `session.setLocked(true)` (anfitrión) cierra la sala al empezar la partida: quien llegue ve "La partida ya empezó."
  (código `partida-empezada`). `setLocked(false)` la vuelve a abrir.
- Carga del anfitrión: con 8 jugadores a ~10 mensajes/s cada uno, recibe ~70 msg/s y reenvía ~490 entregas/s
  (cada mensaje a 6 invitados). Los mensajes viajan como texto JSON y se serializan una sola vez por difusión.
  Mantén los mensajes pequeños (estado resumido, no el mundo completo).
- Si la sala no existe o el anfitrión se fue: "No encontramos esa sala. Pide un enlace nuevo.", tras buscarla 2 minutos (ver "Qué falla").
- Cada 3 s los celulares se avisan que siguen ahí. A los 4 s sin noticias del anfitrión el invitado ve "Reconectando con el
  anfitrión…"; a los 20 s sin noticias, ese jugador salió (`peer-leave`; si es el anfitrión, `host-left`).
  Quien sale con el botón o cierra la página se despide y sale al instante.

## Reconexión (wifi a datos, un corte corto)
- El invitado abre un canal nuevo si el actual se cierra o si lleva 6 s callado, y vuelve a la **misma sala con su mismo id**,
  aunque la partida ya haya empezado. Sigue intentando hasta completar los 20 s.
- Para volver usa una llave aleatoria de 128 bits que solo conocen él y el anfitrión (`tk`). Con otra llave: "La partida ya empezó.".
- Lo que se perdió en el corte se reenvía en orden y una sola vez. Lo que ya no sirve (posiciones, estados, impactos, avisos) no
  se reenvía: volver no cuesta la vida por disparos viejos. El juego y los modos no se enteran.
- Si el canal se cerró sin despedida, el anfitrión guarda el puesto 9 s. En la sala de espera llena, ese puesto se cede a quien llega.
- **Recargar la página** en Guerra a distancia (todos contra todos o equipos): vuelve sola a su puesto. Pasa cuando el celular
  económico cierra la pestaña al cambiar a WhatsApp. El anfitrión guarda el puesto 25 s desde la última señal; la llave queda en
  `sessionStorage` (solo esa pestaña) y el anfitrión le manda el reloj, las bajas, las caídas, las vidas y la vida que tenía.
  Recargar no cura, no repone munición ni protege, y vale hasta 4 veces por partida. Al volver queda en pausa: hace falta un
  toque en Seguir para el sonido y la cámara. En "mismo cuarto" y en Zombis sigue como antes ("La partida ya empezó.").
- Con el canal atascado (señal floja) se saltan las posiciones viejas en vez de encolarlas. Caer, reaparecer y cambiar de vidas
  nunca se saltan.

## Guerra a distancia: qué se ve
- Los tiros del rival suenan desde donde está, dejan una trazadora y, si pasan a menos de 1,4 m, silban y una marca ámbar en la
  mira dice de dónde vienen (la roja es de daño). `www/js/modos/duelo.js`.
- Quien recibe un impacto contesta la vida que le quedó (`hr`): la barra del rival muestra la de verdad.
- Al caer: con qué, cuánto le quedaba y cuánto le quitaste. Racha, doble baja y venganza en el aviso.
- La baja que decide deja 1,3 s antes del resultado. Si los dos se dieron a la vez, cuentan las dos: puede haber empate.
- Revancha con un toque: empieza sola cuando la pidieron todos; el marcador de la serie lo lleva el anfitrión (`vfin.serie`).
- Cada partida lleva un número (`pt`) en sus mensajes: lo que llega tarde de la anterior se ignora. Antes, una pose atrasada dejaba
  eliminado al rival desde el primer segundo de la revancha y la partida no terminaba.
- Todo es compatible con la versión anterior (`PROTOCOLO` sigue en 1): lo que el otro no conoce, no lo ve.

## Versiones distintas
`PROTOCOLO` (en `net.js`, hoy 1) viaja en el saludo y la bienvenida; sin número cuenta como 1. Si no coinciden no se entra y cada
lado lee quién debe actualizar. **Súbelo solo si un cambio impide jugar con la versión anterior**, porque la web se actualiza sola
y la app no: al subirlo, las apps viejas y la web nueva dejan de jugar juntas.

## Qué se le cree a otro jugador
Solo el anfitrión empieza, cambia la sala, abre zonas y termina la partida. Los límites están donde se recibe cada mensaje:
- Red: solo texto de hasta 16 KB; 120 mensajes por segundo (ráfaga de 400); quien insiste sale de la sala. El remitente lo pone el anfitrión.
- Zombis: 25 bajas seguidas y luego 6 por segundo; vida y puntos dentro de rangos. Si todos los que siguen en pie llevan 60 s en
  pausa y hay caídos esperando, la partida termina.
- Guerra: cada quien avisa solo de su propia caída (una cada 3 s, y las vidas solo bajan); daño y cadencia máximos por arma;
  5 granadas seguidas y una más cada 2 s. Cada impacto gasta el tiempo entre tiros de su arma y se admiten hasta 21 s juntos (lo más que la
  red retiene mensajes): ningún golpe legítimo se descarta (`tests/guerra/topes.mjs`).
- No se puede evitar sin un servidor: que un navegador modificado no acepte el daño que recibe, o que apunte solo.

## Qué datos viajan
- **Entre cada invitado y el anfitrión (directo, cifrado por WebRTC):** el nombre del jugador y el estado del juego (posiciones, disparos, zombis).
- **Servidor de señalización (PeerJS):** solo presenta a cada invitado con el anfitrión. Ve la IP de cada uno y el id aleatorio de la sala (`com-encierroz-juego-K7QXM4TB`). No ve la partida.
- **Servidores STUN/TURN:** STUN (Google y Cloudflare) solo le dice a cada celular su IP pública. Si la red no permite conexión directa (algunas redes móviles) y hay servidor propio (`CONFIG.servidor`, hoy en Cloudflare), la partida pasa por él: cifrada en el camino, pero el servidor la retransmite. No la guarda.
- **La cámara nunca sale del celular.** El video se usa solo en el propio teléfono; no se envía a nadie.

## Qué falla y cómo se dice
Quien entra por un enlace **no se rinde a la primera**: busca la sala 2 minutos (`INSISTIR_MS`) y lee en qué va.

| Qué pasa | Qué ve | Código |
|---|---|---|
| El anfitrión está en WhatsApp: Android le congela el juego y le corta la línea | «Quien te invitó no está en el juego ahora…»; entra solo cuando vuelve | `sala-no-existe`, `anfitrion-ausente` |
| Las dos redes no se dejan unir y no hay relevo | «La sala existe, pero sus dos redes no se dejan unir…»; el anfitrión también se entera | `sin-ruta`, `amigo-sin-ruta` |
| No responde el servidor de salas | «No hay respuesta del servidor de salas…» | `sin-servidor` |

El anfitrión, al volver al juego o cambiar de red, vuelve a quedar a la vista: de una vez si la línea se cerró, y abriendo otra si estuvo
más de 8 s fuera (la línea pudo morir sin avisar; antes la sala quedaba perdida y la pantalla seguía diciendo «esperando»). Si Android
cerró el juego, al abrirlo antes de 10 minutos vuelve la misma sala con el mismo código (`Co.salaPendiente`).

**«¿Por qué no conecta?»** (`red-prueba.js`, o `?red=1` en la dirección) prueba el servidor de salas, la red y el relevo, y da un texto para
copiar o fotografiar, sin direcciones IP ni códigos.

## Servidores
- **Salas:** `CONFIG.peer: null` usa el público de PeerJS (0.peerjs.com). Funciona, pero sin garantía de servicio.
- **STUN** (cada celular aprende su dirección pública): Google y Cloudflare, gratis. Los dos ven la IP del jugador, igual que el de salas.
- **Puente:** `CONFIG.servidor` (vacío = no hay). A los 3,5 s sin unión directa se prueba también por el servidor propio, y gana el primero que abra.
  Al reconectar no se espera. En la lista de la sala cada quien ve «unión directa» o «unión por el servidor». `servidor-salas/README.md`.

## Cómo probar
- **Varias pestañas, sin internet:** abre `.../?net=local` en varias pestañas del mismo navegador. Usa BroadcastChannel en vez de PeerJS.
- **Pruebas automáticas (Node, sin navegador):**
  ```bash
  cd server && npm install && cd ../tests/net && npm install
  node test-node.mjs          # pareja, sala de 4 y de 8 (local + PeerJS real contra server/ en 127.0.0.1)
  node test-node.mjs --local  # solo el transporte local
  ```
- **En navegador (Chromium de Playwright):** `node tests/net/test-local.mjs` (requiere `npx playwright install chromium`).
- **Dos navegadores de verdad** (congela al anfitrión como Android, corta su línea y quita el camino): `tests/net/salas-navegador.mjs`.
- **Real, con dos celulares:** publica `www/` en HTTPS, crea la sala en un celular con datos móviles y únete desde otro en WiFi.
  Prueba también con la app Android (origen `https://localhost`) como anfitrión.

## Interfaz para el juego
`createRoom({name, max})` / `joinRoom(code, {name})` devuelven una sesión:

| Miembro | Qué hace |
|---|---|
| `code`, `isHost`, `myId`, `max` | Código de sala, si soy anfitrión, mi id estable en la sesión (`'host'` para el anfitrión, `'j1'`, `'j2'`… para invitados), máximo de jugadores. |
| `players()` | `[{id, name, isHost}]` de todos, incluido yo, en orden de llegada. |
| `send(obj)` | A todos los demás (un invitado lo manda al anfitrión y este lo reenvía con el remitente original). |
| `sendTo(id, obj)` | A un solo jugador (entre invitados pasa por el anfitrión). |
| `setLocked(bool)` | Solo anfitrión: rechaza o vuelve a aceptar ingresos. |
| `on(evento, fn)` / `off` / `close()` | Eventos y cierre. |

Eventos: `peer-join {id, name}`, `peer-leave {id, name}`, `message (obj, fromId)`, `error` (Error con `code`),
`host-silent {ms}` / `host-back {}` (solo invitados: el anfitrión calla o se está reconectando / volvió),
`host-left {id, name}` (solo invitados: el anfitrión se fue; antes llegan `peer-leave` de los demás y del anfitrión).
Al entrar, el invitado recibe un `peer-join` por cada jugador que ya estaba (incluido el anfitrión).
Los eventos que llegan antes de suscribirse se guardan y se entregan al suscribirse.

`whatsappUrl(code, playerName, text?)`: `text` opcional (traducido) con `{nombre}`, `{juego}` y `{link}`;
si no trae `{link}`, el enlace se agrega al final. Sin `text` usa el mensaje en español de siempre.

## Modos de juego (2 a 8 jugadores)
El anfitrión elige el modo al crear la sala (y lo puede cambiar en la sala de espera): `www/js/lobby.js`.
Cada jugador está en su propio lugar y ve su propia cámara; lo compartido es un mundo virtual.

| Modo | Archivo | Resumen |
|---|---|---|
| Liberar zonas | `www/js/modos/zonas.js` | Cooperativo. Zonas Casa → Calle → Mercado → Hospital → Estación. Cada zona pide un cupo de bajas del equipo: `round((6 + 4·(n−1)) · (0.6 + 0.4·jugadores))`. Cada quien pelea con sus zombis; el anfitrión cuenta y abre la siguiente zona (3 s de pausa). Quien cae vuelve cuando el equipo suma 5 bajas o al liberar la zona. Si caen todos, fin. Al liberar las 5: victoria. |
| Todos contra todos | `www/js/modos/versus.js` | Arena virtual de 13 m de radio; se sale en un círculo de 10 m mirando al centro; en el duelo de 2, a 12 m uno del otro (círculo de 6 m), con barriles y muros más cerca del centro. Gana el primero en 15 bajas o el que más tenga a los 5 min. Reaparición a los 3 s con 1,6 s de invulnerabilidad; en el duelo de 2 se pierde con el primer disparo. Las reglas del duelo se encienden en `REGLAS_DUELO` y las manda el anfitrión. |
| Equipos | `www/js/modos/versus.js` | Azul contra rojo, repartidos en orden de llegada (alternando). Sin fuego amigo. Gana el equipo que llegue a 25. |
| Mixto (opción) | | En los modos versus también salen zombis (en cada celular, atacan a ese jugador). |
| Guerra en el mismo cuarto | `www/js/modos/guerra-cuarto.js` | Personas reales juntas, sin avatares: QR de la sala, sincronizar en una marca, cono de impacto con confirmación del herido. Reglas todos/equipos, vidas, tiempo (3/5/10 min) y área. Ver `docs/v2/guerra-cuarto.md`. |

Los invitados que juegan desde el navegador tienen pistola y escopeta; rifle y magnum siguen pidiendo la app (`G.app`, `weapons.js`).

**Moverse de lado (versus):** botones ◀ ▶ propios del modo (mantener = caminar, toque corto = esquive), teclas A/D (Z/X esquive).
Para otros controles (p. ej. deslizar en `input.js`): `import { mover, esquivar } from './modos/versus.js'` — `mover(-1|0|1)`, `esquivar(-1|1)`.

### Mensajes de juego (dentro de `send`/`sendTo`)
- Sala: `{t:'sala', modo, mixto, max, listos}` (anfitrión) · `{t:'listo', v}` · `{t:'start', modo, mixto, wave, q | equipos, salidas, colores, limite, tiempo}` · `{t:'ping'}` (¡Ayuda!).
- Zonas: `{t:'state', hp, kills, score, alive, weapon}` (4/s) · `{t:'kill'}` · `{t:'down'}` · anfitrión: `{t:'zona', n, k, q}`, `{t:'zona-ok', n}`, `{t:'zona-start', n, q}`, `{t:'revive', id}`, `{t:'victoria'}` · `{t:'end'}`.
- Versus: `{t:'ps', x, z, a, p, hp, v, i, s}` (8/s; los avatares se interpolan) · `{t:'hit', d, h}` por `sendTo` al herido (decide quien dispara) ·
  `{t:'frag', by, v, k}` (lo manda quien muere; `k` evita contarlo dos veces) · anfitrión: `{t:'vfin', razon, tabla, eq}` (`eq`: bajas [azul, rojo], con las de quienes ya salieron).
- Cuarto: `ps` a 10/s con `h` (altura del celular), `e` (error m), `sc` (1 = en combate), `fu` ('g'|'a'), `ts` · `{t:'cs', k:'ventana'|'sinc'|'desinc'|'lugar'|'ya'}` (sincronizar y empezar) · `hit` lleva `b` (daño base) y `cf` (rayo: x, z, h, a, p, tol) para que el herido confirme.
- Si un invitado sale, desaparece de la lista y la partida sigue (en zonas, si queda uno solo, sigue con oleadas normales).
  Si el anfitrión sale, la partida termina para todos con el mensaje "El anfitrión salió. La partida terminó.".

Otras pruebas: `node tests/net/reconexion.mjs` y `node tests/net/mensajes.mjs` (PeerJS de mentira, sin internet) y
`node tests/net/sala-juego.mjs` (tres páginas: fin, vidas, pausas, listos y mensajes falsos).

En Guerra, quien cae reaparece a los 3 s aunque esté en pausa o con otra app encima: pausar no evita que lo eliminen (`node tests/guerra/evasion.mjs`).
Guerra a velocidad real, con un reloj distinto por celular: `node tests/guerra/partidas.mjs` (3 y 8 bots; con 2 o 4, pásalo como argumento), `casos.mjs`, `dano.mjs`,
`topes.mjs` y `cruces.mjs`. Contra el juego construido: `construido.mjs`.

Prueba: `node tests/juego/modos.mjs [zonas|todos|equipos]` (4 páginas en hilos sobre `?net=local`; capturas en `docs/capturas/modo-*.png`).
