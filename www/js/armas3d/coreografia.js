// Movimientos de cuerpo entero para los remates y las caídas: posturas del esqueleto, encadenadas en el tiempo.
//
// Una coreografía dice por qué posturas pasa el cuerpo y cómo se mueve por el espacio. Todo sale del segundo que se
// pide (q), sin guardar nada del cuadro anterior: se puede ver despacio, saltar o repetir y siempre da lo mismo.
//   pasos  [[s, postura, llegada]]                       llegada: 'g' de golpe, 's' suave, 'c' se deja caer, 'l' pareja
//   raiz   [[s, x, z, cabeceo, giro, ladeo, llegada, salto]] metros hacia su derecha y hacia su espalda, y radianes;
//          salto = cuánto se despega del piso a mitad de ese tramo
// El cuerpo nunca se hunde ni flota: en cada cuadro se busca su punto más bajo y ese es el que toca el piso.
import * as Poses from './poses.js';

let T = null, Q, R, E, A, B, C, G;
function iniciar(three) { if (T === three) return; T = three; Q = new T.Quaternion(); R = new T.Quaternion(); E = new T.Euler(); A = new T.Vector3(); B = new T.Vector3(); C = new T.Vector3(); G = new T.Matrix4(); }

// ---------------------------------------------------------------- posturas
// Tronco (pel, vi, pe, cu, ca): giro respecto al de abajo [adelante -/atrás +, a los lados, ladeo]. Brazos y piernas:
// hacia dónde va cada tramo, con el frente en -z. D derecha, I izquierda.
const rec = (o) => o;
export const POSTURAS = {
  latigo: rec({ pel: [0.10, 0, 0], vi: [0.14, 0, 0], pe: [0.30, 0.10, 0], cu: [0.42, 0, 0.08], ca: [0.50, 0.15, 0.10], bD: [0.80, -0.30, -0.35], aD: [0.55, 0.15, -0.80], bI: [-0.85, -0.10, -0.40], aI: [-0.50, 0.45, -0.75], mD: [0.14, -1, 0.14], iD: [0.05, -1, 0.32], mI: [-0.12, -0.95, -0.36], iI: [-0.05, -1, 0.02] }),
  doblado: rec({ pel: [-0.22, 0, 0], vi: [-0.55, 0.08, 0], pe: [-0.48, 0.10, 0], cu: [0.10, 0, 0], ca: [-0.20, 0, 0.10], bD: [0.40, -0.55, -0.80], aD: [-0.15, -0.35, -0.95], bI: [-0.40, -0.45, -0.85], aI: [0.10, -0.25, -1], mD: [0.12, -0.92, -0.30], iD: [0.05, -0.88, 0.48], mI: [-0.16, -0.95, -0.10], iI: [-0.05, -0.90, 0.42] }),
  rodillas: rec({ pel: [0.06, 0, 0.03], vi: [-0.12, 0, 0.03], pe: [-0.20, 0.05, 0.05], cu: [-0.22, 0, 0.05], ca: [-0.42, 0.10, 0.16], bD: [0.24, -1, -0.02], aD: [0.10, -1, -0.30], bI: [-0.26, -1, 0.04], aI: [-0.10, -1, -0.26], mD: [0.20, -1, -0.14], iD: [0.05, -0.16, 1], mI: [-0.22, -1, -0.06], iI: [-0.06, -0.12, 1], pD: -0.9, pI: -0.9 }),
  // el escopetazo en el pecho: el cuerpo se va torcido, un brazo suelto y el otro atrás, y las piernas arrastran cada una por su lado. Con «vuelo», de frente parecía un salto
  azote: rec({ pel: [-0.06, 0.28, 0.10], vi: [-0.26, 0.26, 0.10], pe: [-0.16, 0.34, 0.14], cu: [0.10, 0, 0.18], ca: [-0.22, 0.24, 0.28], bD: [0.88, -0.30, -0.36], aD: [0.42, -0.20, -0.88], bI: [-0.70, -0.66, -0.26], aI: [-0.42, -0.84, -0.34], mD: [0.20, -0.92, -0.34], iD: [0.10, -0.97, 0.22], mI: [-0.26, -0.74, -0.62], iI: [-0.08, -0.90, 0.42] }),
  vuelo: rec({ pel: [-0.10, 0, 0], vi: [-0.34, 0, 0], pe: [-0.30, 0, 0], cu: [-0.30, 0, 0], ca: [-0.40, 0.10, 0], bD: [0.55, 0.05, -0.85], aD: [0.25, 0.30, -0.95], bI: [-0.50, 0.20, -0.85], aI: [-0.30, 0.05, -1], mD: [0.18, -0.55, -0.82], iD: [0.08, -0.80, -0.55], mI: [-0.20, -0.35, -0.92], iI: [-0.10, -0.62, -0.75] }),
  estrella: rec({ pel: [0.08, 0, 0], vi: [0.16, 0, 0], pe: [0.32, 0, 0], cu: [0.25, 0, 0], ca: [0.38, 0.12, 0.10], bD: [0.95, 0.30, 0.15], aD: [0.85, 0.55, -0.15], bI: [-0.95, 0.20, 0.25], aI: [-0.90, 0.40, -0.25], mD: [0.36, -0.95, 0.12], iD: [0.18, -0.85, 0.55], mI: [-0.34, -0.95, -0.22], iI: [-0.14, -0.90, 0.36] }),
  arriba: rec({ pel: [0, 0, 0], vi: [0.04, 0.03, 0], pe: [0.06, 0.05, 0.03], cu: [0.02, 0.10, 0], ca: [0.10, 0.55, 0.10], bD: [0.95, -0.35, 0.18], aD: [0.70, 0.55, 0.10], bI: [-0.80, -0.70, 0.18], aI: [-0.75, -0.70, 0.02], mD: [0.24, -1, 0.02], iD: [0.14, -1, 0.05], mI: [-0.36, -0.82, -0.50], iI: [-0.10, -0.80, 0.52], pD: -0.5, pI: -0.1 }),
  abajo: rec({ pel: [0, 0, 0], vi: [0.03, 0.06, 0.02], pe: [0.05, 0.05, 0.05], cu: [0.10, 0.35, 0], ca: [0.12, 0.80, 0.10], bD: [0.88, 0.40, -0.10], aD: [0.35, 0.95, -0.14], bI: [-0.80, -0.62, -0.08], aI: [-0.55, -0.85, -0.16], mD: [0.18, -1, 0.02], iD: [0.10, -1, 0.06], mI: [-0.42, -0.90, -0.12], iI: [0.10, -0.95, 0.12], pD: -1.1, pI: -1.0 }),
  costado: rec({ pel: [-0.10, 0, 0], vi: [-0.18, 0, 0.05], pe: [-0.20, 0.10, 0.08], cu: [-0.10, 0, 0.12], ca: [-0.18, 0.10, 0.22], bD: [0.18, 0.35, -0.95], aD: [0.10, 0.55, -0.85], bI: [-0.10, -0.75, -0.70], aI: [0.20, -0.35, -0.95], mD: [0.05, -0.80, -0.62], iD: [0.02, -0.75, 0.68], mI: [-0.10, -0.95, -0.25], iI: [-0.04, -0.85, 0.52], pD: -0.5, pI: -0.4 }),
  trompo: rec({ pel: [0.04, 0, 0.06], vi: [0.06, 0.16, 0.05], pe: [0.10, 0.22, 0.06], cu: [0.15, 0.25, 0.15], ca: [0.20, 0.30, 0.20], bD: [1, -0.12, 0.05], aD: [0.90, 0.18, 0.40], bI: [-1, 0.05, -0.15], aI: [-0.90, 0.10, -0.45], mD: [0.10, -1, -0.02], iD: [0.03, -1, 0.10], mI: [-0.40, -0.85, 0.25], iI: [-0.20, -0.55, 0.85], pI: -0.7 }),
  suelta: rec({ pel: [0.06, 0, 0], vi: [0.10, -0.10, 0], pe: [0.22, -0.22, 0.05], cu: [0.10, 0.20, 0], ca: [0.30, 0.25, 0], bD: [0.62, 0.72, -0.25], aD: [0.35, 0.95, 0.05], bI: [-0.60, 0.05, -0.80], aI: [-0.25, 0.65, -0.75], mD: [0.13, -1, 0.16], iD: [0.05, -1, 0.34], mI: [-0.12, -0.94, -0.34], iI: [-0.05, -1, 0.05] }),
  // otras maneras de quedar en el piso: boca arriba con una rodilla doblada y la mano en el vientre, boca abajo con el brazo bajo la cara, y de lado
  espalda: rec({ pel: [0, 0, 0], vi: [-0.06, 0.03, 0], pe: [-0.02, 0.05, 0.03], cu: [0.16, 0.10, 0], ca: [0.18, 0.55, 0.10], bD: [0.90, -0.35, 0.40], aD: [0.70, 0.55, 0.14], bI: [-0.75, -0.70, 0.44], aI: [-0.72, -0.72, -0.02], mD: [0.24, -1, 0.05], iD: [0.14, -1, 0.05], mI: [-0.36, -0.90, -0.30], iI: [-0.10, -0.86, 0.34], pD: -0.5, pI: -0.1 }),
  arriba2: rec({ pel: [0, 0, 0], vi: [-0.06, -0.04, 0], pe: [-0.02, -0.06, -0.05], cu: [0.16, -0.12, 0], ca: [0.18, -0.60, -0.12], bD: [0.55, -0.80, 0.42], aD: [-0.74, -0.34, -0.52], bI: [-0.72, 0.62, 0.34], aI: [-0.10, 0.98, 0.10], mD: [0.16, -1, 0.05], iD: [0.14, -1, 0.06], mI: [-0.34, -0.78, -0.50], iI: [0.02, -0.84, 0.38], pD: -0.5, pI: -0.1 }),
  abajo2: rec({ pel: [0, 0, 0], vi: [0.02, -0.05, 0.02], pe: [0.03, -0.06, -0.04], cu: [0.10, -0.30, 0], ca: [0.10, -0.80, -0.08], bD: [0.66, -0.74, -0.06], aD: [0.30, -0.94, -0.12], bI: [-0.90, 0.42, -0.08], aI: [0.42, 0.90, -0.12], mD: [0.66, -0.74, -0.12], iD: [-0.30, -0.94, 0.10], mI: [-0.12, -1, 0.02], iI: [-0.08, -1, 0.06], pD: -1.0, pI: -1.1 }),
  delado: rec({ pel: [-0.08, 0, 0], vi: [-0.14, 0.06, 0], pe: [-0.16, 0.16, -0.02], cu: [-0.06, 0, -0.22], ca: [-0.12, 0.10, -0.30], bD: [0.10, 0.25, -0.95], aD: [-0.02, 0.85, -0.50], bI: [0.34, -0.20, -0.95], aI: [0.50, 0.40, -0.70], mD: [0.02, -0.97, -0.16], iD: [0.02, -0.88, 0.44], mI: [0.16, -0.66, -0.74], iI: [0.22, -0.84, 0.48], pD: -0.8, pI: -0.5 }),
  sentado: rec({ pel: [0.22, 0, 0], vi: [-0.18, 0, 0], pe: [-0.26, 0.05, 0.05], cu: [-0.20, 0, 0.06], ca: [-0.42, 0.15, 0.20], bD: [0.45, -0.95, 0.35], aD: [0.30, -0.95, 0.05], bI: [-0.42, -0.95, 0.32], aI: [-0.25, -0.95, -0.15], mD: [0.30, -0.28, -0.95], iD: [0.12, -0.38, -0.95], mI: [-0.32, 0.10, -0.95], iI: [-0.10, -0.92, -0.35], pD: 0.2, pI: 0.1 }),
  hombroD: rec({ pel: [0.05, -0.12, 0], vi: [0.04, -0.20, -0.04], pe: [0.10, -0.42, -0.06], cu: [0, 0.25, 0], ca: [0.12, 0.25, 0.10], bD: [0.70, -0.55, 0.35], aD: [0.50, -0.50, -0.55], bI: [-0.45, -0.55, -0.75], aI: [0.10, -0.15, -1], mD: [0.12, -1, 0.10], iD: [0.05, -0.95, 0.38], mI: [-0.13, -0.95, -0.28], iI: [-0.05, -1, 0.10] }),
  hombroI: rec({ pel: [0.05, 0.12, 0], vi: [0.04, 0.22, 0.04], pe: [0.12, 0.45, 0.06], cu: [0, -0.25, 0], ca: [0.14, -0.25, -0.10], bD: [0.42, -0.50, -0.78], aD: [0.10, 0.05, -1], bI: [-0.72, -0.50, 0.35], aI: [-0.60, -0.35, -0.55], mD: [0.13, -0.95, -0.25], iD: [0.05, -1, 0.14], mI: [-0.13, -1, 0.12], iI: [-0.05, -0.95, 0.40] }),
};
const HUESOS = ['pelvis', 'vientre', 'pecho', 'cuello', 'cabeza', 'quijada', 'brazoD', 'antebrazoD', 'manoD', 'brazoI', 'antebrazoI', 'manoI', 'musloD', 'piernaD', 'pieD', 'musloI', 'piernaI', 'pieI'];
// lo que está más lejos del golpe llega un poco después: brazos y cabeza cuelgan del cuerpo, no van pegados a él
const TARDA = { cuello: 0.02, cabeza: 0.05, quijada: 0.05, brazoD: 0.02, antebrazoD: 0.05, manoD: 0.08, brazoI: 0.03, antebrazoI: 0.06, manoI: 0.09, piernaD: 0.02, pieD: 0.04, piernaI: 0.03, pieI: 0.05 };
// de cuánto es cada parte alrededor de su hueso: [hueso, x, y, z, radio]
const TOCA = [['pieD', 0, -0.03, 0.06, 0.05], ['pieI', 0, -0.03, 0.06, 0.05], ['pieD', 0, -0.05, -0.15, 0.03], ['pieI', 0, -0.05, -0.15, 0.03], ['piernaD', 0, 0, -0.02, 0.065], ['piernaI', 0, 0, -0.02, 0.065], ['pelvis', 0, 0, 0.05, 0.12], ['pelvis', 0, 0, -0.04, 0.11], ['pecho', 0, 0.12, 0.10, 0.12], ['pecho', 0, 0.10, -0.08, 0.11],
  ['cabeza', 0, 0.12, 0.02, 0.125], ['antebrazoD', 0, 0, 0, 0.05], ['antebrazoI', 0, 0, 0, 0.05], ['manoD', 0, -0.05, 0, 0.04], ['manoI', 0, -0.05, 0, 0.04]];

