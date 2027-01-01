// Cosas que se rompen: barril (explota), caja de madera (se vuelve astillas) y muro de concreto (se come a pedazos,
// y por el hueco pasa la bala). Están quietas en el mundo, cada una con su giro: con 3D son mallas (cosas3d.js) y lo que
// recibe la bala es ese mismo cuerpo; sin 3D, la lámina de siempre, de frente al jugador.
import { cam, OJO, proyectar } from '../world.js';
import * as Z from '../enemies.js';
import { calidad } from '../armas/calidad.js';
import * as Arte from './arte.js';
import * as Sitio from './sitio.js';
import * as Hu from './huellas.js';
import * as C3 from './cosas3d.js';
import * as Tr from './trozos.js';
import { MEDIDA } from './hechuras.js';
import * as Lugar from '../mundo3d/vista.js';

const az = (a, b) => a + Math.random() * (b - a), uno = (n) => (Math.random() * n) | 0;
// alto y ancho en metros, lo que aguanta (daño de bala), material
export const TIPOS = {
  barril: { alto: 0.95, ancho: 0.61, vida: 95, mat: 'lata' },
  caja: { alto: 0.80, ancho: 0.89, vida: 85, mat: 'madera' },
  muro: { alto: 0.95, ancho: 1.32, vida: 520, mat: 'concreto' },
};
const cosas = []; // { i, tipo, x, z (arena), vida, roto, lien, huecos, danos, mecha, sx, sy, s, prof, pinta }
const mc = MEDIDA.caja, mb = MEDIDA.barril, mm = MEDIDA.muro;
let CORRE = Lugar.corre(); // la sombra cae hacia donde las de figuras.js
const BASE = { caja: [mc.w / 2, mc.d / 2, 0.01, mc.h], barril: [mb.r, mb.r, mb.r, mb.h], muro: [mm.w / 2, mm.d / 2, 0.02, mm.h] }; // huella en el piso y alto, para la sombra
const PARTE = { caja: 3, barril: 5, muro: 0.8 };  // cuántos grados se inclina con un tiro fuerte
const semilla = (a, b) => { const q = Math.sin(Math.abs(a) * 127.1 + Math.abs(b) * 311.7) * 43758.5453; return q - Math.floor(q); }; // la misma en todos los celulares, y en la cosa y su reflejo
export const lista = cosas;
const p = { x: 0, y: 0, d: 0, s: 0 };

/** Pone una cosa en (x, z) alrededor del jugador; con arena = true, en la arena. */
export function poner(tipo, x, z, arena) {
  const q = arena ? { x, z } : Sitio.alla(x, z);
  const o = { i: cosas.length, tipo, T: TIPOS[tipo], x: q.x, z: q.z, vida: TIPOS[tipo].vida, roto: false, lien: null, luz: 0, huecos: [], flojos: [], mecha: -1, golpe: 0, sx: 0, sy: 0, s: 0, prof: 0, vis: false, aparece: 0, pinta: pintar,
    danos: [], ver: 0, n: -1, y: 0, q: null, giro3: 0, giro: 0, som: BASE[tipo], mueve: false, cx: 0, cz: 0, foto: null, inc: 0, vinc: 0, ix: 0, iz: 1, de: null };
  // de frente al jugador (o al centro de la arena, que es lo que hay que tapar), con un giro propio: así se ven dos lados y la tapa
  const r = semilla(o.x, o.z), frente = arena ? Math.atan2(o.x, o.z) : Math.atan2(-x, -z), g = frente + (tipo === 'caja' ? (r < 0.5 ? -1 : 1) * (0.40 + 0.35 * r) : tipo === 'muro' ? (r - 0.5) * 0.7 : r * 6.28);
  o.giro3 = o.giro = Math.PI - g; o.q = Tr.giro(0, 1, 0, o.giro3); cosas.push(o); return o;
}
export function quitarRotas() { Tr.despedir(); for (let i = cosas.length - 1; i >= 0; i--) if (cosas[i].roto) cosas.splice(i, 1); cosas.forEach((o, i) => { o.i = i; }); }
export function vaciar() { cosas.length = 0; Tr.vaciar(); }
export const sanas = () => cosas.reduce((n, o) => n + (o.roto ? 0 : 1), 0);

