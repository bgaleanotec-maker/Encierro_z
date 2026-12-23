// Guerra en el mismo cuarto: personas reales que juegan juntas en un mismo espacio y se apuntan de verdad.
// Se apoya en versus.js (vidas, heridas, granadas, bajas, fin, marcador); aquí va lo propio del cuarto:
//   1. Aviso de seguridad.  2. Sincronizar: todos en la misma marca mirando la misma pared, tocan "Sincronizar"
//      (ventana de 5 s). Cada celular guarda su desfase de rumbo (giroscopio) o su origen y rumbo WebXR.
//   3. Ir a tu lugar (solo giroscopio: no hay posición, cada uno tiene un lugar fijo alrededor de la marca).
//   4. Pelea: cada celular manda su pose 10 veces por segundo. Un disparo da si el rayo de la mira pasa
//      dentro de un cono alrededor de la posición estimada del otro (tolerancia según el error). Decide quien
//      dispara; el herido lo confirma con su propio historial de poses. Opcional: detección de personas.
// Detalles y precisión real: docs/v2/guerra-cuarto.md. Mensajes: {t:'cs', k:…} (control) y 'ps' ampliado.
import { coop, enviar, conectados } from '../coop.js';
import { G } from '../game.js';
import { aim, wrap } from '../aim.js';
import { cam, OJO } from '../world.js';
import * as H from '../hud.js';
import * as S from '../audio.js';
import { vibrar } from '../settings.js';
import { t, onLang } from '../i18n.js';
import { camara } from '../camera.js';
import * as Av from '../avatares.js';
import * as Det from '../deteccion/personas.js';
import { esc, estilos as estilosTarjeta } from './tarjeta.js';
import {
  ERROR_POS, derivaRumbo, errorCombinado, evaluarDisparo, confirmarImpacto, lugares, camino, desfaseGiro, marcoXR, corriendo,
} from './guerra-cuarto-calculo.js';

export const VENTANA_SINC = 5;      // s para que todos toquen "Sincronizar"
export const POSE_HZ = 10;
export const RADIO_DEF = 2;         // m: radio del círculo de lugares alrededor de la marca
// Mientras alguien se sincroniza con la pelea ya empezada no dispara ni recibe daño. Con tope: pasado ese tiempo sigue
// con lo que tenía, y para volver a pedirlo hay que esperar (si no, bastaba repetirlo para no caer nunca).
export const TOPE_SINC = 20;        // s
export const ESPERA_SINC = 30;      // s desde que termina una resincronización hasta la siguiente
const HISTORIAL_MS = 2000;
const FUERA_MARGEN = 1.2;           // m más allá del radio = fuera del área (solo AR, que sabe dónde estás)
const ASISTENCIA = 1.5 * Math.PI / 180; // ayuda de puntería máxima hacia una persona detectada

export const cu = {
  activo: false,
  fuente: 'giro',     // 'giro' (cámara + giroscopio) | 'ar' (WebXR: posición real)
  fase: 'aviso',      // 'aviso' | 'sinc' | 'lugar' | 'espera' | 'juego'
  sinc: false, enLugar: false, empezo: false, resinc: false,
  radio: RADIO_DEF, lugares: {}, lugar: [0, -RADIO_DEF],
  offGiro: 0, dragSinc: 0, tSinc: 0,
  protegidoHasta: 0,  // performance.now() en que se acaba el tope de sincronizar en plena pelea (0 = no aplica)
  otraDesde: 0,       // performance.now() desde el que se puede volver a pedir "Resincronizar"
  ventanaFin: 0,      // performance.now() en que cierra la ventana de sincronización (0 = cerrada)
  xr: null,           // pose WebXR más reciente {x, z, a, p, h} (local-floor, marco del juego)
  marco: null,        // función local-floor -> marco compartido
  historial: [],      // [{t, x, z}] mis poses (para confirmar impactos)
  listos: new Set(),  // anfitrión: quién ya está en su lugar
  sincIds: new Set(), // quién está sincronizado (para la interfaz)
  fuera: false, corriendo: false, bloqueoT: 0, avisoT: 0,
  sinPersonaT: 0,     // aviso "nadie en la mira" (con detección)
  det: false,         // la sala pidió detección de personas
  conGiro: false,     // ya hay una referencia de rumbo con giroscopio
  ultimoRayo: null,   // para pruebas
  enviadas: 0,        // poses enviadas (pruebas)
  arDisponible: false, // WebXR AR en este navegador (Chrome Android + ARCore)
};
let modXR = null;     // guerra-cuarto-xr.js (se carga solo si hay AR)
let ganchos = null;   // de versus.js: { v, enviarPose(), mismoEquipo(id), colorDe(id), relativo(f), iniciarCombate() }
let timer = 0;
const movs = [];