function poner(z, P) { // escribe la postura en los huesos
  Poses.girar(z, 'pelvis', ...P.pel); Poses.girar(z, 'vientre', ...P.vi); Poses.girar(z, 'pecho', ...P.pe); Poses.girar(z, 'cuello', ...P.cu); Poses.girar(z, 'cabeza', ...P.ca);
  if (z.h.quijada) Poses.girar(z, 'quijada', P.qu || 0, 0, 0);
  for (const l of ['D', 'I']) {
    const s = l === 'D' ? 1 : -1;
    Poses.apuntar(z, 'brazo' + l, ...P['b' + l], -s * 0.3); Poses.apuntar(z, 'antebrazo' + l, ...P['a' + l], -s * 0.6); const m = P['m' + l + 'a'] || P['a' + l]; Poses.apuntar(z, 'mano' + l, m[0], m[1] - 0.12, m[2], -s * 0.6);
    Poses.apuntar(z, 'muslo' + l, ...P['m' + l], -s * 0.15); Poses.apuntar(z, 'pierna' + l, ...P['i' + l], -s * 0.15);
    Poses.girar(z, 'pie' + l, P['p' + l] || 0, -s * 0.15, 0);
  }
}
// la misma postura vista en un espejo: cada caída sirve para los dos lados
const ESP = {};
function espejo(n) { if (ESP[n]) return ESP[n]; const P = POSTURAS[n], v = (a) => [-a[0], a[1], a[2]], g = (a) => [a[0], -a[1], -a[2]], o = { pD: P.pI, pI: P.pD }; for (const k of ['pel', 'vi', 'pe', 'cu', 'ca']) o[k] = g(P[k]); for (const k of ['b', 'a', 'm', 'i']) { o[k + 'D'] = v(P[k + 'I']); o[k + 'I'] = v(P[k + 'D']); } return (ESP[n] = o); }
const SACUDE = [['pecho', 0.10], ['cabeza', 0.34], ['brazoD', 0.20], ['brazoI', 0.24], ['musloD', -0.10], ['musloI', -0.07]];
const fotos = new WeakMap(); // esqueleto -> { postura: { hueso: giro } }
function foto(z, n, esp) {
  let f = fotos.get(z); if (!f) fotos.set(z, f = {}); const k = esp ? n + '*' : n;
  if (f[k]) return f[k];
  poner(z, esp ? espejo(n) : POSTURAS[n]); return (f[k] = copiar(z));
}
function copiar(z) { const o = {}; for (const n of HUESOS) if (z.h[n]) o[n] = z.h[n].quaternion.clone(); return o; }

