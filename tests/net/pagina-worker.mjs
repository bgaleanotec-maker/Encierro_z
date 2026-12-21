// Una "página" aislada: worker de Node (transporte local, comparte BroadcastChannel) o proceso hijo
// (PeerJS: el addon nativo de WebRTC no funciona en workers). Shims mínimos de navegador + net.js real.
import { parentPort, workerData as wd } from 'node:worker_threads';
const workerData = wd || JSON.parse(process.env.PAGINA_DATOS);
const canal = parentPort || { on: (e, f) => process.on(e, f), postMessage: (m) => process.send(m) };
import { readFileSync } from 'node:fs';

process.removeAllListeners('warning'); // avisos de detección de módulo ESM en www/
const et = new EventTarget();
globalThis.window = globalThis;
globalThis.addEventListener = et.addEventListener.bind(et);
globalThis.dispatchEvent = et.dispatchEvent.bind(et);
globalThis.location = new URL(workerData.url);

if (workerData.peer) {
  // WebRTC para Node (solo pruebas) y PeerJS ya cargado, como si el <script> hubiera corrido.
  const { createRequire } = await import('node:module');
  const require = createRequire(workerData.polyfillFrom);
  Object.assign(globalThis, require('node-datachannel/polyfill'));
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' } });
  (0, eval)(readFileSync(new URL('../../www/vendor/peerjs.min.js', import.meta.url), 'utf8'));
}
globalThis.net = await import(workerData.netUrl);
(0, eval)(readFileSync(new URL('./ayudante-pagina.js', import.meta.url), 'utf8'));

canal.on('message', async ({ id, fn, args }) => {
  try { canal.postMessage({ id, ok: true, v: await T[fn](...args) }); }
  catch (e) { canal.postMessage({ id, ok: false, err: String(e && e.stack || e) }); }
});
canal.postMessage({ listo: true });
