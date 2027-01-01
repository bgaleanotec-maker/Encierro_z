// Arma en primera persona: modelos 3D procedurales (secciones extruidas) con luz por cara,
// mano con guante, retroceso con resorte, animaciones de corredera / bomba / tambor,
// recarga por arma, fogonazo, casquillos, humo y trazadoras. Todo dibujado en canvas 2D.
import { cam, luzAmbiente } from './world.js';
import * as S from './audio.js';
import { haptico } from './fx-haptics.js';
import { settings } from './settings.js';
import * as FJ from './fisica-juego.js';
import { destelloDisparo, luzDisparo } from './armas/destello.js';
import { calidad as calidadFx } from './armas/calidad.js';
import { anim as golpe, GOLPES } from './armas/golpe.js';

// ================================================================ materiales
function mat(r, g, b, ks, sh, rim, extra) {
  return Object.assign({ c: [r, g, b], ks, sh, rim }, extra || {});
}
const M = {
  corredera: mat(46, 48, 53, 0.55, 34, 0.22),
  polimero: mat(40, 41, 44, 0.22, 14, 0.18),
  polimeroC: mat(54, 55, 58, 0.18, 12, 0.16),
  acero: mat(58, 61, 68, 0.7, 40, 0.2),
  pavon: mat(34, 36, 42, 0.75, 46, 0.22),
  inox: mat(118, 122, 130, 0.8, 48, 0.2),
  inoxO: mat(86, 90, 96, 0.75, 44, 0.2),
  madera: mat(118, 66, 34, 0.28, 18, 0.12),
  maderaO: mat(84, 44, 22, 0.24, 16, 0.1),
  guante: mat(40, 39, 38, 0.06, 6, 0.04, { amb: 0.12, kd: 0.6, suave: true }),
  guanteP: mat(50, 48, 46, 0.16, 10, 0.2, { amb: 0.1, kd: 0.65, suave: true }),
  cuero: mat(30, 29, 28, 0.32, 16, 0.28, { suave: true }),
  manga: mat(58, 64, 46, 0.03, 6, 0.22, { amb: 0.1, kd: 0.7, suave: true }),
  laton: mat(196, 146, 62, 0.9, 30, 0.2, { suave: true }),
  rojo: mat(150, 30, 26, 0.35, 20, 0.15, { suave: true }),
  negro: mat(22, 22, 24, 0.4, 24, 0.16),
  veterano: mat(74, 60, 50, 0.85, 42, 0.3), // metal bronceado por el uso (nivel 5)
};

// ================================================================ geometría
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

// Perfiles 2D (a, b) cerrados.
function rrect(w, h, rTop, rBot, seg) {
  const p = [];
  const esq = (cx, cy, r, a0) => {
    if (r <= 0) { p.push([cx, cy]); return; }
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * Math.PI / 2;
      p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  esq(w - rTop, h - rTop, rTop, 0);
  esq(-w + rTop, h - rTop, rTop, Math.PI / 2);
  esq(-w + rBot, -h + rBot, rBot, Math.PI);
  esq(w - rBot, -h + rBot, rBot, Math.PI * 1.5);
  return p;
}
function elipse(rx, ry, n) {
  const p = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; p.push([Math.cos(a) * rx, Math.sin(a) * ry]); }
  return p;
}

// Primitiva: secciones {c, u, v, sx, sy} con el mismo perfil.
function loft(secs, prof, m, o) {
  o = o || {};
  const nS = secs.length, nP = prof.length;
  const L = new Float32Array((nS * nP + nS) * 3);
  let k = 0;
  for (let s = 0; s < nS; s++) {
    const S0 = secs[s];
    for (let j = 0; j < nP; j++) {
      const a = prof[j][0] * S0.sx, b = prof[j][1] * S0.sy;
      L[k++] = S0.c[0] + S0.u[0] * a + S0.v[0] * b;
      L[k++] = S0.c[1] + S0.u[1] * a + S0.v[1] * b;
      L[k++] = S0.c[2] + S0.u[2] * a + S0.v[2] * b;
    }
  }
  for (let s = 0; s < nS; s++) { L[k++] = secs[s].c[0]; L[k++] = secs[s].c[1]; L[k++] = secs[s].c[2]; }
  const ax = new Float32Array(nS);
  for (let s = 0; s < nS; s++) ax[s] = secs[s].ax || 0;
  return { ax, L, nS, nP, m, g: o.g || 0, tapas: o.tapas === undefined ? 3 : o.tapas, decals: o.decals || null, oculto: false, suave: o.suave === undefined ? !!m.suave : o.suave };
}

// Extrusión recta entre a y b; u define el ancho; secciones [t, sx, sy, du, dv]
function ext(prof, a, b, u, m, o) {
  o = o || {};
  const w = norm(sub(b, a));
  u = norm(sub(u, mul(w, dot(u, w))));
  const v = cross(w, u);
  const ts = o.secs || [[0, 1, 1], [1, 1, 1]];
  const secs = ts.map(([t, sx, sy, du, dv]) => ({ c: add(add(lerp3(a, b, t), mul(u, du || 0)), mul(v, dv || 0)), u, v, sx, sy }));
  return loft(secs, prof, m, o);
}

// Caja redondeada a lo largo de z con biseles en los extremos.
function caja(x0, x1, y0, y1, z0, z1, m, o) {
  o = o || {};
  const w = (x1 - x0) / 2, h = (y1 - y0) / 2;
  const rt = Math.min(o.r === undefined ? Math.min(w, h) * 0.3 : o.r, w * 0.95, h * 0.95);
  const rb = Math.min(o.rb === undefined ? rt * 0.5 : o.rb, w * 0.95, h * 0.95);
  const prof = rrect(w, h, rt, rb, o.seg || 2);
  const c = [(x0 + x1) / 2, (y0 + y1) / 2];
  const bv = o.bisel === undefined ? Math.min(0.0025, (z1 - z0) * 0.2) : o.bisel;
  const kb = o.kb || 0.88;
  const secs = [];
  const tramos = o.tramos || 1;
  if (bv > 0) secs.push([z0, kb]);
  for (let i = 0; i <= tramos; i++) secs.push([z0 + bv + ((z1 - z0 - 2 * bv) * i) / tramos, 1]);
  if (bv > 0) secs.push([z1, o.kf || kb]);
  const S0 = secs.map(([z, k]) => ({ c: [c[0], c[1], z], u: [1, 0, 0], v: [0, 1, 0], sx: k, sy: k }));
  return loft(S0, prof, m, o);
}

function tubo(x, y, r, z0, z1, m, o) {
  o = o || {};
  const n = o.n || 14;
  const bv = o.bisel === undefined ? Math.min(r * 0.25, (z1 - z0) * 0.2) : o.bisel;
  const secs = [];
  if (bv > 0) secs.push([z0, 0.86]);
  const tr = o.tramos || 1;
  for (let i = 0; i <= tr; i++) secs.push([z0 + bv + (z1 - z0 - 2 * bv) * i / tr, 1]);
  if (bv > 0) secs.push([z1, o.kf || 0.86]);
  const S0 = secs.map(([z, k]) => ({ c: [x, y, z], u: [1, 0, 0], v: [0, 1, 0], sx: k, sy: k }));
  if (o.suave === undefined) o.suave = true;
  return loft(S0, elipse(r, r, n), m, o);
}

// Tubo curvo por puntos con radios (dedos, guardamonte, mangas).
function curva(pts, radios, prof, m, o) {
  o = o || {};
  const n = pts.length;
  const secs = [];
  let uPrev = null;
  for (let i = 0; i < n; i++) {
    const t = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
    let u = uPrev || (o.u ? o.u.slice() : (Math.abs(t[1]) < 0.9 ? cross([0, 1, 0], t) : cross([1, 0, 0], t)));
    u = norm(sub(u, mul(t, dot(u, t))));
    const v = cross(t, u);
    uPrev = u;
    const r = radios[i];
    secs.push({ c: pts[i], u, v, sx: Array.isArray(r) ? r[0] : r, sy: Array.isArray(r) ? r[1] : r });
  }
  if (o.punta) {
    // remate redondeado (media esfera aproximada)
    const L0 = secs[n - 1];
    const t = norm(sub(pts[n - 1], pts[n - 2]));
    const rr = Math.max(L0.sx, L0.sy);
    for (const [k, e] of [[0.42, 0.9], [0.75, 0.66], [0.95, 0.3]]) secs.push({ c: add(L0.c, mul(t, rr * k)), u: L0.u, v: L0.v, sx: L0.sx * e, sy: L0.sy * e, ax: Math.sqrt(1 - e * e) });
  }
  return loft(secs, prof || elipse(1, 1, o.n || 10), m, o);
}

// Elipsoide orientado (ejes u, v y su normal con radios).
function elipsoide(c, u, v, ru, rv, rw, m, o) {
  o = o || {};
  const w = norm(cross(u, v));
  const ns = o.ns || 6;
  const secs = [];
  for (let i = 0; i <= ns; i++) {
    const a = -Math.PI / 2 + (i / ns) * Math.PI;
    const k = Math.max(0.12, Math.cos(a));
    secs.push({ c: add(c, mul(w, Math.sin(a) * rw)), u: norm(u), v: norm(v), sx: ru * k, sy: rv * k, ax: Math.sin(a) });
  }
  return loft(secs, elipse(1, 1, o.n || 10), m, o);
}

// Calcomanías: se dibujan tras su pieza si su normal mira a la cámara.
function lineas(segs, n, color, ancho, luz) { return { k: 'l', P: new Float32Array(segs), n, color, ancho, luz }; }
function poli(pts, n, color) { return { k: 'p', P: new Float32Array(pts.flat()), n, color }; }
function punto(p, n, r, color, brillo) { return { k: 'd', P: new Float32Array(p), n, r, color, brillo }; }

// ================================================================ manos con guante
// Eje de la empuñadura A (arriba) -> B (abajo).
function manoDerecha(A, B, o) {
  o = o || {};
  const d = norm(sub(B, A));
  const X = [1, 0, 0];
  let Fp = norm(cross(X, d));
  if (dot(Fp, [0, 0, 1]) < 0) Fp = mul(Fp, -1);
  const g = (t, x, f) => add(add(lerp3(A, B, t), mul(X, x)), mul(Fp, f));
  const gw = o.gw || 0.0146, gf = o.gf || 0.0236; // semiancho y semifondo de la empuñadura
  const out = { atras: [], palma: [], frente: [] };
  if (o.gatillo) {
    const T = o.gatillo;
    out.atras.push(curva([g(0.06, gw + 0.008, gf * 0.6), add(T, [0.018, 0.003, -0.018]), add(T, [0.011, 0.001, -0.006]), add(T, [0.002, -0.001, 0.0]), add(T, [-0.001, -0.003, 0.002])],
      [0.0098, 0.0095, 0.009, 0.0082, 0.0078], null, M.guante, { n: 12, punta: true }));
  }
  // dorso y palma: masa por la derecha y por detrás de la empuñadura
  const pf = (t, k, kx) => ({ c: g(t, gw * 0.75, -gf * 0.12), u: X, v: Fp, sx: (gw + 0.011) * k * (kx || 1), sy: (gf + 0.011) * k });
  out.palma.push(loft([pf(-0.02, 0.35), pf(0.03, 0.78), pf(0.1, 0.96), pf(0.3, 1.04), pf(0.55, 1.05), pf(0.8, 1.0), pf(0.95, 0.86), pf(1.02, 0.5)], elipse(1, 1, 14), M.guante));
  // dedos medio, anular y meñique: envuelven el frente y asoman por la izquierda
  const ts = o.dedos || [0.3, 0.52, 0.74];
  const rs = [0.0106, 0.0101, 0.0089];
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i], r = rs[i];
    const p = [g(t - 0.02, gw + 0.006, gf * 0.15), g(t, gw + 0.004, gf + 0.004), g(t + 0.012, gw * 0.3, gf + 0.0105), g(t + 0.024, -gw * 0.55, gf + 0.008),
      g(t + 0.036, -gw - 0.008, gf * 0.55), g(t + 0.044, -gw - 0.0085, gf * 0.05), g(t + 0.048, -gw - 0.006, -gf * 0.12)];
    out.palma.push(curva(p.slice(0, 6), [r * 1.08, r * 1.08, r * 1.02, r, r * 0.97, r * 0.9], null, M.guante, { n: 9, punta: true }));
  }
  // base del pulgar (tenar) por la izquierda-atrás
  const th = (t, k) => ({ c: g(t, -gw * 0.75, -gf * 0.55), u: X, v: Fp, sx: 0.011 * k, sy: 0.016 * k });
  out.frente.push(loft([th(0.0, 0.4), th(0.06, 0.9), th(0.2, 1.05), th(0.36, 0.9), th(0.46, 0.4)], elipse(1, 1, 14), M.guante));
  // pulgar a lo largo del armazón
  const tp = o.pulgar || [[-0.021, 0.006, 0.03], [-0.022, 0.004, 0.052], [-0.021, 0.003, 0.068]];
  const T0 = g(0.03, -gw * 0.8, -gf * 0.5);
  out.frente.push(curva([T0, lerp3(T0, add(A, tp[0]), 0.5), add(A, tp[0]), add(A, tp[1]), add(A, tp[2]), add(add(A, tp[2]), [0.0015, -0.0005, 0.006])],
    [0.0122, 0.0116, 0.0106, 0.0096, 0.0088, 0.0082], null, M.guante, { n: 10, punta: true }));
  // muñeca, puño del guante y manga hacia la cámara
  const W0 = g(0.86, gw * 0.6, -gf * 0.5);
  const dirM = norm(o.brazo || [0.22, -0.42, -0.88]);
  const W = (k) => add(W0, mul(dirM, k));
  out.frente.push(curva([g(0.55, gw * 0.6, -gf * 0.3), W0, W(0.04), W(0.075)], [[0.024, 0.028], [0.025, 0.03], [0.026, 0.029], [0.028, 0.031]], null, M.guante, { n: 10 }));
  out.frente.push(curva([W(0.07), W(0.08), W(0.1), W(0.11)], [[0.03, 0.033], [0.032, 0.035], [0.032, 0.035], [0.031, 0.034]], null, M.cuero, { n: 10 }));
  out.frente.push(curva([W(0.105), W(0.2), W(0.32), W(0.45)], [[0.036, 0.038], [0.045, 0.046], [0.05, 0.051], [0.055, 0.056]], null, M.manga, { n: 10 }));
  return out;
}

// Mano izquierda de apoyo que envuelve un guardamanos / bomba (eje a lo largo de z).
function manoApoyo(c, r, o) {
  o = o || {};
  const out = [];
  out.push(elipsoide(add(c, [0.006, -r - 0.012, -0.004]), [1, 0, 0], [0, 0, 1], 0.026, 0.045, 0.016, M.guante, { ns: 5, n: 12, g: o.g }));
  for (let i = 0; i < 4; i++) {
    const dz = 0.024 - i * 0.017;
    const rr = [0.0098, 0.0104, 0.0098, 0.0084][i];
    const p = [add(c, [-0.004, -r - 0.01, dz]), add(c, [-r * 0.9, -r * 0.75, dz]), add(c, [-r - 0.005, -r * 0.1, dz + 0.002]), add(c, [-r * 0.9, r * 0.45, dz + 0.003]), add(c, [-r * 0.55, r * 0.78, dz + 0.003])];
    out.push(curva(p, [rr, rr, rr * 0.97, rr * 0.92, rr * 0.6], null, M.guante, { n: 9, g: o.g }));
    out.push(elipsoide(add(c, [-r - 0.007, -r * 0.05, dz + 0.002]), [0, 1, 0], [0, 0, 1], 0.006, 0.0075, 0.005, M.guanteP, { ns: 4, n: 8, g: o.g }));
  }
  const W0 = add(c, [0.004, -r - 0.03, -0.03]);
  const dirB = norm(o.brazo || [-0.35, -0.55, -0.75]);
  out.push(curva([add(c, [0.004, -r - 0.012, 0]), W0, add(W0, mul(dirB, 0.06))], [[0.024, 0.03], [0.026, 0.031], [0.03, 0.033]], null, M.guante, { n: 9, g: o.g }));
  out.push(curva([add(W0, mul(dirB, 0.055)), add(W0, mul(dirB, 0.075))], [[0.034, 0.036], [0.034, 0.036]], null, M.cuero, { n: 9, g: o.g }));
  out.push(curva([add(W0, mul(dirB, 0.075)), add(W0, mul(dirB, 0.2)), add(W0, mul(dirB, 0.4))], [[0.038, 0.04], [0.046, 0.047], [0.055, 0.056]], null, M.manga, { n: 9, g: o.g }));
  for (const p of out) p.apoyo = true;
  return out;
}

// Puño izquierdo que sostiene un objeto (cargador, cartucho, cargador rápido).
function punoIzq(g) {
  const out = [];
  out.push(elipsoide([-0.01, -0.012, -0.004], [1, 0, 0], [0, 1, 0], 0.03, 0.026, 0.022, M.guante, { ns: 5, n: 12, g }));
  for (let i = 0; i < 4; i++) {
    const y = 0.006 - i * 0.0125;
    out.push(curva([[0.006, y, -0.016], [0.02, y, -0.004], [0.017, y - 0.002, 0.01], [0.006, y - 0.003, 0.014]], [0.0094, 0.0094, 0.0088, 0.006], null, M.guante, { n: 9, g }));
  }
  out.push(curva([[-0.016, 0.012, -0.006], [-0.006, 0.022, 0.006], [0.006, 0.024, 0.012]], [0.011, 0.0095, 0.0065], null, M.guante, { n: 9, g }));
  out.push(curva([[-0.02, -0.03, -0.012], [-0.04, -0.08, -0.04], [-0.06, -0.2, -0.08]], [[0.026, 0.028], [0.034, 0.035], [0.045, 0.046]], null, M.manga, { n: 9, g }));
  return out;
}

// ================================================================ modelos
const G_BASE = 0, G_CORR = 1, G_CARG = 2, G_MANOI = 3, G_BOMBA = 4, G_TAMBOR = 5, G_MART = 6, G_GAT = 7;
const NG = 8;