// ---------------------------------------------------------------- tiempo
const lim = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const LLEGA = { l: (k) => k, s: (k) => k * k * (3 - 2 * k), g: (k) => 1 - (1 - k) ** 3, c: (k) => k * k };
function tramo(l, q) { let i = 0; while (i < l.length - 2 && q >= l[i + 1][0]) i++; const a = l[i], b = l[Math.min(l.length - 1, i + 1)]; return [a, b, b[0] > a[0] ? lim((q - a[0]) / (b[0] - a[0])) : 1]; }
/** Una lista [[s, valor…]] leída en s, con entradas y salidas suaves. */
export function leer(l, s, i = 1) { const [a, b, k] = tramo(l, s), e = LLEGA.s(k); return a[i] + (b[i] - a[i]) * e; }

// El peso: nadie cae más rápido que una piedra. c guarda la altura y la velocidad del cuadro anterior: { q, y, v, gol, tg }.
function peso(c, q, piso, sube) { // sube: m/s que le da el salto
  if (c.q === undefined || q < c.q) { c.q = q; c.y = piso; c.v = c.gol = 0; c.tg = -9; return piso; }
  const dt = Math.min(0.1, q - c.q); c.q = q; if (dt <= 0) return Math.max(piso, c.y); const y = c.y + (c.v - 4.9 * dt) * dt;
  if (y > piso) { c.v -= 9.8 * dt; return (c.y = y); } // va por el aire
  if (c.v < -1.2) { if (-c.v > 1.8 || q - c.tg > 0.3) { c.gol = Math.min(1, -c.v / 4); c.tg = q; } c.v = -0.13 * c.v; } else c.v = Math.max(-9, Math.min(Math.max(0, sube) + 0.5, (piso - c.y) / dt)); // da contra el piso, o se para en él
  return (c.y = piso);
}
const azar = (s, k) => { const x = Math.sin(s * 91.7 + k * 47.3) * 9631.17; return x - Math.floor(x); };
/** Que dos cuerpos no queden calcados: abre o recoge brazos y piernas sin despegarlos del piso. w: 0 cayendo, 1 tendido. */
function desarma(z, s, w, lado) {
  const g = (n, a) => { if (z.h[n]) z.b[n].premultiply(Q.setFromAxisAngle(A.set(0, 0, 1), a * w)); }, k = lado ? 0.3 : 1;
  g('brazoD', (azar(s, 1) - 0.5) * 0.9 * k); g('antebrazoD', (azar(s, 2) - 0.5) * 1.1 * k); g('brazoI', (azar(s, 3) - 0.5) * 0.9 * k); g('antebrazoI', (azar(s, 4) - 0.5) * 1.1 * k);
  if (lado) { for (const l of ['D', 'I']) z.b['muslo' + l].premultiply(Q.setFromAxisAngle(A.set(1, 0, 0), (azar(s, l === 'D' ? 5 : 6) - 0.5) * 0.5 * w)); return; }
  const d = azar(s, 5) * 0.34, i = azar(s, 6) * 0.34; g('musloD', d); g('piernaD', -d * (0.4 + 1.6 * azar(s, 7))); g('musloI', -i); g('piernaI', i * (0.4 + 1.6 * azar(s, 8)));
  for (let i = 0; i < 2; i++) { const p = z.b[i ? 'pieI' : 'pieD'], a = azar(s, 11 + i), b = azar(s, 13 + i), q = i ? 1 : -1; if (p) p.premultiply(Q.setFromEuler(E.set((b - 0.35) * 0.8 * w, q * (0.10 + 0.95 * a * a) * w, q * (a - 0.4) * 0.5 * w, 'YXZ'))); } // los pies caen cada uno por su lado
  if (z.b.cabeza) z.b.cabeza.multiply(Q.setFromAxisAngle(A.set(0, 1, 0), (azar(s, 9) - 0.5) * 0.7 * w));
}
const SAL = { x: 0, y: 0, z: 0, q: null, p: null, bajo: 0 };
/**
 * Pone el cuerpo en el segundo q de la coreografía K y devuelve su sitio: { x, y, z, q } respecto al punto del piso donde
 * estaba parado y a su frente. de: la postura con la que venía (copiar()); si no hay, la primera de K.
 * o: { esp: en espejo, hacia: hacia dónde lo empujan, en radianes desde su espalda,
 *      cae: {} (lo que recuerda del cuadro anterior, para caer con peso), sem: semilla de cómo queda tendido }.
 */
