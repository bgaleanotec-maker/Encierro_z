// Lo que deja una bala o una explosión: el hueco que se queda en la pared, el chorro de polvo, la nube que tarda en
// irse, los pedazos que caen y ruedan. Todo son imágenes copiadas, con cupos fijos según la calidad del celular.
import { cam, OJO, proyectar } from '../world.js';
import { Mundo } from '../fisica.js';
import { calidad } from '../armas/calidad.js';
import { factorParticulas } from '../rendimiento.js';
import { chispas, esquirlas } from '../fx.js';
import { limite, calibrado } from '../calibracion.js';
import { lugarActual, luzHacia, distancias, est } from '../mundo3d/vista.js';
import * as Arte from './arte.js';
import * as Sitio from './sitio.js';

const az = (a, b) => a + Math.random() * (b - a), uno = (n) => (Math.random() * n) | 0;
const p = { x: 0, y: 0, d: 0, s: 0 }, p1 = { x: 0, y: 0, d: 0, s: 0 }, p2 = { x: 0, y: 0, d: 0, s: 0 };

// Una lámpara prendida del lugar 3D: ahí un hueco negro se ve falso. Salta el vidrio y nada más.
function lampara(s) {
  const L = s.l && !Sitio.enCasa() && lugarActual(); if (!L || !L.mini) return false;
  const d = Math.hypot(s.x, s.y, s.z) || 1; luzHacia(s.x / d, s.y / d, s.z / d, cl); return cl[0] + cl[1] + cl[2] > 2.2;
}
// ---------------------------------------------------------------- cuánta luz hay en un sitio
// Las imágenes están hechas a plena luz. De noche, el polvo y los pedazos quedaban blancos: aquí se mide, en el lugar que se
// ve, qué tan claro está el piso en ese punto, con la linterna del jugador y las explosiones cercanas encima.
const cl = [0, 0, 0]; let luzCuarto = 0.8, luzT = 0;
const ver = (v) => { v *= 0.72; return Math.pow(Math.max(0, Math.min(1, v * (2.51 * v + 0.03) / (v * (2.43 * v + 0.59) + 0.14))), 1 / 2.2); }; // la curva de mundo3d/vista.js
/** De 0,14 (noche cerrada) a 1 (plena luz), en (x, z) alrededor del jugador. */
export function luzEn(x, z) {
  const L = lugarActual(); let k = luzCuarto;
  if (L && L.mini) {
    const d = Math.hypot(x, z) || 0.01, h = Math.hypot(d, OJO); luzHacia(x / h, -OJO / h, z / h, cl);
    const q = Math.max(0, Math.min(1, ((x * cam.fx + z * cam.fz) / d - 0.90) / 0.08)), t = est.lint * 0.09 * (0.15 + 0.85 * q) / (1 + d * d / 90), f = L.f.linterna.color;
    k = Math.min(1, 0.14 + 1.5 * ver((cl[0] + cl[1] + cl[2] + t * (f[0] + f[1] + f[2])) / 3));
  }
  for (const b of bolas) if (b.t < 0.7) { const q = Sitio.donde(b), e = (x - q.x) ** 2 + (z - q.z) ** 2; k = Math.min(1, k + 0.9 * (1 - b.t / 0.7) / (1 + e / 5)); }
  return k;
}

// ---------------------------------------------------------------- polvo con el color de lo que se rompió
const TONO = { concreto: [176, 170, 160], yeso: [226, 221, 210], madera: [176, 134, 92], lata: [122, 118, 116], humo: [74, 70, 66], fibra: [120, 116, 98] };
const tenidas = new Map(); // color (en 10 pasos por canal) -> { a, b, n }
let usoT = 0;
function polvoDe(c, m) {
  const r = c[0] * m, g = c[1] * m, b = c[2] * m, k = ((r / 26) | 0) * 100 + ((g / 26) | 0) * 10 + ((b / 26) | 0);
  let t = tenidas.get(k);
  if (!t) {
    if (tenidas.size >= 9) { let v = null, vk; for (const [kk, x] of tenidas) if (!v || x.n < v.n) { v = x; vk = kk; } tenidas.delete(vk); }
    t = { a: Arte.tenida('nube0', r * 1.12, g * 1.12, b * 1.12), b: Arte.tenida('nube2', r * 1.12, g * 1.12, b * 1.12), n: 0 }; tenidas.set(k, t);
  }
  t.n = ++usoT; return t;
}
/** Mezcla el tono del material, con la luz que hay, y el color real de esa parte de la imagen: el polvo sale de su pared. Sin color, el material con la luz de ese sitio. */
function tono(mat, color, x, z) {
  const m = TONO[mat] || TONO.concreto, k = color ? Math.max(0.12, Math.min(1, (color[0] + color[1] + color[2]) / 415)) : luzEn(x, z);
  const c = color ? [m[0] * k * 0.5 + Math.min(255, color[0] * 1.25) * 0.5, m[1] * k * 0.5 + Math.min(255, color[1] * 1.25) * 0.5, m[2] * k * 0.5 + Math.min(255, color[2] * 1.25) * 0.5] : [m[0] * k, m[1] * k, m[2] * k];
  c.visto = true; return c; // ya trae su luz
}