function pistola() {
  const P = [];
  const top = -0.004, bot = -0.032, w = 0.0122;
  const A = [0, -0.04, 0.032], B = [0, -0.124, -0.004];
  const mano = manoDerecha(A, B, { gatillo: [0, -0.049, 0.079] });
  P.push(...mano.atras);
  P.push(curva([[0, -0.042, 0.081], [0, -0.049, 0.08], [0, -0.056, 0.075]], [[0.0016, 0.0028], [0.0016, 0.003], [0.0016, 0.0026]], rrect(1, 1, 0.3, 0.3, 1), M.polimero, { g: G_GAT }));
  P.push(ext(rrect(0.0115, 0.017, 0.004, 0.004, 2), lerp3(A, B, 0.15), lerp3(A, B, 1.0), [1, 0, 0], M.pavon, { g: G_CARG }));
  P.push(ext(rrect(0.0158, 0.0255, 0.007, 0.007, 2), lerp3(A, B, 1.0), lerp3(A, B, 1.075), [1, 0, 0], M.polimero, { g: G_CARG }));
  P.push(ext(rrect(0.0146, 0.0236, 0.0085, 0.0085, 3), A, B, [1, 0, 0], M.polimero, { secs: [[-0.02, 0.9, 0.9], [0.02, 1, 1], [0.97, 1, 1], [1, 0.96, 0.96]] }));
  P.push(curva([[0, -0.041, 0.05], [0, -0.056, 0.052], [0, -0.0615, 0.062], [0, -0.0615, 0.098], [0, -0.056, 0.108], [0, -0.042, 0.11]],
    [0, 0, 0, 0, 0, 0].map(() => [0.0045, 0.0024]), rrect(1, 1, 0.4, 0.4, 1), M.polimero, { u: [1, 0, 0] }));
  P.push(caja(-0.0108, 0.0108, -0.0425, bot + 0.001, -0.004, 0.186, M.polimero, { r: 0.002, rb: 0.003, tramos: 3,
    decals: [lineas([-0.011, -0.0375, 0.12, -0.011, -0.0375, 0.18, -0.011, -0.0395, 0.12, -0.011, -0.0395, 0.18], [-1, 0, 0], 'rgba(0,0,0,0.55)', 0.0007, 'rgba(255,255,255,0.08)')] }));
  P.push(caja(-0.0104, 0.0104, -0.049, -0.037, -0.019, 0.002, M.polimero, { r: 0.004 }));
  P.push(...mano.palma, ...mano.frente);
  // corredera
  const serr = [];
  for (let i = 0; i < 8; i++) { const z = 0.008 + i * 0.0042; serr.push(-w - 0.0001, bot + 0.004, z, -w - 0.0001, top - 0.005, z); }
  const serrD = serr.map((v, i) => (i % 3 === 0 ? -v : v));
  P.push(caja(-w, w, bot, top, 0, 0.19, M.corredera, { r: 0.0042, rb: 0.0012, seg: 3, tramos: 4, g: G_CORR, bisel: 0.0022, kb: 0.9, kf: 0.86,
    decals: [
      lineas(serr, [-1, 0, 0], 'rgba(0,0,0,0.7)', 0.0011, 'rgba(255,255,255,0.12)'),
      lineas(serrD, [1, 0, 0], 'rgba(0,0,0,0.7)', 0.0011, 'rgba(255,255,255,0.12)'),
      poli([[0.0005, top + 0.0001, 0.06], [w - 0.001, top + 0.0001, 0.06], [w - 0.001, top + 0.0001, 0.108], [0.0005, top + 0.0001, 0.108]], [0, 1, 0], '#0c0c0e'),
      poli([[0.002, top + 0.00012, 0.064], [w - 0.0025, top + 0.00012, 0.064], [w - 0.0025, top + 0.00012, 0.104], [0.002, top + 0.00012, 0.104]], [0, 1, 0], '#3d3f46'),
      poli([[w + 0.0001, -0.012, 0.06], [w + 0.0001, top - 0.001, 0.06], [w + 0.0001, top - 0.001, 0.108], [w + 0.0001, -0.012, 0.108]], [1, 0, 0], '#0c0c0e'),
      lineas([-w * 0.7, top + 0.0001, 0.115, w * 0.7, top + 0.0001, 0.115], [0, 1, 0], 'rgba(0,0,0,0.5)', 0.0006),
    ] }));
  // miras
  P.push(caja(-0.0108, -0.0022, top - 0.001, 0.0034, 0.007, 0.017, M.negro, { r: 0.0012, rb: 0, g: G_CORR, decals: [punto([-0.0064, 0.0003, 0.0069], [0, 0, -1], 0.00125, '#f4f4ea', true)] }));
  P.push(caja(0.0022, 0.0108, top - 0.001, 0.0034, 0.007, 0.017, M.negro, { r: 0.0012, rb: 0, g: G_CORR, decals: [punto([0.0064, 0.0003, 0.0069], [0, 0, -1], 0.00125, '#f4f4ea', true)] }));
  P.push(caja(-0.0023, 0.0023, top - 0.001, -0.0021, 0.007, 0.017, M.negro, { r: 0.0004, rb: 0, g: G_CORR }));
  P.push(caja(-0.0017, 0.0017, top - 0.001, 0.0018, 0.177, 0.1835, M.negro, { r: 0.0007, rb: 0, g: G_CORR, decals: [punto([0, -0.0001, 0.1769], [0, 0, -1], 0.00135, '#ff7a1a', true)] }));
  return {
    partes: P, boca: [0, -0.019, 0.192], puerto: [0.006, top, 0.085], pivote: [0, -0.07, 0.0],
    cadera: [0.080, -0.036, 0.310], ads: [0, 0, 0.36], giro: -0.22, casquillo: 'p9',
    retro: { p: 3.6, z: 0.42, y: 0.06, r: 1.4 }, resorte: { k: 300, c: 21, lado: 0.25 }, flash: 1, mira: 'hierro',
  };
}

function escopeta() {
  const P = [];
  const A = [0, -0.052, -0.022], B = [0, -0.112, -0.08];
  const mano = manoDerecha(A, B, { gatillo: [0, -0.054, 0.045], brazo: [0.25, -0.35, -0.9], pulgar: [[-0.019, -0.004, 0.0], [-0.019, -0.006, 0.02], [-0.017, -0.006, 0.033]] });
  P.push(...mano.atras);
  P.push(ext(rrect(0.0165, 0.024, 0.009, 0.009, 2), [0, -0.03, 0.005], [0, -0.1, -0.075], [1, 0, 0], M.polimero, { secs: [[0, 1, 1], [1, 1.04, 1.04]] }));
  P.push(ext(rrect(0.019, 0.034, 0.012, 0.012, 3), [0, -0.075, -0.07], [0, -0.1, -0.42], [1, 0, 0], M.polimero, { secs: [[0, 0.8, 0.7], [0.3, 1, 1], [1, 1.05, 1.3]] }));
  P.push(curva([[0, -0.045, 0.03], [0, -0.062, 0.034], [0, -0.065, 0.05], [0, -0.062, 0.078], [0, -0.046, 0.085]],
    [0, 0, 0, 0, 0].map(() => [0.0045, 0.0022]), rrect(1, 1, 0.4, 0.4, 1), M.acero, { u: [1, 0, 0] }));
  P.push(tubo(0, -0.031, 0.0098, 0.19, 0.66, M.pavon, { tramos: 3 }));
  const rib = [];
  for (let z = 0.23; z < 0.7; z += 0.024) rib.push(-0.0031, 0.0008, z, -0.0031, -0.0008, z);
  P.push(tubo(0, -0.0105, 0.0105, 0.18, 0.72, M.pavon, { tramos: 4, n: 16 }));
  P.push(caja(-0.003, 0.003, -0.0012, 0.0012, 0.19, 0.715, M.pavon, { r: 0.0006, tramos: 3, decals: [lineas(rib, [-1, 0, 0], 'rgba(0,0,0,0.55)', 0.0012)] }));
  P.push(caja(-0.0148, 0.0148, -0.046, -0.004, 0, 0.2, M.pavon, { r: 0.007, rb: 0.003, seg: 3, tramos: 3,
    decals: [
      poli([[-0.0149, -0.04, 0.045], [-0.0149, -0.04, 0.12], [-0.0149, -0.044, 0.12], [-0.0149, -0.044, 0.045]], [-1, 0, 0], 'rgba(0,0,0,0.35)'),
      poli([[0.0149, -0.035, 0.08], [0.0149, -0.012, 0.08], [0.0149, -0.012, 0.155], [0.0149, -0.035, 0.155]], [1, 0, 0], '#0b0b0c'),
      poli([[-0.007, -0.0462, 0.06], [0.007, -0.0462, 0.06], [0.007, -0.0462, 0.17], [-0.007, -0.0462, 0.17]], [0, -1, 0], '#0b0b0c'),
    ] }));
  const est = [];
  for (let i = 0; i < 9; i++) { const z = 0.275 + i * 0.016; est.push(-0.0222, -0.05, z, -0.0222, -0.019, z); }
  P.push(caja(-0.022, 0.022, -0.054, -0.017, 0.26, 0.43, M.polimeroC, { r: 0.011, rb: 0.009, seg: 3, tramos: 3, g: G_BOMBA, decals: [lineas(est, [-1, 0, 0], 'rgba(0,0,0,0.55)', 0.0024, 'rgba(255,255,255,0.07)')] }));
  P.push(...manoApoyo([0, -0.035, 0.34], 0.022, { g: G_BOMBA, brazo: [-0.75, -0.4, -0.55] }));
  P.push(...mano.palma, ...mano.frente);
  P.push(elipsoide([0, 0.0003, 0.708], [1, 0, 0], [0, 1, 0], 0.0026, 0.0026, 0.0026, M.laton, { ns: 4, n: 10 }));
  return {
    partes: P, boca: [0, -0.0105, 0.725], puerto: [0.015, -0.02, 0.12], pivote: [0, -0.06, -0.04],
    cadera: [0.088, -0.062, 0.325], ads: [0, 0, 0.44], giro: -0.08, casquillo: 'esc',
    retro: { p: 6, z: 0.95, y: 0.1, r: 2.2 }, resorte: { k: 170, c: 17, lado: 0.4 }, flash: 1.7, mira: 'bola',
  };
}

function rifle() {
  const P = [];
  const A = [0, -0.074, 0.03], B = [0, -0.152, -0.002];
  const mano = manoDerecha(A, B, { gatillo: [0, -0.083, 0.06], pulgar: [[-0.021, 0.006, 0.024], [-0.023, 0.005, 0.048], [-0.021, 0.004, 0.064]] });
  P.push(tubo(0, -0.04, 0.0145, -0.25, 0.0, M.polimero, { n: 12 }));
  P.push(...mano.atras);
  P.push(ext(rrect(0.0108, 0.031, 0.004, 0.004, 2), [0, -0.068, 0.117], [0, -0.178, 0.137], [1, 0, 0], M.pavon, { g: G_CARG, secs: [[0, 1, 1], [0.5, 1, 1, 0, 0.004], [1, 1, 1, 0, 0.012]],
    decals: [lineas([-0.0109, -0.1, 0.1, -0.0109, -0.1, 0.14, -0.0109, -0.125, 0.105, -0.0109, -0.125, 0.145, -0.0109, -0.15, 0.11, -0.0109, -0.15, 0.15], [-1, 0, 0], 'rgba(255,255,255,0.06)', 0.002)] }));
  P.push(ext(rrect(0.0135, 0.019, 0.007, 0.007, 2), A, B, [1, 0, 0], M.polimero, { secs: [[0, 1, 1], [1, 1.05, 1.05]] }));
  P.push(curva([[0, -0.075, 0.042], [0, -0.09, 0.046], [0, -0.093, 0.06], [0, -0.092, 0.092], [0, -0.076, 0.098]],
    [0, 0, 0, 0, 0].map(() => [0.0055, 0.002]), rrect(1, 1, 0.4, 0.4, 1), M.pavon, { u: [1, 0, 0] }));
  P.push(caja(-0.0118, 0.0118, -0.077, -0.05, -0.005, 0.15, M.pavon, { r: 0.002, tramos: 2 }));
  P.push(caja(-0.0125, 0.0125, -0.053, -0.021, -0.002, 0.19, M.pavon, { r: 0.004, rb: 0.002, tramos: 3,
    decals: [poli([[0.0126, -0.045, 0.07], [0.0126, -0.03, 0.07], [0.0126, -0.03, 0.135], [0.0126, -0.045, 0.135]], [1, 0, 0], '#08080a'),
      punto([-0.0126, -0.047, 0.03], [-1, 0, 0], 0.0035, '#2b2d31', false)] }));
  P.push(caja(-0.017, 0.017, -0.0225, -0.017, -0.016, 0.004, M.pavon, { r: 0.002, g: G_CORR }));
  const ran = [];
  for (let i = 0; i < 8; i++) { const z = 0.22 + i * 0.024; ran.push(-0.0192, -0.048, z, -0.0192, -0.048, z + 0.012, -0.0192, -0.03, z, -0.0192, -0.03, z + 0.012); }
  P.push(caja(-0.019, 0.019, -0.061, -0.018, 0.192, 0.43, M.polimero, { r: 0.008, rb: 0.009, seg: 3, tramos: 3, decals: [lineas(ran, [-1, 0, 0], 'rgba(0,0,0,0.75)', 0.0034, 'rgba(255,255,255,0.06)')] }));
  const rr = [];
  for (let z = 0.004; z < 0.42; z += 0.0085) rr.push(-0.0098, -0.0148, z, 0.0098, -0.0148, z);
  P.push(caja(-0.0104, 0.0104, -0.022, -0.0148, -0.002, 0.425, M.pavon, { r: 0.0016, rb: 0, tramos: 4, decals: [lineas(rr, [0, 1, 0], 'rgba(0,0,0,0.6)', 0.0024)] }));
  P.push(tubo(0, -0.036, 0.0074, 0.43, 0.59, M.pavon, { n: 12 }));
  P.push(caja(-0.0085, 0.0085, -0.046, -0.026, 0.47, 0.49, M.pavon, { r: 0.002 }));
  const boc = [];
  for (let i = 0; i < 3; i++) { const y = -0.036 + (i - 1) * 0.0046; boc.push(-0.0106, y, 0.6, -0.0106, y, 0.618); }
  P.push(tubo(0, -0.036, 0.0102, 0.585, 0.625, M.pavon, { n: 12, decals: [lineas(boc, [-1, 0, 0], '#050505', 0.0022)] }));
  P.push(...manoApoyo([0, -0.04, 0.33], 0.02, { brazo: [-0.75, -0.4, -0.55] }));
  P.push(...mano.palma, ...mano.frente);
  P.push(caja(-0.0085, 0.0085, -0.017, -0.0085, 0.085, 0.15, M.pavon, { r: 0.002 }));
  P.push(tubo(0, 0, 0.0172, 0.075, 0.16, M.pavon, { n: 20, tramos: 2 }));
  P.push(caja(-0.0045, 0.0045, 0.0165, 0.022, 0.1, 0.125, M.pavon, { r: 0.002 }));
  P.push(caja(0.016, 0.0215, -0.0045, 0.0045, 0.1, 0.125, M.pavon, { r: 0.002 }));
  return {
    partes: P, boca: [0, -0.036, 0.63], puerto: [0.0125, -0.036, 0.1], pivote: [0, -0.08, -0.02],
    cadera: [0.098, -0.050, 0.350], ads: [0, 0, 0.3], giro: -0.06, casquillo: 'r556',
    retro: { p: 1.5, z: 0.36, y: 0.04, r: 1.0 }, resorte: { k: 340, c: 24, lado: 0.9, sube: 0.011 }, flash: 1.15, mira: 'punto', tuboMira: { z0: 0.075, z1: 0.16, r: 0.0142 },
  };
}

function magnum() {
  const P = [];
  const A = [0, -0.046, 0.012], B = [0, -0.128, -0.02];
  const mano = manoDerecha(A, B, { gatillo: [0, -0.052, 0.058], dedos: [0.33, 0.55, 0.77], pulgar: [[-0.019, -0.012, 0.014], [-0.02, -0.019, 0.027], [-0.018, -0.024, 0.036]] });
  P.push(...mano.atras);
  P.push(curva([[0, -0.042, 0.06], [0, -0.05, 0.059], [0, -0.058, 0.053]], [[0.0016, 0.0028], [0.0016, 0.003], [0.0016, 0.0026]], rrect(1, 1, 0.3, 0.3, 1), M.inoxO));
  const vet = [];
  for (let i = 0; i < 5; i++) vet.push(-0.0165, -0.06 - i * 0.002, 0.012 - i * 0.004, -0.0165, -0.12 + i * 0.003, -0.02 + i * 0.002);
  P.push(ext(rrect(0.0162, 0.022, 0.009, 0.011, 3), A, B, [1, 0, 0], M.madera, { secs: [[-0.02, 0.92, 0.92], [0.05, 1, 1], [0.55, 1.06, 1.04, 0, -0.002], [0.97, 1.02, 1.0], [1, 0.9, 0.9]],
    decals: [lineas(vet, [-1, 0, 0], 'rgba(40,16,6,0.5)', 0.0009)] }));
  P.push(curva([[0, -0.042, 0.042], [0, -0.06, 0.045], [0, -0.064, 0.06], [0, -0.058, 0.08], [0, -0.042, 0.083]],
    [0, 0, 0, 0, 0].map(() => [0.0042, 0.0022]), rrect(1, 1, 0.4, 0.4, 1), M.inox, { u: [1, 0, 0] }));
  P.push(caja(-0.011, 0.011, -0.054, -0.044, 0.03, 0.118, M.inox, { r: 0.003 }));
  P.push(caja(-0.0118, 0.0118, -0.047, -0.003, 0.111, 0.127, M.inox, { r: 0.004 }));
  // tambor: estrías y recámaras
  const fl = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(a), sa = Math.sin(a), r = 0.0199;
    fl.push(poli([[ca * r - sa * 0.003, -0.026 + sa * r + ca * 0.003, 0.046], [ca * r + sa * 0.003, -0.026 + sa * r - ca * 0.003, 0.046],
      [ca * r + sa * 0.003, -0.026 + sa * r - ca * 0.003, 0.098], [ca * r - sa * 0.003, -0.026 + sa * r + ca * 0.003, 0.098]], [ca, sa, 0], 'rgba(20,22,26,0.55)'));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    fl.push(punto([Math.cos(a) * 0.0122, -0.026 + Math.sin(a) * 0.0122, 0.0315], [0, 0, -1], 0.0043, '#c79a45', false));
    fl.push(punto([Math.cos(a) * 0.0122, -0.026 + Math.sin(a) * 0.0122, 0.03145], [0, 0, -1], 0.0018, '#8a5a2a', false));
  }
  P.push(tubo(0, -0.026, 0.0198, 0.032, 0.11, M.inox, { n: 24, g: G_TAMBOR, bisel: 0.003, decals: fl }));
  P.push(tubo(0, -0.026, 0.006, 0.11, 0.124, M.inoxO, { n: 10, g: G_TAMBOR }));
  P.push(caja(-0.0142, 0.0142, -0.05, -0.006, 0.0, 0.03, M.inox, { r: 0.005, rb: 0.004 }));
  P.push(caja(-0.0094, 0.0094, -0.034, -0.012, 0.124, 0.31, M.inox, { r: 0.006, rb: 0.007, tramos: 3 }));
  P.push(tubo(0, -0.0125, 0.0098, 0.124, 0.312, M.inox, { n: 16, tramos: 3 }));
  const ven = [];
  for (let z = 0.14; z < 0.3; z += 0.018) ven.push(-0.0057, -0.0042, z, -0.0057, -0.0018, z + 0.006);
  P.push(caja(-0.0056, 0.0056, -0.0068, -0.0018, 0.122, 0.305, M.inox, { r: 0.0012, tramos: 2, decals: [lineas(ven, [-1, 0, 0], 'rgba(20,20,24,0.7)', 0.0024)] }));
  P.push(caja(-0.0088, 0.0088, -0.0085, -0.0025, 0.018, 0.124, M.inox, { r: 0.0035, rb: 0.001, tramos: 2 }));
  P.push(caja(-0.0018, 0.0018, -0.004, 0.0021, 0.286, 0.298, M.inox, { r: 0.0008, decals: [punto([0, 0, 0.2858], [0, 0, -1], 0.00125, '#ff2d24', true)] }));
  P.push(caja(-0.0042, 0.0042, -0.022, -0.0045, -0.008, 0.006, M.pavon, { r: 0.002, g: G_MART }));
  P.push(caja(-0.0064, 0.0064, -0.0075, -0.0042, -0.013, -0.003, M.pavon, { r: 0.001, g: G_MART }));
  P.push(caja(-0.0078, -0.0019, -0.0028, 0.0028, 0.022, 0.032, M.negro, { r: 0.0007, rb: 0,
    decals: [lineas([-0.0019, -0.0012, 0.0219, -0.0019, 0.0028, 0.0219], [0, 0, -1], '#e8e8e0', 0.0006)] }));
  P.push(caja(0.0019, 0.0078, -0.0028, 0.0028, 0.022, 0.032, M.negro, { r: 0.0007, rb: 0,
    decals: [lineas([0.0019, -0.0012, 0.0219, 0.0019, 0.0028, 0.0219], [0, 0, -1], '#e8e8e0', 0.0006)] }));
  P.push(caja(-0.002, 0.002, -0.0028, -0.0013, 0.022, 0.032, M.negro, { r: 0.0003, rb: 0 }));
  P.push(...mano.palma, ...mano.frente);
  return {
    partes: P, boca: [0, -0.0125, 0.314], puerto: [0, -0.026, 0.04], pivote: [0, -0.07, -0.01],
    cadera: [0.080, -0.040, 0.310], ads: [0, 0, 0.34], giro: -0.2, casquillo: null,
    retro: { p: 8.8, z: 0.9, y: 0.16, r: 3 }, resorte: { k: 190, c: 15, lado: 0.5 }, flash: 1.9, mira: 'hierro',
  };
}