// ------------------------------------------------------------ inicio / fin
/** m: mensaje 'start' (lugares, radio, det). g: ganchos de versus. */
export function empezar(m, g) {
  ganchos = g;
  cu.activo = true;
  cu.fuente = cu.xr ? 'ar' : 'giro';
  cu.fase = 'aviso'; cu.sinc = false; cu.enLugar = false; cu.empezo = false; cu.resinc = false;
  cu.radio = Math.max(0.8, Math.min(5, +m.radio || RADIO_DEF));
  cu.lugares = m.lugares || {};
  const l = cu.lugares[coop.myId];
  cu.lugar = Array.isArray(l) ? [+l[0] || 0, +l[1] || 0] : [0, -cu.radio];
  cu.protegidoHasta = 0; cu.otraDesde = 0; quedaPrev = -1;
  cu.ventanaFin = 0; cu.historial.length = 0; cu.listos.clear(); cu.sincIds.clear();
  cu.tSinc = 0; cu.conGiro = false; cu.marco = null;
  cu.fuera = false; cu.corriendo = false; cu.bloqueoT = 0; cu.det = !!m.det; cu.ultimoRayo = null;
  ponerPosicion();
  clearInterval(timer);
  timer = setInterval(latido, 1000 / POSE_HZ);
  escucharMovimiento(true);
  if (cu.det) prepararDeteccion();
  ui(true);
  pintar();
  revisarAR();
}

async function revisarAR() {
  try {
    if (typeof navigator === 'undefined' || !navigator.xr) return;
    modXR = modXR || await import('./guerra-cuarto-xr.js');
    cu.arDisponible = await modXR.disponible();
    if (cu.activo) pintar();
  } catch (e) { cu.arDisponible = false; }
}

/** "Usar AR (más preciso)": abre la sesión WebXR solo para la pose (dentro del toque). */
export async function usarAR() {
  if (!cu.activo || !cu.arDisponible || cu.sinc) return false;
  try {
    modXR = modXR || await import('./guerra-cuarto-xr.js');
    await modXR.iniciar({});
    cu.fuente = 'ar';
    pintar();
    return true;
  } catch (e) {
    H.hudAviso(t('cu.arError'), 2600);
    return false;
  }
}

export function limpiar() {
  cu.activo = false;
  clearInterval(timer); timer = 0;
  escucharMovimiento(false);
  Det.desactivar();
  if (modXR && modXR.activa()) modXR.terminar();
  ui(false);
  ganchos = null;
}

/** ¿Aún no empieza la pelea? (el reloj de la partida no corre) */
export function enPreparacion() { return cu.activo && !cu.empezo; }
/** ¿Puedo disparar ahora? */
export function enCombate() { return puedeRecibir() && cu.fase === 'juego'; }

// Tope de sincronizar en plena pelea. Con el reloj, no con los cuadros: también corre en pausa.
function abrirTope() { cu.protegidoHasta = performance.now() + TOPE_SINC * 1000; }
function cerrarTope() {
  if (!cu.protegidoHasta) return;
  cu.protegidoHasta = 0; cu.resinc = false;
}
function revisarTope() {
  if (!cu.activo || !cu.protegidoHasta || performance.now() < cu.protegidoHasta) return;
  if (!cu.sinc) { // no tocó Sincronizar: vuelve la referencia anterior o, si nunca hubo, la de ahora
    if (cu.fuente === 'ar' && cu.xr) { if (!cu.marco) cu.marco = marcoXR(cu.xr.x, cu.xr.z, cu.xr.a); }
    else if (!cu.conGiro) { cu.offGiro = desfaseGiro(aim.yaw); cu.dragSinc = aim.giro ? aim.dragYaw : 0; cu.conGiro = true; }
    if (!cu.tSinc) cu.tSinc = performance.now();
    cu.sinc = true; cu.sincIds.add(coop.myId);
    enviar({ t: 'cs', k: 'sinc' });
  }
  cu.enLugar = true;
  if (cu.resinc) cu.otraDesde = performance.now() + ESPERA_SINC * 1000;
  cerrarTope();
  ponerPosicion();
  if (cu.fase !== 'aviso') irA('juego'); // el aviso de seguridad se queda hasta que lo lea
  H.hudAlerta(t('cu.topeFin')); vibrar([80, 50, 80]);
}

