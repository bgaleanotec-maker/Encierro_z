// El ángulo de la cámara, medido con la sala de muestra: se gira a mano (con pulso), la imagen llega tarde y con grano.
// Uso: node tests/cuarto/lente.mjs
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
const base = process.env.WWW || new URL('../../www', import.meta.url).pathname, L = await import(pathToFileURL(base + '/js/cuarto/lente.js').href);
const mod = '/opt/node-tools/node_modules/@napi-rs/canvas'; if (!existsSync(mod)) { console.log('falta el lienzo de Node: se omite'); process.exit(0); }
const { createCanvas, loadImage } = createRequire(import.meta.url)(mod);
let mal = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) { mal++; process.exitCode = 1; } };
const im = await loadImage(process.env.PANO || new URL('../../tools/cuarto/sala.jpg', import.meta.url).pathname), c = createCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); const P = x.getImageData(0, 0, im.width, im.height);
const R = Math.PI / 180; let sem = 3; const az = () => (sem = (sem * 48271) % 2147483647) / 2147483647;
function franja(yaw, pitch, fov, grano, luz) { // lo que daría drawImage del centro del video (9:16, fov en el lado largo)
  const w = L.ANCHO, h = 12, an = 9, la = 16, f = la / 2 / Math.tan(fov / 2), o = new Float32Array(w * h * 4), sp = Math.sin(pitch), cp = Math.cos(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw), N = 3;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (let s = 0; s < N; s++) { const a = ((i + (s + 0.5) / N) / w - 0.5) * an / f, u = (0.5 - (j + 0.5) / h) * an * 0.1 / f, dy = sp + u * cp, dz = cp - u * sp, X = a * cy + dz * sy, Z = dz * cy - a * sy; let q = Math.atan2(X, Z) / (2 * Math.PI); if (q < 0) q++; const k = (Math.min(P.height - 1, Math.floor((0.5 - Math.atan2(dy, Math.hypot(X, Z)) / Math.PI) * P.height)) * P.width + Math.min(P.width - 1, Math.floor(q * P.width))) * 4, m = (j * w + i) * 4; for (let z = 0; z < 3; z++) o[m + z] += P.data[k + z] / N * luz; }
  for (let i = 0; i < o.length; i++) o[i] = Math.max(0, Math.min(255, o[i] + (az() - 0.5) * grano)); return o;
}
function prueba({ fov, tarde, grano = 14, luz = 1, vel = 28, desde = -75, hasta = 75, baja = -24 }) {
  const giros = [], pares = []; let yaw = desde * R, v = 0, t = 0, antes = null, ta = 0, ult = -1e9, fase = az() * 6;
  const hist = []; while (yaw < hasta * R && t < 12000) { v += (vel * (1 + 0.45 * Math.sin(t / 420 + fase)) * R - v) * 0.05; yaw += v * 0.0166; const p = (baja + 4 * Math.sin(t / 900)) * R; hist.push({ t, yaw, pitch: p }); giros.push({ t, yaw, pitch: p });
    if (t - ult >= 62 && t > tarde) { ult = t; const q = hist[Math.max(0, hist.length - 1 - Math.round(tarde / 16.6))], f = L.perfil(franja(q.yaw, q.pitch, fov * R, grano, luz)); if (antes) { const k = L.corrimiento(antes, f); if (k) pares.push({ t0: ta, t1: t, c: k.c }); } antes = f; ta = t; } t += 16.6; }
  const e = L.estimar(pares, giros); return e ? { ...e, n: pares.length, fov: 2 * Math.atan(16 / 2 / (e.f / L.ANCHO * 9)) / R } : null;
}
for (const o of [{ fov: 70, tarde: 90 }, { fov: 62, tarde: 120 }, { fov: 66, tarde: 60, baja: -32 }, { fov: 76, tarde: 150, vel: 45 }, { fov: 62, tarde: 100, grano: 22, luz: 0.5 }]) {
  const e = prueba(o); ok(e && e.error < 0.3 && Math.abs(e.fov - o.fov) < 2, `cámara de ${o.fov}°${o.luz ? ' con poca luz y grano' : ''}: mide ${e ? e.fov.toFixed(1) : '?'}°, retraso ${e ? e.retraso : '?'} ms (${o.tarde}), desajuste ${e ? (e.error * 100).toFixed(0) : '?'} %, ${e ? e.n : 0} muestras`);
}
{ const e = prueba({ fov: 62, tarde: 100, grano: 60, luz: 0.2 }); ok(!e || e.error > 0.3 || Math.abs(e.fov - 62) < 3, `casi a oscuras no inventa (${e ? e.fov.toFixed(1) + '°' : 'no mide y queda en 70°'})`); }
{ const e = prueba({ fov: 62, tarde: 90, hasta: -50 }); ok(!e || e.giro < 1, 'con poco giro no se atreve a cambiar nada'); }
{ const a = new Float32Array(192), b = a.map(() => az() * 20 - 10), d = a.map(() => az() * 20 - 10); ok(L.corrimiento(b, d) === null, 'dos imágenes distintas no dan corrimiento'); ok(L.corrimiento(a, a) === null, 'una pared lisa tampoco'); }
console.log(mal ? `\n${mal} fallas` : '\nTodo bien');