const FABRICAS = { pistola, escopeta, rifle, magnum };
const MODELOS = {};
function modelo(id) {
  if (!MODELOS[id]) {
    const base = FABRICAS[id] ? id : 'pistola';
    const m = FABRICAS[base]();
    m.id = base; m.silenciado = false;
    MODELOS[id] = m;
  }
  return MODELOS[id];
}

// ================================================================ mejoras por nivel (armas-niveles.js)
// Variantes del modelo: mira (punto rojo; en el rifle, holográfica), silenciador, empuñadura y acabado.
// Se arman una vez por combinación y se guardan (las piezas comparten la geometría del modelo base).
// Acabado de nivel 5 ('veterano': cromo negro con detalles de latón) o el aspecto comprado en la tienda
// ({ id, cuerpo, detalle } de cuenta.aspectoArma): solo cambia colores, nunca la forma ni el juego.
const ACABADOS = {
  veterano: new Map([
    [M.corredera, mat(26, 27, 32, 0.95, 60, 0.3)], [M.pavon, mat(24, 25, 30, 0.95, 60, 0.3)],
    [M.acero, mat(176, 132, 58, 0.9, 40, 0.24)], [M.inox, mat(30, 31, 36, 0.95, 60, 0.3)], [M.inoxO, mat(176, 132, 58, 0.9, 40, 0.24)],
    [M.polimero, mat(92, 78, 58, 0.18, 12, 0.16)], [M.polimeroC, mat(104, 88, 64, 0.16, 12, 0.16)], [M.madera, mat(52, 26, 16, 0.42, 24, 0.14)],
  ]),
};
function hex(c) { const n = parseInt(String(c).replace('#', ''), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mapaAcabado(a) {
  if (!a) return null;
  if (typeof a === 'string') return ACABADOS[a] || null;
  const k = 'tienda:' + a.id;
  if (ACABADOS[k]) return ACABADOS[k];
  const cu = hex(a.cuerpo), de = hex(a.detalle);
  const con = (m, c) => Object.assign({}, m, { c });
  ACABADOS[k] = new Map([
    [M.corredera, con(M.corredera, cu)], [M.pavon, con(M.pavon, cu)], [M.polimero, con(M.polimero, cu.map((v) => v * 0.8))],
    [M.polimeroC, con(M.polimeroC, cu.map((v) => v * 0.9))], [M.madera, con(M.madera, cu)],
    [M.acero, con(M.acero, de)], [M.inox, con(M.inox, de)], [M.inoxO, con(M.inoxO, de.map((v) => v * 0.8))],
  ]);
  return ACABADOS[k];
}
// Dónde va cada accesorio: altura de la mira sobre el eje, tramo z, radio; largo y radio del silenciador; empuñadura.
const MONTAJE = {
  pistola: { mira: { y: 0.0125, z0: 0.03, z1: 0.074, r: 0.0098, base: -0.005 }, sil: { L: 0.13, r: 0.0135 }, emp: [-0.0085, 0.0085, -0.052, -0.04, 0.122, 0.176] },
  escopeta: { mira: { y: 0.014, z0: 0.05, z1: 0.1, r: 0.0105, base: -0.005 }, sil: { L: 0.17, r: 0.019 }, emp: 'vertical', empP: [[0, -0.056, 0.3], [0, -0.128, 0.292]] },
  rifle: { mira: null, sil: { L: 0.16, r: 0.0165 }, emp: 'vertical', empP: [[0, -0.062, 0.27], [0, -0.138, 0.262]] },
  magnum: { mira: { y: 0.012, z0: 0.04, z1: 0.086, r: 0.0098, base: -0.004 }, sil: { L: 0.14, r: 0.0155 }, emp: [-0.0085, 0.0085, -0.045, -0.034, 0.14, 0.3] },
};
const VARIANTES = new Map();
function modeloCon(id, mj) {
  if (!mj || (!mj.mira && !mj.silenciador && !mj.empunadura && !mj.acabado)) return modelo(id);
  const acab = mj.acabado ? (typeof mj.acabado === 'string' ? mj.acabado : 'tienda:' + mj.acabado.id) : '';
  const clave = id + '|' + (mj.mira ? 1 : 0) + (mj.silenciador ? 1 : 0) + (mj.empunadura ? 1 : 0) + acab;
  let v = VARIANTES.get(clave);
  if (v) return v;
  const b = modelo(id), mt = MONTAJE[id] || MONTAJE.pistola;
  const mapa = mapaAcabado(mj.acabado);
  const partes = b.partes.map((p) => (mapa && mapa.has(p.m) ? Object.assign({}, p, { m: mapa.get(p.m) }) : p));
  v = Object.assign({}, b, { partes, ads: b.ads.slice(), boca: b.boca.slice(), retro: Object.assign({}, b.retro) });
  if (mj.mira) {
    if (mt.mira) {
      const q = mt.mira;
      partes.push(caja(-0.0075, 0.0075, q.base, q.y - q.r * 0.6, q.z0 + 0.004, q.z1 - 0.004, M.negro, { r: 0.002 }));
      partes.push(tubo(0, q.y, q.r + 0.0022, q.z0, q.z1, M.pavon, { n: 18 }));
      v.tuboMira = { z0: q.z0, z1: q.z1, r: q.r, y: q.y };
      v.mira = 'punto';
      v.ads[1] -= q.y; // el ojo mira por el centro del tubo
    } else v.mira = 'holo'; // el rifle ya trae tubo: la retícula pasa a holográfica
  }
  if (mj.silenciador) {
    const L = mt.sil.L, r = mt.sil.r, bx = b.boca[0], by = b.boca[1], bz = b.boca[2];
    const an = [];
    for (let i = 0; i < 3; i++) { const z = bz + L * (0.25 + i * 0.25); an.push(-r - 0.0002, by - r * 0.5, z, -r - 0.0002, by + r * 0.5, z); }
    partes.push(tubo(bx, by, r, bz - 0.012, bz + L, M.negro, { n: 18, tramos: 3, decals: [lineas(an, [-1, 0, 0], 'rgba(255,255,255,0.08)', 0.0012)] }));
    v.boca[2] = bz + L + 0.002;
    v.flash = b.flash * 0.28;
    v.silenciador = true; v.silenciado = true;
  }
  if (mj.empunadura) {
    if (mt.emp === 'vertical') {
      const [a, c] = mt.empP;
      const rib = [];
      for (let i = 0; i < 5; i++) { const y = a[1] - 0.012 - i * 0.012; rib.push(-0.0135, y, a[2] - 0.012, -0.0135, y, a[2] + 0.012); }
      partes.push(ext(rrect(0.012, 0.013, 0.006, 0.006, 2), a, c, [1, 0, 0], M.polimero, { decals: [lineas(rib, [-1, 0, 0], 'rgba(0,0,0,0.5)', 0.0016)] }));
    } else {
      const e = mt.emp;
      partes.push(caja(e[0], e[1], e[2], e[3], e[4], e[5], M.polimero, { r: 0.003 }));
    }
    v.retro.p *= 0.7; v.retro.r *= 0.6;
  }
  VARIANTES.set(clave, v);
  return v;
}

export function tieneModelo(id) { return !!FABRICAS[id]; }
/** Para pruebas y vistas previas: piezas, boca y mira del modelo con sus mejoras (aspecto de armas-niveles.js). */
export function datosModelo(id, mejoras) { const m = modeloCon(FABRICAS[id] ? id : 'pistola', mejoras); return { id: m.id, piezas: m.partes.length, boca: m.boca, mira: m.mira, flash: m.flash, silenciado: !!m.silenciado }; }

// ================================================================ transformaciones
const GM = new Float64Array(9);
const GP = new Float64Array(3);
const GO = new Float64Array(3);
const GR = [];
for (let i = 0; i < NG; i++) GR.push({ m: new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), p: new Float64Array(3), t: new Float64Array(3), vis: true });

function identidad(g) { g.m[0] = 1; g.m[1] = 0; g.m[2] = 0; g.m[3] = 0; g.m[4] = 1; g.m[5] = 0; g.m[6] = 0; g.m[7] = 0; g.m[8] = 1; g.p.fill(0); g.t.fill(0); g.vis = true; }
function rotEje(m, x, y, z, a) {
  const c = Math.cos(a), s = Math.sin(a), k = 1 - c;
  m[0] = c + x * x * k; m[1] = x * y * k - z * s; m[2] = x * z * k + y * s;
  m[3] = y * x * k + z * s; m[4] = c + y * y * k; m[5] = y * z * k - x * s;
  m[6] = z * x * k - y * s; m[7] = z * y * k + x * s; m[8] = c + z * z * k;
}
// M = Ry(yaw) * Rx(pitch) * Rz(roll); pitch > 0 sube la boca, yaw > 0 la lleva a la derecha, roll > 0 inclina a la derecha.
function euler(m, pitch, yaw, roll) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
  const a0 = cr, a1 = sr, a2 = 0;
  const a3 = -sr * cp, a4 = cr * cp, a5 = sp;
  const a6 = sr * sp, a7 = -cr * sp, a8 = cp;
  m[0] = cy * a0 + sy * a6; m[1] = cy * a1 + sy * a7; m[2] = cy * a2 + sy * a8;
  m[3] = a3; m[4] = a4; m[5] = a5;
  m[6] = -sy * a0 + cy * a6; m[7] = -sy * a1 + cy * a7; m[8] = -sy * a2 + cy * a8;
}

const pt = new Float64Array(3);
function xf(g, x, y, z) {
  const m = g.m, p = g.p;
  const dx = x - p[0], dy = y - p[1], dz = z - p[2];
  const gx = m[0] * dx + m[1] * dy + m[2] * dz + p[0] + g.t[0] - GP[0];
  const gy = m[3] * dx + m[4] * dy + m[5] * dz + p[1] + g.t[1] - GP[1];
  const gz = m[6] * dx + m[7] * dy + m[8] * dz + p[2] + g.t[2] - GP[2];
  pt[0] = GM[0] * gx + GM[1] * gy + GM[2] * gz + GP[0] + GO[0];
  pt[1] = GM[3] * gx + GM[4] * gy + GM[5] * gz + GP[1] + GO[1];
  pt[2] = GM[6] * gx + GM[7] * gy + GM[8] * gz + GP[2] + GO[2];
}
const nv = new Float64Array(3);
function xfn(g, x, y, z) {
  const m = g.m;
  const gx = m[0] * x + m[1] * y + m[2] * z, gy = m[3] * x + m[4] * y + m[5] * z, gz = m[6] * x + m[7] * y + m[8] * z;
  nv[0] = GM[0] * gx + GM[1] * gy + GM[2] * gz;
  nv[1] = GM[3] * gx + GM[4] * gy + GM[5] * gz;
  nv[2] = GM[6] * gx + GM[7] * gy + GM[8] * gz;
}

let F = 1, CXs = 0, CYs = 0;
// Caras que en pantalla ocupan menos de un píxel no se pintan: no se ven y cuestan lo mismo.
const MIN_AREA = 1.1;
function area4(a, b, c, d) {
  return Math.abs((SP[c * 2] - SP[a * 2]) * (SP[d * 2 + 1] - SP[b * 2 + 1]) - (SP[d * 2] - SP[b * 2]) * (SP[c * 2 + 1] - SP[a * 2 + 1])) * 0.5;
}
// Calidad adaptable: si dibujar el arma tarda mucho en el equipo, se quita el sombreado suave.
let calidad = 1, costo = 0;
export function calidadArma(v) { if (v === 0 || v === 1) calidad = v; return calidad; }
// El gobernador de calidad (rendimiento.js) puede fijarla: -1 = que el arma decida sola.
let forzada = -1;
export function forzarCalidadArma(v) { forzada = v === 0 || v === 1 ? v : -1; if (forzada >= 0) calidad = forzada; }
function proy(x, y, z, out, i) {
  const zz = z < 0.02 ? 0.02 : z;
  out[i] = CXs + (x / zz) * F;
  out[i + 1] = CYs - (y / zz) * F;
}

// Capa 3D opcional (armas3d/). Si está puesta y tiene lista el arma pedida, la dibuja ella con esta misma pose,
// también dentro de la foto; si no, o si falla, se usa el dibujo de siempre. Nunca hay un cuadro sin arma.
//   mano(d): el modelo trae la mano que recarga, y entonces no se dibuja la de siempre
//   dibujar(ctx, d, escala) · medir(d, r) pone r.x0 y0 x1 y1 en px de pantalla · lista(d) · luz(): cambia si cambió la luz
export const capa3d = { dibujar: null, medir: null, lista: null, mano: null, luz: null, activa: false };
const datos3d = { id: '', mejoras: null, grupos: null, GM: null, GP: null, GO: null, F: 1, W: 0, H: 0, flash: 0, flX: 0, flY: 0, flZ: 0, sinApoyo: false, sinMano: false, suelta: 0, rec: -1 };
const caja3d = { x0: 0, y0: 0, x1: 0, y1: 0 };
function apagar3d() { capa3d.dibujar = null; capa3d.activa = false; foto.ok = false; }
function preparar3d(id, mejoras, sinApoyo, sinMano) {
  if (!capa3d.dibujar) return false;
  const d = datos3d;
  d.sinApoyo = sinApoyo; d.sinMano = sinMano;
  d.id = id; d.mejoras = mejoras; d.grupos = GR; d.GM = GM; d.GP = GP; d.GO = GO; d.F = F; d.W = cam.W; d.H = cam.H;
  d.flash = luzFlash; d.flX = flX; d.flY = flY; d.flZ = flZ;
  try { return !!capa3d.lista(d); } catch (e) { apagar3d(); return false; }
}
function dibujar3d(ctx, m, rapido, sinApoyo, quieta) {
  try {
    if (quieta && dibujarFoto(ctx, m, rapido, sinApoyo, quieta, false, true)) return true;
    return capa3d.dibujar(ctx, datos3d, ctx.canvas ? ctx.canvas.width / cam.W : 1) === true;
  } catch (e) { apagar3d(); return false; }
}

// ================================================================ luz y color
const LK = norm([-0.42, 0.82, -0.38]);
const LF = norm([0.75, -0.15, -0.55]);
let luzFlash = 0, flX = 0, flY = 0, flZ = 0;
const cache = new Map();
function col(r, g, b) {
  r = r < 0 ? 0 : r > 255 ? 255 : r | 0; g = g < 0 ? 0 : g > 255 ? 255 : g | 0; b = b < 0 ? 0 : b > 255 ? 255 : b | 0;
  const k = (r << 16) | (g << 8) | b;
  let s = cache.get(k);
  if (!s) { if (cache.size > 6000) cache.clear(); s = `rgb(${r},${g},${b})`; cache.set(k, s); }
  return s;
}
// soloLuz: en vez del color de la pieza, la luz que le pone el fogonazo (para la foto de luz de las capas).
let soloLuz = false;
function taparLuz(ctx) { // lo que esta cara tapa ya no recibe luz
  ctx.fillStyle = '#000'; ctx.globalCompositeOperation = 'destination-out'; ctx.fill(); ctx.globalCompositeOperation = 'source-over';
}
function sombra(m, nx, ny, nz, px, py, pz, normalizar) {
  if (normalizar) { const l = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l; }
  if (soloLuz) {
    const lx = flX - px, ly = flY - py, lz = flZ - pz, ll = 1 / (Math.hypot(lx, ly, lz) || 1);
    const f = Math.max(0, (nx * lx + ny * ly + nz * lz) * ll) * Math.min(1.6, 0.09 * ll);
    return `rgba(255,160,70,${Math.min(1, f).toFixed(3)})`;
  }
  const il = 1 / (Math.hypot(px, py, pz) || 1);
  const vx = -px * il, vy = -py * il, vz = -pz * il;
  const dk = Math.max(0, nx * LK[0] + ny * LK[1] + nz * LK[2]);
  const df = Math.max(0, nx * LF[0] + ny * LF[1] + nz * LF[2]);
  const amb = 0.2 + 0.22 * (0.5 + 0.5 * ny) + 0.1 * luzAmbiente.contraste;
  const hx = LK[0] + vx, hy = LK[1] + vy, hz = LK[2] + vz;
  const hl = 1 / (Math.hypot(hx, hy, hz) || 1);
  const nh = Math.max(0, (nx * hx + ny * hy + nz * hz) * hl);
  const sp = Math.pow(nh, m.sh) * m.ks;
  const fr = 1 - Math.max(0, nx * vx + ny * vy + nz * vz);
  const rim = fr * fr * fr * m.rim * (1 + 1.6 * luzAmbiente.contraste); // fondo oscuro: más luz de borde
  let fl = 0;
  if (luzFlash > 0) {
    const lx = flX - px, ly = flY - py, lz = flZ - pz;
    const ll = 1 / (Math.hypot(lx, ly, lz) || 1);
    fl = Math.max(0, (nx * lx + ny * ly + nz * lz) * ll) * luzFlash * Math.min(1.6, 0.09 * ll);
  }
  const prof = Math.max(0.72, Math.min(1.08, 1.1 - (pz - 0.28) * 0.45));
  const c = m.c;
  const kd = (amb + (m.amb || 0) + dk * (m.kd || 0.95)) * prof;
  return col(
    c[0] * (kd + df * 0.16) + sp * 255 + rim * 150 + fl * 255,
    c[1] * (kd + df * 0.19) + sp * 248 + rim * 165 + fl * 160,
    c[2] * (kd + df * 0.26) + sp * 238 + rim * 185 + fl * 70);
}

// ================================================================ dibujo de piezas
const MAXV = 512;
const VX = new Float64Array(MAXV), VY = new Float64Array(MAXV), VZ = new Float64Array(MAXV), SP = new Float64Array(MAXV * 2);
const NX = new Float64Array(MAXV), NY = new Float64Array(MAXV), NZ = new Float64Array(MAXV);
const MAXF = 512;
const FD = new Float64Array(MAXF), FI = new Int32Array(MAXF), FN = new Float64Array(MAXF * 3), FC = new Float64Array(MAXF * 3), ORD = new Int32Array(MAXF);

