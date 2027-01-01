// Granadas y bengalas: lanzamiento en parábola, rebotes en el piso, mecha, explosión con daño por área
// (con caída por distancia) y bengala que ilumina y atrae a los zombis.
// Marco del mundo: el del jugador (ojo en el origen, piso en y = -OJO), el mismo que usan zombis y efectos.
//
// Granada: mantener el botón saca el pasador (la mecha corre: "cocinar"), se ve la trayectoria y el radio;
// al soltar se lanza con la mecha que quede. Gesto rápido hacia arriba en el lado del disparo = lanzar sin cocinar.
// Si la mecha se acaba en la mano, explota ahí.
import { cam, proyectar, OJO } from './world.js';
import { wrap } from './aim.js';
import * as Z from './enemies.js';
import { explosion, chispas, destelloPantalla, estallo, sangre, Des } from './fx.js';
import { haptico } from './fx-haptics.js';
import * as S from './audio.js';
import { G, impactoZombi, danarJugador } from './game.js';
import { Mundo } from './fisica.js';
import * as FJ from './fisica-juego.js';
import * as Lugar from './mundo3d/vista.js';
import * as Luz from './armas/destello.js';

export const MECHA = 2.2;       // s
export const RADIO = 3;         // m
export const DANO = 200;        // en el centro, contra zombis
export const DANO_JUGADOR = 90; // en el centro, contra uno mismo
export const BENGALA_T = 8;     // s encendida
export const ATRAE_R = 10;      // m alrededor de la bengala
const VEL = 11, REBOTE = 0.35, R_GRANADA = 0.04;
const piso = () => -OJO; // OJO es un enlace vivo (altura del celular)
const MAX_GRANADAS = 5, MAX_BENGALAS = 2;

export const inv = { granadas: 2, bengalas: 1 };
export const mano = { activo: false, t: 0, pit: 0 };
const MAXO = 8;
export const objetos = [];
for (let i = 0; i < MAXO; i++) objetos.push({ vivo: false, b: null });
// Física (fisica.js, paso fijo 1/120): rebote y fricción en el piso, paredes del cuarto, rodadura y
// choque contra los zombis (cilindros). La trayectoria que se dibuja al apuntar usa la misma física.
const fis = new Mundo({ piso, max: MAXO });
const simW = new Mundo({ piso, max: 1 });
const obst = [];
for (let i = 0; i < 40; i++) obst.push({ x: 0, z: 0, r: 0.3, y0: 0, y1: 1.8, vx: 0, vz: 0 });
function soltarCuerpo(o) { if (o.b) { fis.quitar(o.b); o.b = null; } }
function cuerpoDe(w, o, x, y, z, vx, vy, vz) {
  return w.cuerpo({ x, y, z, vx, vy, vz, r: R_GRANADA, masa: 0.4, rest: REBOTE, fric: 0.55, rod: o && o.tipo === 'bengala' ? 0.9 : 0.4, choca: true, datos: o,
    alChocar: o ? (b, f) => { o.rebotes++; o.golpe = Math.max(o.golpe, Math.min(1, f / 8)); } : null });
}

export function reiniciar() {
  inv.granadas = 2; inv.bengalas = 1;
  mano.activo = false; mano.t = 0;
  for (const o of objetos) { o.vivo = false; o.b = null; }
  fis.vaciar();
}
/** Nueva oleada o zona: +1 granada; cada 2 oleadas, +1 bengala. */
export function reponer(n) {
  if (inv.granadas < MAX_GRANADAS) inv.granadas++;
  if (n % 2 === 0) inv.bengalas = Math.min(MAX_BENGALAS, inv.bengalas + 1);
}
/** Versus: al reaparecer vuelves con al menos 2 granadas y 1 bengala. */
export function reponerReaparicion() {
  inv.granadas = Math.max(2, inv.granadas); inv.bengalas = Math.max(1, inv.bengalas);
}

function puede() {
  return G.estado === 'juego' && !G.caido;
}

