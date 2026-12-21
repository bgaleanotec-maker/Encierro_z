// Modos "Todos contra todos" y "Equipos" (+ opción "mixto": zombis que atacan a todos).
// Arena virtual: cada jugador tiene una posición (x, z en metros) en un plano y un "hacia dónde mira" que sale de
// su propia puntería (giroscopio). Cada quien ve a los demás como soldados a su distancia y rumbo relativos.
// Disparo: lo decide quien dispara (hitscan contra cabeza/cuerpo de los avatares) y manda {t:'hit'} al herido.
// El herido aplica el daño y, si muere, avisa a todos {t:'frag'}. El anfitrión decide el fin (límite o tiempo).
import { coop, enviar, enviarA, conectados, nombreDe } from '../coop.js';
import { G, nuevaPartida, prepararZombis, finPartida, actualizarHud } from '../game.js';
import { aim, wrap } from '../aim.js';
import { cam } from '../world.js';
import * as Z from '../enemies.js';
import * as H from '../hud.js';
import * as S from '../audio.js';
import { danoDesde, textoFlotante, marcaImpacto, sangre } from '../fx.js';
import { vibrar } from '../settings.js';
import { t } from '../i18n.js';
import { reponerMunicion } from '../weapons.js';
import * as Av from '../avatares.js';
import * as Tarjeta from './tarjeta.js';

export const ARENA = 13;             // radio de la arena (m)
export const RADIO_SALIDA = 10;      // los jugadores salen en un círculo de este radio
export const LIMITE = { todos: 15, equipos: 25 };
export const TIEMPO = 300;           // s
export const REAPARECER = 3;         // s
export const INVULNERABLE = 1.6;     // s tras reaparecer
const DANO_PVP = 0.8, CABEZA = 1.8, VEL = 2.6, ESQUIVE = 1.8, ESQUIVE_T = 0.18, ESQUIVE_CD = 1.1;
export const COLOR_EQUIPO = ['#3b82f6', '#ef4444'];
const PALETA = ['#f59e0b', '#22c55e', '#3b82f6', '#ef4444', '#a855f7', '#14b8a6', '#ec4899', '#eab308'];

export const v = {
  modo: 'todos', mixto: false, equipos: {}, colores: {}, limite: 15, tiempo: TIEMPO, t0: 0, restante: TIEMPO,
  yo: { x: 0, z: 0, off: 0, vivo: true, respawnT: 0, invulT: 0, frags: 0, muertes: 0, equipo: 0 },
  mover: 0, esquiveT: 0, esquiveDir: 0, esquiveCd: 0, tiros: 0, avisoT: 0,
  terminado: false, razon: '', tabla: null, acc: new Map(), fragsVistos: new Set(),
};

// ------------------------------------------------------------ preparación (anfitrión)
/** Datos de inicio que reparte el anfitrión: equipos, puntos de salida, colores, límite y tiempo. */
export function preparar(modo, reparto) {
  const ids = Object.keys(reparto);
  const n = ids.length;
  const salidas = {}, colores = {};
  // en equipos, cada equipo sale de un lado del círculo; en todos contra todos, repartidos
  const porEquipo = [[], []];
  ids.forEach((id) => porEquipo[reparto[id] || 0].push(id));
  ids.forEach((id, i) => {
    let ang;
    if (modo === 'equipos') {
      const eq = reparto[id] || 0, lista = porEquipo[eq], j = lista.indexOf(id);
      const abre = Math.min(1.6, 0.45 * (lista.length - 1));
      ang = eq * Math.PI + (lista.length > 1 ? -abre / 2 + abre * j / (lista.length - 1) : 0);
    } else ang = (i / n) * Math.PI * 2;
    salidas[id] = [r1(Math.sin(ang) * RADIO_SALIDA), r1(Math.cos(ang) * RADIO_SALIDA)];
    colores[id] = i % PALETA.length;
  });
  return {
    equipos: modo === 'equipos' ? reparto : {}, salidas, colores,
    limite: LIMITE[modo] || 15, tiempo: TIEMPO,
  };
}
const r1 = (x) => Math.round(x * 10) / 10;
const r2 = (x) => Math.round(x * 100) / 100;

