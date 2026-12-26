// Lo que deja una bala o una explosión: el hueco que se queda en la pared, el chorro de polvo, la nube que tarda en
// irse, los pedazos que caen y ruedan. Todo son imágenes copiadas, con cupos fijos según la calidad del celular.
import { cam, OJO, proyectar } from '../world.js';
import { Mundo } from '../fisica.js';
import { calidad } from '../armas/calidad.js';
import { factorParticulas } from '../rendimiento.js';
import { chispas } from '../fx.js';
import * as Arte from './arte.js';
import * as Sitio from './sitio.js';

const az = (a, b) => a + Math.random() * (b - a), uno = (n) => (Math.random() * n) | 0;
const p = { x: 0, y: 0, d: 0, s: 0 }, p1 = { x: 0, y: 0, d: 0, s: 0 }, p2 = { x: 0, y: 0, d: 0, s: 0 };

// ---------------------------------------------------------------- polvo con el color de lo que se rompió
const TONO = { concreto: [176, 170, 160], yeso: [226, 221, 210], madera: [176, 134, 92], lata: [122, 118, 116], humo: [74, 70, 66], fibra: [120, 116, 98] };
const tenidas = new Map(); // color (en 6 pasos por canal) -> { a, b, n }
let usoT = 0;
function polvoDe(c) {
  const k = ((c[0] / 43) | 0) * 36 + ((c[1] / 43) | 0) * 6 + ((c[2] / 43) | 0);
  let t = tenidas.get(k);
  if (!t) {
    if (tenidas.size >= 6) { let v = null, vk; for (const [kk, x] of tenidas) if (!v || x.n < v.n) { v = x; vk = kk; } tenidas.delete(vk); }
    t = { a: Arte.tenida('nube0', c[0] * 1.12, c[1] * 1.12, c[2] * 1.12), b: Arte.tenida('nube2', c[0] * 1.12, c[1] * 1.12, c[2] * 1.12), n: 0 }; tenidas.set(k, t);
  }
  t.n = ++usoT; return t;
}
/** Mezcla el tono del material con el color real de esa parte de la imagen: el polvo sale de su pared. */
function tono(mat, color) { const m = TONO[mat] || TONO.concreto; return color ? [m[0] * 0.45 + Math.min(255, color[0] * 1.25) * 0.55, m[1] * 0.45 + Math.min(255, color[1] * 1.25) * 0.55, m[2] * 0.45 + Math.min(255, color[2] * 1.25) * 0.55] : m; }

