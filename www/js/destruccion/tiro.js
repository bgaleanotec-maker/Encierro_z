// Cómo se siente disparar: fogonazo grande, golpe del arma hacia atrás, humo que se queda en el cañón, casquillos
// que cruzan la vista y recarga de cerca con el fondo desenfocado. gun.js lo llama por capaTiro; sin esto (mientras
// se descarga o si falla) el arma se dibuja como siempre.
//
// Nada de aquí mueve el mundo: el golpe es solo del arma (contra el mareo). Los destellos grandes siguen pasando por
// armas/destello.js, nunca más de 3 por segundo; los tiros de en medio muestran una llama chica.
import { cam } from '../world.js';
import { settings } from '../settings.js';
import { calidad } from '../armas/calidad.js';
import * as Arte from './arte.js';

// Multiplica el retroceso de gun.js: p cabeceo, z hacia atrás, y salto, r ladeo, lado; corta: cuánto más rápido vuelve
export const GOLPE = {
  pistola: { p: 1.35, z: 2.0, y: 1.6, r: 1.5, lado: 1.4 },
  rifle: { p: 1.5, z: 2.6, y: 2.2, r: 2.2, lado: 1.5 },
  escopeta: { p: 1.25, z: 1.55, y: 1.5, r: 1.3, lado: 1.2 },
  magnum: { p: 1.12, z: 1.6, y: 1.4, r: 1.3, lado: 1.2 },
};
// Fogonazo: largo de la llama de lado y ancho de la de frente, en veces el tamaño de siempre
const LLAMA = { pistola: [8.4, 6.6], rifle: [9.6, 7.8], escopeta: [7.2, 6.4], magnum: [6.8, 6.2] };
const DURA = 0.052;
const NUBES = 14, CASCOS = 14;
const nubes = [], cascos = [];
for (let i = 0; i < NUBES; i++) nubes.push({ t: 9, vida: 1, x: 0, y: 0, vx: 0, vy: 0, r: 1, va: 0, a: 0, n: 0, op: 0 });
for (let i = 0; i < CASCOS; i++) cascos.push({ t: 9, x: 0, y: 0, vx: 0, vy: 0, va: 0, a: 0, giro: 0, vg: 0, s: 1, vs: 0, caer: false, tipo: 'casr' });
let ni = 0, ci = 0, bruma = 0, brumaT = 0, brumaX = 0, brumaY = 0;
const llama = { t: 9, grande: false, a: 0, b: 0, rot: 0, id: 'pistola' };

export function reiniciar() { for (const n of nubes) n.t = 9; for (const c of cascos) c.t = 9; bruma = 0; llama.t = 9; borron.k = 0; }
export const listo = () => Arte.listo();
const az = (a, b) => a + Math.random() * (b - a);

function nube(x, y, r, vx, vy, op, vida) {
  const n = nubes[ni]; ni = (ni + 1) % [5, 9, NUBES][calidad()];
  n.t = 0; n.vida = vida; n.x = x; n.y = y; n.r = r; n.vx = vx; n.vy = vy; n.a = Math.random() * 6.28; n.va = az(-0.7, 0.7); n.n = (Math.random() * 4) | 0; n.op = op;
}

// El humo no tapa a quien se está apuntando: una nube nace entera en la boca del cañón y, en una décima de segundo, se aclara lo que
// cubre la mira y se corre hacia su lado. 0 = encima de la mira, 1 = lejos.
const libre = (x, y, r, F) => { const k = (Math.hypot(x - cam.W / 2, y - cam.H / 2) - r * 0.85) / (F * 0.16); return k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k); };

