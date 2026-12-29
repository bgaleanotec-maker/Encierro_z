// Basura por cuadro disparando: memoria que se crea y se tira en cada cuadro. Mucha basura hace que el recolector
// pare el juego justo en mitad de la ráfaga. Se mide con el muestreo de memoria de V8 y un lienzo que no hace nada.
// Uso: node --expose-gc tests/rendimiento/basura.mjs
import inspector from 'node:inspector';
import { instalar, el } from '../juego/dom.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 360, H: 800, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
const g0 = { addColorStop() {} }, nada = () => {};
function vacio(canvas) { // objeto normal y no Proxy: el Proxy también crea basura
  const o = { canvas, createLinearGradient: () => g0, createRadialGradient: () => g0, measureText: () => ({ width: 9 }), getTransform: () => ({ a: 2 }) };
  for (const k of ['save', 'restore', 'translate', 'rotate', 'scale', 'transform', 'setTransform', 'clearRect', 'fillRect', 'strokeRect', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'arcTo', 'ellipse', 'rect', 'roundRect', 'clip', 'fill', 'stroke', 'drawImage', 'fillText', 'strokeText', 'quadraticCurveTo', 'bezierCurveTo', 'setLineDash']) o[k] = nada;
  return o;
}
const crear = document.createElement;
document.createElement = (t) => { if (t !== 'canvas') return crear(t); const c = { width: 1, height: 1, style: {} }; const x = vacio(c); c.getContext = () => x; return c; };
await import('../../www/js/main.js');
const { G, aim, Z, paso } = globalThis.__juego;
G.ctx = vacio({ width: 720, height: 1600 });
el('btnSolo').click();
for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 25));
Z.limpiar(); G.app = true; G.oleada = 9;
for (let i = 0; i < 4; i++) { const e = Z.generar('walker', aim.yaw, 0, 4, 4); e.a = aim.yaw + (i - 1.5) * 0.25; e.entra = 0; }
function jugar(arma, cuadros) {
  G.cur = arma; G.cambioK = 1;
  for (let i = 0; i < cuadros; i++) {
    G.porGenerar = 5; G.genT = 99; G.hp = 100; G.inv[arma].cargador = 6; G.recargaT = -1;
    G.gatillo = arma === 2 || i % 20 < 2;
    for (const e of Z.enemigos) { e.d = 4; e.hp = 1e6; }
    paso(1 / 60);
  }
}
const s = new inspector.Session(); s.connect();
const pedir = (m, p) => new Promise((r, no) => s.post(m, p, (e, v) => (e ? no(e) : r(v))));
for (const [arma, nombre] of [[0, 'pistola'], [2, 'rifle']]) {
  jugar(arma, 1200); // que el motor termine de optimizar
  await pedir('HeapProfiler.startSampling', { samplingInterval: 256, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  jugar(arma, 600);
  const { profile } = await pedir('HeapProfiler.stopSampling');
  let total = 0;
  (function sumar(n) { if (n.callFrame.url.includes('/www/') || !n.callFrame.url) total += n.selfSize; n.children.forEach(sumar); })(profile.head);
  const kb = total / 600 / 1024;
  ok(kb < 90, `${nombre} disparando con 4 zombis: ${kb.toFixed(0)} KB de basura por cuadro (antes, 346 con la pistola y 737 con el rifle)`);
}
process.exit(process.exitCode || 0);
