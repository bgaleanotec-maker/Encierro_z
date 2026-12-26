# Servidor de salas y relevo de Encierro Z

**No está desplegado.** Es un programa pequeño para Cloudflare Workers (plan gratuito) que hace dos cosas:

1. **Entrega claves temporales del relevo** (`/relevo`). El relevo (TURN) es el puente que usan dos celulares cuando sus redes no
   los dejan unirse directamente. La clave de verdad vive aquí como secreto; al juego solo le llega una que vence en 6 horas.
2. **Presenta a los celulares** (`/peerjs`), en lugar del servidor público de PeerJS. Es opcional: el puente funciona sin esto.

## Por qué hace falta
El relevo gratuito que trae PeerJS ya no existe: `eu-0.turn.peerjs.com` y `us-0.turn.peerjs.com` no tienen dirección en internet
(comprobado el 26 dic 2026 con `https://dns.google/resolve?name=eu-0.turn.peerjs.com&type=A` y `type=AAAA`: sin respuesta; `0.peerjs.com`,
el de las salas, sí contesta). Sin relevo, dos celulares en redes estrictas no se unen nunca.

## Costo (leído el 26 dic 2026 en developers.cloudflare.com)
- Relevo: 1.000 GB gratis al mes; después, 0,05 USD por GB. Solo pasa por él quien no logra unirse directo.
- Workers gratis: 100.000 peticiones al día.

## Encenderlo (lo hace el dueño, con su cuenta)
1. Crear una cuenta en dash.cloudflare.com.
2. **Realtime → TURN Server → crear una clave.** Guardar el ID y el secreto: el secreto se muestra una sola vez.
3. **Workers & Pages → Create application → GitHub →** repositorio `Encierro_z`. **Root directory:** `servidor-salas`. Nombre del Worker:
   `encierro-z-salas` (tiene que ser igual al de `wrangler.toml`). **Save and Deploy.**
4. En ese Worker, **Settings → Variables and Secrets**, dos de tipo **Secret**: `TURN_ID` y `TURN_CLAVE`.
   Nunca en un archivo del proyecto, en un chat ni en una captura.
5. Pasar la dirección del Worker (termina en `workers.dev`), que no es secreta. En `www/js/config.js`:
   ```js
   relevo: "https://encierro-z-salas.SU-CUENTA.workers.dev/relevo"
   ```
   Y, si también se quiere dejar de depender de PeerJS para las salas:
   ```js
   peer: { host: "encierro-z-salas.SU-CUENTA.workers.dev", port: 443, path: "/", secure: true }
   ```
   Ojo con `peer`: quien tenga la app vieja seguiría buscando las salas en PeerJS y no se encontraría con la web nueva. Cambiarlo solo al
   publicar una app nueva. `relevo` no tiene ese problema.

Se apaga dejando `relevo: ""`.

## Probar
`tests/net/salas-navegador.mjs` lo corre en esta máquina con el mismo motor de Cloudflare y dos navegadores. El relevo de verdad solo se
puede probar con la cuenta: `tools/visor/relevo.html?u=<turn:…>&n=<usuario>&c=<clave temporal>` o el botón «¿Por qué no conecta?» del juego.

## Límites y abuso
Solo atiende al sitio y a la app (`ORIGENES`), y 20 claves por minuto por celular. Un programa hecho a mano puede falsear el origen:
si el consumo sube sin razón en el panel de Cloudflare, se borra la clave del relevo y se crea otra.