/** Un tiro. o: { id, F, x, y, dx, dy (hacia dónde apunta el cañón en pantalla), flash, a (0..1 en la mira), grande, sil } */
export function disparo(o) {
  const l = Math.hypot(o.dx, o.dy) || 1, ux = o.dx / l, uy = o.dy / l, B = o.F * 0.05 * o.flash, fuerte = o.id === 'escopeta' || o.id === 'magnum';
  if (!o.sil) {
    llama.t = 0; llama.grande = o.grande; llama.id = o.id; llama.rot = (Math.random() - 0.5) * 0.9;
    llama.a = (llama.a + 1 + ((Math.random() * 3) | 0)) % 4; llama.b = (llama.b + 1 + ((Math.random() * 3) | 0)) % 4;
    bruma = Math.min(1, bruma + (fuerte ? 0.34 : o.id === 'rifle' ? 0.085 : 0.13)); brumaX += (o.x - brumaX) * (bruma < 0.2 ? 1 : 0.2); brumaY += (o.y - brumaY) * (bruma < 0.2 ? 1 : 0.2);
  }
  // chorro de gas hacia adelante y dos bocanadas a los lados del cañón
  const n = calidad() === 0 ? 1 : fuerte ? 4 : 2;
  for (let i = 0; i < n; i++) {
    const v = B * az(3, 8), lado = (i % 2 ? 1 : -1) * B * az(0.4, 2.2);
    nube(o.x + ux * B * i * 0.5, o.y + uy * B * i * 0.5, B * az(0.5, 0.8) * (o.sil ? 0.5 : 1), ux * v - uy * lado, uy * v + ux * lado - B * 0.8, (o.sil ? 0.16 : fuerte ? 0.42 : 0.26), az(0.6, fuerte ? 1.7 : 1.15));
  }
}

/** Hilo de humo del cañón caliente. */
export function vaho(x, y, F) { nube(x, y, F * 0.014, F * az(-0.03, 0.03), -F * 0.12, 0.3, az(1.0, 1.7)); }