function dibujarPieza(ctx, p) {
  const g = GR[p.g];
  if (!g.vis || p.oculto) return;
  const L = p.L, nS = p.nS, nP = p.nP, nv0 = nS * nP, total = nv0 + nS;
  for (let i = 0; i < total; i++) {
    xf(g, L[i * 3], L[i * 3 + 1], L[i * 3 + 2]);
    VX[i] = pt[0]; VY[i] = pt[1]; VZ[i] = pt[2];
    proy(pt[0], pt[1], pt[2], SP, i * 2);
  }
  let nf = 0;
  for (let s = 0; s < nS - 1; s++) {
    const ca = nv0 + s, cb = nv0 + s + 1;
    const mx = (VX[ca] + VX[cb]) * 0.5, my = (VY[ca] + VY[cb]) * 0.5, mz = (VZ[ca] + VZ[cb]) * 0.5;
    for (let j = 0; j < nP; j++) {
      const a = s * nP + j, b = s * nP + ((j + 1) % nP), c = (s + 1) * nP + ((j + 1) % nP), d = (s + 1) * nP + j;
      nf = cara4(a, b, c, d, mx, my, mz, s * nP + j, nf);
    }
  }
  if (p.tapas & 1) nf = tapa(0, nv0, nv0 + 1, nP, -1, nf);
  if (p.tapas & 2) nf = tapa(nS - 1, nv0 + nS - 1, nv0 + nS - 2, nP, -2, nf);
  if (p.suave) { dibujarTiras(ctx, p, nf, nS, nP, nv0); if (p.decals && !soloLuz) dibujarDecals(ctx, p, g); return; }
  for (let i = 1; i < nf; i++) {
    const k = ORD[i], dk = FD[k];
    let j = i - 1;
    while (j >= 0 && FD[ORD[j]] < dk) { ORD[j + 1] = ORD[j]; j--; }
    ORD[j + 1] = k;
  }
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.9;
  const borde = calidad > 0 && calidadFx() > 0;
  for (let q = 0; q < nf; q++) {
    const k = ORD[q];
    const id = FI[k];
    if (id >= 0) {
      const s = (id / nP) | 0, j = id % nP, j1 = (j + 1) % nP;
      if (area4(s * nP + j, s * nP + j1, (s + 1) * nP + j1, (s + 1) * nP + j) < MIN_AREA) continue;
    }
    const color = sombra(p.m, FN[k * 3], FN[k * 3 + 1], FN[k * 3 + 2], FC[k * 3], FC[k * 3 + 1], FC[k * 3 + 2]);
    ctx.fillStyle = color; ctx.strokeStyle = color;
    ctx.beginPath();
    if (id >= 0) {
      const s = (id / nP) | 0, j = id % nP;
      const a = s * nP + j, b = s * nP + ((j + 1) % nP), c = (s + 1) * nP + ((j + 1) % nP), d = (s + 1) * nP + j;
      ctx.moveTo(SP[a * 2], SP[a * 2 + 1]); ctx.lineTo(SP[b * 2], SP[b * 2 + 1]);
      ctx.lineTo(SP[c * 2], SP[c * 2 + 1]); ctx.lineTo(SP[d * 2], SP[d * 2 + 1]);
    } else {
      const s = id === -1 ? 0 : nS - 1;
      for (let j = 0; j < nP; j++) { const v = s * nP + j; if (j === 0) ctx.moveTo(SP[v * 2], SP[v * 2 + 1]); else ctx.lineTo(SP[v * 2], SP[v * 2 + 1]); }
    }
    ctx.closePath();
    if (soloLuz) { taparLuz(ctx); ctx.fillStyle = color; ctx.fill(); continue; }
    ctx.fill();
    if (borde) ctx.stroke();
  }
  if (p.decals && !soloLuz) dibujarDecals(ctx, p, g);
}


// Piezas de sombreado suave: une las caras visibles de cada franja del perfil en una sola
// tira (muchos menos trazos) y la pinta con un degradado entre las normales de sus bordes.
const VIS = new Int32Array(MAXV);
const TJ = new Int32Array(MAXF), TS0 = new Int32Array(MAXF), TS1 = new Int32Array(MAXF), TK = new Int32Array(MAXF), TO = new Int32Array(MAXF);
const TD = new Float64Array(MAXF);
function dibujarTiras(ctx, p, nf, nS, nP, nv0) {
    // normales por vértice (radiales desde el centro de la sección) para sombreado suave
    for (let s = 0; s < nS; s++) {
      const c = nv0 + s;
      const axs = p.ax[s];
      let tx = 0, ty = 0, tz = 0;
      if (axs !== 0) {
        const c0 = nv0 + Math.max(0, s - 1), c1 = nv0 + Math.min(nS - 1, s + 1);
        tx = VX[c1] - VX[c0]; ty = VY[c1] - VY[c0]; tz = VZ[c1] - VZ[c0];
        const tl = axs / (Math.hypot(tx, ty, tz) || 1);
        tx *= tl; ty *= tl; tz *= tl;
      }
      const kr = Math.sqrt(Math.max(0, 1 - axs * axs));
      for (let j = 0; j < nP; j++) {
        const v = s * nP + j;
        const x = VX[v] - VX[c], y = VY[v] - VY[c], z = VZ[v] - VZ[c];
        const l = kr / (Math.hypot(x, y, z) || 1);
        NX[v] = x * l + tx; NY[v] = y * l + ty; NZ[v] = z * l + tz;
      }
    }

  for (let i = 0; i < nS * nP; i++) VIS[i] = -1;
  let nt = 0;
  for (let k = 0; k < nf; k++) {
    if (FI[k] >= 0) VIS[FI[k]] = k;
    else { TJ[nt] = FI[k]; TK[nt] = k; TD[nt] = FD[k]; TO[nt] = nt; nt++; }
  }
  for (let j = 0; j < nP; j++) {
    let s = 0;
    while (s < nS - 1) {
      if (VIS[s * nP + j] < 0) { s++; continue; }
      const s0 = s;
      while (s < nS - 1 && VIS[s * nP + j] >= 0) s++;
      const s1 = s - 1, k = VIS[((s0 + s1) >> 1) * nP + j];
      TJ[nt] = j; TS0[nt] = s0; TS1[nt] = s1; TK[nt] = k; TD[nt] = FD[k]; TO[nt] = nt; nt++;
    }
  }
  for (let i = 1; i < nt; i++) {
    const k = TO[i], dk = TD[k];
    let j = i - 1;
    while (j >= 0 && TD[TO[j]] < dk) { TO[j + 1] = TO[j]; j--; }
    TO[j + 1] = k;
  }
  const m = p.m, fino = calidad > 0 && calidadFx() > 0;
  for (let q = 0; q < nt; q++) {
    const t = TO[q], k = TK[t], j = TJ[t];
    if (j >= 0) {
      const j1 = (j + 1) % nP, a = TS0[t] * nP, b = (TS1[t] + 1) * nP;
      if (TS1[t] - TS0[t] < 2 && area4(a + j, a + j1, b + j1, b + j) < MIN_AREA) continue;
    }
    ctx.beginPath();
    let color;
    if (j < 0) {
      color = sombra(m, FN[k * 3], FN[k * 3 + 1], FN[k * 3 + 2], FC[k * 3], FC[k * 3 + 1], FC[k * 3 + 2]);
      const s = j === -1 ? 0 : nS - 1;
      for (let i = 0; i < nP; i++) { const v = s * nP + i; if (i === 0) ctx.moveTo(SP[v * 2], SP[v * 2 + 1]); else ctx.lineTo(SP[v * 2], SP[v * 2 + 1]); }
    } else {
      const j1 = (j + 1) % nP, s0 = TS0[t], s1 = TS1[t] + 1;
      for (let s = s0; s <= s1; s++) { const v = s * nP + j; if (s === s0) ctx.moveTo(SP[v * 2], SP[v * 2 + 1]); else ctx.lineTo(SP[v * 2], SP[v * 2 + 1]); }
      for (let s = s1; s >= s0; s--) { const v = s * nP + j1; ctx.lineTo(SP[v * 2], SP[v * 2 + 1]); }
      const sm = (s0 + s1) >> 1, sn = Math.min(s1, sm + 1);
      const a = sm * nP + j, d = sn * nP + j, b = sm * nP + j1, c = sn * nP + j1;
      const ax = (SP[a * 2] + SP[d * 2]) * 0.5, ay = (SP[a * 2 + 1] + SP[d * 2 + 1]) * 0.5;
      const bx = (SP[b * 2] + SP[c * 2]) * 0.5, by = (SP[b * 2 + 1] + SP[c * 2 + 1]) * 0.5;
      if (fino && (bx - ax) * (bx - ax) + (by - ay) * (by - ay) > 16) {
        const c1 = sombra(m, NX[a] + NX[d], NY[a] + NY[d], NZ[a] + NZ[d], FC[k * 3], FC[k * 3 + 1], FC[k * 3 + 2], true);
        const c2 = sombra(m, NX[b] + NX[c], NY[b] + NY[c], NZ[b] + NZ[c], FC[k * 3], FC[k * 3 + 1], FC[k * 3 + 2], true);
        if (c1 !== c2) { color = ctx.createLinearGradient(ax, ay, bx, by); color.addColorStop(0, c1); color.addColorStop(1, c2); } else color = c1;
      } else color = sombra(m, FN[k * 3], FN[k * 3 + 1], FN[k * 3 + 2], FC[k * 3], FC[k * 3 + 1], FC[k * 3 + 2]);
    }
    ctx.closePath();
    if (soloLuz) taparLuz(ctx);
    ctx.fillStyle = color; ctx.fill();
    if (fino && !soloLuz) { ctx.strokeStyle = color; ctx.lineWidth = 0.8; ctx.stroke(); }
  }
}

function guardarCara(nf, id, nx, ny, nz, cx, cy, cz) {
  FI[nf] = id; FD[nf] = cx * cx + cy * cy + cz * cz;
  FN[nf * 3] = nx; FN[nf * 3 + 1] = ny; FN[nf * 3 + 2] = nz;
  FC[nf * 3] = cx; FC[nf * 3 + 1] = cy; FC[nf * 3 + 2] = cz;
  ORD[nf] = nf;
  return nf + 1;
}

function cara4(a, b, c, d, mx, my, mz, id, nf) {
  let nx = 0, ny = 0, nz = 0;
  nx += (VY[a] - VY[b]) * (VZ[a] + VZ[b]); ny += (VZ[a] - VZ[b]) * (VX[a] + VX[b]); nz += (VX[a] - VX[b]) * (VY[a] + VY[b]);
  nx += (VY[b] - VY[c]) * (VZ[b] + VZ[c]); ny += (VZ[b] - VZ[c]) * (VX[b] + VX[c]); nz += (VX[b] - VX[c]) * (VY[b] + VY[c]);
  nx += (VY[c] - VY[d]) * (VZ[c] + VZ[d]); ny += (VZ[c] - VZ[d]) * (VX[c] + VX[d]); nz += (VX[c] - VX[d]) * (VY[c] + VY[d]);
  nx += (VY[d] - VY[a]) * (VZ[d] + VZ[a]); ny += (VZ[d] - VZ[a]) * (VX[d] + VX[a]); nz += (VX[d] - VX[a]) * (VY[d] + VY[a]);
  const l = Math.hypot(nx, ny, nz);
  if (l < 1e-12 || nf >= MAXF) return nf;
  nx /= l; ny /= l; nz /= l;
  const cx = (VX[a] + VX[b] + VX[c] + VX[d]) * 0.25, cy = (VY[a] + VY[b] + VY[c] + VY[d]) * 0.25, cz = (VZ[a] + VZ[b] + VZ[c] + VZ[d]) * 0.25;
  if (nx * (cx - mx) + ny * (cy - my) + nz * (cz - mz) < 0) { nx = -nx; ny = -ny; nz = -nz; }
  if (nx * cx + ny * cy + nz * cz >= 0) return nf;
  return guardarCara(nf, id, nx, ny, nz, cx, cy, cz);
}

function tapa(s, cIdx, vecino, nP, id, nf) {
  let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
  for (let j = 0; j < nP; j++) {
    const a = s * nP + j, b = s * nP + ((j + 1) % nP);
    nx += (VY[a] - VY[b]) * (VZ[a] + VZ[b]); ny += (VZ[a] - VZ[b]) * (VX[a] + VX[b]); nz += (VX[a] - VX[b]) * (VY[a] + VY[b]);
    cx += VX[a]; cy += VY[a]; cz += VZ[a];
  }
  cx /= nP; cy /= nP; cz /= nP;
  const l = Math.hypot(nx, ny, nz);
  if (l < 1e-12 || nf >= MAXF) return nf;
  nx /= l; ny /= l; nz /= l;
  if (nx * (VX[cIdx] - VX[vecino]) + ny * (VY[cIdx] - VY[vecino]) + nz * (VZ[cIdx] - VZ[vecino]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
  if (nx * cx + ny * cy + nz * cz >= 0) return nf;
  return guardarCara(nf, id, nx, ny, nz, cx, cy, cz);
}

const TMP = new Float64Array(80);
function dibujarDecals(ctx, p, g) {
  for (let i = 0; i < p.decals.length; i++) {
    const d = p.decals[i];
    xfn(g, d.n[0], d.n[1], d.n[2]);
    const P = d.P;
    xf(g, P[0], P[1], P[2]);
    if (nv[0] * pt[0] + nv[1] * pt[1] + nv[2] * pt[2] >= -1e-6) continue;
    if (d.k === 'd') {
      const z = Math.max(0.02, pt[2]);
      proy(pt[0], pt[1], pt[2], TMP, 0);
      const r = Math.max(1, (d.r / z) * F);
      if (d.brillo) {
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = d.color;
        ctx.beginPath(); ctx.arc(TMP[0], TMP[1], r * 1.9, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = d.color;
      ctx.beginPath(); ctx.arc(TMP[0], TMP[1], r, 0, 6.2832); ctx.fill();
      if (d.brillo) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath(); ctx.arc(TMP[0] - r * 0.25, TMP[1] - r * 0.3, r * 0.38, 0, 6.2832); ctx.fill();
      }
      continue;
    }
    const n = Math.min(38, P.length / 3);
    const z0 = pt[2];
    for (let j = 0; j < n; j++) {
      xf(g, P[j * 3], P[j * 3 + 1], P[j * 3 + 2]);
      proy(pt[0], pt[1], pt[2], TMP, j * 2);
    }
    if (d.k === 'p') {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      for (let j = 0; j < n; j++) { if (j === 0) ctx.moveTo(TMP[0], TMP[1]); else ctx.lineTo(TMP[j * 2], TMP[j * 2 + 1]); }
      ctx.closePath(); ctx.fill();
    } else {
      const lw = Math.max(0.8, (d.ancho / Math.max(0.05, z0)) * F);
      if (d.luz) {
        ctx.strokeStyle = d.luz; ctx.lineWidth = lw * 0.6;
        ctx.beginPath();
        for (let j = 0; j + 1 < n; j += 2) { ctx.moveTo(TMP[j * 2] + lw * 0.7, TMP[j * 2 + 1]); ctx.lineTo(TMP[j * 2 + 2] + lw * 0.7, TMP[j * 2 + 3]); }
        ctx.stroke();
      }
      ctx.strokeStyle = d.color; ctx.lineWidth = lw;
      ctx.beginPath();
      for (let j = 0; j + 1 < n; j += 2) { ctx.moveTo(TMP[j * 2], TMP[j * 2 + 1]); ctx.lineTo(TMP[j * 2 + 2], TMP[j * 2 + 3]); }
      ctx.stroke();
    }
  }
}

// ================================================================ estado de animación
const CALOR = { pistola: 0.07, escopeta: 0.22, rifle: 0.055, magnum: 0.2 }; // cuánto calienta cada tiro
// Lo que pesa cada arma al girar: [resorte, freno]. Entre menos resorte, más se queda atrás; entre menos freno, más se pasa al parar.
const PESO = { pistola: [190, 20], magnum: [140, 15.5], rifle: [112, 13], escopeta: [92, 11] };
// y cuánto se nota en pantalla (solo el arma 3D: la dibujada plana guarda fotos de cada postura)
const CUANTO = { pistola: 1.5, magnum: 2.1, rifle: 2.4, escopeta: 3.0 };
const est = {
  id: '', t: -1, kickPrev: 0, flashPrev: false, tiro: 9, recPrev: -1,
  rp: 0, vp: 0, rz: 0, vz: 0, ry: 0, vy: 0, rr: 0, vr: 0,
  lagX: 0, lagY: 0, vlx: 0, vly: 0, cambiaba: false, bomba: 9, martillo: 1, tambor: 0, tamborObj: 0,
  yaw: 0, vyaw: 0, sube: 0, calor: 0, humoT: 0, ads: 0, adsPrev: 0, cuadro: 0, grande: false,
};
const pose = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 };
// Solo para pruebas: desplaza / gira la vista del arma.
export const vistaDebug = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 };

// partículas de pantalla: casquillos y humo
const MAXC = 24;
const CAS = [];
for (let i = 0; i < MAXC; i++) CAS.push({ vivo: false, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, t: 0, tipo: 'p9', L: 0.02, D: 0.01 });
let cc = 0;
const MAXH = 20;
const HUMO = [];
for (let i = 0; i < MAXH; i++) HUMO.push({ vivo: false, x: 0, y: 0, vx: 0, vy: 0, r: 10, t: 0, vida: 1 });
let hc = 0;
const traz = { t: 9, x0: 0, y0: 0, x1: 0, y1: 0 };

function casquillo(tipo, x, y, k, dirX) {
  const c = CAS[cc]; cc = (cc + 1) % MAXC;
  c.vivo = true; c.x = x; c.y = y; c.t = 0; c.tipo = tipo;
  c.vx = (0.55 + Math.random() * 0.5) * k * 1.9 * dirX;
  c.vy = -(0.9 + Math.random() * 0.5) * k * 2.1;
  c.a = Math.random() * 6.28; c.va = (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 14);
  c.L = tipo === 'esc' ? 0.07 : tipo === 'r556' ? 0.045 : tipo === 'm357' ? 0.033 : 0.019;
  c.D = tipo === 'esc' ? 0.02 : 0.0096;
  return c;
}
function humo(x, y, r, vx, vy) {
  const h = HUMO[hc]; hc = (hc + 1) % MAXH;
  h.vivo = true; h.x = x; h.y = y; h.r = r; h.vx = vx; h.vy = vy; h.t = 0; h.vida = 0.7 + Math.random() * 0.6;
}

// ================================================================ fogonazo
let estrella = null, brilloSpr = null;
function sprites() {
  brilloSpr = document.createElement('canvas');
  brilloSpr.width = brilloSpr.height = 128;
  const g = brilloSpr.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,240,200,1)'); rg.addColorStop(0.2, 'rgba(255,190,90,0.7)');
  rg.addColorStop(0.5, 'rgba(255,110,30,0.25)'); rg.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  estrella = [];
  for (let v = 0; v < 4; v++) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    // gas encendido: lenguas suaves de distinto largo, nudos de fuego y un centro blanco; sin puntas de estrella
    let z = v * 97 + 13; const az = () => (z = (z * 16807) % 2147483647) / 2147483647;
    const lengua = (an, l, g, c0, al) => { x.save(); x.translate(128, 128); x.rotate(an); x.translate(l * 0.42, 0); x.scale(l * 0.58, g); const r = x.createRadialGradient(-0.35, 0, 0, 0, 0, 1); r.addColorStop(0, `rgba(${c0},${al})`); r.addColorStop(0.45, `rgba(${c0},${al * 0.42})`); r.addColorStop(1, `rgba(${c0},0)`); x.fillStyle = r; x.beginPath(); x.arc(0, 0, 1, 0, 6.2832); x.fill(); x.restore(); };
    x.globalCompositeOperation = 'lighter'; const n = 5 + v;
    for (let i = 0; i < n; i++) { const an = (i + 0.7 * (az() - 0.5)) / n * 6.2832 + v, l = 62 + 62 * az(); lengua(an, l, 9 + 13 * az(), '255,96,18', 0.55); lengua(an + 0.05, l * 0.72, 5 + 7 * az(), '255,178,72', 0.8); }
    for (let i = 0; i < 26; i++) { const an = az() * 6.2832, d = 10 + 62 * az() ** 1.5, q = 4 + 12 * az(), r = x.createRadialGradient(128 + Math.cos(an) * d, 128 + Math.sin(an) * d, 0, 128 + Math.cos(an) * d, 128 + Math.sin(an) * d, q); r.addColorStop(0, `rgba(255,${120 + az() * 90 | 0},50,0.32)`); r.addColorStop(1, 'rgba(255,90,10,0)'); x.fillStyle = r; x.fillRect(0, 0, 256, 256); }
    const r1 = x.createRadialGradient(128, 128, 0, 128, 128, 46); r1.addColorStop(0, 'rgba(255,252,238,1)'); r1.addColorStop(0.35, 'rgba(255,226,160,0.75)'); r1.addColorStop(1, 'rgba(255,150,50,0)'); x.fillStyle = r1; x.fillRect(0, 0, 256, 256);
    estrella.push(c);
  }
}