// ---------------------------------------------------------------- nubes: pocas, y las balas seguidas engordan la misma
const MAXN = 26, nubes = [];
for (let i = 0; i < MAXN; i++) nubes.push({ t: 9, vida: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, cr: 0, a: 0, va: 0, op: 0, spr: null, spr2: null, lento: 22, l: false, prof: 0, pinta: pintaNube, sube: 0, sx: 0, sy: 0, sr: 0 });
let cn = 0;
export function nube(x, y, z, vx, vy, vz, r, op, vida, color, l, crece = 0.5, sube = 0.12) {
  const M = [9, 16, MAXN][calidad()]; for (let i = 0; i < M / 2 && nubes[cn % M].spr2 && nubes[cn % M].t < nubes[cn % M].vida * 0.8; i++) cn++; // la columna de una explosión no se corta porque siga la ráfaga
  const n = nubes[cn % M]; cn = (cn + 1) % M;
  let k = 1; if (!color.visto) { const e = Sitio.marco, a = l ? x : x - e.x, b = l ? z : z - e.z; k = luzEn(l ? a : a * e.c - b * e.s, l ? b : b * e.c + a * e.s); }
  const t = polvoDe(color, k);
  Object.assign(n, { t: 0, vida, x, y, z, vx, vy, vz, r, cr: crece, a: Math.random() * 6.28, va: az(-0.35, 0.35), op, spr: Math.random() < 0.5 ? t.a : t.b, spr2: null, l, sube, lento: 22 });
  return n;
}
const humos = []; // humo negro de explosión: apretado y deshaciéndose, en tres claridades
const HOLLIN = [36, 70, 110]; // qué tan claro se ve el hollín según la luz del sitio
const humoDe = (q, i) => humos[i * 2 + q] || (humos[i * 2 + q] = Arte.tenida('humo' + q, HOLLIN[i], HOLLIN[i] * 0.97, HOLLIN[i] * 0.94));
/** espera: segundos que tarda en asomar. k: luz que hay ahí. */
function humareda(x, y, z, vx, vy, vz, r, op, vida, crece, sube, espera, k) {
  const i = Math.min(2, (k * 3) | 0), c = nube(x, y, z, vx, vy, vz, r, op, vida, TONO.humo, false, crece, sube);
  c.spr = humoDe(0, i); c.spr2 = humoDe(1, i); c.t = -espera; c.va *= 1.4; c.lento = 3;
}
function pintaNube(ctx) {
  const n = this, k = n.t / n.vida;
  ctx.globalAlpha = n.op * Math.min(1, n.t * n.lento) * (1 - k) * (1 - k * 0.35);
  ctx.save(); ctx.translate(n.sx, n.sy); ctx.rotate(n.a); const w = n.sr * 2.7;
  if (n.spr2) { // el humo no se apaga parejo: se abre en jirones
    const q = Math.max(0, Math.min(1, (k - 0.42) / 0.2)), a = ctx.globalAlpha; if (q < 1) { ctx.globalAlpha = a * (1 - q); ctx.drawImage(n.spr, -w / 2, -w / 2, w, w); } if (q > 0) { ctx.globalAlpha = a * q; ctx.drawImage(n.spr2, -w / 2, -w / 2, w, w); }
  } else ctx.drawImage(n.spr, -w / 2, -w / 2, w, w);
  ctx.restore(); ctx.globalAlpha = 1;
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
  const k = tinte.c; return tinte.piezas[n] = tinte.piezas[n] || Arte.tenida(n, Math.min(255, 16 + k[0] * 1.02), Math.min(255, 16 + k[1] * 1.02), Math.min(255, 16 + k[2] * 1.02));
}
function huella(s, tipo, talla, color) {
  const h = { x: s.x, y: s.y, z: s.z, nx: s.nx, ny: s.ny, nz: s.nz, l: s.l, tipo, n: tipo + uno(tipo === 'boquete' || tipo === 'yeso' || tipo === 'concreto' ? 3 : tipo === 'quemado' ? 1 : 2), im: null, r: talla / 2, a: tipo === 'boquete' ? az(-0.4, 0.4) : Math.random() * 6.28, golpes: 1, t: 0 };
  if (!s.l) { const q = Sitio.alla(s.x, s.z); h.x = q.x; h.z = q.z; const e = Sitio.marco; h.nx = s.nx * e.c + s.nz * e.s; h.nz = s.nz * e.c - s.nx * e.s; }
  h.im = piezaDe(h.n, color);
  if (huellas.length < CUPO[calidad()]) huellas.push(h); else { ch = ch % huellas.length; huellas[ch++] = h; }
  return h;
}
// Una huella de 96 píxeles dibujada a 8 queda en basurita: de lejos se usa una copia chica, reducida a mitades una sola vez.
const chicas = new Map(); // pieza de la hoja -> sus copias
function chica(h, px) {
  const s = Arte.sitio(h.n), lado = s[3]; if (px >= lado * 0.6) return h.im;
  let C = h.im ? h.im.chicas : chicas.get(h.n);
  if (!C) {
    C = []; let de = h.im;
    for (let l = lado >> 1; l >= 10; l >>= 1) { const c = document.createElement('canvas'); c.width = c.height = l; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; if (de) x.drawImage(de, 0, 0, l, l); else Arte.piezaEn(x, h.n, 0, 0, l, l); C.push(c); de = c; }
    if (h.im) h.im.chicas = C; else chicas.set(h.n, C);
  }
  let i = 0; while (i < C.length - 1 && C[i].width * 0.5 >= px * 0.9) i++; return C[i];
}
function cercana(s, radio) {
  const q = s.l ? s : Sitio.alla(s.x, s.z); let m = null, d = radio;
  for (const h of huellas) { if (h.l !== s.l || h.tipo === 'quemado') continue; const e = Math.hypot(h.x - q.x, h.y - s.y, h.z - q.z) - (h.tipo === 'boquete' ? h.r * 0.6 : 0); if (e < d) { d = e; m = h; } }
  return m;
}
/** En perspectiva: se proyectan dos direcciones de la superficie y la imagen se inclina con ellas. */
export function dibujarHuellas(ctx, dt) {
  const nit = ctx.canvas ? ctx.canvas.width / cam.W || 1 : 1;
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
    if (r * p.s < 3.5) continue; // más chico se lee como un punto negro suelto, no como un hueco
    const im = chica(h, r * 2 * p.s * nit);
    ctx.save();
    ctx.globalAlpha = h.tipo === 'quemado' ? 0.85 : 1;
    ctx.transform((p1.x - p.x) / r, (p1.y - p.y) / r, (p2.x - p.x) / r, (p2.y - p.y) / r, p.x, p.y);
    ctx.rotate(h.a);
    if (im) ctx.drawImage(im, -r, -r, r * 2, r * 2); else Arte.pieza(ctx, h.n, r * 2, r * 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- pedazos con peso propio
const fis = new Mundo({ piso: () => -OJO, max: 60 });
const VIDA = 9, FORMAS = { concreto: ['piedra', 6], yeso: ['piedra', 6], madera: ['astilla', 4], lata: ['lata', 3], fibra: ['astilla', 4] };
const GRUESO = { piedra: 0.66, astilla: 0.14, lata: 0.10 }; // lo que se ve de canto, contra lo que se ve de frente
// Mientras una explosión rompe cosas: su centro, en la arena. Los pedazos que nacen sin rumbo salen de ahí hacia afuera.
let soplo = null, quema = 0; // quema: lo que sale viene tiznado y caliente (0 a 1)
export function soplar(c) { soplo = c; }
/** n pedazos que salen por (dx, dy, dz) con velocidad v. talla en metros. l: van con el jugador. */
export function pedazos(x, y, z, dx, dy, dz, v, n, mat, talla, l, abre = 1) {
  const F = FORMAS[mat] || FORMAS.concreto, k = Math.min(Math.max(1, Math.round(n * factorParticulas())), [22, 42, 60][calidad()] - fis.cuerpos.length), sale = soplo && !dx && !dz, j = n > 6 && abre >= 1.4 ? 0.26 : 0.04; // una cosa entera se parte en todo su tamaño, no en un punto
  for (let i = 0; i < k; i++) {
    const t = talla * az(0.5, 1.4), w = v * az(0.4, 1.1); let vx = dx * w + az(-1, 1) * abre * v * 0.35, vy = dy * w + az(0.1, 1) * abre * v * 0.35, vz = dz * w + az(-1, 1) * abre * v * 0.35;
    if (sale) { // la onda empuja de lado y levanta poco; lo grande sale más lento
      const X = x - soplo.x, Z = z - soplo.z, d = Math.hypot(X, Z), a = d < 0.3 ? Math.random() * 6.283 : Math.atan2(X, Z) + az(-0.55, 0.55), h = v * az(0.15, 0.95) * (1 - 0.4 * Math.min(1, d / 3)) / Math.sqrt(t / talla);
      vx = Math.sin(a) * h; vz = Math.cos(a) * h; vy = v * az(0.25, 1.25);
    }
    const b = fis.cuerpo({ x: x + az(-j, j), y: Math.max(-OJO + t * 0.3, y + az(-j, j)), z: z + az(-j, j), vx, vy, vz,
      r: Math.max(0.006, t * 0.28), masa: 0.3, rest: mat === 'lata' ? 0.42 : 0.24, fric: 0.7, rod: 0.9, desliza: mat === 'madera' ? 0.55 : 0.62, aire: 0.12, vgiro: az(-14, 14), giro: Math.random() * 6.28, tipo: 'pedazo',
      datos: { n: F[0] + uno(F[1]), t, l, s: 0, mat, g: GRUESO[F[0]], f: Math.random() * 6.28, vf: az(5, 15) * (Math.random() < 0.5 ? -1 : 1), e: 0, k: 0.5, c: uno(8), dentro: false, q: quema || soplo ? az(0.25, 1) : 0, estela: quema > 1 } });
    if (b) { b.pinta = pintaPedazo; b.prof = 0; alumbrarP(b); }
  }
}
// Cada forma en siete tonos, del oscuro al de plena luz: se hacen la primera vez que se usan.
const TONOS = 7, tonos = {};
function tonoDe(n, k) {
  const i = Math.max(0, Math.min(TONOS - 1, Math.floor(k * TONOS))), q = n + i; let c = tonos[q]; if (c) return c;
  const v = 255 * (i + 0.7) / (TONOS - 0.3);
  if (n[0] !== 'l') c = Arte.tenida(n, v, v, v);
  else { // lata de barril reventado: el rojo quemado y hollín de un lado
    c = Arte.tenida(n, v * 0.82, v * 0.66, v * 0.60); const w = c.width, x = c.getContext('2d'), a = x.createLinearGradient(w * 0.15, w * 0.1, w * 0.8, w * 0.95); x.globalCompositeOperation = 'source-atop';
    a.addColorStop(0, 'rgba(14,11,10,0.05)'); a.addColorStop(0.45, 'rgba(14,11,10,0.34)'); a.addColorStop(1, 'rgba(10,8,7,0.8)'); x.fillStyle = a; x.fillRect(0, 0, w, c.height);
  }
  return tonos[q] = c;
}
// El mismo pedazo recién salido del fuego: al rojo. Va encima y se apaga en menos de un segundo.
function caliente(n) { const q = n + 'c'; return tonos[q] || (tonos[q] = Arte.tenida(n, 255, 132, 44)); }
let mancha = null;
function sombra() {
  if (mancha) return mancha; mancha = document.createElement('canvas'); mancha.width = mancha.height = 32; const c = mancha.getContext('2d'), g = c.createRadialGradient(16, 16, 2, 16, 16, 16);
  g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(0.5, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); return mancha;
}
function alumbrarP(b) { const q = b.datos.l ? b : Sitio.aqui(b.x, b.z); b.datos.k = luzEn(q.x, q.z); }
function pintaPedazo(ctx) {
  const b = this, D = b.datos, w = b.sw, a = Math.min(1, ((w < 7 ? 1.4 : VIDA) - b.t) / 1.2); if (a <= 0) return;
  if (D.q && b.t < 0.06) return; // todavía va dentro del fuego
  if (D.estela && b.t < 0.9 && b.vy * b.vy + b.vx * b.vx + b.vz * b.vz > 1) estela(ctx, b, D);
  const palo = D.n[0] === 'a', e = D.e, cara = Math.abs(Math.cos(D.f)), canto = D.g + (1 - D.g) * cara, echado = Math.max(D.g, Math.min(0.9, OJO / b.sd)); // en el piso se ve tan aplastado como el piso mismo
  ctx.globalAlpha = a; ctx.save(); ctx.translate(b.sx, b.sy);
  if (e > 0.3 && w > 7) { const h = w * 1.25 * Math.min(0.8, OJO / b.sd); ctx.globalAlpha = a * 0.6 * e; ctx.drawImage(sombra(), -w * 0.62, h * -0.4, w * 1.3, h); ctx.globalAlpha = a; } // lo que pisa, lo oscurece
  ctx.scale(1, 1 + (echado - 1) * e); ctx.rotate(b.giro); ctx.scale(1, canto + (1 - canto) * e);
  const W = palo ? w * 1.5 : w, H = palo ? w * 0.75 : w, rojo = D.q ? D.q * 1.1 - b.t : 0; if (rojo > 0) ctx.globalAlpha = a * Math.max(0.15, 1 - rojo * 1.1); ctx.drawImage(tonoDe(D.n, D.k * (1 - 0.62 * D.q) * (1 - (1 - e) * 0.55 * (1 - cara))), -W / 2, -H / 2, W, H); // de canto le da menos luz
  if (rojo > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, rojo * 1.3); ctx.drawImage(caliente(D.n), -W / 2, -H / 2, W, H); ctx.globalCompositeOperation = 'source-over'; }
  ctx.restore(); ctx.globalAlpha = 1;
}
/** El humo que va dejando un pedazo grande: se saca de su velocidad, sin guardar por dónde pasó. */
function estela(ctx, b, D) {
  const x0 = b.x, y0 = b.y, z0 = b.z, spr = humoDe(1, Math.min(2, (D.k * 3) | 0));
  for (let j = 1; j <= 5; j++) { const s = j * 0.045; if (s > b.t) break; const q = D.l ? null : Sitio.aqui(x0 - b.vx * s, z0 - b.vz * s); if (!proyectar(q ? q.x : x0 - b.vx * s, y0 - b.vy * s - 4.9 * s * s, q ? q.z : z0 - b.vz * s, p, 0.3)) continue; const r = (0.05 + 0.035 * j) * p.s; ctx.globalAlpha = 0.62 * (1 - j / 6.5) * (1 - b.t / 0.9); ctx.drawImage(spr, p.x - r, p.y - r, r * 2, r * 2); }
  ctx.globalAlpha = 1;
}
/** Deja en b dónde se ve. false = fuera de la vista. */
function verPedazo(b) {
  const D = b.datos; let x = b.x, z = b.z; if (!D.l) { const q = Sitio.aqui(b.x, b.z); x = q.x; z = q.z; }
  if (!proyectar(x, b.y, z, p, 0.25)) return false;
  b.sx = p.x; b.sy = p.y; b.sw = D.t * p.s * 1.5; b.sd = Math.max(0.5, Math.hypot(x, z)); b.prof = x * cam.fx - OJO * cam.fy + z * cam.fz; return b.sw >= 1.2;
}
function dibujarQuietos(ctx) { for (const b of fis.cuerpos) if (b.dormido && verPedazo(b)) b.pinta(ctx); }
// Contra las paredes: la distancia del lugar que se ve (o la medida del cuarto). Solo rebota lo que estaba delante y pasó: lo
// que nace pegado a la pared no se mueve de ahí.
let techo = 99;
function chocarPared(b, D) {
  if (b.y > techo) { b.y = techo; if (b.vy > 0) b.vy *= -0.3; }
  const e = Sitio.marco; if (!D.l && (e.x || e.z || e.s)) return; // caminando por la arena de Guerra, esas paredes no son las de los pedazos
  const h = Math.hypot(b.x, b.z); if (h < 0.3) return; let lim = 99;
  if (Sitio.enCasa()) { if (calibrado()) lim = limite(Math.atan2(b.x, b.z)); }
  else if (b.y > -OJO + 0.3) { const z = distancias(); if (z) { const d = Math.hypot(h, b.y), i = ((Math.floor(Math.atan2(b.x, b.z) / 6.2832 * z.w) % z.w) + z.w) % z.w, j = Math.max(0, Math.min(z.h - 1, Math.floor((0.5 - Math.asin(b.y / d) / Math.PI) * z.h))); lim = 0.5 * Math.pow(160, z.d[(j * z.w + i) * 4] / 255) * h / d; } } else return;
  if (h <= lim - b.r) { D.dentro = true; return; }
  if (!D.dentro) return;
  const nx = b.x / h, nz = b.z / h, vn = b.vx * nx + b.vz * nz; if (vn > 0) { b.vx -= 1.35 * vn * nx; b.vz -= 1.35 * vn * nz; } b.x = nx * (lim - b.r); b.z = nz * (lim - b.r);
}
function moverPedazo(b, D, dt) {
  if (b.dormido) { D.e = Math.min(1, D.e + dt * 4); return; }
  const v = Math.hypot(b.vx, b.vz);
  if (b.enPiso) { D.vf = Math.min(13, v / (D.t * 0.45 + 0.02)) * (D.vf < 0 ? -1 : 1); D.e = Math.max(0, Math.min(1, D.e + dt * (v < 1.1 ? 4 : -4))); } else D.e = Math.max(0, D.e - dt * 5); // rueda con lo que avanza, y al frenar se acuesta
  D.f += D.vf * dt; chocarPared(b, D); if ((++D.c & 7) === 0) alumbrarP(b);
}

// ---------------------------------------------------------------- una bala que pega en algo
let ultimo = { t: -1, n: 0, x: 0, y: 0 }, reloj = 0;
/**
 * s: { x, y, z, nx, ny, nz, mat, l, d }. fuerza: 1 un tiro de rifle; 2 escopeta de cerca o magnum. color: el de la cámara ahí.
 * Devuelve el material si debe sonar (los perdigones de un mismo tiro suenan una vez).
 */
export function impacto(s, fuerza, color, sinHuella) {
  const c = tono(s.mat, color, s.x, s.z), lejos = Math.max(1, Math.min(3.2, s.d / 6)), q = calidad();
  const junto = reloj - ultimo.t < 0.03; if (!junto) { ultimo.t = reloj; ultimo.n = 0; } ultimo.n++;
  if (!sinHuella && lampara(s)) chispas(s.x, s.y, s.z, 9, true);
  else if (!sinHuella) {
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
  if (s.mat !== 'madera' && s.mat !== 'yeso' && s.l === false || s.mat === 'lata') chispas(x, y, z, 5, true);
  return junto ? '' : s.mat;
}
const L = [0, 0, 0];
function lugar(s) { if (s.l) { L[0] = s.x; L[2] = s.z; } else { const q = Sitio.alla(s.x, s.z); L[0] = q.x; L[2] = q.z; } L[1] = s.y; return L; }

// ---------------------------------------------------------------- explosión
// Fases (segundos): destello 0-0,06 · bola 0,03-0,5, crece de golpe y se frena · el fuego se queda en las grietas y el hollín lo tapa
// 0,2-0,6 · la bola ya es humo, sube y se deshace 0,4-0,9 (a quien esté detrás se le vuelve a ver antes de un segundo) · columna, por encima de la mirada, 0,3-3. Los cuadros (tools/destruccion/fuego.py) traen color y transparencia
// de la misma cuenta; aquí se agrandan y se funde cada uno con el siguiente. Cómo lo hacen otros y dónde se leyó: docs/v2/destruccion.md.
const MAXE = 4, bolas = [], TIEMPOS = [0, 0.034, 0.080, 0.125, 0.18, 0.24, 0.31, 0.39, 0.49, 0.60, 0.73, 0.90], DURA = 0.88, LADO = 3.5, ANILLO = 0.95, CAJA = [4 / 224, 12 / 224, 216 / 224, 188 / 224]; // CAJA: qué parte del cuadro se guardó
for (let i = 0; i < MAXE; i++) {
  const b = { t: 9, x: 0, y: 0, z: 0, l: false, r: 1, e: 1, a: 0, a0: 0, fuerte: true, piso: false, entera: true, pol: null, sp: 0, prof: 0, pinta: pintaBola, sx: 0, sy: 0, ss: 0, atras: null, frente: null };
  b.atras = { b, f: 1, prof: 0, pinta: pintaAnillo }; b.frente = { b, f: -1, prof: 0, pinta: pintaAnillo }; bolas.push(b);
}
let ce = 0;
const alcance = (t) => 0.6 + 2.1 * Math.log1p(40 * t) / 3.85; // m que lleva el anillo de polvo: sale por delante del fuego y se frena
const crece = (t) => 0.30 + 0.70 * Math.log1p(30 * t) / 3.434; // la misma de fuego.py
let halo = null; // resplandor cálido que se suma
function brillo() {
  if (halo) return halo; halo = document.createElement('canvas'); halo.width = halo.height = 128; const c = halo.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,232,186,1)'); g.addColorStop(0.16, 'rgba(255,182,92,0.62)'); g.addColorStop(0.42, 'rgba(255,112,32,0.20)'); g.addColorStop(0.75, 'rgba(220,60,10,0.045)'); g.addColorStop(1, 'rgba(200,50,8,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); return halo;
}
/** (x, y, z) alrededor del jugador; k: tamaño (1 = granada). fuerte: false si no cabe otro destello grande: sale sin el blanco del comienzo. */
export function explosion(x, y, z, k, fuerte = true) {
  const q = calidad(), casa = Sitio.enCasa(), P = Sitio.alla(x, z), X = P.x, Z = P.z, piso = y < -OJO + 0.7;
  let arden = 0; for (const b of bolas) if (b.t < 0.8) arden++; const entera = arden < 2; // dos completas a la vez; la tercera, solo la bola y pocos pedazos
  const claro = luzEn(x, z), cp = tono('concreto', proyectar(x, -OJO, z, p, 0.3) ? Sitio.colorEn(p.x, p.y) : null, x, z), pol = entera && piso ? polvoDe(cp, Math.max(1.35, Math.min(5, 172 / Math.max(cp[0], cp[1], cp[2])))) : null; // antes de prender la bola: el polvo es del color de ese piso, pero con la luz del fuego encima (si no, de noche no se ve)
  const b = bolas[ce]; ce = (ce + 1) % MAXE;
  Object.assign(b, { t: fuerte ? 0 : 0.06, x: X, y: Math.max(y, -OJO + 0.55 * k), z: Z, r: k, e: Math.random() < 0.5 ? -1 : 1, a: az(-0.12, 0.12), a0: Math.random() * 6.28, fuerte, piso, entera, pol });
  if (piso) huella({ x, y: -OJO + 0.005, z, nx: 0, ny: 1, nz: 0, l: false }, 'quemado', 3.0 * k);
  const n = entera ? [2, 3, 4][q] : 0;
  for (let i = 0; i < n; i++) { const h = i / n; humareda(X + az(-0.35, 0.35), b.y + 1.0 + h * 0.9, Z + az(-0.3, 0.3), az(-0.3, 0.3), az(2.0, 2.4) + h * 1.1, az(-0.3, 0.3), az(0.32, 0.44) * k, 0.88 - 0.12 * h, az(1.9, 2.6), 0.52 * k, 0.85, 0.26 + (1 - h) * 0.22, claro); } // la columna toma el relevo cuando la bola se vuelve humo
  // restos: mucha piedrita, algo mediano y dos o tres grandes que humean; tiznados, al rojo el primer instante
  const antes = soplo, m = casa ? 'yeso' : 'concreto', e = entera ? 1 : 0.4; soplo = { x: X, z: Z }; quema = 1;
  pedazos(X, y + 0.1, Z, 0, 1, 0, 5.2, [3, 6, 9][q] * e, m, 0.032, false); pedazos(X, y + 0.1, Z, 0, 1, 0, 4, [2, 4, 5][q] * e, m, 0.075, false); pedazos(X, y + 0.1, Z, 0, 1, 0, 4.4, [1, 2, 3][q] * e, 'lata', 0.07, false);
  if (q > 0 && entera) { quema = 2; pedazos(X, y + 0.2, Z, 0, 1, 0, 5, q + 1, m, 0.13, false); }
  quema = 0; soplo = antes;
  esquirlas(x, y + 0.2, z, Math.round([12, 24, 36][q] * e), entera ? [0, 6, 10][q] : 0);
}
function pintaBola(ctx) {
  const t = this.t, cerca = Math.max(0.35, Math.min(1, this.prof / 1.6)), w = this.r * LADO * this.ss * crece(t), luz = (t < 0.05 ? 1 : Math.exp(-(t - 0.05) * 9)) * cerca; // reventó encima: no tapa la pantalla de blanco
  let i = 0; while (i < 11 && t >= TIEMPOS[i + 1]) i++; const f = i < 11 ? Math.max(0, Math.min(1, ((t - TIEMPOS[i]) / (TIEMPOS[i + 1] - TIEMPOS[i]) - 0.3) / 0.6)) : 0, X = w * (CAJA[0] - 0.5), Y = w * (CAJA[1] - 0.57), A = w * CAJA[2], B = w * CAJA[3]; // se funden solo a mitad de camino: dos imágenes encima, el menor tiempo posible
  ctx.save(); ctx.translate(this.sx, this.sy);
  if (this.piso && luz > 0.1 && !lugarActual()) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (this.fuerte ? 0.55 : 0.15) * luz; const r = this.r * 3.4 * this.ss; ctx.drawImage(brillo(), -r, this.sp - r * 0.3, r * 2, r * 0.6); ctx.globalCompositeOperation = 'source-over'; } // con la cámara, aquí se alumbra el piso; en un lugar 3D lo hace vista.js
  const va = cerca * Math.min(1, (DURA - t) / 0.45); ctx.save(); ctx.translate(0, -this.ss * this.r * 0.9 * t * t); ctx.rotate(this.a); ctx.scale(this.e, 1);
  const suave = calidad() > 0; if (!suave || f < 1) { ctx.globalAlpha = va * (suave ? Math.min(1, 2 - 2 * f) : 1); Arte.piezaEn(ctx, 'fuego' + i, X, Y, A, B); } if (suave && f > 0) { ctx.globalAlpha = va * f; Arte.piezaEn(ctx, 'fuego' + (i + 1), X, Y, A, B); }
  ctx.restore();
  if (luz > 0.12) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (this.fuerte ? 0.6 : 0.2) * luz; const r = w * (0.5 + 0.14 * luz); ctx.drawImage(brillo(), -r, -r, r * 2, r * 2); } // el resplandor va pegado a la bola y se apaga con ella
  ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