// ------------------------------------------------------------ ganchos del juego
const modo = {
  id: 'versus', sinFin: true, maxVivos: 4,
  invulnerable() { return v.yo.invulT > 0; },
  actualizar, dibujar, indicadores,
  disparo, finDisparo,
  morir() { muerte(''); return true; },
  hud: pintarHud,
  fin() { return resumen(); },
  alSalir() { controles(false); Tarjeta.ocultar(); },
};

export function colorDe(id) {
  if (v.modo === 'equipos') return COLOR_EQUIPO[(id === coop.myId ? v.yo.equipo : ((coop.jugadores.get(id) || {}).equipo)) || 0];
  return PALETA[v.colores[id] || 0];
}
function mismoEquipo(id) {
  if (v.modo !== 'equipos') return false;
  const f = coop.jugadores.get(id);
  return !!f && f.equipo === v.yo.equipo;
}

// ------------------------------------------------------------ inicio
export function empezar(m) {
  v.modo = m.modo === 'equipos' ? 'equipos' : 'todos';
  v.mixto = !!m.mixto;
  v.equipos = m.equipos || {};
  v.colores = m.colores || {};
  v.limite = (m.limite | 0) || LIMITE[v.modo];
  v.tiempo = (m.tiempo | 0) || TIEMPO;
  v.t0 = performance.now(); v.restante = v.tiempo;
  v.terminado = false; v.razon = ''; v.tabla = null; v.acc.clear(); v.fragsVistos.clear();
  v.mover = 0; v.esquiveT = 0; v.esquiveCd = 0; v.tiros = 0;
  for (const k in ultimos) delete ultimos[k];
  const yo = v.yo;
  yo.frags = 0; yo.muertes = 0; yo.vivo = true; yo.respawnT = 0; yo.invulT = INVULNERABLE;
  yo.equipo = v.equipos[coop.myId] | 0;
  for (const f of coop.jugadores.values()) { f.equipo = v.equipos[f.id] | 0; f.frags = 0; f.muertes = 0; f.vivo = true; f.conPos = false; }
  const s = (m.salidas && m.salidas[coop.myId]) || [0, -RADIO_SALIDA];
  yo.x = +s[0] || 0; yo.z = +s[1] || 0;
  for (const f of coop.jugadores.values()) { // posición inicial conocida: se ven desde el primer cuadro
    const p = m.salidas && m.salidas[f.id];
    if (p) { f.x = f.tx = +p[0]; f.z = f.tz = +p[1]; f.a = f.ta = Math.atan2(-f.x, -f.z); f.conPos = true; }
  }
  G.red = null;
  nuevaPartida(false);
  G.modo = modo;
  G.oleada = 5; // armas disponibles desde el inicio (las de la app siguen pidiendo la app)
  mirarAlCentro();
  if (v.mixto) prepararZombis(3, true);
  else { G.porGenerar = 0; G.oleadaActiva = false; G.sinFin = true; }
  S.sfxOleada();
  H.hudBanner(t(v.modo === 'equipos' ? 'vs.equipos' : 'vs.todos'),
    v.modo === 'equipos' ? t('vs.objetivoEquipos', { n: v.limite, equipo: t('vs.equipo' + yo.equipo) }) : t('vs.objetivoTodos', { n: v.limite }), 3200);
  controles(true);
  actualizarHud();
}

/** Gira el mundo para que, al salir, el jugador mire hacia el centro de la arena. */
function mirarAlCentro() {
  const yo = v.yo;
  const haciaCentro = Math.atan2(-yo.x, -yo.z);
  yo.off = wrap(haciaCentro - aim.yaw);
}
/** Hacia dónde miro en el mundo virtual. */
export function miRumbo() { return wrap(aim.yaw + v.yo.off); }

