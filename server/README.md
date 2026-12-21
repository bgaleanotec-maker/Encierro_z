# Servidor de señalización (opcional, NO desplegado)

Hoy el juego usa el servidor público gratuito de PeerJS (`CONFIG.peer: null`).
Esta carpeta deja listo un servidor propio para cuando haya más tráfico. **No está desplegado en ningún lado.**

## Qué hace
Solo presenta a cada invitado con el anfitrión (intercambio de datos WebRTC; salas de hasta 8 en estrella). La partida no pasa por aquí: va directo entre cada invitado y el anfitrión.
No guarda nada en disco. Ve la IP de cada jugador y el id aleatorio de la sala.

## Probar en local
```bash
cd server
npm install
npm start            # escucha en http://localhost:9000/
# si la máquina no tiene IPv6: HOST=127.0.0.1 npm start
```
Y en `www/js/config.js` (o en `marca.json` si el generador lo soporta):
```js
peer: { host: 'localhost', port: 9000, path: '/', secure: false, key: 'peerjs' }
```

## Correrlo barato más adelante
Cualquier hosting de Node con HTTPS y WebSockets sirve (Render plan gratis, Fly.io, Railway, una VM pequeña).
Ejemplo como servicio web nuevo:
- Directorio raíz: `server`
- Build: `npm install` · Start: `npm start`
- Variables: `PEER_KEY` (una palabra propia), `ALLOWED_ORIGIN` (`https://tu-dominio`; en la app Android el origen es `https://localhost`, así que deja `*` o maneja ambos).

Ojo: en planes gratis el servicio se duerme; el primer ingreso puede tardar ~30 s en despertarlo.
No toques servicios existentes: crea uno nuevo y solo con autorización del dueño.

Luego apunta el juego a él:
```js
peer: {
  host: 'senal.tu-dominio.com', port: 443, path: '/', secure: true, key: 'tu-clave',
  // Opcional: TURN propio para redes móviles difíciles (CGNAT)
  iceServers: [{ urls: 'turn:turn.tu-dominio.com:3478', username: 'usuario', credential: 'clave' }]
}
```
