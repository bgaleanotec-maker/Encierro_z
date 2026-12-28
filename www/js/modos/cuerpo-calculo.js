// Guerra en el mismo cuarto: el cuerpo del rival por partes y quién es quién. Cálculos puros (sin DOM ni red).
//
// Los 33 puntos de postura (deteccion/personas.js) se guardan como ángulos, igual que la caja de la persona
// (guerra-cuarto-calculo.js): así siguen sobre ella aunque el celular gire o se haga zoom entre una imagen y otra.
// Partes: 'cabeza', 'torso', 'brazoD', 'brazoI', 'piernaD', 'piernaI' (la derecha y la izquierda de la persona).
import { wrap } from './guerra-cuarto-calculo.js';

// ------------------------------------------------------------ puntos <-> ángulos
/** Puntos de pantalla (video sin zoom) -> ángulos. o: { W, H, focal, yaw, pitch, roll } al capturar la imagen. */
export function cuerpoAAngulos(pts, o) {
  const cr = Math.cos(o.roll || 0), sr = Math.sin(o.roll || 0);
  return pts.map((p) => {
    const dx = p.x - o.W / 2, dy = p.y - o.H / 2, fuera = p.x < 0 || p.y < 0 || p.x > o.W || p.y > o.H; // lo que no sale en la imagen, el modelo lo imagina
    return { a: wrap(o.yaw + Math.atan((dx * cr + dy * sr) / o.focal)), e: o.pitch - Math.atan((dy * cr - dx * sr) / o.focal), v: fuera ? 0 : p.v };
  });
}
/** Ángulos -> puntos en la pantalla de ahora. o: { cx, cy, focal (con zoom), yaw, pitch }; giro: lo que se ha movido desde entonces (rad). */
export function cuerpoAPantalla(q, o, giro) {
  const r = [];
  for (const p of q) {
    const da = wrap(p.a + (giro || 0) - o.yaw);
    if (Math.abs(da) > 1.3) return null;
    r.push({ x: o.cx + o.focal * Math.tan(da), y: o.cy + o.focal * Math.tan(Math.max(-1.3, Math.min(1.3, o.pitch - p.e))), v: p.v });
  }
  return r;
}
/** Quita el temblor: mezcla con los anteriores, menos cuanto más se movió. */
export function suavizar(antes, nuevo, giro) {
  if (!antes || antes.length !== nuevo.length) return nuevo;
  return nuevo.map((p, i) => {
    const q = antes[i], da = wrap(p.a - q.a - (giro || 0)), de = p.e - q.e, k = Math.min(1, 0.45 + Math.hypot(da, de) * 14);
    return { a: wrap(p.a - da * (1 - k)), e: p.e - de * (1 - k), v: q.v + (p.v - q.v) * 0.6 };
  });
}

// ------------------------------------------------------------ partes
const VE = 0.5;                        // de aquí para abajo el modelo no está seguro de ese punto
const HOMBRO = 0.36, TRONCO = 0.50;    // m entre hombros, y de hombros a caderas
export const PARTES = ['cabeza', 'torso', 'brazoD', 'brazoI', 'piernaD', 'piernaI'];
const HUESOS = { brazoI: [11, 13, 15, 19], brazoD: [12, 14, 16, 20], piernaI: [23, 25, 27, 31], piernaD: [24, 26, 28, 32] };
const GRUESO = { brazoI: [0.075, 0.06, 0.05], brazoD: [0.075, 0.06, 0.05], piernaI: [0.11, 0.08, 0.06], piernaD: [0.11, 0.08, 0.06] }; // m
const medio = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) });

/**
 * De los puntos en pantalla a las partes: { u (px por metro), cabeza: { x, y, r } | null, torso: [hI, hD, cD, cI], tramos:
 * [{ parte, i, a, b, r }] }. null si no se ven los hombros: sin ellos no se sabe cómo está parada la persona.
 * alto: alto de la persona entera en px, si se sabe (la caja): evita que de lado se vea angosta y se crea lejos.
 */
