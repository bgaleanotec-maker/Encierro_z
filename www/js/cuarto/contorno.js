// El contorno del cuarto: a qué distancia se acaba el piso en cada rumbo, y qué hay ahí (pared, mueble o paso).
//
// El jugador repasa con la mira la línea donde se acaba el piso. Cada punto da una distancia exacta (altura del celular
// e inclinación). Con esos puntos se buscan las paredes: casi todos los cuartos tienen lados a escuadra, así que se halla
// el giro del cuarto y, en cada uno de los cuatro lados, la línea más lejana que de verdad se repasó. Lo que queda bien
// adelante de esa línea es un mueble; lo que se va mucho más allá, un paso (la puerta o el pasillo).
//
// Solo cuentas, sin pantalla ni cámara: se prueba en Node (tests/cuarto/contorno.mjs).
const TAU = Math.PI * 2;
export const SECTORES = 120, PASO = TAU / SECTORES; // 3° cada uno
const MUESTRAS = 7;
export const PARED = 1, MUEBLE = 2, PASILLO = 3;    // 0 = sin repasar
const vuelta = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export const sectorDe = (yaw) => ((Math.round(yaw / PASO) % SECTORES) + SECTORES) % SECTORES;
export const rumboDe = (i) => vuelta(i * PASO);
const mediana = (v) => { const s = v.slice().sort((a, b) => a - b), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };

export function nuevo() {
  return { s: Array.from({ length: SECTORES }, () => ({ v: [], trazo: 0 })), d: new Float32Array(SECTORES), que: new Uint8Array(SECTORES),
    fondo: new Float32Array(SECTORES), fijo: new Uint8Array(SECTORES), altos: new Map(), lados: [], muebles: [], pasos: [], trazo: 0, previo: null, giro: 0, hecho: false };
}
export function empezarTrazo(c) { c.trazo++; c.previo = null; }
export function soltarTrazo(c) { c.previo = null; }

/** Un punto del borde: rumbo y distancia. Repasar otra vez una parte la corrige: vale el trazo más nuevo. */
export function anotar(c, yaw, d) {
  const p = c.previo; c.previo = { yaw, d };
  let pasos = 1, da = 0;
  if (p) { da = vuelta(yaw - p.yaw); pasos = Math.min(12, Math.max(1, Math.ceil(Math.abs(da) / (PASO * 0.9)))); if (Math.abs(da) > 0.5) { pasos = 1; da = 0; } }
  for (let k = pasos - 1; k >= 0; k--) { // entre dos cuadros pudo saltarse sectores: se llenan en línea
    const q = k / pasos, i = sectorDe(yaw - da * q), s = c.s[i];
    if (s.trazo !== c.trazo) { s.v.length = 0; s.trazo = c.trazo; c.fijo[i] = 0; }
    if (s.v.length >= MUESTRAS) s.v.shift();
    s.v.push(p && da ? d + (p.d - d) * q : d);
  }
  c.hecho = false;
}

/** Cuánto del giro se ha repasado, en radianes. */
export function repasado(c) { let n = 0; for (const s of c.s) if (s.v.length) n++; return n * PASO; }

