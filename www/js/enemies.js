// Zombis: tipos, generación, movimiento, impacto y dibujo procedimental.
import { cam, proyectar, direccionPantalla, OJO } from './world.js';
import { wrap } from './aim.js';
import { sangre, impactoSuelo, marcaImpacto, danoDesde } from './fx.js';
import { haptico } from './fx-haptics.js';
import { sfxPisada } from './audio.js';
import { settings } from './settings.js';

// temblor de pantalla por las pisadas de los brutos (píxeles)
let temblor = 0;

export const TIPOS = {
  walker: { id: 'walker', hp: 60, vel: 1.35, alto: 1.78, ancho: 0.52, dano: 10, ataque: 1.2, puntos: 100, empujeRes: 1 },
  runner: { id: 'runner', hp: 40, vel: 3.3, alto: 1.62, ancho: 0.46, dano: 7, ataque: 0.85, puntos: 150, empujeRes: 0.8 },
  brute:  { id: 'brute',  hp: 220, vel: 0.85, alto: 2.3, ancho: 0.86, dano: 22, ataque: 1.6, puntos: 500, empujeRes: 0.3 },
};

const MAX = 40;
const pool = [];
export const enemigos = []; // activos (vivos o cayendo), ordenados lejos -> cerca al dibujar
for (let i = 0; i < MAX; i++) pool.push({});

const tmp = { x: 0, y: 0, d: 0, s: 0 };
const tmp2 = { x: 0, y: 0, d: 0, s: 0 };
const dir = { r: 0, u: 0, d: 0 };

export function limpiar() {
  while (enemigos.length) pool.push(enemigos.pop());
}

export function vivos() {
  let n = 0;
  for (let i = 0; i < enemigos.length; i++) if (!enemigos[i].muerto) n++;
  return n;
}

export function generar(tipo, yawCentro, rango, dMin, dMax) {
  const e = pool.pop();
  if (!e) return null;
  const T = TIPOS[tipo] || TIPOS.walker;
  e.T = T;
  e.a = wrap(yawCentro + (Math.random() * 2 - 1) * rango);
  e.d = dMin + Math.random() * (dMax - dMin);
  e.hp = T.hp;
  e.fase = Math.random() * 6.28;
  e.sw = Math.random() * 6.28;
  e.seed = Math.random();
  e.flash = 0;
  e.muerto = false;
  e.tm = 0;
  e.lado = Math.random() < 0.5 ? -1 : 1;
  e.atk = 0.4 + Math.random() * 0.5;
  e.lunge = 0;
  e.gem = 1 + Math.random() * 5;
  e.aturdido = 0;
  e.on = false;
  e.vis = false;
  e.ropa = (Math.random() * 3) | 0;
  e.tilt = (Math.random() - 0.5) * 0.35;
  e.pacifico = false;
  e.golpe = 0; e.golpeLado = 1; e.golpeCab = false; e.muerteCab = false;
  enemigos.push(e);
  return e;
}