// ------------------------------------------------------------ cada cuadro
function actualizar(dt) {
  const yo = v.yo;
  v.restante = Math.max(0, v.tiempo - (performance.now() - v.t0) / 1000);
  if (coop.host && !v.terminado && v.restante <= 0) terminarPartida('tiempo');
  if (yo.invulT > 0) yo.invulT -= dt;
  if (!yo.vivo) {
    const antes = Math.ceil(yo.respawnT);
    yo.respawnT -= dt;
    if (yo.respawnT <= 0) reaparecer();
    else if (Math.ceil(yo.respawnT) !== antes) H.hudAviso(t('vs.reapareces', { n: Math.ceil(yo.respawnT) }), 1100);
  } else {
    // moverse de lado (y esquivar)
    let d = v.mover * VEL * dt;
    if (v.esquiveT > 0) { const k = Math.min(dt, v.esquiveT); d += v.esquiveDir * (ESQUIVE / ESQUIVE_T) * k; v.esquiveT -= dt; }
    if (d) {
      const W = miRumbo();
      yo.x += Math.cos(W) * d; yo.z += -Math.sin(W) * d;
    }
    // no atravesar a los demás
    for (const f of coop.jugadores.values()) {
      if (!f.conPos || !f.vivo) continue;
      const dx = yo.x - f.x, dz = yo.z - f.z, dd = Math.hypot(dx, dz);
      if (dd < 0.9 && dd > 1e-4) { yo.x += dx / dd * (0.9 - dd); yo.z += dz / dd * (0.9 - dd); }
    }
    const r = Math.hypot(yo.x, yo.z);
    if (r > ARENA) { yo.x *= ARENA / r; yo.z *= ARENA / r; }
  }
  if (v.esquiveCd > 0) v.esquiveCd -= dt;
  // los demás se acercan suave a su última posición conocida
  const k = 1 - Math.exp(-dt * 10);
  for (const f of coop.jugadores.values()) {
    if (!f.conPos) continue;
    f.x += (f.tx - f.x) * k; f.z += (f.tz - f.z) * k;
    f.a = wrap(f.a + wrap(f.ta - f.a) * k);
    if (f.flash > 0) f.flash -= dt;
    if (!f.vivo) f.tm = Math.min(1.5, (f.tm || 0) + dt); else f.tm = 0;
    f.paso = ((f.paso || 0) + Math.min(1, Math.hypot(f.tx - f.x, f.tz - f.z) * 3) * dt * 1.6) % 1;
  }
}

/** Ángulo (marco de la cámara) y distancia de un jugador visto desde mí. */
function relativo(f) {
  const dx = f.x - v.yo.x, dz = f.z - v.yo.z;
  const d = Math.max(0.6, Math.hypot(dx, dz));
  return [wrap(Math.atan2(dx, dz) - v.yo.off), d];
}

const orden = [];
function dibujar(ctx) {
  orden.length = 0;
  for (const f of coop.jugadores.values()) {
    if (!f.conPos || !f.conectado) continue;
    const [a, d] = relativo(f);
    Av.maquetar(f, a, d);
    if (f.vis) orden.push(f);
  }
  orden.sort((p, q) => q.prof - p.prof);
  for (const f of orden) {
    // ¿me mira? (su rumbo apunta hacia mí)
    const haciaMi = Math.atan2(v.yo.x - f.x, v.yo.z - f.z);
    const rel = wrap(f.a - haciaMi);
    Av.dibujar(ctx, f, {
      color: colorDe(f.id), nombre: f.nombre, hp: f.hp, frente: Math.abs(rel) < Math.PI / 2,
      lado: rel >= 0 ? -1 : 1, flash: f.flash > 0, muerto: !f.vivo, tm: f.tm || 0, inv: f.inv && f.vivo, t: G.t, paso: f.paso,
    });
  }
}

