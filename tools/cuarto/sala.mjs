// Sala de muestra, hecha por código (sin fotos de nadie): un panorama 360 con medidas conocidas, para probar el
// reconocimiento del cuarto y enseñar cómo se ve. Ojo a 1,35 m, en el centro. x derecha, y arriba, z al frente.
// Uso: node tools/cuarto/sala.mjs salida.png [ancho=2048] [rayos=24]      (usa todos los núcleos)
import { createRequire } from 'node:module';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
export const OJO = 1.35, CUARTO = { x0: -2.5, x1: 2.6, z0: -2.6, z1: 3.7, y1: 2.5 };
export const PUERTA = { x0: 0.95, x1: 1.75, y1: 2.05, fondo: 5.6 };
export const MUEBLES = { sofa: [-1.55, 2.0, 0.2, 2.82, 0.85], comoda: [2.12, 0.55, 2.6, 1.95, 0.8], mata: [-2.42, 2.95, -1.97, 3.4, 0.5] }; // x0 z0 x1 z1 alto
const M = { // color, brillo
  tela: [0.20, 0.33, 0.36], tela2: [0.26, 0.41, 0.44], cojin: [0.78, 0.50, 0.18], nogal: [0.36, 0.22, 0.13], negro: [0.05, 0.05, 0.055], matera: [0.66, 0.60, 0.52], hoja: [0.10, 0.25, 0.09], crema: [0.9, 0.86, 0.76], marco: [0.12, 0.10, 0.08], blanco: [0.86, 0.85, 0.82] };
const C = []; const caja = (x0, y0, z0, x1, y1, z1, m, o = {}) => C.push({ a: [x0, y0, z0], b: [x1, y1, z1], m, ...o });
// sofá
caja(-1.5, 0.1, 2.05, 0.15, 0.36, 2.78, 'tela'); caja(-1.55, 0.06, 2.0, -1.33, 0.62, 2.82, 'tela'); caja(-0.02, 0.06, 2.0, 0.2, 0.62, 2.82, 'tela'); caja(-1.55, 0.06, 2.6, 0.2, 0.85, 2.82, 'tela');
caja(-1.32, 0.36, 2.02, -0.69, 0.5, 2.6, 'tela2'); caja(-0.66, 0.36, 2.02, -0.03, 0.5, 2.6, 'tela2'); caja(-1.3, 0.5, 2.44, -0.69, 0.83, 2.6, 'tela2'); caja(-0.66, 0.5, 2.44, -0.05, 0.83, 2.6, 'tela2'); caja(-0.42, 0.5, 2.3, -0.08, 0.8, 2.42, 'cojin');
// cómoda con cajones, lámpara y libros
caja(2.12, 0.12, 0.55, 2.6, 0.8, 1.95, 'nogal', { cajones: 1 }); for (const z of [0.6, 1.86]) caja(2.16, 0, z, 2.21, 0.12, z + 0.05, 'negro'); caja(2.3, 0.8, 0.85, 2.42, 1.1, 0.97, 'negro'); caja(2.2, 1.08, 0.74, 2.52, 1.36, 1.08, 'crema', { luz: 0.55 }); caja(2.25, 0.8, 1.4, 2.5, 0.85, 1.72, 'cojin'); caja(2.27, 0.85, 1.43, 2.5, 0.89, 1.7, 'tela');
// matera
caja(-2.36, 0, 3.0, -2.02, 0.42, 3.34, 'matera');
const E = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, h = 0.6 + (i / 26) * 0.85, r = 0.10 + 0.20 * Math.sin(i / 26 * 2.9); E.push({ c: [-2.19 + Math.sin(a) * r, h, 3.17 + Math.cos(a) * r * 0.8], r: [0.13, 0.05, 0.10], g: a }); }
// cuadro, zócalo y marco de la puerta
caja(-1.25, 1.35, 3.66, -0.1, 2.02, 3.7, 'marco'); caja(-1.19, 1.41, 3.655, -0.16, 1.96, 3.7, 'blanco', { cuadro: 1 });
const Zo = 0.09, z = CUARTO; caja(z.x0, 0, z.z1 - 0.02, PUERTA.x0 - 0.07, Zo, z.z1, 'blanco'); caja(PUERTA.x1 + 0.07, 0, z.z1 - 0.02, z.x1, Zo, z.z1, 'blanco'); caja(z.x0, 0, z.z0, z.x0 + 0.02, Zo, z.z1, 'blanco'); caja(z.x1 - 0.02, 0, z.z0, z.x1, Zo, z.z1, 'blanco'); caja(z.x0, 0, z.z0, z.x1, Zo, z.z0 + 0.02, 'blanco');
caja(PUERTA.x0 - 0.07, 0, 3.67, PUERTA.x0, PUERTA.y1 + 0.07, 3.82, 'blanco'); caja(PUERTA.x1, 0, 3.67, PUERTA.x1 + 0.07, PUERTA.y1 + 0.07, 3.82, 'blanco'); caja(PUERTA.x0 - 0.07, PUERTA.y1, 3.67, PUERTA.x1 + 0.07, PUERTA.y1 + 0.07, 3.82, 'blanco');
const VEN = { z0: 0.1, z1: 1.75, y0: 0.95, y1: 2.15 };
const ruido = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const suave = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v); return (ruido(i, j) * (1 - f) + ruido(i + 1, j) * f) * (1 - g) + (ruido(i, j + 1) * (1 - f) + ruido(i + 1, j + 1) * f) * g; };

