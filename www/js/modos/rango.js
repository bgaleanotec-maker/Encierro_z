// Rango: Recluta a General. Sube jugando Guerra y, menos, con las misiones del mes, los retos y Zombis (carrera/); nunca
// baja, no se compra y no da ninguna ventaja: se ve en la sala, en la presentación y en el final. Se guarda en el celular.
import { t } from '../i18n.js';

const CLAVE = 'sv.rango.v1';
export const NIVELES = [0, 200, 600, 1300, 2400, 4000, 6500, 10000]; // puntos para llegar a cada rango
export const PUNTOS = { ganar: 100, perder: 40, empate: 60, baja: 10, cabeza: 5 }, TOPE_PARTIDA = 260; // perder también suma
let d = null;
function datos() {
  if (d) return d;
  d = { x: 0, j: 0, g: 0 };
  try { const o = JSON.parse(localStorage.getItem(CLAVE) || 'null'); if (o) for (const k in d) if (o[k] > 0 && Number.isFinite(+o[k])) d[k] = Math.floor(+o[k]); } catch (e) { /* nada */ }
  return d;
}
export function rangoDe(x) { let n = 0; while (n < NIVELES.length - 1 && x >= NIVELES[n + 1]) n++; return n; }
export function valido(n) { return Math.max(0, Math.min(NIVELES.length - 1, n | 0)); }
/** { n: rango (0-7), x: puntos, de, a: tramo del rango (a = 0 en el último), k: avance 0-1, jugadas, ganadas } */
export function mio() {
  const o = datos(), n = rangoDe(o.x), de = NIVELES[n], a = NIVELES[n + 1] || 0;
  return { n, x: o.x, de, a, k: a ? (o.x - de) / (a - de) : 1, jugadas: o.j, ganadas: o.g };
}
/** Terminó una partida de Guerra. r: { gano, empate, bajas, cabezas, mitad: contra la máquina suma la mitad }. Devuelve { sumo, antes, ahora }. */
export function sumar(r) {
  const o = datos(), antes = mio();
  const sumo = Math.ceil((r.mitad ? 0.5 : 1) * Math.min(TOPE_PARTIDA, (r.empate ? PUNTOS.empate : r.gano ? PUNTOS.ganar : PUNTOS.perder) + PUNTOS.baja * Math.max(0, r.bajas | 0) + PUNTOS.cabeza * Math.max(0, r.cabezas | 0)));
  o.x += sumo; o.j++; if (r.gano && !r.empate) o.g++;
  try { localStorage.setItem(CLAVE, JSON.stringify(o)); } catch (e) { /* nada */ }
  return { sumo, antes, ahora: mio() };
}
/** Méritos que no salen de una Guerra: misiones del mes, retos y Zombis (carrera/). Devuelve lo mismo que sumar(). */
export function premiar(n) {
  const o = datos(), antes = mio(), sumo = Math.max(0, Math.min(2000, Math.floor(+n) || 0));
  o.x += sumo;
  try { localStorage.setItem(CLAVE, JSON.stringify(o)); } catch (e) { /* nada */ }
  return { sumo, antes, ahora: mio() };
}
export function nombreRango(n) { return t('rango.' + valido(n)); }
export function _reiniciar() { d = null; }

/** Insignia: el cerco con más arcos y barras a medida que se sube. */
export function insignia(c, n, x, y, r) {
  n = valido(n); const oro = n >= 5, color = oro ? '#ffb52e' : n >= 2 ? '#e8e2d2' : '#9aa19f', arcos = 1 + (n >> 1), barras = 1 + (n % 2) + (n >= 6 ? 1 : 0);
  c.save(); c.translate(x, y); c.fillStyle = 'rgba(7,9,10,0.9)'; c.beginPath(); c.arc(0, 0, r, 0, 6.2832); c.fill();
  c.lineWidth = r * 0.17; c.lineCap = 'butt';
  for (let i = 0; i < 4; i++) { const a = -Math.PI / 4 + i * Math.PI / 2 - Math.PI / 4; c.strokeStyle = i < arcos ? color : 'rgba(255,255,255,0.16)'; c.beginPath(); c.arc(0, 0, r * 0.86, a - 0.64, a + 0.64); c.stroke(); }
  c.strokeStyle = color; c.lineJoin = 'miter'; c.lineWidth = r * 0.17;
  for (let i = 0; i < barras; i++) { const b = r * (0.24 - 0.30 * i + 0.15 * (barras - 1)); c.beginPath(); c.moveTo(-r * 0.42, b + r * 0.16); c.lineTo(0, b - r * 0.20); c.lineTo(r * 0.42, b + r * 0.16); c.stroke(); }
  c.restore();
}