// ------------------------------------------------------------ lanzar
/** Saca el pasador (mantener el botón). Devuelve false si no hay granadas o no se puede. */
export function preparar() {
  if (!puede() || mano.activo || inv.granadas <= 0) return false;
  mano.activo = true; mano.t = 0; mano.pit = 0;
  S.sfxPin(); haptico('pin');
  return true;
}
/** Suelta: lanza con la mecha que quede. */
export function soltar() {
  if (!mano.activo) return false;
  mano.activo = false;
  if (!puede()) return false;
  inv.granadas--;
  lanzar('granada', Math.max(0.15, MECHA - mano.t));
  return true;
}
/** Se canceló el toque (rotar la pantalla): si apenas sacó el pasador, lo vuelve a poner; si no, lanza. */
export function cancelar() {
  if (!mano.activo) return;
  if (mano.t < 0.5) { mano.activo = false; mano.t = 0; return; }
  soltar();
}
/** Lanzamiento rápido (gesto hacia arriba): sin cocinar. */
export function lanzarRapido() {
  if (!puede() || mano.activo || inv.granadas <= 0) return false;
  inv.granadas--;
  S.sfxPin();
  lanzar('granada', MECHA);
  return true;
}
export function lanzarBengala() {
  if (!puede() || inv.bengalas <= 0) return false;
  inv.bengalas--;
  lanzar('bengala', BENGALA_T);
  return true;
}

// Sin cupo se recicla la más vieja de los demás (solo se ven). Una propia nunca se quita por una ajena: es la que
// hace el daño.
function libre(remota) {
  let ajena = null, propia = null;
  for (const o of objetos) {
    if (!o.vivo) return o;
    if (o.remota) { if (!ajena || o.t > ajena.t) ajena = o; } else if (!propia || o.t > propia.t) propia = o;
  }
  return ajena || (remota ? null : propia);
}

// Posición de la mano y velocidad de salida según hacia dónde mira la cámara.
const sal = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
function salida() {
  const p = Math.min(1.25, cam.pitch + 0.3);
  const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), cp = Math.cos(p), sp = Math.sin(p);
  sal.x = cam.rx * 0.22 + sy * 0.3; sal.y = -0.28; sal.z = cam.rz * 0.22 + cy * 0.3;
  // mirando hacia abajo se lanza más suave (rodada corta en el cuarto); hacia el frente, lejos
  const v = VEL * (0.62 + 0.38 * Math.max(0, Math.min(1, (cam.pitch + 0.6) / 0.9)));
  sal.vx = sy * cp * v; sal.vy = sp * v; sal.vz = cy * cp * v;
  return sal;
}

function lanzar(tipo, mecha) {
  const s = salida();
  const o = crear(tipo, s.x, s.y, s.z, s.vx, s.vy, s.vz, mecha, false);
  S.sfxLanzar();
  if (tipo === 'bengala') S.sfxBengala(0);
  if (G.modo && G.modo.granadaLanzada) G.modo.granadaLanzada(o);
  return o;
}

function crear(tipo, x, y, z, vx, vy, vz, mecha, remota) {
  const o = libre(!!remota);
  if (!o) return null;
  soltarCuerpo(o);
  o.vivo = true; o.tipo = tipo; o.remota = !!remota;
  o.x = x; o.y = y; o.z = z; o.vx = vx; o.vy = vy; o.vz = vz;
  o.mecha = mecha; o.t = 0; o.rot = Math.random() * 6; o.rebotes = 0; o.quieta = false; o.chispaT = 0; o.golpe = 0; o.vence = 0;
  o.b = cuerpoDe(fis, o, x, y, z, vx, vy, vz);
  return o;
}

/**
 * Granada propia ya en el piso en (x, z) de mi marco, con 'mecha' segundos (trampas de misión, pruebas).
 * Cuenta como lanzada por mí: hace daño y en versus se avisa a los demás.
 */