// El anillo visto desde arriba: nubes del color del piso puestas en rueda, más espesas en el borde que avanza. Se arma una vez por color.
function rueda(t) {
  if (t.r) return t.r; const c = t.r = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  for (let i = 0; i < 92; i++) { const f = i < 20 ? az(0.44, 0.66) : az(0.62, 0.80), a = i * 2.39996 + az(-0.1, 0.1), l = (i < 20 ? az(40, 74) : az(26, 74)); x.globalAlpha = i < 20 ? 0.5 : 1; x.save(); x.translate(128 + Math.cos(a) * f * 128, 128 + Math.sin(a) * f * 128); x.rotate(a * 3); x.drawImage(i & 1 ? t.a : t.b, -l / 2, -l / 2, l, l); x.restore(); }
  return c;
}
/** La onda: un anillo de polvo que corre a ras de piso y se frena. Un círculo en el piso se ve como una elipse: la mitad del fondo va detrás de la bola y la otra, delante. */
function pintaAnillo(ctx) {
  const b = this.b, t = b.t, q = Sitio.donde(b), d = Math.hypot(q.x, q.z) || 1, R = Math.min(b.r * alcance(t), d - 1.1), k = 1 - t / ANILLO; if (R < 0.3) return;
  const ux = q.x / d * R, uz = q.z / d * R; if (!proyectar(q.x + ux, -OJO, q.z + uz, p, 0.3) || !proyectar(q.x - ux, -OJO, q.z - uz, p1, 0.3)) return;
  const im = rueda(b.pol), x = (p.x + p1.x) / 2, y = (p.y + p1.y) / 2, h = (p1.y - p.y) / 2 * 1.3, w = b.ss * d * R / Math.sqrt(d * d - R * R) * 1.3, alto = (0.10 + 0.22 * Math.min(1, t * 2)) * b.ss, f = this.f > 0 ? 0 : 1, a = Math.min(1, t * 16, k * 1.4);
  for (let i = 0; i < (calidad() && t < 0.6 ? 2 : 1); i++) { ctx.globalAlpha = a * (i ? Math.min(0.5, (0.6 - t) * 2) : 0.85); ctx.drawImage(im, 0, f * 128, 256, 128, x - w, y - h + f * h - i * alto * 0.7, w * 2, h); } // la segunda, más arriba: el polvo tiene cuerpo
  ctx.globalAlpha = 1;
}
/** Deja hechos, de a uno, los dibujos que usa la primera explosión: así no da tirón. */
let cola = null;
export function preparar() {
  if (!Arte.listo() || cola) return; const L = cola = [brillo, sombra, () => { const c = document.createElement('canvas'); c.width = c.height = 2; const x = c.getContext('2d'); for (let i = 0; i < 12; i++) Arte.pieza(x, 'fuego' + i, 2, 2); }]; // dibujar una pieza obliga a abrir la hoja entera
  for (let i = 0; i < 3; i++) for (const q of [0, 1]) L.push(() => humoDe(q, i));
  for (const [n, c] of [['piedra', 6], ['lata', 3]]) for (let i = 0; i < c; i++) L.push(() => { caliente(n + i); for (const k of [0.1, 0.25, 0.4]) tonoDe(n + i, k); });
  const paso = () => { const f = L.shift(); if (!f || cola !== L) { if (cola === L) cola = null; return; } try { f(); } catch (e) { /* se hará al usarlo */ } setTimeout(paso, 30); }; setTimeout(paso, 200);
}