// La sensación del disparo (destruccion/tiro.js): fogonazo, golpe, humo, casquillos y recarga de cerca. Llega ya
// empezada la partida; mientras m sea null, o si falla, todo se dibuja con lo de este archivo.
export const capaTiro = { m: null };
const NEUTRO = { p: 1, z: 1, y: 1, r: 1, lado: 1 };
const conTiro = () => capaTiro.m && capaTiro.m.listo() ? capaTiro.m : null;
const elTiro = { id: '', F: 0, x: 0, y: 0, dx: 0, dy: 0, flash: 1, a: 0, grande: false, sil: false };
export const bocaPantalla = { x: 0, y: 0 };
export const luzEscena = { k: 0, oscuro: 0 };
const puertoP = { x: 0, y: 0 };
const bocaDir = { x: 0, y: -1 };
const bp = new Float64Array(2);

// grande: destello completo. Si no toca (ráfaga), solo la llama pequeña del cañón, sin el halo.
function fogonazo(ctx, m, x, y, dirx, diry, a, grande) {
  if (!estrella) sprites();
  const base = F * 0.05 * m.flash * (1 - 0.45 * a);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = base * (grande ? 4.6 : 1.7);
  ctx.globalAlpha = grande ? 0.6 : 0.4;
  ctx.drawImage(brilloSpr, x - g, y - g, g * 2, g * 2);
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(diry, dirx));
  ctx.globalAlpha = 0.9;
  const largo = base * (2.2 + Math.random() * 1.2) * (m.id === 'escopeta' ? 1.3 : 1);
  ctx.drawImage(estrella[(Math.random() * 4) | 0], -largo * 0.25, -base * 0.6, largo * 1.4, base * 1.2);
  ctx.rotate(Math.random() * 6.28);
  ctx.globalAlpha = 1;
  const s = base * (0.9 + Math.random() * 0.5);
  ctx.drawImage(estrella[(Math.random() * 4) | 0], -s, -s, s * 2, s * 2);
  ctx.restore();
}

// ================================================================ animación por arma
function suave(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
function tramo(k, a, b) { return suave((k - a) / (b - a)); }
function joroba(k, a, b, c, d) { return tramo(k, a, b) * (1 - tramo(k, c, d)); }

// sonidos de mecánica sincronizados con la animación de recarga
const SONIDOS_REC = {
  pistola: [[0.16, 'cargadorFuera'], [0.56, 'cargadorDentro'], [0.8, 'corredera']],
  rifle: [[0.16, 'cargadorFuera'], [0.58, 'cargadorDentro'], [0.82, 'cerrojo']],
  escopeta: [[0.22, 'cartucho'], [0.4, 'cartucho'], [0.58, 'cartucho'], [0.8, 'bombaAtras'], [0.88, 'bombaAdelante']],
  magnum: [[0.12, 'tamborAbre'], [0.26, 'casquillos'], [0.52, 'cargadorRapido'], [0.72, 'tamborCierra'], [0.86, 'martillo']],
};

let caida = 0;
function poseRecarga(id, k) {
  const h = joroba(k, 0.02, 0.16, 0.84, 0.98);
  if (id === 'pistola' || id === 'rifle') {
    pose.roll += -0.38 * h; pose.pitch += 0.36 * h; pose.x -= 0.03 * h; pose.y += 0.05 * h; pose.z -= 0.03 * h; pose.yaw += -0.1 * h;
    const gC = GR[G_CARG];
    const eje = id === 'pistola' ? norm([0, -0.084, -0.036]) : norm([0, -0.98, 0.18]);
    if (k < 0.36) {
      // el vacío sale por su pozo y cae al piso dando vuelta (caida: cuánto, y dibujarArma0 lo baja hacia abajo de verdad)
      const c = k > 0.17 ? (k - 0.17) / 0.17 : 0, d = tramo(k, 0.11, 0.19) * 0.045 + c * 0.03;
      gC.t[0] = eje[0] * d; gC.t[1] = eje[1] * d; gC.t[2] = eje[2] * d;
      caida = c * c * 0.45; gC.vis = k < 0.345;
      if (c > 0) { gC.p[1] = id === 'pistola' ? -0.09 : -0.12; gC.p[2] = id === 'pistola' ? 0.01 : 0.13; rotEje(gC.m, 0.9, 0, 0.436, 1.9 * c); }
    } else {
      const s = 1 - tramo(k, 0.36, 0.56);
      const d = s * 0.16, lado = 0.03 * Math.max(0, (s - 0.7) / 0.3); // llega de lado, pero entra derecho: si no, atraviesa la empuñadura
      gC.t[0] = eje[0] * d - lado; gC.t[1] = eje[1] * d; gC.t[2] = eje[2] * d;
      const gm = GR[G_MANOI];
      gm.vis = k < 0.72;
      const base = id === 'pistola' ? [0.0, -0.152, -0.016] : [0.0, -0.2, 0.135];
      const sal = tramo(k, 0.58, 0.72);
      gm.t[0] = base[0] + eje[0] * d - lado - sal * 0.05; gm.t[1] = base[1] + eje[1] * d - sal * 0.12; gm.t[2] = base[2] + eje[2] * d;
    }
    const gs = GR[G_CORR];
    if (id === 'pistola') gs.t[2] = -0.03 * tramo(k, 0.66, 0.74) * (1 - tramo(k, 0.8, 0.83));
    else gs.t[2] = -0.055 * tramo(k, 0.7, 0.78) * (1 - tramo(k, 0.82, 0.85));
    pose.y -= 0.006 * joroba(k, 0.55, 0.58, 0.6, 0.66);
  } else if (id === 'escopeta') {
    pose.roll += 0.38 * h; pose.pitch += 0.12 * h; pose.x -= 0.035 * h; pose.y += 0.035 * h; pose.yaw -= 0.1 * h;
    const gm = GR[G_MANOI];
    const ciclo = [0.15, 0.33, 0.51];
    let vis = false;
    for (let i = 0; i < 3; i++) {
      const c0 = ciclo[i];
      if (k >= c0 && k < c0 + 0.17) {
        const s = (k - c0) / 0.17;
        const entra = tramo(s, 0.1, 0.5), sale = tramo(s, 0.6, 1);
        gm.t[0] = 0.0; gm.t[1] = -0.105 + entra * 0.045 - sale * 0.05; gm.t[2] = 0.13 + entra * 0.02 - sale * 0.02;
        vis = true;
      }
    }
    gm.vis = vis;
    GR[G_BOMBA].t[2] = -0.075 * joroba(k, 0.76, 0.81, 0.85, 0.9);
  } else if (id === 'magnum') {
    pose.roll += -0.35 * h; pose.pitch += 0.32 * h; pose.x -= 0.035 * h; pose.y += 0.035 * h; pose.yaw -= 0.08 * h;
    const abre = joroba(k, 0.06, 0.16, 0.66, 0.74);
    const gt = GR[G_TAMBOR];
    rotEje(gt.m, 0, 0, 1, 1.45 * abre);
    gt.p[0] = -0.0115; gt.p[1] = -0.044; gt.p[2] = 0.07;
    gt.t[2] = -0.004 * abre;
    const gm = GR[G_MANOI];
    gm.vis = k > 0.34 && k < 0.66;
    if (gm.vis) {
      const s = 1 - tramo(k, 0.36, 0.52);
      const sal = tramo(k, 0.56, 0.66);
      gm.t[0] = -0.045 - s * 0.02 - sal * 0.06; gm.t[1] = -0.04 - s * 0.05 - sal * 0.08; gm.t[2] = -0.02 - s * 0.04;
    }
    pose.roll += 0.05 * joroba(k, 0.7, 0.72, 0.74, 0.8);
  }
}

// ================================================================ dibujo principal
// estado: { id, ads 0..1, kick 0..1, recarga -1|0..1, cambio 0..1, t, swayX, swayY, flash }
export function dibujarArma(ctx, e) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  // Zurdos: el arma (con su mano, casquillos y humo) se dibuja en espejo.
  const espejo = settings.mano === 'izq';
  if (espejo) { ctx.save(); ctx.translate(cam.W, 0); ctx.scale(-1, 1); }
  dibujarArma0(ctx, e, espejo);
  if (espejo) ctx.restore();
  if (t0) {
    costo += ((performance.now() - t0) - costo) * 0.05;
    if (forzada >= 0) calidad = forzada;
    else if (calidad === 1 && costo > 4.5) calidad = 0;
    else if (calidad === 0 && costo < 1.2) calidad = 1;
  }
}