// ---------------------------------------------------------------- sin 3D: la lámina, con la luz del lugar
const FL = { n: [0, 0, 0], a: 0, l: [1, 1, 1] };
/** Su copia de la imagen (o.lien: con los daños) y la que se ve (o.vista: además, con la luz de donde está). */
function lienzo(o) { const s = Arte.sitio(o.tipo); o.lien = o.tipo === 'caja' ? Arte.rellena('caja') : Arte.tenida(o.tipo, 255, 255, 255); o.w = s[3]; o.h = s[4]; o.vista = null; for (const d of o.danos) marcar(o, d); return o.lien; }
function lamina(o) {
  const im = o.lien || lienzo(o), q = Sitio.aqui(o.x, o.z), si = Lugar.figura(q.x, q.z, FL), k = si ? (o.tipo === 'muro' ? 0.60 : 0.72) : 0.25 + 0.75 * Sitio.luzCasa(), ti = si ? Lugar.tinte() : null, me = (FL.l[0] + FL.l[1] + FL.l[2]) / 3, t = si ? FL.l.map((v, i) => (v * 0.15 + me * 0.85) * (ti ? ti[i] : 0.7)) : Sitio.tono(), a = si ? FL.a : 0, b = k * (t[0] + t[1] + t[2]) / 3;
  const ya = performance.now(); if (o.vista && o.vver === o.ver && (Math.abs(b - o.luz) < 0.07 * o.luz + 0.01 || ya - o.vt < 110)) return o.vista; // mientras cambia la luz de una explosión, unas nueve veces por segundo bastan
  o.vt = ya;
  const v = o.vista || (o.vista = document.createElement('canvas')); if (v.width !== o.w || v.height !== o.h) { v.width = o.w; v.height = o.h; } o.luz = b; o.vver = o.ver; const x = v.getContext('2d'), c = (i) => Math.min(255, 255 * k * t[i]) | 0;
  x.globalCompositeOperation = 'copy'; x.drawImage(im, 0, 0); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#000'; x.fillRect(0, 0, o.w, o.h); x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${c(0)},${c(1)},${c(2)})`; x.fillRect(0, 0, o.w, o.h);
  if (a > 0.01) { x.globalCompositeOperation = 'source-over'; x.fillStyle = `rgba(${FL.n[0] * 255 | 0},${FL.n[1] * 255 | 0},${FL.n[2] * 255 | 0},${a})`; x.fillRect(0, 0, o.w, o.h); }
  x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0);
  if (o.roto) { x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; x.beginPath(); x.moveTo(0, 0); for (let i = 0; i <= 11; i++) x.lineTo(i / 11 * o.w, o.h * (0.74 - 0.20 * semilla(i + 1, o.i))); x.lineTo(o.w, 0); x.fill(); } // rota, queda la parte de abajo
  x.globalCompositeOperation = 'source-over'; return v;
}
/** Un daño pintado en la lámina. d: { u, v, tam (m), pieza, hueco } */
function marcar(o, d) {
  const c = o.lien.getContext('2d'), m = o.w / o.T.ancho, R = d.tam * m; c.save(); c.translate(d.u * o.w, d.v * o.h); c.rotate(d.a); c.globalCompositeOperation = 'source-atop'; Arte.pieza(c, d.pieza, R, R);
  if (d.hueco) { c.globalCompositeOperation = 'destination-out'; Arte.pieza(c, d.hueco, R * 0.62, R * 0.62); } c.restore();
}