/** Busca paredes, muebles y pasos con lo repasado. Se puede llamar cuantas veces se quiera (unos 0,2 ms). */
export function analizar(c) {
  const d = c.d, n = SECTORES, X = new Float32Array(n), Z = new Float32Array(n), dir = new Float32Array(n).fill(NaN), L = new Float32Array(n);
  let hay = 0;
  for (let i = 0; i < n; i++) {
    const v = c.s[i].v; d[i] = v.length ? mediana(v) : 0; if (!d[i]) { c.que[i] = 0; continue; }
    hay++; const a = i * PASO; X[i] = Math.sin(a) * d[i]; Z[i] = Math.cos(a) * d[i];
  }
  c.lados = []; c.muebles = []; c.pasos = []; c.hecho = true; c.fondo.fill(0);
  if (!hay) return c;
  // 1. Hacia dónde va el borde en cada punto, mirando los vecinos. En un salto (orilla de un mueble) no hay dirección.
  let C = 0, S = 0;
  for (let i = 0; i < n; i++) {
    if (!d[i]) continue;
    let a = i, b = i; for (let k = 0; k < 2 && d[(a + n - 1) % n]; k++) a = (a + n - 1) % n; for (let k = 0; k < 2 && d[(b + 1) % n]; k++) b = (b + 1) % n;
    if (a === b) continue;
    const dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz), m = Math.min(d[a], d[b]);
    if (Math.abs(d[a] - d[b]) > 0.22 * m + l * 0.9) continue;
    dir[i] = Math.atan2(dx, dz); L[i] = Math.min(0.5, d[i] * PASO * 1.4);
    C += Math.cos(dir[i] * 4) * L[i]; S += Math.sin(dir[i] * 4) * L[i];
  }
  const giro = Math.atan2(S, C) / 4; c.giro = giro; // los lados van a escuadra: el ángulo se repite cada cuarto de vuelta
  // 2. Cada lado: la línea más lejana con suficiente borde repasado encima.
  for (let k = 0; k < 4; k++) {
    const normal = vuelta(giro + k * Math.PI / 2), u = [];
    for (let i = 0; i < n; i++) {
      if (!d[i] || Number.isNaN(dir[i])) continue;
      const q = vuelta(i * PASO - normal); if (Math.abs(q) > 1.36) continue;
      const t = Math.abs(Math.sin(dir[i] - normal)); if (t < 0.8) continue; // ese pedazo no corre a lo largo de este lado
      u.push({ u: d[i] * Math.cos(q), l: L[i] / Math.max(0.35, Math.cos(q)), tol: 0.12 + 0.05 * d[i] });
    }
    if (!u.length) continue;
    let mejor = 0; for (const p of u) { p.s = 0; for (const q of u) if (Math.abs(q.u - p.u) < p.tol) p.s += q.l; mejor = Math.max(mejor, p.s); }
    let D = 0; const pide = Math.max(0.45, mejor * 0.3); for (const p of u) if (p.s >= pide && p.u > D) D = p.u;
    if (!D) continue;
    let s = 0, t = 0; for (const p of u) if (Math.abs(p.u - D) < p.tol * 1.3) { s += p.u * p.l; t += p.l; }
    c.lados.push({ normal, d: s / t, largo: t });
  }
  // 3. Qué es cada sector: se compara con la pared que debería haber ahí.
  for (let i = 0; i < n; i++) {
    const e = paredEn(c, i * PASO); c.fondo[i] = e === Infinity ? 0 : e;
    if (!d[i]) { c.que[i] = 0; continue; }
    if (c.fijo[i]) { c.que[i] = c.fijo[i]; continue; } // lo dijo el jugador
    c.que[i] = e === Infinity ? PARED : d[i] < e - Math.max(0.3, e * 0.11) ? MUEBLE : d[i] > e + Math.max(0.6, e * 0.2) ? PASILLO : PARED;
  }
  limpiarSueltos(c);
  for (const t of tramos(c, MUEBLE)) {
    let m = Infinity, f = 0; for (const i of t) { m = Math.min(m, d[i]); f = Math.max(f, c.fondo[i]); }
    const a0 = (t[0] - 0.5) * PASO, abre = t.length * PASO, ancho = 2 * m * Math.tan(Math.min(1.3, abre / 2));
    if (ancho > 3.4 && !t.some((i) => c.fijo[i])) { for (const i of t) c.que[i] = PARED; continue; } // tan ancho es un muro que entra al cuarto
    const clave = t[t.length >> 1]; let alto = 0; for (const [k, v] of c.altos) if (t.includes(k)) alto = v;
    c.muebles.push({ a0, a1: a0 + abre, centro: vuelta(a0 + abre / 2), abre, d: m, ancho, alto: alto || (ancho < 0.7 ? 0.85 : 0.75), fondo: Math.max(0, f - m), clave });
  }
  for (const t of tramos(c, PASILLO)) { const a0 = (t[0] - 0.5) * PASO, abre = t.length * PASO; let m = 0; for (const i of t) m = Math.max(m, c.fondo[i] || d[i]); c.pasos.push({ a0, a1: a0 + abre, centro: vuelta(a0 + abre / 2), abre, d: m, ancho: 2 * m * Math.tan(Math.min(1.3, abre / 2)) }); }
  return c;
}
/** Distancia a la pared en ese rumbo según los lados hallados (Infinity si por ahí no hay lado). */
export function paredEn(c, yaw) {
  let e = Infinity; for (const l of c.lados) { const q = Math.cos(vuelta(yaw - l.normal)); if (q > 0.16) e = Math.min(e, l.d / q); }
  return e;
}
function limpiarSueltos(c) { // un solo sector distinto a sus dos vecinos es pulso de la mano, no un mueble
  const q = c.que, n = SECTORES;
  for (let i = 0; i < n; i++) { const a = q[(i + n - 1) % n], b = q[(i + 1) % n]; if (q[i] && !c.fijo[i] && a && a === b && q[i] !== a) q[i] = a; }
}
/** Grupos de sectores seguidos del mismo tipo, aunque crucen el 0. */
function tramos(c, tipo) {
  const n = SECTORES, r = []; let ini = 0; while (ini < n && c.que[ini] === tipo) ini++; if (ini === n) return [Array.from({ length: n }, (_, i) => i)];
  for (let k = 1, t = null; k <= n; k++) { const i = (ini + k) % n; if (c.que[i] === tipo) { if (!t) r.push(t = []); t.push(i); } else t = null; }
  return r;
}

