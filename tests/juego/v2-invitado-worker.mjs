// Un jugador (navegador simulado) para tests/juego/v2-invitado.mjs. Cada worker carga el juego con su
// propia dirección (web pública, localhost o app) y corre lo que el hilo principal le pida.
import { parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';
import { instalar, el, errores } from './dom.mjs';

const base = new URL('../../www', import.meta.url).pathname;
instalar({
  W: workerData.W || 411, H: workerData.H || 914, url: workerData.url, nativo: !!workerData.nativo,
  storage: Object.assign({ 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }), 'sv.idioma.v1': 'es' }, workerData.storage || {}),
});
if (workerData.referrer) globalThis.document.referrer = workerData.referrer;
process.on('unhandledRejection', (e) => errores.push(String(e && e.stack || e)));

// Cámara simulada: getUserMedia responde según cam.respuesta ('ok' o el nombre del error).
const cam = { respuesta: workerData.camara || 'ok', pedidas: 0, paradas: 0, pistas: [], demora: 0 };
if (workerData.camara) {
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: Object.assign({}, globalThis.navigator, {
    mediaDevices: { getUserMedia: async () => {
      cam.pedidas++;
      if (cam.demora) await new Promise((r) => setTimeout(r, cam.demora));
      if (cam.respuesta !== 'ok') { const e = new Error('x'); e.name = cam.respuesta; throw e; }
      const oy = {};
      const pista = { addEventListener(t, f) { (oy[t] = oy[t] || []).push(f); }, stop() { cam.paradas++; }, terminar() { (oy.ended || []).forEach((f) => f()); } };
      cam.pistas.push(pista);
      return { getVideoTracks: () => [pista], getTracks: () => [pista] };
    } },
  }) });
  el('cam').play = async () => {};
}

await import(pathToFileURL(base + '/js/main.js').href);
const J = globalThis.__juego;
const { G } = J;
// Dibujo apagado (más rápido): las pruebas miran estado y pantallas.
const grad = { addColorStop() {} };
G.ctx = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') ? () => grad : k === 'measureText' ? () => ({ width: 10 }) : (k === 'getTransform' ? () => ({ a: 1 }) : () => {}), set: () => true });
let corriendo = true;
setInterval(() => { if (corriendo) for (let i = 0; i < 4; i++) J.paso(1 / 60); }, 16);

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const imp = (p) => import(pathToFileURL(base + '/js/' + p).href);
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const visible = (id) => !el(id).hidden;
const ctx = { el, G, J, imp, espera, errores, cam, visible, base, detener: (v) => { corriendo = !v; },
  // congela el hilo (como un celular que Android congela durante una llamada)
  congelar: (ms) => { const t = Date.now(); while (Date.now() - t < ms) { /* bloqueado */ } } };

parentPort.on('message', async (m) => {
  let r;
  try { r = await new AsyncFunction('c', m.js)(ctx); } catch (e) { r = { error: String(e && e.stack || e) }; }
  parentPort.postMessage({ id: m.id, r });
});
parentPort.postMessage({ listo: true });