// ---------------------------------------------------------------- nubes: pocas, y las balas seguidas engordan la misma
const MAXN = 26, nubes = [];
for (let i = 0; i < MAXN; i++) nubes.push({ t: 9, vida: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, cr: 0, a: 0, va: 0, op: 0, spr: null, l: false, prof: 0, pinta: pintaNube, sube: 0, sx: 0, sy: 0, sr: 0 });
let cn = 0;
export function nube(x, y, z, vx, vy, vz, r, op, vida, color, l, crece = 0.5, sube = 0.12) {
  const n = nubes[cn]; cn = (cn + 1) % [9, 16, MAXN][calidad()];
  const t = polvoDe(color);
  Object.assign(n, { t: 0, vida, x, y, z, vx, vy, vz, r, cr: crece, a: Math.random() * 6.28, va: az(-0.35, 0.35), op, spr: Math.random() < 0.5 ? t.a : t.b, l, sube });
  return n;
}
function pintaNube(ctx) {
  const n = this, k = n.t / n.vida;
  ctx.globalAlpha = n.op * Math.min(1, n.t * 22) * (1 - k) * (1 - k * 0.35);
  ctx.save(); ctx.translate(n.sx, n.sy); ctx.rotate(n.a); const w = n.sr * 2.7; ctx.drawImage(n.spr, -w / 2, -w / 2, w, w); ctx.restore(); ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- huellas que se quedan
const MAXH = 48, CUPO = [14, 28, MAXH], huellas = [];
let ch = 0;
const TALLA = { yeso: 0.17, concreto: 0.16, madera: 0.13, lata: 0.10 };
let tinte = { c: null, piezas: {} };
/** La huella con el borde del color de la pared (se tiñe una vez, y de nuevo solo si la pared cambia mucho). */
function piezaDe(n, color) {
  if (!color || !/^(yeso|boquete|concreto)/.test(n)) return null;
  const c = tinte.c;
  if (!c || Math.abs(c[0] - color[0]) + Math.abs(c[1] - color[1]) + Math.abs(c[2] - color[2]) > 90) tinte = { c: color, piezas: {} };
  const k = tinte.c; return tinte.piezas[n] = tinte.piezas[n] || Arte.tenida(n, Math.min(255, 36 + k[0] * 0.95), Math.min(255, 36 + k[1] * 0.95), Math.min(255, 36 + k[2] * 0.95));
}
function huella(s, tipo, talla, color) {
  const h = { x: s.x, y: s.y, z: s.z, nx: s.nx, ny: s.ny, nz: s.nz, l: s.l, tipo, n: tipo + uno(tipo === 'boquete' || tipo === 'yeso' || tipo === 'concreto' ? 3 : tipo === 'quemado' ? 1 : 2), im: null, r: talla / 2, a: tipo === 'boquete' ? az(-0.4, 0.4) : Math.random() * 6.28, golpes: 1, t: 0 };
  if (!s.l) { const q = Sitio.alla(s.x, s.z); h.x = q.x; h.z = q.z; const e = Sitio.marco; h.nx = s.nx * e.c + s.nz * e.s; h.nz = s.nz * e.c - s.nx * e.s; }
  h.im = piezaDe(h.n, color);
  if (huellas.length < CUPO[calidad()]) huellas.push(h); else { ch = ch % huellas.length; huellas[ch++] = h; }
  return h;
}
function cercana(s, radio) {
  const q = s.l ? s : Sitio.alla(s.x, s.z); let m = null, d = radio;
  for (const h of huellas) { if (h.l !== s.l || h.tipo === 'quemado') continue; const e = Math.hypot(h.x - q.x, h.y - s.y, h.z - q.z) - (h.tipo === 'boquete' ? h.r * 0.6 : 0); if (e < d) { d = e; m = h; } }
  return m;
}
/** En perspectiva: se proyectan dos direcciones de la superficie y la imagen se inclina con ellas. */
export function dibujarHuellas(ctx, dt) {
  for (const h of huellas) {
    h.t += dt;
    const q = Sitio.donde(h), x = q.x, z = q.z; let nx = h.nx, nz = h.nz;
    if (!h.l) { const e = Sitio.marco; nx = h.nx * e.c - h.nz * e.s; nz = h.nz * e.c + h.nx * e.s; }
    if (nx * x + h.ny * h.y + nz * z > 0) continue; // mira para el otro lado
    if (!proyectar(x, h.y, z, p, 0.3) || p.x < -200 || p.x > cam.W + 200 || p.y < -200 || p.y > cam.H + 200) continue;
    // ejes de la superficie: en el piso, los del mundo; en la pared, a lo largo y hacia arriba
    let ux, uz, vx, vy, vz;
    if (Math.abs(h.ny) > 0.5) { ux = 1; uz = 0; vx = 0; vy = 0; vz = 1; } else { const l = Math.hypot(nx, nz) || 1; ux = nz / l; uz = -nx / l; vx = 0; vy = 1; vz = 0; }
    const r = h.r;
    if (!proyectar(x + ux * r, h.y, z + uz * r, p1, 0.2) || !proyectar(x + vx * r, h.y + vy * r, z + vz * r, p2, 0.2)) continue;
    if (r * p.s < 0.8) continue;
    ctx.save();
    ctx.globalAlpha = h.tipo === 'quemado' ? 0.85 : 1;
    ctx.transform((p1.x - p.x) / r, (p1.y - p.y) / r, (p2.x - p.x) / r, (p2.y - p.y) / r, p.x, p.y);
    ctx.rotate(h.a);
    if (h.im) ctx.drawImage(h.im, -r, -r, r * 2, r * 2); else Arte.pieza(ctx, h.n, r * 2, r * 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- pedazos con peso propio
const fis = new Mundo({ piso: () => -OJO, max: 60 });
const VIDA = 9, FORMAS = { concreto: ['piedra', 6], yeso: ['piedra', 6], madera: ['astilla', 4], lata: ['lata', 3], fibra: ['astilla', 4] };
let limiteP = null;
/** n pedazos que salen por (dx, dy, dz) con velocidad v. talla en metros. l: van con el jugador. */
export function pedazos(x, y, z, dx, dy, dz, v, n, mat, talla, l, abre = 1) {
  const F = FORMAS[mat] || FORMAS.concreto, k = Math.min(Math.max(1, Math.round(n * factorParticulas())), [22, 42, 60][calidad()] - fis.cuerpos.length);
  for (let i = 0; i < k; i++) {
    const t = talla * az(0.5, 1.4), w = v * az(0.4, 1.1);
    fis.cuerpo({ x: x + az(-0.04, 0.04), y: Math.max(-OJO + t * 0.3, y + az(-0.04, 0.04)), z: z + az(-0.04, 0.04), vx: dx * w + az(-1, 1) * abre * v * 0.35, vy: dy * w + az(0.1, 1) * abre * v * 0.35, vz: dz * w + az(-1, 1) * abre * v * 0.35,
      r: Math.max(0.006, t * 0.28), masa: 0.3, rest: mat === 'lata' ? 0.42 : 0.24, fric: 0.7, rod: 2.4, aire: 0.12, vgiro: az(-22, 22), giro: Math.random() * 6.28, tipo: 'pedazo', datos: { n: F[0] + uno(F[1]), t, l, blanco: mat === 'yeso', s: 0, mat } });
  }
}
// en un cuarto oscuro los pedazos también se ven oscuros: cuatro tonos, que se tiñen una sola vez
let oscuro = 4; const oscuros = {};
function pedazo(ctx, n, w, h) {
  if (oscuro > 3) { Arte.pieza(ctx, n, w, h); return; }
  const v = 40 + oscuro * 52, k = n + oscuro; ctx.drawImage(oscuros[k] = oscuros[k] || Arte.tenida(n, v, v, v), -w / 2, -h / 2, w, h);
}
function dibujarPedazos(ctx, quietos) {
  if (fis.cuerpos.length && quietos) oscuro = Math.max(1, Math.min(4, Math.round(Sitio.luz() * 4 + 0.3)));
  for (const b of fis.cuerpos) {
    if (b.dormido !== quietos) continue;
    const D = b.datos; let x = b.x, z = b.z; if (!D.l) { const q = Sitio.aqui(b.x, b.z); x = q.x; z = q.z; }
    if (!proyectar(x, b.y, z, p, 0.25)) continue;
    const w = D.t * p.s * 1.5; if (w < 1.2) continue;
    const palo = D.n[0] === 'a';
    ctx.globalAlpha = Math.min(1, (VIDA - b.t) / 1.2); if (ctx.globalAlpha <= 0) continue;
    ctx.save(); ctx.translate(p.x, p.y); if (quietos) ctx.scale(1, 0.62); ctx.rotate(b.giro); pedazo(ctx, D.n, palo ? w * 1.5 : w, palo ? w * 0.75 : w);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- una bala que pega en algo
let ultimo = { t: -1, n: 0, x: 0, y: 0 }, reloj = 0;
/**
 * s: { x, y, z, nx, ny, nz, mat, l, d }. fuerza: 1 un tiro de rifle; 2 escopeta de cerca o magnum. color: el de la cámara ahí.
 * Devuelve el material si debe sonar (los perdigones de un mismo tiro suenan una vez).
 */
export function impacto(s, fuerza, color, sinHuella) {
  const c = tono(s.mat, color), lejos = Math.max(1, Math.min(3.2, s.d / 6)), q = calidad();
  const junto = reloj - ultimo.t < 0.03; if (!junto) { ultimo.t = reloj; ultimo.n = 0; } ultimo.n++;
  if (!sinHuella) {
    const cerca = s.mat === 'yeso' || s.mat === 'concreto' ? cercana(s, 0.15) : null;
    if (cerca && cerca.tipo === 'boquete') { cerca.golpes++; cerca.r = Math.min(0.42, cerca.r + 0.022 * fuerza); }
    else if (cerca && ++cerca.golpes >= 3 && s.ny < 0.5) { // tres en el mismo sitio: se cae el pañete y se ve el ladrillo
      cerca.tipo = 'boquete'; cerca.n = 'boquete' + uno(3); cerca.im = piezaDe(cerca.n, color); cerca.r = 0.17; cerca.a = az(-0.4, 0.4);
      pedazos(s.x, s.y, s.z, s.nx, s.ny, s.nz, 1.6, 6, s.mat, 0.07, s.l, 1.3);
      nube(...lugar(s), s.nx * 0.5, -0.1, s.nz * 0.5, 0.18, 0.6, 3, c, s.l, 0.28, 0.02);
    } else if (!cerca || cerca.golpes < 3) huella(s, s.mat, TALLA[s.mat] * (0.85 + 0.3 * fuerza) * az(0.85, 1.2), color);
  }
  const parte = ultimo.n > 1 ? 0.45 : 1; // los perdigones se reparten el polvo
  if (ultimo.n <= 4 || q > 1) pedazos(s.x + s.nx * 0.03, s.y + s.ny * 0.03, s.z + s.nz * 0.03, s.nx, s.ny, s.nz, 2.6 * Math.sqrt(fuerza), Math.round((q === 0 ? 1 : 3) * fuerza * parte), s.mat, 0.024 * lejos * (0.8 + 0.3 * fuerza), s.l);
  if (ultimo.n > 3) return junto ? '' : s.mat;
  // chorro: sale rápido y se frena de golpe; después, la nube que se queda flotando
  const [x, y, z] = lugar(s), f = Math.sqrt(fuerza) * parte;
  nube(x, y, z, s.nx * 3.4, s.ny * 3.4 + 0.3, s.nz * 3.4, 0.05 * lejos, 0.95, 0.42, c, s.l, 1.3 * lejos * f, 0);
  if (q > 0 && !junto) nube(x + s.nx * 0.12, y + s.ny * 0.12, z + s.nz * 0.12, s.nx * 0.7, s.ny * 0.7 + 0.12, s.nz * 0.7, 0.10 * lejos * f, 0.62, az(1.9, 3.0), c, s.l, 0.34 * lejos * f, 0.07);
  if (s.mat !== 'madera' && s.mat !== 'yeso' && s.l === false || s.mat === 'lata') chispas(x, y, z, 5);
  return junto ? '' : s.mat;
}
const L = [0, 0, 0];
function lugar(s) { if (s.l) { L[0] = s.x; L[2] = s.z; } else { const q = Sitio.alla(s.x, s.z); L[0] = q.x; L[2] = q.z; } L[1] = s.y; return L; }

// ---------------------------------------------------------------- explosión
const MAXE = 4, bolas = [];
for (let i = 0; i < MAXE; i++) bolas.push({ t: 9, x: 0, y: 0, z: 0, l: false, r: 1, e: 1, a: 0, prof: 0, pinta: pintaBola, sx: 0, sy: 0, ss: 0 });
let ce = 0;
const CUADROS = 16, DURA = 0.92;
/** (x, y, z) alrededor del jugador; k: tamaño (1 = granada). */
export function explosion(x, y, z, k) {
  const q = calidad(), casa = Sitio.enCasa(), P = Sitio.alla(x, z), X = P.x, Z = P.z, piso = y < -OJO + 0.7;
  const b = bolas[ce]; ce = (ce + 1) % MAXE;
  Object.assign(b, { t: 0, x: X, y: Math.max(y, -OJO + 0.55 * k), z: Z, l: false, r: 1.3 * k, e: Math.random() < 0.5 ? -1 : 1, a: az(-0.15, 0.15) });
  if (piso) huella({ x, y: -OJO + 0.005, z, nx: 0, ny: 1, nz: 0, l: false }, 'quemado', 2.5 * k);
  const pol = tono('concreto', null), n = [4, 7, 11][q];
  for (let i = 0; i < n; i++) { // anillo de polvo a ras de piso
    const a = i / n * 6.283 + az(-0.2, 0.2), s = Math.sin(a), c = Math.cos(a), v = az(5, 8) * k;
    if (piso) nube(X + s * 0.3, -OJO + 0.14, Z + c * 0.3, s * v, 0.1, c * v, 0.20 * k, 0.6, az(1.7, 2.8), pol, false, 0.55 * k, 0.05);
  }
  for (let i = 0; i < 2 + q; i++) nube(X + az(-0.3, 0.3), b.y + 0.3 + i * 0.2, Z + az(-0.3, 0.3), az(-0.5, 0.5), az(0.9, 1.8), az(-0.5, 0.5), 0.5 * k, 0.66, az(3.4, 5.2), TONO.humo, false, 0.42 * k, 0.28); // columna de humo
  pedazos(X, y + 0.1, Z, 0, 1, 0, 4.2, 13 * k, casa ? 'yeso' : 'concreto', 0.075, false, 2.1);
  chispas(x, y, z, 10);
}
function pintaBola(ctx) {
  const i = Math.min(CUADROS - 1, Math.floor(this.t / DURA * CUADROS)), w = this.r * 2.5 * this.ss * (1 + 0.25 * this.t);
  ctx.save(); ctx.translate(this.sx, this.sy); ctx.rotate(this.a); ctx.scale(this.e, 1);
  if (this.t < 0.16) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * (1 - this.t / 0.16); Arte.pieza(ctx, 'frente1', w * 0.9, w * 0.9); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  Arte.pieza(ctx, 'fuego' + i, w, w); ctx.restore();
}

// ---------------------------------------------------------------- cada paso y cada cuadro
export function empujar(x, y, z, R, F) { const q = Sitio.alla(x, z); fis.impulso(q.x, y, q.z, R, F * 0.3); }
let sueno = null; // qué hacer cuando un pedazo grande toca el piso
export function alCaer(f) { sueno = f; }
export function actualizar(dt) {
  reloj += dt; fis.limite = limiteP; fis.paso(dt);
  for (let i = fis.cuerpos.length - 1; i >= 0; i--) {
    const b = fis.cuerpos[i], D = b.datos;
    if (b.t > VIDA) { fis.quitar(b); continue; }
    if (!D.s && D.t > 0.05 && b.t > 0.12 && b.y < -OJO + b.r + 0.03) { D.s = 1; if (sueno) sueno(b, D); }
  }
  for (const n of nubes) {
    if (n.t >= n.vida) continue; n.t += dt;
    const fr = Math.exp(-dt * 4.2); n.vx *= fr; n.vz *= fr; n.vy = n.vy * fr + n.sube * dt * 4;
    n.x += n.vx * dt; n.y = Math.max(-OJO + 0.05, n.y + n.vy * dt); n.z += n.vz * dt; n.a += n.va * dt; n.r += n.cr * dt * Math.max(0.12, Math.exp(-n.t * 2.6) * 1.4);
  }
  for (const b of bolas) if (b.t < DURA) b.t += dt;
}
/** Mete en lista lo que se ve y hay que ordenar por distancia con zombis y rivales. */
export function juntar(lista) {
  for (const n of nubes) if (n.t < n.vida) { const q = Sitio.donde(n); if (proyectar(q.x, n.y, q.z, p, 0.35)) { n.sx = p.x; n.sy = p.y; n.sr = Math.min(cam.H * 0.7, n.r * p.s); n.prof = p.d; if (n.sr > 1) lista.push(n); } }
  for (const b of bolas) if (b.t < DURA) { const q = Sitio.donde(b); if (proyectar(q.x, b.y, q.z, p, 0.4)) { b.sx = p.x; b.sy = p.y; b.ss = p.s; b.prof = p.d; lista.push(b); } }
}
export function dibujarSuelo(ctx, dt) { dibujarHuellas(ctx, dt); dibujarPedazos(ctx, true); }
export function dibujarAire(ctx) { dibujarPedazos(ctx, false); }
export function vaciar() { huellas.length = 0; ch = 0; fis.vaciar(); for (const n of nubes) n.t = 99; for (const b of bolas) b.t = 9; }
export function soltarDibujos() { tenidas.clear(); tinte = { c: null, piezas: {} }; for (const h of huellas) h.im = null; }
export function cuenta() { return { huellas: huellas.length, nubes: nubes.filter((n) => n.t < n.vida).length, pedazos: fis.cuerpos.length }; }
export { huellas as _huellas, TONO };
