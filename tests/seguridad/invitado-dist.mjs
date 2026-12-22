// Ayudante de jugar-dist.mjs: invitado con el código fuente (www/) que entra a una sala del juego construido.
import { workerData, parentPort } from 'node:worker_threads';
globalThis.location = new URL('http://localhost:8080/?net=local');
const net = await import(new URL('../../www/js/net.js', import.meta.url).href);
try {
  const s = await net.joinRoom(workerData.codigo, { name: 'Beto' });
  parentPort.postMessage('dentro:' + s.players().filter((p) => p.isHost).map((p) => p.name).join());
  setInterval(() => {}, 1000);
} catch (e) { parentPort.postMessage('error:' + (e.code || e.message)); }