// ---------------------------------------------------------------- cada paso y cada cuadro
/** Lo que ya estaba suelto sale rodando desde el centro. Lo que acaba de nacer trae su propio impulso. */
export function empujar(x, y, z, R, F) {
  const q = Sitio.alla(x, z), X = q.x, Z = q.z;
  for (const b of fis.cuerpos) {
    if (b.t === 0) continue; const dx = b.x - X, dz = b.z - Z, d = Math.hypot(dx, dz) || 0.01; if (d >= R) continue;
    const k = (1 - d / R) * F; b.vx += dx / d * k; b.vz += dz / d * k; b.vy += k * 0.38; b.dormido = false; b.quietoT = 0;
  }
}
let sueno = null; // qué hacer cuando un pedazo grande toca el piso
export function alCaer(f) { sueno = f; }
export function actualizar(dt) {
  reloj += dt; fis.paso(dt);
  if ((luzT -= dt) <= 0) { luzT = 0.4; luzCuarto = Sitio.luz(); if (fis.cuerpos.length) { const s = Sitio.superficie(0, 1, 0); techo = s && s.d > 0.3 ? s.d - 0.05 : 99; } }
  for (let i = fis.cuerpos.length - 1; i >= 0; i--) {
    const b = fis.cuerpos[i], D = b.datos;
    if (b.t > VIDA) { fis.quitar(b); continue; }
    moverPedazo(b, D, dt);
    if (!D.s && D.t > 0.05 && b.t > 0.12 && b.y < -OJO + b.r + 0.03) { D.s = 1; if (sueno) sueno(b, D); }
  }
  for (const n of nubes) {
    if (n.t >= n.vida) continue; n.t += dt; if (n.t < 0) continue;
    const fr = Math.exp(-dt * 4.2); n.vx *= fr; n.vz *= fr; n.vy = n.vy * fr + n.sube * dt * 4;
    n.x += n.vx * dt; n.y = Math.max(-OJO + 0.05, n.y + n.vy * dt); n.z += n.vz * dt; n.a += n.va * dt; n.r += n.cr * dt * Math.max(0.12, Math.exp(-n.t * 2.6) * 1.4);
  }
  for (const b of bolas) if (b.t < DURA) b.t += dt;
}
/** Mete en lista lo que se ve y hay que ordenar por distancia con zombis y rivales. */
export function juntar(lista) {
  for (const n of nubes) if (n.t < n.vida && n.t >= 0) { const q = Sitio.donde(n); if (proyectar(q.x, n.y, q.z, p, 0.35)) { n.sx = p.x; n.sy = p.y; n.sr = Math.min(cam.H * 0.7, n.r * p.s); n.prof = p.d; if (n.sr > 1) lista.push(n); } }
  for (const b of bolas) if (b.t < DURA) { const q = Sitio.donde(b); if (proyectar(q.x, b.y, q.z, p, 0.4)) { b.sx = p.x; b.sy = p.y; b.ss = p.s; b.prof = p.d; if (b.piso) b.sp = proyectar(q.x, -OJO, q.z, p2, 0.4) ? p2.y - b.sy : 0; lista.push(b); } if (b.pol && b.t < ANILLO) { const d = q.x * cam.fx - OJO * cam.fy + q.z * cam.fz, R = b.r * alcance(b.t) * 0.7; b.atras.prof = d + R; b.frente.prof = d - R; lista.push(b.atras, b.frente); } }
  for (const b of fis.cuerpos) if (!b.dormido && verPedazo(b)) lista.push(b); // los que vuelan, detrás o delante de cada quien
}
export function dibujarSuelo(ctx, dt) { dibujarHuellas(ctx, dt); dibujarQuietos(ctx); }
export function vaciar() { huellas.length = 0; ch = 0; fis.vaciar(); for (const n of nubes) n.t = 99; for (const b of bolas) b.t = 9; soplo = null; techo = 99; luzT = 0; }
export function soltarDibujos() { cola = null; tenidas.clear(); chicas.clear(); humos.length = 0; halo = mancha = null; for (const k in tonos) delete tonos[k]; tinte = { c: null, piezas: {} }; for (const h of huellas) h.im = null; preparar(); }
export function cuenta() { return { huellas: huellas.length, nubes: nubes.filter((n) => n.t < n.vida).length, pedazos: fis.cuerpos.length }; }
export { huellas as _huellas, fis as _fis, TONO };