export function posar(three, z, K, q, de, o) {
  iniciar(three); const pasos = K.pasos, esp = !!(o && o.esp), s1 = esp ? -1 : 1, hacia = (o && o.hacia) || 0;
  for (const n of HUESOS) { // cada hueso, a su tiempo
    if (!z.h[n]) continue;
    const [a, b, k] = tramo(pasos, q - (TARDA[n] || 0)), fa = a[1] === 'de' ? de : foto(z, a[1], esp), fb = b[1] === 'de' ? de : foto(z, b[1], esp);
    Q.copy(fa[n]).slerp(fb[n], LLEGA[b[2] || 's'](k)); (z.b || (z.b = {}))[n] = (z.b[n] || new T.Quaternion()).copy(Q);
  }
  const ca = o && o.cae, fin = o && o.sem !== undefined ? LLEGA.s(lim((q - pasos[pasos.length - 3][0]) / (pasos[pasos.length - 2][0] - pasos[pasos.length - 3][0]))) : 0;
  if (fin > 0) desarma(z, o.sem, fin, K.lado);
  const gp = ca && ca.gol > 0 ? ca.gol * Math.exp(-(q - ca.tg) * 11) * Math.sin((q - ca.tg) * 24) : 0; // el golpe contra el piso le sacude la cabeza, el pecho y los brazos
  if (Math.abs(gp) > 0.004) { const s = ca.arr ? -1 : 1; for (const [n, a] of SACUDE) if (z.b[n]) z.b[n].premultiply(Q.setFromAxisAngle(A.set(1, 0, 0), a * gp * s)); }
  for (const n of HUESOS) if (z.h[n]) z.h[n].quaternion.copy(z.b[n]);
  z.h.pelvis.position.set(0, 0.96, 0);
  avanzar(z);
  const [a, b, k] = tramo(K.raiz, q), e = LLEGA[b[6] || 's'](k), v = (i) => a[i] + (b[i] - a[i]) * e;
  R.setFromEuler(E.set(v(3), v(4) * s1 + (fin ? (azar(o.sem, 10) - 0.5) * 0.9 * fin : 0), v(5) * s1, 'YXZ')); if (ca) ca.arr = v(3) > 0; let X = v(1) * s1, Zz = v(2);
  if (hacia) { // lo empujan de lado: se va hacia allá y, al caer, gira hasta quedar de espalda o boca abajo
    Q.setFromAxisAngle(A.set(0, 1, 0), hacia); R.premultiply(Q).multiply(Q.setFromAxisAngle(A, -hacia * (1 - LLEGA.s(lim(Math.max(Math.abs(v(3)), Math.abs(v(5))) / 1.3))))); const c = Math.cos(hacia), n = Math.sin(hacia), x0 = X; X = x0 * c + Zz * n; Zz = Zz * c - x0 * n; }
  let bajo = 9; for (const [n, x, y, zz, r] of TOCA) { A.set(x, y, zz).applyQuaternion(z.q[n]).add(z.p[n]).sub(z.p.pelvis).applyQuaternion(R); if (A.y - r < bajo) bajo = A.y - r; }
  const salto = (b[7] || 0) * 4 * k * (1 - k);
  B.copy(z.p.pelvis).applyQuaternion(R); const alto = ca ? peso(ca, q, salto - bajo, salto > 0 ? (b[7] * 4 * (1 - 2 * k)) / (b[0] - a[0]) : 0) : salto - bajo;
  SAL.p = SAL.p || new T.Vector3(); SAL.p.set(X, alto, Zz); // la pelvis
  SAL.x = X - B.x; SAL.y = alto - B.y; SAL.z = Zz - B.z; SAL.q = R; SAL.alto = salto; return SAL;
}
/** Giro y sitio de cada hueso en el cuerpo, con lo que ya tiene puesto. */
function avanzar(z) {
  for (const n of HUESOS) {
    if (!z.h[n]) continue; const a = z.padre[n];
    if (!a) { z.q[n].copy(z.h[n].quaternion); z.p[n].copy(z.h[n].position); continue; }
    z.q[n].copy(z.q[a]).multiply(z.h[n].quaternion); z.p[n].copy(z.h[n].position).applyQuaternion(z.q[a]).add(z.p[a]);
  }
}
export { copiar };