/** Detrás del arma: la bruma que queda tras la ráfaga, el humo y la llama. */
export function detras(ctx, dt, F) {
  const q = calidad();
  bruma *= Math.exp(-dt * 0.55); if (bruma < 0.02) bruma = 0;
  if (bruma > 0.28 && q > 0) { // aire cargado: dos nubes muy grandes y suaves, una a cada lado de la mira, que suben despacio
    brumaT += dt; const k = Math.min(1, (bruma - 0.28) / 0.5), R = F * 0.62, y = Math.max(brumaY, cam.H / 2 + R * 0.10);
    for (let i = 0; i < (q > 1 ? 2 : 1); i++) {
      const lado = i === (brumaX < cam.W / 2 ? 1 : 0) ? 1 : -1; // con calidad media hay una sola: la del lado del arma
      ctx.globalAlpha = 0.30 * k; const w = R * (1.3 + 0.2 * i);
      ctx.save(); ctx.translate(cam.W / 2 + lado * R * (0.60 + 0.05 * Math.sin(brumaT * 0.5 + i * 2)), y - R * 0.1 * i - Math.sin(brumaT * 0.3 + i) * R * 0.06); ctx.rotate(brumaT * (i ? -0.05 : 0.04) + i * 2);
      Arte.pieza(ctx, i ? 'nube2' : 'nube0', w, w); ctx.restore();
    }
  }
  for (let i = 0; i < NUBES; i++) {
    const n = nubes[i]; if (n.t >= n.vida) continue;
    n.t += dt; const k = n.t / n.vida; if (k >= 1) continue;
    const fr = Math.exp(-dt * 5.5); n.vx *= fr; n.vy = n.vy * fr - F * 0.10 * dt; n.x += n.vx * dt; n.y += n.vy * dt - F * 0.035 * dt; n.a += n.va * dt; n.r += F * (0.30 * Math.exp(-n.t * 7) + 0.045) * dt;
    const tapa = (1 - libre(n.x, n.y, n.r, F)) * Math.min(1, n.t * 8);
    if (tapa > 0) n.vx += (n.x < cam.W / 2 ? -1 : 1) * F * 3.4 * tapa * dt;
    ctx.globalAlpha = n.op * Math.min(1, n.t * 26) * (1 - k) * (1 - k * 0.4) * (1 - 0.84 * tapa);
    ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(n.a); Arte.pieza(ctx, 'nube' + n.n, n.r * 2.6, n.r * 2.6); ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** La llama. Vive tres cuadros: entera, partida y brasa. x, y: boca del cañón ahora; B: tamaño base. */
export function fuego(ctx, dt, x, y, dx, dy, F, flash, ads) {
  if (llama.t > DURA) return false;
  const k = llama.t / DURA; llama.t += dt;
  const B = F * 0.05 * flash * (1 - 0.42 * ads) * (llama.grande ? 1 : 0.52) * (k < 0.34 ? 1 : k < 0.68 ? 0.82 : 0.5), L = LLAMA[llama.id] || LLAMA.pistola;
  const fuerte = settings.destellos !== false && settings.avisoLuz === true;
  ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (fuerte ? 1 : 0.5) * (k < 0.68 ? 1 : 0.6);
  const w = L[1] * B; ctx.save(); ctx.rotate(llama.rot + k * 0.4); Arte.pieza(ctx, 'frente' + llama.b, w, w); ctx.restore();
  // en primera persona el cañón mira hacia el fondo: la lengua de fuego se ve acortada, hacia donde apunta
  ctx.rotate(Math.atan2(dy, dx)); const l = L[0] * B * 0.72, h = l * 0.62;
  Arte.piezaEn(ctx, 'lado' + llama.a, -l * 0.10, -h / 2, l, h);
  ctx.restore();
  return true;
}

// ---------------------------------------------------------------- casquillos que cruzan la vista
const TIPOS = { p9: ['casp', 0.030], r556: ['casr', 0.050], esc: ['case', 0.072], m357: ['casm', 0.035] };
/** (x, y): por donde salen. caer: a los pies (revólver); i: cuál de las seis, (ex, ey): hacia dónde la empuja el extractor en pantalla. */
export function expulsar(tipo, caer, x, y, F, i = 0, ex = 0, ey = 1) {
  const c = cascos[ci], T = TIPOS[tipo] || TIPOS.p9; ci = (ci + 1) % CASCOS;
  c.t = 0; c.tipo = T[0]; c.s = T[1] * F / 0.40; c.caer = !!caer; c.x = x; c.y = y;
  if (caer) { // resbala por su hueco con el culote por delante, una detrás de otra, y se abren en abanico al caer
    const k = F * az(0.34, 0.46), ab = (i - 2.5) * 0.17 + az(-0.05, 0.05);
    c.t = -0.016 * ((i * 5) % 6); c.vs = -c.s * 0.3; c.vx = ex * k + ab * F; c.vy = ey * k + F * az(-0.10, 0.25);
    c.a = Math.atan2(-ey, -ex); c.va = ab * 9 + az(-2, 2); c.giro = 2.5; c.vg = (i & 1 ? 1 : -1) * az(5, 12); return;
  }
  c.vs = c.s * az(0.5, 1.1); c.a = Math.random() * 6.28; c.giro = Math.random() * 12;
  // salen hacia el lado contrario del arma, por debajo de la mira, dando vueltas
  c.vx = -F * az(1.25, 2.0); c.vy = -F * az(0.85, 1.35); c.va = -az(7, 15); c.vg = az(16, 30);
}
// Seis posturas hacen media vuelta; la otra media es la misma en espejo.
function vaina(ctx, c, x, y, a, w) {
  const g = ((Math.floor(c.giro) % 12) + 12) % 12, otra = g > 5;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (otra) ctx.scale(-1, 1); Arte.pieza(ctx, c.tipo + (otra ? 11 - g : g), w, w * 0.625); ctx.restore();
}
export function delante(ctx, dt, F) {
  for (let i = 0; i < CASCOS; i++) {
    const c = cascos[i]; if (c.t > 1.1) continue;
    c.t += dt; if (c.t < 0) continue;
    c.vy += F * (c.caer ? 8.5 : 5.2) * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt; c.giro += c.vg * dt; c.s += c.vs * dt;
    if (c.y > cam.H + c.s || c.x < -c.s) { c.t = 9; continue; }
    const w = c.s * 1.16;
    if (!c.caer && calidad() > 0) { // estela corta del movimiento: solo en las que cruzan la vista
      ctx.globalAlpha = 0.28; vaina(ctx, c, c.x - c.vx * 0.012, c.y - c.vy * 0.012, c.a - c.va * 0.012, w); ctx.globalAlpha = 1;
    }
    vaina(ctx, c, c.x, c.y, c.a, w);
  }
}

// ---------------------------------------------------------------- recarga de cerca
const suave = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const meseta = (k, a, b, c, d) => suave((k - a) / (b - a)) * (1 - suave((k - c) / (d - c)));
// Cómo queda el arma a mitad de la recarga, sobre la pose de gun.js: sitio (m) y giros. Ladeada hacia adentro se ve por
// dónde entra la munición y la mano que la trae; más lejos que eso el guante no tapa la pantalla.
const QUEDA = { pistola: { x: 0.030, y: -0.010, z: 0.065, roll: 0.84, yaw: -0.24, pitch: -0.20 }, magnum: { x: 0.030, y: -0.005, z: 0.065, roll: 0.78, yaw: -0.24, pitch: -0.18 }, rifle: { x: 0.01, y: 0.03, z: 0.05, roll: 0.80, yaw: -0.25, pitch: -0.10 }, escopeta: { x: -0.015, y: 0.05, z: -0.01, roll: 0.68, yaw: -0.23, pitch: -0.05 } };
/** Pone el arma de modo que se vea la mecánica; la escopeta se endereza antes, para mover la bomba. pose: la de gun.js. */
export function recarga(id, k, pose, vert) {
  const fin = id === 'escopeta' ? 0.66 : 0.82, h = meseta(k, 0.03, 0.20, fin, fin + 0.16), q = QUEDA[id] || QUEDA.pistola; for (const e in q) pose[e] += q[e] * h; if (!vert) pose.y += 0.02 * h;
  // el tirón al sacar, el golpe al meter y el del cerrojo
  const g1 = meseta(k, 0.13, 0.16, 0.16, 0.24), g2 = meseta(k, 0.55, 0.575, 0.575, 0.66), g3 = meseta(k, 0.8, 0.825, 0.825, 0.9);
  pose.y += -0.010 * g1 + 0.014 * g2; pose.roll += -0.07 * g1 + 0.05 * g2 - 0.06 * g3; pose.pitch += 0.05 * g2 + 0.03 * g3; pose.z -= 0.012 * g3;
}

// ---------------------------------------------------------------- el fondo se desenfoca mientras se recarga
// El mundo ya dibujado y la imagen de la cámara se achican a la octava parte, se emborronan ahí (cuesta la 64.ª parte)
// y se vuelven a poner grandes, antes de dibujar el arma. Se rehace un cuadro de cada tres.
const borron = { k: 0, n: 0, a: null, b: null, w: 0, h: 0 };
let fuente = null; // de dónde sale la imagen de la cámara: () => { img, w, h } o null
export function ponerFuente(f) { fuente = f; }
function camara() {
  if (fuente) return fuente();
  const v = document.getElementById('cam'), L = document.body.classList;
  return v && v.videoWidth > 0 && L.contains('con-camara') && !L.contains('camara-virtual') ? { img: v, w: v.videoWidth, h: v.videoHeight } : null;
}
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** k: avance de la recarga (0..1) o -1. Llamar antes de dibujar el arma. */
export function desenfoque(ctx, k, dt) {
  const quiere = k >= 0 && settings.desenfoque !== false && calidad() > 0 ? meseta(k, 0.04, 0.17, 0.74, 0.92) : 0;
  borron.k += (quiere - borron.k) * Math.min(1, dt * 16);
  if (borron.k < 0.02 || !ctx.canvas) { borron.n = 0; return; }
  const C = ctx.canvas, w = Math.max(8, Math.round(C.width / 8)), h = Math.max(8, Math.round(C.height / 8)), w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2);
  if (!borron.a || borron.w !== w || borron.h !== h) { borron.a = lienzo(w, h); borron.b = lienzo(w2, h2); borron.w = w; borron.h = h; borron.n = 0; }
  if (borron.n++ % 3 === 0) {
    const x = borron.a.getContext('2d'), y = borron.b.getContext('2d'), v = camara();
    x.globalAlpha = 1; x.clearRect(0, 0, w, h);
    try { if (v) { const e = Math.max(w / v.w, h / v.h); x.drawImage(v.img, (w - v.w * e) / 2, (h - v.h * e) / 2, v.w * e, v.h * e); } } catch (e) { /* video sin imagen todavía */ }
    x.drawImage(C, 0, 0, w, h);
    for (let p = 0; p < 2; p++) { // dos pasadas de cuatro copias corridas: bordes redondos, sin cuadros
      y.globalAlpha = 1; y.clearRect(0, 0, w2, h2); y.drawImage(borron.a, 0, 0, w2, h2);
      const s = 1.1 + p; let i = 0;
      for (const [dx, dy] of [[-s, -s], [s, -s], [-s, s], [s, s]]) { x.globalAlpha = 1 / ++i; x.drawImage(borron.b, dx, dy, w, h); }
    }
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.92 * borron.k; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(borron.a, 0, 0, C.width, C.height); ctx.restore();
}
export const _borron = borron; // para pruebas