function indicadores(ctx) {
  for (const f of coop.jugadores.values()) {
    if (!f.conPos || !f.conectado || !f.vivo || !f.vis && f.wx === undefined) continue;
    if (mismoEquipo(f.id)) continue;
    Av.indicador(ctx, f, colorDe(f.id));
  }
}

// ------------------------------------------------------------ disparo (decide quien dispara)
function disparo(px, py, def) {
  if (!v.yo.vivo || v.terminado) return false;
  let mejor = null, zona = '';
  for (const f of coop.jugadores.values()) {
    if (!f.vis || !f.vivo || !f.conectado || mismoEquipo(f.id)) continue;
    const h = Av.impacto(f, px, py);
    if (h && (!mejor || f.d < mejor.d)) { mejor = f; zona = h; }
  }
  if (!mejor) return false;
  const cabeza = zona === 'cabeza';
  const caida = def.perdigones > 1 ? Math.max(0.35, 1 - Math.max(0, mejor.d - 6) / 14) : 1; // la escopeta pierde a distancia
  const dano = def.dano * DANO_PVP * (cabeza ? CABEZA : 1) * caida;
  const a = v.acc.get(mejor.id) || { dano: 0, cabeza: false };
  a.dano += dano; a.cabeza = a.cabeza || cabeza;
  v.acc.set(mejor.id, a);
  marcaImpacto(cabeza, false);
  const hy = cabeza ? -1.6 + 1.63 : -1.6 + 1.1;
  const kk = (mejor.d - 0.25) / mejor.d;
  sangre(mejor.wx * kk, hy, mejor.wz * kk, cabeza ? 8 : 4, mejor.wx / mejor.d, mejor.wz / mejor.d, cabeza);
  S.sfxImpacto(cabeza, Math.sin(wrap(mejor.ca - cam.yaw)));
  return true;
}

function finDisparo() {
  v.tiros++;
  for (const [id, a] of v.acc) {
    const f = coop.jugadores.get(id);
    if (f && !f.inv) f.hp = Math.max(0, f.hp - a.dano); // se ve de inmediato; su próximo estado lo corrige
    enviarA(id, { t: 'hit', d: Math.round(a.dano), h: a.cabeza ? 1 : 0 });
  }
  v.acc.clear();
}

// ------------------------------------------------------------ red
export function latido() {
  const yo = v.yo;
  // el anfitrión vigila el tiempo también aquí (sigue corriendo aunque tenga la partida en pausa)
  v.restante = Math.max(0, v.tiempo - (performance.now() - v.t0) / 1000);
  if (coop.host && !v.terminado && v.restante <= 0) { terminarPartida('tiempo'); return; }
  enviar({
    t: 'ps', x: r2(yo.x), z: r2(yo.z), a: r2(miRumbo()), p: r2(aim.pitch), hp: Math.max(0, Math.round(G.hp)),
    v: yo.vivo ? 1 : 0, i: yo.invulT > 0 ? 1 : 0, s: v.tiros, f: yo.frags, m: yo.muertes,
  });
  v.tiros = 0;
}

export function recibir(m, from, f) {
  switch (m.t) {
    case 'ps': {
      const x = +m.x, z = +m.z;
      if (!isFinite(x) || !isFinite(z)) break;
      f.tx = x; f.tz = z; f.ta = +m.a || 0; f.tp = +m.p || 0;
      if (!f.conPos) { f.x = x; f.z = z; f.a = f.ta; f.conPos = true; }
      f.hp = m.hp | 0; f.inv = !!m.i;
      const vivo = !!m.v;
      if (vivo && !f.vivo) { f.x = x; f.z = z; } // reapareció: sin deslizarse por la arena
      f.vivo = vivo;
      if (m.s > 0) f.flash = 0.09;
      break;
    }
    case 'hit':
      recibirImpacto(from, f, m);
      break;
    case 'frag':
      registrarFrag(String(m.by || ''), String(m.v || from), String(m.k || ''));
      break;
    case 'vfin':
      if (from === 'host' && Array.isArray(m.tabla)) finalizar(String(m.razon || ''), m.tabla);
      break;
  }
}