// ---------------------------------------------------------------- un tiro que no lo tumba
// El cuerpo acusa el golpe donde le pegaron y se recompone: se mezcla por un instante con la postura del golpe.
const ALTOS = ['vientre', 'pecho', 'cuello', 'cabeza'], BR = { D: ['brazoD', 'antebrazoD', 'manoD'], I: ['brazoI', 'antebrazoI', 'manoI'] };
const ACUSA = { cabeza: ['latigo', 0.75], torso: ['doblado', 0.70], brazoD: ['hombroD', 0.95], brazoI: ['hombroI', 0.95], pierna: ['doblado', 0.45] };
/** Deja listas las posturas del golpe: hay que llamarla antes de posar el cuerpo. */
export function listoParaAcusar(three, z) { iniciar(three); for (const n of ['latigo', 'doblado', 'hombroD', 'hombroI']) foto(z, n, false); }
/** Cuánto se nota a los s segundos: llega en un parpadeo y vuelve con peso. */
export function golpeEn(s, f) { const v = 0.20 + 0.26 * f; return s <= 0 ? 0 : s < 0.045 ? s / 0.045 : s < v ? 1 - 0.25 * (s - 0.045) / (v - 0.045) : 0.75 * (1 - LLEGA.s(lim((s - v) / (0.20 + 0.16 * f)))); }
/** r: { zona, lado: 1 a su derecha | -1, f: fuerza 0 a 1, s: segundos }. armado: no le mueve las manos, que sostienen el rifle. */
export function acusar(three, z, r, armado) {
  const k = golpeEn(r.s, r.f) * (0.5 + 0.5 * r.f); if (k <= 0.01) return; iniciar(three);
  const l = r.lado > 0 ? 'D' : 'I', [n, m] = ACUSA[r.zona === 'brazo' ? 'brazo' + l : r.zona] || ACUSA.torso, P = foto(z, n, false), w = k * m;
  const mueve = (h, x) => { if (z.h[h]) z.h[h].quaternion.slerp(P[h], Math.min(1, x)); };
  for (const h of ALTOS) mueve(h, w * (h === 'cabeza' || h === 'cuello' ? 1 : 0.85));
  if (!armado) { if (r.zona === 'brazo') for (const h of BR[l]) mueve(h, w * 1.05); else for (const s of ['D', 'I']) for (const h of BR[s]) mueve(h, w * (s === l ? 0.8 : 0.45)); }
  else Q.setFromEuler(E.set(0, (r.lado || 1) * -0.35 * w, 0)), z.h.vientre.quaternion.premultiply(Q);
  if (r.zona === 'pierna') { Poses.agachar(z, 0.08 * k); for (const h of ['muslo' + l, 'pierna' + l]) if (z.h[h]) { Q.setFromAxisAngle(A.set(1, 0, 0), (h[0] === 'm' ? 0.52 : -1.02) * k); z.h[h].quaternion.multiply(Q); } }
}