// ---------------------------------------------------------------- dónde se ve cada una
/** Dónde queda una cosa o un pedazo en la pantalla. false = no se ve. */
function ubicar(o, ancho) {
  const q = Sitio.aqui(o.x, o.z); o.d = Math.hypot(q.x, q.z); if (o.d < 1.1) return false; // en la arena se puede pasar por encima
  if (!proyectar(q.x, -OJO, q.z, p, 0.5)) return false;
  o.s = p.s; o.sx = p.x; o.sy = p.y; o.prof = q.x * cam.fx - OJO * cam.fy + q.z * cam.fz; const w = ancho * o.s; return o.sx + w >= -40 && o.sx - w <= cam.W + 40;
}
function ver() { for (const o of cosas) o.vis = !o.roto && ubicar(o, o.T.ancho); for (const t of Tr.lista) t.vis = ubicar(t, 0.9); }
const aFoto = [];
/** En la capa del piso: fotos de lo que cambió (cosas3d.js) y sombras de los pedazos. */
export function suelo(ctx, dt) {
  if (!cosas.length && !Tr.lista.length) return; ver(); const t3 = C3.abrir(); aFoto.length = 0;
  CORRE = Lugar.corre();
  if (t3) { for (const o of cosas) if (o.vis) aFoto.push(o); for (const t of Tr.lista) if (t.vis) aFoto.push(t); C3.fotografiar(aFoto, ctx.canvas ? ctx.canvas.width / cam.W : 1); Tr.sombras(ctx, CORRE); } else if (Tr.lista.length) Tr.vaciar();
}
/** Calcula dónde se ve cada una. */
export function maquetar(dt, sale) {
  ver(); const plana = !C3.activa(); for (const o of cosas) { if (o.roto) { if (plana && sale && o.tipo !== 'barril' && ubicar(o, o.T.ancho)) sale.push(o); continue; } o.aparece = Math.min(1, o.aparece + dt * 3); if (o.golpe > 0) o.golpe = Math.max(0, o.golpe - dt * 6); if (o.vis && sale) sale.push(o); }
  if (sale) for (const t of Tr.lista) if (t.vis) sale.push(t);
}
function pintar(ctx) {
  const o = this, a = o.aparece * Math.min(1, (o.d - 1.1) / 0.2); if (C3.activa() && C3.pintar(ctx, o, a)) return;
  const w = o.T.ancho * o.s, h = o.T.alto * o.s, q = Sitio.aqui(o.x, o.z), b = BASE[o.tipo], x = q.x, z = q.z;
  Arte.sombraPiso(ctx, x + CORRE[0] * 0.5, z - CORRE[1] * 0.5, cam.rx, cam.rz, b[0] * 1.15, b[1] * 1.3, o.tipo === 'barril', 0.55 * a); Arte.sombraPiso(ctx, x, z, cam.rx, cam.rz, b[0] * 1.02, Math.min(0.16, b[1]), o.tipo === 'barril', 0.85 * a);
  const im = lamina(o), t = o.golpe > 0 ? Math.sin(o.golpe * 30) * o.golpe * w * 0.012 : 0; ctx.globalAlpha = a; ctx.drawImage(im, o.sx - w / 2 + t, o.sy - h, w, h); ctx.globalAlpha = 1;
}