// ------------------------------------------------------------ pose
/** Pose WebXR (marco del juego: +z adelante) desde guerra-cuarto-xr.js. Al llegar la primera, la fuente pasa a 'ar'. */
export function poseExterna(p) {
  cu.xr = { x: +p.x || 0, z: +p.z || 0, a: +p.a || 0, p: +p.p || 0, h: p.h > 0.3 ? +p.h : OJO };
  if (cu.activo && cu.fuente !== 'ar' && !cu.sinc) cu.fuente = 'ar';
}
export function soltarXR() {
  cu.xr = null;
  if (cu.fuente !== 'ar') return;
  // el último rumbo conocido queda como referencia, por si no se vuelve a sincronizar
  if (cu.sinc && ganchos) { cu.offGiro = ganchos.v.yo.off; cu.dragSinc = aim.giro ? aim.dragYaw : 0; cu.conGiro = true; }
  cu.fuente = 'giro'; cu.sinc = false; cu.enLugar = false; cu.marco = null;
  if (cu.activo) { if (cu.empezo) { cu.resinc = true; if (!cu.protegidoHasta) abrirTope(); } irA('sinc'); }
}

function rumboCelular() { return cu.fuente === 'ar' && cu.xr ? cu.xr.a : aim.yaw; }

/** Mi posición y mi rumbo en el marco compartido (y los pone en versus: yo.x, yo.z, yo.off). */
function ponerPosicion() {
  if (!ganchos) return;
  const yo = ganchos.v.yo;
  if (cu.fuente === 'ar' && cu.xr && cu.marco) {
    const q = cu.marco(cu.xr.x, cu.xr.z, cu.xr.a);
    yo.x = q.x; yo.z = q.z;
    yo.off = wrap(q.a - aim.yaw); // la vista 2D usa aim.yaw: el desfase la alinea con el marco
  } else {
    yo.x = cu.lugar[0]; yo.z = cu.lugar[1];
    // con giroscopio, arrastrar el dedo no debe mover el marco: se compensa
    if (cu.sinc) yo.off = wrap(cu.offGiro - (aim.giro ? aim.dragYaw - cu.dragSinc : 0));
  }
}

function errorPropio() { return ERROR_POS[cu.fuente] || 0.35; }
function altura() { return cu.fuente === 'ar' && cu.xr ? cu.xr.h : OJO; }

/** Datos extra que van en el mensaje de pose 'ps'. */
export function extraPose() {
  return { h: Math.round(altura() * 100) / 100, e: errorPropio(), sc: puedeRecibir() ? 1 : (cu.sinc ? 2 : 0), fu: cu.fuente === 'ar' ? 'a' : 'g', ts: Math.round(performance.now()) };
}
/** Pose recibida de otro jugador (ya puso x, z, a, p en la ficha). */
export function alPose(f, m) {
  f.h = m.h > 0.3 && m.h < 2.5 ? +m.h : 1.35;
  f.err = m.e > 0 && m.e < 3 ? +m.e : 0.5;
  f.sinc = m.sc === 1; f.sincronizado = m.sc >= 1;
  f.fuente = m.fu === 'a' ? 'ar' : 'giro';
  if (m.sc >= 1) cu.sincIds.add(f.id); else cu.sincIds.delete(f.id);
}

function latido() {
  if (!cu.activo || !ganchos) return;
  if (G.estado !== 'juego' && G.estado !== 'pausa') return;
  revisarTope();
  ponerPosicion();
  const yo = ganchos.v.yo;
  const ahora = performance.now();
  cu.historial.push({ t: ahora, x: yo.x, z: yo.z });
  while (cu.historial.length && ahora - cu.historial[0].t > HISTORIAL_MS) cu.historial.shift();
  ganchos.enviarPose();
  cu.enviadas++;
}

// ------------------------------------------------------------ fases
function irA(f) { cu.fase = f; pintar(); }

/** "Entendido" en el aviso de seguridad. */
export function entendido() { if (cu.fase === 'aviso') irA(cu.empezo && cu.enLugar ? 'juego' : 'sinc'); }

/** Toque en "Sincronizar": guarda el marco. Si no hay ventana abierta, la abre para todos (5 s). */
export function sincronizar() {
  if (!cu.activo || (cu.fase !== 'sinc' && cu.fase !== 'aviso') || (cu.sinc && cu.enLugar)) return false;
  const ahora = performance.now();
  if (!cu.empezo && !(cu.ventanaFin > ahora)) {
    cu.ventanaFin = ahora + VENTANA_SINC * 1000;
    enviar({ t: 'cs', k: 'ventana', s: VENTANA_SINC });
  }
  if (cu.fuente === 'ar' && cu.xr) {
    cu.marco = marcoXR(cu.xr.x, cu.xr.z, cu.xr.a);
  } else {
    cu.offGiro = desfaseGiro(aim.yaw);
    cu.dragSinc = aim.giro ? aim.dragYaw : 0;
    cu.conGiro = true;
  }
  cu.sinc = true; cu.tSinc = ahora;
  cu.sincIds.add(coop.myId);
  enviar({ t: 'cs', k: 'sinc' });
  S.sfxAviso(); vibrar(40);
  ponerPosicion();
  irA(cu.fuente === 'ar' ? (cu.resinc ? 'juego' : 'lugar') : 'lugar');
  if (cu.fuente === 'ar' && cu.resinc) { cu.enLugar = true; terminarResinc(); }
  return true;
}