// Actualiza movimiento. cb.atacar(e) cuando golpean; cb.gemido(e, pan, vol)
export function actualizar(dt, t, cb, pacificos) {
  temblor *= Math.exp(-dt * 9);
  for (let i = enemigos.length - 1; i >= 0; i--) {
    const e = enemigos[i];
    if (e.flash > 0) e.flash -= dt;
    if (e.muerto) {
      e.tm += dt;
      if (e.tm > 1.7) { enemigos.splice(i, 1); pool.push(e); }
      continue;
    }
    const T = e.T;
    let v = T.vel;
    if (e.golpe > 0) e.golpe -= dt;
    if (e.aturdido > 0) { e.aturdido -= dt; v *= 0.25; }
    const cojera = T.id === 'walker' ? (0.55 + 0.45 * Math.abs(Math.sin(e.fase * 0.5))) : 1;
    const s0 = Math.sin(e.fase);
    e.fase += dt * (T.id === 'runner' ? 9 : T.id === 'brute' ? 3.2 : 4.2);
    if (T.id === 'brute' && !e.pacifico && !pacificos && (s0 < 0) !== (Math.sin(e.fase) < 0) && e.d > 1.2) {
      // pisada del bruto: retumba más cuanto más cerca
      const k = Math.max(0, 1 - e.d / 16);
      if (k > 0) {
        temblor = Math.max(temblor, 7 * k);
        sfxPisada(Math.sin(wrap(e.a - cam.yaw)), 0.15 + 0.6 * k);
        if (k > 0.55) haptico('pisada');
      }
    }
    if (e.d > 1.15) {
      e.d -= v * cojera * dt;
      if (e.d < 1.15) e.d = 1.15;
      const lat = (T.id === 'runner' ? 1.2 : 0.45) * Math.sin(t * (T.id === 'runner' ? 1.7 : 0.8) + e.sw);
      e.a = wrap(e.a + (lat / Math.max(2, e.d)) * dt);
    } else if (!pacificos) {
      e.atk -= dt;
      if (e.atk <= 0) {
        e.atk = T.ataque;
        e.lunge = 0.35;
        danoDesde(e.a, T.id === 'brute' ? 1.25 : 1);
        haptico('golpe');
        cb.atacar(e);
      }
    }
    if (e.lunge > 0) e.lunge -= dt;
    e.gem -= dt;
    if (e.gem <= 0) {
      e.gem = 2.5 + Math.random() * 5;
      if (e.d < 24) cb.gemido(e, Math.sin(wrap(e.a - cam.yaw)), 0.45 * (1 - e.d / 26));
    }
  }
  // separación simple para que no se encimen
  for (let i = 0; i < enemigos.length; i++) {
    const a = enemigos[i];
    if (a.muerto) continue;
    for (let j = i + 1; j < enemigos.length; j++) {
      const b = enemigos[j];
      if (b.muerto) continue;
      if (Math.abs(a.d - b.d) > 0.9) continue;
      const da = wrap(a.a - b.a);
      const sep = (a.T.ancho + b.T.ancho) * 0.6 / Math.max(1.5, (a.d + b.d) * 0.5);
      if (Math.abs(da) < sep) {
        const push = (sep - Math.abs(da)) * 0.5 * (da >= 0 ? 1 : -1);
        a.a = wrap(a.a + push); b.a = wrap(b.a - push);
      }
    }
  }
}

function porProfundidad(a, b) { return b.prof - a.prof; }

const HR = 0.064;
function encorvado(T) { return T.id === 'runner' ? 0.16 : T.id === 'brute' ? 0.04 : 0.02; }
function cabezaLocalY(T, alto) { return -(alto * 0.81 + alto * HR * 1.25) + encorvado(T) * 1.5; }

// Calcula posiciones en pantalla y formas de impacto. Llamar tras ponerCamara.
export function maquetar() {
  const W = cam.W, H = cam.H;
  if (temblor > 0.2 && settings.sacudir) {
    cam.cx += (Math.random() - 0.5) * temblor;
    cam.cy += (Math.random() - 0.5) * temblor * 0.7;
  }
  for (let i = 0; i < enemigos.length; i++) {
    const e = enemigos[i];
    const T = e.T;
    const X = Math.sin(e.a) * e.d, Z = Math.cos(e.a) * e.d;
    e.wx = X; e.wz = Z;
    e.prof = X * cam.fx - OJO * cam.fy + Z * cam.fz;
    e.vis = false; e.on = false;
    if (!proyectar(X, -OJO, Z, tmp, 0.3)) continue;
    const alto = T.alto * (e.lunge > 0 ? 1.04 : 1);
    if (!proyectar(X, -OJO + alto * 0.93, Z, tmp2, 0.05)) continue;
    e.sx = tmp.x; e.sy = tmp.y; e.s = tmp.s;
    e.sv = (tmp.y - tmp2.y) / (alto * 0.93);
    if (e.lunge > 0) { e.s *= 1.06; }
    e.vis = true;
    // formas de impacto
    const hr = alto * HR;
    e.hx = e.sx + (e.tilt * 0.05) * e.s;
    e.hy = e.sy + cabezaLocalY(T, alto) * e.sv;
    e.hr = hr * 1.45 * e.s;
    const w = T.ancho * 0.6 * e.s;
    e.bx0 = e.sx - w; e.bx1 = e.sx + w;
    e.by0 = e.sy - alto * 0.8 * e.sv; e.by1 = e.sy;
    e.on = e.bx1 > 0 && e.bx0 < W && e.sy > 0 && e.hy - e.hr < H;
  }
  enemigos.sort(porProfundidad);
}

