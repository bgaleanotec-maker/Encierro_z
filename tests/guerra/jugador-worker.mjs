// Un jugador (celular simulado) para las pruebas de Guerra, a velocidad real: el reloj del juego avanza lo que
// avanza el reloj de verdad (los topes de cadencia y la partida miden tiempo real). Cada celular tiene su propio
// reloj (performance.now y Date.now corridos). Trae un bot que apunta, dispara, lanza granadas y se mueve.
import { parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';

const corrido = workerData.reloj || 0;
const pn = performance.now.bind(performance), dn = Date.now.bind(Date);
Object.defineProperty(performance, 'now', { value: () => pn() + corrido, configurable: true, writable: true });
Date.now = () => dn() + corrido;
// Mala red (workerData.red = { ms, varia, cada, traba }): el canal es ordenado y no pierde nada, como el de verdad; lo que
// en la calle es un paquete perdido, aquí es una traba: ese mensaje y los que siguen esperan 'traba' ms.
// 'red.corte' = ms de reloj hasta los que no sale ni entra nada (zona sin señal, sin que el canal se cierre).
const red = Object.assign({ ms: 0, varia: 0, cada: 0, traba: 0, corte: 0 }, workerData.red || {});
if (workerData.red) {
  const enviar = BroadcastChannel.prototype.postMessage, turno = new WeakMap();
  BroadcastChannel.prototype.postMessage = function (m) {
    const a = pn(); let n = Math.max(a, red.corte) + red.ms + Math.random() * red.varia;
    if (red.cada && Math.random() < 1 / red.cada) n += red.traba * (0.4 + Math.random() * 0.6);
    n = Math.max(n, turno.get(this) || 0); turno.set(this, n);
    setTimeout(() => { try { enviar.call(this, m); } catch (e) { /* canal ya cerrado */ } }, n - a);
  };
}
const { instalar, el, errores } = await import('../juego/dom.mjs');

const base = new URL('../../www', import.meta.url).pathname;
instalar({ W: 411, H: 914, url: workerData.url, nativo: !!workerData.nativo, sesion: workerData.sesion,
  storage: Object.assign({ 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }), 'sv.idioma.v1': 'es' }, workerData.storage || {}) });
process.on('unhandledRejection', (e) => errores.push(String(e && e.stack || e)));

const imp = (p) => import(pathToFileURL(base + '/js/' + p).href);
await imp('main.js');
const J = globalThis.__juego, { G, aim } = J;
const [g, Co, V, Cb, Gr, Cu, cj, A] = await Promise.all(['game.js', 'coop.js', 'modos/versus.js', 'combate.js', 'granadas.js', 'modos/guerra-cuarto.js', 'camera.js', 'aim.js'].map(imp));
V.entrada.activa = !!workerData.entrada; // las de combate empiezan de una vez; la presentación tiene su prueba (entrada.mjs)
const grad = { addColorStop() {} };
G.ctx = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') ? () => grad : k === 'measureText' ? () => ({ width: 10 }) : (k === 'getTransform' ? () => ({ a: 1 }) : () => {}), set: () => true });

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const bot = { on: false, arma: -1, granadas: 0, quieto: false, t: 0 };
/** Apunta a un jugador (o a un punto de su cuerpo: alto en metros). */
function apuntar(f, alto = 1.1) {
  const dx = f.x - V.v.yo.x, dz = f.z - V.v.yo.z, d = Math.hypot(dx, dz);
  aim.dragYaw = A.wrap(aim.dragYaw + A.wrap(Math.atan2(dx, dz) - V.v.yo.off - aim.yaw));
  aim.dragPitch = Math.atan2(alto - 1.6, d);
  return d;
}
function jugar(dt) {
  const v = V.v, yo = v.yo;
  if (G.estado !== 'juego' || !yo.vivo || v.terminado) { G.gatillo = false; return; }
  let f = null, md = 99;
  for (const x of Co.coop.jugadores.values()) {
    if (!x.conPos || !x.vivo || x.eliminado || (v.modo === 'equipos' && x.equipo === yo.equipo)) continue;
    const d = Math.hypot(x.x - yo.x, x.z - yo.z);
    if (d < md) { md = d; f = x; }
  }
  if (!f) { G.gatillo = false; return; }
  apuntar(f, 1.1 + (Math.random() - 0.5) * 0.9);
  bot.t -= dt;
  if (bot.t <= 0) {
    bot.t = 0.8 + Math.random();
    if (!bot.quieto && !v.cuarto) V.mover([-1, 0, 1][Math.floor(Math.random() * 3)]);
    if (bot.arma >= 0) g.cambiarArma(bot.arma); else if (Math.random() < 0.5) g.ciclarArma(1);
    if (bot.granadas && Math.random() < bot.granadas) Gr.lanzarRapido();
  }
  G.gatillo = !G.gatillo || G.inv[G.cur].def.automatica;
}
let ult = performance.now(), corriendo = true;
setInterval(() => {
  const n = performance.now(), dt = (n - ult) / 1000; ult = n;
  if (!corriendo) return;
  if (bot.on) jugar(dt);
  g.avanzar(dt);
}, 16);

// Mismo cuarto con la cámara simulada: siempre hay alguien delante (dónde está cada persona: tests/juego/cuarto-vista.mjs)
const Det = await imp('deteccion/personas.js');
async function verAlguien() {
  const c = el('cam'); c.videoWidth = 411; c.videoHeight = 914; globalThis.createImageBitmap = async () => ({ close() {} });
  Det.ponerFabrica(() => ({ detectar: async () => [{ x: 52, y: 90, w: 40, h: 150, score: 0.9 }] }));
  cj.camara.activa = true;
  for (let i = 0; i < 60 && !(Cu.cu.ve === 'si' && Cu.enPantalla().length); i++) await espera(50);
}
const ctx = { verAlguien, red, ahoraRed: pn, el, G, J, imp, espera, errores, g, Co, coop: Co.coop, V, v: V.v, Cb, Gr, Cu, cu: Cu.cu, aim, A, bot, apuntar, camara: cj.camara,
  detener: (x) => { corriendo = !x; }, congelar: (ms) => { const t = pn(); while (pn() - t < ms) { /* bloqueado */ } },
  marcador() { // [id, bajas, caídas, vidas] de todos, visto desde este celular
    const r = [[Co.coop.myId, V.v.yo.frags, V.v.yo.muertes, Cb.C.ilimitadas ? -1 : Cb.C.vidas]];
    for (const f of Co.coop.jugadores.values()) r.push([f.id, f.frags, f.muertes, f.vidas]);
    return r.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  } };
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
parentPort.on('message', async (m) => {
  let r;
  try { r = await new AsyncFunction('c', 'const { verAlguien, red, ahoraRed, el, G, imp, espera, errores, g, Co, coop, V, v, Cb, Gr, Cu, cu, aim, A, bot, apuntar, camara, marcador } = c; ' + m.js)(ctx); } catch (e) { r = { error: String(e && e.stack || e) }; }
  parentPort.postMessage({ id: m.id, r });
});
parentPort.postMessage({ listo: true });