/** "Estoy en mi lugar". */
export function enMiLugar() {
  if (!cu.activo || cu.fase !== 'lugar' || !cu.sinc) return false;
  cu.enLugar = true;
  if (cu.resinc || cu.empezo) { terminarResinc(); irA('juego'); }
  else {
    irA('espera');
    enviar({ t: 'cs', k: 'lugar' });
    if (coop.host) { cu.listos.add(coop.myId); revisarListos(); }
  }
  return true;
}

/** Anfitrión: empezar la pelea con los que ya están listos (mínimo 2). */
export function empezarYa() {
  if (!coop.host || cu.empezo || !cu.enLugar) return false;
  if (cu.listos.size < 2) return false;
  enviar({ t: 'cs', k: 'ya' });
  arrancar();
  return true;
}

/** Durante la pelea: volver a la marca y sincronizar de nuevo (corrige la deriva del giroscopio). */
export function resincronizar() {
  if (!cu.activo || !cu.empezo || cu.fase !== 'juego') return false;
  const falta = cu.otraDesde - performance.now();
  if (falta > 0) { H.hudAviso(t('cu.resincEspera', { n: Math.ceil(falta / 1000) }), 2200); return false; }
  abrirTope();
  cu.resinc = true; cu.sinc = false; cu.enLugar = false;
  cu.sincIds.delete(coop.myId);
  enviar({ t: 'cs', k: 'desinc' });
  irA('sinc');
  return true;
}

function terminarResinc() {
  if (cu.resinc) cu.otraDesde = performance.now() + ESPERA_SINC * 1000;
  cu.resinc = false;
  cerrarTope();
}

function revisarListos() {
  if (!coop.host || cu.empezo) return;
  const todos = [coop.myId, ...conectados().map((f) => f.id)];
  if (todos.every((id) => cu.listos.has(id))) { enviar({ t: 'cs', k: 'ya' }); arrancar(); }
  else pintar();
}

/** Alguien salió de la sala: si solo faltaba esa persona, los demás empiezan. */
export function alSalirJugador(id) {
  if (!cu.activo) return;
  cu.listos.delete(id); cu.sincIds.delete(id);
  if (coop.host && !cu.empezo && cu.listos.size >= 2) revisarListos();
  else pintar();
}

function arrancar() {
  if (cu.empezo) return;
  cu.empezo = true;
  if (cu.enLugar) cu.fase = 'juego'; else abrirTope(); // el anfitrión empezó sin esperarme
  if (ganchos && ganchos.iniciarCombate) ganchos.iniciarCombate();
  H.hudBanner(t('cu.aPelear'), t('cu.aPelearSub'), 2600);
  S.sfxOleada();
  pintar();
}

/** Mensajes {t:'cs'} de los demás. */
export function recibir(m, from) {
  if (!cu.activo) return;
  switch (m.k) {
    case 'ventana':
      if (!(cu.ventanaFin > performance.now())) cu.ventanaFin = performance.now() + Math.min(10, Math.max(1, +m.s || VENTANA_SINC)) * 1000;
      pintar();
      break;
    case 'sinc': cu.sincIds.add(from); pintar(); break;
    case 'desinc': cu.sincIds.delete(from); break;
    case 'lugar':
      if (coop.host) { cu.listos.add(from); revisarListos(); }
      break;
    case 'ya':
      if (from === 'host') arrancar();
      break;
  }
}

