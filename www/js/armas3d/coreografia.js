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
  vuelo: rec({ pel: [-0.10, 0, 0], vi: [-0.34, 0, 0], pe: [-0.30, 0, 0], cu: [-0.30, 0, 0], ca: [-0.40, 0.10, 0], bD: [0.55, 0.05, -0.85], aD: [0.25, 0.30, -0.95], bI: [-0.50, 0.20, -0.85], aI: [-0.30, 0.05, -1], mD: [0.18, -0.55, -0.82], iD: [0.08, -0.80, -0.55], mI: [-0.20, -0.35, -0.92], iI: [-0.10, -0.62, -0.75] }),
  estrella: rec({ pel: [0.08, 0, 0], vi: [0.16, 0, 0], pe: [0.32, 0, 0], cu: [0.25, 0, 0], ca: [0.38, 0.12, 0.10], bD: [0.95, 0.30, 0.15], aD: [0.85, 0.55, -0.15], bI: [-0.95, 0.20, 0.25], aI: [-0.90, 0.40, -0.25], mD: [0.36, -0.95, 0.12], iD: [0.18, -0.85, 0.55], mI: [-0.34, -0.95, -0.22], iI: [-0.14, -0.90, 0.36] }),
  arriba: rec({ pel: [0, 0, 0], vi: [0.04, 0.03, 0], pe: [0.06, 0.05, 0.03], cu: [0.02, 0.10, 0], ca: [0.10, 0.55, 0.10], bD: [0.95, -0.35, 0.18], aD: [0.70, 0.55, 0.10], bI: [-0.80, -0.70, 0.18], aI: [-0.75, -0.70, 0.02], mD: [0.24, -1, 0.02], iD: [0.14, -1, 0.05], mI: [-0.36, -0.82, -0.50], iI: [-0.10, -0.80, 0.52], pD: -0.5, pI: -0.1 }),
  abajo: rec({ pel: [0, 0, 0], vi: [0.03, 0.06, 0.02], pe: [0.05, 0.05, 0.05], cu: [0.10, 0.35, 0], ca: [0.12, 0.80, 0.10], bD: [0.88, 0.40, -0.10], aD: [0.35, 0.95, -0.14], bI: [-0.80, -0.62, -0.08], aI: [-0.55, -0.85, -0.16], mD: [0.18, -1, 0.02], iD: [0.10, -1, 0.06], mI: [-0.42, -0.90, -0.12], iI: [0.10, -0.95, 0.12], pD: -1.1, pI: -1.0 }),
  costado: rec({ pel: [-0.10, 0, 0], vi: [-0.18, 0, 0.05], pe: [-0.20, 0.10, 0.08], cu: [-0.10, 0, 0.12], ca: [-0.18, 0.10, 0.22], bD: [0.18, 0.35, -0.95], aD: [0.10, 0.55, -0.85], bI: [-0.10, -0.75, -0.70], aI: [0.20, -0.35, -0.95], mD: [0.05, -0.80, -0.62], iD: [0.02, -0.75, 0.68], mI: [-0.10, -0.95, -0.25], iI: [-0.04, -0.85, 0.52], pD: -0.5, pI: -0.4 }),
  trompo: rec({ pel: [0.04, 0, 0.06], vi: [0.06, 0.16, 0.05], pe: [0.10, 0.22, 0.06], cu: [0.15, 0.25, 0.15], ca: [0.20, 0.30, 0.20], bD: [1, -0.12, 0.05], aD: [0.90, 0.18, 0.40], bI: [-1, 0.05, -0.15], aI: [-0.90, 0.10, -0.45], mD: [0.10, -1, -0.02], iD: [0.03, -1, 0.10], mI: [-0.40, -0.85, 0.25], iI: [-0.20, -0.55, 0.85], pI: -0.7 }),
  suelta: rec({ pel: [0.06, 0, 0], vi: [0.10, -0.10, 0], pe: [0.22, -0.22, 0.05], cu: [0.10, 0.20, 0], ca: [0.30, 0.25, 0], bD: [0.62, 0.72, -0.25], aD: [0.35, 0.95, 0.05], bI: [-0.60, 0.05, -0.80], aI: [-0.25, 0.65, -0.75], mD: [0.13, -1, 0.16], iD: [0.05, -1, 0.34], mI: [-0.12, -0.94, -0.34], iI: [-0.05, -1, 0.05] }),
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
const fotos = new WeakMap(); // esqueleto -> { postura: { hueso: giro } }
function foto(z, n) {
  let f = fotos.get(z); if (!f) fotos.set(z, f = {});
  if (f[n]) return f[n];
  poner(z, POSTURAS[n]); return (f[n] = copiar(z));
}
function copiar(z) { const o = {}; for (const n of HUESOS) if (z.h[n]) o[n] = z.h[n].quaternion.clone(); return o; }