// Disparo en coordenadas de pantalla. Devuelve número de impactos.
// cb.impacto(e, cabeza, muerto, dano)
export function disparo(px, py, perfora, dano, empuje, cb) {
  let hits = 0;
  for (let i = enemigos.length - 1; i >= 0 && hits < perfora; i--) { // cerca -> lejos
    const e = enemigos[i];
    if (e.muerto || !e.vis || e.pacifico) continue;
    const dx = px - e.hx, dy = py - e.hy;
    const cabeza = dx * dx + dy * dy <= e.hr * e.hr;
    const cuerpo = !cabeza && px >= e.bx0 && px <= e.bx1 && py >= e.by0 && py <= e.by1;
    if (!cabeza && !cuerpo) continue;
    hits++;
    const d = dano * (cabeza ? 2.2 : 1);
    e.hp -= d;
    e.flash = 0.07;
    e.d = Math.min(30, e.d + empuje * e.T.empujeRes);
    e.aturdido = Math.max(e.aturdido, 0.12 * e.T.empujeRes + (cabeza ? 0.1 : 0));
    e.golpe = 0.22; e.golpeCab = cabeza;
    e.golpeLado = px < e.sx ? 1 : -1;
    const hy = cabeza ? -OJO + e.T.alto * 0.88 : -OJO + e.T.alto * (0.45 + Math.random() * 0.3);
    const k = (e.d - 0.25) / e.d;
    sangre(e.wx * k, hy, e.wz * k, cabeza ? 16 : 8, e.wx / e.d, e.wz / e.d, cabeza);
    let murio = false;
    if (e.hp <= 0) { e.muerto = true; e.tm = 0; murio = true; e.muerteCab = cabeza; e.lado = e.golpeLado; }
    marcaImpacto(cabeza, murio);
    if (cabeza) haptico('cabeza'); else if (murio) haptico('baja');
    cb.impacto(e, cabeza, murio, d);
  }
  if (hits === 0) fallo(px, py);
  return hits;
}

// Bala perdida: polvo y chispas donde el rayo toca el suelo.
function fallo(px, py) {
  const a = (px - cam.cx) / cam.focal, b = -(py - cam.cy) / cam.focal;
  const dx = cam.fx + cam.rx * a + cam.ux * b;
  const dy = cam.fy + cam.uy * b;
  const dz = cam.fz + cam.rz * a + cam.uz * b;
  if (dy > -0.01) return;
  const t = OJO / -dy;
  if (t > 40) return;
  impactoSuelo(dx * t, -OJO, dz * t);
}

// ---------------------------------------------------------------- dibujo
const FOG = [12, 16, 18];
function mezcla(c, f) {
  return `rgb(${Math.round(c[0] + (FOG[0] - c[0]) * f)},${Math.round(c[1] + (FOG[1] - c[1]) * f)},${Math.round(c[2] + (FOG[2] - c[2]) * f)})`;
}
const BASE = {
  piel: [128, 140, 112], pielL: [168, 176, 146], pielD: [52, 62, 48],
  ropa: [[112, 108, 98], [96, 46, 40], [46, 56, 74]],
  ropaD: [[44, 42, 38], [40, 18, 16], [18, 22, 32]],
  pant: [46, 48, 54], pantD: [22, 22, 26],
  sangre: [92, 8, 10], boca: [16, 4, 4], cuenca: [6, 6, 5], diente: [176, 166, 132], pelo: [22, 20, 18],
  ojo: [236, 226, 150],
};
const NB = 6;
const PALS = [];
for (let b = 0; b <= NB; b++) {
  const f = b === NB ? 0 : (b / (NB - 1)) * 0.72;
  const flash = b === NB;
  const m = (c) => flash ? 'rgb(255,250,245)' : mezcla(c, f);
  PALS.push({
    flash,
    piel: m(BASE.piel), pielL: m(BASE.pielL), pielD: flash ? 'rgb(235,225,220)' : mezcla(BASE.pielD, f),
    ropa: BASE.ropa.map(m), ropaD: BASE.ropaD.map(c => flash ? 'rgb(230,225,220)' : mezcla(c, f)),
    pant: m(BASE.pant), pantD: flash ? 'rgb(225,220,215)' : mezcla(BASE.pantD, f),
    sangre: flash ? 'rgb(255,200,200)' : mezcla(BASE.sangre, f * 0.6),
    boca: mezcla(BASE.boca, f * 0.3), cuenca: mezcla(BASE.cuenca, f * 0.25),
    diente: m(BASE.diente), pelo: mezcla(BASE.pelo, f * 0.5),
    ojo: BASE.ojo, ojoAlpha: 1 - f * 0.4,
    grad: null,
  });
}

