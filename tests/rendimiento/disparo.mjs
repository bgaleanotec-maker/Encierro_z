// Disparar no puede costar mucho más que tener el arma quieta (fotos por tramos, gun.js). Cuenta órdenes de dibujo,
// no milisegundos: trazos y degradados por cuadro disparando cada arma, el peor cuadro del PRIMER tiro, cuántas fotos
// se rehacen y cuánta memoria ocupan; y compara la imagen con el dibujo directo durante el retroceso.
// Uso: node --expose-gc tests/rendimiento/disparo.mjs [carpeta para guardar las comparaciones]
import { writeFileSync } from 'node:fs';
import { instalar } from '../juego/dom.mjs';
import { createRequire } from 'node:module';
const { createCanvas } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const W = 360, H = 800, D = 2;
instalar({ W, H, nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ avisoLuz: true }) } });
globalThis.__lienzoReal = true;
const R = new URL('../../www/js/', import.meta.url).href;
const Gun = await import(R + 'gun.js'), W3 = await import(R + 'world.js'), Luz = await import(R + 'armas/destello.js'), Rend = await import(R + 'rendimiento.js');
let reloj = 0;
const crear = document.createElement;
function empezar(semilla) { // mismo azar y mismo reloj en cada pasada
  let s = semilla; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  reloj = 1e5; Luz.ponerReloj(() => reloj);
}
Rend.ponerModo('alta'); Gun.forzarCalidadArma(1);
W3.ponerCamara(0, 0, W, H, 70 * Math.PI / 180);
// cuadros entre tiros: pistola 3 por segundo, escopeta y magnum a su cadencia, rifle en ráfaga
const ARMAS = [['pistola', 20], ['escopeta', 42], ['rifle', 6], ['magnum', 30]];
let t = 100;
function cuadro(ctx, id, ads, kick, mejoras, recarga = -1) {
  t += 1 / 60; reloj += 1000 / 60;
  Gun.dibujarArma(ctx, { id, ads, kick, recarga, cambio: 1, t, swayX: 0.003 * Math.sin(t * 2), swayY: 0.002 * Math.cos(t * 1.7), flash: kick > 0.6, mejoras: mejoras || {} });
}
const patada = (i, cada) => Math.max(0, 1 - (i % cada) * 0.15);

// ---------------------------------------------------------------- órdenes por cuadro
const cuenta = { trazos: 0, grad: 0, px: 0 };
const g0 = { addColorStop() {} };
const contador = (canvas) => new Proxy({}, { get: (o, k) => k === 'canvas' ? canvas : k === 'fill' || k === 'stroke' ? () => { cuenta.trazos++; }
  : /^create.*Gradient$/.test(String(k)) ? () => { cuenta.grad++; return g0; } : k === 'drawImage' ? (im, ...a) => { cuenta.px += a.length > 4 ? a[2] * a[3] : 0; } : () => {}, set: () => true });
document.createElement = (n) => { if (n !== 'canvas') return crear(n); const c = { width: 1, height: 1, style: {} }; const x = contador(c); c.getContext = () => x; return c; };
const falso = contador({ width: W * D, height: H * D });
const F = Gun.estadoFoto, C = Gun.estadoCapas || { hechas: 0, banco: [] };
const medio = (a) => a.reduce((x, y) => x + y, 0) / a.length;
empezar(7);
for (const [id, cada] of ARMAS) for (const ads of [0, 1]) {
  for (let i = 0; i < 60; i++) cuadro(falso, id, ads, 0); // un segundo con el arma en la mano
  const uno = [], seg = [], grad = []; let h0 = 0;
  for (let i = 0; i < 360; i++) {
    if (i === 60) h0 = C.hechas + F.hechas;
    Object.assign(cuenta, { trazos: 0, grad: 0, px: 0 });
    cuadro(falso, id, ads, patada(i, cada));
    (i < cada ? uno : seg).push(cuenta.trazos); grad.push(cuenta.grad);
  }
  const p = C.banco.reduce((s, j) => s + [...j.capas, j.luzC].reduce((q, k) => q + (k ? k.c.width * k.c.height * 4 : 0), 0), 0) / 1048576;
  const nombre = `${id} ${ads ? 'apuntando' : 'de cadera'}`.padEnd(19);
  ok(medio(seg) < 175 && medio(grad) < 20, `${nombre} disparando: ${medio(seg).toFixed(0)} trazos y ${medio(grad).toFixed(0)} degradados por cuadro; ${C.hechas + F.hechas - h0} fotos nuevas en 5 s; ${p.toFixed(0)} MB en fotos`);
  ok(Math.max(...uno) < 330, `${nombre} primer tiro: peor cuadro ${Math.max(...uno)} trazos (dibujarla entera: 500 a 1000)`);
  ok(p < 28, `${nombre} las fotos no pasan de 28 MB (720 × 1600)`);
}
for (const [id] of ARMAS) {
  for (let i = 0; i < 60; i++) cuadro(falso, id, 0, 0);
  const T = [];
  for (let i = 0; i < 100; i++) { cuenta.trazos = 0; cuadro(falso, id, 0, 0, {}, i / 100); T.push(cuenta.trazos); }
  ok(medio(T) < 330, `${id.padEnd(19)} recargando: ${medio(T).toFixed(0)} trazos por cuadro`);
}
if (Gun.estadoCapas) { // celular sin memoria para más lienzos: el arma se sigue viendo
  const bueno = document.createElement; document.createElement = () => ({ width: 1, height: 1, style: {}, getContext: () => null });
  C.banco.length = 0; cuenta.trazos = 0;
  for (let i = 0; i < 30; i++) cuadro(falso, 'pistola', 0, patada(i, 20));
  ok(cuenta.trazos > 3000 && C.apagar, 'si el celular no da otro lienzo, el arma se dibuja como antes y no falla');
  C.apagar = false; document.createElement = bueno;
}
document.createElement = crear; Gun.rehacerDibujos();

