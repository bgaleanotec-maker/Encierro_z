// Cosas que se rompen: barril (explota), caja de madera (se vuelve astillas) y muro de concreto (se come a pedazos,
// y por el hueco pasa la bala). Son láminas de pie en el piso del juego, con su propio lienzo desde el primer daño.
import { cam, OJO, proyectar } from '../world.js';
import * as Z from '../enemies.js';
import { calidad } from '../armas/calidad.js';
import * as Arte from './arte.js';
import * as Sitio from './sitio.js';
import * as Hu from './huellas.js';

const az = (a, b) => a + Math.random() * (b - a), uno = (n) => (Math.random() * n) | 0;
// alto y ancho en metros, lo que aguanta (daño de bala), material
export const TIPOS = {
  barril: { alto: 0.95, ancho: 0.61, vida: 95, mat: 'lata' },
  caja: { alto: 0.80, ancho: 0.89, vida: 85, mat: 'madera' },
  muro: { alto: 0.95, ancho: 1.32, vida: 520, mat: 'concreto' },
};
const cosas = []; // { i, tipo, x, z (arena), vida, roto, lien, huecos, mecha, sx, sy, s, prof, pinta }
export const lista = cosas;
const p = { x: 0, y: 0, d: 0, s: 0 };

/** Pone una cosa en (x, z) alrededor del jugador; con arena = true, en la arena. */
export function poner(tipo, x, z, arena) {
  const q = arena ? { x, z } : Sitio.alla(x, z);
  const o = { i: cosas.length, tipo, T: TIPOS[tipo], x: q.x, z: q.z, vida: TIPOS[tipo].vida, roto: false, lien: null, luz: 0, huecos: [], flojos: [], mecha: -1, golpe: 0, sx: 0, sy: 0, s: 0, prof: 0, vis: false, aparece: 0, pinta: pintar };
  cosas.push(o); return o;
}
export function quitarRotas() { for (let i = cosas.length - 1; i >= 0; i--) if (cosas[i].roto) cosas.splice(i, 1); cosas.forEach((o, i) => { o.i = i; }); }
export function vaciar() { cosas.length = 0; }
export const sanas = () => cosas.reduce((n, o) => n + (o.roto ? 0 : 1), 0);