// El zombi: el golpe entra seco (la pose entera en el cuadro del disparo) y sale despacio, como un resorte con freno. Se
// suma a lo que venía haciendo: sigue caminando mientras lo acusa. r.y: a qué alto del cuerpo pegó (0 pies, 1 hombros).
const resorte = (s, w, z) => { if (s <= 0) return 1; const d = w * Math.sqrt(1 - z * z); return Math.exp(-z * w * s) * (Math.cos(d * s) + z * w / d * Math.sin(d * s)); };
export function acusarZombi(three, z, r, e) {
  const f = r.f, bruto = e.T.id === 'brute', m = (0.55 + 0.45 * f) * (bruto ? 0.55 : 1), k = resorte(r.s, 7.6 - 2.2 * f, 0.62) * m, v = Math.exp(-r.s * 7) * Math.sin(r.s * 17) * m; if (Math.abs(k) + Math.abs(v) < 0.008) return; // v: lo que va suelto llega tarde y se pasa
  iniciar(three); const l = r.lado > 0 ? 1 : -1, L = l > 0 ? 'D' : 'I', g = (h, x, y, w) => { if (z.h[h]) z.h[h].quaternion.premultiply(Q.setFromEuler(E.set(x, y, w, 'YXZ'))); };
  if (r.zona === 'cabeza') { g('cuello', 0.40 * k - 0.20 * v, -l * 0.26 * k, l * 0.20 * k); g('cabeza', 0.34 * k - 0.34 * v, -l * 0.20 * k, l * 0.18 * k); g('pecho', 0.17 * k, -l * 0.10 * k, 0); g('vientre', 0.08 * k, 0, 0); for (const s of ['D', 'I']) { g('brazo' + s, 0.26 * v + 0.10 * k, 0, 0); g('antebrazo' + s, 0.20 * v, 0, 0); } }
  else if (r.zona === 'brazo') { g('pelvis', 0, -l * 0.08 * k, 0); g('vientre', 0.03 * k, -l * 0.22 * k, 0); g('pecho', 0.08 * k, -l * 0.44 * k, l * 0.07 * k); g('cuello', 0, l * (0.28 * k - 0.15 * v), 0); g('cabeza', 0, l * (0.30 * k - 0.25 * v), -l * 0.10 * k); g('brazo' + L, -0.65 * k, 0, l * (0.30 * k + 0.25 * v)); g('antebrazo' + L, -0.25 * k + 0.5 * v, 0, 0); g('brazo' + (l > 0 ? 'I' : 'D'), 0.22 * k, 0, 0); }
  else if (r.zona === 'pierna') { const w = e.hunde > 0 ? 0.5 : 1; if (w === 1) Poses.agachar(z, 0.075 * Math.max(0, k)); g('vientre', -0.16 * k, 0, -l * 0.12 * k * w); g('pecho', -0.10 * k, -l * 0.12 * k, -l * 0.06 * k); g('cabeza', -0.10 * k + 0.25 * v, 0, l * 0.12 * k); for (const s of ['D', 'I']) g('brazo' + s, 0.12 * k, 0, (s === 'D' ? 1 : -1) * (0.24 * k + 0.2 * v)); }
  else if (r.y > 0.74) { g('pecho', 0.20 * k, -l * 0.20 * k, 0); g('vientre', 0.10 * k, -l * 0.08 * k, 0); g('cuello', -0.16 * k + 0.25 * v, 0, 0); g('cabeza', -0.16 * k + 0.42 * v, l * 0.10 * k, 0); for (const s of ['D', 'I']) { g('brazo' + s, 0.32 * k, 0, 0); g('antebrazo' + s, 0.22 * v, 0, 0); } } // al pecho: lo empuja y la cabeza se queda atrás
  else { Poses.agachar(z, 0.05 * Math.max(0, k)); g('vientre', -0.32 * k, -l * 0.10 * k, 0); g('pecho', -0.24 * k, -l * 0.08 * k, 0); g('cuello', 0.10 * k + 0.1 * v, 0, 0); g('cabeza', -0.06 * k + 0.35 * v, 0, 0); for (const s of ['D', 'I']) { const q = s === 'D' ? 1 : -1; g('brazo' + s, 0.10 * k, 0, -q * 0.16 * k); g('antebrazo' + s, 0.30 * k, 0, -q * 0.30 * k); } } // al vientre: se dobla y se agarra
}

// ---------------------------------------------------------------- el rifle
/** Mientras no lo suelta: pasa del hombro a colgar de la mano derecha. k: 0 en el hombro, 1 en la mano. */
export function enMano(three, z, k) {
  iniciar(three); R0(); const m = z.p.manoD; C.copy(z.rep.manoD).applyQuaternion(z.q.antebrazoD).normalize(); // hacia dónde va el antebrazo: ahí apunta el cañón
  A.copy(z.p.pecho).sub(m); A.addScaledVector(C, -A.dot(C)); if (A.lengthSq() < 1e-4) A.set(0, 1, 0); A.normalize(); B.set(0, 1, 0).addScaledVector(C, -C.y); if (B.lengthSq() < 0.05) B.copy(A); B.normalize();
  G.lookAt(A2.set(0, 0, 0), C, B); Q2.setFromRotationMatrix(G); A.set(0.004, -0.052, 0.108).applyQuaternion(Q2); B.copy(m).addScaledVector(C, 0.07).sub(A);
  B.sub(z.p.pecho).applyQuaternion(Q3.copy(z.q.pecho).invert()); Q3.multiply(Q2); z.h.arma.position.lerp(B, k); z.h.arma.quaternion.slerp(Q3, k);
}
// suelto
/** Dónde está el rifle ahora, en el marco del que cae: { p, q }. Se guarda al soltarlo. */
export function agarre(three, z, S) { iniciar(three); const a = z.h.arma, p = new T.Vector3().copy(a.position).applyQuaternion(z.q.pecho).add(z.p.pecho).applyQuaternion(S.q); p.x += S.x; p.y += S.y; p.z += S.z; return { p, q: new T.Quaternion().copy(S.q).multiply(z.q.pecho).multiply(a.quaternion) }; }
/** Lo pone donde va s segundos después de soltarlo. V: { v: [x, y, z] m/s, eje: [x, y, z], gira: rad/s }. */
export function armaSuelta(z, S, g, V, s) {
  const y0 = g.p.y, vy = V.v[1], tl = (vy + Math.sqrt(vy * vy + 19.6 * Math.max(0.05, y0 - 0.035))) / 9.8, t = Math.min(s, tl), r = s > tl ? lim((s - tl) / 0.28) : 0, bote = r > 0 && r < 1 ? 0.10 * 4 * r * (1 - r) : 0, fr = r > 0 ? 0.35 * (1 - (1 - r) ** 2) * 0.28 : 0;
  A.set(g.p.x + V.v[0] * (t + fr), Math.max(0.035, y0 + vy * t - 4.9 * t * t) + bote, g.p.z + V.v[2] * (t + fr));
  Q.setFromAxisAngle(B.set(...V.eje).normalize(), V.gira * t).multiply(g.q);
  if (r > 0) { // acostado en el piso, con el rumbo que traía
    C.set(0, 0, -1).applyQuaternion(Q); C.y = 0; if (C.lengthSq() < 1e-4) C.set(1, 0, 0); C.normalize();
    R0(); G.lookAt(B.set(0, 0, 0), C, A2.set(0, 1, 0)); Q2.setFromRotationMatrix(G).multiply(Q3.setFromAxisAngle(A2.set(0, 0, 1), 1.52)); Q.slerp(Q2, r * r * (3 - 2 * r));
  }
  // de vuelta al hueso, que cuelga del pecho
  A.x -= S.x; A.y -= S.y; A.z -= S.z; R0(); Q2.copy(S.q).multiply(z.q.pecho); A2.copy(z.p.pecho).applyQuaternion(S.q); A.sub(A2).applyQuaternion(Q3.copy(Q2).invert());
  z.h.arma.position.copy(A); z.h.arma.quaternion.copy(Q3).multiply(Q); return s >= tl ? tl : 0;
}
let Q2, Q3, A2; function R0() { if (!Q2) { Q2 = new T.Quaternion(); Q3 = new T.Quaternion(); A2 = new T.Vector3(); } }

