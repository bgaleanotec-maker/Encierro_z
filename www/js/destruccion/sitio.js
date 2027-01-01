// Dónde queda cada cosa y contra qué pega una bala.
//
// Dos marcos. Lo que está pegado a la casa de verdad (huecos en la pared que muestra la cámara) va con el jugador:
// al caminar en la arena de Guerra, su pared no se mueve. Lo que está en el mundo del juego (barriles, cajas, huellas
// en los lugares sin cámara) va en la arena y se convierte con marco, que pone versus.js; en los demás modos es cero.
import { cam, OJO } from '../world.js';
import { verCamara } from '../escenarios.js';
import { limite, calibrado, Mu } from '../calibracion.js';
import { muestraColor } from '../camera.js';
import { superficie3d, color3d } from './lugar3d.js';
import { lugarActual } from '../mundo3d/vista.js';

export const marco = { x: 0, z: 0, s: 0, c: 1 };
export function ponerMarco(x, z, off) { marco.x = x; marco.z = z; marco.s = Math.sin(off || 0); marco.c = Math.cos(off || 0); }
const q = { x: 0, z: 0 };
/** Arena -> alrededor del jugador. Reusa el mismo objeto. */
export function aqui(x, z) { const a = x - marco.x, b = z - marco.z; q.x = a * marco.c - b * marco.s; q.z = b * marco.c + a * marco.s; return q; }
/** Alrededor del jugador -> arena. */
export function alla(x, z) { q.x = marco.x + x * marco.c + z * marco.s; q.z = marco.z + z * marco.c - x * marco.s; return q; }
/** Punto de una cosa o (con o.l: va con el jugador) en el marco de la cámara. */
export function donde(o) { if (o.l) { q.x = o.x; q.z = o.z; return q; } return aqui(o.x, o.z); }
export const enCasa = () => verCamara();

// ---------------------------------------------------------------- contra qué pega
const PARED = 4.2, TECHO = 2.45;   // sin medir: una pared a esta distancia y un techo de esta altura
const g = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, d: 0, mat: 'concreto', l: false };
const u = { x: 0, y: 0, z: 0 };
export function direccion(px, py) {
  const a = (px - cam.cx) / cam.focal, b = -(py - cam.cy) / cam.focal;
  let x = cam.fx + cam.rx * a + cam.ux * b, y = cam.fy + cam.uy * b, z = cam.fz + cam.rz * a + cam.uz * b;
  const l = Math.hypot(x, y, z); u.x = x / l; u.y = y / l; u.z = z / l; return u;
}
/** Lo primero que toca la bala que va en (dx, dy, dz), o null. */
export function superficie(dx, dy, dz) {
  const casa = enCasa(), h = Math.hypot(dx, dz) || 1e-6;
  g.l = casa;
  if (!casa && lugarActual()) {
    const m = superficie3d(dx, dy, dz); if (!m) return null;
    Object.assign(g, m); g.x = dx * m.d; g.y = dy * m.d; g.z = dz * m.d; return g;
  }
  let t = Infinity;
  if (dy < -0.01) { t = OJO / -dy; g.nx = 0; g.ny = 1; g.nz = 0; g.mat = 'concreto'; }
  if (casa) {
    const yaw = Math.atan2(dx, dz), w = (calibrado() ? limite(yaw) : PARED) / h;
    if (w < t) {
      t = w; g.ny = 0; g.mat = 'yeso';
      if (calibrado()) { // la normal sale de medir la pared un poco a cada lado
        const e = 0.05, a = limite(yaw - e), b = limite(yaw + e), tx = Math.sin(yaw + e) * b - Math.sin(yaw - e) * a, tz = Math.cos(yaw + e) * b - Math.cos(yaw - e) * a, l = Math.hypot(tx, tz) || 1;
        g.nx = tz / l; g.nz = -tx / l; if (g.nx * dx + g.nz * dz > 0) { g.nx = -g.nx; g.nz = -g.nz; }
        if (-(g.nx * dx + g.nz * dz) / h < 0.45) { g.nx = -dx / h; g.nz = -dz / h; } // justo en la esquina
      } else { g.nx = -dx / h; g.nz = -dz / h; }
    }
    if (dy > 0.05) { const c = (TECHO - OJO) / dy; if (c < t) { t = c; g.nx = 0; g.ny = -1; g.nz = 0; g.mat = 'yeso'; } }
  }
  if (casa) { const m = Mu.golpe(dx, dy, dz, t); if (m) return Object.assign(g, m); } // un mueble real, antes que la pared
  if (t > 30) return null;
  g.d = t; g.x = dx * t; g.y = dy * t; g.z = dz * t;
  return g;
}

// ---------------------------------------------------------------- el color de su pared, de la cámara
/** Color [r, g, b] de lo que muestra la cámara en ese punto de la pantalla, o null. No lee el video: usa la muestra que ya toma camera.js. */
export function colorEn(px, py) {
  if (!enCasa()) { const e = direccion(px, py); return color3d(e.x, e.y, e.z); }
  const m = muestraColor; if (!m.d) return null;
  const v = typeof document !== 'undefined' ? document.getElementById('cam') : null, vw = v && v.videoWidth || cam.W, vh = v && v.videoHeight || cam.H;
  const e = Math.max(cam.W / vw, cam.H / vh), fx = ((px - cam.W / 2) / e + vw / 2) / vw, fy = ((py - cam.H / 2) / e + vh / 2) / vh;
  const cx = Math.max(1, Math.min(m.w - 2, Math.floor(fx * m.w))), cy = Math.max(1, Math.min(m.h - 2, Math.floor(fy * m.h)));
  let r = 0, gg = 0, b = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = ((cy + j) * m.w + cx + i) * 4; r += m.d[k]; gg += m.d[k + 1]; b += m.d[k + 2]; }
  return [r / 9, gg / 9, b / 9];
}
/** Cuánta luz hay (0,35 a 1): los barriles y las cajas se oscurecen con el cuarto. */
export function luz() {
  if (!enCasa()) { const c = color3d(cam.fx, -0.35, cam.fz); return c ? Math.max(0.3, Math.min(1, 0.2 + (c[0] + c[1] + c[2]) / 3 / 190)) : 0.8; }
  const m = muestraColor; if (!m.d) return 0.8;
  let s = 0; for (let i = 0; i < m.d.length; i += 16) s += m.d[i] + m.d[i + 1] + m.d[i + 2];
  return Math.max(0.35, Math.min(1, 0.3 + s / (m.d.length / 16) / 3 / 150));
}

// Lo mismo, medido unas cuatro veces por segundo (lo piden varias cosas en cada cuadro), y el color del cuarto: 1 = neutro.
const medida = { t: -1e9, k: 0.8, c: [1, 1, 1] };
function medir() {
  const t = performance.now(); if (t - medida.t < 250 && t >= medida.t) return medida; medida.t = t; medida.k = luz(); const m = muestraColor, c = medida.c; c[0] = c[1] = c[2] = 1;
  if (enCasa() && m.d) { let r = 1, g = 1, b = 1; for (let i = 0; i < m.d.length; i += 16) { r += m.d[i]; g += m.d[i + 1]; b += m.d[i + 2]; } const s = (r + g + b) / 3; c[0] = 1 + (r / s - 1) * 0.35; c[1] = 1 + (g / s - 1) * 0.35; c[2] = 1 + (b / s - 1) * 0.35; }
  return medida;
}
export const luzCasa = () => medir().k, tono = () => medir().c;
