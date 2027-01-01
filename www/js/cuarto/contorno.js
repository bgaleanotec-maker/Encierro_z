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

/** El ángulo de la cámara de este celular: 70° mientras no se mida (cuarto/lente.js). Vive aquí porque el juego lo lee siempre y lo de medir se carga después. */
export const DEFECTO = 70 * Math.PI / 180, lente = { fov: DEFECTO, medido: false, retraso: 0, calidad: 0 };

/** Los muebles en la partida. Hasta que se reconoce un cuarto no hay ninguno: cuarto/muebles.js llega con la pantalla de repasar y llena esto. */
export const Mu = { hay: () => false, juntar() {}, acomodar() {}, rodear() {}, libre: () => true, golpe: () => null, tapa: () => null };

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

/** Borra unos sectores: lo que se marcó ahí fue un descuido. */
export function olvidar(c, I) { for (const i of I) { c.s[i].v.length = 0; c.fijo[i] = 0; } c.previo = null; c.hecho = false; }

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
  let C = 0, S = 0; const sigue = (p, q) => d[q] && Math.abs(d[q] - d[p]) < 0.1 + 0.13 * Math.min(d[p], d[q]); // un salto corta: el pedacito de pared entre un sofá y una puerta también cuenta
  for (let i = 0; i < n; i++) {
    if (!d[i]) continue;
    let a = i, b = i; for (let k = 0; k < 2 && sigue(a, (a + n - 1) % n); k++) a = (a + n - 1) % n; for (let k = 0; k < 2 && sigue(b, (b + 1) % n); k++) b = (b + 1) % n;
    if (a === b) continue;
    const dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz), m = Math.min(d[a], d[b]);
    if (Math.abs(d[a] - d[b]) > 0.22 * m + l * 0.9) continue;
    dir[i] = Math.atan2(dx, dz); L[i] = Math.min(0.5, d[i] * PASO * 1.4);
    C += Math.cos(dir[i] * 4) * L[i]; S += Math.sin(dir[i] * 4) * L[i];
  }
  const giro = Math.atan2(S, C) / 4; c.giro = giro; // los lados van a escuadra: el ángulo se repite cada cuarto de vuelta
  // 2. Cada lado: la línea que mejor explica el borde. Suma lo que cae encima; resta lo que queda más allá (el piso no
  // sigue detrás de una pared, salvo en el hueco de una puerta) y, menos, lo que queda adelante (puede ser un mueble).
  for (let k = 0; k < 4; k++) {
    const normal = vuelta(giro + k * Math.PI / 2), u = [];
    for (let i = 0; i < n; i++) {
      if (!d[i] || c.fijo[i] === MUEBLE) continue; // lo que el jugador llamó mueble no sostiene una pared
      const q = vuelta(i * PASO - normal), co = Math.cos(q); if (Math.abs(q) > 1.3) continue;
      const t = Number.isNaN(dir[i]) ? -1 : Math.abs(Math.sin(dir[i] - normal)); // 1: corre a lo largo de este lado; -1: no se sabe (junto a un salto)
      u.push({ i, q, u: d[i] * co, l: t >= 0 && t < 0.3 ? 0 : Math.min(0.5, d[i] * PASO / co), va: t > 0.8, tol: 0.12 + 0.05 * d[i] });
    }
    u.sort((a, b) => a.q - b.q); let D = 0, mejor = -Infinity;
    for (const p of u) {
      let s = 0, v = 0, r = null; const cierra = () => { if (r) v -= r.l * (p.u * (Math.tan(r.qb) - Math.tan(r.qa)) < HUECO && esPuerta(c, d, normal, p.u, r) ? 0.1 : r.a === r.b ? 1 : 5); r = null; };
      for (const q of u) {
        const e = q.u - p.u; if (Math.abs(e) < p.tol) s += q.l;
        if (e <= p.tol * 1.6) { if (e < -p.tol && q.va) v -= q.l * FRENTE; continue; }
        if (r && (q.i - r.b + n) % n > 2) cierra();
        if (!r) r = { a: q.i, b: q.i, qa: q.q - PASO / 2, qb: 0, l: 0 }; r.b = q.i; r.qb = q.q + PASO / 2; r.l += Math.min(0.5, p.u * PASO / Math.cos(q.q));
      }
      cierra();
      for (const q of u) if (Math.abs(q.u - p.u) < p.tol) for (const l of [-1, 1]) if (salta(d, normal, p.u, q.i, l) && !hueco(d, normal, p.u, p.tol, q, l)) v -= 1.5;
      v += s; if (v > mejor) { mejor = v; D = p.u; }
    }
    if (!D) continue;
    let s = 0, t = 0; for (const p of u) if (Math.abs(p.u - D) < p.tol * 1.3) { s += p.u * p.l; t += p.l; }
    c.lados.push({ normal, d: t ? s / t : D, largo: t });
  }
  // 3. Qué es cada sector: se compara con la pared que debería haber ahí.
  for (let i = 0; i < n; i++) {
    let e = paredEn(c, i * PASO); if (c.fijo[i] === MUEBLE && !(e < 1e3 && e > d[i] + 0.3)) e = d[i] + 0.7; // tapa toda la pared: se supone un mueble normal
    c.fondo[i] = e === Infinity ? 0 : e;
    if (!d[i]) { c.que[i] = 0; continue; }
    if (c.fijo[i]) { c.que[i] = c.fijo[i]; continue; } // lo dijo el jugador
    c.que[i] = e === Infinity ? PARED : d[i] < e - Math.max(0.3, e * 0.11) ? MUEBLE : d[i] > e + Math.max(0.6, e * 0.2) ? PASILLO : PARED;
  }
  limpiarSueltos(c);
  for (const t of tramos(c, MUEBLE)) {
    // en la esquina del mueble la mano va saltando a la pared: ese sector de en medio es del mueble
    const z = t.length - 1; if (z > 1) for (const [x, y] of [[t[0], t[1]], [t[z], t[z - 1]]]) if (d[x] - d[y] > 0.3) d[x] = d[y];
    let m = Infinity, f = 0; for (const i of t) { m = Math.min(m, d[i]); f = Math.max(f, c.fondo[i]); }
    const a0 = (t[0] - 0.5) * PASO, abre = t.length * PASO, ancho = 2 * m * Math.tan(Math.min(1.3, abre / 2));
    if (ancho > 3.4 && !t.some((i) => c.fijo[i])) { for (const i of t) c.que[i] = PARED; continue; } // tan ancho es un muro que entra al cuarto
    const clave = t[t.length >> 1]; let alto = 0; for (const [k, v] of c.altos) if (t.includes(k)) alto = v;
    c.muebles.push({ a0, a1: a0 + abre, centro: vuelta(a0 + abre / 2), abre, d: m, ancho, alto: alto || (ancho < 0.7 ? 0.85 : altoDe(m)), fondo: Math.max(0, f - m), clave });
  }
  for (const t of tramos(c, PASILLO)) { const a0 = (t[0] - 0.5) * PASO, abre = t.length * PASO; let m = 0; for (const i of t) m = Math.max(m, c.fondo[i] || d[i]); c.pasos.push({ a0, a1: a0 + abre, centro: vuelta(a0 + abre / 2), abre, d: m, ancho: 2 * m * Math.tan(Math.min(1.3, abre / 2)) }); }
  return c;
}
// Alto con que se ve un mueble ancho, medido en su orilla: lo que tapa es el borde de atrás (0,85 m de alto, 0,8 m más
// allá), y desde los ojos eso cae más arriba. Da cerca de 1 m; con cama o mesa queda parecido.
const altoDe = (d) => 1.35 - (1.35 - 0.85) * d / (d + 0.8);
const HUECO = 1.3, FRENTE = 0.1; // m: hasta aquí un hueco es una puerta; cuánto resta lo que queda adelante
/** ¿Junto a este sector el piso sigue de golpe mucho más lejos? Entonces lo de acá termina en el aire: es un objeto, no una pared. */
const salta = (d, normal, D, i, l) => { for (let k = 1; k < 3; k++) { const j = (i + l * k + SECTORES * 2) % SECTORES, a = vuelta(j * PASO - normal); if (Math.abs(a) < 1.3 && d[j] * Math.cos(a) - D > 0.15 + 0.05 * d[i]) return true; } return false; };
const baja = (d, i, l) => { for (let k = 1; k < 3; k++) if (d[(i - l * k + SECTORES * 2) % SECTORES] - d[i] > 0.3 + 0.1 * d[i]) return true; return false; }; // se viene de más lejos
/** ...a menos que enseguida vuelva a la misma línea: eso es una puerta. */
function hueco(d, normal, D, tol, q, l) {
  const q0 = Math.tan(q.q + l * PASO / 2);
  for (let k = 2; k < 30; k++) { const i = (q.i + l * k + SECTORES * 2) % SECTORES, b = q.q + l * (k - 0.5) * PASO; if (!d[i] || Math.abs(b) > 1.3 || D * Math.abs(Math.tan(b) - q0) > HUECO) return false; if (Math.abs(d[i] * Math.cos(vuelta(i * PASO - normal)) - D) < tol * 1.6 && baja(d, i, l)) return true; }
  return false;
}
/** ¿Ese tramo que pasa de la línea tiene marco a los dos lados, como una puerta? */
function esPuerta(c, d, normal, D, r) {
  let si = 0; for (const s of [-1, 1]) for (let k = 1; k <= 3; k++) { const i = ((s < 0 ? r.a : r.b) + s * k + SECTORES) % SECTORES, v = d[i] * Math.cos(vuelta(i * PASO - normal)); if (v && v < D * 1.15 + 0.15) { if (baja(d, i, s)) si++; break; } }
  return si === 2;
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
  // de pared a mueble: el pedazo recto que hay bajo la mira (un sofá que tapa toda la pared se ve como una pared)
  let a = i, b = i; const n = SECTORES, L = c.lados.reduce((x, l) => { const w = Math.cos(vuelta(yaw - l.normal)), v = w > 0.16 ? l.d / w : Infinity; return v < x.v ? { v, l } : x; }, { v: Infinity }).l;
  const sigue = (j, k) => c.que[j] === q && (q === MUEBLE || (L ? k < 12 && Math.abs(c.d[j] * Math.cos(vuelta(j * PASO - L.normal)) - L.d) < 0.12 + 0.05 * c.d[j] : k < 3));
  for (let k = 0; k < n && sigue((a + n - 1) % n, k); k++) a = (a + n - 1) % n;
  for (let k = 0; k < n && sigue((b + 1) % n, k); k++) b = (b + 1) % n;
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
  if (q === MUEBLE) return c.fondo[i] || c.d[i];
  if (q === PASILLO) return Math.min(c.d[i], e + 1.2);
  if (e !== Infinity && Math.abs(e - c.d[i]) < Math.max(0.3, e * 0.12)) return e;
  const p = yaw / PASO - Math.floor(yaw / PASO + 0.5), j = (i + (p < 0 ? SECTORES - 1 : 1)) % SECTORES; // entre dos medidas
  return c.que[j] && c.que[j] !== MUEBLE && c.que[j] !== PASILLO ? c.d[i] + (c.d[j] - c.d[i]) * Math.abs(p) : c.d[i];
}