function tamborGira() { return Math.abs(est.tamborObj - est.tambor) >= 0.003; }
function dibujarArma0(ctx, e, espejo) {
  const id = FABRICAS[e.id] ? e.id : 'pistola';
  const m = modeloCon(id, e.mejoras);
  // Vertical (celular de pie): el arma se ve más grande, centrada y más abajo, como
  // si el celular fuera el arma. Apaisado: como antes. En la mira (ADS) ambas coinciden
  // con el centro de la pantalla.
  const vert = cam.H > cam.W;
  F = vert ? Math.min(cam.W * 1.25, cam.H * 0.62) : Math.min(cam.W * 1.0, cam.H * 1.85);
  CXs = cam.W / 2; CYs = cam.H / 2;
  let dt = est.t < 0 ? 1 / 60 : e.t - est.t;
  if (!(dt >= 0)) dt = 0;
  if (dt > 0.1) dt = 0.1;
  est.t = e.t;
  if (est.id !== id) {
    est.id = id; est.tiro = 9; est.bomba = 9; est.martillo = 1; est.recPrev = -1;
    est.rp = est.vp = est.rz = est.vz = est.ry = est.vy = est.rr = est.vr = 0;
    est.yaw = est.vyaw = est.sube = est.calor = 0;
  }
  const a = est.ads = e.ads;
  const disparo = (e.kick > est.kickPrev + 0.25) || (e.flash && !est.flashPrev && e.kick > 0.5);
  est.kickPrev = e.kick; est.flashPrev = e.flash;

  for (let i = 0; i < NG; i++) identidad(GR[i]);
  GR[G_MANOI].vis = false;
  const T = conTiro();

  // ---------------- disparo
  if (disparo) {
    est.tiro = 0;
    const R = m.retro, kA = 1 - 0.4 * a, g = settings.temblor !== false && T && !m.silenciado ? T.GOLPE[id] : NEUTRO;
    est.vp += R.p * g.p * kA * (0.9 + Math.random() * 0.2);
    est.vz -= R.z * g.z * kA;
    est.vy += R.y * g.y * kA;
    est.vr += R.r * g.r * (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.6);
    est.vyaw += R.p * g.lado * kA * m.resorte.lado * (Math.random() - 0.42) * 0.5;
    est.sube = Math.min(0.075, est.sube + (m.resorte.sube || 0) * kA); // la ráfaga va levantando el cañón
    est.calor = Math.min(1, est.calor + CALOR[id]);
    haptico(m.silenciado ? 'silenciada' : id);
    est.grande = destelloDisparo(m.flash / 1.9, m.silenciado);
    if (id === 'escopeta') est.bomba = 0;
    if (id === 'magnum') { est.martillo = 0; est.tamborObj += 1; }
  } else est.tiro += dt;
  if (est.tiro > 0.12) est.sube *= Math.exp(-dt * 7);
  est.calor = Math.max(0, est.calor - dt * 0.22);
  if (est.bomba < 9) {
    const b0 = est.bomba; est.bomba += dt;
    if (b0 < 0.2 && est.bomba >= 0.2) S.sfxMecanica('bombaAtras');
    if (b0 < 0.34 && est.bomba >= 0.34) S.sfxMecanica('bombaAdelante');
  }
  if (est.martillo < 1) {
    const m0 = est.martillo; est.martillo += dt;
    if (m0 < 0.32 && est.martillo >= 0.32) S.sfxMecanica('martillo');
    if (est.martillo > 0.33) est.martillo = 1; // ya quedó montado: no se mueve más
  }
  est.tambor += (est.tamborObj - est.tambor) * Math.min(1, dt * 14);

  // ---------------- resortes del retroceso
  const nPas = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / nPas;
  const kR = m.resorte.k, cR = m.resorte.c;
  for (let i = 0; i < nPas; i++) {
    est.vp += (-kR * est.rp - cR * est.vp) * h; est.rp += est.vp * h;
    est.vyaw += (-kR * est.yaw - cR * est.vyaw) * h; est.yaw += est.vyaw * h;
    est.vz += (-300 * est.rz - 24 * est.vz) * h; est.rz += est.vz * h;
    est.vy += (-280 * est.ry - 22 * est.vy) * h; est.ry += est.vy * h;
    est.vr += (-220 * est.rr - 18 * est.vr) * h; est.rr += est.vr * h;
  }
  const [kP, cP] = PESO[id] || PESO.rifle, duro = 1 + 1.6 * a, tx = espejo ? -e.swayX : e.swayX;
  for (let i = 0; i < nPas; i++) { est.vlx += (kP * duro * (tx - est.lagX) - cP * duro * est.vlx) * h; est.lagX += est.vlx * h; est.vly += (kP * duro * (e.swayY - est.lagY) - cP * duro * est.vly) * h; est.lagY += est.vly * h; }
  if (e.cambio < 1) est.cambiaba = true; else if (est.cambiaba) { est.cambiaba = false; est.vp += 0.9; est.vy -= 0.16; } // al terminar de sacarla, el arma asienta en las manos

  // ---------------- pose
  const hip = m.cadera, ads = m.ads;
  pose.x = hip[0] + (ads[0] - hip[0]) * a;
  pose.y = hip[1] + (ads[1] - hip[1]) * a;
  pose.z = hip[2] + (ads[2] - hip[2]) * a;
  if (vert) {
    const k = 1 - a;
    // Las largas (escopeta, rifle) se quedan más a la derecha y más abajo: centradas, de pie, el brazo de apoyo
    // cruzaba media pantalla y tapaba el blanco justo debajo de la mira (lo vio Brian en su celular, 24 dic).
    const larga = id === 'escopeta' || id === 'rifle';
    pose.x -= hip[0] * (larga ? 0.15 : 0.6) * k;   // más al centro
    pose.y -= (larga ? 0.1 : 0.075) * k;           // más abajo
    if (larga) pose.z += 0.04 * k;                  // y algo más lejos: se ve entera sin llenar la pantalla
  }
  pose.pitch = 0; pose.yaw = 0; pose.roll = 0;
  const t = e.t;
  const amp = 1 - a * 0.85;
  const mov = Math.min(1, (Math.abs(est.lagX) + Math.abs(est.lagY)) * 60);
  pose.y += (Math.sin(t * 1.6) * 0.0016 + Math.abs(Math.sin(t * 5.2)) * 0.003 * mov) * amp;
  pose.x += (Math.sin(t * 0.8) * 0.0011 + Math.sin(t * 2.6) * 0.0022 * mov) * amp;
  const notan = capa3d.activa ? 1 + ((CUANTO[id] || 2) - 1) * (1 - a * 0.7) : 1, mas = (v) => v + (notan - 1) * Math.sign(v) * Math.max(0, Math.abs(v) - 0.0026), lx = mas(est.lagX), ly = mas(est.lagY); // respirando queda igual: solo se nota al girar
  pose.roll += Math.sin(t * 0.7) * 0.012 * amp - lx * 2.2;
  pose.yaw += lx * 1.6 * (1 - a * 0.6);
  pose.pitch += ly * 1.4 * (1 - a * 0.6);
  pose.x += lx * 0.5 * (1 - a * 0.7);
  pose.y += ly * 0.4 * (1 - a * 0.7);
  pose.yaw += (m.giro === undefined ? -0.2 : m.giro) * (1 - a);
  pose.roll += 0.03 * (1 - a);
  pose.pitch += est.rp + est.sube * (1 - a * 0.5);
  pose.yaw += est.yaw * (1 - a * 0.5);
  pose.z += est.rz;
  pose.y += est.ry;
  pose.roll += est.rr * (1 - a * 0.5) * 0.12;
  if (id === 'pistola') {
    GR[G_CORR].t[2] = est.tiro < 0.12 ? -0.028 * Math.sin(Math.min(1, est.tiro / 0.11) * Math.PI) : 0;
  } else if (id === 'rifle') {
    GR[G_CORR].t[2] = est.tiro < 0.07 ? -0.012 * Math.sin(Math.min(1, est.tiro / 0.065) * Math.PI) : 0;
  }
  let expulsaEsc = false;
  if (id === 'escopeta' && est.bomba < 0.5) {
    const b = est.bomba;
    const s = tramo(b, 0.12, 0.21) * (1 - tramo(b, 0.27, 0.36));
    GR[G_BOMBA].t[2] = -0.075 * s;
    pose.roll += 0.04 * s; pose.pitch -= 0.03 * s;
    if (b - dt < 0.22 && b >= 0.22) expulsaEsc = true;
  }
  if (id === 'magnum') {
    const gm = GR[G_MART];
    const k = est.martillo;
    const amartillado = k < 0.03 ? 1 - k / 0.03 : k < 0.24 ? 0 : tramo(k, 0.24, 0.32);
    rotEje(gm.m, 1, 0, 0, -0.55 * amartillado);
    gm.p[1] = -0.022; gm.p[2] = 0.004;
    const gt = GR[G_TAMBOR];
    rotEje(gt.m, 0, 0, 1, tamborGira() ? est.tambor * Math.PI / 3 : 0); // cada sexto de vuelta se ve igual
    gt.p[1] = -0.026;
  }
  const rec = e.recarga;
  if (rec >= 0) {
    poseRecarga(id, Math.min(1, rec));
    if (T) T.recarga(id, Math.min(1, rec), pose, vert);
    const lista = SONIDOS_REC[id];
    const r0 = est.recPrev < 0 ? 0 : est.recPrev;
    for (let i = 0; i < lista.length; i++) {
      if (r0 < lista[i][0] && rec >= lista[i][0]) {
        const s = lista[i][1];
        S.sfxMecanica(s);
        if (s === 'casquillos') est.expCaer = 6;
        if (s === 'cargadorDentro' || s === 'tamborCierra' || s === 'corredera' || s === 'cerrojo') haptico('recarga');
      }
    }
  }
  est.recPrev = rec;
  if (e.cambio < 1) {
    const s = 1 - suave(e.cambio);
    pose.y -= 0.16 * s; pose.pitch -= 0.7 * s; pose.roll += 0.3 * s;
  }

  const gk = golpe.t >= 0 ? golpe.t / golpe.dur : -1;
  if (gk >= 0) poseGolpe(golpe.tipo, gk);

  pose.x += vistaDebug.x; pose.y += vistaDebug.y; pose.z += vistaDebug.z;
  pose.pitch += vistaDebug.pitch; pose.yaw += vistaDebug.yaw; pose.roll += vistaDebug.roll;
  // ---------------- matriz global
  euler(GM, pose.pitch, pose.yaw, pose.roll);
  if (caida) { const t = GR[G_CARG].t; for (let i = 0; i < 3; i++) t[i] -= GM[3 + i] * caida; caida = 0; } // el cargador vacío cae hacia el piso, no hacia el pozo
  GP[0] = m.pivote[0]; GP[1] = m.pivote[1]; GP[2] = m.pivote[2];
  GO[0] = pose.x; GO[1] = pose.y; GO[2] = pose.z;

  xf(GR[0], m.boca[0], m.boca[1], m.boca[2]);
  const bx = pt[0], by = pt[1], bz = pt[2];
  proy(bx, by, bz, bp, 0);
  bocaPantalla.x = bp[0]; bocaPantalla.y = bp[1];
  xf(GR[0], m.boca[0], m.boca[1], m.boca[2] + 0.15);
  proy(pt[0], pt[1], pt[2], bp, 0);
  bocaDir.x = bp[0] - bocaPantalla.x; bocaDir.y = bp[1] - bocaPantalla.y;
  xf(GR[G_CORR], m.puerto[0], m.puerto[1], m.puerto[2]);
  proy(pt[0], pt[1], pt[2], bp, 0);
  puertoP.x = bp[0]; puertoP.y = bp[1];

  // ---------------- efectos del disparo
  if (disparo) {
    if (m.casquillo && id !== 'escopeta') expulsar(m.casquillo, false);
    if (T) { Object.assign(elTiro, { id, F, x: bocaPantalla.x, y: bocaPantalla.y, dx: bocaDir.x, dy: bocaDir.y, flash: m.flash, a, grande: est.grande, sil: m.silenciado }); T.disparo(elTiro); }
    const nh = T ? 0 : calidadFx() === 0 ? 1 : id === 'escopeta' || id === 'magnum' ? 3 + calidadFx() : 1;
    for (let i = 0; i < nh; i++) {
      humo(bocaPantalla.x, bocaPantalla.y, F * 0.012 * (1 + i * 0.4), (CXs - bocaPantalla.x) * 0.15 + (Math.random() - 0.5) * 40, -30 - Math.random() * 40);
    }
    if (id === 'rifle' || Math.random() < 0.25) {
      traz.t = 0; traz.x0 = bocaPantalla.x; traz.y0 = bocaPantalla.y;
      traz.x1 = CXs + (Math.random() - 0.5) * 14; traz.y1 = CYs + (Math.random() - 0.5) * 14;
    }
  }
  if (expulsaEsc) expulsar('esc', false);
  while (est.expCaer > 0) expulsar('m357', true, --est.expCaer);

  // mirando por el visor (mira.js) el arma no se ve: hasta aquí llegan el sonido, la vibración y el casquillo
  if (e.oculta) { capa3d.activa = false; luzFlash = 0; est.adsPrev = a; luzEscena.k = Math.min(1.4, luzDisparo() * Math.max(1, m.flash)); return; }

  if (T) T.desenfoque(ctx, rec, dt);
  // humo que sigue saliendo del cañón caliente después de una ráfaga
  if (est.calor > 0.45 && est.tiro > 0.15 && calidadFx() > 0) {
    est.humoT -= dt;
    if (est.humoT <= 0) { est.humoT = 0.09; if (T) T.vaho(bocaPantalla.x, bocaPantalla.y, F); else humo(bocaPantalla.x, bocaPantalla.y, F * 0.006, (Math.random() - 0.5) * 14, -45 - Math.random() * 25); }
  }

  const brilla = e.flash && !m.silenciado;
  luzFlash = (brilla ? 1 : Math.max(0, 1 - est.tiro / 0.06) * 0.5) * (m.silenciado ? 0.15 : 1);
  flX = bx; flY = by + 0.01; flZ = bz;

  // ---------------- trazadora y humo (detrás del arma)
  if (traz.t < 0.07) {
    const k = traz.t / 0.07;
    const a0 = Math.min(1, k * 1.6), a1 = Math.min(1, k * 1.6 + 0.45);
    const x0 = traz.x0 + (traz.x1 - traz.x0) * a0, y0 = traz.y0 + (traz.y1 - traz.y0) * a0;
    const x1 = traz.x0 + (traz.x1 - traz.x0) * a1, y1 = traz.y0 + (traz.y1 - traz.y0) * a1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,170,60,0.35)'; ctx.lineWidth = 7 * (1 - k * 0.6);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,245,210,0.95)'; ctx.lineWidth = 2.2 * (1 - k * 0.5);
    ctx.stroke();
    ctx.restore();
  }
  traz.t += dt;
  dibujarHumo(ctx, dt);
  if (T) T.detras(ctx, dt, F);

  // luz del fogonazo sobre la escena (y sobre la cámara): dura unos 110 ms y se apaga sola. Sale de
  // destello.js, que limita los destellos grandes a 3 por segundo (fotosensibilidad); con silenciador no hay.
  // En escenarios oscuros se nota más (luzEscena.oscuro, lo pone el juego).
  luzEscena.k = Math.min(1.4, luzDisparo() * Math.max(1, m.flash));
  if (luzEscena.k > 0.02) {
    if (!brilloSpr) sprites();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.5, (0.18 + 0.22 * luzEscena.oscuro) * luzEscena.k);
    // con la calidad al mínimo alumbra la mitad de lejos: es lo que más píxeles llena de todo el disparo
    const R = Math.max(cam.W, cam.H) * (0.6 + 0.25 * luzEscena.k) * (calidadFx() === 0 ? 0.5 : 1);
    ctx.drawImage(brilloSpr, bocaPantalla.x - R, bocaPantalla.y - R, R * 2, R * 2);
    ctx.restore();
  }
  if (T) T.fuego(ctx, dt, bocaPantalla.x, bocaPantalla.y, bocaDir.x, bocaDir.y, F, m.flash, a);
  else if (brilla) fogonazo(ctx, m, bocaPantalla.x, bocaPantalla.y, bocaDir.x, bocaDir.y, a, est.grande);

  if (gk >= 0 && golpe.tipo === 'patada') dibujarGolpe(ctx, 'patada', gk);
  // ---------------- piezas
  // la mano de apoyo suelta el arma mientras la izquierda recarga
  const conPuno = gk >= 0 && golpe.tipo === 'puno';
  // cuánto se ha ido la mano de apoyo: 0 agarra el arma, 1 ya no está. También la suelta para dar el puño
  const vuelve = id === 'escopeta' ? 0.67 : 0.9; // en la escopeta vuelve antes: es la que mueve la bomba
  datos3d.suelta = rec >= 0 ? joroba(rec, 0.01, 0.1, vuelve, vuelve + 0.09) : conPuno ? joroba(gk, 0, 0.16, 0.72, 1) : 0;
  datos3d.rec = rec; // por dónde va la recarga: con eso elige su foto el celular sin 3D
  const sinApoyo = datos3d.suelta >= 0.99;
  const lente = m.mira === 'punto' || m.mira === 'holo';
  // quieta = no se mueve ninguna pieza respecto a las otras ni la alumbra el fogonazo: sirve la foto
  const quieta = est.tiro > 0.12 && luzFlash === 0 && rec < 0 && gk < 0 && est.bomba >= 0.5 && est.martillo >= 1 && Math.abs(est.tamborObj - est.tambor) < 0.003;
  const rapido = vaRapido();
  const firme = quieta && !rapido, h0 = foto.hechas;
  // el arma 3D manda si está lista; si no, la foto o las fotos por tramos; si tampoco, pieza por pieza
  capa3d.activa = preparar3d(id, e.mejoras, sinApoyo, conPuno) && dibujar3d(ctx, m, rapido, sinApoyo, quieta);
  const conCapas = !capa3d.activa && !(firme && sirveFoto(m, ctx.canvas ? ctx.canvas.width / cam.W : 0, false))
    && conFotos(dibujarCapas, ctx, m, firme ? TOL_QUIETA : Math.abs(a - est.adsPrev) > 0.004 ? tolMira() : TOL_CAPA, est.tiro < 0.5 && gk < 0 && e.cambio >= 1 && rec < 0, lente, rec >= 0, sinApoyo, rapido);
  if (!capa3d.activa && !conCapas && !((quieta || lente) && dibujarFoto(ctx, m, rapido, sinApoyo, quieta, lente, false))) {
    dibujarPartes(ctx, m.partes, sinApoyo);
    if (lente) dibujarLente(ctx, m);
  }
  est.adsPrev = a;
  if (firme && !capa3d.activa && foto.hechas === h0 && !foto.tres) conFotos(prepararCapas, ctx, m, lente, a); // una foto por cuadro (y ninguna si la foto es del arma 3D)
  if (conPuno) dibujarGolpe(ctx, 'puno', gk);
  else if (GR[G_MANOI].vis && !(capa3d.activa && capa3d.mano && capa3d.mano(datos3d))) {
    const P = piezasMano(id);
    for (let i = 0; i < P.length; i++) dibujarPieza(ctx, P[i]);
  }
  if (lente) dibujarPuntoRojo(ctx, m);

  dibujarCasquillos(ctx, dt);
  if (T) T.delante(ctx, dt, F);
  luzFlash = 0;
}

function dibujarPartes(ctx, partes, sinApoyo) {
  for (let i = 0; i < partes.length; i++) {
    if (sinApoyo && partes[i].apoyo) continue;
    dibujarPieza(ctx, partes[i]);
  }
}

// ================================================================ foto del arma
// Dibujar el arma son unos 280 a 420 rellenos con borde y 60 a 110 degradados: lo más caro de cada cuadro. Mientras
// no dispara ni recarga, se guarda dibujada en un lienzo aparte y en cada cuadro solo se copia, movida, girada y
// escalada para seguir el balanceo. Se vuelve a dibujar cuando la perspectiva cambia lo suficiente para notarse.
// Con mira de punto rojo se usa siempre: el hueco de la lente se recorta en la foto y no en la pantalla (antes
// borraba también al zombi que estaba en la mira).
const MARGEN = 48; // px alrededor de la pantalla que se guardan (al balancearse, esa parte entra)
const foto = { ok: false, m: null, esc: 0, F: 0, W: 0, H: 0, cal: -1, luz: 0, tres: false, mj: null, luz3d: 0, x0: 0, y0: 0, w: 0, h: 0, G: new Float64Array(6), pose: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 }, hechas: 0, usadas: 0 };
const guia = new Float64Array(6);
const antes = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 }; // pose del cuadro anterior
/** Retroceso o giro brusco: la foto serviría menos de seis cuadros y hacerla cuesta más que dibujar directo. */
function vaRapido() {
  const p = antes;
  const v = Math.max(Math.abs(pose.pitch - p.pitch) / 0.006, Math.abs(pose.yaw - p.yaw) / 0.006, Math.abs(pose.roll - p.roll) / 0.05,
    Math.abs(pose.x - p.x) / 0.003, Math.abs(pose.y - p.y) / 0.003, Math.abs(pose.z - p.z) / 0.003);
  p.x = pose.x; p.y = pose.y; p.z = pose.z; p.pitch = pose.pitch; p.yaw = pose.yaw; p.roll = pose.roll;
  return v > 1 / 6;
}
let lienzo = null, lctx = null;
/** Cuántas veces se dibujó y cuántas se copió la foto (pruebas y mediciones). */
export const estadoFoto = foto;
/** La memoria gráfica pudo perderse (segundo plano): se rehacen la foto y los dibujos guardados. */
export function rehacerDibujos() { foto.ok = false; lienzo = null; lctx = null; estrella = null; brilloSpr = null; BANCO.length = 0; }

/** Arma por adelantado lo que si no se haría en el primer cuadro: el modelo de un arma (id) o los dibujos del fogonazo (sin id). */
export function precalentar(id, mejoras) {
  if (id) tramosDe(modeloCon(FABRICAS[id] ? id : 'pistola', mejoras)); else if (!estrella) sprites();
}

function puntosGuia(m) { // boca, abajo del agarre y a un lado: dicen cómo se movió el arma en la pantalla
  xf(GR[0], m.boca[0], m.boca[1], m.boca[2]); proy(pt[0], pt[1], pt[2], guia, 0);
  xf(GR[0], m.pivote[0], m.pivote[1] - 0.06, 0.05); proy(pt[0], pt[1], pt[2], guia, 2);
  xf(GR[0], m.pivote[0] + 0.08, m.pivote[1], 0.05); proy(pt[0], pt[1], pt[2], guia, 4);
}
function sirveFoto(m, esc, tres) {
  const p = foto.pose;
  return foto.ok && foto.tres === tres && (!tres || (foto.mj === datos3d.mejoras && foto.luz3d === capa3d.luz())) && foto.m === m && foto.esc === esc && foto.F === F && foto.W === cam.W && foto.H === cam.H
    && foto.cal === calidad * 4 + calidadFx() && Math.abs(foto.luz - luzAmbiente.contraste) < 0.06
    && Math.abs(pose.pitch - p.pitch) < 0.006 && Math.abs(pose.yaw - p.yaw) < 0.006 && Math.abs(pose.roll - p.roll) < 0.05
    && Math.abs(pose.x - p.x) < 0.003 && Math.abs(pose.y - p.y) < 0.003 && Math.abs(pose.z - p.z) < 0.003;
}
function medirPartes(partes, sinApoyo) { // rectángulo que ocupa el arma en la pantalla
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let k = 0; k < partes.length; k++) {
    const p = partes[k], g = GR[p.g];
    if (!g.vis || p.oculto || (sinApoyo && p.apoyo)) continue;
    const L = p.L, n = p.nS * p.nP * 3;
    for (let i = 0; i < n; i += 3) {
      xf(g, L[i], L[i + 1], L[i + 2]); proy(pt[0], pt[1], pt[2], bp, 0);
      if (bp[0] < x0) x0 = bp[0]; if (bp[0] > x1) x1 = bp[0];
      if (bp[1] < y0) y0 = bp[1]; if (bp[1] > y1) y1 = bp[1];
    }
  }
  return encuadrar(x0, y0, x1, y1);
}
function medir3d() { const c = caja3d; return capa3d.medir(datos3d, c) && encuadrar(c.x0, c.y0, c.x1, c.y1); }
function encuadrar(x0, y0, x1, y1) {
  foto.x0 = Math.floor(Math.max(-MARGEN, x0 - 4)); foto.y0 = Math.floor(Math.max(-MARGEN, y0 - 4));
  foto.w = Math.ceil(Math.min(cam.W + MARGEN, x1 + 4)) - foto.x0; foto.h = Math.ceil(Math.min(cam.H + MARGEN, y1 + 4)) - foto.y0;
  return foto.w > 0 && foto.h > 0;
}
/** Dibuja el arma desde la foto (la rehace si hace falta). false = no se pudo: se dibuja directo. */
function dibujarFoto(ctx, m, rapido, sinApoyo, quieta, lente, tres) {
  const esc = ctx.canvas ? ctx.canvas.width / cam.W : 0; // píxeles del lienzo por px de pantalla
  if (!(esc > 0) || typeof document === 'undefined') return false;
  const Q = foto.G;
  if (!quieta || !sirveFoto(m, esc, tres)) {
    if (rapido && !lente) return false;
    if (lienzo === null) {
      try { lienzo = document.createElement('canvas'); lienzo.id = 'lienzoArma'; lctx = lienzo.getContext('2d'); } catch (e) { lctx = null; }
      if (!lctx) lienzo = false;
    }
    if (!lienzo || !(tres ? medir3d() : medirPartes(m.partes, sinApoyo))) return false;
    foto.ok = false; // si falla a medio dibujar, esta foto no se usa
    const w = Math.ceil(foto.w * esc), h = Math.ceil(foto.h * esc);
    // crece de a bloques y solo se achica si sobra mucho (cambio de orientación o de calidad)
    if (lienzo.width < w || lienzo.height < h || lienzo.width * lienzo.height > w * h * 3) { lienzo.width = Math.ceil(w / 64) * 64; lienzo.height = Math.ceil(h / 64) * 64; }
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, lienzo.width, lienzo.height);
    lctx.setTransform(esc, 0, 0, esc, -foto.x0 * esc, -foto.y0 * esc);
    if (tres) { if (capa3d.dibujar(lctx, datos3d, esc) !== true) return false; } else dibujarPartes(lctx, m.partes, sinApoyo);
    if (lente) dibujarLente(lctx, m);
    puntosGuia(m);
    Q.set(guia);
    const p = foto.pose; p.x = pose.x; p.y = pose.y; p.z = pose.z; p.pitch = pose.pitch; p.yaw = pose.yaw; p.roll = pose.roll;
    foto.m = m; foto.esc = esc; foto.F = F; foto.W = cam.W; foto.H = cam.H; foto.cal = calidad * 4 + calidadFx(); foto.luz = luzAmbiente.contraste;
    foto.tres = tres; foto.mj = datos3d.mejoras; foto.luz3d = tres ? capa3d.luz() : 0;
    foto.ok = quieta; foto.hechas++;
  }
  puntosGuia(m);
  // transformación afín que lleva los tres puntos guía de la foto a donde están ahora
  const x2 = Q[2] - Q[0], y2 = Q[3] - Q[1], x3 = Q[4] - Q[0], y3 = Q[5] - Q[1], d = x2 * y3 - x3 * y2;
  let ta = 1, tb = 0, tc = 0, td = 1;
  if (Math.abs(d) > 100) {
    const X2 = guia[2] - guia[0], Y2 = guia[3] - guia[1], X3 = guia[4] - guia[0], Y3 = guia[5] - guia[1];
    ta = (X2 * y3 - X3 * y2) / d; tc = (X3 * x2 - X2 * x3) / d;
    tb = (Y2 * y3 - Y3 * y2) / d; td = (Y3 * x2 - Y2 * x3) / d;
  }
  const w = Math.ceil(foto.w * esc), h = Math.ceil(foto.h * esc);
  ctx.save();
  ctx.transform(ta, tb, tc, td, guia[0] - ta * Q[0] - tc * Q[1], guia[1] - tb * Q[0] - td * Q[1]);
  ctx.drawImage(lienzo, 0, 0, w, h, foto.x0, foto.y0, w / esc, h / esc);
  ctx.restore();
  foto.usadas++;
  return true;
}

