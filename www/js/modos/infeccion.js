// Infección: regla de Guerra a distancia, de 3 jugadores en adelante. Todos empiezan como soldados y con una vida;
// quien cae vuelve como zombi, sin armas, y caza a los que quedan. Gana el último en pie.
// El zombi camina solo hacia donde mira, se detiene al bajar el celular y ataca de cerca con DISPARAR. Aguanta poco
// y siempre vuelve. Aquí está lo propio del zombi; la partida (vidas, tabla, red) la lleva versus.js, que se pasa en
// 'g' para no importarlo. Los zombis de los demás son títeres de enemies.js: la misma figura del modo Zombis.
import { coop } from '../coop.js';
import { G } from '../game.js';
import { cam } from '../world.js';
import { wrap } from '../aim.js';
import * as Z from '../enemies.js';
import * as H from '../hud.js';
import * as S from '../audio.js';
import { sangre, marcaImpacto } from '../fx.js';
import { vibrar } from '../settings.js';
import { cub } from '../cubrirse.js';

export const MINIMO = 3;        // jugadores para empezar
export const COLOR = '#9be36b';
export const VIDA = 60;         // del zombi (la de un soldado es 100)
export const VUELVE = 4;        // s que tarda un zombi en volver
export const DANO = 40, ALCANCE = 2.1, CADENCIA = 0.8; // zarpazo: daño, m y s entre uno y otro
const PASO = 2.9;               // m/s: apenas más rápido que un soldado moviéndose de lado
const ABRE = 0.75;              // rad a cada lado de la mira que alcanza el zarpazo
const DURA = 0.32;              // s del movimiento de la garra

const garra = { cd: 0, t: 0, lado: 1, fase: 0, cerca: false };
const titeres = new Map(); // id del jugador -> su zombi en enemies.js

/** Caí: desde ahora soy zombi. */
export function convertir() { garra.cd = 0; garra.t = 0; G.recargaT = -1; H.hudZombi(true); }
/** Empieza o termina una partida. */
export function salir() {
  for (const e of titeres.values()) if (!e.muerto) { e.muerto = true; e.tm = 1.6; }
  titeres.clear(); garra.t = garra.cd = 0; garra.cerca = false;
  H.hudZombi(false);
}

/** El soldado que mi zarpazo alcanzaría ahora mismo, o null. */
function presa(g) {
  let mejor = null, md = ALCANCE;
  for (const f of coop.jugadores.values()) {
    if (f.zombi || !f.vivo || !f.conPos || !f.conectado || f.inv) continue;
    const [a, d] = g.relativo(f);
    if (d < md && Math.abs(wrap(a - cam.yaw)) < ABRE) { md = d; mejor = f; }
  }
  return mejor;
}
/** Botón DISPARAR (que ahora dice ATACAR). Se puede dejar apretado. */
export function atacar(g) {
  if (garra.cd > 0) return;
  garra.cd = CADENCIA; garra.t = DURA; garra.lado = -garra.lado;
  g.zarpazo();
  S.sfxGolpe('puno', 0);
  const f = presa(g);
  if (!f) return;
  g.golpear(f, DANO);
  const [a, d] = g.relativo(f);
  sangre(Math.sin(a) * d * 0.85, -0.4, Math.cos(a) * d * 0.85, 10, Math.sin(a), Math.cos(a), false);
  marcaImpacto(false, false); S.sfxGolpe('puno', 1); vibrar(35); G.shake = Math.min(12, G.shake + 5);
}
/** Mi zombi camina hacia donde miro. Con el celular abajo se queda quieto; herido va más lento. */
export function avanzar(dt, g) {
  if (cub.abajo) return;
  const W = g.rumbo(), yo = g.v.yo;
  for (const f of coop.jugadores.values()) { // ya lo tengo encima: no lo empuja
    if (!f.conPos || !f.vivo || f.zombi) continue;
    const dx = f.x - yo.x, dz = f.z - yo.z;
    if (Math.hypot(dx, dz) < 1.3 && Math.sin(W) * dx + Math.cos(W) * dz > 0) return;
  }
  const k = PASO * (G.dolor > 0.3 ? 0.5 : 1) * dt;
  yo.x += Math.sin(W) * k; yo.z += Math.cos(W) * k;
  garra.fase += dt * 5;
}