/** El jugador dice que lo que hay en ese rumbo no es un mueble (o sí lo es). Devuelve qué quedó. */
export function cambiar(c, yaw) {
  const i = sectorDe(yaw), q = c.que[i]; if (!q) return 0;
  const nuevo = q === MUEBLE ? PARED : MUEBLE;
  let a = i, b = i; const n = SECTORES;
  for (let k = 0; k < n && c.que[(a + n - 1) % n] === q && (q === MUEBLE || k < 3); k++) a = (a + n - 1) % n;
  for (let k = 0; k < n && c.que[(b + 1) % n] === q && (q === MUEBLE || k < 3); k++) b = (b + 1) % n;
  for (let k = a; ; k = (k + 1) % n) { c.fijo[k] = nuevo; if (k === b) break; }
  analizar(c); return nuevo;
}
/** El mueble que queda en ese rumbo, o null. */
export function muebleEn(c, yaw, margen = 0) { for (const m of c.muebles) if (Math.abs(vuelta(yaw - m.centro)) <= m.abre / 2 + margen) return m; return null; }
export function ponerAlto(c, m, alto) { const a = Math.max(0.25, Math.min(2.2, alto)); for (const k of [...c.altos.keys()]) if (muebleEn(c, k * PASO) === m) c.altos.delete(k); c.altos.set(m.clave % SECTORES, a); m.alto = a; return a; }

/**
 * Distancia a la pared en ese rumbo, ya sin los muebles (detrás de un mueble sigue habiendo cuarto). null: no se repasó
 * ni hay cómo saberlo. Entre lados a escuadra la línea es continua, así que una bala o un zombi no ven escalones.
 */
export function pared(c, yaw) {
  const i = sectorDe(yaw), q = c.que[i]; if (!q) return null;
  const e = paredEn(c, yaw);
  if (q === MUEBLE) return e === Infinity ? c.d[i] : e;
  if (q === PASILLO) return Math.min(c.d[i], e + 1.2);
  if (e !== Infinity && Math.abs(e - c.d[i]) < Math.max(0.3, e * 0.12)) return e;
  const p = yaw / PASO - Math.floor(yaw / PASO + 0.5), j = (i + (p < 0 ? SECTORES - 1 : 1)) % SECTORES; // entre dos medidas
  return c.que[j] && c.que[j] !== MUEBLE && c.que[j] !== PASILLO ? c.d[i] + (c.d[j] - c.d[i]) * Math.abs(p) : c.d[i];
}
