// Servidor propio de señalización PeerJS. Opcional y NO desplegado.
// Solo presenta a los celulares; la partida viaja directo entre cada invitado y el anfitrión (WebRTC).
// Variables: PORT (9000), HOST (todas las interfaces), PEER_PATH (/), PEER_KEY (peerjs), ALLOWED_ORIGIN (*).
const { PeerServer } = require('peer');

const port = Number(process.env.PORT) || 9000;
const host = process.env.HOST || undefined;
const path = process.env.PEER_PATH || '/';
const key = process.env.PEER_KEY || 'peerjs';

const server = PeerServer({
  port,
  host,
  path,
  key,
  proxied: true,            // detrás del proxy HTTPS del hosting
  allow_discovery: false,   // nadie puede listar las salas abiertas
  alive_timeout: 60000,
  concurrent_limit: 5000,
  corsOptions: { origin: process.env.ALLOWED_ORIGIN || '*' }
}, () => console.log(`Señalización PeerJS en ${host || '*'}:${port}${path} (key=${key})`));

server.on('error', (e) => console.error('Error de señalización:', e.message));
