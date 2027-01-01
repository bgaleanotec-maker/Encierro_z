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

// ---------------------------------------------------------------- pies que se plantan
// El pie que apoya se queda quieto en el piso: va de adelante hacia atrás a la misma velocidad a la que avanza el cuerpo.
// u: en qué va el paso de esa pierna (0 apoya el talón, ap despega la punta, 1 vuelve a apoyar); ap: qué parte del ciclo apoya.
const PA = { k: 0, lev: 0, pit: 0 }; // k: 1 adelante a -1 atrás; lev: cuánto va en el aire; pit: punta arriba (+) o talón arriba (-)
function zancada(u, ap, talon, punta) {
  u -= Math.floor(u); if (u < ap) { const q = u / ap; PA.k = 1 - 2 * q; PA.lev = 0; PA.pit = talon * (1 - suave(q / 0.22)) - punta * suave((q - 0.55) / 0.45); return; }
  const q = (u - ap) / (1 - ap), m = -Math.min(1.2, 2 * (1 - ap) / ap), a = q * q, b = a * q; // sale y llega con la velocidad del piso: no da tirones
  PA.k = -(2 * b - 3 * a + 1) + (b - 2 * a + q) * m + (3 * a - 2 * b) + (b - a) * m; PA.lev = Math.sin(q * Math.PI); PA.pit = -punta * (1 - suave(q / 0.6)) + talon * suave((q - 0.6) / 0.4);
}
/** Pierna que llega al piso: (x, zz) es donde quedaría el tobillo con el pie plano; alto, cuánto lo levanta. */
function plantar(z, l, x, zz, alto, pit, giro, px, tuerce) {
  const s = Math.sin(pit), c = Math.cos(pit), y = Math.max(0.05 + 0.03 * c + 0.06 * s, 0.03 + 0.05 * c - 0.15 * s); // el talón o la punta, lo que toque
  const g = (z.pie || (z.pie = {}))[l] || (z.pie[l] = [0, 0]); g[0] = px; g[1] = tuerce;
  alcanzar(z, 'muslo' + l, 'pierna' + l, z.pierna, x, y + alto, zz + (pit < 0 ? -0.15 + 0.05 * s + 0.15 * c : 0.06 + 0.03 * s - 0.06 * c), px, 0, -1, tuerce, tuerce);
  fijar(z, 'pie' + l, pit, giro, 0);
}
const TOB = [0, 0, 0, 0, 0, 0], LAD = ['D', 'I'];
/** Baja la cadera sin mover los pies de donde están. */
export function agachar(z, cuanto) {
  for (let i = 0; i < 2; i++) { const p = sitio(z, 'pie' + LAD[i]); TOB[i * 3] = p.x; TOB[i * 3 + 1] = p.y; TOB[i * 3 + 2] = p.z; } z.h.pelvis.position.y -= cuanto;
  for (let i = 0; i < 2; i++) { const l = LAD[i], g = z.pie && z.pie[l]; if (!g) continue; alcanzar(z, 'muslo' + l, 'pierna' + l, z.pierna, TOB[i * 3], TOB[i * 3 + 1], TOB[i * 3 + 2], g[0], 0, -1, g[1], g[1]); poner(z, 'pie' + l); }
}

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
// Cómo pisa cada uno. ap: parte del ciclo con el pie en el piso; baja: cuánto flexiona; centro: los pies, respecto a la cadera;
// ancho; alza: cuánto levanta el pie; talon y punta: cómo rueda el pie; k: alto del juego sobre alto del modelo.
const PISA = {
  walker: { L: 1.24, ap: 0.62, baja: 0.036, bota: 0.014, centro: 0.045, ancho: 0.125, alza: 0.055, talon: 0.16, punta: 0.50, k: 1 },
  runner: { L: 2.0, ap: 0.36, baja: 0.112, bota: 0.030, centro: 0.10, ancho: 0.085, alza: 0.20, talon: 0.05, punta: 0.75, k: 0.858 },
  brute: { L: 1.55, ap: 0.62, baja: 0.058, bota: 0.022, centro: 0.03, ancho: 0.195, alza: 0.075, talon: 0.22, punta: 0.42, k: 1.257 },
};
/** Un zarpazo: cuánto lleva el brazo alzado (aviso) y cuánto lleva lanzado. e.amaga sube en los 0,42 s antes de pegar (enemies.js: AVISO): alza, aguanta y suelta. */
const ZAR = { alza: 0, pega: 0 };
function zarpazo(e) {
  const t = e.lunge > 0 ? 0.35 - e.lunge : e.amaga > 0 ? -0.42 * (1 - e.amaga) : -1, f = e.lunge > 0 ? Math.max(e.amaga || 0, suave(t / 0.08)) : 1; // segundos desde el golpe; sin aviso (llegó por la red), entra suave
  ZAR.alza = f * (t < -0.42 ? 0 : t < -0.06 ? suave((t + 0.42) / 0.20) : 1 - suave((t + 0.06) / 0.10)); ZAR.pega = f * (t < -0.06 ? 0 : t < 0.04 ? suave((t + 0.06) / 0.10) : 1 - suave((t - 0.07) / 0.28));
}
const az = (s, k) => { const x = Math.sin(s * 91.7 + k * 47.3) * 9631.17; return x - Math.floor(x); };
/** Tic de cuello: un tirón seco cada tanto, que se suelta temblando. s: segundos del zombi. */
function tic(s, seed, k) { const v = s / 1.9 + seed * 7, n = Math.floor(v), r = az(seed, n % 997), t = (v - n) * 1.9 - 0.2 - r; return r > k || t <= 0 ? 0 : (r * 97 % 1 > 0.5 ? 1 : -1) * Math.min(1, t / 0.035) * Math.exp(-t * 7.5) * Math.cos(t * 13); }
const RQ = [null, null, null];
/** Sobre esa rodilla: el muslo baja hasta que la rodilla toca el piso y la pierna queda atrás. w: cuánto (0 a 1). */
function arrodilla(z, l, s, w) {
  for (let i = 0; i < 3; i++) (RQ[i] || (RQ[i] = new T.Quaternion())).copy(z.h[['muslo', 'pierna', 'pie'][i] + l].quaternion);
  const c = Math.max(0.2, Math.min(1, (sitio(z, 'muslo' + l).y - 0.075) / z.pierna[0])); apuntar(z, 'muslo' + l, s * 0.05, -c, -Math.sqrt(1 - c * c), -s * 0.1); apuntar(z, 'pierna' + l, 0, -0.03, 1, -s * 0.1); girar(z, 'pie' + l, -1.15, 0, 0);
  for (let i = 0; i < 3; i++) z.h[['muslo', 'pierna', 'pie'][i] + l].quaternion.slerp(RQ[i], 1 - w);
}
/**
 * o: datos de enemies.js. Tres maneras de moverse: caminante, corredor y bruto. e.anda (radianes) avanza con lo que de
 * verdad camina y mueve las piernas; e.fase sigue con el reloj y mueve lo demás. e.quieto: 1 cuando ya no camina.
 */