export function partesDe(p, alto) {
  if (!p || p.length < 33 || !(p[11].v > VE) || !(p[12].v > VE)) return null;
  const hom = medio(p[11], p[12]), conCadera = p[23].v > VE && p[24].v > VE;
  const ancho = Math.hypot(p[11].x - p[12].x, p[11].y - p[12].y), cad = conCadera ? medio(p[23], p[24]) : null;
  const u = Math.max(ancho / HOMBRO * 0.9, cad ? Math.hypot(cad.x - hom.x, cad.y - hom.y) / TRONCO : 0, alto ? alto / 1.75 * 0.75 : 0);
  if (!(u > 8)) return null;
  // sin caderas a la vista (muy cerca), el torso sigue derecho hacia abajo
  const cI = conCadera ? p[23] : { x: p[11].x * 0.8 + hom.x * 0.2, y: p[11].y + TRONCO * u }, cD = conCadera ? p[24] : { x: p[12].x * 0.8 + hom.x * 0.2, y: p[12].y + TRONCO * u };
  const r = { u, hombros: hom, cadera: cad || medio({ ...cI, v: 1 }, { ...cD, v: 1 }), cabeza: null, torso: [p[11], p[12], cD, cI], tramos: [] };
  // la cabeza: entre las orejas; de espaldas la nariz no se ve
  if (p[7].v > VE || p[8].v > VE || p[0].v > VE) {
    const c = p[7].v > VE && p[8].v > VE ? medio(p[7], p[8]) : p[0].v > VE ? p[0] : p[7].v > p[8].v ? p[7] : p[8];
    r.cabeza = { x: c.x, y: c.y - 0.03 * u, r: 0.135 * u };
  }
  for (const n in HUESOS) {
    const h = HUESOS[n];
    for (let i = 0; i < 3; i++) if (p[h[i]].v > VE && p[h[i + 1]].v > VE) r.tramos.push({ parte: n, i, a: p[h[i]], b: p[h[i + 1]], r: GRUESO[n][i] * u });
  }
  return r;
}
function aTramo(px, py, a, b) { // distancia al segmento y en qué punto de él (0..1)
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l)) : 0;
  return { d: Math.hypot(px - a.x - dx * t, py - a.y - dy * t), t };
}
/** Distancia (px) de un punto al torso; 0 si está dentro. */
function aTorso(q, px, py) {
  let dentro = false, d = Infinity;
  for (let i = 0, j = 3; i < 4; j = i++) {
    const a = q[i], b = q[j];
    if ((a.y > py) !== (b.y > py) && px < (b.x - a.x) * (py - a.y) / (b.y - a.y) + a.x) dentro = !dentro;
    d = Math.min(d, aTramo(px, py, a, b).d);
  }
  return dentro ? 0 : d;
}
const CHALECO = 0.06, ORDEN = { cabeza: 0, torso: 1 }; // m que sobresale el cuerpo de la línea hombros-caderas
/**
 * ¿Qué parte hay en (px, py)? ayuda: margen extra en metros (la imagen siempre va un poco atrasada).
 * Entre varias gana la cabeza, luego el torso (con el celular en las manos los brazos le quedan delante) y luego la más
 * cercana. Devuelve { parte, ancla } o null. El ancla sirve para dejar algo pegado ahí: ver sitioDe.
 */