/** La cosa que la bala toca primero en ese punto de la pantalla, o null. u, v: dónde (0..1 de la lámina). */
const toque = { o: null, u: 0, v: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, px: 0, py: 0, pz: 0, dx: 0, dy: 0, tres: false };
// Contra el cuerpo en 3D: la recta de la bala, en los ejes de la cosa. Devuelve a cuántos metros pega, o -1.
const RY = { o: [0, 0, 0], d: [0, 0, 0], n: [0, 0, 0], co: 1, si: 0 };
function rayo(o, D) {
  const q = Sitio.aqui(o.x, o.z), g = o.giro3 + Math.atan2(Sitio.marco.s, Sitio.marco.c), co = Math.cos(g), si = Math.sin(g), { o: P, d: d, n } = RY, x = -q.x, z = q.z; RY.co = co; RY.si = si;
  P[0] = x * co - z * si; P[1] = OJO; P[2] = x * si + z * co; d[0] = D.x * co + D.z * si; d[1] = D.y; d[2] = D.x * si - D.z * co; const B = BASE[o.tipo]; n[0] = n[1] = n[2] = 0;
  if (o.tipo === 'barril') {
    const a = d[0] * d[0] + d[2] * d[2], b = P[0] * d[0] + P[2] * d[2], c = P[0] * P[0] + P[2] * P[2] - B[0] * B[0], s = b * b - a * c; if (d[1] < 0) { const t = (B[3] - P[1]) / d[1]; if (t > 0 && Math.hypot(P[0] + d[0] * t, P[2] + d[2] * t) < B[0]) { n[1] = 1; return t; } }
    if (s < 0) return -1; const t = (-b - Math.sqrt(s)) / a, y = P[1] + d[1] * t; if (t < 0 || y < 0 || y > B[3]) return -1; n[0] = (P[0] + d[0] * t) / B[0]; n[2] = (P[2] + d[2] * t) / B[0]; return t;
  }
  let t0 = -1e9, t1 = 1e9, k = 0; const fondo = B[1] * (o.tipo === 'muro' ? 0.86 : 1); // el muro es más angosto arriba
  for (let i = 0; i < 3; i++) { const lo = i === 0 ? -B[0] : i === 1 ? 0 : -fondo, hi = i === 0 ? B[0] : i === 1 ? B[3] : fondo; if (Math.abs(d[i]) < 1e-9) { if (P[i] < lo || P[i] > hi) return -1; continue; } let a = (lo - P[i]) / d[i], b = (hi - P[i]) / d[i]; if (a > b) { const c = a; a = b; b = c; } if (a > t0) { t0 = a; k = i; } if (b < t1) t1 = b; }
  if (t0 > t1 || t0 < 0) return -1; n[k] = d[k] > 0 ? -1 : 1; return t0;
}
export function tocar(px, py) {
  toque.o = null; let d = Infinity; const tres = C3.activa(), D = Sitio.direccion(px, py);
  for (const o of cosas) {
    if (!o.vis || o.roto || o.prof >= d) continue;
    if (tres) {
      const t = rayo(o, D); if (t < 0) continue; const { o: P, d: R, n } = RY, B = BASE[o.tipo], x = P[0] + R[0] * t, y = P[1] + R[1] * t, z = P[2] + R[2] * t, dx = Math.abs(R[2]) > 0.3 ? R[0] / R[2] : 0, dy = Math.abs(R[2]) > 0.3 ? R[1] / R[2] : 0, mx = x - z * dx, my = y - z * dy; // (mx, my): por dónde cruza el centro del muro
      if (o.tipo === 'muro' && o.huecos.some((k) => Math.hypot(mx - k.x, my - k.y) < k.r * 0.8)) continue; // por aquí ya no hay muro
      d = o.prof; Object.assign(toque, { o, u: (o.tipo === 'muro' ? mx : x) / (B[0] * 2) + 0.5, v: 1 - y / B[3], x, y, z, mx, my, dx, dy, nx: n[0] * RY.co + n[2] * RY.si, ny: n[1], nz: n[0] * RY.si - n[2] * RY.co, px: D.x * t, py: D.y * t, pz: D.z * t, tres }); continue;
    }
    const w = o.T.ancho * o.s, h = o.T.alto * o.s, u = (px - o.sx) / w + 0.5, v = (py - o.sy) / h + 1;
    if (u < 0.02 || u > 0.98 || v < 0.02 || v > 1) continue; const mx = (u - 0.5) * o.T.ancho, my = (1 - v) * o.T.alto;
    if (o.tipo === 'muro' && o.huecos.some((k) => Math.hypot(mx - k.x, my - k.y) < k.r * 0.8)) continue;
    d = o.prof; Object.assign(toque, { o, u, v, x: mx, y: my, z: BASE[o.tipo][1], mx, my, dx: 0, dy: 0, tres });
  }
  return toque.o ? toque : null;
}
/** ¿Hay un zombi delante de esa cosa en ese punto? */
export function zombiAntes(px, py, prof) {
  for (const e of Z.enemigos) if (!e.muerto && e.vis && e.prof < prof && ((px - e.hx) ** 2 + (py - e.hy) ** 2 <= e.hr * e.hr || (px >= e.bx0 && px <= e.bx1 && py >= e.by0 && py <= e.by1))) return true;
  return false;
}