function recibirImpacto(from, f, m) {
  const yo = v.yo;
  if (!yo.vivo || yo.invulT > 0 || v.terminado || G.estado !== 'juego' && G.estado !== 'pausa') return;
  if (v.modo === 'equipos' && f.equipo === yo.equipo) return; // fuego amigo apagado
  const dano = Math.max(0, Math.min(250, +m.d || 0));
  if (!dano) return;
  G.hp -= dano;
  G.dolor = 1;
  G.shake = Math.min(20, G.shake + 6 + (m.h ? 4 : 0));
  S.sfxDano();
  vibrar(m.h ? [60, 30, 90] : [40, 30, 60]);
  const [a] = relativo(f);
  danoDesde(a, dano > 40 ? 1.3 : 1);
  if (G.hp <= 0) { G.hp = 0; muerte(from); }
}

let fragN = 0;
/** Morí. by: id de quien me eliminó ('' = zombi o caída). */
function muerte(by) {
  const yo = v.yo;
  if (!yo.vivo) return;
  yo.vivo = false;
  yo.respawnT = REAPARECER;
  G.caido = true; G.hp = 0; G.gatillo = false; G.apuntando = false;
  const k = coop.myId + ':' + (++fragN);
  enviar({ t: 'frag', by, v: coop.myId, k });
  registrarFrag(by, coop.myId, k);
  const quien = by ? nombreDe(by) : '';
  H.hudBanner(by ? t('vs.teElimino', { jugador: quien }) : t('vs.caiste'), t('vs.reapareces', { n: REAPARECER }), 2400);
  vibrar([80, 50, 120]);
}

function registrarFrag(by, victima, k) {
  if (k) { if (v.fragsVistos.has(k)) return; v.fragsVistos.add(k); }
  const yo = v.yo;
  if (victima === coop.myId) yo.muertes++;
  else { const fv = coop.jugadores.get(victima); if (fv) { fv.muertes++; fv.vivo = false; fv.hp = 0; } }
  if (by && by !== victima) {
    if (by === coop.myId) {
      yo.frags++;
      G.puntos += 100; G.bajas++;
      textoFlotante(cam.W / 2, cam.H / 2 - 40, t('vs.mas1'), '#ffcf4a');
      marcaImpacto(false, true);
      S.sfxBaja();
      H.hudAviso(t('vs.eliminaste', { jugador: nombreDe(victima) }), 1800);
    } else {
      const fb = coop.jugadores.get(by);
      if (fb) fb.frags++;
      if (victima !== coop.myId) H.hudAviso(t('vs.feed', { a: nombreDe(by), b: nombreDe(victima) }), 1800);
    }
  } else if (victima !== coop.myId) H.hudAviso(t('vs.feedZombi', { b: nombreDe(victima) }), 1800);
  actualizarHud();
  if (coop.host) revisarFin();
}

function reaparecer() {
  const yo = v.yo;
  // el punto del círculo más lejos de los vivos
  let mejor = null, md = -1;
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
    const r = RADIO_SALIDA - 1 + Math.random() * 2;
    const x = Math.sin(ang) * r, z = Math.cos(ang) * r;
    let dmin = 99;
    for (const f of coop.jugadores.values()) if (f.conPos && f.vivo && !mismoEquipo(f.id)) dmin = Math.min(dmin, Math.hypot(f.x - x, f.z - z));
    if (dmin > md) { md = dmin; mejor = [x, z]; }
  }
  yo.x = mejor[0]; yo.z = mejor[1];
  mirarAlCentro();
  yo.vivo = true; yo.invulT = INVULNERABLE;
  G.caido = false; G.hp = G.max; G.dolor = 0;
  for (const w of G.inv) w.cargador = w.def.cargador;
  reponerMunicion(G.inv);
  for (const e of Z.enemigos) if (!e.muerto && e.d < 6) e.d += 10;
  H.hudAviso(t('vs.reapareciste'), 1500);
  actualizarHud();
}

