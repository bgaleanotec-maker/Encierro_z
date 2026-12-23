// Guerra con zombis en 3D: rivales y zombis comparten el mismo lienzo WebGL. Con el modo de verdad (modos/versus.js) y los
// modelos de verdad sobre un WebGL que solo cuenta: cada figura se copia de una imagen que todavía es la suya.
// Uso: node tests/guerra/mezcla3d.mjs
import { instalar, el, errores } from '../juego/dom.mjs';
import { contador } from '../rendimiento/gl-contador.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 412, H: 915, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
const g = contador(new URL('../../www', import.meta.url).pathname);
await import('../../www/js/main.js');
const imp = (p) => import(new URL('../../www/js/' + p, import.meta.url).href);
const [V, F, Av, En, Vs, { coop }] = await Promise.all(['armas3d/visor.js', 'armas3d/figuras.js', 'avatares.js', 'enemies.js', 'modos/versus.js', 'coop.js'].map(imp));
const { G, aim, Z, paso } = globalThis.__juego;

// Cada lienzo recuerda de quién es lo último que se pintó en él. foto = lo que se ve del WebGL.
const foto = g.opciones.imagen(), dueno = new Map(), copias = { soldado: [0, 0], zombi: [0, 0] }; let quien = '';
const crear = document.createElement;
document.createElement = (t) => { if (t !== 'canvas') return crear(t); const c = { width: 1, height: 1, style: {} }, x = lienzo(c); c.getContext = () => x; return c; };
function lienzo(canvas) {
  return new Proxy({ canvas }, { get: (o, k) => (k === 'canvas' ? canvas : /^create/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 9 }) : k === 'getTransform' ? () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 })
    : k === 'getImageData' ? (a, b, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'drawImage' ? (src) => { if (!dueno.has(src)) return; if (quien) copias[quien][dueno.get(src) === quien ? 0 : 1]++; else dueno.set(canvas, dueno.get(src)); } : () => {}), set: () => true });
}
G.ctx = lienzo({ width: 824, height: 1830 }); dueno.set(foto, '');
await V.preparar({ ...g.opciones, ligera: false }); await V.pedir('pistola'); await F.pedir('zombi'); await F.pedir('soldado'); V.prender(); F.prender();
for (const [tipo, capa] of [['zombi', En.capaZombi], ['soldado', Av.capaAvatar]]) {
  const { cuadro, pintar } = capa;
  capa.cuadro = (l, k) => { const a = g.cu.limpiezas; cuadro(l, k); if (g.cu.limpiezas > a) dueno.set(foto, tipo); };
  capa.pintar = (c, e) => { quien = tipo; const r = pintar(c, e); quien = ''; return r; };
}
function jugar(mixto) {
  for (const k in copias) copias[k] = [0, 0];
  coop.jugadores.clear(); coop.myId = 'host';
  ['a', 'b'].forEach((id, i) => coop.jugadores.set(id, { id, nombre: id, hp: 100, conectado: true, vivo: true, x: 0, z: 0, tx: 0, tz: 0, a: 0, ta: 0, i }));
  Vs.empezar({ modo: 'todos', mixto, vidas: 3, pt: 1, salidas: { host: [0, -10], a: [1, 2], b: [-1, 8] } });
  for (let i = 0; i < 40; i++) {
    if (mixto && i % 20 === 0) { Z.limpiar(); for (let k = 0; k < 3; k++) Object.assign(Z.generar('walker', 0, 0, 5, 5), { a: (k - 1) * 0.12 + aim.yaw, d: 6 + 4 * k, atk: 99, entra: 0 }); }
    G.hp = 100; for (const f of coop.jugadores.values()) f.conPos = true; paso(1 / 60);
  }
  return `rivales ${copias.soldado[0]} bien y ${copias.soldado[1]} mal, zombis ${copias.zombi[0]} bien y ${copias.zombi[1]} mal`;
}
let t = jugar(true);
ok(copias.soldado[0] > 40 && copias.zombi[0] > 40 && !copias.soldado[1] && !copias.zombi[1], `con zombis, cada uno sale con su imagen (${t})`);
t = jugar(false);
ok(copias.soldado[0] > 40 && !copias.soldado[1] && !copias.zombi[0], `sin zombis, igual que siempre (${t})`);
F.soltar(); V.soltarTodo();
ok(!errores.length, `sin errores ${errores.slice(0, 2).map((e) => e.stack || e).join(' | ')}`);
process.exit(process.exitCode || 0);