function lienzo(o) { // su copia de la imagen: con la luz del cuarto, y donde se pintan los daños
  const s = Arte.sitio(o.tipo), k = Sitio.luz(), v = 255 * (0.25 + 0.75 * k);
  o.lien = Arte.tenida(o.tipo, v, v, v); o.luz = k; o.w = s[3]; o.h = s[4]; return o.lien;
}
/** Calcula dónde se ve cada una. */
export function maquetar(dt, sale) {
  for (const o of cosas) {
    o.vis = false; if (o.roto) continue;
    o.aparece = Math.min(1, o.aparece + dt * 3); if (o.golpe > 0) o.golpe = Math.max(0, o.golpe - dt * 6);
    const q = Sitio.aqui(o.x, o.z); if (Math.hypot(q.x, q.z) < 1.1) continue; // en la arena se puede pasar por encima
    if (!proyectar(q.x, -OJO, q.z, p, 0.5)) continue;
    o.s = p.s; o.sx = p.x; o.sy = p.y; o.prof = q.x * cam.fx - OJO * cam.fy + q.z * cam.fz; o.d = Math.hypot(q.x, q.z);
    const w = o.T.ancho * o.s; if (o.sx + w < -40 || o.sx - w > cam.W + 40) continue;
    o.vis = true; if (sale) sale.push(o);
  }
}
let sombra = null;
function pintar(ctx) {
  const o = this, w = o.T.ancho * o.s, h = o.T.alto * o.s;
  if (!sombra) { sombra = document.createElement('canvas'); sombra.width = 64; sombra.height = 32; const c = sombra.getContext('2d'); c.scale(1, 0.5); const g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.55, 'rgba(0,0,0,0.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
  ctx.globalAlpha = o.aparece; ctx.drawImage(sombra, o.sx - w * 0.68, o.sy - w * 0.13, w * 1.36, w * 0.26);
  const im = o.lien || lienzo(o), t = o.golpe > 0 ? Math.sin(o.golpe * 30) * o.golpe * w * 0.012 : 0;
  ctx.drawImage(im, o.sx - w / 2 + t, o.sy - h, w, h); ctx.globalAlpha = 1;
}

/** La cosa que la bala toca primero en ese punto de la pantalla, o null. u, v: dónde (0..1 de la lámina). */
const toque = { o: null, u: 0, v: 0 };
export function tocar(px, py) {
  toque.o = null; let d = Infinity;
  for (const o of cosas) {
    if (!o.vis || o.roto || o.prof >= d) continue;
    const w = o.T.ancho * o.s, h = o.T.alto * o.s, u = (px - o.sx) / w + 0.5, v = (py - o.sy) / h + 1;
    if (u < 0.02 || u > 0.98 || v < 0.02 || v > 1) continue;
    if (o.tipo === 'muro' && o.huecos.some((k) => Math.hypot((u - k.u) * o.T.ancho, (v - k.v) * o.T.alto) < k.r * 0.8)) continue; // por aquí ya no hay muro
    d = o.prof; toque.o = o; toque.u = u; toque.v = v;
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
  const { o, u, v } = k, T = o.T; if (!o.lien) lienzo(o);
  const c = o.lien.getContext('2d'), m = o.w / T.ancho, X = u * o.w, Y = v * o.h, q = Sitio.aqui(o.x, o.z), l = Math.hypot(q.x, q.z) || 1;
  o.vida -= dano; o.golpe = 1;
  // punto en el mundo, un poco adelante de la lámina
  const lat = (u - 0.5) * T.ancho, y = -OJO + (1 - v) * T.alto, nx = -q.x / l, nz = -q.z / l;
  const s = { x: q.x + cam.rx * lat + nx * 0.12, y, z: q.z + cam.rz * lat + nz * 0.12, nx, ny: 0.1, nz, mat: T.mat, l: false, d: l }, fuerza = Math.min(2, dano / 34);
  if (o.tipo === 'muro') { // mordisco: se quita el pedazo, y el borde queda claro y partido
    const r = Math.min(0.32, 0.125 + dano * 0.0014) * az(0.85, 1.2), R = r * m, n = 'mordisco' + uno(3), cerca = o.huecos.find((h) => Math.hypot((h.u - u) * T.ancho, (h.v - v) * T.alto) < h.r * 0.7);
    const flojo = o.flojos.findIndex((h) => Math.hypot((h.u - u) * T.ancho, (h.v - v) * T.alto) < 0.17), pasa = !!cerca || flojo >= 0 || dano > 60; // el primer tiro lo descascara; el segundo ahí mismo lo atraviesa
    if (cerca) cerca.r = Math.min(0.42, cerca.r + r * 0.35); else if (pasa) { o.huecos.push({ u, v, r }); if (flojo >= 0) o.flojos.splice(flojo, 1); } else o.flojos.push({ u, v });
    c.save(); c.translate(X, Y); c.rotate(Math.random() * 6.28);
    c.globalCompositeOperation = 'source-atop'; Arte.pieza(c, 'concreto' + uno(3), R * (pasa ? 3.4 : 2.2), R * (pasa ? 3.4 : 2.2));
    if (pasa) { c.globalCompositeOperation = 'destination-out'; Arte.pieza(c, n, R * 2.1, R * 2.1); } c.restore();
    Hu.pedazos(...enArena(s), nx * 0.7, 0.4, nz * 0.7, 2.4, 3 + 3 * fuerza, 'concreto', 0.085, false, 1.4);
  } else {
    c.save(); c.globalCompositeOperation = 'source-atop'; c.translate(X, Y); c.rotate(Math.random() * 6.28); const R = (T.mat === 'lata' ? 0.15 : 0.20) * m * (0.85 + 0.2 * fuerza); Arte.pieza(c, T.mat + uno(2), R, R); c.restore();
  }
  const suena = Hu.impacto(s, fuerza, null, true); if (suena && avisa.sonar) avisa.sonar(suena, o);
  if (o.tipo === 'barril' && o.mecha < 0 && o.vida < T.vida * 0.45) o.mecha = 1.5; // quedó prendido: se va solo
  if (o.vida <= 0) avisa.romper(o, true);
}
const E = [0, 0, 0];
function enArena(s) { const q = Sitio.alla(s.x, s.z); E[0] = q.x; E[1] = s.y; E[2] = q.z; return E; }

/** Onda de una explosión: daña lo que alcanza. Los barriles prenden en cadena, uno tras otro. */
export function onda(x, z, R, avisa, mia) {
  for (const o of cosas) {
    if (o.roto) continue; const q = Sitio.aqui(o.x, o.z), d = Math.hypot(q.x - x, q.z - z); if (d > R) continue;
    if (o.tipo === 'barril') { o.mecha = az(0.09, 0.28); o.mia = mia; o.vida = 0; } else if (d < R * 0.75) { if (mia) avisa.romper(o, true); }
  }
}
/** La rompe a la vista (sin sonido ni daño: eso lo hace index.js). */
export function deshacer(o) {
  o.roto = true; if (!Arte.listo()) return; const y = -OJO + o.T.alto * 0.5;
  if (o.tipo === 'barril') { Hu.pedazos(o.x, y, o.z, 0, 1, 0, 4.4, 7, 'lata', 0.15, false, 1.8); return; }
  const madera = o.tipo === 'caja', c = Hu.TONO[o.T.mat], n = [2, 4, 6][calidad()];
  Hu.pedazos(o.x, y, o.z, 0, 0.8, 0, 3.2, madera ? 15 : 16, o.T.mat, madera ? 0.17 : 0.13, false, 2);
  for (let i = 0; i < n; i++) Hu.nube(o.x + az(-0.4, 0.4) * o.T.ancho, y + az(-0.3, 0.3), o.z + az(-0.2, 0.2), az(-0.9, 0.9), az(0, 0.5), az(-0.9, 0.9), 0.22, madera ? 0.4 : 0.62, az(1.8, 3.2), c, false, 0.4, 0.05);
}
const boca = { x: 0, y: 0, d: 0, s: 0 };
/** Barriles prendidos: chorro de fuego y humo, y al acabarse la mecha, romper(). */
export function actualizar(dt, avisa) {
  for (const o of cosas) {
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
export function soltarDibujos() { sombra = null; for (const o of cosas) o.lien = null; }
/** Las rotas, en un número (para quien vuelve a entrar a la sala) y al revés. */
export function rotas() { let n = 0; for (const o of cosas) if (o.roto) n |= 1 << o.i; return n; }
export function ponerRotas(n) { for (const o of cosas) if (n >> o.i & 1) o.roto = true; }
