// Lo que queda de una cosa rota: pocos pedazos grandes de ella misma que salen de su sitio, giran, caen y se quedan un
// rato, y un resto bajo que no tapa balas. Solo se ve: no viaja por la red ni cambia ninguna regla.
// Todo va en la arena y en los ejes de Three (z al revés), como las mallas de hechuras.js.
import { OJO } from '../world.js';
import { calidad } from '../armas/calidad.js';
import * as Arte from './arte.js';
import * as Sitio from './sitio.js';
import * as C3 from './cosas3d.js';
import { nube, TONO } from './huellas.js';

const VIDA = 16, TOPE = [4, 12, 20], CUANTOS = [2, 4, 5], az = (a, b) => a + Math.random() * (b - a);
export const lista = [];
const por = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/** Giro de `a` radianes alrededor del eje (x, y, z), ya de largo 1. */
export const giro = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
export const sobre = por;
const V = [0, 0, 0];
function gira(q, x, y, z) { // el punto (x, y, z) girado con q. Reusa V.
  const a = 2 * (q[1] * z - q[2] * y), b = 2 * (q[2] * x - q[0] * z), c = 2 * (q[0] * y - q[1] * x); V[0] = x + q[3] * a + q[1] * c - q[2] * b; V[1] = y + q[3] * b + q[2] * a - q[0] * c; V[2] = z + q[3] * c + q[0] * b - q[1] * a; return V;
}
const nuevo = (o, n, t) => ({ tipo: o.tipo, n, x: o.x, z: o.z, y: 0, q: o.q, e: t.e, pisa: t.pisa, cx: 0, cz: 0, vx: 0, vy: 0, vz: 0, w: [0, 0, 0], t: 0, sale: 0, mueve: false, quema: 0, som: null, giro: o.giro3, danos: null, ver: 0, foto: null, prof: 0, a: 1, de: o, pinta, toca: 0, pega: true, vis: false });
function pinta(ctx) { C3.pintar(ctx, this, this.a); }
/** Lo que queda en su sitio. */
export function resto(o) {
  const T = C3.trozos(o.tipo); if (!T || o.tipo === 'barril' || lista.some((p) => p.de === o && p.n === 0)) return;
  const p = nuevo(o, 0, T[0]); p.som = [o.som[0], o.som[1], o.som[2], 0.24]; lista.push(p);
}
/** Rompe la cosa o. de: { x, z } en la arena, el centro de la explosión que la rompió (si no hay, se abre desde adentro). */
export function romper(o, de) {
  const T = C3.trozos(o.tipo); if (!T) return false; resto(o); const q = calidad(), ba = o.tipo === 'barril', ini = ba ? 0 : 1, n = Math.min(CUANTOS[q], T.length - ini), fuerte = ba ? 1.25 : de ? 1.3 : o.tipo === 'muro' ? 0.55 : 0.8;
  for (let i = ini; i < ini + n; i++) {
    const t = T[i], p = nuevo(o, i, t), c = gira(o.q, t.c[0], t.c[1], t.c[2]); p.x = o.x + c[0]; p.y = c[1]; p.z = o.z - c[2]; p.casco = ba && i === 0; p.quema = ba ? (p.casco ? 0.62 : 0.8) : de ? 0.25 : 0;
    let ux = c[0], uz = -c[2], l = Math.hypot(ux, uz); if (l < 0.06) { const a = Math.atan2(o.x - Sitio.marco.x, o.z - Sitio.marco.z) + az(-1.3, 1.3); /* el casco nunca salta hacia el jugador */ ux = Math.sin(a); uz = Math.cos(a); l = 1; } ux /= l; uz /= l;
    if (de) { const ex = p.x - de.x, ez = p.z - de.z, d = Math.hypot(ex, ez) || 1; ux = ux * 0.45 + ex / d; uz = uz * 0.45 + ez / d; }
    if (o.tipo === 'muro' && !de) { const k = (i & 1 ? 1 : -1) * az(1.0, 1.5), g = gira(o.q, 0, 0, k); ux = ux * 0.45 + g[0]; uz = uz * 0.45 - g[2]; } // se va hacia adelante o hacia atrás: no cae encima de lo que quedó en pie
    const v = fuerte * az(1.1, 2.0); p.vx = ux * v; p.vz = uz * v; p.vy = fuerte * (p.casco ? 3.1 : az(1.2, 2.6)) * (o.tipo === 'muro' ? 0.6 : 1);
    const g = o.tipo === 'muro' ? 2.2 : 5; p.w = [-uz * g * az(0.4, 1) + az(-1, 1), az(-1.5, 1.5), -ux * g * az(0.4, 1) + az(-1, 1)]; p.mueve = true; lista.push(p);
  }
  for (let k = lista.filter((p) => p.n || p.casco).length - TOPE[q], i = 0; k > 0 && i < lista.length; i++) if ((lista[i].n || lista[i].casco) && !lista[i].sale) { lista[i].sale = 1e-3; k--; }
  return true;
}
/** Los restos se van solos, desvaneciéndose. */
export function despedir(o) { for (const p of lista) if ((!o || p.de === o) && !p.sale) p.sale = 1e-3; }
export function vaciar() { lista.length = 0; }
const EJES = [0, 0, 0, 0, 0, 0, 0, 0, 0];
function ejes(q) { for (let i = 0; i < 3; i++) { const v = gira(q, i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0); EJES[i * 3] = v[0]; EJES[i * 3 + 1] = v[1]; EJES[i * 3 + 2] = v[2]; } return EJES; }
function norma(q) { const l = Math.hypot(q[0], q[1], q[2], q[3]); q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l; return q; }
/** Cuánto sobresale hacia abajo desde su centro, como está girado: con sus puntas de verdad, para que ninguno quede en el aire. */
function apoyo(p, E) { const P = p.pisa; let m = 0; for (let i = 0; i < P.length; i += 3) { const y = -(E[1] * P[i] + E[4] * P[i + 1] + E[7] * P[i + 2]); if (y > m) m = y; } return m; }
export function actualizar(dt) {
  let polvo = 1; for (let i = lista.length - 1; i >= 0; i--) {
    const p = lista[i]; p.t += dt; if (p.t > VIDA && !p.sale && p.n + (p.casco ? 1 : 0) > 0) p.sale = 1e-3; if (p.sale && (p.sale += dt) > 1.2) { lista.splice(i, 1); continue; } p.a = p.sale ? 1 - p.sale / 1.2 : 1;
    if (!p.mueve) continue;
    p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const w = Math.hypot(...p.w); if (w > 1e-3) p.q = norma(por(giro(p.w[0] / w, p.w[1] / w, p.w[2] / w, w * dt), p.q));
    let E = ejes(p.q), h = apoyo(p, E); p.toca -= dt;
    if (p.y < h) { if (p.vy < -1.6 && p.pega && polvo-- > 0 && calidad()) { p.pega = false; nube(p.x, -OJO + 0.07, p.z, p.vx * 0.5, 0.1, p.vz * 0.5, 0.12 + p.e[0] * 0.3, p.tipo === 'muro' ? 0.6 : 0.3, az(0.8, 1.4), TONO.concreto, false, 0.7, 0.02); } /* el primer golpe contra el piso levanta polvo */ if (p.vy < -0.9 && p.toca <= 0) { p.w = p.w.map((v) => v * 0.55 + az(-1, 1) * Math.min(2, -p.vy * 0.4)); } p.y = h; p.vy = p.vy < -0.7 ? -p.vy * (p.casco ? 0.36 : 0.22) : 0; p.toca = 0.12; const f = Math.exp(-dt * (p.casco ? 1.0 : 7)); p.vx *= p.casco ? f : f * 0.94; p.vz *= p.casco ? f : f * 0.94; }
    if (p.toca <= 0) continue;
    // en el piso busca cómo quedar acostado: el casco sobre su lado y rodando; lo demás, sobre su cara más ancha
    let k = 0, falta; const A = p.w, am = Math.exp(-dt * 7);
    if (p.casco) {
      const x = E[3], y = E[4], z = E[5], l = Math.hypot(x, z) || 1e-3, an = Math.atan2(y, l), px = z / l, pz = -x / l, v = p.vx * px + -p.vz * pz; falta = Math.abs(an); // an: cuánto le falta para estar acostado
      p.q = norma(por(giro(px, 0, pz, an * (1 - Math.exp(-dt * 5))), p.q)); if (falta < 0.5) { const r = v * dt / 0.262, s = giro(x / l, 0, z / l, -r); p.q = norma(por(s, p.q)); const lat = p.vx * x / l - p.vz * z / l; p.vx -= x / l * lat * Math.min(1, dt * 6); p.vz += z / l * lat * Math.min(1, dt * 6); } for (k = 0; k < 3; k++) A[k] *= am; falta = falta > 0.03 ? 1 : 0;
    } else {
      let m = -9; for (let j = 0; j < 3; j++) { const s = Math.abs(E[j * 3 + 1]) - 1.25 * p.e[j] / Math.max(...p.e); if (s > m) { m = s; k = j; } }
      const s = E[k * 3 + 1] < 0 ? -1 : 1, x = E[k * 3] * s, y = Math.min(1, E[k * 3 + 1] * s), z = E[k * 3 + 2] * s, l = Math.hypot(x, z), an = Math.acos(y); if (l > 1e-4) p.q = norma(por(giro(-z / l, 0, x / l, Math.min(an * (1 - Math.exp(-dt * 8)), dt * 3.4)), p.q)); for (let j = 0; j < 3; j++) A[j] *= am; falta = an > 0.02;
    }
    E = ejes(p.q); h = apoyo(p, E); if (p.vy <= 0 && p.y - h < 0.06) p.y = h;
    if (!falta && Math.hypot(p.vx, p.vz) < 0.06 && Math.abs(p.vy) < 0.1 && Math.hypot(...A) < 0.25) { p.mueve = false; p.ver++; p.w = [0, 0, 0]; }
  }
}
/** La mancha de cada pedazo en el piso: se aleja y se aclara cuando el pedazo está en el aire. */
export function sombras(ctx, corre) {
  for (const p of lista) {
    if (!p.vis || p.som) continue; const E = ejes(p.q), h = Math.max(0, p.y - apoyo(p, E)); let k = 0, L = -1; for (let j = 0; j < 3; j++) { const l = Math.hypot(E[j * 3], E[j * 3 + 2]) * p.e[j]; if (l > L) { L = l; k = j; } }
    const l = Math.hypot(E[k * 3], E[k * 3 + 2]) || 1, ux = E[k * 3] / l, uz = -E[k * 3 + 2] / l; let b = 0; for (let j = 0; j < 3; j++) if (j !== k) b += Math.abs(E[j * 3] * uz + E[j * 3 + 2] * ux) * p.e[j];
    const q = Sitio.aqui(p.x + corre[0] * p.y * 0.8, p.z - corre[1] * p.y * 0.8), x = q.x, z = q.z, m = Sitio.marco; Arte.sombraPiso(ctx, x, z, ux * m.c - uz * m.s, uz * m.c + ux * m.s, L * (p.casco ? 0.9 : 0.95) - h * 0.05 + 0.02, Math.max(0.05, b * (p.casco ? 0.85 : 0.95)) + 0.02, p.casco || p.tipo === 'muro', p.a / (1 + h * 7));
  }
}
