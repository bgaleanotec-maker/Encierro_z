// Los lugares 3D sin cámara (mundo3d/vista.js) también reciben balas: de la distancia que ya trae cada foto sale contra qué
// pegó la bala y para dónde mira esa superficie, y de su luz, el color del polvo y de los huecos.
import { distancias, luzHacia, lugarActual, est } from '../mundo3d/vista.js';

const LEJOS = 28, MAT = { casa: 'yeso', hospital: 'yeso' }; // los demás son de cemento, ladrillo y tierra
const m = { d: 0, nx: 0, ny: 0, nz: 0, mat: 'concreto', l: true }, a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], col = [0, 0, 0];
/** Punto del lugar en el rumbo az y la altura el (radianes), en metros desde el ojo. */
function punto(z, az, el, o) {
  const i = ((Math.floor(az / Math.PI / 2 * z.w) % z.w) + z.w) % z.w, j = Math.max(0, Math.min(z.h - 1, Math.floor((0.5 - el / Math.PI) * z.h)));
  const d = 0.5 * Math.pow(160, z.d[(j * z.w + i) * 4] / 255), h = Math.cos(el) * d; o[0] = Math.sin(az) * h; o[1] = Math.sin(el) * d; o[2] = Math.cos(az) * h; return d;
}
export function superficie3d(dx, dy, dz) {
  const z = distancias(), L = lugarActual(); if (!z || !L) return null;
  const az = Math.atan2(dx, dz), el = Math.asin(Math.max(-1, Math.min(1, dy))), e = 0.026, d = punto(z, az, el, c); if (d > LEJOS) return null;
  // la superficie sale de tres puntos vecinos; en un borde (los vecinos están mucho más lejos) mira hacia el jugador
  const d1 = punto(z, az + e, el, a), d2 = punto(z, az, el + e, b), borde = Math.max(Math.abs(d1 - d), Math.abs(d2 - d)) > d * 0.16;
  let nx = 0, ny = 0, nz = 0, l = 0;
  if (!borde) {
    const ax = a[0] - c[0], ay = a[1] - c[1], z1 = a[2] - c[2], bx = b[0] - c[0], by = b[1] - c[1], bz = b[2] - c[2];
    nx = ay * bz - z1 * by; ny = z1 * bx - ax * bz; nz = ax * by - ay * bx; l = Math.hypot(nx, ny, nz);
    if (l > 1e-9) { const s = nx * dx + ny * dy + nz * dz > 0 ? -1 / l : 1 / l; nx *= s; ny *= s; nz *= s; }
  }
  if (borde || l <= 1e-9) { const h = Math.hypot(dx, dz) || 1; nx = -dx / h; ny = 0; nz = -dz / h; }
  else if (ny > 0.75) { nx = nz = 0; ny = 1; } else if (ny < -0.75) { nx = nz = 0; ny = -1; } else { const h = Math.hypot(nx, nz) || 1; nx /= h; nz /= h; ny = 0; }
  if (nx * dx + ny * dy + nz * dz > -0.12) { const h = Math.hypot(dx, dz) || 1; nx = -dx / h; ny = 0; nz = -dz / h; }
  m.d = d; m.nx = nx; m.ny = ny; m.nz = nz; m.mat = ny > 0.5 ? 'concreto' : MAT[L.id] || 'concreto'; return m;
}
/** Como lo muestra la foto (mundo3d/vista.js), con la linterna encima: casi siempre se dispara a lo que ella alumbra. */
const ver = (v) => { v *= 0.72; return 255 * Math.pow(Math.max(0, Math.min(1, v * (2.51 * v + 0.03) / (v * (2.43 * v + 0.59) + 0.14))), 1 / 2.2); };
export function color3d(dx, dy, dz) {
  const L = lugarActual(); if (!L || !L.mini) return null; luzHacia(dx, dy, dz, col);
  const f = L.f.linterna, k = est.lint * 0.09; return [0, 1, 2].map((i) => ver(col[i] + k * f.color[i]));
}