export function colocar(tipo, x, z, mecha) {
  const o = crear(tipo === 'bengala' ? 'bengala' : 'granada', x, piso() + R_GRANADA, z, 0, 0, 0, mecha === undefined ? MECHA : mecha, false);
  if (G.modo && G.modo.granadaLanzada) G.modo.granadaLanzada(o);
  return o;
}

/** Granada o bengala lanzada por otro jugador (versus), ya en mi marco. Solo se ve y se oye: el daño lo decide quien la lanzó. */
export function agregarRemota(tipo, x, y, z, vx, vy, vz, mecha) {
  const o = crear(tipo === 'bengala' ? 'bengala' : 'granada', x, y, z, vx, vy, vz, Math.max(0.1, mecha), true);
  if (o && o.tipo === 'bengala') S.sfxBengala(Math.sin(wrap(Math.atan2(x, z) - cam.yaw)));
  return o;
}

// ------------------------------------------------------------ física
// Zombis vivos como cilindros (las granadas rebotan en ellos) y paredes del cuarto calibrado. En Guerra no hay
// paredes (modo.sinParedes): los demás están más allá de las de esta casa.
function prepararFisica() {
  const M = Z.mundo;
  const lim = M && M.sala && M.limite && !(G.modo && G.modo.sinParedes) ? M.limite : null;
  fis.limite = lim; simW.limite = lim;
  fis.obstaculos.length = 0;
  for (let i = 0, k = 0; i < Z.enemigos.length && k < obst.length; i++) {
    const e = Z.enemigos[i];
    if (e.muerto || e.pacifico || (e.entra > 0)) continue;
    const ob = obst[k++];
    ob.x = Math.sin(e.a) * e.d; ob.z = Math.cos(e.a) * e.d; ob.r = e.T.ancho * 0.5; ob.y0 = 0; ob.y1 = e.T.alto;
    fis.obstaculos.push(ob);
  }
}
function copiar(o) {
  const b = o.b;
  if (!b) return 0;
  o.x = b.x; o.y = b.y; o.z = b.z; o.vx = b.vx; o.vy = b.vy; o.vz = b.vz;
  o.quieta = b.dormido || (b.enPiso && Math.abs(b.vx) + Math.abs(b.vz) < 0.05);
  const g = o.golpe; o.golpe = 0;
  return g;
}

/**
 * El jugador se movió o giró en la arena (Guerra): lo que está en el aire o en el piso se queda en su sitio del mundo.
 * d: cuánto giró el marco (rad); tx, tz: corrimiento en el marco nuevo.
 */
export function reubicar(d, tx, tz) {
  const c = Math.cos(d), s = Math.sin(d);
  for (const o of objetos) {
    if (!o.vivo) continue;
    girar(o, c, s, tx, tz);
    if (o.b) girar(o.b, c, s, tx, tz);
  }
}
function girar(p, c, s, tx, tz) {
  const x = p.x, vx = p.vx;
  p.x = x * c + p.z * s + tx; p.z = p.z * c - x * s + tz;
  p.vx = vx * c + p.vz * s; p.vz = p.vz * c - vx * s;
}

let atrae = null; // bengala que atrae este cuadro
const prev = new Map();

/** Llamar antes de mover a los zombis (guarda dónde estaban los que la bengala distrae). */
export function antesZombis() {
  prev.clear();
  atrae = null;
  for (const o of objetos) if (o.vivo && o.tipo === 'bengala' && o.t > 0.4 && o.mecha > 0) { atrae = o; break; }
  if (!atrae) return;
  for (const e of Z.enemigos) {
    if (e.muerto || e.pacifico) continue;
    const x = Math.sin(e.a) * e.d, z = Math.cos(e.a) * e.d;
    if (Math.hypot(x - atrae.x, z - atrae.z) < ATRAE_R) prev.set(e, [x, z]);
  }
}
/** Después de mover a los zombis: los distraídos caminan hacia la bengala en vez de hacia ti. */
export function despuesZombis(dt) {
  if (!atrae || !prev.size) return;
  for (const [e, p] of prev) {
    if (e.muerto) continue;
    const dx = atrae.x - p[0], dz = atrae.z - p[1], d = Math.hypot(dx, dz);
    let x = p[0], z = p[1];
    if (d > 0.7) {
      const paso = Math.min(d - 0.7, e.T.vel * (e.aturdido > 0 ? 0.25 : 0.9) * dt);
      x += dx / d * paso; z += dz / d * paso;
    }
    const nd = Math.hypot(x, z);
    if (nd < 1.15) continue; // ya te alcanzó: sigue contigo
    e.a = Math.atan2(x, z); e.d = nd;
    if (Z.mundo.sala && Z.mundo.limite) e.d = Math.min(nd, Math.max(1.15, Z.mundo.limite(e.a))); // sin salirse por la pared
    e.atk = Math.max(e.atk, 0.3);
  }
}

