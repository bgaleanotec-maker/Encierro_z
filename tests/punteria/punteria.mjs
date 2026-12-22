// Puntería con distintos celulares: giroscopio, solo brújula, solo acelerómetro, sin sensores; casi vertical,
// sensor que llega tarde, permiso de iPhone, y el bucle a 60, 90 y 120 Hz.
// Uso: node tests/punteria/punteria.mjs
import { instalar } from '../juego/dom.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const G2R = Math.PI / 180;
instalar({ W: 412, H: 860, nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
let reloj = 1000;
performance.now = () => reloj;
globalThis.removeEventListener = (t, f) => { const w = globalThis._wl || {}; if (w[t]) w[t] = w[t].filter((x) => x !== f); };
const manda = (t, a, b, g, abs) => ((globalThis._wl || {})[t] || []).forEach((f) => f({ alpha: a, beta: b, gamma: g, absolute: !!abs }));
let n = 0;
const limpia = async () => { globalThis._wl = {}; const A = await import('../../www/js/aim.js?' + n++); A.iniciarPunteria(); return A; };
const correr = (A, s) => { for (let i = 0; i < s * 60; i++) { reloj += 1000 / 60; A.actualizarPunteria(1 / 60); } };
const NOR = 'deviceorientation', ABS = 'deviceorientationabsolute';

let A = await limpia();
manda(NOR, 0, 90, 0); correr(A, 1); const y0 = A.aim.yaw;
manda(NOR, 330, 90, 0); correr(A, 1);
ok(A.aim.giro && Math.abs(A.wrap(A.aim.yaw - y0) - 30 * G2R) < 0.01, 'con giroscopio: girar 30° a la derecha mueve la mira 30°');

// de pie, beta pasa por 90 y gamma/alpha saltan 180°: la mira no debe saltar
A = await limpia();
let prev = null, salto = 0;
for (let b = 70; b <= 110; b += 1) { // el navegador entrega beta > 90 o el equivalente con gamma: aquí los dos
  manda(NOR, 40, b, 2); correr(A, 0.3);
  if (prev !== null) salto = Math.max(salto, Math.abs(A.wrap(A.aim.yaw - prev)));
  prev = A.aim.yaw;
}
ok(salto < 0.02, `pasar por la vertical no hace saltar la mira (máximo ${(salto / G2R).toFixed(2)}° por paso)`);

// apuntar derecho al piso y pasarse un poco: sin media vuelta
A = await limpia();
manda(NOR, 0, 60, 0); correr(A, 1); const yp = A.aim.yaw;
let peor = 0;
for (const b of [30, 12, 4, 1, -2, -5, -8, -5, 0, 5]) { manda(NOR, 0, b, 1); correr(A, 0.3); peor = Math.max(peor, Math.abs(A.wrap(A.aim.yaw - yp))); }
ok(peor < 0.6, `mirando derecho al piso la vista no da media vuelta (se movió ${(peor / G2R).toFixed(0)}°)`);

// sin giroscopio: deviceorientation manda todo null, la versión absoluta sí llega (brújula)
A = await limpia();
manda(NOR, null, null, null); correr(A, 1.2);
ok(!A.aim.giro, 'evento con todo en null: no cuenta como giroscopio');
for (let i = 0; i < 60; i++) { manda(ABS, 90 + Math.sin(i * 7.7) * 1.2, 90, 0, true); correr(A, 1 / 60); }
const y1 = A.aim.yaw; let ruido = 0;
for (let i = 0; i < 120; i++) { manda(ABS, 90 + Math.sin(i * 7.7) * 1.2, 90, 0, true); correr(A, 1 / 60); ruido = Math.max(ruido, Math.abs(A.wrap(A.aim.yaw - y1))); }
ok(A.aim.giro, 'sin giroscopio pero con brújula: se puede apuntar moviendo el celular (antes, solo con el dedo)');
ok(ruido < 0.5 * G2R, `temblor de ±1,2° de la brújula: la mira se mueve ${(ruido / G2R).toFixed(2)}°`);
manda(ABS, 60, 90, 0, true); correr(A, 0.35);
ok(Math.abs(A.wrap(A.aim.yaw - y1) - 30 * G2R) < 0.05, 'y un giro de verdad responde en un tercio de segundo');

// con giroscopio, la absoluta (otro origen) no se mezcla
A = await limpia();
manda(NOR, 10, 90, 0); correr(A, 1.6); manda(NOR, 10, 90, 0); const y2 = A.aim.yaw;
manda(ABS, 200, 90, 0, true); correr(A, 0.5);
ok(Math.abs(A.wrap(A.aim.yaw - y2)) < 1e-3, 'con giroscopio se ignora la brújula');

// solo acelerómetro: inclina, no gira
A = await limpia();
manda(NOR, null, 80, 0); correr(A, 1); const p1 = A.aim.pitch, y3 = A.aim.yaw;
manda(NOR, null, 60, 25); correr(A, 1);
ok(A.aim.pitch < p1 - 0.2 && Math.abs(A.wrap(A.aim.yaw - y3)) < 1e-6 && !A.aim.giro, 'solo acelerómetro: subir y bajar con el celular, girar con el dedo (y se avisa)');
A.arrastrar(0.4, 0); correr(A, 0.1);
ok(Math.abs(A.wrap(A.aim.yaw - y3) - 0.4) < 1e-6, 'el dedo gira');

// el permiso llega con la partida empezada
A = await limpia();
correr(A, 2); A.arrastrar(0.5, 0); correr(A, 0.1); const y4 = A.aim.yaw;
manda(NOR, 200, 90, 0); correr(A, 0.5);
ok(Math.abs(A.wrap(A.aim.yaw - y4)) < 0.01, 'si el sensor llega tarde, la mira no salta');
A.arrastrar(NaN, undefined); manda(NOR, NaN, 90, 0); manda(NOR, 200, undefined, 0); correr(A, 0.1);
ok(Number.isFinite(A.aim.yaw) && Number.isFinite(A.aim.pitch), 'valores rotos no rompen la mira');

// iPhone: se registra de nuevo tras el permiso, sin duplicar
A = await limpia();
globalThis.DeviceOrientationEvent.requestPermission = async () => 'granted';
await A.pedirPermisoSensores();
ok(globalThis._wl[NOR].length === 1, 'iPhone: un solo oyente después del permiso');
delete globalThis.DeviceOrientationEvent.requestPermission;

// ---------------------------------------------------------------- bucle a 60, 90 y 120 Hz
globalThis._wl = {};
await import('../../www/js/main.js');
const { G, aim } = globalThis.__juego;
const Gm = await import('../../www/js/game.js');
globalThis.Math.random = () => 0.5;
for (const hz of [30, 60, 90, 120, 144]) {
  let dibujos = 0; const orig = G.ctx.setTransform;
  globalThis.raf.length = 0; Gm.iniciarBucle(G.canvas);
  G.ctx.setTransform = function (...a) { dibujos++; return orig.apply(this, a); };
  reloj += 500; const r0 = reloj;
  globalThis.raf.splice(0).forEach((f) => f(r0 - 1000 / hz)); // primer cuadro: absorbe la espera
  const t0 = G.t; dibujos = 0;
  let quietos = 0, ya = null;
  for (let i = 0; i < hz * 2; i++) {
    const t = r0 + i * 1000 / hz, l = globalThis.raf.splice(0);
    const d0 = dibujos;
    aim.dragYaw += 0.01 * 60 / hz;
    for (const f of l) f(t);
    if (dibujos > d0) { if (ya !== null && Math.abs(aim.yaw - ya) < 1e-9) quietos++; ya = aim.yaw; }
  }
  const fps = Math.round(dibujos / 2);
  ok(Math.abs(G.t - t0 - 2) < 0.06 && (hz <= 90 ? Math.abs(fps - hz) <= 1 : fps <= 73) && quietos === 0,
    `pantalla de ${hz} Hz: 2 s de reloj = ${(G.t - t0).toFixed(2)} s de juego, ${fps} dibujos por segundo, ${quietos} con la mira quieta`);
  delete G.ctx.setTransform; if (G.ctx.setTransform !== orig) G.ctx.setTransform = orig;
}
const w0 = G.canvas.width; let reasig = 0;
const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(G.canvas), 'width');
Object.defineProperty(G.canvas, 'width', { configurable: true, get() { return d ? d.get.call(this) : w0; }, set(v) { reasig++; if (d) d.set.call(this, v); } });
Gm.redimensionar(); Gm.redimensionar();
ok(reasig === 0, 'acomodar la pantalla sin cambio de tamaño no borra el lienzo ni pide memoria');
process.exit(process.exitCode || 0);
