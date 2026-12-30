// Posturas de las figuras 3D: mueven los huesos con los datos que ya da el juego (paso, ataque, tiro recibido, caída).
// En el modelo, el frente es -z, y arriba es y. Cada hueso largo se orienta hacia una dirección del cuerpo.

let T = null, Q0, Q1, V0, V1, V2, E0, M0;
export function iniciar(three) { T = three; Q0 = new T.Quaternion(); Q1 = new T.Quaternion(); V0 = new T.Vector3(); V1 = new T.Vector3(); V2 = new T.Vector3(); E0 = new T.Euler(); M0 = new T.Matrix4(); }

/** Esqueleto de una figura: huesos, dirección de reposo de cada uno, giro total (q) y posición total (p). */
export function esqueleto(huesos) {
  const h = {}, rep = {}, q = {}, p = {}, sitio = {}, padre = {}, m = {};
  for (const b of huesos) { h[b.name] = b; q[b.name] = new T.Quaternion(); p[b.name] = new T.Vector3(); }
  for (const b of huesos) { padre[b.name] = b.parent && h[b.parent.name] ? b.parent.name : ''; sitio[b.name] = b.position.clone(); m[b.name] = b.position.clone(); if (padre[b.name]) m[b.name].add(m[padre[b.name]]); }
  for (const l of ['D', 'I']) {
    for (const [a, b] of [['brazo', 'antebrazo'], ['antebrazo', 'mano'], ['muslo', 'pierna'], ['pierna', 'pie']]) rep[a + l] = m[b + l].clone().sub(m[a + l]).normalize();
    rep['mano' + l] = rep['antebrazo' + l].clone();
  }
  const largo = (a, b) => m[a].distanceTo(m[b]);
  return { h, rep, q, p, sitio, padre, brazo: [largo('brazoD', 'antebrazoD'), largo('antebrazoD', 'manoD')], pierna: [largo('musloD', 'piernaD'), largo('piernaD', 'pieD')] };
}

const vec = (x, y, z) => V0.set(x, y, z).normalize();
function poner(z, n) { const a = z.padre[n]; if (a) z.h[n].quaternion.copy(Q0.copy(z.q[a]).invert().multiply(z.q[n])); else z.h[n].quaternion.copy(z.q[n]); }
function apuntar(z, n, x, y, zz, giro) {
  z.q[n].setFromUnitVectors(z.rep[n], vec(x, y, zz));
  if (giro) z.q[n].multiply(Q1.setFromAxisAngle(z.rep[n], giro));
  poner(z, n);
}
/** Giro respecto al hueso padre. */
function girar(z, n, x, y, zz) {
  const a = z.padre[n]; z.h[n].quaternion.setFromEuler(E0.set(x, y, zz, 'YXZ'));
  if (a) z.q[n].copy(z.q[a]).multiply(z.h[n].quaternion); else z.q[n].copy(z.h[n].quaternion);
}
/** Giro respecto al cuerpo entero. */
function fijar(z, n, x, y, zz) { z.q[n].setFromEuler(E0.set(x, y, zz, 'YXZ')); poner(z, n); }
/** Posición del hueso en el cuerpo, con las posturas ya puestas en los de arriba. */
function sitio(z, n) { const a = z.padre[n], p = z.p[n]; if (!a) return p.copy(z.h[n].position); return p.copy(z.h[n].position).applyQuaternion(z.q[a]).add(sitio(z, a)); }
/** Dos huesos que llegan a un punto (brazo o pierna). (px, py, pz): hacia dónde se dobla. */
function alcanzar(z, a, b, L, x, y, zz, px, py, pz, giroA, giroB) {
  const s = sitio(z, a), t = V1.set(x, y, zz), u = V2.copy(t).sub(s), d = Math.max(0.05, Math.min(L[0] + L[1] - 0.004, u.length())); u.normalize();
  const k = px * u.x + py * u.y + pz * u.z; let hx = px - k * u.x, hy = py - k * u.y, hz = pz - k * u.z; const n = Math.hypot(hx, hy, hz) || 1; hx /= n; hy /= n; hz /= n;
  const c = Math.max(-1, Math.min(1, (L[0] * L[0] + d * d - L[1] * L[1]) / (2 * L[0] * d))), e = Math.sqrt(1 - c * c);
  const ex = (u.x * c + hx * e) * L[0], ey = (u.y * c + hy * e) * L[0], ez = (u.z * c + hz * e) * L[0], fx = u.x * d - ex, fy = u.y * d - ey, fz = u.z * d - ez;
  apuntar(z, a, ex, ey, ez, giroA); apuntar(z, b, fx, fy, fz, giroB);
}
const s1 = (x) => Math.max(0, Math.min(1, x)), suave = (x) => { x = s1(x); return x * x * (3 - 2 * x); };
export { suave, girar, apuntar };