function gradientes(ctx, pal, T) {
  if (!pal.grad) pal.grad = {};
  let g = pal.grad[T.id];
  if (g) return g;
  const hr = T.alto * HR;
  const head = ctx.createRadialGradient(-hr * 0.3, -hr * 0.5, hr * 0.1, 0, hr * 0.1, hr * 1.3);
  head.addColorStop(0, pal.pielL); head.addColorStop(0.55, pal.piel); head.addColorStop(1, pal.pielD);
  const w = T.ancho / 2;
  const torso = [];
  for (let k = 0; k < 3; k++) {
    const lg = ctx.createLinearGradient(-w, 0, w, 0);
    lg.addColorStop(0, pal.ropa[k]); lg.addColorStop(0.45, pal.ropa[k]); lg.addColorStop(1, pal.ropaD[k]);
    torso.push(lg);
  }
  const piel = ctx.createLinearGradient(-w * 1.2, 0, w * 1.2, 0);
  piel.addColorStop(0, pal.pielL); piel.addColorStop(0.5, pal.piel); piel.addColorStop(1, pal.pielD);
  const sockets = [];
  for (let k = -1; k <= 1; k += 2) {
    const rg = ctx.createRadialGradient(k * hr * 0.33, -hr * 0.04, hr * 0.02, k * hr * 0.33, -hr * 0.04, hr * 0.32);
    rg.addColorStop(0, 'rgba(3,2,2,1)'); rg.addColorStop(0.55, 'rgba(6,4,4,0.92)'); rg.addColorStop(1, 'rgba(10,8,6,0)');
    sockets.push(rg);
  }
  const H = T.alto;
  const sombraV = ctx.createLinearGradient(0, -H * 0.8, 0, -H * 0.45);
  sombraV.addColorStop(0, 'rgba(0,0,0,0)'); sombraV.addColorStop(1, 'rgba(0,0,0,0.4)');
  g = { head, torso, piel, sockets, sombraV };
  pal.grad[T.id] = g;
  return g;
}