// ------------------------------------------------------------ fin
function totales() {
  const tot = [0, 0];
  tot[v.yo.equipo] += v.yo.frags;
  for (const f of coop.jugadores.values()) tot[f.equipo | 0] += f.frags;
  return tot;
}
function tablaLocal() {
  const filas = [{ id: coop.myId, nombre: coop.nombre, frags: v.yo.frags, muertes: v.yo.muertes, equipo: v.yo.equipo }];
  for (const f of coop.jugadores.values()) filas.push({ id: f.id, nombre: f.nombre, frags: f.frags, muertes: f.muertes, equipo: f.equipo | 0 });
  filas.sort((a, b) => b.frags - a.frags || a.muertes - b.muertes);
  return filas;
}

function revisarFin() {
  if (v.terminado || !coop.host) return;
  if (v.modo === 'equipos') {
    const tot = totales();
    if (tot[0] >= v.limite || tot[1] >= v.limite) return terminarPartida('limite');
    const hay = [v.yo.equipo === 0, v.yo.equipo === 1];
    for (const f of conectados()) hay[f.equipo | 0] = true;
    if (!hay[0] || !hay[1]) return terminarPartida('solos');
  } else {
    if (v.yo.frags >= v.limite) return terminarPartida('limite');
    for (const f of coop.jugadores.values()) if (f.frags >= v.limite) return terminarPartida('limite');
  }
  if (conectados().length === 0) terminarPartida('solos');
}

function terminarPartida(razon) {
  if (v.terminado) return;
  const tabla = tablaLocal();
  enviar({ t: 'vfin', razon, tabla });
  finalizar(razon, tabla);
}

function finalizar(razon, tabla) {
  if (v.terminado) return;
  v.terminado = true;
  v.razon = razon;
  v.tabla = tabla.slice(0, 8).map((r) => ({
    id: String(r.id), nombre: String(r.nombre || '').slice(0, 24), frags: r.frags | 0, muertes: r.muertes | 0, equipo: r.equipo | 0,
  }));
  if (G.estado === 'juego' || G.estado === 'pausa') finPartida();
}

function resumen() {
  const tabla = v.tabla || tablaLocal();
  const r = { versus: true, modo: v.modo, tabla, yo: coop.myId, razon: v.razon };
  if (v.modo === 'equipos') {
    const tot = [0, 0];
    for (const f of tabla) tot[f.equipo | 0] += f.frags;
    r.equipos = tot;
    r.titulo = tot[0] === tot[1] ? 'vs.empate' : ((tot[0] > tot[1] ? 0 : 1) === v.yo.equipo ? 'vs.ganoTuEquipo' : 'vs.perdioTuEquipo');
  } else {
    const top = tabla[0];
    const empate = tabla.length > 1 && tabla[1].frags === top.frags;
    r.ganador = top ? top.nombre : '';
    r.titulo = empate ? 'vs.empate' : (top && top.id === coop.myId ? 'vs.ganaste' : 'vs.gano');
  }
  if (v.razon === 'anfitrion') r.titulo = 'fin.anfitrionSalio';
  else if (v.razon === 'solos') r.titulo = 'vs.todosSalieron';
  return r;
}

/** Alguien salió de la sala en plena partida. */
export function alSalirJugador(id, nombre) {
  if (G.estado !== 'juego' && G.estado !== 'pausa') return;
  H.hudAviso(t('zona.salio', { jugador: nombre }), 2600);
  if (coop.host) revisarFin();
}

/** El anfitrión se fue: termina con el marcador que conozco. */
export function terminar(razon) { finalizar(razon || 'anfitrion', tablaLocal()); }

export function limpiar() { controles(false); Tarjeta.ocultar(); v.acc.clear(); }