// ---------------------------------------------------------------- tiempo
const lim = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const LLEGA = { l: (k) => k, s: (k) => k * k * (3 - 2 * k), g: (k) => 1 - (1 - k) ** 3, c: (k) => k * k };
function tramo(l, q) { let i = 0; while (i < l.length - 2 && q >= l[i + 1][0]) i++; const a = l[i], b = l[Math.min(l.length - 1, i + 1)]; return [a, b, b[0] > a[0] ? lim((q - a[0]) / (b[0] - a[0])) : 1]; }
/** Una lista [[s, valor…]] leída en s, con entradas y salidas suaves. */
export function leer(l, s, i = 1) { const [a, b, k] = tramo(l, s), e = LLEGA.s(k); return a[i] + (b[i] - a[i]) * e; }

const SAL = { x: 0, y: 0, z: 0, q: null, p: null, bajo: 0 };
/**
 * Pone el cuerpo en el segundo q de la coreografía K y devuelve su sitio: { x, y, z, q } respecto al punto del piso donde
 * estaba parado y a su frente. de: la postura con la que venía (copiar()); si no hay, la primera de K.
 */
export function posar(three, z, K, q, de) {
  iniciar(three); const pasos = K.pasos;
  for (const n of HUESOS) { // cada hueso, a su tiempo
    if (!z.h[n]) continue;
    const [a, b, k] = tramo(pasos, q - (TARDA[n] || 0)), fa = a[1] === 'de' ? de : foto(z, a[1]), fb = b[1] === 'de' ? de : foto(z, b[1]);
    Q.copy(fa[n]).slerp(fb[n], LLEGA[b[2] || 's'](k)); (z.b || (z.b = {}))[n] = (z.b[n] || new T.Quaternion()).copy(Q);
  }
  for (const n of HUESOS) if (z.h[n]) z.h[n].quaternion.copy(z.b[n]);
  z.h.pelvis.position.set(0, 0.96, 0);
  avanzar(z);
  const [a, b, k] = tramo(K.raiz, q), e = LLEGA[b[6] || 's'](k), v = (i) => a[i] + (b[i] - a[i]) * e;
  R.setFromEuler(E.set(v(3), v(4), v(5), 'YXZ'));
  let bajo = 9; for (const [n, x, y, zz, r] of TOCA) { A.set(x, y, zz).applyQuaternion(z.q[n]).add(z.p[n]).sub(z.p.pelvis).applyQuaternion(R); if (A.y - r < bajo) bajo = A.y - r; }
  const salto = (b[7] || 0) * 4 * k * (1 - k);
  B.copy(z.p.pelvis).applyQuaternion(R);
  SAL.p = SAL.p || new T.Vector3(); SAL.p.set(v(1), salto - bajo, v(2)); // la pelvis
  SAL.x = v(1) - B.x; SAL.y = salto - bajo - B.y; SAL.z = v(2) - B.z; SAL.q = R; SAL.alto = salto; return SAL;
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