export function actualizar(dt, g) {
  if (garra.cd > 0) garra.cd -= dt;
  if (garra.t > 0) garra.t = Math.max(0, garra.t - dt);
  const zombi = g.v.yo.zombi;
  garra.cerca = zombi && !!presa(g);
  for (const [id, e] of titeres) { const f = coop.jugadores.get(id); if (!f || !f.zombi || !f.vivo || !f.conectado) { e.muerto = true; e.tm = 0; titeres.delete(id); } }
  for (const f of coop.jugadores.values()) {
    if (!f.zombi || !f.vivo || !f.conPos || !f.conectado) continue;
    let e = titeres.get(f.id);
    if (!e) { e = Z.titere(); if (!e) continue; titeres.set(f.id, e); }
    const [a, d] = g.relativo(f);
    e.a = a; e.d = d; e.pacifico = zombi; // entre zombis no hay flecha roja
    e.fase += dt * (1.2 + Math.min(4, Math.hypot(f.vx || 0, f.vz || 0)) * 1.5);
    if (f.golpeT > 0.86) e.golpe = 0.22;
  }
}
/** Otro zombi atacó: que se le vea. */
export function zarpazoAjeno(f) {
  const e = titeres.get(f.id);
  if (e) { e.lunge = 0.35; S.sfxGemido('walker', Math.sin(wrap(e.a - cam.yaw)), 0.5 * Math.max(0.1, 1 - e.d / 20), e); }
}
/** Para pruebas. */
export function _estado() { return { titeres: titeres.size, cd: garra.cd, cerca: garra.cerca }; }