export function parteEn(q, px, py, ayuda) {
  if (!q) return null;
  const m = (ayuda == null ? 0.05 : ayuda) * q.u, c = [];
  if (q.cabeza) { const d = Math.hypot(px - q.cabeza.x, py - q.cabeza.y) - q.cabeza.r; if (d <= m) c.push({ parte: 'cabeza', d, o: ORDEN.cabeza }); }
  { const d = aTorso(q.torso, px, py) - CHALECO * q.u; if (d <= m) c.push({ parte: 'torso', d, o: ORDEN.torso }); }
  for (const s of q.tramos) { const k = aTramo(px, py, s.a, s.b), d = k.d - s.r; if (d <= m) c.push({ parte: s.parte, d, o: 2, i: s.i }); }
  if (!c.length) return null;
  // justo en una parte manda sobre rozar otra más importante
  c.sort((a, b) => (a.d > 0 ? 1 : 0) - (b.d > 0 ? 1 : 0) || a.o - b.o || a.d - b.d);
  return { parte: c[0].parte, ancla: anclar(q, c[0].parte, px, py, c[0].i) };
}
/** Un sitio del cuerpo, dicho desde el cuerpo mismo. */
export function anclar(q, parte, px, py, i) {
  if (parte === 'cabeza' && q.cabeza) return { parte, x: (px - q.cabeza.x) / q.u, y: (py - q.cabeza.y) / q.u };
  if (parte === 'torso' || parte === 'cabeza') { // entre hombros y caderas: s a lo ancho, t a lo alto
    const [hI, hD, cD, cI] = q.torso, m = q.hombros, c = q.cadera, ex = c.x - m.x, ey = c.y - m.y, l = ex * ex + ey * ey || 1;
    const t = ((px - m.x) * ex + (py - m.y) * ey) / l, ax = (hD.x - hI.x) * (1 - t) + (cD.x - cI.x) * t, ay = (hD.y - hI.y) * (1 - t) + (cD.y - cI.y) * t, w = ax * ax + ay * ay || 1;
    return { parte: 'torso', t, s: ((px - m.x - ex * t) * ax + (py - m.y - ey * t) * ay) / w };
  }
  let mejor = null;
  for (const s of q.tramos) { if (s.parte !== parte || (i !== undefined && s.i !== i)) continue; const k = aTramo(px, py, s.a, s.b); if (!mejor || k.d < mejor.d) mejor = { d: k.d, i: s.i, t: k.t }; }
  return mejor ? { parte, i: mejor.i, t: mejor.t } : { parte, i: i || 0, t: 0.5 };
}
/** El mismo sitio, con el cuerpo como está ahora: { x, y, ang } o null si esa parte ya no se ve. */
export function sitioDe(q, k) {
  if (!q || !k) return null;
  if (k.parte === 'cabeza') return q.cabeza && { x: q.cabeza.x + k.x * q.u, y: q.cabeza.y + k.y * q.u, ang: 0 };
  if (k.parte === 'torso') {
    const [hI, hD, cD, cI] = q.torso, m = q.hombros, c = q.cadera;
    const ax = (hD.x - hI.x) * (1 - k.t) + (cD.x - cI.x) * k.t, ay = (hD.y - hI.y) * (1 - k.t) + (cD.y - cI.y) * k.t;
    return { x: m.x + (c.x - m.x) * k.t + ax * k.s, y: m.y + (c.y - m.y) * k.t + ay * k.s, ang: Math.atan2(c.y - m.y, c.x - m.x) - Math.PI / 2 };
  }
  const s = q.tramos.find((x) => x.parte === k.parte && x.i === k.i);
  return s ? { x: s.a.x + (s.b.x - s.a.x) * k.t, y: s.a.y + (s.b.y - s.a.y) * k.t, ang: Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x) - Math.PI / 2 } : null;
}
/** De la parte a la zona de daño que ya conoce el juego. */
export function zonaDe(parte) { return parte === 'cabeza' ? 'cabeza' : parte === 'torso' || !parte ? 'cuerpo' : parte.startsWith('brazo') ? 'brazo' : 'pierna'; }