// ---------------------------------------------------------------- parecido con el dibujo directo
// Se dibuja la misma secuencia dos veces: con fotos y pieza por pieza. En cada cuadro se mide si la silueta del arma
// ocupa el mismo sitio (lo común entre lo que cubre cualquiera de las dos) y el color medio donde coinciden.
const A = createCanvas(W, H), a = A.getContext('2d');
const directo = new Proxy(a, { get: (o, k) => (k === 'canvas' ? undefined : typeof o[k] === 'function' ? o[k].bind(o) : o[k]), set: (o, k, v) => { o[k] = v; return true; } });
const ver = process.argv[2];
function secuencia(ctx, id, ads, cada, mejoras) {
  empezar(11); t = 50; Gun.rehacerDibujos(); // desde lo mismo: el balanceo depende de t
  const L = [], n = cada * 2;
  for (let i = -90; i < n; i++) {
    a.setTransform(1, 0, 0, 1, 0, 0); a.globalAlpha = 1; a.clearRect(0, 0, W, H);
    cuadro(ctx, id, ads, i < 0 ? 0 : patada(i, cada), mejoras);
    if (i >= 0 && i < cada * 2 && i % cada < 24 && (i % 2 === 0 || i % cada < 6)) { L.push(a.getImageData(0, 0, W, H).data); if (ver && i === cada + 3) writeFileSync(`${ver}/${id}-${ads}-${ctx === a ? 'fotos' : 'directo'}.png`, A.toBuffer('image/png')); }
  }
  return L;
}
function comparar(X, Y) { // [silueta común media, peor, color medio, peor]
  let peor = 1, suma = 0, color = 0, peorC = 0;
  for (let q = 0; q < X.length; q++) {
    let junto = 0, alguno = 0, dif = 0;
    for (let k = 0; k < X[q].length; k += 4) {
      const u = X[q][k + 3] > 200, v = Y[q][k + 3] > 200;
      if (u || v) alguno++;
      if (u && v) { junto++; dif += Math.abs(X[q][k] - Y[q][k]) + Math.abs(X[q][k + 1] - Y[q][k + 1]) + Math.abs(X[q][k + 2] - Y[q][k + 2]); }
    }
    const f = junto / alguno, c = dif / junto / 3; suma += f; color += c; peor = Math.min(peor, f); peorC = Math.max(peorC, c);
  }
  return [suma / X.length, peor, color / X.length, peorC];
}
function recarga(ctx, id) {
  empezar(11); t = 50; Gun.rehacerDibujos();
  const L = [];
  for (let i = -30; i < 100; i++) {
    a.setTransform(1, 0, 0, 1, 0, 0); a.globalAlpha = 1; a.clearRect(0, 0, W, H);
    cuadro(ctx, id, 0, 0, {}, i < 0 ? -1 : i / 100);
    if (i >= 0 && i % 7 === 3) { L.push(a.getImageData(0, 0, W, H).data); if (ver && i % 21 === 17) writeFileSync(`${ver}/rec-${id}-${i}-${ctx === a ? 'fotos' : 'directo'}.png`, A.toBuffer('image/png')); }
  }
  return L;
}
if (Gun.estadoCapas) for (const [id] of ARMAS) {
  if (global.gc) global.gc();
  const [m, p, c, pc] = comparar(recarga(directo, id), recarga(a, id));
  ok(p > 0.95 && pc < 9, `${id.padEnd(19)} recargando: silueta igual al ${(m * 100).toFixed(1)} % (peor cuadro ${(p * 100).toFixed(1)} %), color a ${c.toFixed(1)} de 255 (peor ${pc.toFixed(1)})`);
}
if (Gun.estadoCapas) for (const [id, cada] of ARMAS) for (const ads of [0, 1]) {
  if (global.gc) global.gc();
  const mj = { mira: ads === 1 && id !== 'rifle', silenciador: ads === 1 && id === 'magnum' };
  const X = secuencia(directo, id, ads, cada, mj), Y = secuencia(a, id, ads, cada, mj);
  const [media, peor, color, peorC] = comparar(X, Y);
  // 12 y no 9: desde que el arma está más cerca, la perspectiva cambia más entre una foto y otra (es el dibujo plano, el último respaldo)
  ok(peor > 0.9 && peorC < 12, `${`${id} ${ads ? 'apuntando' : 'de cadera'}`.padEnd(19)} silueta igual al ${(media * 100).toFixed(1)} % (peor cuadro ${(peor * 100).toFixed(1)} %), color a ${color.toFixed(1)} de 255 (peor ${peorC.toFixed(1)})`);
}
process.exit(process.exitCode || 0);
