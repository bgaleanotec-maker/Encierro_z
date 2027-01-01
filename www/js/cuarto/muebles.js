// Los muebles de verdad dentro de la partida (solo en Zombis con la cámara): tapan a lo que queda detrás, los zombis los
// rodean en vez de atravesarlos y las balas les pegan. Los muebles salen de lo que el jugador repasó (contorno.js).
//
// Cómo tapan: el juego se dibuja encima del video. Donde hay un mueble se borra lo dibujado que quede más lejos, y se ve
// la cámara, o sea el mueble real. Cuesta unos polígonos por cuadro; sin muebles no cuesta nada.
import { cam, OJO, proyectar } from '../world.js';
import { wrap } from '../aim.js';
import { contorno, Mu } from '../calibracion.js';
import { verCamara } from '../escenarios.js';
import { G } from '../game.js';

const PEDAZO = 0.16;    // rad: el mueble se parte en pedazos angostos para ordenarlos bien con los zombis
const CUERPO = 0.28;    // m: medio zombi; por dónde pasa sin meterse en el mueble
const CABE = 0.75;      // m libres entre el mueble y la pared para que quepa alguien detrás
const p0 = { x: 0, y: 0, d: 0, s: 0 }, p1 = { x: 0, y: 0, d: 0, s: 0 }, p2 = { x: 0, y: 0, d: 0, s: 0 }, p3 = { x: 0, y: 0, d: 0, s: 0 };

/** En Guerra los muebles no cuentan: taparían al rival en un celular y en el otro no. */
export const hay = () => contorno.usa && contorno.c.muebles.length > 0 && !G.modo && !G.coop && verCamara();

let pedazos = [], deN = -1;
function partes() {
  if (deN === contorno.n) return pedazos;
  deN = contorno.n; pedazos = [];
  for (const m of contorno.c.muebles) {
    const n = Math.max(1, Math.ceil(m.abre / PEDAZO));
    for (let i = 0; i < n; i++) { const a = m.a0 + m.abre * i / n, b = m.a0 + m.abre * (i + 1) / n; pedazos.push({ m, a, b, c: (a + b) / 2, prof: 0, vis: false, x0: 0, x1: 0, ya: 0, yb: 0, ta: 0, tb: 0, pinta: borrar, primero: !i, ultimo: i === n - 1 }); }
  }
  return pedazos;
}
function maquetar(o) {
  const d = o.m.d, f = (a, y, p) => proyectar(Math.sin(a) * d, y - OJO, Math.cos(a) * d, p, 0.25);
  o.vis = false;
  if (Math.abs(wrap(o.c - cam.yaw)) > 1.5 || !f(o.a, 0, p0) || !f(o.b, 0, p1) || !f(o.b, o.m.alto, p2) || !f(o.a, o.m.alto, p3)) return false;
  o.x0 = p0.x; o.ya = p0.y; o.x1 = p1.x; o.yb = p1.y; o.tb = p2.y; o.ta = p3.y; o.xb = p2.x; o.xa = p3.x;
  o.prof = Math.sin(o.c) * d * cam.fx - OJO * cam.fy + Math.cos(o.c) * d * cam.fz;
  return o.vis = true;
}
/** Borra lo que ya se pintó detrás de este pedazo de mueble. El borde de arriba se desvanece: el alto es aproximado. */
function borrar(ctx) {
  const o = this, s = Math.max(3, Math.abs(o.ya - o.ta) * 0.03);
  ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1;
  const poli = (ta, tb, ba, bb) => { ctx.beginPath(); ctx.moveTo(o.xa - 0.6, ta); ctx.lineTo(o.xb + 0.6, tb); ctx.lineTo(o.x1 + 0.6, bb); ctx.lineTo(o.x0 - 0.6, ba); ctx.fill(); };
  ctx.fillStyle = '#000'; poli(o.ta + s, o.tb + s, o.ya, o.yb);
  ctx.globalAlpha = 0.66; poli(o.ta + s * 0.5, o.tb + s * 0.5, o.ta + s, o.tb + s); ctx.globalAlpha = 0.33; poli(o.ta, o.tb, o.ta + s * 0.5, o.tb + s * 0.5);
  ctx.restore();
}
/** Suma los muebles a las figuras que se dibujan de lejos a cerca (destruccion/index.js > intercalar). */
export function juntar(lista) { if (hay()) for (const o of partes()) if (maquetar(o)) lista.push(o); }