/** Cada cuadro de juego. */
export function actualizar(dt) {
  if (mano.activo) {
    if (!puede()) { mano.activo = false; mano.t = 0; }
    else {
      mano.t += dt;
      const queda = MECHA - mano.t;
      if (queda < 1.2) { mano.pit -= dt; if (mano.pit <= 0) { mano.pit = 0.25; S.sfxPitido(); } }
      if (queda <= 0) { // se cocinó de más: explota en la mano
        mano.activo = false; inv.granadas--;
        const s = salida();
        const o = crear('granada', s.x, s.y, s.z, 0, 0, 0, 0, false);
        explotar(o);
      }
    }
  }
  correrOndas(dt); prepararFisica();
  fis.paso(dt);
  for (const o of objetos) {
    if (!o.vivo) continue;
    o.t += dt;
    const reb = copiar(o);
    o.rot += dt * (o.quieta ? 0 : 9);
    if (reb > 0.1 && o.tipo === 'granada') S.sfxRebote(Math.sin(wrap(Math.atan2(o.x, o.z) - cam.yaw)), reb * Math.max(0.2, 1 - Math.hypot(o.x, o.z) / 20));
    o.mecha -= dt;
    if (o.tipo === 'granada') {
      if (o.mecha <= 0) explotar(o);
    } else {
      o.chispaT -= dt;
      if (o.mecha > 0 && o.chispaT <= 0) { o.chispaT = 0.06; chispas(o.x, o.y, o.z, 2); }
      if (o.mecha < -1.2) { o.vivo = false; soltarCuerpo(o); } // se apagó
    }
  }
}

// ------------------------------------------------------------ explosión
/** Un barril que revienta: lo mismo que una granada, sin que nadie la lance. ajena: el daño lo decide otro celular. */
export function estallar(x, y, z, ajena) { explotar({ x, y, z, vivo: true, remota: !!ajena, b: null }); }
function explotar(o) {
  o.vivo = false;
  soltarCuerpo(o);
  const dist = Math.hypot(o.x, o.y + OJO * 0.5, o.z);
  // un solo permiso para todo lo que alumbra: pantalla, bola de fuego, lugar y figuras (máximo 3 grandes por segundo)
  // destelloMayor (si está) deja que la explosión le gane el turno a los tiros, y cuenta una sola vez aunque el lugar también pregunte
  const fuerte = destelloPantalla(0.03 + 0.15 * Math.max(0, 1 - dist / 6) ** 2, Luz.destelloMayor ? Luz.destelloMayor() === 0 : undefined);
  Lugar.estallido?.(o.x, o.z, 1); estallo.x = o.x; estallo.y = o.y + 0.5; estallo.z = o.z; estallo.k = fuerte ? 1 : 0.3; estallo.en = performance.now();
  if (Des.m) { Des.m.ajena = !!o.remota; Des.m.fuerte = fuerte; }
  explosion(o.x, o.y, o.z, 1);
  if (!(Des.m && Des.m.listo())) FJ.escombros(o.x, o.y, o.z, 10); // con las imágenes ya cargadas, los pedazos los pone huellas.js
  FJ.impulso(o.x, o.y, o.z, RADIO * 1.6, 7); // casquillos, escombros y cuerpos que caen salen volando
  fis.impulso(o.x, o.y, o.z, RADIO, 5);     // y las otras granadas del piso
  const pan = Math.sin(wrap(Math.atan2(o.x, o.z) - cam.yaw));
  if (!(Des.m && Des.m.sonidoExplosion(pan, dist))) S.sfxExplosion(pan, dist);
  haptico(dist < 9 ? 'explosion' : 'explosionLejos');
  G.shake = Math.min(34, G.shake + 30 * Math.max(0.3, 1 - dist / 16));
  if (o.remota) return; // el daño lo decide quien la lanzó
  danoZombis(o.x, o.z); { const w = ondas[co]; co ^= 1; w.t = 0; w.x = o.x; w.z = o.z; }
  // a uno mismo (la explosión no perdona)
  const dj = Math.hypot(o.x, o.z);
  if (dj < RADIO) danarJugador(Math.round(DANO_JUGADOR * Math.pow(1 - dj / RADIO, 0.8)), { fuente: 'granada', yaw: Math.atan2(o.x, o.z) });
  if (G.modo && G.modo.explosion) G.modo.explosion(o.x, o.z, RADIO, o);
}