// ------------------------------------------------------------ cada cuadro
export function actualizar(dt) {
  if (!cu.activo || !ganchos) return;
  ponerPosicion();
  const ahora = performance.now();
  if (cu.ventanaFin && cu.ventanaFin <= ahora) { cu.ventanaFin = 0; pintar(); }
  else if (cu.ventanaFin) pintarCuenta();
  revisarTope();
  if (cu.protegidoHasta) pintarQueda();
  // fuera del área (solo AR: con giroscopio no sabemos dónde estás)
  const yo = ganchos.v.yo;
  const fuera = cu.fuente === 'ar' && cu.sinc && Math.hypot(yo.x, yo.z) > cu.radio + FUERA_MARGEN;
  if (fuera !== cu.fuera) { cu.fuera = fuera; marcarFuera(fuera); }
  // no correr
  if (cu.bloqueoT > 0) cu.bloqueoT -= dt;
  if (cu.avisoT > 0) cu.avisoT -= dt;
  if (cu.sinPersonaT > 0) cu.sinPersonaT -= dt;
  if (cu.corriendo) {
    cu.corriendo = false;
    cu.bloqueoT = 2;
    if (cu.avisoT <= 0) { cu.avisoT = 3; H.hudAlerta(t('cu.noCorras')); vibrar([60, 40, 60]); }
  }
}

/** ¿Bloqueado para disparar (corriendo o fuera del área)? */
export function bloqueado() { return cu.bloqueoT > 0 || cu.fuera; }

// ------------------------------------------------------------ disparo
/** Rayo de la mira en el marco compartido para el punto de pantalla (px, py). */
function rayo(px, py) {
  const yo = ganchos.v.yo;
  const ax = Math.atan((px - cam.cx) / cam.focal), ay = Math.atan((py - cam.cy) / cam.focal);
  const a = wrap(aim.yaw + yo.off + ax);
  const p = (cu.fuente === 'ar' && cu.xr ? cu.xr.p : aim.pitch) - ay;
  return { x: yo.x, z: yo.z, h: altura(), a, p };
}

/**
 * Disparo (un perdigón) en el cuarto. Devuelve { f, zona, r, rayo } o null.
 * Con detección activa: solo cuenta si hay una persona bajo la mira (y la mira se ayuda un poco hacia ella).
 */
export function disparo(px, py) {
  if (!enCombate() || bloqueado() || !ganchos) return null;
  const ry = rayo(px, py);
  if (Det.fresco()) { // solo si la detección está viendo cuadros; si no, vale la validación por posiciones
    const caja = Det.personaEnMira(cam.cx, cam.cy, cam.W, cam.H);
    if (!caja) { cu.sinPersonaT = 1.2; return null; }
    // ayuda de puntería: hacia el centro de la caja, como mucho 1,5°
    const cx = (caja.x0 + caja.x1) / 2;
    const da = Math.atan((cx - cam.cx) / cam.focal);
    ry.a = wrap(ry.a + Math.max(-ASISTENCIA, Math.min(ASISTENCIA, da)));
  }
  const ahoraS = (performance.now() - cu.tSinc) / 1000;
  let mejor = null;
  for (const f of coop.jugadores.values()) {
    if (!f.conectado || !f.conPos || !f.vivo || !f.sinc || ganchos.mismoEquipo(f.id)) continue;
    const r = evaluarDisparo(ry, { x: f.x, z: f.z }, {
      error: errorCombinado(errorPropio(), f.err == null ? 0.35 : f.err),
      deriva: derivaRumbo(cu.fuente, ahoraS),
    });
    if (r.golpe && (!mejor || r.ang / r.tol < mejor.r.ang / mejor.r.tol)) mejor = { f, zona: r.zona, r };
  }
  cu.ultimoRayo = { ...ry, tol: mejor ? mejor.r.tol : 0 };
  if (!mejor) return null;
  mejor.rayo = { x: r2(ry.x), z: r2(ry.z), h: r2(ry.h), a: r4(ry.a), p: r4(ry.p), tol: r4(mejor.r.tol) };
  return mejor;
}
const r2 = (x) => Math.round(x * 100) / 100;
const r4 = (x) => Math.round(x * 10000) / 10000;

/** ¿Puedo recibir un disparo ahora? (sincronizado, en mi lugar, en combate) */
export function puedeRecibir() { revisarTope(); return cu.activo && cu.empezo && cu.sinc && cu.enLugar && !cu.fuera; }

/** El herido confirma con su historial: devuelve la zona ('cabeza'|'cuerpo'|'pierna') o '' si no cuadra. */
export function confirmar(rayoRemoto) {
  if (!rayoRemoto || !puedeRecibir()) return '';
  const ry = {
    x: +rayoRemoto.x, z: +rayoRemoto.z, h: +rayoRemoto.h, a: +rayoRemoto.a, p: +rayoRemoto.p, tol: +rayoRemoto.tol,
  };
  if (![ry.x, ry.z, ry.h, ry.a, ry.p, ry.tol].every(isFinite)) return '';
  latidoHistorial();
  // holgura: lo que me pude mover en la ventana (AR) o esquivar sin salir de mi lugar (giroscopio)
  return confirmarImpacto(cu.historial, ry, performance.now(), 700, cu.fuente === 'ar' ? 0.15 : 0.25);
}
function latidoHistorial() {
  if (!ganchos) return;
  const yo = ganchos.v.yo;
  cu.historial.push({ t: performance.now(), x: yo.x, z: yo.z });
}