// ================================================================ capas del arma (disparo)
// Al disparar, el arma entera se mueve y además unas pocas piezas se mueven respecto a ella (corredera, bomba, tambor,
// martillo). Eso obligaba a dibujar unos 555 trazos y 61 degradados en cada cuadro del retroceso. Ahora el arma se
// guarda en fotos por tramos rígidos, en el orden en que se pintan, y cada tramo se copia con la transformación que
// mejor lo lleva a donde está (mínimos cuadrados sobre puntos de sus piezas). Las piezas sueltas pequeñas se dibujan
// directo entre medio. La luz del fogonazo sobre el metal es otra foto, a media resolución, que se suma encima.
// Las fotos se hacen de a una por cuadro con el arma quieta: primero las de reposo y luego las de las poses por donde va
// a pasar el retroceso (se calculan con los mismos resortes). Así el primer tiro ya las encuentra listas.
const TOL_CAPA = 7;           // px: hasta aquí la copia vale tal cual (el arma se mueve 40 a 120 px en esos cuadros)
const TOL_MIRA = 20;          // px: mientras sube a la mira o baja (dura un cuarto de segundo y recorre media pantalla)
const escalaTol = () => Math.max(0.35, Math.min(1, cam.H / 900)); // acostado el arma es mucho más chica: los mismos px se notan más
const tolMira = () => TOL_MIRA * escalaTol();
const TOL_TIRO = 40;          // px: tope mientras retrocede si ya no caben más fotos; de ahí en adelante, dibujo directo
const TOL_NUEVA = 11;         // px: retrocediendo más lejos que esto de todas las fotos, se hace un juego en esa pose
const TOL_QUIETA = 1.2;       // px: con el arma quieta
const MARGEN_CAPA = 96;       // px alrededor de la pantalla: el retroceso trae a la vista esa parte de la manga
const MEMORIA_CAPAS = typeof navigator !== 'undefined' && navigator.deviceMemory <= 2 ? 2 : 3.5; // cuándo dejar de guardar juegos, en pantallas de juego
const N_GUIA = 40;            // puntos con los que se ajusta cada copia
const SUELTAS = { pistola: [G_CORR], escopeta: [G_BOMBA], rifle: [G_CORR], magnum: [G_TAMBOR, G_MART] };
const DIRECTAS = { pistola: [], escopeta: [], rifle: [], magnum: [G_MART] };
// recargando se mueven además el cargador, el tambor que se abre y la mano izquierda (que va aparte, encima)
const SUELTAS_REC = [G_CORR, G_BOMBA, G_CARG, G_TAMBOR, G_MART], DIRECTAS_REC = [G_CARG, G_TAMBOR, G_MART];
const BANCO = []; // juegos de fotos: { m, capas, luzC, … }
/** Para pruebas y mediciones (apagar = dibujar como antes). */
export const estadoCapas = { banco: BANCO, usadas: 0, hechas: 0, directas: 0, error: 0, apagar: false };
const GUIA = new Float64Array(N_GUIA * 2);

function tramosDe(m, rec) { // [{ desde, hasta, g, directo }] en orden de dibujo; se calcula una vez por modelo (y otra para recargar)
  const k = rec ? 'tramosRec' : 'tramos', sueltas = rec ? SUELTAS_REC : SUELTAS[m.id], directas = rec ? DIRECTAS_REC : DIRECTAS[m.id];
  if (m[k] && m[k].de === m.partes) return m[k]; // las variantes con accesorios se copian del modelo base
  const T = [];
  for (let i = 0; i < m.partes.length; i++) {
    const p = m.partes[i], g = sueltas.includes(p.g) ? p.g : G_BASE, b = !!p.apoyo, u = T[T.length - 1];
    // el brazo de apoyo va aparte: cruza la pantalla y su perspectiva cambia distinto que la del arma
    if (u && u.g === g && u.b === b) u.hasta = i + 1; else T.push({ desde: i, hasta: i + 1, g, b, directo: directas.includes(g) });
  }
  T.de = m.partes;
  return (m[k] = T);
}
function nuevaCapa() {
  const c = document.createElement('canvas'); c.id = 'lienzoArma';
  const x = c.getContext('2d');
  if (!x) throw new Error('sin memoria para otro lienzo'); // conFotos() lo recibe y se sigue sin fotos
  return { c, x, g: 0, x0: 0, y0: 0, w: 0, h: 0, esc: 1, n: 0, P: new Float32Array(N_GUIA * 3), Q: new Float64Array(N_GUIA * 2), mx: 0, my: 0, i11: 0, i12: 0, i22: 0, A: new Float64Array(6), corte: 0 };
}
function aVista(M0) { return pt[2] > 0.08 && bp[0] > -M0 && bp[0] < cam.W + M0 && bp[1] > -M0 && bp[1] < cam.H + M0; }
/** Fotografía las piezas [desde, hasta) de m como están ahora. */
function retratar(k, m, desde, hasta, g, esc, lente) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, nv0 = 0;
  const M0 = MARGEN_CAPA, XM = cam.W + M0, YM = cam.H + M0, G0 = GR[g];
  for (let q = desde; q < hasta; q++) {
    const p = m.partes[q], L = p.L, n = p.nS * p.nP * 3;
    for (let i = 0; i < n; i += 3) {
      xf(G0, L[i], L[i + 1], L[i + 2]); proy(pt[0], pt[1], pt[2], bp, 0);
      if (bp[0] < x0) x0 = bp[0]; if (bp[0] > x1) x1 = bp[0];
      if (bp[1] < y0) y0 = bp[1]; if (bp[1] > y1) y1 = bp[1];
      if (aVista(M0)) nv0++;
    }
  }
  k.corte = (x0 - 4 < -M0 ? 1 : 0) | (x1 + 4 > XM ? 2 : 0) | (y0 - 4 < -M0 ? 4 : 0) | (y1 + 4 > YM ? 8 : 0); // lados recortados
  k.x0 = Math.floor(Math.max(-M0, x0 - 4)); k.y0 = Math.floor(Math.max(-M0, y0 - 4));
  k.w = Math.ceil(Math.min(XM, x1 + 4)) - k.x0; k.h = Math.ceil(Math.min(YM, y1 + 4)) - k.y0;
  k.g = g; k.esc = esc; k.n = 0;
  if (!(k.w > 0 && k.h > 0)) { k.w = 0; return; } // fuera de la pantalla: nada que copiar
  // puntos guía repartidos entre las piezas, y la parte del ajuste que no cambia
  const cada = Math.max(1, nv0 / N_GUIA);
  let v = 0, sig = cada / 2, sx = 0, sy = 0;
  for (let q = desde; q < hasta; q++) {
    const p = m.partes[q], L = p.L, n = p.nS * p.nP * 3;
    for (let i = 0; i < n; i += 3) {
      xf(G0, L[i], L[i + 1], L[i + 2]); proy(pt[0], pt[1], pt[2], bp, 0);
      if (!aVista(M0) || ++v < sig || k.n >= N_GUIA) continue;
      sig += cada;
      k.P[k.n * 3] = L[i]; k.P[k.n * 3 + 1] = L[i + 1]; k.P[k.n * 3 + 2] = L[i + 2];
      k.Q[k.n * 2] = bp[0]; k.Q[k.n * 2 + 1] = bp[1]; sx += bp[0]; sy += bp[1]; k.n++;
    }
  }
  k.mx = sx / k.n; k.my = sy / k.n;
  let a = 0, b = 0, d = 0;
  for (let i = 0; i < k.n; i++) { const x = k.Q[i * 2] - k.mx, y = k.Q[i * 2 + 1] - k.my; a += x * x; b += x * y; d += y * y; }
  const det = a * d - b * b, bien = k.n >= 4 && det > 1;
  k.i11 = bien ? d / det : 0; k.i12 = bien ? -b / det : 0; k.i22 = bien ? a / det : 0;
  const w = Math.ceil(k.w * esc), h = Math.ceil(k.h * esc), c = k.c, x = k.x;
  // crece de a bloques; se achica si sobra mucho
  if (c.width < w || c.height < h || c.width * c.height > w * h * 1.6 + 8192) { c.width = Math.ceil(w / 32) * 32; c.height = Math.ceil(h / 32) * 32; }
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, c.width, c.height);
  x.setTransform(esc, 0, 0, esc, -k.x0 * esc, -k.y0 * esc);
  for (let q = desde; q < hasta; q++) dibujarPieza(x, m.partes[q]);
  if (lente) { x.setTransform(esc, 0, 0, esc, 0, 0); dibujarLente(x, m, k.x0, k.y0); }
  estadoCapas.hechas++;
}
function retratarLuz(j, m, esc) {
  if (!j.luzC) j.luzC = nuevaCapa();
  xf(GR[0], m.boca[0], m.boca[1], m.boca[2]); flX = pt[0]; flY = pt[1] + 0.01; flZ = pt[2];
  soloLuz = true; retratar(j.luzC, m, 0, m.partes.length, G_BASE, esc * 0.5, false); soloLuz = false;
  j.alumbra = true;
}
/** Transformación afín que lleva la foto a donde está ahora ese tramo. Devuelve el error más grande, en px. */
function ajustar(k) {
  const P = k.P, Q = k.Q, A = k.A, n = k.n;
  if (!n) return 0;
  // El recorrido completo pieza → pantalla en una sola matriz, y las cuentas aquí mismo: esto corre varias veces por
  // cuadro y pasar cada punto por xf() y proy() dejaba 20 KB de basura en cada uno.
  const g = GR[k.g], m = g.m, p = g.p, t = g.t;
  const cx = p[0] + t[0] - GP[0], cy = p[1] + t[1] - GP[1], cz = p[2] + t[2] - GP[2];
  const m0 = GM[0] * m[0] + GM[1] * m[3] + GM[2] * m[6], m1 = GM[0] * m[1] + GM[1] * m[4] + GM[2] * m[7], m2 = GM[0] * m[2] + GM[1] * m[5] + GM[2] * m[8];
  const m3 = GM[3] * m[0] + GM[4] * m[3] + GM[5] * m[6], m4 = GM[3] * m[1] + GM[4] * m[4] + GM[5] * m[7], m5 = GM[3] * m[2] + GM[4] * m[5] + GM[5] * m[8];
  const m6 = GM[6] * m[0] + GM[7] * m[3] + GM[8] * m[6], m7 = GM[6] * m[1] + GM[7] * m[4] + GM[8] * m[7], m8 = GM[6] * m[2] + GM[7] * m[5] + GM[8] * m[8];
  const tx = GM[0] * cx + GM[1] * cy + GM[2] * cz + GP[0] + GO[0] - m0 * p[0] - m1 * p[1] - m2 * p[2];
  const ty = GM[3] * cx + GM[4] * cy + GM[5] * cz + GP[1] + GO[1] - m3 * p[0] - m4 * p[1] - m5 * p[2];
  const tz = GM[6] * cx + GM[7] * cy + GM[8] * cz + GP[2] + GO[2] - m6 * p[0] - m7 * p[1] - m8 * p[2];
  let sx = 0, sy = 0, xx = 0, xy = 0, yx = 0, yy = 0;
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], q = F / Math.max(0.02, m6 * x + m7 * y + m8 * z + tz);
    const X = CXs + (m0 * x + m1 * y + m2 * z + tx) * q, Y = CYs - (m3 * x + m4 * y + m5 * z + ty) * q;
    GUIA[i * 2] = X; GUIA[i * 2 + 1] = Y;
    const u = Q[i * 2] - k.mx, v = Q[i * 2 + 1] - k.my;
    sx += X; sy += Y; xx += X * u; xy += X * v; yx += Y * u; yy += Y * v;
  }
  if (k.i11 > 0) { A[0] = xx * k.i11 + xy * k.i12; A[2] = xx * k.i12 + xy * k.i22; A[1] = yx * k.i11 + yy * k.i12; A[3] = yx * k.i12 + yy * k.i22; }
  else { A[0] = A[3] = 1; A[1] = A[2] = 0; }
  A[4] = sx / n - A[0] * k.mx - A[2] * k.my; A[5] = sy / n - A[1] * k.mx - A[3] * k.my;
  let e = 0;
  for (let i = 0; i < n; i++) {
    const X = A[0] * Q[i * 2] + A[2] * Q[i * 2 + 1] + A[4] - GUIA[i * 2], Y = A[1] * Q[i * 2] + A[3] * Q[i * 2 + 1] + A[5] - GUIA[i * 2 + 1];
    if (X * X + Y * Y > e) e = X * X + Y * Y;
  }
  // un lado de la foto que se recortó no puede entrar a la pantalla: se vería el corte
  if (k.corte) {
    const x0 = k.x0, y0 = k.y0, x1 = x0 + k.w, y1 = y0 + k.h;
    if ((k.corte & 1) && Math.max(A[2] * y0, A[2] * y1) + A[0] * x0 + A[4] > 0) return 1e9;
    if ((k.corte & 2) && Math.min(A[2] * y0, A[2] * y1) + A[0] * x1 + A[4] < cam.W) return 1e9;
    if ((k.corte & 4) && Math.max(A[1] * x0, A[1] * x1) + A[3] * y0 + A[5] > 0) return 1e9;
    if ((k.corte & 8) && Math.min(A[1] * x0, A[1] * x1) + A[3] * y1 + A[5] < cam.H) return 1e9;
  }
  return Math.sqrt(e);
}
function copiarCapa(ctx, k) {
  if (!k.w) return;
  const A = k.A, w = Math.ceil(k.w * k.esc), h = Math.ceil(k.h * k.esc);
  ctx.save();
  ctx.transform(A[0], A[1], A[2], A[3], A[4], A[5]);
  ctx.drawImage(k.c, 0, 0, w, h, k.x0, k.y0, w / k.esc, h / k.esc);
  ctx.restore();
}
function mismoAspecto(j, m, esc, rec) {
  return j.m === m && j.rec === !!rec && j.esc === esc && j.F === F && j.W === cam.W && j.H === cam.H && j.cal === calidad * 4 + calidadFx() && Math.abs(j.luz - luzAmbiente.contraste) < 0.06;
}
/** Error de un juego en la pose de ahora: el del peor de sus tramos. Deja puestas las transformaciones. */
function errorJuego(j, tope) {
  let e = 0;
  for (let i = 0; i < j.capas.length && e <= tope; i++) if (j.capas[i] && !(j.obra && i < j.i) && !(j.capas[i].g === G_TAMBOR && tamborGira())) e = Math.max(e, ajustar(j.capas[i]));
  return e;
}
function pesoCapas() {
  let n = 0;
  for (let i = 0; i < BANCO.length; i++) { const j = BANCO[i]; for (let q = 0; q < j.capas.length; q++) if (j.capas[q]) n += j.capas[q].c.width * j.capas[q].c.height; if (j.luzC) n += j.luzC.c.width * j.luzC.c.height; }
  return n;
}
/** Un juego vacío para esta arma; escF: resolución de sus fotos. Si no caben, reemplaza uno que lleve sin usarse más de libre segundos; null = no hay. */
function juegoNuevo(m, escF, esc, libre, rec) {
  let v = null, ajeno = false; // el de otra arma o, si no hay, el que lleva más tiempo sin usarse
  for (let i = 0; i < BANCO.length; i++) {
    const b = BANCO[i], otra = b.m !== m || (!mismoAspecto(b, m, esc, false) && !mismoAspecto(b, m, esc, true));
    if (!v || (otra && !ajeno) || (otra === ajeno && b.t < v.t)) { v = b; ajeno = otra; }
  }
  const tope = MEMORIA_CAPAS * cam.W * cam.H * esc * esc, lleno = BANCO.length >= 10 || pesoCapas() > tope * 0.75;
  let sobra = null; // un juego a medio hacer que quedó abandonado se aprovecha siempre
  for (let i = 0; i < BANCO.length && !sobra; i++) if (BANCO[i].obra) sobra = BANCO[i];
  if (sobra) { v = sobra; ajeno = false; }
  else if (lleno && !ajeno && est.t - v.t < libre && v.t <= est.t) return null;
  if (lleno && ajeno) for (let i = BANCO.length - 1; i >= 0; i--) if (BANCO[i] !== v && BANCO[i].m !== m) BANCO.splice(i, 1);
  if (!lleno && !sobra) { v = { m: null, rec: false, capas: [], luzC: null, i: 0, listo: false, obra: false, reposo: false, alumbra: false, completo: 0, de: null, falta: new Float64Array(3), t: 0, esc: 0, escF: 0, F: 0, W: 0, H: 0, cal: 0, luz: 0 }; BANCO.push(v); }
  else for (let i = 0; i < BANCO.length; i++) { BANCO[i].completo = 0; if (BANCO[i].de === v) BANCO[i].de = null; } // se fue uno: revisar si hacía falta
  const T = tramosDe(m, rec);
  v.m = m; v.rec = !!rec; v.esc = esc; v.escF = escF; v.de = null; v.F = F; v.W = cam.W; v.H = cam.H; v.cal = calidad * 4 + calidadFx(); v.luz = luzAmbiente.contraste;
  v.i = 0; v.listo = v.obra = v.reposo = v.alumbra = false; v.completo = 0; v.t = est.t; v.capas.length = T.length;
  for (let i = 0; i < T.length; i++) v.capas[i] = T[i].directo ? null : v.capas[i] || nuevaCapa();
  return v;
}
// El navegador puede dejar lo dibujado en un lienzo aparte para cuando se copie por primera vez, que sería el primer
// tiro. Copiar un píxel (el de la esquina, vacío) lo obliga a pintarlo ahora.
function calentar(ctx, k) { if (k.w) ctx.drawImage(k.c, 0, 0, 1, 1, 0, 0, 1, 1); }
function ponerMatriz(dp, dyaw, dz, dy) {
  euler(GM, pose.pitch + dp, pose.yaw + dyaw, pose.roll);
  GO[0] = pose.x; GO[1] = pose.y + dy; GO[2] = pose.z + dz;
}
/** Recorre el retroceso que tendrá el arma y deja puesta la primera pose lejos de todas las fotos. false = no falta ninguna. */
const RAFAGA = { rifle: { tiros: 9, cada: 0.09 } };
function poseQueFalta(j, m, a) {
  const R = m.retro, K = m.resorte, kA = 1 - 0.4 * a, raf = RAFAGA[m.id] || { tiros: 1, cada: 1 };
  let rp = 0, vp = 0, rz = 0, vz = 0, ry = 0, vy = 0, sube = 0, h = 1 / 120;
  const n = Math.round((raf.tiros * raf.cada + 0.12) / h) , c = Math.round(raf.cada / h);
  for (let i = 0; i < (raf.tiros > 1 ? n : 18); i++) {
    if (i % c === 0 && i / c < raf.tiros) { vp += R.p * kA; vz -= R.z * kA; vy += R.y * kA; sube = Math.min(0.075, sube + (K.sube || 0) * kA); }
    vp += (-K.k * rp - K.c * vp) * h; rp += vp * h;
    vz += (-300 * rz - 24 * vz) * h; rz += vz * h;
    vy += (-280 * ry - 22 * vy) * h; ry += vy * h;
    if (i % 3) continue;
    ponerMatriz(rp + sube * (1 - a * 0.5), 0, rz, ry);
    let e = 1e9;
    for (let q = 0; q < BANCO.length && e > TOL_CAPA; q++) if (BANCO[q].listo && mismoAspecto(BANCO[q], m, j.esc)) e = Math.min(e, errorJuego(BANCO[q], TOL_CAPA));
    if (e > TOL_CAPA) { j.falta[0] = rp + sube * (1 - a * 0.5); j.falta[1] = rz; j.falta[2] = ry; return true; }
  }
  return false;
}
/** Con el arma quieta: hace una foto por cuadro hasta tener el juego de reposo con su foto de luz y los del retroceso. */
function prepararCapas(ctx, m, lente, a) {
  const esc = ctx.canvas ? ctx.canvas.width / cam.W : 0;
  if (!(esc > 0) || typeof document === 'undefined') return;
  let j = null, r = null;
  for (let i = 0; i < BANCO.length; i++) {
    const b = BANCO[i];
    if (b.obra || !mismoAspecto(b, m, esc)) continue;
    if (!b.listo) { j = b; break; }
    if (b.reposo && !r && errorJuego(b, TOL_CAPA) < TOL_CAPA * 0.35) r = b;
  }
  if (r) for (let i = 0; i < BANCO.length; i++) if (BANCO[i] === r || BANCO[i].de === r) BANCO[i].t = est.t;
  if (!j && r) {
    if (est.t < r.completo) return;
    r.completo = poseQueFalta(r, m, a) ? ((j = juegoNuevo(m, esc * 0.75, esc, 0.6)) ? 0 : est.t + 1) : 1e9; // sin sitio: en 1 s vuelve a mirar
    if (!j) { ponerMatriz(0, 0, 0, 0); return; }
    j.de = r; j.falta.set(r.falta);
  }
  if (!j) j = juegoNuevo(m, esc, esc, 0);
  const T = tramosDe(m);
  j.t = est.t;
  if (j.de) ponerMatriz(j.falta[0], 0, j.falta[1], j.falta[2]);
  while (j.i < T.length && T[j.i].directo) j.i++;
  if (j.i < T.length) { const t = T[j.i]; retratar(j.capas[j.i], m, t.desde, t.hasta, t.g, j.escF, lente && j.i === T.length - 1); calentar(ctx, j.capas[j.i]); j.i++; while (j.i < T.length && T[j.i].directo) j.i++; }
  else {
    retratarLuz(j, m, esc);
    calentar(ctx, j.luzC);
    j.listo = j.reposo = true;
  }
  if (j.de) { if (j.i >= T.length) j.listo = true; ponerMatriz(0, 0, 0, 0); }
}
/** Corre f; si el celular no da más lienzos, apaga las fotos por tramos y se dibuja como antes. */
function conFotos(f, ...a) {
  if (estadoCapas.apagar) return false;
  const luz = luzFlash;
  try { return f(...a); } catch (e) { estadoCapas.apagar = true; BANCO.length = 0; luzFlash = luz; soloLuz = false; return false; }
}
/** Dibuja el arma con las fotos por tramos. tol: error permitido; tiro: retrocede por un disparo. false = no se pudo. */
function dibujarCapas(ctx, m, tol, tiro, lente, rec, sinApoyo, rapido) {
  const esc = ctx.canvas ? ctx.canvas.width / cam.W : 0;
  if (!(esc > 0) || typeof document === 'undefined') return false;
  let j = null, e = 1e8, conLuz = null, eLuz = 1e9;
  for (let i = 0; i < BANCO.length; i++) {
    const b = BANCO[i];
    if (!b.listo || !mismoAspecto(b, m, esc, rec)) continue;
    if (b.alumbra) { const l = ajustar(b.luzC); if (l < eLuz || !conLuz) { conLuz = b; eLuz = l; } }
    const x = errorJuego(b, 1e8);
    if (x < e) { e = x; j = b; }
  }
  const luz = luzFlash, T = tramosDe(m, rec);
  luzFlash = 0; // la pone la foto de luz
  // Lejos de las fotos que hay (o recargando, con el arma ladeada y quieta): un juego más para esta pose. Se hace en obra,
  // un tramo por cuadro desde el último, y mientras tanto los que faltan se dibujan directo: ningún cuadro cuesta de más.
  if (rec ? !rapido && e > TOL_QUIETA * 2 : tiro && e > TOL_NUEVA && Math.abs(est.ads - est.adsPrev) <= 0.004) {
    let n = null;
    for (let i = 0; i < BANCO.length && !n; i++) if (BANCO[i].obra && mismoAspecto(BANCO[i], m, esc, rec)) n = BANCO[i];
    if (n && errorJuego(n, 1e8) > (rec ? TOL_CAPA : TOL_NUEVA)) { n.i = T.length; }
    // si nada de lo guardado sirve (subió a la mira sin soltar el gatillo), se cambia una sin esperar
    if (!n && (n = juegoNuevo(m, rec ? esc : esc * 0.75, esc, rec || e > TOL_TIRO ? 0.25 : 3, rec))) { n.obra = true; n.i = T.length; if (n === conLuz) conLuz = null; }
    if (n) {
      do n.i--; while (n.i > 0 && T[n.i].directo);
      const u = T[n.i];
      if (n.capas[n.i]) retratar(n.capas[n.i], m, u.desde, u.hasta, u.g, n.escF, lente && n.i === T.length - 1);
      if (n.i === 0) { n.listo = true; n.obra = false; n.de = rec ? null : conLuz; }
      j = n; e = 0;
    }
  } else if (j && luz > 0.02 && eLuz > TOL_TIRO && e <= TOL_NUEVA) { retratarLuz(j, m, esc); conLuz = j; eLuz = 0; } // en otro cuadro, para no cargar uno solo
  // subiendo a la mira en pleno retroceso manda el tope de la mira: con el del retroceso la pistola salía torcida un cuadro
  if (!j || e > (tiro && Math.abs(est.ads - est.adsPrev) <= 0.004 ? TOL_TIRO * escalaTol() : tol)) { luzFlash = luz; estadoCapas.directas++; estadoCapas.error = e; return false; }
  errorJuego(j, 1e9);
  j.t = est.t; estadoCapas.usadas++; estadoCapas.error = e;
  if (lente) fueraDeLente(ctx, m);
  for (let i = 0; i < T.length; i++) {
    if (lente && i === T.length - 1) ctx.restore(); // el último tramo trae el tubo, con su hueco ya recortado
    if (T[i].b && sinApoyo) continue;
    if (j.capas[i] && !(j.obra && i < j.i) && !(T[i].g === G_TAMBOR && tamborGira())) copiarCapa(ctx, j.capas[i]); // girando, su brillo cambia: directo
    else for (let q = T[i].desde; q < T[i].hasta; q++) dibujarPieza(ctx, m.partes[q]);
  }
  luzFlash = luz;
  if (luz > 0.02 && eLuz <= TOL_TIRO * 2) {
    conLuz.t = est.t;
    ajustar(conLuz.luzC);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, luz);
    copiarCapa(ctx, conLuz.luzC);
    ctx.restore();
  }
  return true;
}
function fueraDeLente(ctx, m) { // recorta la pantalla para que nada del arma tape lo que se ve por la lente
  ctx.save();
  if (!medirLente(m)) return;
  ctx.beginPath(); ctx.rect(0, 0, cam.W, cam.H); ctx.arc(TMP[2], TMP[3], aro.rf, 0, 6.2832); ctx.clip('evenodd');
}