export function posarZombi(z, e) {
  const id = e.T.id, corre = id === 'runner', bruto = id === 'brute', PI = PISA[id] || PISA.walker;
  const ph = e.anda === undefined ? e.fase : e.anda, tt = e.fase, qu = e.quieto || 0, an = 1 - qu, sm = e.seed * 6.28, sn = Math.sin(ph) * an, cs = Math.cos(ph) * an, h = z.h;
  const mz = Math.sin(tt * 0.45 + sm) * qu, rs = Math.sin(tt * 0.9 + sm) * qu; // quieto: pasa el peso de un pie al otro y respira
  const cae = e.muerto ? suave(e.tm / 0.5) : 0, vivo = 1 - cae;
  const go = e.golpe > 0 && !e.muerto && !e.re ? Math.sin((1 - e.golpe / 0.22) * Math.PI) * (e.golpe / 0.22) : 0;
  zarpazo(e); const at = ZAR.pega * vivo, al = ZAR.alza * vivo, ae = al * (corre ? 0.35 : 1); // ae: cuánto se echa atrás; el corredor poco, para que su cabeza no se salga de donde se cuenta el tiro
  const cerca = suave((3.2 - e.d) / 2), cojo = 1;
  // ninguno camina parejo: una pierna le queda corta (malo), la cadera se cae de ese lado cuando la carga y pasa poco tiempo sobre ella; herida, mucho más
  const sd = e.seed, malo = (e.pierna && e.cojea) || e.malo || 1, cm = (e.pierna ? (bruto ? 1.2 : corre ? 0.7 : 1.8) : corre || bruto ? 0 : 0.35 + 0.65 * az(sd, 1)) * (e.muerto ? 0 : 1), apM = PI.ap - 0.085 * cm, apB = Math.min(0.68, PI.ap + 0.04 * cm);
  const um = ph / 6.2832 + (malo > 0 ? 0 : 0.5), uc = um - Math.floor(um), carga = uc < apM ? Math.sin(Math.PI * uc / apM) * an * cm : 0, hu = suave(e.hunde || 0) * (e.muerto ? 0 : 1);
  const tp = e.trop > 0 && !e.muerto ? 1 - e.trop / 0.8 : 0, tz = tp > 0 ? suave(tp / 0.28) * (1 - suave((tp - 0.35) / 0.65)) : 0; // tropiezo: se va de frente, manotea y se recupera
  const seg = tt / (corre ? 9 : bruto ? 3.2 : 4.2), ti = tic(seg, sd, 0.30 + 0.45 * qu) * (0.45 + 0.55 * qu) * (1 - Math.max(0, e.amaga || 0)) * (e.lunge > 0 || e.muerto ? 0 : 1);
  const mp = (e.miraP || 0) * 0.36 * vivo, mc = (e.mira || 0) * vivo - mp; // el pecho te sigue un poco y tarde; la cabeza, el resto
  const A = corre || bruto ? ANDAR[0] : ANDAR[Math.floor(((e.seed * 17.31 + 0.13) % 1) * ANDAR.length)], es = e.seed > 0.5 ? -1 : 1, q = vivo * (1 - 0.7 * cerca); // de cerca se endereza y ataca
  const dob = (corre ? 0.47 - 0.05 * qu : bruto ? -0.02 : A.dob * (1 - 0.5 * cae)), lad = A.lad * es * q; // cuánto va encorvado
  const rebota = PI.bota * Math.cos((ph - (PI.ap - 0.5) * 3.1416) * 2) * an; // más bajo con los dos pies en el piso; el corredor, al apoyar
  h.pelvis.position.set((0.022 * sn + 0.030 * mz) * (bruto ? 2 : 1), 0.960 - PI.baja - (corre ? -rebota - 0.020 * qu : rebota) - 0.024 * carga - 0.04 * tz - (corre ? 0.305 : 0.382) * hu - at * 0.02 + 0.006 * rs - cae * 0.10, (corre ? 0.10 * an : 0) + 0.04 * ae - 0.07 * at);
  girar(z, 'pelvis', (-0.05 - dob * 0.45 + 0.06 * ae - 0.02 * at) * vivo, (corre ? 0.22 : 0.10) * cs + 0.18 * Math.sin(tt * 0.5 + e.seed * 6) * vivo, (0.045 * sn + 0.03 * mz) * cojo * (bruto ? 1.8 : A.mece) - lad * 0.5 - malo * (0.055 * carga + 0.030 * cm * an));
  girar(z, 'vientre', -0.17 - dob * 0.35 - 0.05 * at + 0.10 * ae + 0.18 * go - 0.20 * tz - 0.16 * hu, -(corre ? 0.18 : 0.08) * cs + A.gira * es * q * 0.5 + mp * 0.4, -0.05 * (sn + mz) * A.mece + 0.05 * e.tilt + lad * 1.4 - malo * (0.045 * carga + 0.10 * hu));
  girar(z, 'pecho', -0.27 - dob * 0.45 - 0.03 * Math.sin(ph * 2 + 0.6) * an - 0.03 * rs - 0.13 * at + 0.24 * ae + (e.golpeCab ? 0.1 : 0.3) * go - 0.13 * tz - 0.10 * hu, mp * 0.6 - (corre ? 0.26 : 0.14) * cs + go * 0.3 * e.golpeLado + A.gira * es * q * 0.7 - (bruto ? 0 : 0.34 * (al - at) * es), 0.05 * sn + 0.25 * e.tilt + lad - malo * 0.04 * carga);
  girar(z, 'cuello', 0.05 * cerca + 0.10 * hu + 0.12 * tz - 0.06 + dob * 0.55 + (bruto ? -0.12 : 0) - 0.14 * ae + (corre ? 0.05 : 0.10) * Math.sin(tt * 0.5 + sm), 0.06 * Math.sin(tt * 0.31 + sm) - A.gira * es * q * 0.7 + mc * 0.45 + 0.22 * ti, 0.5 * e.tilt - lad * 1.2 + A.cab * es * q * 0.35 + (e.golpeCab ? go * 0.4 * e.golpeLado : 0) + malo * 0.06 * carga + 0.16 * ti);
  girar(z, 'cabeza', 0.06 * cerca + 0.14 * hu + 0.10 * Math.abs(ti) + 0.46 + dob * 0.75 + 0.05 * Math.sin(ph + 1) * an - 0.10 * ae + 0.16 * at + (e.golpeCab ? go * 0.7 : -go * 0.2) + cae * (e.muerteCab ? 0.7 : 0.35) - cae * 0.3, 0.10 * Math.sin(tt * 0.43 + sm) + mc * 0.55 + 0.20 * ti - A.gira * es * q * 0.4 + (bruto ? 0 : 0.25 * (al - at) * es), 0.8 * e.tilt + 0.26 * ti + malo * 0.05 * carga + A.cab * es * q * 0.65 + 0.07 * Math.sin(tt * 0.7) + cae * 0.3 * e.lado);
  if (!bruto) { const c = sitio(z, 'cabeza').x; h.pelvis.position.x -= c * (corre ? 0.75 : 0.95) * vivo; } // equilibra el peso; así la cabeza queda donde el juego cuenta el tiro
  // ninguna cara es igual a la otra: ancho, alto y fondo del cráneo, y largo de la mandíbula
  const r1 = (e.seed * 7.13) % 1, r2 = (e.seed * 13.37 + 0.31) % 1, r3 = (e.seed * 29.7 + 0.67) % 1;
  h.cabeza.scale.set(0.91 + 0.17 * r1 + (bruto ? 0.05 : 0), 1.07 - 0.13 * r2, 0.95 + 0.10 * r3); h.quijada.scale.set(0.92 + 0.2 * r3, 0.86 + 0.32 * r2, 0.94 + 0.16 * r1);
  girar(z, 'quijada', -(0.03 + 0.07 * Math.abs(Math.sin(tt * 0.45 + e.seed * 5)) + 0.18 * Math.max(at, al * 0.8) + 0.1 * go + (corre ? 0.08 : 0)), 0, 0.02 * Math.sin(tt * 1.7));
  for (let s = 1; s >= -1; s -= 2) {
    const l = s > 0 ? 'D' : 'I', roto = e.brazo && s < 0;
    if (bruto) { // brazos abiertos y pesados; ataca de arriba abajo con los dos
      const b = -Math.cos(ph) * s * an * 0.22 + 0.06 * rs, sube = at * 0.55 + al * 2.05 + cerca * 0.35;
      apuntar(z, 'brazo' + l, s * (0.62 - at * 0.3 + 0.2 * cae), -1 + sube, -0.22 - b - at * 0.75 - al * 0.25 + go * 0.4, -s * (0.3 + at * 0.4));
      apuntar(z, 'antebrazo' + l, s * (0.16 - 0.25 * at - 0.20 * al), -1 + sube * 0.8 + al * 0.5, -0.62 - b * 0.7 - at * 0.8 + al * 0.55, -s * (0.6 + at * 0.6));
      apuntar(z, 'mano' + l, s * (-0.05 - 0.1 * at), -0.9 + sube * 0.3 + al * 1.2, -0.7 + al * 0.5, -s * (0.6 + at * 0.6));
    } else if (corre) { // manotea al correr y se lanza al llegar
      const b = -Math.cos(ph) * s * an, g = s === es ? al : al * 0.35, a = Math.max(at, cerca * 0.8 * (1 - g));
      apuntar(z, 'brazo' + l, s * (0.34 + 0.35 * g + 0.4 * cae), -0.95 + 0.55 * a + 0.1 * b + 1.55 * g, (-0.15 - 0.55 * b) * (1 - a) - 0.9 * a + 0.35 * g + go * 0.4, -s * 0.5);
      apuntar(z, 'antebrazo' + l, s * (0.06 - 0.12 * a), -0.35 + 0.35 * a + 0.35 * Math.max(0, b) + 1.25 * g, -0.9 - 0.2 * b + 0.45 * g, -s * 0.9);
      apuntar(z, 'mano' + l, s * 0.02, -0.55 - 0.3 * at + 1.2 * g, -0.8, -s * 1.0);
    } else {
      const b = Math.sin(tt * 0.6 + (s > 0 ? 0 : 1.5) + sm) * 0.10, k = e.seed > 0.5 ? -s : s, va = (az(sd, k > 0 ? 2 : 3) - 0.5) * 0.30, as = A.s + va, am = Math.max(0, A.m + va), sube = k > 0 ? as + (0.92 - as) * cerca : am + (0.85 - am) * cerca, cd = A.codo * q;
      const g = k > 0 ? al : al * 0.3, u = (roto ? 0.15 : sube) * vivo + at * 0.35 * (k > 0 ? 1 : 0.4) + 0.05 * s * sn + tz * 0.45 - hu * (s === malo ? 0.25 : -0.10); // el brazo bueno se alza, se va atrás y baja; el otro acompaña
      apuntar(z, 'brazo' + l, s * (0.30 + A.ab * q + 0.30 * tz + 0.12 * hu + 0.12 * go + 0.4 * cae + 0.45 * g), -1 + u * 0.85 * (1 - 0.6 * cd) + b * 0.5 * A.mece + 0.95 * g, -(0.25 + u * 0.75) * (1 - 0.5 * cd) * (1 - 0.95 * g) + go * 0.4, -s * 0.5 * u);
      apuntar(z, 'antebrazo' + l, s * (0.02 - 0.10 * at + 0.2 * cae - 0.42 * cd - (k > 0 ? 0.35 * at : 0)), -0.55 + u * 0.72 + b + 0.75 * cd + 0.95 * g - (k > 0 ? -0.12 * at : 0), -(0.45 + u * 0.65) * (1 - 0.65 * g), -s * (0.4 + 0.9 * u));
      apuntar(z, 'mano' + l, s * (0.05 + 0.15 * b - 0.3 * cd), -0.62 + u * 0.35 - b - at * 0.4 - 0.3 * cd + 1.1 * g, -0.7, -s * (0.4 + 0.9 * u));
    }
  }
  if (e.muerto) { // cae sin coreografía (se apagó el 3D a mitad de la caída): las piernas se doblan
    for (let s = 1; s >= -1; s -= 2) { const l = s > 0 ? 'D' : 'I', a1 = 0.45 * cae, a2 = a1 - 0.2 - 0.7 * cae * (s === e.lado ? 1 : 0.5); apuntar(z, 'muslo' + l, s * (0.075 + 0.1 * cae), -Math.cos(a1), -Math.sin(a1), -s * 0.1); apuntar(z, 'pierna' + l, s * 0.03, -Math.cos(a2), -Math.sin(a2), -s * 0.1); fijar(z, 'pie' + l, 0, -s * 0.2, 0); }
    return;
  }
  // piernas: el caminante arrastra una, el corredor da zancadas y el bruto pisa ancho
  const la = ((e.ciclo || PI.L) / PI.k / (e.est || 1) / 2), px = h.pelvis.position.x, baja = qu * an * 4;
  for (let s = 1; s >= -1; s -= 2) {
    const l = s > 0 ? 'D' : 'I', mal = s === malo && cm > 0, arr = mal && (!corre && !bruto || e.pierna), ap = mal ? apM : apB; zancada(ph / 6.2832 + (s > 0 ? 0 : 0.5), ap, arr ? 0.03 : PI.talon, arr ? PI.punta * 0.8 : PI.punta);
    const alza = PI.alza * (arr ? (e.pierna ? (corre ? 0.6 : 0.5) : 0.18) : 1 + 0.5 * cm) * (corre ? PA.lev * (1.25 - 0.5 * PA.k) : PA.lev) * an + (s === es ? 0.045 * baja : 0);
    const zc = (-PA.k * Math.min(0.43, la * ap) + PI.centro) * an + (s * 0.11 * es + 0.03) * qu - (s === malo ? 0 : 0.24 * hu), xc = s * (PI.ancho * an + (PI.ancho + 0.045) * qu);
    plantar(z, l, xc + px * 0.3 * an, zc, alza, PA.pit * an, -s * (arr || bruto ? 0.30 : 0.10), s * (arr || bruto ? 0.30 : 0.12), -s * (arr || bruto ? 0.22 : 0.05));
    if (hu > 0.01 && s === malo) arrodilla(z, l, s, hu);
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
const ZANCADA = 0.34; // media zancada: con 0,55 del ciclo en el piso, avanza 1,24 m por ciclo (modos/versus.js)
export function posarSoldado(z, o) {
  const S = PARADA[o.v | 0], bj = (o.bajo || 0) * (o.muerto ? 0 : 1), mi = (o.mira || 0) * bj;
  const h = z.h, t = o.t, m = o.mov, cae = o.muerto ? suave(o.tm / 0.42) : 0, vivo = 1 - cae, re = o.retro, go = o.golpe, baja = 0.015 + S.baja + 0.02 * m + 0.30 * o.nace + 0.006 * Math.sin(t * 1.7);
  const ph = o.paso * 6.2832, resp = Math.sin(t * 1.9), vx = o.vx, vz = o.vz, v = Math.hypot(vx, vz) || 1, va = -0.38 * m * vx / v; // va: la cadera gira hacia donde camina; el pecho no
  h.pelvis.position.set(0.018 * Math.sin(ph) * m + 0.012 * Math.sin(t * 0.55 + S.gira * 9) * (1 - m), 0.960 - baja - 0.020 * m - 0.016 * m * Math.cos((ph - 0.157) * 2) - 0.36 * cae, 0.115 + 0.03 * go);
  const inc = (S.inc + 0.06 * m) * vivo;
  girar(z, 'pelvis', -0.02 - inc * 0.4 + 0.05 * go, (S.gira * (1 - 0.5 * m) + va) * vivo, 0.03 * Math.sin(ph) * m);
  girar(z, 'vientre', -0.02 - inc * 0.5 - 0.10 * o.nace + 0.20 * go - 0.15 * cae, (-(0.44 + S.gira) * 0.5 + S.gira * 0.5 * m - va) * vivo + 0.10 * mi, 0.04 * Math.sin(ph + 0.6) * m);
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
  // piernas: la izquierda adelante; al moverse, cada pie se planta, se queda quieto en el piso y luego se adelanta hacia donde va
  const fx = vx / v, fz = vz / v, cx = 0.115 + 0.03 * m * fz, rueda = m * (0.25 + 0.75 * Math.max(0, fz)), abre = 0.125 + S.ab * (1 - m);
  for (let s = 1; s >= -1; s -= 2) {
    const l = s > 0 ? 'D' : 'I'; zancada(o.paso + (s > 0 ? 0.5 : 0), 0.55, 0.16, 0.55);
    const parado = (s > 0 ? 0.24 + S.ade : -0.13 - S.ade), junto = 1 - m * (0.35 + 0.60 * Math.abs(fz)); // de frente los pies van uno tras otro; de lado, uno delante del otro
    const x = s * abre + (s > 0 ? 0.03 * (1 - m) : 0) + PA.k * ZANCADA * m * fx, zz = cx + (parado - 0.115) * junto - PA.k * ZANCADA * m * fz - 0.16 * cae * s;
    plantar(z, l, x + s * 0.10 * cae, zz, (0.10 * PA.lev + 0.05 * Math.max(0, -fz) * PA.lev) * m + (s > 0 ? 0.035 * o.nace : 0), PA.pit * rueda - (s > 0 ? (0.10 + 0.25 * o.nace) * (1 - m) : 0), -s * (s > 0 ? 0.55 - 0.35 * m : 0.12) - 0.45 * m * fx, s * 0.28, -s * 0.2);
  }
}