/** El cuerpo acusa la onda: se dobla si le llega de frente, se arquea si le llega por la espalda (armas3d/coreografia.js). Solo se ve. */
function acusa(e, dx, dz, f) { e.re = { zona: dx * e.wx + dz * e.wz > 0 ? 'cabeza' : 'torso', lado: e.golpeLado, f, s: 0 }; }
// La onda sigue más allá del daño: a los de atrás les llega un poco después y cada vez más débil. No les quita vida, ni los frena, ni los mueve.
const LLEGA_ONDA = 9, V_ONDA = 28, ondas = [{ t: 9, x: 0, z: 0 }, { t: 9, x: 0, z: 0 }]; let co = 0;
function correrOndas(dt) {
  for (const o of ondas) {
    if (o.t * V_ONDA > LLEGA_ONDA) continue; const r0 = Math.max(RADIO, o.t * V_ONDA); o.t += dt; const r1 = Math.min(LLEGA_ONDA, o.t * V_ONDA); if (r1 <= r0) continue;
    for (const e of Z.enemigos) {
      if (e.muerto || e.titere) continue; const dx = Math.sin(e.a) * e.d - o.x, dz = Math.cos(e.a) * e.d - o.z, d = Math.hypot(dx, dz); if (d < r0 || d >= r1) continue;
      const f = 1 - (d - RADIO) / (LLEGA_ONDA - RADIO); e.golpeLado = dx * Math.cos(e.a) - dz * Math.sin(e.a) >= 0 ? -1 : 1; if (!e.re || e.re.s > 0.12) acusa(e, dx, dz, 0.12 + 0.5 * f);
    }
  }
}
/** Daño en área a los zombis con caída por distancia. Devuelve cuántos murieron. */
export function danoZombis(x, z, radio, dano) {
  const R = radio || RADIO, D = dano || DANO;
  let bajas = 0;
  for (let i = Z.enemigos.length - 1; i >= 0; i--) {
    const e = Z.enemigos[i];
    if (e.muerto || e.pacifico) continue;
    const ex = Math.sin(e.a) * e.d, ez = Math.cos(e.a) * e.d;
    const dx = ex - x, dz = ez - z, d = Math.hypot(dx, dz);
    if (d >= R + e.T.ancho * 0.5) continue;
    const k = Math.max(0, 1 - Math.max(0, d - e.T.ancho * 0.5) / R);
    const dmg = Math.round(D * Math.pow(k, 0.8));
    if (dmg <= 0) continue;
    e.hp -= dmg;
    e.flash = Des.m ? 0.03 : 0.1;
    e.aturdido = Math.max(e.aturdido, 0.5 + 0.6 * k);
    e.golpe = 0.22; e.golpeCab = false;
    e.golpeLado = (dx * Math.cos(e.a) - dz * Math.sin(e.a)) >= 0 ? -1 : 1;
    if (k > 0.3) e.pierna = true; // la onda deja cojeando a los que sobreviven
    // onda expansiva: los empuja lejos del centro (se frenan solos en unos cuadros; recorren ~emp metros)
    const emp = 1.6 * k * e.T.empujeRes;
    const ux = d > 0.01 ? dx / d : Math.sin(e.a), uz = d > 0.01 ? dz / d : Math.cos(e.a);
    if (emp > 0) Z.empujon(e, ux * emp * 8, uz * emp * 8);
    if (k < 0.5) sangre(ex * 0.97, -OJO + e.T.alto * 0.5, ez * 0.97, 10, dx / (d || 1), dz / (d || 1), false);
    let murio = false; acusa(e, dx, dz, 0.55 + 0.45 * k);
    if (e.hp <= 0) {
      e.muerto = true; e.tm = 0; e.muerteCab = false; e.lado = e.golpeLado; murio = true; bajas++; e.como = { zona: k > 0.4 ? 'explosion' : 'golpe', fuerza: k, ux, uz }; // de cerca vuela; en la orilla, se desploma
      const v = (2.5 + 4.5 * k) * (Des.m ? 1.35 : 1); e.kx = ux * v; e.kz = uz * v; // la explosión los tumba lejos del centro
    }
    impactoZombi(e, false, murio, dmg, 'explosion');
  }
  return bajas;
}