// ------------------------------------------------------------ dibujo
const flechaTmp = {};
/** Marcas sobre las personas reales (dónde el juego cree que están) y cajas de la detección. */
export function dibujar(ctx) {
  if (!cu.activo || !ganchos) return;
  for (const f of coop.jugadores.values()) {
    if (!f.conPos || !f.conectado) continue;
    const [a, d] = ganchos.relativo(f);
    Av.maquetar(f, a, d);
    if (!f.vis) continue;
    const color = ganchos.colorDe(f.id);
    const u = f.u;
    // zona estimada: un arco en el piso del ancho del error y el nombre arriba
    ctx.save();
    ctx.globalAlpha = f.sinc && f.vivo ? 0.9 : 0.35;
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.5, u * 0.03);
    const ancho = Math.max(0.3, (f.err || 0.35)) * u;
    ctx.beginPath(); ctx.ellipse(f.sx, f.sy, ancho, ancho * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    const y = f.sy - 1.95 * u;
    ctx.font = `600 ${Math.max(11, Math.min(18, u * 0.12))}px system-ui,sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    const txt = f.nombre + (f.vivo ? '' : ' ✝');
    const w = ctx.measureText ? ctx.measureText(txt).width + 12 : 60;
    ctx.fillRect(f.sx - w / 2, y - 16, w, 20);
    ctx.fillStyle = color; ctx.fillText(txt, f.sx, y - 1);
    if (f.vivo && f.hp < 100) { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(f.sx - 24, y + 6, 48, 4); ctx.fillStyle = color; ctx.fillRect(f.sx - 24, y + 6, 48 * Math.max(0, f.hp) / 100, 4); }
    ctx.restore();
  }
  // detección: esquinas alrededor de cada persona; la de la mira, más fuerte
  if (Det.fresco()) {
    const mira = Det.personaEnMira(cam.cx, cam.cy, cam.W, cam.H);
    for (const c of Det.cajasPantalla(cam.W, cam.H)) esquinas(ctx, c, c === mira || (mira && c.x0 === mira.x0 && c.y0 === mira.y0));
    if (cu.sinPersonaT > 0) { ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '600 14px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(t('cu.nadieEnMira'), cam.cx, cam.cy + 46); ctx.restore(); }
  }
  // camino a mi lugar
  if (cu.fase === 'lugar') flechaLugar(ctx);
}

function esquinas(ctx, c, fuerte) {
  const L = Math.min(22, (c.x1 - c.x0) * 0.25);
  ctx.save();
  ctx.strokeStyle = fuerte ? '#ffcf4a' : 'rgba(255,255,255,.6)'; ctx.lineWidth = fuerte ? 3 : 2;
  ctx.beginPath();
  for (const [x, y, sx, sy] of [[c.x0, c.y0, 1, 1], [c.x1, c.y0, -1, 1], [c.x0, c.y1, 1, -1], [c.x1, c.y1, -1, -1]]) {
    ctx.moveTo(x + sx * L, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * L);
  }
  ctx.stroke(); ctx.restore();
}

function flechaLugar(ctx) {
  const yo = ganchos.v.yo;
  const desde = cu.fuente === 'ar' ? [yo.x, yo.z] : [0, 0];
  const c = camino(desde[0], desde[1], cu.lugar[0], cu.lugar[1]);
  Object.assign(flechaTmp, c);
  const rel = wrap(c.rumbo - (aim.yaw + yo.off));
  const x = cam.W / 2, y = cam.H * 0.7, r = Math.min(cam.W, cam.H) * 0.09;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rel);
  ctx.fillStyle = 'rgba(255,207,74,.9)'; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.6, r * 0.1); ctx.lineTo(r * 0.22, r * 0.1); ctx.lineTo(r * 0.22, r);
  ctx.lineTo(-r * 0.22, r); ctx.lineTo(-r * 0.22, r * 0.1); ctx.lineTo(-r * 0.6, r * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
/** Para pruebas y la interfaz: camino a mi lugar. */
export function caminoALugar() {
  const yo = ganchos ? ganchos.v.yo : { x: 0, z: 0 };
  const desde = cu.fuente === 'ar' ? [yo.x, yo.z] : [0, 0];
  return camino(desde[0], desde[1], cu.lugar[0], cu.lugar[1]);
}

// ------------------------------------------------------------ detección de personas (opcional)
async function prepararDeteccion() {
  try {
    if (!(await Det.disponible())) return;
    if (!cu.activo) return;
    const video = typeof document !== 'undefined' ? document.getElementById('cam') : null;
    if (!camara.activa || !video) return; // sin cámara no hay qué analizar: no se exige persona en la mira
    await Det.activar({ video });
  } catch (e) { /* sin detección: sigue la validación por posiciones */ }
}

// ------------------------------------------------------------ correr (acelerómetro)
function alMovimiento(e) {
  const a = e && (e.acceleration || null);
  if (!a || a.x == null) return;
  const ahora = performance.now();
  movs.push({ t: ahora, a: Math.hypot(a.x || 0, a.y || 0, a.z || 0) });
  while (movs.length && ahora - movs[0].t > 1500) movs.shift();
  if (corriendo(movs, ahora)) { cu.corriendo = true; movs.length = 0; }
}
let escuchandoMov = false;
function escucharMovimiento(on) {
  if (typeof window === 'undefined' || !window.addEventListener) return;
  if (on && !escuchandoMov) { window.addEventListener('devicemotion', alMovimiento); escuchandoMov = true; }
  if (!on && escuchandoMov) { if (window.removeEventListener) window.removeEventListener('devicemotion', alMovimiento); escuchandoMov = false; }
}

// ------------------------------------------------------------ interfaz (capa propia)
let raiz = null, fueraEl = null;
function ui(on) {
  if (typeof document === 'undefined') return;
  if (on && !raiz) {
    estilosTarjeta(); estilos();
    raiz = document.createElement('div');
    raiz.id = 'cuPanel'; raiz.className = 'cu-panel';
    document.body.appendChild(raiz);
    fueraEl = document.createElement('div');
    fueraEl.id = 'cuFuera'; fueraEl.className = 'cu-fuera'; fueraEl.hidden = true;
    document.body.appendChild(fueraEl);
    raiz.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('[data-cu]') : null;
      if (!b) return;
      const k = b.getAttribute('data-cu');
      if (k === 'ok') entendido();
      else if (k === 'sinc') sincronizar();
      else if (k === 'lugar') enMiLugar();
      else if (k === 'ya') empezarYa();
      else if (k === 'resinc') resincronizar();
      else if (k === 'ar') usarAR();
    });
  }
  if (raiz) raiz.hidden = !on;
  if (fueraEl && !on) fueraEl.hidden = true;
}
function marcarFuera(on) {
  if (fueraEl) { fueraEl.hidden = !on; fueraEl.textContent = on ? t('cu.fuera') : ''; }
  if (on) { H.hudAlerta(t('cu.fuera')); vibrar([100, 60, 100]); }
}

/** Texto de la fase actual (para la interfaz y las pruebas). */
export function textoFase() {
  switch (cu.fase) {
    case 'aviso': return t('cu.avisoTitulo');
    case 'sinc': return t('cu.sincTitulo');
    case 'lugar': return t('cu.lugarTitulo');
    case 'espera': return t('cu.esperaTitulo');
    default: return '';
  }
}

let cuentaPrev = -1;
function pintarCuenta() {
  const n = Math.ceil((cu.ventanaFin - performance.now()) / 1000);
  if (n !== cuentaPrev) { cuentaPrev = n; pintar(); }
}

// Cuánto queda del tope. Solo cambia el texto: rehacer el panel cada segundo podía comerse un toque.
let quedaPrev = -1;
const quedaTexto = () => t('cu.topeQueda', { n: Math.max(0, Math.ceil((cu.protegidoHasta - performance.now()) / 1000)) });
function pintarQueda() {
  const n = Math.ceil((cu.protegidoHasta - performance.now()) / 1000);
  if (n === quedaPrev || !raiz) return;
  quedaPrev = n;
  const e = raiz.querySelector('.cu-queda');
  if (e) e.textContent = quedaTexto();
}

function pintar() {
  if (!raiz) return;
  const queda = cu.protegidoHasta ? `<p class="md-cuenta cu-queda">${esc(quedaTexto())}</p>` : '';
  let h = '';
  const b = (k, txt, cls) => `<button type="button" class="btn ${cls || 'primario'}" data-cu="${k}">${esc(txt)}</button>`;
  const ventana = cu.ventanaFin > performance.now() ? Math.ceil((cu.ventanaFin - performance.now()) / 1000) : 0;
  if (cu.fase === 'aviso') {
    h = `<div class="tarjeta cu-t"><h2>${esc(t('cu.avisoTitulo'))}</h2><ul class="cu-reglas">` +
      ['cu.regla1', 'cu.regla2', 'cu.regla3', 'cu.regla4'].map((k) => `<li>${esc(t(k))}</li>`).join('') +
      `</ul><p class="cu-nota">${esc(t('cu.privacidad'))}</p>${b('ok', t('cu.entendido'))}` +
      (cu.arDisponible && cu.fuente !== 'ar' ? b('ar', t('cu.usarAR'), 'secundario') : '') +
      (cu.fuente === 'ar' ? `<p class="md-cuenta">${esc(t('cu.conAR'))}</p>` : '') + '</div>';
  } else if (cu.fase === 'sinc') {
    const n = cu.sincIds.size, tot = 1 + conectados().length;
    h = `<div class="tarjeta cu-t"><h2>${esc(t('cu.sincTitulo'))}</h2><p>${esc(t(cu.resinc ? 'cu.resincTexto' : 'cu.sincTexto'))}</p>` +
      (ventana ? `<p class="cu-cuenta">${esc(t('cu.ventana', { n: ventana }))}</p>` : '') +
      (cu.resinc ? '' : `<p class="md-cuenta">${esc(t('cu.sincronizados', { n, tot }))}</p>`) +
      `${queda}${b('sinc', t('cu.sincronizar'))}</div>`;
  } else if (cu.fase === 'lugar') {
    const c = caminoALugar();
    h = `<div class="tarjeta cu-t cu-baja"><h2>${esc(t('cu.lugarTitulo'))}</h2><p>${esc(c.pasos > 0 ? t('cu.lugarTexto', { n: c.pasos }) : t('cu.lugarAqui'))}</p>` +
      `${queda}${b('lugar', t('cu.estoyEnLugar'))}</div>`;
  } else if (cu.fase === 'espera') {
    const faltan = [];
    if (coop.host) for (const f of conectados()) if (!cu.listos.has(f.id)) faltan.push(f.nombre);
    h = `<div class="tarjeta cu-t cu-baja"><h2>${esc(t('cu.esperaTitulo'))}</h2>` +
      (faltan.length ? `<p>${esc(t('cu.faltan', { lista: faltan.join(', ') }))}</p>` : `<p>${esc(t('cu.esperaTexto'))}</p>`) +
      (coop.host && cu.listos.size >= 2 ? b('ya', t('cu.empezarYa')) : '') + '</div>';
  } else if (cu.fase === 'juego') {
    h = `<button type="button" class="cu-resinc" data-cu="resinc">${esc(t('cu.resincronizar'))}</button>`;
  }
  raiz.innerHTML = h;
  raiz.className = 'cu-panel' + (cu.fase === 'juego' ? ' cu-min' : '');
}

let estilosPuestos = false;
function estilos() {
  if (estilosPuestos || typeof document === 'undefined') return;
  estilosPuestos = true;
  const st = document.createElement('style');
  st.id = 'cuEstilos';
  st.textContent = `
.cu-panel{position:fixed;inset:0;z-index:6;display:grid;place-items:center;padding:16px;pointer-events:none}
.cu-panel[hidden]{display:none}
.cu-panel .tarjeta{pointer-events:auto;max-width:420px}
.cu-panel .cu-baja{align-self:end;margin-bottom:calc(24px + env(safe-area-inset-bottom,0px))}
.cu-panel.cu-min{inset:auto 0 auto 0;top:calc(64px + env(safe-area-inset-top,0px));place-items:start center;padding:0}
.cu-reglas{text-align:left;margin:8px 0;padding-left:20px;display:grid;gap:6px;font-size:15px}
.cu-nota{font-size:12px;opacity:.75}
.cu-cuenta{font:700 22px system-ui;color:#ffcf4a;font-variant-numeric:tabular-nums}
.cu-resinc{pointer-events:auto;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.4);color:#fff;border-radius:999px;padding:6px 12px;font:600 12px system-ui}
.cu-fuera{position:fixed;inset:0;z-index:7;background:rgba(80,80,80,.72);display:grid;place-items:center;color:#fff;font:700 20px system-ui;text-align:center;padding:24px;pointer-events:none}
.cu-fuera[hidden]{display:none}
`;
  (document.head || document.body).appendChild(st);
}

onLang(() => { if (cu.activo) pintar(); });

// ------------------------------------------------------------ preparación (anfitrión)
/** Datos de inicio del cuarto: lugares de cada jugador alrededor de la marca. */
export function preparar(ids, radio, equipos) {
  const R = Math.max(0.8, Math.min(5, +radio || RADIO_DEF));
  return { lugares: lugares(ids, R, equipos), radio: R };
}