function hash(s, k) { const x = Math.sin(s * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }

export function dibujar(ctx) {
  for (let i = 0; i < enemigos.length; i++) {
    const e = enemigos[i];
    if (!e.vis) continue;
    dibujarUno(ctx, e);
  }
}

function dibujarUno(ctx, e) {
  const T = e.T;
  const bucket = e.flash > 0 ? NB : Math.max(0, Math.min(NB - 1, ((e.d - 4) / 4.5) | 0));
  const pal = PALS[bucket];
  const g = gradientes(ctx, pal, T);
  let alpha = e.d > 12 ? Math.max(0.55, 1 - (e.d - 12) / 30) : 1;
  let sv = e.sv;
  let rot = 0;
  let dy = 0;
  if (e.muerto) {
    // cae: se dobla, gira hacia un lado, rebota un poco y se desvanece
    const dur = e.muerteCab ? 0.55 : 0.75;
    const k = Math.min(1, e.tm / dur);
    const rebote = k >= 1 ? Math.max(0, Math.sin(Math.min(1, (e.tm - dur) / 0.22) * Math.PI)) * 0.06 : 0;
    sv *= Math.max(0.12, Math.cos(k * k * 1.45)) + rebote;
    rot = e.lado * (k * k) * 0.55;
    if (e.tm < 0.12) dy = -Math.sin(e.tm / 0.12 * Math.PI) * 0.04 * e.s;
    if (e.tm > 1.0) alpha *= Math.max(0, 1 - (e.tm - 1.0) / 0.7);
  } else if (e.golpe > 0) {
    // tambaleo al recibir un disparo
    const k = e.golpe / 0.22;
    const q = Math.sin((1 - k) * Math.PI) * k;
    rot = e.golpeLado * q * (e.golpeCab ? 0.16 : 0.1);
    sv *= 1 - q * 0.04;
    dy = -q * 0.05 * e.s;
  }
  if (alpha <= 0.01) return;
  // sombra en el piso (espacio de pantalla)
  const rx = T.ancho * 0.85 * e.s;
  const ry = rx * Math.max(0.08, Math.min(0.5, OJO / e.d * 0.4));
  ctx.globalAlpha = 0.38 * alpha;
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(e.sx, e.sy, rx, ry, 0, 0, 6.2832); ctx.fill();
  ctx.globalAlpha = alpha;

  ctx.save();
  ctx.translate(e.sx, e.sy + dy);
  if (rot) ctx.rotate(rot);
  ctx.scale(e.s, sv);

  const H = T.alto, w = T.ancho / 2, ph = e.fase;
  const bob = Math.abs(Math.sin(ph)) * 0.03 * (T.id === 'runner' ? 2 : 1);
  const hipY = -H * 0.52 - bob;
  const enc = encorvado(T);
  const shY = -H * 0.81 - bob + enc * 0.5;
  const sway = Math.sin(ph * 0.5) * 0.03;

  // piernas
  for (let s = -1; s <= 1; s += 2) {
    const p = ph + (s > 0 ? Math.PI : 0);
    let lift = Math.max(0, Math.sin(p)) * (T.id === 'runner' ? 0.2 : 0.11);
    if (T.id === 'walker' && s > 0) lift *= 0.25; // cojea
    const hx = s * w * 0.34 + sway, fx = s * w * 0.42;
    const ky = (hipY + (-lift)) * 0.5, kx = s * w * (0.44 + lift);
    const tw = T.id === 'brute' ? 0.1 : 0.07;
    ctx.fillStyle = s < 0 ? pal.pant : pal.pantD;
    ctx.beginPath();
    ctx.moveTo(hx - tw, hipY); ctx.lineTo(hx + tw, hipY);
    ctx.lineTo(kx + tw * 0.85, ky); ctx.lineTo(fx + tw * 0.7, -lift - 0.04);
    ctx.lineTo(fx - tw * 0.7, -lift - 0.04); ctx.lineTo(kx - tw * 0.85, ky);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.cuenca;
    ctx.beginPath(); ctx.ellipse(fx, -lift - 0.03, tw * 1.05, 0.045, 0, 0, 6.2832); ctx.fill();
  }

  // cadera / pantalón
  ctx.fillStyle = pal.pant;
  ctx.fillRect(-w * 0.72 + sway, hipY - 0.06, w * 1.44, 0.14);

  // torso con ropa rasgada
  const k = T.id === 'brute' ? 0 : e.ropa;
  ctx.fillStyle = g.torso[k];
  ctx.beginPath();
  ctx.moveTo(-w, shY + 0.07);
  ctx.quadraticCurveTo(-w, shY - 0.03, -w * 0.55, shY - 0.04);
  ctx.lineTo(w * 0.55, shY - 0.04);
  ctx.quadraticCurveTo(w, shY - 0.03, w, shY + 0.07);
  ctx.lineTo(w * 0.8 + sway, hipY + 0.02);
  const dientes = 7;
  for (let j = 0; j <= dientes; j++) {
    const x = w * 0.8 - (j / dientes) * w * 1.6 + sway;
    const y = hipY + 0.04 + (j % 2 ? 0.07 + hash(e.seed, j) * 0.08 : 0);
    ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = g.sombraV; ctx.fill();

  // rasgaduras con piel y heridas
  for (let j = 0; j < 2; j++) {
    const tx = (hash(e.seed, j + 10) - 0.5) * w * 1.1;
    const ty = shY + 0.12 + hash(e.seed, j + 20) * (hipY - shY - 0.2);
    const tw = 0.05 + hash(e.seed, j + 30) * 0.05;
    ctx.fillStyle = pal.pielD;
    ctx.beginPath(); ctx.ellipse(tx, ty, tw, tw * 0.6, 0.4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = pal.sangre;
    ctx.beginPath(); ctx.ellipse(tx + 0.01, ty + 0.01, tw * 0.5, tw * 0.3, 0.4, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = alpha * 0.85;
  ctx.fillStyle = pal.sangre;
  ctx.beginPath();
  ctx.ellipse(-w * 0.2 + hash(e.seed, 5) * w * 0.4, shY + 0.1, 0.09, 0.14, 0.2, 0, 6.2832);
  ctx.fill();
  ctx.globalAlpha = alpha;

  // cuello
  ctx.fillStyle = pal.pielD;
  const hr = H * HR;
  const headY = cabezaLocalY(T, H) - bob;
  ctx.fillRect(-hr * 0.42, headY + hr * 0.4, hr * 0.84, shY - headY - hr * 0.3);

  // brazos
  dibujarBrazos(ctx, e, T, pal, g, w, shY, hipY, ph);

  // cabeza
  ctx.save();
  ctx.translate(e.tilt * 0.05, headY);
  ctx.rotate(e.tilt + Math.sin(ph * 0.7) * 0.06 + (!e.muerto && e.golpe > 0 && e.golpeCab ? e.golpeLado * 0.5 * (e.golpe / 0.22) : 0) + (e.muerto && e.muerteCab ? e.lado * Math.min(1, e.tm * 3) * 0.6 : 0));
  dibujarCabeza(ctx, e, T, pal, g, hr, ph, alpha);
  ctx.restore();

  ctx.restore();
  ctx.globalAlpha = 1;
}

function dibujarBrazos(ctx, e, T, pal, g, w, shY, hipY, ph) {
  for (let s = -1; s <= 1; s += 2) {
    const sx = s * w * 0.86, sy = shY + 0.05;
    let ex, ey, hx, hy, gr, mano, dedo;
    if (T.id === 'brute') {
      ex = s * w * 1.12; ey = shY + 0.36;
      hx = s * w * 1.08; hy = hipY + 0.14 + Math.sin(ph + (s > 0 ? 3 : 0)) * 0.05;
      gr = 0.11; mano = 0.085; dedo = 0.06;
    } else if (T.id === 'runner') {
      const sw = Math.sin(ph + (s > 0 ? Math.PI : 0));
      ex = s * w * 1.08; ey = shY + 0.24;
      hx = s * w * (0.95 + sw * 0.12); hy = hipY - 0.04 + sw * 0.16;
      gr = 0.055; mano = 0.045; dedo = 0.08;
    } else {
      const rb = Math.sin(ph * 0.6 + (s > 0 ? 1.5 : 0)) * 0.04;
      ex = s * w * 1.04; ey = shY + 0.27;
      hx = s * w * 0.56; hy = shY + 0.19 + rb;
      if (e.lunge > 0) { hy -= 0.07; hx *= 0.85; }
      gr = 0.06; mano = 0.046; dedo = 0.1;
    }
    // brazo (manga rasgada)
    ctx.fillStyle = T.id === 'brute' ? pal.pielD : pal.ropaD[e.ropa];
    ctx.beginPath();
    ctx.moveTo(sx - gr, sy - 0.03); ctx.lineTo(sx + gr, sy - 0.03);
    ctx.lineTo(ex + gr * 0.8, ey + 0.02); ctx.lineTo(ex - gr * 0.8, ey + 0.03);
    ctx.closePath(); ctx.fill();
    // antebrazo hacia adelante
    ctx.fillStyle = s < 0 ? pal.piel : pal.pielD;
    ctx.beginPath();
    ctx.moveTo(ex - gr * 0.75, ey); ctx.lineTo(ex + gr * 0.75, ey);
    ctx.lineTo(hx + gr * 0.55, hy); ctx.lineTo(hx - gr * 0.55, hy);
    ctx.closePath(); ctx.fill();
    // mano huesuda con dedos largos en garra
    ctx.fillStyle = pal.piel;
    ctx.beginPath(); ctx.ellipse(hx, hy + mano * 0.2, mano * 0.95, mano, 0, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = pal.piel;
    ctx.lineWidth = mano * 0.34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let f = 0; f < 4; f++) {
      const fx = hx + (f - 1.5) * mano * 0.55;
      const abre = (f - 1.5) * 0.25 * s;
      ctx.moveTo(fx, hy + mano * 0.6);
      ctx.quadraticCurveTo(fx + abre * dedo, hy + mano * 0.6 + dedo * 0.7, fx + abre * dedo * 1.6 - s * dedo * 0.15, hy + mano * 0.6 + dedo);
    }
    ctx.stroke();
    // uñas oscuras
    ctx.fillStyle = pal.cuenca;
    for (let f = 0; f < 4; f++) {
      const fx = hx + (f - 1.5) * mano * 0.55;
      const abre = (f - 1.5) * 0.25 * s;
      ctx.fillRect(fx + abre * dedo * 1.6 - s * dedo * 0.15 - mano * 0.12, hy + mano * 0.6 + dedo - mano * 0.05, mano * 0.24, mano * 0.22);
    }
  }
}

function dibujarCabeza(ctx, e, T, pal, g, r, ph, alpha) {
  const abre = 0.45 + 0.55 * Math.abs(Math.sin(ph * 0.45 + e.seed * 5)) + (e.lunge > 0 ? 0.6 : 0);
  if (T.id === 'runner') { // capucha
    ctx.fillStyle = pal.ropaD[e.ropa];
    ctx.beginPath(); ctx.ellipse(0, r * 0.15, r * 1.2, r * 1.42, 0, 0, 6.2832); ctx.fill();
  }
  // mandíbula colgante
  ctx.fillStyle = pal.pielD;
  ctx.beginPath();
  ctx.moveTo(-r * 0.66, r * 0.2);
  ctx.quadraticCurveTo(-r * 0.55, r * (1.0 + abre * 0.4), 0, r * (1.1 + abre * 0.45));
  ctx.quadraticCurveTo(r * 0.55, r * (1.0 + abre * 0.4), r * 0.66, r * 0.2);
  ctx.closePath(); ctx.fill();
  // cráneo alargado
  ctx.fillStyle = g.head;
  ctx.beginPath(); ctx.ellipse(0, -r * 0.05, r * 0.8, r * 1.08, 0, 0, 6.2832); ctx.fill();
  // mejillas hundidas
  ctx.globalAlpha = alpha * 0.35;
  ctx.fillStyle = pal.cuenca;
  ctx.beginPath();
  ctx.ellipse(-r * 0.5, r * 0.35, r * 0.17, r * 0.32, 0.25, 0, 6.2832);
  ctx.ellipse(r * 0.5, r * 0.35, r * 0.17, r * 0.32, -0.25, 0, 6.2832);
  ctx.fill();
  // venas / manchas
  ctx.globalAlpha = alpha * 0.45;
  ctx.strokeStyle = pal.pielD; ctx.lineWidth = r * 0.04;
  ctx.beginPath();
  ctx.moveTo(-r * 0.65, -r * 0.55); ctx.lineTo(-r * 0.45, -r * 0.35); ctx.lineTo(-r * 0.5, -r * 0.15);
  ctx.moveTo(r * 0.3, -r * 0.85); ctx.lineTo(r * 0.42, -r * 0.6);
  ctx.stroke();
  ctx.globalAlpha = alpha;
  // pelo ralo / cicatriz
  if (T.id === 'walker' && e.seed > 0.3) {
    ctx.fillStyle = pal.pelo;
    ctx.beginPath();
    ctx.moveTo(-r * 0.82, -r * 0.25);
    ctx.quadraticCurveTo(-r * 0.75, -r * 1.2, r * 0.15, -r * 1.14);
    ctx.quadraticCurveTo(r * 0.7, -r * 1.05, r * 0.8, -r * 0.45);
    for (let j = 0; j < 6; j++) {
      const x = r * 0.8 - (j / 5) * r * 1.6;
      ctx.lineTo(x, -r * (0.55 + hash(e.seed, j + 40) * 0.35));
    }
    ctx.closePath(); ctx.fill();
  } else if (T.id === 'brute') {
    ctx.strokeStyle = pal.sangre; ctx.lineWidth = r * 0.06;
    ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.75); ctx.lineTo(r * 0.15, -r * 0.25); ctx.stroke();
  }
  // cuencas profundas
  ctx.fillStyle = g.sockets[0];
  ctx.beginPath(); ctx.ellipse(-r * 0.33, -r * 0.04, r * 0.3, r * 0.26, 0.15, 0, 6.2832); ctx.fill();
  ctx.fillStyle = g.sockets[1];
  ctx.beginPath(); ctx.ellipse(r * 0.33, -r * 0.04, r * 0.3, r * 0.26, -0.15, 0, 6.2832); ctx.fill();
  // ojos: brillo tenue, uno lechoso
  const ojo = pal.flash ? '#fff' : 'rgb(222,228,186)';
  ctx.fillStyle = ojo;
  ctx.globalAlpha = alpha * 0.16 * pal.ojoAlpha;
  ctx.beginPath(); ctx.arc(-r * 0.31, -r * 0.02, r * 0.12, 0, 6.2832); ctx.arc(r * 0.31, -r * 0.02, r * 0.12, 0, 6.2832); ctx.fill();
  ctx.globalAlpha = alpha * pal.ojoAlpha;
  ctx.beginPath(); ctx.arc(-r * 0.31, -r * 0.02, r * 0.045, 0, 6.2832); ctx.fill();
  if (e.seed < 0.6) { ctx.beginPath(); ctx.arc(r * 0.31, -r * 0.02, r * 0.045, 0, 6.2832); ctx.fill(); }
  else { ctx.globalAlpha = alpha * 0.55; ctx.beginPath(); ctx.arc(r * 0.31, -r * 0.02, r * 0.09, 0, 6.2832); ctx.fill(); }
  ctx.globalAlpha = alpha;
  // nariz hundida
  ctx.fillStyle = pal.cuenca;
  ctx.beginPath();
  ctx.moveTo(-r * 0.08, r * 0.3); ctx.lineTo(0, r * 0.18); ctx.lineTo(r * 0.08, r * 0.3); ctx.closePath(); ctx.fill();
  // boca irregular
  const my = r * (0.62 + abre * 0.15), mh = r * (0.13 + abre * 0.22), mw = r * 0.36;
  ctx.fillStyle = pal.boca;
  ctx.beginPath();
  for (let j = 0; j < 10; j++) {
    const a = (j / 10) * 6.2832;
    const k = 0.82 + hash(e.seed, j + 80) * 0.3;
    const x = Math.cos(a) * mw * k, y = my + Math.sin(a) * mh * k;
    if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.diente;
  for (let j = 0; j < 6; j++) {
    if (hash(e.seed, j + 60) < 0.3) continue;
    const x = -mw * 0.75 + j * mw * 0.29;
    ctx.fillRect(x, my - mh * 0.95, mw * 0.17, mh * (0.3 + hash(e.seed, j + 70) * 0.25));
    if (hash(e.seed, j + 90) > 0.5) ctx.fillRect(x + mw * 0.05, my + mh * 0.6, mw * 0.14, mh * 0.3);
  }
  // sangre en la barbilla
  ctx.fillStyle = pal.sangre;
  ctx.fillRect(r * 0.06, my + mh * 0.6, r * 0.07, r * (0.3 + abre * 0.25));
  ctx.fillRect(-r * 0.2, my + mh * 0.7, r * 0.05, r * 0.18);
  ctx.globalAlpha = alpha * 0.8;
  ctx.beginPath(); ctx.ellipse(r * 0.5, r * 0.22, r * 0.14, r * 0.1, 0.5, 0, 6.2832); ctx.fill();
  ctx.globalAlpha = alpha;
}

// Indicadores rojos en el borde para zombis fuera de cuadro.
export function indicadores(ctx) {
  const W = cam.W, H = cam.H, m = 46;
  ctx.lineJoin = 'round';
  for (let i = 0; i < enemigos.length; i++) {
    const e = enemigos[i];
    if (e.muerto || e.on || e.pacifico) continue;
    direccionPantalla(e.wx, -0.6, e.wz, dir);
    let vx = dir.r, vy = -dir.u;
    if (dir.d < 0.3) {
      vx = vx >= 0 ? Math.max(1, Math.abs(vx)) : -Math.max(1, Math.abs(vx));
      vy = 0.35;
    }
    const len = Math.hypot(vx, vy) || 1;
    vx /= len; vy /= len;
    const t = Math.min((W / 2 - m) / (Math.abs(vx) || 1e-6), (H / 2 - m) / (Math.abs(vy) || 1e-6));
    const px = W / 2 + vx * t, py = H / 2 + vy * t;
    const cerca = Math.max(0, Math.min(1, 1.25 - e.d / 20));
    const sz = 14 + cerca * 14;
    ctx.globalAlpha = 0.25 + cerca * 0.75;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(vy, vx));
    ctx.fillStyle = e.d < 3 ? '#ff2a2a' : '#d4202a';
    ctx.beginPath();
    ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.5, -sz * 0.8); ctx.lineTo(-sz * 0.15, 0); ctx.lineTo(-sz * 0.5, sz * 0.8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