// ------------------------------------------------------------ dibujo
const tp = { x: 0, y: 0, d: 0, s: 0 };
const tq = { x: 0, y: 0, d: 0, s: 0 };
let sprLuz = null;
export function rehacerDibujos() { sprLuz = sprGranada = null; }
function luz() {
  if (sprLuz || typeof document === 'undefined') return sprLuz;
  sprLuz = document.createElement('canvas');
  sprLuz.width = sprLuz.height = 128;
  const x = sprLuz.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,230,200,1)'); g.addColorStop(0.12, 'rgba(255,90,60,0.85)');
  g.addColorStop(0.45, 'rgba(200,30,20,0.28)'); g.addColorStop(1, 'rgba(120,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return sprLuz;
}

/** Hace ya el dibujo de la luz (si no, en la primera explosión). */
export function precalentar() { luz(); granada(); }

/** Luz de las bengalas sobre el piso (antes que los zombis, para que se vean iluminados por delante). */
export function dibujarLuces(ctx) {
  for (const o of objetos) {
    if (!o.vivo || o.tipo !== 'bengala' || o.mecha <= -1.2) continue;
    if (!proyectar(o.x, o.y, o.z, tp, 0.3)) continue;
    const k = o.mecha > 0 ? 1 : Math.max(0, 1 + o.mecha / 1.2);
    const parp = 0.85 + 0.15 * Math.sin(o.t * 31) * Math.sin(o.t * 17);
    const r = Math.max(30, 4.5 * tp.s) * parp;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.75 * k;
    ctx.drawImage(luz(), tp.x - r, tp.y - r * 0.6, r * 2, r * 1.2);
    ctx.globalAlpha = 0.5 * k;
    const r2 = Math.max(14, 1.4 * tp.s) * parp;
    ctx.drawImage(luz(), tp.x - r2, tp.y - r2, r2 * 2, r2 * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;
}

// La granada, dibujada una vez: cuerpo de fundición con sus gajos, luz de arriba a la izquierda, boca y palanca.
let sprGranada = null;
function granada() {
  if (sprGranada) return sprGranada; const L = 64, c = sprGranada = document.createElement('canvas'); c.width = c.height = L; const x = c.getContext('2d');
  x.translate(L / 2, L * 0.57); const g = x.createRadialGradient(-7, -9, 2, 0, 0, 24); g.addColorStop(0, '#7d8562'); g.addColorStop(0.45, '#454c33'); g.addColorStop(1, '#14170e');
  x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 18, 22, 0, 0, 6.2832); x.fill(); x.save(); x.clip(); x.lineWidth = 1.6;
  for (let i = -2; i <= 2; i++) for (const q of [0, 1]) { x.strokeStyle = q ? 'rgba(170,180,135,0.22)' : 'rgba(6,8,3,0.6)'; x.beginPath(); x.ellipse(q * 1.3, 0, Math.abs(i) * 8 + 0.1, 23, 0, i < 0 ? 1.57 : -1.57, i < 0 ? 4.71 : 1.57); x.stroke(); x.beginPath(); x.ellipse(0, i * 8 - 3 + q * 1.3, 20, 4, 0, 0, 3.1416); x.stroke(); }
  x.restore(); const m = x.createLinearGradient(-6, 0, 7, 0); m.addColorStop(0, '#a9a79b'); m.addColorStop(0.5, '#6c6b62'); m.addColorStop(1, '#2c2b27');
  x.fillStyle = m; x.fillRect(-6, -29, 12, 9); x.strokeStyle = m; x.lineWidth = 4; x.beginPath(); x.moveTo(1, -30); x.lineTo(11, -28); x.quadraticCurveTo(19, -18, 19, -2); x.stroke(); return c;
}
function pintarObjeto(ctx) {
  const o = this; if (!proyectar(o.x, o.y, o.z, tp, 0.25)) return;
  const r = Math.max(2.5, (o.tipo === 'granada' ? 0.055 : 0.04) * tp.s);
  if (o.y < -OJO + 0.5 && proyectar(o.x, -OJO, o.z, tq, 0.25)) { const k = 1 - (o.y + OJO) / 0.5; ctx.globalAlpha = 0.45 * k; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(tq.x, tq.y, r * 1.3, r * 1.3 * Math.min(0.9, OJO / (tq.d || 1)), 0, 0, 6.2832); ctx.fill(); ctx.globalAlpha = 1; } // su sombra: dice a qué altura va
  ctx.save(); ctx.translate(tp.x, tp.y); ctx.rotate(o.rot);
  if (o.tipo === 'granada') {
    const w = r * 3.4; ctx.drawImage(granada(), -w / 2, -w * 0.57, w, w);
    if (Math.sin(o.t * (o.mecha < 0.8 ? 14 : 6) * 3.1416) > 0) { ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(0, -r * 1.35, Math.max(1.5, r * 0.25), 0, 6.2832); ctx.fill(); }
  } else {
    ctx.fillStyle = '#b3261e'; ctx.fillRect(-r * 0.4, -r * 1.6, r * 0.8, r * 3.2);
    if (o.mecha > 0) { ctx.fillStyle = '#fff4e0'; ctx.beginPath(); ctx.arc(0, -r * 1.7, Math.max(2, r * 0.7), 0, 6.2832); ctx.fill(); }
  }
  ctx.restore();
}
// Van en la misma lista que barriles, rivales y pedazos (enemies.js > intercalar), por distancia: antes se pintaban encima de todo.
const orden = [], previa = { lista: null, pintar: null, puesta: false };
const pintarUno = (ctx, f) => { if (f.pinta) f.pinta(ctx); else previa.pintar(ctx, f); };
const lejosPrimero = (a, b) => b.prof - a.prof;
/** Justo antes de dibujar a los zombis, y después de que los demás pusieron lo suyo. */
export function intercalar() {
  let n = 0; for (const o of objetos) if (o.vivo) n++; if (!n) return;
  const I = Z.intercalar; orden.length = 0; if (I.lista) for (const f of I.lista) orden.push(f);
  for (const o of objetos) if (o.vivo) { o.pinta = pintarObjeto; o.prof = o.x * cam.fx - OJO * cam.fy + o.z * cam.fz; orden.push(o); }
  orden.sort(lejosPrimero); previa.lista = I.lista; previa.pintar = I.pintar; previa.puesta = true; I.lista = orden; I.pintar = pintarUno;
}
/** Deja la lista como estaba. Si los zombis no se dibujaron en este cuadro, pinta aquí las granadas. */
export function despues(ctx) {
  if (!previa.puesta) return; previa.puesta = false; const I = Z.intercalar; I.lista = previa.lista; I.pintar = previa.pintar;
  if (!I.hecho) { for (const f of orden) if (f.pinta === pintarObjeto) f.pinta(ctx); } else if (!previa.lista) I.hecho = false;
}
/** La trayectoria mientras se apunta. */
export function dibujar(ctx) { if (mano.activo) dibujarTrayectoria(ctx); }

// Simula el vuelo con la mecha que queda y dibuja puntos + el radio de la explosión donde caería.
function dibujarTrayectoria(ctx) {
  const s = salida();
  simW.vaciar();
  const sim = cuerpoDe(simW, null, s.x, s.y, s.z, s.vx, s.vy, s.vz);
  const total = Math.max(0.15, MECHA - mano.t);
  const dt = 1 / 30;
  ctx.fillStyle = '#ffffff';
  for (let t = 0, i = 0; t < total; t += dt, i++) {
    simW.paso(dt);
    if (i % 2 || t < 0.12) continue; // los primeros puntos, pegados a la mano, se ven fuera de lugar
    if (!proyectar(sim.x, sim.y, sim.z, tp, 0.6)) continue;
    ctx.globalAlpha = 0.85 * (1 - t / (total + 0.5));
    ctx.beginPath(); ctx.arc(tp.x, tp.y, Math.max(1.5, Math.min(6, 0.03 * tp.s)), 0, 6.2832); ctx.fill();
  }
  // radio de la explosión donde caería
  const urg = total < 1 ? 1 : 0;
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = urg ? '#ff3b30' : '#ffcf4a';
  ctx.lineWidth = 2.5;
  ctx.setLineDash ? ctx.setLineDash([8, 6]) : null;
  ctx.beginPath();
  let n = 0;
  for (let j = 0; j <= 28; j++) {
    const a = (j / 28) * 6.2832;
    if (!proyectar(sim.x + Math.cos(a) * RADIO, piso(), sim.z + Math.sin(a) * RADIO, tq, 0.3)) { n = 0; continue; }
    if (n++ === 0) ctx.moveTo(tq.x, tq.y); else ctx.lineTo(tq.x, tq.y);
  }
  ctx.stroke();
  if (ctx.setLineDash) ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

/** Capa de pantalla: granada en la mano y anillo de la mecha alrededor de la mira. */
export function dibujarMano(ctx, W, H, mx, my) {
  if (!mano.activo) return;
  const queda = Math.max(0, MECHA - mano.t), k = queda / MECHA;
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.arc(mx, my, 40, 0, 6.2832); ctx.stroke();
  ctx.strokeStyle = k < 0.45 ? '#ff3b30' : '#ffcf4a';
  ctx.beginPath(); ctx.arc(mx, my, 40, -Math.PI / 2, -Math.PI / 2 + k * 6.2832); ctx.stroke();
  // la granada abajo, en la mano del lado del disparo
  const u = Math.min(W, H) / 10;
  const gx = W - u * 1.6, gy = H - u * 1.2 + Math.sin(mano.t * 3) * 3;
  ctx.fillStyle = '#2f3524';
  ctx.beginPath(); ctx.ellipse(gx, gy, u * 0.55, u * 0.68, -0.25, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#5a6146';
  ctx.beginPath(); ctx.ellipse(gx - u * 0.18, gy - u * 0.22, u * 0.2, u * 0.25, -0.25, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#9a9a92';
  ctx.save(); ctx.translate(gx, gy); ctx.rotate(-0.25);
  ctx.fillRect(-u * 0.16, -u * 0.86, u * 0.32, u * 0.22);
  ctx.fillRect(u * 0.1, -u * 0.8, u * 0.12, u * 0.6); // palanca
  ctx.restore();
}

export function activas() { let n = 0; for (const o of objetos) if (o.vivo) n++; return n; }
