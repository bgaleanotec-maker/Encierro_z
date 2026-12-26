# Servidor propio de las salas de Encierro Z

**No está desplegado.** Es un programa pequeño para Cloudflare Workers (plan gratuito). Hace esto:

1. **El puente** (`/puente`). Cuando dos celulares no logran unirse directo, la partida pasa por aquí con un WebSocket al puerto 443, el
   mismo camino de cualquier página web. **No usa claves ni secretos.** También sirve para encontrar la sala si PeerJS se cae.
2. **Opcional, apagado:** claves temporales de un relevo TURN de Cloudflare (`/relevo`), para bajar la demora de quien no va directo.
3. **Opcional, sin usar:** presentar a los celulares en vez de PeerJS (`/peerjs`).

No guarda nada: ni mensajes, ni nombres, ni direcciones.

## Por qué hace falta
El relevo gratuito que trae PeerJS ya no existe: `eu-0.turn.peerjs.com` y `us-0.turn.peerjs.com` no tienen dirección en internet
(comprobado el 26 dic 2026 en `dns.google/resolve`, tipos A y AAAA; `0.peerjs.com`, el de las salas, sí contesta). Sin puente, dos
celulares en redes estrictas (datos móviles, wifi que aísla los aparatos) no se unen nunca.

## Cuánto aguanta gratis (precios de developers.cloudflare.com, leídos el 26 dic 2026)
Cloudflare cuenta 1 petición por cada 20 envíos **recibidos**; lo que el servidor manda no cuenta. Gratis: 100.000 peticiones y 13.000 GB-s al día.
Medido con `tests/net/puente.mjs`, todos disparando sin parar, partidas de 5 minutos, **solo las que no van directo**:

| Sala | Envíos por segundo | Peticiones por partida | Partidas al día gratis |
|---|---|---|---|
| 2 jugadores | 24 | ~360 | ~280 |
| 8 jugadores | 104 | ~1.560 | ~64 |

Al pasar el límite, el puente deja de responder hasta la medianoche UTC (7 p. m. en Colombia) y el juego sigue con la unión directa. Con el plan
de pago (mínimo 5 USD al mes): 1 millón de peticiones y 400.000 GB-s al mes incluidos; después 0,15 USD por millón de peticiones y 12,50 USD por
millón de GB-s. Cada partida extra de 5 minutos cuesta menos de 0,001 USD.

## Encenderlo (el dueño, con su cuenta, desde el navegador)
1. En dash.cloudflare.com: **Workers & Pages → Create application → GitHub**.
2. GitHub pregunta a qué repositorios dar permiso: **Only select repositories → Encierro_z**. Ningún otro.
3. Elegir `Encierro_z`. Nombre: `encierro-z-salas` (igual al de `wrangler.toml`). **Root directory:** `servidor-salas`. **Save and Deploy**.
4. Copiar la dirección que termina en `workers.dev`. No es secreta.
5. En `www/js/config.js`: `servidor: "https://encierro-z-salas.SU-CUENTA.workers.dev"`. Se apaga dejándolo vacío.

La app instalada antes de este cambio no conoce el puente: contra ella solo sirve la unión directa.

**Relevo TURN, si algún día se quiere:** Realtime → TURN Server → crear clave, y en el Worker, Settings → Variables and Secrets, dos de tipo
Secret: `TURN_ID` y `TURN_CLAVE`. Nunca en un archivo, un chat ni una captura. 1.000 GB gratis al mes; después 0,05 USD por GB.

## Probar
En esta máquina, con el mismo motor de Cloudflare: `tests/net/puente.mjs` y `tests/net/salas-navegador.mjs` (dos navegadores, partida completa con el
camino directo bloqueado). Ya desplegado: el botón «¿Por qué no conecta?» del juego.

## Abuso
Solo atiende al sitio y a la app (`ORIGENES`), con tope de mensajes por jugador y 16 invitados por sala. Un programa hecho a mano puede falsear el
origen: si el consumo sube sin razón en el panel de Cloudflare, se cambia el nombre del Worker y la dirección en el juego.