// ================================================================ golpe cuerpo a cuerpo
// k 0..1 del golpe. Se echa atrás un instante, conecta en el momento "pega" y vuelve.
function curvaGolpe(tipo, k) {
  const g = GOLPES[tipo], p = g.pega / g.dur;
  const atras = joroba(k, 0, p * 0.45, p * 0.5, p * 0.8), dar = tramo(k, p * 0.5, p) * (1 - tramo(k, p + 0.14, 0.98));
  return [atras, dar];
}
function poseGolpe(tipo, k) {
  const [b, d] = curvaGolpe(tipo, k);
  if (tipo === 'cachazo') { // boca arriba y la cacha hacia el frente
    pose.pitch += 0.3 * b + 0.95 * d; pose.roll += -0.35 * d; pose.yaw += -0.3 * d;
    pose.x += 0.03 * b - 0.085 * d; pose.y += 0.03 * b + 0.075 * d; pose.z += -0.05 * b + 0.13 * d;
  } else if (tipo === 'culatazo') { // el arma cruza de lado y pega con la culata
    pose.yaw += 0.2 * b - 0.95 * d; pose.roll += -0.5 * d; pose.pitch += 0.35 * d;
    pose.x += 0.05 * b - 0.05 * d; pose.y += 0.02 * b + 0.05 * d; pose.z += -0.06 * b + 0.12 * d;
  } else if (tipo === 'puno') { // el arma se aparta y sale la izquierda
    pose.x += 0.03 * d; pose.y -= 0.02 * d; pose.z -= 0.03 * d; pose.yaw += 0.12 * d;
  } else { // patada: el cuerpo se echa atrás
    pose.y += -0.03 * b - 0.045 * d; pose.x += 0.045 * d; pose.z -= 0.03 * d; pose.pitch += 0.12 * d; pose.roll -= 0.15 * d;
  }
}
// La pierna y el puño no van pegados al arma: los dibuja armas/golpe-vista.js, que llega con el primer zombi.
export const capaGolpe = { dibujar: null, modelo: '' };
function dibujarGolpe(ctx, tipo, k) {
  if (!capaGolpe.dibujar) return;
  const [b, d] = curvaGolpe(tipo, k);
  if (b + d < 0.02) return;
  try { capaGolpe.dibujar(ctx, tipo, b, d, F, cam.W, cam.H); } catch (e) { apagar3d(); }
}

// Piezas de la mano izquierda durante la recarga (cargador, cartucho, cargador rápido).
const MANOS = {};
function piezasMano(id) {
  if (MANOS[id]) return MANOS[id];
  const P = [];
  if (id === 'pistola') {
    P.push(ext(rrect(0.0115, 0.017, 0.004, 0.004, 2), [0, 0.1, 0.034], [0, 0.0, -0.007], [1, 0, 0], M.pavon));
    P.push(...punoIzq(G_MANOI));
  } else if (id === 'rifle') {
    P.push(ext(rrect(0.0108, 0.031, 0.004, 0.004, 2), [0, 0.12, -0.02], [0, 0, 0], [1, 0, 0], M.pavon));
    P.push(...punoIzq(G_MANOI));
  } else if (id === 'escopeta') {
    P.push(...punoIzq(G_MANOI));
    P.push(tubo(0.004, 0.022, 0.0098, -0.02, 0.05, M.rojo, { n: 12 }));
    P.push(tubo(0.004, 0.022, 0.0104, -0.032, -0.02, M.laton, { n: 12 }));
  } else if (id === 'magnum') {
    const dec = [];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; dec.push(punto([Math.cos(a) * 0.0122, 0.0045 + Math.sin(a) * 0.0122, 0.051], [0, 0, 1], 0.0042, '#d4a54e', false)); }
    P.push(tubo(0, 0.0045, 0.019, 0.02, 0.05, M.negro, { n: 16, decals: dec }));
    P.push(...punoIzq(G_MANOI));
  }
  for (const p of P) p.g = G_MANOI;
  MANOS[id] = P;
  return P;
}

// Círculos de la lente trasera (cerca del ojo) y delantera en la pantalla. false = no se ve de frente.
const aro = { rr: 0, rf: 0 };
function medirLente(m) {
  const tm = m.tuboMira;
  const g = GR[0];
  xfn(g, 0, 0, -1);
  if (nv[2] > -0.2) return false;
  const ty = tm.y || 0;
  xf(g, 0, ty, tm.z0); const zr = pt[2]; proy(pt[0], pt[1], pt[2], TMP, 0);
  xf(g, 0, ty, tm.z1); const zf = pt[2]; proy(pt[0], pt[1], pt[2], TMP, 2);
  aro.rr = (tm.r / Math.max(0.02, zr)) * F;
  aro.rf = (tm.r / Math.max(0.02, zf)) * F * 0.96;
  return true;
}
// Interior oscuro del tubo con el hueco de la lente: se ve lo que hay detrás.
function dibujarLente(ctx, m, x0, y0) { // x0, y0: esquina de la foto en la que se dibuja
  if (!medirLente(m)) return;
  if (x0) { TMP[0] -= x0; TMP[1] -= y0; TMP[2] -= x0; TMP[3] -= y0; }
  const rr = aro.rr, rf = aro.rf;
  ctx.save();
  ctx.beginPath(); ctx.arc(TMP[0], TMP[1], rr, 0, 6.2832);
  ctx.clip();
  ctx.fillStyle = 'rgba(10,12,14,0.95)';
  ctx.fillRect(TMP[0] - rr, TMP[1] - rr, rr * 2, rr * 2);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath(); ctx.arc(TMP[2], TMP[3], rf, 0, 6.2832); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(90,180,210,0.10)';
  ctx.beginPath(); ctx.arc(TMP[2], TMP[3], rf, 0, 6.2832); ctx.fill();
  ctx.strokeStyle = 'rgba(200,240,255,0.22)'; ctx.lineWidth = Math.max(1, rf * 0.05);
  ctx.beginPath(); ctx.arc(TMP[2], TMP[3], rf * 0.8, 3.7, 4.5); ctx.stroke();
  ctx.restore();
}
function dibujarPuntoRojo(ctx, m) {
  if (!medirLente(m)) return;
  const rr = aro.rr, rf = aro.rf;
  xfn(GR[0], 0, 0, 1);
  const dx = CXs + (nv[0] / Math.max(0.05, nv[2])) * F, dy = CYs - (nv[1] / Math.max(0.05, nv[2])) * F;
  ctx.save();
  ctx.beginPath(); ctx.arc(TMP[0], TMP[1], rr, 0, 6.2832); ctx.clip();
  ctx.beginPath(); ctx.arc(TMP[2], TMP[3], rf, 0, 6.2832); ctx.clip();
  const pr = Math.max(2, F * 0.0024);
  ctx.globalCompositeOperation = 'lighter';
  if (m.mira === 'holo') { // retícula holográfica: anillo + punto
    ctx.strokeStyle = 'rgba(255,60,40,0.85)'; ctx.lineWidth = Math.max(1, pr * 0.5);
    ctx.beginPath(); ctx.arc(dx, dy, pr * 9, 0, 6.2832); ctx.stroke();
    for (let i = 0; i < 4; i++) { const an = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(dx + Math.cos(an) * pr * 9, dy + Math.sin(an) * pr * 9); ctx.lineTo(dx + Math.cos(an) * pr * 11.5, dy + Math.sin(an) * pr * 11.5); ctx.stroke(); }
  }
  ctx.fillStyle = 'rgba(255,40,30,0.3)';
  ctx.beginPath(); ctx.arc(dx, dy, pr * 2.6, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#ff3a2a';
  ctx.beginPath(); ctx.arc(dx, dy, pr, 0, 6.2832); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,210,0.9)';
  ctx.beginPath(); ctx.arc(dx, dy, pr * 0.45, 0, 6.2832); ctx.fill();
  ctx.restore();
}

// ================================================================ partículas de pantalla
// El casquillo sale volando en pantalla (cerca del arma) y a la vez cae al piso del mundo con física,
// donde rebota y suena al tocar (fisica-juego.js): el tintineo llega cuando de verdad toca el piso.
function expulsar(tipo, caer, i = 0) {
  const k = F / 0.42, T = conTiro();
  let x = puertoP.x, y = puertoP.y, ex = 0, ey = 1;
  if (caer) { // cada vaina del revólver sale por su hueco del tambor, hacia atrás
    const a = (i + 0.5) * Math.PI / 3, rx = Math.cos(a) * 0.0125, ry = -0.026 + Math.sin(a) * 0.0125, g = GR[G_TAMBOR];
    xf(g, rx, ry, 0.016); proy(pt[0], pt[1], pt[2], bp, 0); x = bp[0]; y = bp[1];
    xf(g, rx, ry, -0.03); proy(pt[0], pt[1], pt[2], bp, 0); ex = bp[0] - x; ey = bp[1] - y;
    const n = Math.hypot(ex, ey) || 1; ex /= n; ey /= n;
  }
  if (T) T.expulsar(tipo, caer, x, y, F, i, ex, ey);
  else if (caer) {
    const c = casquillo(tipo, x, y, k * 0.4, 1);
    c.vx = (ex * 0.3 + (i - 2.5) * 0.17) * F; c.vy = (ey * 0.3 + Math.random() * 0.2) * F; c.a = Math.atan2(ey, ex); c.va = (i - 2.5) * 2.5; c.t = -0.016 * ((i * 5) % 6);
  } else casquillo(tipo, x, y, k, 1);
  if (!FJ.casquillo(tipo, caer, T ? -1 : 1)) S.sfxCasquillo(tipo === 'esc' ? 'escopeta' : 'metal', caer ? 0.3 + Math.random() * 0.2 : undefined);
}
function dibujarCasquillos(ctx, dt) {
  const grav = F * 6.5;
  for (let i = 0; i < MAXC; i++) {
    const c = CAS[i];
    if (!c.vivo) continue;
    c.t += dt; if (c.t < 0) continue;
    c.vy += grav * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt;
    if (c.t > 1.2 || c.y > cam.H + 200) { c.vivo = false; continue; }
    const s = F / 0.62 * (1 + c.t * 0.5);
    const L = c.L * s, D = c.D * s;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.a);
    const esc = c.tipo === 'esc';
    ctx.fillStyle = esc ? '#9c241d' : '#c69540';
    ctx.fillRect(-L / 2, -D / 2, L * (esc ? 0.72 : 1), D);
    if (esc) { ctx.fillStyle = '#c9a050'; ctx.fillRect(L * 0.22, -D / 2, L * 0.28, D); }
    ctx.fillStyle = esc ? 'rgba(255,160,140,0.35)' : 'rgba(255,240,190,0.7)';
    ctx.fillRect(-L / 2, -D / 2 + D * 0.15, L * (esc ? 0.95 : 1), D * 0.18);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-L / 2, D / 2 - D * 0.25, L, D * 0.25);
    ctx.fillStyle = '#2a1a08';
    ctx.fillRect(-L / 2, -D * 0.35, Math.max(1, L * 0.05), D * 0.7);
    ctx.restore();
  }
}
function dibujarHumo(ctx, dt) {
  for (let i = 0; i < MAXH; i++) {
    const h = HUMO[i];
    if (!h.vivo) continue;
    h.t += dt;
    if (h.t > h.vida) { h.vivo = false; continue; }
    h.x += h.vx * dt; h.y += h.vy * dt; h.vx *= 0.97; h.r += dt * F * 0.03;
    const k = 1 - h.t / h.vida;
    ctx.fillStyle = 'rgb(170,170,165)';
    ctx.globalAlpha = 0.16 * k * k;
    ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = 0.1 * k;
    ctx.beginPath(); ctx.arc(h.x + h.r * 0.3, h.y - h.r * 0.2, h.r * 0.7, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