/** Una bala en la cosa. avisa: { romper(o, mia), sonar(mat, o) } */
export function golpear(k, dano, avisa) {
  const { o, u, v } = k, T = o.T, q = Sitio.aqui(o.x, o.z), X = q.x, Z0 = q.z, l = Math.hypot(X, Z0) || 1, fuerza = Math.min(2, dano / 34);
  o.vida -= dano; o.golpe = 1; o.ver++; empujar(o, X / l, Z0 / l, fuerza * (T.mat === 'lata' ? 1 : 0.85));
  // punto en el mundo, un poco adelante de donde pegó
  const lat = (u - 0.5) * T.ancho, nx = k.tres ? k.nx : -X / l, nz = k.tres ? k.nz : -Z0 / l, ny = k.tres && k.ny > 0.5 ? 1 : 0.1;
  const s = k.tres ? { x: k.px + nx * 0.03, y: k.py + ny * 0.02, z: k.pz + nz * 0.03, nx, ny, nz, mat: T.mat, l: false, d: l } : { x: X + cam.rx * lat + nx * 0.12, y: -OJO + (1 - v) * T.alto, z: Z0 + cam.rz * lat + nz * 0.12, nx, ny, nz, mat: T.mat, l: false, d: l };
  if (o.tipo === 'muro') { // mordisco: se quita el pedazo, y el borde queda claro y partido
    const r = Math.min(0.32, 0.125 + dano * 0.0014) * az(0.85, 1.2), cerca = o.huecos.find((h) => Math.hypot(h.x - k.mx, h.y - k.my) < h.r * 0.7);
    const flojo = o.flojos.findIndex((h) => Math.hypot(h.x - k.mx, h.y - k.my) < 0.17), pasa = !!cerca || flojo >= 0 || dano > 60; // el primer tiro lo descascara; el segundo ahí mismo lo atraviesa
    if (cerca) { cerca.r = Math.min(0.42, cerca.r + r * 0.35); cerca.dano.r = cerca.r; }
    else {
      const d = pasa ? { x: k.mx, y: k.my, z: 99, r, dx: k.dx, dy: k.dy } : { x: k.x, y: k.y, z: k.z, r: r * 0.62, dx: 0, dy: 0 }; Object.assign(d, { u, v, a: Math.random() * 6.28, tam: r * (pasa ? 3.4 : 2.2), pieza: 'concreto' + uno(3), hueco: pasa ? 'mordisco' + uno(3) : '' });
      if (pasa) { o.huecos.push({ x: k.mx, y: k.my, r, dano: d }); if (flojo >= 0) { const f = o.flojos.splice(flojo, 1)[0], i = o.danos.indexOf(f.dano); if (i >= 0) o.danos.splice(i, 1); } } else o.flojos.push({ x: k.mx, y: k.my, dano: d });
      anotar(o, d);
    }
    Hu.pedazos(...enArena(s), nx * 0.7, 0.4, nz * 0.7, 2.4, 3 + 3 * fuerza, 'concreto', 0.085, false, 1.4);
  } else anotar(o, { x: k.x, y: k.y, z: k.z, r: (T.mat === 'lata' ? 0.011 : 0.014) * (0.8 + 0.25 * fuerza), dx: 0, dy: 0, u, v, a: Math.random() * 6.28, tam: (T.mat === 'lata' ? 0.15 : 0.20) * (0.85 + 0.2 * fuerza), pieza: T.mat + uno(2), hueco: '' });
  const suena = Hu.impacto(s, fuerza, null, true); if (suena && avisa.sonar) avisa.sonar(suena, o);
  if (o.tipo === 'barril' && o.mecha < 0 && o.vida < T.vida * 0.45) o.mecha = 1.5; // quedó prendido: se va solo
  if (o.vida <= 0) avisa.romper(o, true);
}
/** Guarda un daño para pintarlo. Si no caben más, se olvida el raspón más viejo (un hueco por donde pasa la bala, nunca antes). */
function anotar(o, d) { if (o.danos.length >= C3.DANOS) { const i = o.danos.findIndex((x) => x.z < 50); o.danos.splice(i < 0 ? 0 : i, 1); } o.danos.push(d); if (o.lien) marcar(o, d); }
// El tiro la inclina unos grados y vuelve sola, apoyada en el borde de la base. (x, z): hacia dónde iba la bala, alrededor del jugador.
function empujar(o, x, z, f) { const q = Sitio.alla(x, z), m = Sitio.marco, ax = q.x - m.x, az0 = q.z - m.z; if (o.inc < 0.004) { o.ix = ax; o.iz = az0; o.inc = Math.max(0, o.inc); } o.vinc = Math.min(1, o.vinc + Math.min(1, f)); o.mueve = true; }
function inclinar(o, dt) {
  if (!o.mueve) return; const G = PARTE[o.tipo] * Math.PI / 180; o.inc += o.vinc * dt * 11; o.vinc -= (o.inc * 90 + o.vinc * 9) * dt * 1.25; if (o.inc < 0 && o.vinc < 0) { o.inc = 0; o.vinc *= -0.25; } // cae sobre su base y rebota un poco
  if (o.inc < 0.01 && Math.abs(o.vinc) < 0.05) { o.inc = o.vinc = 0; o.mueve = false; o.ver++; }
  o.y = Math.sin(Math.min(1, o.inc) * G) * BASE[o.tipo][1]; o.q = Tr.sobre(Tr.giro(-o.iz, 0, -o.ix, Math.min(1, o.inc) * G), Tr.giro(0, 1, 0, o.giro3));
}
const E = [0, 0, 0];
function enArena(s) { const q = Sitio.alla(s.x, s.z); E[0] = q.x; E[1] = s.y; E[2] = q.z; return E; }