// ------------------------------------------------------------ ¿cuál de las personas trae el otro celular?
// Sin mirar caras: la línea entre dos celulares es una sola. Si yo veo a alguien en el rumbo a y a d metros, y el celular de
// Leo ve a alguien (yo) en el rumbo b, esa línea cuadra solo si esa persona es Leo, y desde allá se ve igual de lejos.
// Con otra que pase por ahí, no. Los rumbos se comparan sabiendo cuánto difieren los marcos de los dos celulares (K):
//   entre dos    cada uno puso su cero mirando al otro («¡Lo veo!»): K empieza en 0
//   entre más    todos pusieron su cero en la misma pared: cada uno ve al otro en el rumbo contrario, K = π
// y K se va corrigiendo sola (los giroscopios derivan) mientras no hay dudas: una persona a la vista en cada celular.
export const NO_CUADRA = 0.36;                          // rad: por encima, no es él
const RUMBO = 0.12, LEJOS = 0.22, CUADRA = 2, CLARO = 1.1; // cuánto pesa un error de rumbo (rad) y uno de distancia (log)
const K_AJUSTE = 0.06, K_TOPE = 0.6;
const FIRME_MS = 4000;                                  // cuánto dura la certeza de que una de las personas que él ve soy yo
export function nuevoTestigo(K) { return { K, K0: K, b: [], t: -1e9, yo: null, tYo: -1e9 }; }
/** Lo que me contó el otro celular: las personas que ve, [{ a (rad), d (m) }]. */
export function oirTestigo(w, personas, ahora) {
  w.b = personas; w.t = ahora;
  if (!w.yo) return; // sigue a la que soy yo mientras se mueva de a poco
  let m = null; for (const q of personas) if (!m || Math.abs(wrap(q.a - w.yo.a)) < Math.abs(wrap(m.a - w.yo.a))) m = q;
  w.yo = m && Math.abs(wrap(m.a - w.yo.a)) < 0.2 ? m : null;
}
/** Cuánto se aparta una persona que veo de lo que dice ese celular: 0 = igual. null: no dice nada útil. */
export function desvio(w, p, ahora) {
  if (!w || ahora - w.t > 700 || !w.b.length) return null;
  let m = Infinity;
  for (const q of w.b) { const e = Math.abs(wrap(p.a - q.a - w.K)); if (e < NO_CUADRA) m = Math.min(m, e / RUMBO + (p.d > 0 && q.d > 0 ? Math.abs(Math.log(p.d / q.d)) / LEJOS : 0)); }
  return m;
}
export function ajustarTestigo(w, a, ahora) {
  if (!w || w.b.length !== 1 || ahora - w.t > 400) return;
  const e = wrap(a - w.b[0].a - w.K);
  if (Math.abs(e) < NO_CUADRA) w.K = wrap(w.K0 + Math.max(-K_TOPE, Math.min(K_TOPE, wrap(w.K + e * K_AJUSTE - w.K0))));
}
/**
 * Con lo que dice el celular del rival: para cada persona, 1 (es él), -1 (no es él) o 0 (no se sabe).
 * Se descarta a alguien cuando otra persona de la imagen cuadra claramente mejor, o cuando hace nada estuvo claro cuál de
 * las que él ve soy yo y esa línea va para otro lado. Ante la duda, todas valen: nunca se deja al rival sin poder darle.
 */
export function quienEs(w, personas, ahora) {
  const d = personas.map((p) => desvio(w, p, ahora));
  let i = -1; d.forEach((x, k) => { if (x !== null && x < CUADRA && (i < 0 || x < d[i])) i = k; });
  if (i < 0) return personas.map((p) => (w && w.yo && ahora - w.t < 700 && ahora - w.tYo < FIRME_MS && Math.abs(wrap(p.a - w.yo.a - w.K)) > NO_CUADRA ? -1 : 0));
  const v = d.map((x) => (x - d[i] > CLARO ? -1 : 0));
  if (v.every((x, k) => k === i || x < 0)) {
    v[i] = 1; const e = (q) => Math.abs(wrap(personas[i].a - q.a - w.K));
    w.yo = w.b.reduce((m, q) => (!m || e(q) < e(m) ? q : m), null); w.tYo = ahora;
  }
  return v;
}