// ================================================================ zombis
// Cada caminante tiene su manera de andar: dob encorvado, lad ladeado, cab cabeza caída a un lado, gira torso torcido,
// s y m cuánto sube cada brazo (el bueno y el otro), ab brazos abiertos, codo doblado contra el pecho, gr largo del paso, mece bamboleo.
const ANDAR = [
  { dob: 0, lad: 0, cab: 0, gira: 0, s: 0.62, m: 0.30, ab: 0, codo: 0, gr: 1, mece: 1 },          // estira los brazos
  { dob: 0.10, lad: 0.13, cab: 0.34, gira: 0.22, s: 0.16, m: 0.02, ab: 0.10, codo: 0, gr: 0.8, mece: 1.7 },   // arrastra un lado, cabeza sobre el hombro
  { dob: 0.26, lad: -0.04, cab: -0.10, gira: -0.10, s: 0.14, m: 0.20, ab: 0.16, codo: 0.1, gr: 1.15, mece: 1.2 }, // encorvado, brazos colgando adelante
  { dob: -0.10, lad: -0.09, cab: -0.26, gira: -0.24, s: 0.46, m: 0.40, ab: -0.08, codo: 0.75, gr: 0.75, mece: 0.7 }, // tieso, garras contra el pecho
  { dob: 0.12, lad: 0.05, cab: 0.12, gira: 0.12, s: 0.86, m: 0.05, ab: 0.05, codo: 0, gr: 1.25, mece: 2.0 },   // un brazo al frente, a tumbos
];
/** o: datos de enemies.js. Tres maneras de moverse: caminante, corredor y bruto. */
export function posarZombi(z, e) {
  const id = e.T.id, corre = id === 'runner', bruto = id === 'brute';
  const ph = e.fase, sm = e.seed * 6.28, sn = Math.sin(ph), cs = Math.cos(ph), h = z.h;
  const cae = e.muerto ? suave(e.tm / 0.5) : 0, vivo = 1 - cae;
  const go = e.golpe > 0 && !e.muerto ? Math.sin((1 - e.golpe / 0.22) * Math.PI) * (e.golpe / 0.22) : 0;
  const at = e.lunge > 0 ? Math.sin(s1(e.lunge / 0.35) * Math.PI) : 0;
  const cerca = suave((3.2 - e.d) / 2), cojo = e.pierna ? 1.5 : 1;
  const A = corre || bruto ? ANDAR[0] : ANDAR[Math.floor(((e.seed * 17.31 + 0.13) % 1) * ANDAR.length)], es = e.seed > 0.5 ? -1 : 1, q = vivo * (1 - 0.7 * cerca); // de cerca se endereza y ataca
  const dob = corre ? 0.62 : bruto ? -0.02 : A.dob * (1 - 0.5 * cae), lad = A.lad * es * q; // cuánto va encorvado
  h.pelvis.position.set(0.022 * sn * (bruto ? 2.2 : 1), 0.960 - (corre ? 0.11 - 0.035 * Math.cos(ph * 2) : 0.028 + 0.016 * Math.cos(ph * 2)) - (e.pierna ? 0.03 : 0) - at * 0.04 - cae * 0.10 - (bruto ? 0.03 : 0), corre ? 0.10 : 0);
  girar(z, 'pelvis', (-0.05 - dob * 0.45) * vivo, (corre ? 0.22 : 0.10) * cs, 0.045 * sn * cojo * (bruto ? 1.8 : A.mece) - lad * 0.5);
  girar(z, 'vientre', -0.17 - dob * 0.35 - 0.10 * at + 0.18 * go, -(corre ? 0.18 : 0.08) * cs + A.gira * es * q * 0.5, -0.05 * sn * A.mece + 0.05 * e.tilt + lad * 1.4);
  girar(z, 'pecho', -0.27 - dob * 0.45 - 0.03 * Math.sin(ph * 2 + 0.6) - 0.24 * at + (e.golpeCab ? 0.1 : 0.3) * go, -(corre ? 0.26 : 0.14) * cs + go * 0.3 * e.golpeLado + A.gira * es * q * 0.7, 0.05 * sn + 0.25 * e.tilt + lad);
  girar(z, 'cuello', -0.06 + dob * 0.55 + (bruto ? -0.12 : 0) + (corre ? 0.05 : 0.10) * Math.sin(ph * 0.5 + sm), 0.06 * Math.sin(ph * 0.31 + sm) - A.gira * es * q * 0.7, 0.5 * e.tilt - lad * 1.2 + A.cab * es * q * 0.35 + (e.golpeCab ? go * 0.4 * e.golpeLado : 0));
  girar(z, 'cabeza', 0.46 + dob * 0.75 + 0.05 * Math.sin(ph + 1) + (e.golpeCab ? go * 0.7 : -go * 0.2) + cae * (e.muerteCab ? 0.7 : 0.35) - cae * 0.3, 0.10 * Math.sin(ph * 0.43 + sm) - A.gira * es * q * 0.4, 0.8 * e.tilt + A.cab * es * q * 0.65 + 0.07 * Math.sin(ph * 0.7) + cae * 0.3 * e.lado);
  if (!corre && !bruto) { const c = sitio(z, 'cabeza').x; h.pelvis.position.x -= c * 0.8 * vivo; } // equilibra el peso; así la cabeza queda donde el juego cuenta el tiro
  // ninguna cara es igual a la otra: ancho, alto y fondo del cráneo, y largo de la mandíbula
  const r1 = (e.seed * 7.13) % 1, r2 = (e.seed * 13.37 + 0.31) % 1, r3 = (e.seed * 29.7 + 0.67) % 1;
  h.cabeza.scale.set(0.91 + 0.17 * r1 + (bruto ? 0.05 : 0), 1.07 - 0.13 * r2, 0.95 + 0.10 * r3); h.quijada.scale.set(0.92 + 0.2 * r3, 0.86 + 0.32 * r2, 0.94 + 0.16 * r1);
  girar(z, 'quijada', -(0.03 + 0.07 * Math.abs(Math.sin(ph * 0.45 + e.seed * 5)) + 0.18 * at + 0.1 * go + (corre ? 0.08 : 0)), 0, 0.02 * Math.sin(ph * 1.7));
  for (let s = 1; s >= -1; s -= 2) {
    const l = s > 0 ? 'D' : 'I', roto = e.brazo && s < 0;
    if (bruto) { // brazos abiertos y pesados; ataca de arriba abajo con los dos
      const b = Math.sin(ph * 0.5 + (s > 0 ? 0 : Math.PI)) * 0.22, sube = at * 1.9 + cerca * 0.35;
      apuntar(z, 'brazo' + l, s * (0.62 - at * 0.3 + 0.2 * cae), -1 + sube, -0.22 - b - at * 0.5 + go * 0.4, -s * (0.3 + at * 0.4));
      apuntar(z, 'antebrazo' + l, s * (0.16 - 0.25 * at), -1 + sube * 0.8, -0.62 - b * 0.7 - at * 0.8, -s * (0.6 + at * 0.6));
      apuntar(z, 'mano' + l, s * (-0.05 - 0.1 * at), -0.9 + sube * 0.3, -0.7, -s * (0.6 + at * 0.6));
    } else if (corre) { // manotea al correr y se lanza al llegar
      const b = Math.sin(ph + (s > 0 ? 0 : Math.PI)), a = Math.max(at, cerca * 0.8);
      apuntar(z, 'brazo' + l, s * (0.34 + 0.4 * cae), -0.95 + 0.55 * a + 0.1 * b, (-0.15 - 0.55 * b) * (1 - a) - 0.9 * a + go * 0.4, -s * 0.5);
      apuntar(z, 'antebrazo' + l, s * (0.06 - 0.12 * a), -0.35 + 0.35 * a + 0.35 * Math.max(0, b), -0.9 - 0.2 * b, -s * 0.9);
      apuntar(z, 'mano' + l, s * 0.02, -0.55 - 0.3 * at, -0.8, -s * 1.0);
    } else {
      const b = Math.sin(ph * 0.6 + (s > 0 ? 0 : 1.5) + sm) * 0.10, k = e.seed > 0.5 ? -s : s, sube = k > 0 ? A.s + (0.92 - A.s) * cerca : A.m + (0.85 - A.m) * cerca, cd = A.codo * q;
      const u = (roto ? 0.15 : sube) * vivo + at * 0.35 + 0.05 * s * sn;
      apuntar(z, 'brazo' + l, s * (0.30 + A.ab * q + 0.12 * go + 0.4 * cae), -1 + u * 0.85 * (1 - 0.6 * cd) + b * 0.5 * A.mece, -(0.25 + u * 0.75) * (1 - 0.5 * cd) + go * 0.4, -s * 0.5 * u);
      apuntar(z, 'antebrazo' + l, s * (0.02 - 0.10 * at + 0.2 * cae - 0.42 * cd), -0.55 + u * 0.72 + b + 0.75 * cd, -(0.45 + u * 0.65), -s * (0.4 + 0.9 * u));
      apuntar(z, 'mano' + l, s * (0.05 + 0.15 * b - 0.3 * cd), -0.62 + u * 0.35 - b - at * 0.4 - 0.3 * cd, -0.7, -s * (0.4 + 0.9 * u));
    }
  }
  // piernas: el caminante arrastra una, el corredor da zancadas y el bruto pisa ancho
  for (let s = 1; s >= -1; s -= 2) {
    const l = s > 0 ? 'D' : 'I', p = ph + (s > 0 ? Math.PI : 0), arr = corre || bruto ? 1 : s > 0 ? 0.55 : 1, gr = corre ? 0.62 : bruto ? 0.26 : 0.30 * A.gr;
    const av = -Math.cos(p) * gr * (0.7 + 0.3 * arr) * vivo, lev = Math.max(0, Math.sin(p)) * arr * vivo * (corre ? 1.7 : bruto ? 0.8 : 1);
    const a1 = av + 0.35 * lev + 0.45 * cae + (corre ? 0.42 : 0), do1 = 0.10 + 0.55 * lev + 0.7 * cae * (s === e.lado ? 1 : 0.5) + (corre ? 0.62 : 0), a2 = a1 - do1 - 0.10;
    const ab = bruto ? 0.16 : 0.075;
    apuntar(z, 'muslo' + l, s * (ab + 0.1 * cae), -Math.cos(a1), -Math.sin(a1), -s * (s > 0 || bruto ? 0.22 : 0.05));
    apuntar(z, 'pierna' + l, s * 0.03, -Math.cos(a2), -Math.sin(a2), -s * (s > 0 || bruto ? 0.25 : 0.05));
    fijar(z, 'pie' + l, -0.35 * lev - 0.25 * Math.max(0, -av) * 1.6, -s * (s > 0 || bruto ? 0.30 : 0.06), 0);
  }
}