/** Onda de una explosión: daña lo que alcanza. Los barriles prenden en cadena, uno tras otro. */
export function onda(x, z, R, avisa, mia) {
  C3.estallido(x, z); const c = Sitio.alla(x, z), cx = c.x, cz = c.z;
  for (const o of cosas) {
    if (o.roto) continue; const q = Sitio.aqui(o.x, o.z), d = Math.hypot(q.x - x, q.z - z); if (d > R) { if (!o.roto && d < R * 2.2) empujar(o, (q.x - x) / d, (q.z - z) / d, 1.2 - d / R / 2.2); continue; } o.de = { x: cx, z: cz };
    if (o.tipo === 'barril') { o.mecha = az(0.09, 0.28); o.mia = mia; o.vida = 0; } else if (d < R * 0.75) { if (mia) avisa.romper(o, true); }
    o.de = null;
  }
}
/**
 * La rompe a la vista (sin sonido ni daño: eso lo hace index.js). centro: { x, z } de la explosión, en la arena (como o.x, o.z):
 * los pedazos se alejan de ahí. Sin él, se usa la onda que la está rompiendo; si fue a tiros, se abre hacia los lados.
 */
export function deshacer(o, centro) {
  o.roto = true; o.foto = null; if (!Arte.listo()) return; const y = -OJO + o.T.alto * 0.5, de = o.tipo === 'barril' ? null : centro || o.de;
  o.ver++; const t3 = Tr.romper(o, de), k = t3 ? 0.6 : 1; // con pedazos de verdad hacen falta menos astillas sueltas
  if (o.tipo === 'barril') { Hu.pedazos(o.x, y, o.z, 0, 1, 0, 4.4, 7 * k, 'lata', 0.15 * (t3 ? 0.6 : 1), false, 1.8); return; }
  const madera = o.tipo === 'caja', c = madera ? [158, 138, 112] : Hu.TONO.concreto, q = calidad(), n = [3, 4, 6][q], B = BASE[o.tipo], co = Math.cos(o.giro3), si = Math.sin(o.giro3);
  Hu.pedazos(o.x, y, o.z, 0, 0.8, 0, 3.2, (madera ? 15 : 12) * k, o.T.mat, (madera ? 0.17 : 0.13) * (t3 ? 0.6 : 1), false, 2); if (!madera && q) Hu.pedazos(o.x, y, o.z, 0, 0.8, 0, 2.2, 9, 'concreto', 0.035, false, 2); // gravilla
  // El polvo sale de donde se abre, a lo largo de toda la cosa: primero un chorro corto y tupido, y detrás la nube que se queda baja y se va abriendo
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n * 2 - 1) * B[0], w = az(-1, 1) * B[1], x = u * co + w * si, z = -(w * co - u * si), l = Math.hypot(x, z) || 1, pronto = i % 2 === 0, v = pronto ? az(1.4, 2.6) : az(0.3, 0.8);
    Hu.nube(o.x + x, -OJO + B[3] * az(0.25, 0.85), o.z + z, x / l * v + az(-0.4, 0.4), pronto ? az(0.4, 1.3) : 0, z / l * v + az(-0.4, 0.4), pronto ? 0.12 : 0.22, (madera ? 0.52 : 0.85) * (pronto ? 1 : 0.8), pronto ? az(0.7, 1.2) : az(1.8, 3.0), c, false, pronto ? 1.1 : 0.55, pronto ? 0 : 0.03);
  }
}
const boca = { x: 0, y: 0, d: 0, s: 0 };
/** Barriles prendidos: chorro de fuego y humo, y al acabarse la mecha, romper(). */
export function actualizar(dt, avisa) {
  C3.pasar(dt); Tr.actualizar(dt);
  for (const o of cosas) {
    if (!o.roto) inclinar(o, dt);
    if (o.roto || o.mecha < 0) continue;
    o.mecha -= dt; if (Math.random() < dt * 14) Hu.nube(o.x, -OJO + o.T.alto, o.z, az(-0.2, 0.2), 1.6, az(-0.2, 0.2), 0.08, 0.5, 1.1, Hu.TONO.humo, false, 0.35, 0.3);
    if (o.mecha <= 0) avisa.romper(o, o.mia !== false);
  }
}
export function llamas(ctx) { // el chorro que sale del barril prendido
  for (const o of cosas) {
    if (!o.vis || o.roto || o.mecha < 0 || o.tipo !== 'barril') continue; const q = Sitio.aqui(o.x, o.z);
    if (!proyectar(q.x, -OJO + o.T.alto * 0.9, q.z, boca, 0.5)) continue;
    const l = boca.s * az(0.7, 0.95), h = l * 0.45; ctx.save(); ctx.translate(boca.x, boca.y); ctx.rotate(-1.57 + az(-0.12, 0.12)); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9; Arte.piezaEn(ctx, 'lado' + uno(4), -l * 0.08, -h / 2, l, h); ctx.restore();
  }
}
export function soltarDibujos() { Arte.soltarSombras(); for (const o of cosas) o.lien = o.vista = null; }
/** Las rotas, en un número (para quien vuelve a entrar a la sala) y al revés. */
export function rotas() { let n = 0; for (const o of cosas) if (o.roto) n |= 1 << o.i; return n; }
export function ponerRotas(n) { for (const o of cosas) if (n >> o.i & 1) { o.roto = true; o.ver++; Tr.resto(o); } }