// ------------------------------------------------------------ HUD
const ultimos = {};
function poner(id, txt) {
  if (ultimos[id] === txt || typeof document === 'undefined') return;
  const e = document.getElementById(id);
  if (e) { e.textContent = txt; ultimos[id] = txt; }
}
function reloj(s) { const n = Math.ceil(s); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; }

function pintarHud() {
  if (v.modo === 'equipos') {
    const tot = totales();
    poner('oleadaTexto', t('vs.hudEquipos', { a: tot[0], b: tot[1], n: v.limite }));
  } else poner('oleadaTexto', t('vs.hudTodos', { f: v.yo.frags, n: v.limite }));
  poner('quedanTexto', t('vs.tiempo', { t: reloj(v.restante) }));
  const filas = tablaLocal().map((r) => {
    const yo = r.id === coop.myId;
    const f = yo ? null : coop.jugadores.get(r.id);
    const vivo = yo ? v.yo.vivo : (f ? f.vivo : false);
    return {
      nombre: r.nombre, hp: yo ? G.hp : (f ? f.hp : 0), txt: t('vs.fila', { f: r.frags, m: r.muertes }),
      estado: f && !f.conectado ? 'off' : vivo ? 'ok' : 'muerto', color: colorDe(r.id), yo,
    };
  });
  Tarjeta.pintar(filas, t(v.modo === 'equipos' ? 'vs.equipos' : 'vs.todos'), reloj(v.restante));
}

// ------------------------------------------------------------ moverse de lado
/** Mantener: dir -1 (izquierda), 0 (quieto), 1 (derecha). Para botones o teclado. */
export function mover(dir) { v.mover = Math.max(-1, Math.min(1, dir | 0)); }
/** Paso rápido de lado (deslizar el dedo). */
export function esquivar(dir) {
  if (!v.yo.vivo || v.esquiveCd > 0 || G.modo !== modo) return false;
  v.esquiveDir = dir < 0 ? -1 : 1; v.esquiveT = ESQUIVE_T; v.esquiveCd = ESQUIVE_CD;
  return true;
}
/** Para las pruebas y el HUD: posición en la arena. */
export function posicion() { return { x: v.yo.x, z: v.yo.z, rumbo: miRumbo(), vivo: v.yo.vivo }; }

let ui = null;
function controles(on) {
  if (typeof document === 'undefined') return;
  if (!ui && on) {
    Tarjeta.estilos();
    ui = document.createElement('div');
    ui.className = 'md-lado';
    ui.id = 'mdLado';
    const mk = (dir, txt, aria) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = txt; b.setAttribute('aria-label', aria);
      let t0 = 0;
      b.addEventListener('pointerdown', (e) => { if (e.preventDefault) e.preventDefault(); t0 = performance.now(); mover(dir); if (b.classList) b.classList.add('on'); });
      const fin = () => {
        if (v.mover === dir) mover(0);
        if (b.classList) b.classList.remove('on');
        if (t0 && performance.now() - t0 < 180) esquivar(dir); // toque corto = esquive
        t0 = 0;
      };
      b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', fin); b.addEventListener('pointerleave', fin);
      return b;
    };
    ui.appendChild(mk(-1, '◀', t('vs.izquierda')));
    ui.appendChild(mk(1, '▶', t('vs.derecha')));
    document.body.appendChild(ui);
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('keydown', (e) => {
        if (G.modo !== modo || e.repeat) return;
        if (e.code === 'KeyA') mover(-1); else if (e.code === 'KeyD') mover(1);
        else if (e.code === 'KeyZ') esquivar(-1); else if (e.code === 'KeyX') esquivar(1);
      });
      window.addEventListener('keyup', (e) => {
        if ((e.code === 'KeyA' && v.mover < 0) || (e.code === 'KeyD' && v.mover > 0)) mover(0);
      });
    }
  }
  if (ui) ui.hidden = !on;
  if (!on) v.mover = 0;
}