// ---------------------------------------------------------------- caídas en pleno combate
// A velocidad real y sin cámara: la del zombi o la del rival que cae. Cuál toca depende de dónde le dieron, de cuánto
// empuja el arma y de quién es; el espejo y la semilla hacen que dos seguidas no se vean iguales.
const N9 = (l) => l.concat([[9, ...l[l.length - 1].slice(1, l[0].length === 2 ? 2 : 6)]]);
const caida = (dura, pasos, raiz, arma) => ({ dura, K: { pasos: N9(pasos), raiz: N9(raiz), arma } });
const SUELTA = { s: 0.14, v: [0.7, 1.2, -0.3], eje: [0.6, 0.4, 1], gira: 6 };
export const CAIDAS = {
  nuca: caida(0.95, [[0, 'de'], [0.07, 'latigo', 'g'], [0.24, 'latigo'], [0.74, 'espalda', 's']], [[0, 0, 0, 0, 0, 0], [0.07, 0, 0.06, 0.16, 0.12, 0, 'g'], [0.24, 0.02, 0.16, 0.34, 0.16, 0.03, 'l'], [0.76, 0.05, 0.56, 1.56, 0.22, 0.04, 'c'], [0.92, 0.05, 0.60, 1.56, 0.22, 0, 's']], SUELTA),
  rodillas: caida(1.25, [[0, 'de'], [0.08, 'doblado', 'g'], [0.30, 'doblado'], [0.62, 'rodillas', 'c'], [0.78, 'rodillas'], [1.10, 'abajo', 'c']], [[0, 0, 0, 0, 0, 0], [0.09, 0, 0.12, -0.05, 0.1, 0, 'g'], [0.30, 0.02, 0.22, 0, 0.1, 0.03, 's'], [0.62, 0.02, 0.22, 0.03, 0.05, 0.03, 'c'], [0.78, 0.02, 0.20, -0.08, 0.05, 0.06, 's'], [1.10, 0.06, 0.02, -1.48, 0.15, 0, 'c'], [1.22, 0.06, 0, -1.50, 0.15, 0, 's']], { ...SUELTA, s: 0.34 }),
  giro: caida(1.10, [[0, 'de'], [0.08, 'hombroD', 'g'], [0.42, 'trompo', 's'], [0.72, 'costado', 's'], [0.96, 'abajo', 's']], [[0, 0, 0, 0, 0, 0], [0.09, 0.03, 0.10, 0.05, -0.5, 0, 'g'], [0.50, 0.10, 0.30, -0.18, -2.3, -0.10, 'l'], [0.94, 0.20, 0.42, -1.48, -3.0, 0, 'c'], [1.06, 0.20, 0.42, -1.50, -3.0, 0, 's']], SUELTA),
  sienta: caida(1.20, [[0, 'de'], [0.08, 'hombroI', 'g'], [0.26, 'latigo', 's'], [0.62, 'sentado', 's'], [0.76, 'sentado'], [1.06, 'espalda', 's']], [[0, 0, 0, 0, 0, 0], [0.09, -0.03, 0.12, 0.06, 0.2, 0, 'g'], [0.28, 0, 0.36, 0.16, 0.1, 0, 's'], [0.64, 0, 0.72, 0.52, 0.05, 0.03, 'c'], [0.76, 0, 0.75, 0.50, 0.05, 0.04, 's'], [1.06, 0, 0.88, 1.56, 0.10, 0, 's'], [1.16, 0, 0.90, 1.56, 0.10, 0, 's']], { ...SUELTA, s: 0.4 }),
  vuela: caida(1.20, [[0, 'de'], [0.06, 'doblado', 'g'], [0.20, 'azote', 's'], [0.44, 'azote'], [0.84, 'espalda', 's']], [[0, 0, 0, 0, 0, 0], [0.04, 0, 0.12, -0.04, 0, 0, 'g'], [0.52, 0.10, 1.45, 1.10, 0.48, 0.20, 'l', 0.17], [0.72, 0.12, 1.82, 1.54, 0.58, 0.04, 's'], [1.12, 0.12, 2.20, 1.56, 0.68, 0, 'g']], { ...SUELTA, s: 0.08, v: [0.9, 2.2, 0.8] }),
  volantin: caida(1.30, [[0, 'de'], [0.06, 'latigo', 'g'], [0.26, 'estrella', 's'], [0.66, 'vuelo', 's'], [1.12, 'abajo', 's']], [[0, 0, 0, 0, 0, 0], [0.05, 0, 0.06, 0.18, 0, 0, 'g'], [1.06, 0.05, 1.40, 4.55, 0.12, 0.06, 'l', 0.36], [1.16, 0.05, 1.52, 4.71, 0.14, 0, 's'], [1.28, 0.05, 1.62, 4.71, 0.14, 0, 'g']], { ...SUELTA, s: 0.08, v: [-1.0, 3.0, 0.5] }),
  barrida: caida(1.00, [[0, 'de'], [0.10, 'doblado', 'g'], [0.34, 'vuelo', 's'], [0.66, 'costado', 's'], [0.92, 'abajo', 's']], [[0, 0, 0, 0, 0, 0], [0.08, 0, 0, -0.16, 0.1, 0.10, 'g'], [0.72, 0.16, -0.22, -1.34, 0.9, 0.24, 'l', 0.14], [0.88, 0.18, -0.26, -1.50, 1.0, 0, 's']], { ...SUELTA, v: [-0.8, 1.6, -1.0] }),
  tropieza: caida(1.15, [[0, 'de'], [0.10, 'doblado', 'g'], [0.36, 'vuelo', 's'], [0.70, 'abajo', 's']], [[0, 0, 0, 0, 0, 0], [0.08, 0, 0.03, -0.12, 0.05, 0, 'g'], [0.76, 0.04, -0.74, -1.46, 0.15, 0.05, 's', 0.08], [1.10, 0.08, -1.08, -1.50, 0.42, 0, 'g']], { ...SUELTA, v: [0.5, 1.0, -1.6] }),
  ladea: caida(1.15, [[0, 'de'], [0.08, 'hombroI', 'g'], [0.34, 'doblado', 's'], [0.62, 'costado', 's'], [0.94, 'delado', 's']], [[0, 0, 0, 0, 0, 0], [0.09, 0.02, 0.10, 0.04, 0.2, -0.04, 'g'], [0.40, 0.10, 0.20, -0.12, 0.5, -0.30, 's'], [0.90, 0.42, 0.22, -0.06, 0.9, -1.46, 'c'], [1.06, 0.46, 0.22, 0.04, 0.95, -1.50, 's']], SUELTA),
  mole: caida(1.60, [[0, 'de'], [0.12, 'latigo', 'g'], [0.46, 'hombroI', 's'], [0.70, 'doblado', 's'], [1.06, 'rodillas', 'c'], [1.20, 'rodillas'], [1.48, 'abajo', 'c']], [[0, 0, 0, 0, 0, 0], [0.12, 0, 0.10, 0.08, 0, 0, 'g'], [0.46, -0.06, 0.30, 0.02, 0.2, 0.05, 's'], [0.70, 0.02, 0.36, -0.06, 0.1, -0.04, 's'], [1.06, 0.02, 0.34, 0.02, 0.05, 0.02, 'c'], [1.20, 0.02, 0.32, -0.10, 0.05, 0.05, 's'], [1.48, 0.04, 0.06, -1.47, 0.10, 0, 'c'], [1.60, 0.04, 0.05, -1.50, 0.10, 0, 's', 0.03]]),
};
CAIDAS.ladea.K.lado = true; // queda de medio lado
const FINAL = { espalda: 'arriba2', abajo: 'abajo2' };
/** La misma caída, pero la mitad de las veces el cuerpo queda de otra manera. */
export function variante(n, semilla) {
  const C = CAIDAS[n], p = C.K.pasos, f = FINAL[p[p.length - 1][1]]; if (!f || azar(semilla, 20) < 0.5) return C;
  return C.otra || (C.otra = { dura: C.dura, K: { ...C.K, pasos: p.map((x, i) => (i < p.length - 2 ? x : [x[0], f, x[2]])) } });
}
const POR_DETRAS = 1.9;
/** Lo que gira la caída n para que el cuerpo se vaya hacia donde lo empujaron: la de bruces ya va hacia adelante. */
export function rumbo(n, hacia) { return n === 'tropieza' && Math.abs(hacia) > POR_DETRAS ? hacia - Math.sign(hacia) * Math.PI : hacia; }
/** o: { hacia, zona: 'cabeza' | 'torso' | 'brazo' | 'pierna' | 'explosion' | 'golpe', fuerza: empuje (0 a 1), tipo: 'runner' | 'brute' | …, semilla: 0 a 1 }. */
export function cualCaida(o) {
  const s = o.semilla, f = o.fuerza || 0;
  if (Math.abs(o.hacia || 0) > POR_DETRAS && o.tipo !== 'brute') return 'tropieza'; // le llegó por la espalda: se va de frente
  if (o.tipo === 'brute') return o.zona === 'explosion' ? 'nuca' : 'mole';
  if (o.zona === 'explosion') return s < 0.5 ? 'vuela' : 'volantin';
  if (o.zona === 'golpe') return s < 0.5 ? 'giro' : 'nuca';
  if (f > 0.5) return o.zona === 'cabeza' ? (s < 0.6 ? 'volantin' : 'vuela') : 'vuela';
  if (o.zona === 'pierna') return o.tipo === 'runner' ? 'tropieza' : 'barrida';
  if (o.tipo === 'runner') return o.zona === 'cabeza' ? (s < 0.6 ? 'tropieza' : 'giro') : s < 0.55 ? 'tropieza' : 'barrida';
  if (o.zona === 'brazo') return s < 0.5 ? 'giro' : 'ladea';
  if (o.zona === 'cabeza') return s < 0.40 ? 'nuca' : s < 0.60 ? 'giro' : s < 0.78 ? 'ladea' : 'rodillas';
  return s < 0.30 ? 'rodillas' : s < 0.56 ? 'sienta' : s < 0.72 ? 'giro' : s < 0.88 ? 'ladea' : 'nuca';
}