// ================================================================ combatiente de Guerra
let BD = null, BI = null; const EJ = [];
/** Orienta la mano: a = hacia los dedos, n = palma. */
function mano(z, l, ax, ay, az, nx, ny, nz) {
  if (!BD) for (let i = 0; i < 6; i++) EJ.push(new T.Vector3());
  const base = (a, n, m) => { const w = EJ[2].copy(a).cross(n).normalize(), k = EJ[3].copy(w).cross(a); return m.makeBasis(a, k, w); };
  if (!BD) for (const s of [1, -1]) { const a = z.rep[s > 0 ? 'manoD' : 'manoI'].clone(), m = new T.Matrix4(); base(a, EJ[4].set(-s, 0, 0), m); m.invert(); if (s > 0) BD = m; else BI = m; }
  base(EJ[0].set(ax, ay, az).normalize(), EJ[1].set(nx, ny, nz), M0).multiply(l === 'D' ? BD : BI);
  z.q['mano' + l].setFromRotationMatrix(M0); poner(z, 'mano' + l);
}
/**
 * o: { t, paso 0..1, vx, vz (m/s, a su derecha y hacia su frente), mov 0..1, retro 0..1 (retroceso), golpe 0..1, golpeLado,
 *      muerto, tm, lado, nace 0..1 (recién reaparecido), bajo 0..1 (rifle abajo, listo), v 0..3 (cómo se para cada uno), mira -1..1 (hacia dónde vigila) }
 */
