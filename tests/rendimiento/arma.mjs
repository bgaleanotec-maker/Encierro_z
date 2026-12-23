// Foto del arma (gun.js): cuántas órdenes de dibujo ahorra, cada cuánto se rehace jugando, cuánto se aleja del
// dibujo directo mientras el arma se balancea, y que la mira de punto rojo deja ver al zombi.
// Uso: node tests/rendimiento/arma.mjs
import { instalar, el } from '../juego/dom.mjs';
import { createRequire } from 'node:module';
const { createCanvas } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const W = 360, H = 800;
instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
globalThis.__lienzoReal = true; globalThis.devicePixelRatio = 2;
const R = new URL('../../www/js/', import.meta.url).href;
await import(R + 'main.js');
const { G, aim, Z, paso } = globalThis.__juego;
const Gun = await import(R + 'gun.js'), W3 = await import(R + 'world.js'), Rend = await import(R + 'rendimiento.js');
Rend.ponerModo('alta'); Gun.forzarCalidadArma(1);
el('btnSolo').click();
for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 25));
const quieto = () => { Z.limpiar(); G.porGenerar = 5; G.genT = 99; G.hp = 100; G.gatillo = false; };

// ---------------------------------------------------------------- órdenes por cuadro (con un lienzo que solo cuenta)
const cuenta = { trazos: 0, grad: 0, copias: 0 };
const grad = { addColorStop() {} };
const contador = (canvas) => new Proxy({}, { get: (o, k) => k === 'canvas' ? canvas : k === 'fill' || k === 'stroke' ? () => { cuenta.trazos++; }
  : /^create.*Gradient$/.test(String(k)) ? () => { cuenta.grad++; return grad; } : k === 'drawImage' ? () => { cuenta.copias++; } : k === 'measureText' ? () => ({ width: 9 }) : k === 'getTransform' ? () => ({ a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }) : () => {}, set: () => true });
const crear = document.createElement;
document.createElement = (t) => { if (t !== 'canvas') return crear(t); const c = { width: 1, height: 1, style: {} }; const x = contador(c); c.getContext = () => x; return c; };
const ctxReal = G.ctx;
G.ctx = contador({ width: W * 2, height: H * 2 });
const F = Gun.estadoFoto;
if (F) for (let w = 0; w < 4; w++) {
  G.cur = w; G.cambioK = 1;
  for (let i = 0; i < 60; i++) { quieto(); paso(1 / 60); }
  Object.assign(cuenta, { trazos: 0, grad: 0, copias: 0 }); const h0 = F.hechas;
  for (let i = 0; i < 600; i++) { quieto(); paso(1 / 60); }
  ok(cuenta.trazos / 600 < 130, `${G.inv[w].def.id.padEnd(8)} en reposo: ${(cuenta.trazos / 600).toFixed(0)} trazos y ${(cuenta.grad / 600).toFixed(0)} degradados por cuadro; se redibuja ${((F.hechas - h0) / 10).toFixed(1)} veces por segundo`);
}
// jugando: girando a un lado y al otro, apuntando y disparando la pistola 2 veces por segundo
G.cur = 0; G.cambioK = 1;
Object.assign(cuenta, { trazos: 0, grad: 0, copias: 0 });
for (let i = 0; i < 1800; i++) {
  quieto(); aim.dragYaw = Math.sin(i / 60 * 0.9) * 0.9; aim.dragPitch = Math.sin(i / 60 * 0.5) * 0.15;
  G.apuntando = i % 360 > 200; G.gatillo = i % 30 < 2; G.inv[0].cargador = 12; paso(1 / 60);
}
console.log(`  · jugando 30 s (girar, apuntar, 2 tiros por segundo): ${(cuenta.trazos / 1800).toFixed(0)} trazos y ${(cuenta.grad / 1800).toFixed(0)} degradados por cuadro (dibujo directo: unos 555 y 61)`);
ok(cuenta.trazos / 1800 < 330, 'jugando, al menos 40 % menos órdenes de dibujo');
document.createElement = crear; G.ctx = ctxReal; Gun.rehacerDibujos && Gun.rehacerDibujos();

// ---------------------------------------------------------------- parecido con el dibujo directo
await new Promise((r) => setTimeout(r, 400)); // el resplandor del último disparo va con el reloj de verdad: que se apague antes de comparar
const A = createCanvas(W * 2, H * 2), B = createCanvas(W * 2, H * 2);
const a = A.getContext('2d'), b = B.getContext('2d');
const sinFoto = new Proxy(b, { get: (o, k) => (k === 'canvas' ? undefined : typeof o[k] === 'function' ? o[k].bind(o) : o[k]), set: (o, k, v) => { o[k] = v; return true; } });
let peor = 0, suma = 0, n = 0;
if (F) {
  W3.ponerCamara(0, 0, W, H, 70 * Math.PI / 180);
  for (const id of ['pistola', 'escopeta', 'rifle', 'magnum']) for (const ads of [0, 1]) {
    for (let i = 0; i < 40; i++) {
      const e = { id, ads, kick: 0, recarga: -1, cambio: 1, t: 1000 + i * 0.25, swayX: 0.004 * Math.sin(i * 0.5), swayY: 0.003 * Math.cos(i * 0.4), flash: false };
      const h0 = F.hechas;
      for (const g of [a, b]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W * 2, H * 2); g.setTransform(2, 0, 0, 2, 0, 0); }
      Gun.dibujarArma(a, e); Gun.dibujarArma(sinFoto, e);
      if (F.hechas !== h0) continue; // recién hecha: es igual
      const p = a.getImageData(0, 0, W * 2, H * 2).data, q = b.getImageData(0, 0, W * 2, H * 2).data;
      let s = 0, m = 0;
      for (let k = 0; k < p.length; k += 4) { if (!p[k + 3] && !q[k + 3]) continue; m++; const d = Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]) + Math.abs(p[k + 3] - q[k + 3]); if (d > 120) s++; }
      const f = s / Math.max(1, m); peor = Math.max(peor, f); suma += f; n++;
    }
  }
  ok(n > 60 && peor < 0.065, `la foto contra el dibujo directo en ${n} poses: ${(suma / n * 100).toFixed(2)} % de los píxeles del arma se ven distintos (peor ${(peor * 100).toFixed(1)} %, bordes corridos)`);
}

// ---------------------------------------------------------------- la mira no borra lo que hay detrás
for (const id of ['pistola', 'rifle']) {
  for (const kick of [0, 1]) {
    a.setTransform(1, 0, 0, 1, 0, 0); a.globalAlpha = 1; a.fillStyle = '#00ff00'; a.fillRect(0, 0, W * 2, H * 2); a.setTransform(2, 0, 0, 2, 0, 0);
    for (let i = 0; i < 2; i++) { a.fillRect(0, 0, W, H); Gun.dibujarArma(a, { id, ads: 1, kick: kick && i, mejoras: { mira: true }, recarga: -1, cambio: 1, t: 2000 + kick * 10 + i / 60, swayX: 0, swayY: 0, flash: false }); a.fillStyle = '#00ff00'; }
    let verde = 0;
    for (let g = 0; g < 24; g++) { const r = id === 'pistola' ? 15 : 21, d = a.getImageData(Math.round(W + Math.cos(g * 0.26) * r), Math.round(H + Math.sin(g * 0.26) * r), 1, 1).data; if (d[1] > 120 && d[3] === 255) verde++; }
    ok(verde > 10, `${id} con punto rojo${kick ? ', disparando' : ''}: a través de la lente se ve lo que hay detrás (${verde} de 24 puntos)`);
  }
}
process.exit(process.exitCode || 0);