function choque(o, d, sombra) { // lo primero que toca el rayo
  let t = 1e9, n = null, m = null, x = null;
  const plano = (k, v, s) => { if (d[k] * s >= -1e-9) return; const q = (v - o[k]) / d[k]; if (q > 1e-4 && q < t) { const a = o[0] + d[0] * q, b = o[1] + d[1] * q, c = o[2] + d[2] * q; return { q, a, b, c }; } };
  const R = CUARTO; let h;
  const pon = (q, k, s, mm) => { t = q; n = [0, 0, 0]; n[k] = s; m = mm; x = null; };
  if ((h = plano(1, 0, 1))) pon(h.q, 1, 1, 'piso');
  if ((h = plano(1, R.y1, -1)) && h.c < R.z1) pon(h.q, 1, -1, 'techo');
  if ((h = plano(0, R.x0, 1)) && h.c < R.z1) pon(h.q, 0, 1, h.c > VEN.z0 && h.c < VEN.z1 && h.b > VEN.y0 && h.b < VEN.y1 ? 'ventana' : 'pared');
  if ((h = plano(0, R.x1, -1)) && h.c < R.z1) pon(h.q, 0, -1, 'pared');
  if ((h = plano(2, R.z0, 1))) pon(h.q, 2, 1, 'pared');
  if ((h = plano(2, R.z1, -1)) && !(h.a > PUERTA.x0 && h.a < PUERTA.x1 && h.b < PUERTA.y1)) pon(h.q, 2, -1, 'pared');
  if (o[2] + d[2] * Math.min(t, 50) > R.z1 - 1e-3) { // pasillo
    if ((h = plano(2, PUERTA.fondo, -1))) pon(h.q, 2, -1, 'pasillo'); if ((h = plano(0, PUERTA.x0 - 0.5, 1)) && h.c > R.z1) pon(h.q, 0, 1, 'pasillo'); if ((h = plano(0, PUERTA.x1 + 0.3, -1)) && h.c > R.z1) pon(h.q, 0, -1, 'pasillo'); if ((h = plano(1, 2.4, -1)) && h.c > R.z1) pon(h.q, 1, -1, 'pasillo');
  }
  for (const c of C) { let p = 1e-4, q = t, k0 = -1, s0 = 0, va = true; for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-9) { if (o[k] < c.a[k] || o[k] > c.b[k]) { va = false; break; } continue; } let u = (c.a[k] - o[k]) / d[k], v = (c.b[k] - o[k]) / d[k], s = -1; if (u > v) { const w = u; u = v; v = w; s = 1; } if (u > p) { p = u; k0 = k; s0 = s; } if (v < q) q = v; if (p > q) { va = false; break; } } if (va && k0 >= 0 && p < t) { pon(p, k0, s0, c.m); x = c; if (sombra) return { t, n, m, x }; } }
  for (const e of E) { const sg = Math.sin(e.g), cg = Math.cos(e.g), ox = o[0] - e.c[0], oy = o[1] - e.c[1], oz = o[2] - e.c[2], O = [(ox * cg - oz * sg) / e.r[0], oy / e.r[1], (ox * sg + oz * cg) / e.r[2]], D = [(d[0] * cg - d[2] * sg) / e.r[0], d[1] / e.r[1], (d[0] * sg + d[2] * cg) / e.r[2]], A = D[0] ** 2 + D[1] ** 2 + D[2] ** 2, B = O[0] * D[0] + O[1] * D[1] + O[2] * D[2], K = O[0] ** 2 + O[1] ** 2 + O[2] ** 2 - 1, w = B * B - A * K; if (w < 0) continue; const q = (-B - Math.sqrt(w)) / A; if (q > 1e-4 && q < t) { t = q; m = 'hoja'; x = null; n = [d[0] * -0.4, 0.8, d[2] * -0.4]; if (sombra) return { t, n, m, x }; } }
  return n ? { t, n, m, x } : null;
}
function color(h, p) {
  const { m, x, n } = h;
  if (m === 'piso') { if (p[0] > -1.65 && p[0] < 0.35 && p[2] > 0.75 && p[2] < 1.85) { const b = Math.min(p[0] + 1.65, 0.35 - p[0], p[2] - 0.75, 1.85 - p[2]); const k = b < 0.09 ? 0.55 : 1, r = 0.9 + 0.2 * ruido(Math.floor(p[0] * 90), Math.floor(p[2] * 90)); return [0.60 * k * r, 0.53 * k * r, 0.44 * k * r]; }
    const T = 0.14, f = Math.floor(p[0] / T), o = ruido(f, 3) * 1.3, l = Math.floor((p[2] + o) / 1.3), v = 0.78 + 0.34 * ruido(f, l), g = 0.86 + 0.2 * suave(p[0] * 60, p[2] * 2.2 + f * 9) + 0.1 * suave(p[0] * 160, p[2] * 5), j = Math.min(p[0] / T - f, 1 - (p[0] / T - f)) < 0.018 || ((p[2] + o) / 1.3 - l) < 0.003 ? 0.45 : 1; return [0.50 * v * g * j, 0.33 * v * g * j, 0.20 * v * g * j]; }
  if (m === 'techo') return [0.86, 0.86, 0.84];
  if (m === 'pared') { const r = 0.97 + 0.05 * suave(p[0] * 30 + p[2] * 30, p[1] * 30); return n[2] === -1 ? [0.72 * r, 0.73 * r, 0.68 * r] : [0.80 * r, 0.77 * r, 0.70 * r]; }
  if (m === 'pasillo') return [0.62, 0.56, 0.48];
  let c = M[m];
  if (x && x.cajones && n[0] === -1) { const u = (p[2] - 0.55) / 0.7 % 1, v = (p[1] - 0.12) / 0.227 % 1; if (u < 0.02 || u > 0.98 || v < 0.05 || v > 0.95) c = [0.1, 0.06, 0.04]; else if (Math.abs(u - 0.5) < 0.09 && Math.abs(v - 0.55) < 0.07) c = [0.7, 0.58, 0.3]; else { const g = 0.85 + 0.3 * suave(p[2] * 6, p[1] * 70); c = c.map((q) => q * g); } } else if (m === 'nogal') { const g = 0.85 + 0.3 * suave(p[2] * 6, p[0] * 70); c = c.map((q) => q * g); }
  if (x && x.cuadro && n[2] === -1) { const u = (p[0] + 1.19) / 1.03, v = (p[1] - 1.41) / 0.55; c = v < 0.35 + 0.12 * Math.sin(u * 5) ? [0.16, 0.30, 0.30] : v < 0.52 + 0.1 * Math.sin(u * 7 + 2) ? [0.72, 0.42, 0.20] : Math.hypot(u - 0.7, (v - 0.75) * 0.55) < 0.07 ? [0.9, 0.35, 0.15] : [0.90, 0.80, 0.62]; }
  if (m === 'tela' || m === 'tela2') { const r = 0.9 + 0.2 * ruido(Math.floor((p[0] + p[2]) * 220), Math.floor((p[1] + p[2]) * 220)); c = c.map((q) => q * r); }
  return c;
}
function trazar(o, d, N, hondo) {
  const h = choque(o, d); if (!h) return [0, 0, 0];
  const p = [o[0] + d[0] * h.t, o[1] + d[1] * h.t, o[2] + d[2] * h.t];
  if (h.m === 'ventana') { const b = Math.min(Math.abs(p[2] - (VEN.z0 + VEN.z1) / 2), p[2] - VEN.z0, VEN.z1 - p[2], p[1] - VEN.y0, VEN.y1 - p[1]) < 0.025; return b ? [0.7, 0.7, 0.68] : [3.4, 3.7, 4.0]; }
  const c = color(h, p), n = h.n, q = [p[0] + n[0] * 2e-3, p[1] + n[1] * 2e-3, p[2] + n[2] * 2e-3]; let L = [0.05, 0.05, 0.055];
  if (h.x && h.x.luz) return [1.5, 1.2, 0.8];
  const dentro = p[2] > CUARTO.z1 + 0.05;
  const k = hondo ? 1 : Math.max(4, N >> 1); let s = 0;
  for (let i = 0; i < k; i++) { const w = [CUARTO.x0 + 0.02, VEN.y0 + Math.random() * (VEN.y1 - VEN.y0), VEN.z0 + Math.random() * (VEN.z1 - VEN.z0)], v = [w[0] - q[0], w[1] - q[1], w[2] - q[2]], r = Math.hypot(...v), e = v.map((a) => a / r), a = e[0] * n[0] + e[1] * n[1] + e[2] * n[2]; if (a <= 0 || -e[0] <= 0) continue; const z = choque(q, e, true); if (z && z.t < r - 0.05 && z.m !== 'ventana') continue; s += a * -e[0] * 1.98 / (r * r) / Math.PI; }
  s = s / k * 4.2; L[0] += s * 0.95; L[1] += s; L[2] += s * 1.06;
  { const v = [2.36 - q[0], 1.5 - q[1], 0.91 - q[2]], r = Math.hypot(...v), a = (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) / r; if (a > 0) { const z = choque(q, v.map((b) => b / r), true); if (!z || z.t > r - 0.2) { const w = 0.22 * a / (r * r + 0.15); L[0] += w * 1.2; L[1] += w * 0.85; L[2] += w * 0.5; } } }
  if (dentro) { const v = [1.3 - q[0], 2.2 - q[1], 4.7 - q[2]], r = Math.hypot(...v), a = Math.max(0, (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) / r); L[0] += 0.5 * a / (r + 0.3); L[1] += 0.4 * a / (r + 0.3); L[2] += 0.28 * a / (r + 0.3); }
  if (!hondo || hondo < 2) { const k2 = hondo ? 1 : N; let r = 0, g = 0, b = 0; for (let i = 0; i < k2; i++) { const u = Math.random() * 2 - 1, f = Math.random() * 6.2832, w = Math.sqrt(1 - u * u); let e = [n[0] + w * Math.cos(f), n[1] + u, n[2] + w * Math.sin(f)]; const l = Math.hypot(...e) || 1; e = e.map((a) => a / l); const z = trazar(q, e, N, (hondo || 0) + 1); r += Math.min(z[0], 1.5); g += Math.min(z[1], 1.5); b += Math.min(z[2], 1.5); } L[0] += r / k2; L[1] += g / k2; L[2] += b / k2; } else { L[0] += 0.16; L[1] += 0.16; L[2] += 0.15; }
  return [c[0] * L[0], c[1] * L[1], c[2] * L[2]];
}
if (!isMainThread && workerData && workerData.sala) {
  const { W, H, y0, y1, N } = workerData, o = new Float32Array(W * (y1 - y0) * 3);
  for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) { const a = (x + 0.5) / W * 2 * Math.PI, e = (0.5 - (y + 0.5) / H) * Math.PI, c = Math.cos(e), v = trazar([0, OJO, 0], [Math.sin(a) * c, Math.sin(e), Math.cos(a) * c], N, 0), k = ((y - y0) * W + x) * 3; o[k] = v[0]; o[k + 1] = v[1]; o[k + 2] = v[2]; }
  parentPort.postMessage(o);
} else if (isMainThread && process.argv[1] && process.argv[1].endsWith('sala.mjs')) {
  const { createCanvas } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas'), fs = await import('node:fs');
  const W = +(process.argv[3] || 2048), H = W / 2, N = +(process.argv[4] || 24), n = cpus().length, franja = 16, todo = new Float32Array(W * H * 3); let sig = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (sig < H) { const y0 = sig; sig += franja; const y1 = Math.min(H, y0 + franja); todo.set(await new Promise((s, f) => { const w = new Worker(new URL(import.meta.url), { workerData: { sala: 1, W, H, y0, y1, N } }); w.on('message', s); w.on('error', f); }), y0 * W * 3); } }));
  const c = createCanvas(W, H), x = c.getContext('2d'), im = x.createImageData(W, H); for (let i = 0; i < W * H; i++) { for (let k = 0; k < 3; k++) { const v = todo[i * 3 + k] * 1.5; im.data[i * 4 + k] = 255 * Math.pow(v * (2.51 * v + 0.03) / (v * (2.43 * v + 0.59) + 0.14), 1 / 2.2); } im.data[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0); fs.writeFileSync(process.argv[2], process.argv[2].endsWith('jpg') ? c.toBuffer('image/jpeg', 88) : c.toBuffer('image/png'));
}