// peso del cuerpo: agacha, inclina al frente, perfil del tronco, abre los pies, ladeo de la cabeza sobre la culata
const PARADA = [
  { baja: 0.012, inc: 0.05, gira: -0.34, ab: 0.030, cab: -0.13, ade: 0 },
  { baja: 0.032, inc: 0.10, gira: -0.16, ab: 0.070, cab: -0.09, ade: 0.05 },
  { baja: 0.020, inc: 0.02, gira: -0.52, ab: 0.010, cab: -0.17, ade: -0.03 },
  { baja: 0.040, inc: 0.12, gira: -0.40, ab: 0.050, cab: -0.11, ade: 0.09 },
];
export function posarSoldado(z, o) {
  const S = PARADA[o.v | 0], bj = (o.bajo || 0) * (o.muerto ? 0 : 1), mi = (o.mira || 0) * bj;
  const h = z.h, t = o.t, m = o.mov, cae = o.muerto ? suave(o.tm / 0.42) : 0, vivo = 1 - cae, re = o.retro, go = o.golpe, baja = 0.015 + S.baja + 0.02 * m + 0.30 * o.nace + 0.006 * Math.sin(t * 1.7);
  const ph = o.paso * 6.2832, resp = Math.sin(t * 1.9);
  h.pelvis.position.set(0.018 * Math.sin(ph) * m + 0.012 * Math.sin(t * 0.55 + S.gira * 9) * (1 - m), 0.960 - baja - 0.022 * m * Math.abs(Math.cos(ph)) - 0.36 * cae, 0.115 + 0.03 * go);
  const inc = (S.inc + 0.06 * m) * vivo;
  girar(z, 'pelvis', -0.02 - inc * 0.4 + 0.05 * go, S.gira * vivo, 0.03 * Math.sin(ph) * m);
  girar(z, 'vientre', -0.02 - inc * 0.5 - 0.10 * o.nace + 0.20 * go - 0.15 * cae, -(0.44 + S.gira) * 0.5 * vivo + 0.10 * mi, 0.04 * Math.sin(ph + 0.6) * m);
  girar(z, 'pecho', -0.03 - inc * 0.4 + 0.014 * resp + 0.05 * re + 0.22 * go - 0.25 * cae, -(0.68 + S.gira) * 0.35 * vivo + 0.30 * go * o.golpeLado + 0.16 * mi, 0.02 * Math.sin(ph) * m);
  fijar(z, 'cuello', -0.16 + 0.30 * go - 0.3 * cae, -0.10 * (1 - bj) + 0.25 * mi, -0.10 * (1 - bj));
  fijar(z, 'cabeza', -0.05 + 0.03 * re + 0.35 * go - 0.4 * cae, 0.02 * (1 - bj) + 0.55 * mi + 0.25 * go * o.golpeLado, S.cab * (1 - bj) + 0.3 * cae * o.lado);
  h.pelvis.position.x -= sitio(z, 'cabeza').x * 0.85 * vivo; // la cabeza sobre los pies, donde el juego cuenta el tiro
  // el rifle apoyado en el hombro derecho, mirando al frente del cuerpo
  // bajo: la culata sigue en el hombro y el cañón apunta al piso, cruzado frente al cuerpo
  const hd = sitio(z, 'brazoD'), suel = cae * cae, vai = 0.020 * Math.sin(ph) * m, ax = hd.x - 0.050 - 0.105 * bj + vai, ay = hd.y + 0.040 + 0.004 * resp - 0.25 * suel - 0.215 * bj + 0.012 * Math.abs(Math.cos(ph)) * m, az = hd.z - 0.400 + 0.030 * re + 0.110 * bj;
  z.q.arma.setFromEuler(E0.set(0.012 * resp + 0.05 * re + 0.25 * go - 0.7 * suel - (0.62 + 0.10 * S.ade) * bj, 0.06 * go * o.golpeLado + 0.5 * suel + (0.42 + S.gira * 0.2) * bj + 0.2 * mi, 0.4 * suel - 0.16 * bj, 'YXZ')); poner(z, 'arma');
  h.arma.position.copy(V0.set(ax, ay, az).sub(sitio(z, 'pecho')).applyQuaternion(Q0.copy(z.q.pecho).invert()));
  // manos: la derecha en la empuñadura, la izquierda bajo el guardamanos
  const qa = z.q.arma, gd = V0.set(0.004, -0.052, 0.108).applyQuaternion(qa), dx = ax + gd.x, dy = ay + gd.y, dz = az + gd.z;
  alcanzar(z, 'brazoD', 'antebrazoD', z.brazo, dx + 0.012, dy - 0.020, dz + 0.066, 0.42, -0.95, 0.14, -0.2, -0.6);
  mano(z, 'D', -0.10, 0.20, -1, -1, 0.1, 0);
  const gi = V0.set(0, 0.000, -0.170).applyQuaternion(qa), ix = ax + gi.x, iy = ay + gi.y, iz = az + gi.z, su = suel * 0.8;
  alcanzar(z, 'brazoI', 'antebrazoI', z.brazo, ix - 0.052 - su * 0.3, iy - 0.040 - su * 0.4, iz + 0.050 + su * 0.2, -0.32, -1.0, 0.05, 0.2, 0.9);
  mano(z, 'I', 0.62, 0.16, -0.75, 0.30, 0.95, 0.25);
  // piernas: la izquierda adelante; al moverse, cada pie se planta y luego se adelanta hacia donde va
  const vx = o.vx, vz = o.vz, v = Math.hypot(vx, vz) || 1;
  for (let s = 1; s >= -1; s -= 2) {
    const l = s > 0 ? 'D' : 'I', p = (o.paso + (s > 0 ? 0.5 : 0)) % 1, apoyo = p < 0.55, k = apoyo ? 1 - 2 * p / 0.55 : -1 + 2 * suave((p - 0.55) / 0.45), lev = apoyo ? 0 : Math.sin((p - 0.55) / 0.45 * Math.PI);
    const x = s * (0.125 + S.ab) + (s > 0 ? 0.03 : 0) + k * 0.24 * m * vx / v, zz = (s > 0 ? 0.24 + S.ade : -0.13 - S.ade) * (1 - 0.35 * m) - k * 0.27 * m * vz / v - 0.16 * cae * s;
    const y = 0.092 + 0.10 * lev * m + (s > 0 ? 0.035 * o.nace : 0);
    alcanzar(z, 'muslo' + l, 'pierna' + l, z.pierna, x + s * 0.10 * cae, y, zz, s * 0.28, 0, -1, -s * 0.2, -s * 0.2);
    fijar(z, 'pie' + l, -0.28 * lev * m - (s > 0 ? 0.10 + 0.25 * o.nace : 0), -s * (s > 0 ? 0.55 : 0.12), 0);
  }
}