// ------------------------------------------------------------------ zombis
/** Por dónde sale el que iba a quedar metido en un mueble: detrás si cabe alguien, o al lado. */
export function acomodar(e) {
  e.mueble = null; if (!hay()) return;
  for (const m of contorno.c.muebles) {
    const q = wrap(e.a - m.centro), lado = m.abre / 2 + CUERPO / m.d;
    if (Math.abs(q) > lado) continue;
    if (m.fondo >= CABE) { e.d = Math.max(m.d + CABE * 0.6, Math.min(e.d, m.d + m.fondo - 0.1)); return; }
    e.a = wrap(m.centro + (q >= 0 ? 1 : -1) * (lado + 0.02)); return;
  }
}
/** Cada paso: el que está detrás de un mueble lo rodea por el lado más corto. v: su velocidad (m/s). */
export function rodear(e, dt, v) {
  for (const m of contorno.c.muebles) {
    if (e.d < m.d - 0.05) continue; // ya lo pasó
    const q = wrap(e.a - m.centro), lado = m.abre / 2 + CUERPO / m.d;
    if (Math.abs(q) >= lado) { if (e.mueble === m) e.mueble = null; continue; }
    if (e.mueble !== m) { e.mueble = m; e.porMueble = q >= 0 ? 1 : -1; }
    const atras = m.fondo >= CABE ? m.d + CABE * 0.55 : m.d; // no se acerca más mientras no salga de detrás
    if (e.d < atras) e.d = Math.min(atras, e.d + v * dt * 1.6);
    e.a = wrap(e.a + e.porMueble * Math.max(0.5, v) * 1.15 * dt / Math.max(1, e.d));
    return;
  }
}
/** ¿Se puede poner algo del juego ahí sin que quede encima de un mueble? */
export function libre(x, z) {
  if (!hay()) return true;
  const a = Math.atan2(x, z), d = Math.hypot(x, z);
  return !contorno.c.muebles.some((m) => d > m.d - 0.5 && Math.abs(wrap(a - m.centro)) < m.abre / 2 + 0.45 / m.d);
}

// ------------------------------------------------------------------ balas
const s = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, d: 0, mat: 'madera', l: true };
/** Dónde le pega al mueble la bala que va en (dx, dy, dz) unitario, si le pega antes de tope metros. */
export function golpe(dx, dy, dz, tope = Infinity) {
  if (!hay()) return null;
  const h = Math.hypot(dx, dz); if (h < 0.05) return null;
  const a = Math.atan2(dx, dz); let m = null, t = tope, arriba = false;
  for (const q of contorno.c.muebles) {
    if (Math.abs(wrap(a - q.centro)) > q.abre / 2) continue;
    const k = q.d / h, y = OJO + dy * k; if (k >= t) continue;
    if (y >= 0 && y <= q.alto) { m = q; t = k; arriba = false; continue; }
    if (y > q.alto && dy < -0.01) { const w = (OJO - q.alto) / -dy, r = w * h; if (r > q.d && r < q.d + Math.min(0.8, Math.max(0.35, q.fondo)) && w < t) { m = q; t = w; arriba = true; } } // le pega al asiento o a la mesa
  }
  if (!m) return null;
  s.d = t; s.x = dx * t; s.y = dy * t; s.z = dz * t; s.nx = arriba ? 0 : -dx / h; s.nz = arriba ? 0 : -dz / h; s.ny = arriba ? 1 : 0;
  return s;
}
/** ¿Un mueble para esta bala antes de llegar a donde apunta? Da la profundidad en pantalla para compararla con un zombi. */
export function tapa(dx, dy, dz) { const g = golpe(dx, dy, dz); return g ? { g, prof: g.x * cam.fx + g.y * cam.fy + g.z * cam.fz } : null; }
Object.assign(Mu, { hay, juntar, acomodar, rodear, libre, golpe, tapa });
