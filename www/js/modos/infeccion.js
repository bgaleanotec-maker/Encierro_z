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
import { polvoChaleco, marcaImpacto, Des } from '../fx.js';
import { vibrar } from '../settings.js';
import { cub } from '../cubrirse.js';

export const MINIMO = 3;        // jugadores para empezar
export const COLOR = '#9be36b';
export const VIDA = 60;         // del zombi (la de un soldado es 100)
export const VUELVE = 4;        // s que tarda un zombi en volver
export const DANO = 40, ALCANCE = 2.1, CADENCIA = 0.8; // zarpazo: daño, m y s entre uno y otro
const PASO = 2.9;               // m/s: apenas más rápido que un soldado moviéndose de lado
const ABRE = 0.75;              // rad a cada lado de la mira que alcanza el zarpazo
const DURA = 0.5;               // s del movimiento de la garra

const garra = { cd: 0, t: 0, lado: 1, fase: 0, cerca: false };
const titeres = new Map(); // id del jugador -> su zombi en enemies.js

/** Caí: desde ahora soy zombi. */
export function convertir() { garra.cd = 0; garra.t = 0; G.recargaT = -1; H.hudZombi(true); preparar(); if (Manos) Manos.entrar(); }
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
  if (!(Des.m && Des.m.chaleco(Math.sin(a) * d * 0.85, -0.4, Math.cos(a) * d * 0.85, Math.sin(a), Math.cos(a), false))) polvoChaleco(Math.sin(a) * d * 0.85, -0.4, Math.cos(a) * d * 0.85, Math.sin(a), Math.cos(a), false); // la presa es un soldado: sin sangre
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
    e.fase += dt * (1.2 + Math.min(4, Math.hypot(f.vx || 0, f.vz || 0)) * 1.5); e.va = Math.hypot(f.vx || 0, f.vz || 0);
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

// ------------------------------------------------------------ mis manos (vista del zombi): garras.js, que llega aparte
let Manos = null, pedidas = false;
/** Al empezar una partida de Infección: trae las manos, para que estén antes de la primera caída. */
export function preparar() {
  if (pedidas) return;
  pedidas = true;
  import('./garras.js').then((m) => { Manos = m; m.preparar(); }, () => { pedidas = false; });
}
const vista = { W: 0, H: 0, t: 0, dt: 0, fase: 0, k: -1, lado: 1, cerca: false, F: 1, abre: 1, sube: 1 };
let antes = 0;
/** Las manos y la mira: un aro que se pone rojo cuando hay alguien al alcance. */
export function dibujarManos(ctx, W, H2) {
  const u = Math.min(W, H2);
  if (Manos) {
    vista.W = W; vista.H = H2; vista.t = G.t; vista.dt = Math.max(0, Math.min(0.05, G.t - antes)); antes = G.t;
    vista.fase = garra.fase; vista.k = garra.t > 0 ? 1 - garra.t / DURA : -1; vista.lado = garra.lado; vista.cerca = garra.cerca;
    Manos.dibujar(ctx, vista);
  }
  const r = u * 0.045, cx = W / 2, cy = H2 / 2;
  ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.stroke();
  ctx.lineWidth = 2.2; ctx.strokeStyle = garra.cerca ? '#ff4a3a' : 'rgba(255,255,255,0.8)'; ctx.stroke();
  if (garra.cd > 0) { ctx.strokeStyle = '#ffcf4a'; ctx.beginPath(); ctx.arc(cx, cy, r + 5, -Math.PI / 2, -Math.PI / 2 + 6.2832 * (1 - garra.cd / CADENCIA)); ctx.stroke(); }
  ctx.restore();
}