// ------------------------------------------------------------ mis manos (vista del zombi)
/** Dos brazos podridos que entran desde abajo, y la mira: un aro que se pone rojo cuando hay alguien al alcance. */
export function dibujarManos(ctx, W, H2) {
  const u = Math.min(W, H2), vert = H2 > W;
  const g = garra.t > 0 ? Math.sin(Math.PI * (1 - garra.t / DURA)) : 0;
  for (const s of [-1, 1]) {
    const q = s === garra.lado ? g : 0, b = Math.sin(garra.fase + (s > 0 ? 1.6 : 0)) * u * 0.012;
    const hx = W / 2 + s * u * (0.27 - 0.24 * q), hy = H2 * (vert ? 0.80 : 0.76) + b - u * 0.22 * q;
    const bx = W / 2 + s * u * (0.52 - 0.1 * q), by = H2 + u * 0.12;
    brazo(ctx, bx, by, hx, hy, u * 0.05, s, q);
  }
  const r = u * 0.045, cx = W / 2, cy = H2 / 2;
  ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.stroke();
  ctx.lineWidth = 2.2; ctx.strokeStyle = garra.cerca ? '#ff4a3a' : 'rgba(255,255,255,0.8)'; ctx.stroke();
  if (garra.cd > 0) { ctx.strokeStyle = '#ffcf4a'; ctx.beginPath(); ctx.arc(cx, cy, r + 5, -Math.PI / 2, -Math.PI / 2 + 6.2832 * (1 - garra.cd / CADENCIA)); ctx.stroke(); }
  ctx.restore();
}
// Piel muerta con luz desde arriba, en los tonos de la figura 3D del zombi: oscuros, para que no brillen en la noche.
function brazo(ctx, bx, by, hx, hy, e, s, q) {
  const a = Math.atan2(hy - by, hx - bx), nx = -Math.sin(a), ny = Math.cos(a), L = Math.hypot(hx - bx, hy - by), P = (l, w) => [bx + Math.cos(a) * L * l + nx * e * w, by + Math.sin(a) * L * l + ny * e * w];
  const piel = (x0, y0, x1, y1) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#1d1f1a'); g.addColorStop(0.34, '#5d5f4e'); g.addColorStop(0.5, '#74745f'); g.addColorStop(0.7, '#4b4d3f'); g.addColorStop(1, '#161814'); return g; };
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // antebrazo: ancho en el codo, delgado en la muñeca
  ctx.fillStyle = piel(...P(0.5, 1.7), ...P(0.5, -1.7)); ctx.beginPath();
  ctx.moveTo(...P(0, 1.8)); ctx.bezierCurveTo(...P(0.35, 2.1), ...P(0.7, 1.05), ...P(1, 0.82)); ctx.lineTo(...P(1, -0.82)); ctx.bezierCurveTo(...P(0.7, -1.05), ...P(0.35, -2.1), ...P(0, -1.8)); ctx.closePath(); ctx.fill();
  // tendones, mugre y heridas viejas
  ctx.strokeStyle = 'rgba(18,20,15,0.55)'; ctx.lineWidth = e * 0.1; ctx.beginPath();
  for (const k of [-0.42, 0.05, 0.5]) { ctx.moveTo(...P(0.38, k * 1.7)); ctx.quadraticCurveTo(...P(0.7, k * 1.2), ...P(1, k)); } ctx.stroke();
  for (let i = 0; i < 9; i++) { const m = Math.sin(i * 12.9 + s) * 0.5 + 0.5, w = Math.sin(i * 7.7 + s * 2) * 0.55; ctx.fillStyle = i % 3 ? 'rgba(20,18,13,0.35)' : 'rgba(74,14,12,0.55)'; ctx.beginPath(); ctx.ellipse(...P(0.35 + 0.6 * m, w), e * (0.18 + 0.2 * m), e * 0.12, a + i, 0, 6.2832); ctx.fill(); }
  ctx.fillStyle = '#2b0707'; ctx.beginPath(); ctx.ellipse(...P(0.6, 0.2 * s), e * 1.05, e * 0.42, a, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#651311'; ctx.beginPath(); ctx.ellipse(...P(0.6, 0.12 * s), e * 0.82, e * 0.24, a + 0.05, 0, 6.2832); ctx.fill();
  // manga de cuadros, rota
  ctx.fillStyle = '#35110f'; ctx.beginPath(); ctx.moveTo(...P(-0.05, 2.3));
  for (let i = 0; i <= 8; i++) ctx.lineTo(...P(0.3 + (i % 2 ? 0.09 : 0) + 0.03 * Math.sin(i * 5), 2.2 - i * 0.55)); ctx.lineTo(...P(-0.05, -2.3)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(10,8,8,0.6)'; ctx.lineWidth = e * 0.28; ctx.beginPath(); for (const k of [-1.2, 0, 1.2]) { ctx.moveTo(...P(0, k)); ctx.lineTo(...P(0.27, k)); } for (const l of [0.08, 0.2]) { ctx.moveTo(...P(l, 1.6)); ctx.lineTo(...P(l, -1.6)); } ctx.stroke();
  // mano y dedos en garra: borde oscuro, cuerpo y luz arriba
  ctx.translate(hx, hy); ctx.rotate(a + Math.PI / 2 - s * 0.25 * q);
  const D = [];
  for (let i = 0; i < 5; i++) {
    const pul = i === 4, x0 = pul ? -s * e * 0.8 : (i - 1.5) * e * 0.52, y0 = pul ? -e * 0.25 : -e * 1.15;
    const x1 = pul ? -s * e * 1.45 : x0 * 1.4, y1 = pul ? -e * 1.05 : -e * (2.35 - Math.abs(i - 1.5) * 0.2); D.push([x0, y0, x1, y1, x1 - s * e * 0.28, y1 - e * (pul ? 0.45 : 0.85) + e * 0.8 * q]);
  }
  const dedos = (color, w, dx) => { ctx.strokeStyle = color; ctx.lineWidth = e * w; ctx.beginPath(); for (const [x0, y0, x1, y1, x2, y2] of D) { ctx.moveTo(x0 + dx, y0); ctx.lineTo(x1 + dx, y1); ctx.lineTo(x2 + dx, y2); } ctx.stroke(); };
  dedos('#15160f', 0.52, 0);
  ctx.fillStyle = piel(-e * 1.1, 0, e * 1.1, 0); ctx.beginPath(); ctx.ellipse(0, -e * 0.45, e * 1.02, e * 1.12, 0, 0, 6.2832); ctx.fill();
  dedos('#4e5041', 0.38, 0); dedos('rgba(134,132,108,0.55)', 0.13, -s * e * 0.06);
  ctx.fillStyle = 'rgba(16,17,12,0.6)'; for (const [x0, y0, x1, y1] of D) { ctx.beginPath(); ctx.ellipse(x0, y0, e * 0.2, e * 0.13, 0, 0, 6.2832); ctx.ellipse(x1, y1, e * 0.17, e * 0.1, 0, 0, 6.2832); ctx.fill(); }
  for (const [, , , , x2, y2] of D) { ctx.fillStyle = '#0d0d0a'; ctx.beginPath(); ctx.moveTo(x2 - e * 0.15, y2); ctx.lineTo(x2 + e * 0.15, y2); ctx.lineTo(x2 - s * e * 0.08, y2 - e * 0.55); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = 'rgba(88,14,12,0.75)'; ctx.beginPath(); ctx.ellipse(e * 0.15, -e * 0.6, e * 0.5, e * 0.26, 0.5, 0, 6.2832); ctx.fill();
  dedos('rgba(96,12,10,0.35)', 0.2, s * e * 0.05); // sangre seca
  ctx.restore();
}
