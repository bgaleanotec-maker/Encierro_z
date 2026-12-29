// Guerra en el mismo cuarto: personas reales que juegan juntas en un mismo espacio y se apuntan de verdad.
// Se apoya en versus.js (vidas, heridas, granadas, bajas, fin, marcador); aquí va lo propio del cuarto:
//   1. Aviso de seguridad.  2. Mirar al rival: la cámara lo reconoce y le pone un marco (deteccion/personas.js).
//   3. Entre dos, a pelear: caminando por donde quieran. Entre más, para saber quién es quién: Sincronizar (la misma
//      marca, la misma pared) e ir a tu lugar; de ahí en adelante el marco sigue a cada uno.
//   4. Pelea. Un disparo da si la mira está sobre la persona que se ve en la imagen. Donde no hay nadie no quita vidas:
//      con cámara y giroscopio no se sabe dónde está nadie y antes se le ponía un puesto fijo, que hacía de enemigo.
// Con WebXR en los dos celulares sí hay posición: ahí vale el cono alrededor de donde está el otro.
// Si un celular no puede reconocer personas, lo dice y ofrece seguir A distancia (soldados en una arena).
// Detalles y precisión real: docs/v2/guerra-cuarto.md. Mensajes: {t:'cs', k:…} (control) y 'ps' ampliado.
import { coop, enviar, conectados, pasarADistancia } from '../coop.js';
import { G } from '../game.js';
import { aim, wrap } from '../aim.js';
import { cam, OJO } from '../world.js';
import * as H from '../hud.js';
import * as S from '../audio.js';
import { vibrar, settings } from '../settings.js';
import { t, onLang } from '../i18n.js';
import { camara, salud, zoomCamara } from '../camera.js';
import * as Esc from '../escenarios.js';
import * as Av from '../avatares.js';
import * as Det from '../deteccion/personas.js';
import { esc, estilos as estilosTarjeta } from './tarjeta.js';
import {
  ERROR_POS, derivaRumbo, errorCombinado, evaluarDisparo, confirmarImpacto, lugares, camino, desfaseGiro, marcoXR, corriendo,
  personaDeCaja, cajaDePersona, zonaEnCaja, asignarPersonas, CUERPO,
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
const FOV_BASE = 70 * Math.PI / 180;    // el del juego sin apuntar (game.js, FOV_HIP): lado largo de la pantalla
const UBICADO_MS = 3000;            // sin verlo, cuánto vale el último sitio de un rival (granadas y flecha del borde)
const VISTO_MS = 4000;              // al empezar: cuánto se da por visto, para que el botón no parpadee
const LENTO_MS = 1100;              // si cada imagen tarda más que esto, no se puede jugar así
const SIN_RESULTADO_MS = 5000;      // cargado pero sin analizar nada: algo no funciona

export const cu = {
  activo: false,
  fuente: 'giro',     // 'giro' (cámara + giroscopio) | 'ar' (WebXR: posición real)
  fase: 'aviso',      // 'aviso' | 'ver' | 'sinc' | 'lugar' | 'espera' | 'juego'
  ve: 'no',           // ¿este celular reconoce personas? 'cargando' | 'si' | 'no'
  razon: '',          // por qué no: 'camara' | 'motor' | 'lento'
  verDesde: 0, vistoT: 0, // al empezar: desde cuándo busca al rival y cuándo lo vio por última vez
  pideLejos: '',      // nombre de quien pidió pasar a A distancia
  pedi: false,        // lo pedí yo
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
  conGiro: false,     // ya hay una referencia de rumbo con giroscopio
  ultimoRayo: null,   // para pruebas
  enviadas: 0,        // poses enviadas (pruebas)
  arDisponible: false, // WebXR AR en este navegador (Chrome Android + ARCore)
};
let modXR = null;     // guerra-cuarto-xr.js (se carga solo si hay AR)
// lo que se ve por la cámara: personas de la última imagen con su jugador, y por jugador, la última vez que se vio
const vista = { n: -1, desde: 0, lista: [], pistas: new Map(), listoT: 0, reinicios: 0, pidiendo: false, faltan: false };
// el celular de cada rival, como testigo de cuál de las personas que veo es él (cuerpo-calculo.js)
const testigos = new Map();
const VALE_CUERPO_MS = 700;         // cuánto valen las partes del cuerpo de la última imagen que las trajo
let K = null;                       // cuerpo-calculo.js: el cuerpo por partes y quién es quién. Llega aparte; mientras, vale el marco
let Armadura = null;                // guerra/armadura.js: armadura e impactos sobre la persona (adorno: sin ella todo sigue)
let ganchos = null;   // de versus.js: { v, enviarPose(), mismoEquipo(id), colorDe(id), relativo(f), iniciarCombate() }
let timer = 0;
const movs = [];

// ------------------------------------------------------------ inicio / fin
/** m: mensaje 'start' (lugares, radio). g: ganchos de versus. */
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
  cu.fuera = false; cu.corriendo = false; cu.bloqueoT = 0; cu.ultimoRayo = null; cu.sinPersonaT = 0;
  cu.razon = ''; cu.vistoT = 0; cu.verDesde = 0; cu.pideLejos = ''; cu.pedi = false;
  olvidarVista(); vista.reinicios = 0; vista.faltan = false; testigos.clear();
  if (!K) import('./cuerpo-calculo.js').then((m) => { K = m; }, () => {});
  if (Armadura) Armadura.limpiar(); else import('../guerra/armadura.js').then((m) => { Armadura = m; m.limpiar(); }, () => {});
  cu.ve = 'cargando'; vigilarVista();
  ponerPosicion();
  clearInterval(timer);
  timer = setInterval(latido, 1000 / POSE_HZ);
  escucharMovimiento(true);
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
    Det.desactivar(); // la cámara queda para la sesión AR
    await modXR.iniciar({});
    cu.fuente = 'ar'; olvidarVista();
    if (cu.fase === 'ver') cu.fase = 'sinc';
    pintar();
    return true;
  } catch (e) {
    H.hudAviso(t('cu.arError'), 2600);
    return false;
  }
}
/** Dejar AR y volver a la cámara (alguien de la sala no tiene AR y así no se puede ubicar). */
export function volverACamara() {
  if (!cu.activo || cu.fuente !== 'ar') return false;
  if (modXR && modXR.activa()) modXR.terminar(); else soltarXR();
  return true;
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
  olvidarVista(); vigilarVista();
  if (cu.activo) { if (cu.empezo) { cu.resinc = true; if (!cu.protegidoHasta) abrirTope(); } if (cu.fase !== 'aviso') irA('ver'); }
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
  return { h: Math.round(altura() * 100) / 100, e: errorPropio(), sc: puedeRecibir() ? 1 : (cu.sinc ? 2 : 0), fu: cu.fuente === 'ar' ? 'a' : 'g', ve: puedoVer() ? 1 : cu.ve === 'cargando' ? 2 : 0, vp: rumbosVistos(), ar: cu.arDisponible ? 1 : 0, ts: Math.round(performance.now()) };
}
/** Dónde veo personas: rumbo (centésimas de radián) y distancia (dm), una tras otra. Con eso el otro celular sabe cuál de las que él ve soy yo. */
function rumbosVistos() {
  if (cu.fuente === 'ar' || cu.ve !== 'si') return undefined;
  const ahora = performance.now(), r = [];
  for (const { p } of vista.lista) if (ahora - p.t < 450 && r.length < 10) r.push(Math.round(wrap(p.a + (p.va || 0) * (ahora - p.t) / 1000) * 100), Math.round(p.d * 10));
  return r;
}
function leerVistos(vp) {
  const r = [];
  for (let i = 0; i + 1 < vp.length && r.length < 5; i += 2) { const a = +vp[i] / 100, d = +vp[i + 1] / 10; if (Math.abs(a) < 7 && d >= 0 && d < 100) r.push({ a, d }); }
  return r;
}
function testigoDe(f) {
  let w = testigos.get(f.id);
  if (!w) { w = K.nuevoTestigo(entreDos() ? 0 : Math.PI); testigos.set(f.id, w); }
  return w;
}
/** Lo que dice el celular de ese jugador de las personas que veo. null: no se sabe (o los marcos aún no se fijan). */
function diceSuCelular(id, personas, varios) {
  const f = coop.jugadores.get(id);
  if (!K || !cu.sinc || !f || !f.sincronizado || f.fuente === 'ar') return null;
  const w = testigoDe(f), ahora = performance.now();
  return varios ? personas.map((p) => K.desvio(w, p, ahora)) : K.quienEs(w, personas, ahora);
}
/** Pose recibida de otro jugador (ya puso x, z, a, p en la ficha). */
export function alPose(f, m) {
  f.h = m.h > 0.3 && m.h < 2.5 ? +m.h : 1.35;
  f.err = m.e > 0 && m.e < 3 ? +m.e : 0.5;
  f.sinc = m.sc === 1; f.sincronizado = m.sc >= 1;
  f.fuente = m.fu === 'a' ? 'ar' : 'giro';
  if (m.sc >= 1) cu.sincIds.add(f.id); else cu.sincIds.delete(f.id);
  f.ofx = f.tx; f.ofz = f.tz; // el puesto que dice su celular (con giroscopio, uno fijo: no es donde está)
  f.ar = m.ar === 1;
  const ve = m.ve === undefined ? -1 : m.ve | 0; // -1: versión anterior, no lo dice
  if (f.ve !== ve) { f.ve = ve; if (cu.fase !== 'aviso' && cu.fase !== 'juego') pintar(); }
  if (K && Array.isArray(m.vp) && cu.sinc && f.sincronizado) K.oirTestigo(testigoDe(f), leerVistos(m.vp), performance.now());
  if (!entreAR(f)) ponerDondeSeVe(f);
}
/** ¿Los dos con WebXR? Solo ahí hay una posición de verdad. */
function entreAR(f) { return cu.fuente === 'ar' && f.fuente === 'ar'; }
/** Mi celular puede ubicar a los demás. */
function puedoVer() { return cu.fuente === 'ar' || cu.ve === 'si'; }
/** Con la cámara, un rival está donde se le vio (rumbo y distancia desde mí), no en el puesto que se le repartió. */
function ponerDondeSeVe(f) {
  f.vx = f.vz = 0;
  const p = vista.pistas.get(f.id);
  if (!p || !ganchos) return;
  const yo = ganchos.v.yo;
  f.tx = yo.x + Math.sin(p.a) * p.d; f.tz = yo.z + Math.cos(p.a) * p.d;
}
/** ¿Se sabe dónde está? (granadas, flecha del borde y de dónde vino el golpe) */
export function ubicado(f) {
  if (entreAR(f)) return true;
  const p = cu.fuente === 'ar' ? null : vista.pistas.get(f.id);
  return !!p && performance.now() - p.t < UBICADO_MS;
}

function latido() {
  if (!cu.activo || !ganchos) return;
  if (G.estado !== 'juego' && G.estado !== 'pausa') return;
  revisarTope();
  ponerPosicion();
  vigilarVista();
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
export function entendido() {
  if (cu.fase !== 'aviso') return;
  cu.verDesde = performance.now();
  irA(cu.empezo && cu.enLugar ? 'juego' : cu.fuente === 'ar' ? 'sinc' : 'ver');
}

/** Entre dos con cámara no hace falta marca, pared ni puesto: cualquier persona de la imagen es el rival. */
export function entreDos() {
  const l = conectados();
  return l.length === 1 && cu.fuente !== 'ar' && l[0].fuente !== 'ar' && l[0].ve !== -1;
}
/** "¡Lo veo!": la cámara ya le puso el marco al rival. */
export function loVeo() {
  if (!cu.activo || cu.fase !== 'ver' || !puedoVer() || !vistoHacePoco()) return false;
  if (!entreDos()) { irA(cu.sinc && cu.enLugar ? 'juego' : 'sinc'); return true; }
  cu.offGiro = desfaseGiro(aim.yaw); cu.dragSinc = aim.giro ? aim.dragYaw : 0; cu.conGiro = true;
  cu.sinc = true; cu.tSinc = performance.now(); cu.sincIds.add(coop.myId); testigos.clear();
  olvidarVista();
  ponerPosicion();
  enviar({ t: 'cs', k: 'sinc' });
  S.sfxAviso(); vibrar(40);
  cu.fase = 'lugar';
  return enMiLugar();
}
function vistoHacePoco() { return cu.vistoT > 0 && performance.now() - cu.vistoT < VISTO_MS; }

/** Seguir A distancia: el anfitrión pasa a todos; otro jugador se lo pide. */
export function irLejos() {
  if (!cu.activo) return false;
  if (coop.host) return pasarADistancia();
  if (!cu.pedi) { cu.pedi = true; enviar({ t: 'cs', k: 'lejos' }); pintar(); }
  return true;
}

/** Toque en "Sincronizar": guarda el marco. Si no hay ventana abierta, la abre para todos (5 s). */
export function sincronizar() {
  if (!cu.activo || (cu.fase !== 'sinc' && (cu.fase !== 'aviso' || cu.fuente !== 'ar')) || (cu.sinc && cu.enLugar)) return false;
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
  cu.sinc = true; cu.tSinc = ahora; testigos.clear();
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
  if (!entreDos()) olvidarVista(); // cada uno está en su lugar: de ahí sale quién es quién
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
  if (!cu.activo || !cu.empezo || cu.fase !== 'juego' || entreDos()) return false;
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
  cu.listos.delete(id); cu.sincIds.delete(id); vista.pistas.delete(id); testigos.delete(id);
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
    case 'sinc': cu.sincIds.add(from); testigos.delete(from); pintar(); break;
    case 'desinc': cu.sincIds.delete(from); break;
    case 'lugar':
      if (coop.host) { cu.listos.add(from); revisarListos(); }
      break;
    case 'lejos':
      if (coop.host && !(performance.now() - cu.pideLejosT < 8000)) { // no se puede llenar de alertas al anfitrión
        cu.pideLejosT = performance.now();
        const f = coop.jugadores.get(from);
        cu.pideLejos = f ? f.nombre : t('hud.companero');
        H.hudAlerta(t('cu.pideLejos', { jugador: cu.pideLejos })); vibrar([60, 40, 60]);
        pintar();
      }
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
  mirarPersonas();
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
  pintarVisto();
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
 * Con cámara: da si ese punto de la pantalla está sobre una persona de la imagen. Con WebXR en los dos: por posición.
 */
export function disparo(px, py) {
  if (!enCombate() || bloqueado() || !ganchos) return null;
  return cu.fuente === 'ar' ? disparoAR(px, py) : disparoVista(px, py);
}
function puedeDarle(f) { return !!f && f.conectado && f.vivo && f.sinc && !ganchos.mismoEquipo(f.id); }

function disparoVista(px, py) {
  let mejor = null;
  for (const c of enPantalla()) {
    const g = dondeDio(c, px, py);
    if (g && (!mejor || c.p.d < mejor.p.d)) mejor = { ...g, p: c.p, f: c.f, b: c.b }; // el de adelante tapa al de atrás
  }
  if (!mejor) { cu.sinPersonaT = 1.2; return null; }
  if (!puedeDarle(mejor.f)) return null;
  { const b = mejor.b; if (Armadura) Armadura.golpe(mejor.f.id, { ancla: mejor.ancla, x: (px - b.x0) / (b.x1 - b.x0), y: (py - b.y0) / (b.y1 - b.y0) }, mejor.p.d); }
  return { f: mejor.f, zona: mejor.zona, parte: mejor.parte, r: { d: mejor.p.d }, rayo: rayoVisto(mejor.f, mejor.zona, mejor.parte) };
}
const AYUDA = 0.07; // m de margen alrededor del cuerpo: la imagen siempre llega un poco después que la persona
/** Dónde pega un punto de la pantalla en esa persona: con el cuerpo por partes si se tiene; si no, por la caja. */
function dondeDio(c, px, py) {
  const enCaja = zonaEnCaja(c.b, px, py);
  if (!c.q) return enCaja ? { zona: enCaja, parte: '', ancla: null } : null;
  const k = K.parteEn(c.q, px, py, AYUDA);
  if (k) return { zona: K.zonaDe(k.parte), parte: k.parte, ancla: k.ancla };
  // las piernas que el modelo no alcanzó a ver siguen valiendo por la caja
  return enCaja === 'pierna' && !c.q.tramos.some((s) => s.parte.startsWith('pierna')) ? { zona: 'pierna', parte: '', ancla: null } : null;
}
const ALTO_ZONA = { cabeza: 1.62, cuerpo: 1.2, brazo: 1.2, pierna: 0.5 };
/** Lo que recibe el herido: que lo vi en la mira (vi) y dónde le di. Lo demás es para versiones anteriores, que
 *  comprueban el tiro contra el puesto que creen tener. */
function rayoVisto(f, zona, parte) {
  const yo = ganchos.v.yo, dx = f.ofx - yo.x, dz = f.ofz - yo.z, d = Math.max(0.5, Math.hypot(dx, dz));
  return cu.ultimoRayo = { vi: 1, zn: zona === 'brazo' ? 'cuerpo' : zona, pa: parte || undefined, x: r2(yo.x), z: r2(yo.z), h: r2(altura()), a: r4(Math.atan2(dx, dz)), p: r4(Math.atan2(ALTO_ZONA[zona] - altura(), d)), tol: 0.15 };
}

function disparoAR(px, py) {
  const ry = rayo(px, py);
  let mejor = null, sinAR = null;
  for (const f of coop.jugadores.values()) {
    if (!puedeDarle(f)) continue;
    if (f.fuente !== 'ar') { sinAR = f; continue; } // no se sabe dónde está: no hay a qué darle
    if (!f.conPos) continue;
    const r = evaluarDisparo(ry, { x: f.x, z: f.z }, {
      error: errorCombinado(errorPropio(), f.err == null ? 0.35 : f.err), deriva: derivaRumbo(cu.fuente, 0),
    });
    if (r.golpe && (!mejor || r.ang / r.tol < mejor.r.ang / mejor.r.tol)) mejor = { f, zona: r.zona, r };
  }
  cu.ultimoRayo = { ...ry, tol: mejor ? mejor.r.tol : 0 };
  if (!mejor) { if (sinAR && cu.avisoT <= 0) { cu.avisoT = 5; H.hudAviso(t('cu.sinAR', { jugador: sinAR.nombre }), 3200); } return null; }
  mejor.rayo = { x: r2(ry.x), z: r2(ry.z), h: r2(ry.h), a: r4(ry.a), p: r4(ry.p), tol: r4(mejor.r.tol) };
  return mejor;
}
const r2 = (x) => Math.round(x * 100) / 100;
const r4 = (x) => Math.round(x * 10000) / 10000;

/** ¿Puedo recibir un disparo ahora? (sincronizado, en mi lugar, en combate) */
export function puedeRecibir() { revisarTope(); return cu.activo && cu.empezo && cu.sinc && cu.enLugar && !cu.fuera; }

/**
 * El herido confirma: devuelve la zona ('cabeza'|'cuerpo'|'brazo'|'pierna') o '' si no cuadra. f: quién disparó.
 * Si me vio en la mira (vi), vale. Un rayo solo se puede comparar con mi historial si los dos sabemos dónde estamos (AR):
 * el de una versión anterior con giroscopio apuntaba a un puesto fijo donde quizá no hay nadie, y no cuenta.
 */
export function confirmar(rayoRemoto, f) {
  if (!rayoRemoto || !puedeRecibir()) return '';
  if (rayoRemoto.vi === 1) { // pa: la parte del cuerpo; una versión anterior no conoce los brazos y los cuenta como cuerpo
    if (K && K.PARTES.includes(rayoRemoto.pa)) return K.zonaDe(rayoRemoto.pa);
    return ['cabeza', 'cuerpo', 'pierna'].includes(rayoRemoto.zn) ? rayoRemoto.zn : '';
  }
  if (cu.fuente !== 'ar' || (f && f.fuente !== 'ar')) return '';
  const ry = {
    x: +rayoRemoto.x, z: +rayoRemoto.z, h: +rayoRemoto.h, a: +rayoRemoto.a, p: +rayoRemoto.p, tol: +rayoRemoto.tol,
  };
  if (![ry.x, ry.z, ry.h, ry.a, ry.p, ry.tol].every(isFinite)) return '';
  latidoHistorial();
  return confirmarImpacto(cu.historial, ry, performance.now(), 700, 0.15); // holgura: lo que me pude mover en la ventana
}
function latidoHistorial() {
  if (!ganchos) return;
  const yo = ganchos.v.yo;
  cu.historial.push({ t: performance.now(), x: yo.x, z: yo.z });
}

// ------------------------------------------------------------ dibujo
const flechaTmp = {};
/** Marcas sobre las personas reales: el marco de quien se ve por la cámara o, con AR en los dos, dónde está. */
export function dibujar(ctx) {
  if (!cu.activo || !ganchos) return;
  for (const f of coop.jugadores.values()) { // sitio en pantalla (textos, flecha del borde)
    if (!f.conPos || !f.conectado || !ubicado(f)) { f.vis = false; f.wx = undefined; continue; }
    const [a, d] = ganchos.relativo(f);
    Av.maquetar(f, a, d);
    if (f.vis && entreAR(f)) { ctx.save(); marcaPiso(ctx, f.sx, f.sy, Math.max(0.3, f.err || 0.35) * f.u, f); letrero(ctx, f.sx, f.sy - 1.95 * f.u, f, f.u); ctx.restore(); }
  }
  if (cu.fuente !== 'ar') dibujarVista(ctx);
  if (cu.fase === 'lugar') flechaLugar(ctx); // camino a mi lugar
}
function dibujarVista(ctx) {
  const conNombre = cu.sinc || entreDos(); // entre más de dos, antes de sincronizar no se sabe quién es quién
  for (const c of enPantalla()) {
    const f = c.f, b = c.b, amigo = f && ganchos.mismoEquipo(f.id), sirve = f && f.vivo, k = dondeDio(c, cam.cx, cam.cy), enMira = !!k && !!f;
    const color = f && conNombre ? ganchos.colorDe(f.id) : 'rgba(255,255,255,.7)', conArmadura = Armadura && f && !amigo;
    ctx.save();
    ctx.globalAlpha = !f ? 0.35 : !sirve ? 0.4 : 1; // sin jugador: alguien que pasa por ahí y no juega
    if (conArmadura) { try { Armadura.dibujar(ctx, f, c.q, { b, color, parte: enMira ? k.parte : '', nombre: conNombre }); } catch (e) { console.error(e); Armadura = null; } }
    esquinas(ctx, b, enMira && !amigo, color);
    if (f && conNombre) {
      if (!b.abajo) marcaPiso(ctx, (b.x0 + b.x1) / 2, b.y1, Math.max(14, (b.x1 - b.x0) * 0.5), f);
      letrero(ctx, (b.x0 + b.x1) / 2, Math.max(cam.H * 0.12, b.y0 - 12), f, b.alto / 1.7);
    }
    ctx.restore();
  }
  if (cu.fase !== 'juego') return;
  const txt = cu.ve !== 'si' ? '' : cu.sinPersonaT > 0 ? t(salud.oscura ? 'cu.pocaLuz' : 'cu.nadieEnMira') : '';
  if (!txt) return;
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = '600 14px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(txt, cam.cx, cam.cy + 46); ctx.restore();
}
function marcaPiso(ctx, x, y, ancho, f) {
  ctx.strokeStyle = ganchos.colorDe(f.id); ctx.lineWidth = Math.max(1.5, ancho * 0.08);
  ctx.globalAlpha *= f.sinc && f.vivo ? 0.9 : 0.4;
  ctx.beginPath(); ctx.ellipse(x, y, ancho, ancho * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
}
function letrero(ctx, x, y, f, u) {
  const color = ganchos.colorDe(f.id), txt = f.nombre + (f.vivo ? '' : ' ✝');
  ctx.font = `600 ${Math.max(11, Math.min(18, u * 0.12))}px system-ui,sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  const w = ctx.measureText ? ctx.measureText(txt).width + 12 : 60;
  ctx.fillRect(x - w / 2, y - 16, w, 20);
  ctx.fillStyle = color; ctx.fillText(txt, x, y - 1);
  if (f.vivo && f.hp < 100) { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x - 24, y + 6, 48, 4); ctx.fillStyle = color; ctx.fillRect(x - 24, y + 6, 48 * Math.max(0, f.hp) / 100, 4); }
}

function esquinas(ctx, c, fuerte, color) {
  const L = Math.min(22, (c.x1 - c.x0) * 0.25);
  ctx.save();
  ctx.strokeStyle = fuerte ? '#ffcf4a' : color; ctx.lineWidth = fuerte ? 4 : 2.5;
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

// ------------------------------------------------------------ lo que se ve por la cámara
function olvidarVista() { vista.desde = performance.now(); vista.lista = []; vista.pistas.clear(); }

/** Hacia dónde mira el celular al capturar una imagen (la guarda la detección con sus cajas). */
function poseCamara() {
  const o = ganchos ? ganchos.v.yo.off : 0;
  return { yaw: wrap(aim.yaw + o), pitch: aim.pitch, roll: Esc.verCamara() ? aim.roll : 0, lente: zoomCamara.puesto || 1, off: o };
}

/** Una imagen nueva analizada: de cajas a personas, y cada persona a su jugador. */
function mirarPersonas() {
  if (cu.fuente === 'ar' || Det.det.n === vista.n || Det.det.tImg < vista.desde || !Det.fresco()) return;
  vista.n = Det.det.n;
  const ps = Det.det.pose || poseCamara(), W = cam.W, Hp = cam.H;
  const o = { W, H: Hp, focal: Math.max(W, Hp) / 2 / Math.tan(FOV_BASE / 2) * ps.lente, yaw: wrap(ps.yaw + ganchos.v.yo.off - ps.off), pitch: ps.pitch, roll: ps.roll };
  const yo = ganchos.v.yo, gente = [];
  for (const f of coop.jugadores.values()) if (f.conectado) gente.push({ id: f.id, a: f.ofx === undefined ? 0 : Math.atan2(f.ofx - yo.x, f.ofz - yo.z) });
  vista.lista = asignarPersonas(Det.cajasPantalla(W, Hp).map((c) => personaDeCaja(c, o)), gente, vista.pistas, Det.det.tImg, diceSuCelular);
  if (vista.lista.length) cu.vistoT = performance.now();
  if (vista.lista.length === 1 && vista.lista[0].id) { const w = testigos.get(vista.lista[0].id); if (w) K.ajustarTestigo(w, vista.lista[0].p.a, performance.now()); }
  ponerCuerpo(o);
}
/** Los puntos del cuerpo, si esta imagen los trajo, a la persona que les corresponde. */
function ponerCuerpo(o) {
  if (!K || Det.cuerpo.tImg !== Det.det.tImg) return;
  const pts = Det.cuerpoPantalla(cam.W, cam.H); if (!pts) return;
  const q = K.cuerpoAAngulos(pts, o), a = (q[11].a + q[12].a) / 2;
  let mejor = null;
  for (const { p } of vista.lista) { const d = Math.abs(wrap(a - p.a)); if (d < Math.max(0.06, p.an * 0.75) && (!mejor || d < mejor.d)) mejor = { d, p }; }
  if (!mejor) return;
  const p = mejor.p, dt = (Det.det.tImg - (p.cuerpoT || 0)) / 1000;
  p.cuerpo = K.suavizar(dt < 0.7 ? p.cuerpo : null, q, (p.va || 0) * dt); p.cuerpoT = Det.det.tImg;
}
/** A quién mirarle el cuerpo: la persona más cerca de la mira. De 0 a 1 en la imagen que se ve (sin el zoom del juego). */
function objetivo() {
  if (!ganchos || !vista.lista.length) return null;
  const ps = poseCamara(), W = cam.W, Hp = cam.H, focal = Math.max(W, Hp) / 2 / Math.tan(FOV_BASE / 2) * ps.lente, ahora = performance.now();
  let mejor = null;
  for (const { id, p } of vista.lista) {
    if (!id || ahora - p.t > 900) continue;
    const da = wrap(p.a + (p.va || 0) * Math.min(0.45, (ahora - p.t) / 1000) - ps.yaw), de = ps.pitch - p.e;
    if (Math.abs(da) > 1 || Math.abs(de) > 1.2) continue;
    if (!mejor || Math.abs(da) < Math.abs(mejor.da)) mejor = { da, de, p };
  }
  if (!mejor) return null;
  const x = Math.tan(mejor.da) * focal, y = Math.tan(mejor.de) * focal, cr = Math.cos(ps.roll), sr = Math.sin(ps.roll);
  const cx = (x * cr - y * sr) / W + 0.5, cy = (x * sr + y * cr) / Hp + 0.5, mw = mejor.p.an * focal / W / 2, mh = mejor.p.al * focal / Hp / 2;
  return { x0: cx - mw, x1: cx + mw, y0: cy - mh, y1: cy + mh };
}

/** Personas a la vista ahora mismo: [{ f (jugador o null), p, b (caja en la pantalla de este cuadro), q (partes del cuerpo o null) }]. */
export function enPantalla() {
  const r = [];
  if (cu.fuente === 'ar' || !ganchos) return r;
  const ahora = performance.now(), yaw = wrap(aim.yaw + ganchos.v.yo.off), vale = Det.vigencia();
  for (const { id, p } of vista.lista) {
    if (ahora - p.t > vale) continue;
    const o = { cx: cam.cx, cy: cam.cy, focal: cam.focal, yaw, pitch: aim.pitch, edad: (ahora - p.t) / 1000 }, b = cajaDePersona(p, o);
    if (!b) continue;
    const ec = ahora - p.cuerpoT, pts = p.cuerpo && ec < Math.max(VALE_CUERPO_MS, vale) ? K.cuerpoAPantalla(p.cuerpo, o, (p.va || 0) * Math.min(0.45, ec / 1000)) : null;
    r.push({ f: id ? coop.jugadores.get(id) || null : null, p, b, q: pts ? K.partesDe(pts, b.arriba && b.abajo ? 0 : b.alto) : null });
  }
  return r;
}

function ponerVe(ve, razon) {
  if (cu.ve === ve && cu.razon === (razon || '')) return;
  const antes = cu.ve;
  cu.ve = ve; cu.razon = razon || '';
  if (ve === 'si' && antes !== 'si') cu.verDesde = performance.now();
  if (ve === 'no') olvidarVista(); // sin ojos no queda ningún marco en pantalla
  if (ve === 'no' && antes === 'si' && cu.fase === 'juego') { H.hudAlerta(t('cu.no.' + cu.razon)); vibrar([80, 50, 80]); }
  pintar();
}
/** ¿Este celular reconoce personas? Lo prende cuando hay cámara y avisa en cuanto deja de poder. */
function vigilarVista() {
  if (!cu.activo || cu.fuente === 'ar') return;
  const d = Det.det, video = typeof document !== 'undefined' ? document.getElementById('cam') : null, ahora = performance.now();
  if (!camara.activa || salud.virtual || !video) {
    if (camara.pidiendo) { ponerVe('cargando'); return; }
    if (d.estado === 'listo') Det.desactivar();
    ponerVe('no', 'camara');
    return;
  }
  // la persona real se ve por la cámara: un lugar dibujado (Niebla) la taparía
  if (!Esc.actual().usaCamara) Esc.elegir('casa', { temporal: true });
  if (d.estado === 'apagado') {
    if (vista.faltan) { ponerVe('no', 'motor'); return; }
    ponerVe('cargando'); vista.listoT = 0;
    if (vista.pidiendo) return;
    vista.pidiendo = true;
    Det.disponible().then((si) => {
      vista.pidiendo = false;
      if (!si) { vista.faltan = true; return null; } // sin internet, o un navegador que no puede
      if (!cu.activo || cu.fuente === 'ar' || Det.det.estado !== 'apagado') return null;
      return Det.activar({ video, pose: poseCamara });
    }).catch(() => { vista.pidiendo = false; });
    return;
  }
  if (d.estado === 'cargando') { ponerVe('cargando'); pintarBajado(); return; }
  if (d.estado === 'error') { ponerVe('no', 'motor'); return; }
  if (!vista.listoT) vista.listoT = ahora;
  if (typeof document !== 'undefined' && document.hidden) { vista.listoT = ahora; return; }
  if (d.n >= 5 && d.msProm > LENTO_MS) { ponerVe('no', 'lento'); return; }
  if (d.t && ahora - d.t < SIN_RESULTADO_MS) {
    ponerVe('si');
    if (Det.cuerpo.estado === 'no' && settings.calidad !== 'ahorro' && Det.convieneCuerpo()) Det.activarCuerpo({ objetivo }).catch(() => {});
    return;
  }
  if (ahora - vista.listoT > SIN_RESULTADO_MS && (!d.t || ahora - d.t > SIN_RESULTADO_MS)) {
    Det.desactivar(); // cargado pero sin resultados: se vuelve a empezar una vez y, si sigue igual, se dice
    if (vista.reinicios++ < 1) ponerVe('cargando'); else { d.estado = 'error'; ponerVe('no', 'motor'); }
  }
}
/** «Volver a intentar» y «Activar cámara». */
export function reintentarVista() {
  vista.reinicios = 0; vista.listoT = 0; vista.faltan = false;
  Det.desactivar();
  ponerVe('cargando');
  if (!camara.activa) import('../crecimiento/permisos.js').then((P) => P.activar(document.getElementById('cam'))).catch(() => {});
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
      else if (k === 'veo') loVeo();
      else if (k === 'lejos') irLejos();
      else if (k === 'otra') reintentarVista();
      else if (k === 'camara') volverACamara();
    });
  }
  if (raiz) raiz.hidden = !on;
  if (fueraEl && !on) fueraEl.hidden = true;
}
function marcarFuera(on) {
  if (fueraEl) { fueraEl.hidden = !on; fueraEl.textContent = on ? t('cu.fuera') : ''; }
  if (on) { H.hudAlerta(t('cu.fuera')); vibrar([100, 60, 100]); }
}

/** Para pruebas: lo que dice el panel ahora. */
export function panel() { return raiz ? raiz.innerHTML : ''; }
/** Texto de la fase actual (para la interfaz y las pruebas). */
export function textoFase() {
  switch (cu.fase) {
    case 'aviso': return t('cu.avisoTitulo');
    case 'ver': return t('cu.verTitulo');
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

// Descarga: solo cambia el número (igual que arriba)
function pintarBajado() {
  const e = raiz && cu.fase === 'ver' ? raiz.querySelector('.cu-baja-n') : null;
  if (e) e.textContent = bajadoTexto();
}
const bajadoTexto = () => { const n = Math.round(Det.det.bajado * 100); return n < 100 ? t('cu.verBajando', { n }) : t('cu.verCargando'); };

/** Jugadores cuyo celular dijo que no puede reconocer a los demás. */
function noVen() { return conectados().filter((f) => f.ve === 0).map((f) => f.nombre); }
/** AR sirve si lo tienen todos: el que lo usa solo ubica a otro con AR. */
function todosConAR() { const l = conectados(); return cu.arDisponible && l.length > 0 && l.every((f) => f.ar); }
/** «No se puede» y qué hacer: seguir A distancia, siempre a la mano. */
function htmlLejos(b) {
  let h = '';
  const otros = noVen();
  if (otros.length) h += `<p>${esc(t('cu.otroNoVe', { lista: otros.join(', ') }))}</p>`;
  if (cu.pideLejos && coop.host) h += `<p>${esc(t('cu.pideLejos', { jugador: cu.pideLejos }))}</p>`;
  if (cu.pedi && !coop.host) return h + `<p class="md-cuenta">${esc(t('cu.lejosPedido'))}</p>`;
  return h + b('lejos', t(coop.host ? 'cu.lejos' : 'cu.lejosPedir'), otros.length || cu.ve === 'no' || cu.pideLejos ? 'primario' : 'secundario');
}
let vistoPrev = false, pistaPrev = false;
/** Al empezar: el botón «¡Lo veo!» aparece cuando la cámara reconoce a alguien. */
function pintarVisto() {
  if (cu.fase !== 'ver' || cu.ve !== 'si') return;
  const v = vistoHacePoco(), tarda = !v && performance.now() - cu.verDesde > 9000;
  if (v !== vistoPrev || tarda !== pistaPrev) pintar();
}
function htmlVer(b) {
  const l = conectados(), uno = l.length === 1 ? l[0].nombre : '';
  if (cu.ve === 'cargando') return `<h2>${esc(t('cu.verTitulo'))}</h2><p>${esc(t('cu.verPreparando'))}</p><p class="cu-cuenta cu-baja-n">${esc(bajadoTexto())}</p>` + (noVen().length || cu.pideLejos ? htmlLejos(b) : '');
  if (cu.ve === 'no') {
    return `<h2>${esc(t('cu.noVeTitulo'))}</h2><p>${esc(t('cu.no.' + cu.razon))}</p>` + htmlLejos(b) +
      b('otra', t(cu.razon === 'camara' ? 'cam.activar' : 'cu.reintentar'), 'secundario') + (todosConAR() ? b('ar', t('cu.usarAR'), 'secundario') : '');
  }
  vistoPrev = vistoHacePoco(); pistaPrev = !vistoPrev && performance.now() - cu.verDesde > 9000;
  return `<h2>${esc(uno ? t('cu.verMira', { jugador: uno }) : t('cu.verMiraVarios'))}</h2><p>${esc(t(vistoPrev ? 'cu.verYa' : 'cu.verTexto'))}</p>` +
    (vistoPrev ? b('veo', t('cu.loVeo')) : `<p class="md-cuenta">${esc(t(pistaPrev ? 'cu.verPista' : 'cu.verBuscando'))}</p>`) +
    (pistaPrev || noVen().length || cu.pideLejos ? htmlLejos(b) : '');
}

function pintar() {
  if (!raiz) return;
  const queda = cu.protegidoHasta ? `<p class="md-cuenta cu-queda">${esc(quedaTexto())}</p>` : '';
  const sinAR = () => { const f = cu.fuente === 'ar' && conectados().find((x) => x.fuente !== 'ar'); return f ? `<p>${esc(t('cu.sinAR', { jugador: f.nombre }))}</p>${b('camara', t('cu.usarCamara'), 'secundario')}` : ''; };
  let h = '';
  const b = (k, txt, cls) => `<button type="button" class="btn ${cls || 'primario'}" data-cu="${k}">${esc(txt)}</button>`;
  const ventana = cu.ventanaFin > performance.now() ? Math.ceil((cu.ventanaFin - performance.now()) / 1000) : 0;
  if (cu.fase === 'aviso') {
    h = `<div class="tarjeta cu-t"><h2>${esc(t('cu.avisoTitulo'))}</h2><ul class="cu-reglas">` +
      ['cu.regla1', 'cu.regla2', 'cu.regla3', 'cu.regla4'].map((k) => `<li>${esc(t(k))}</li>`).join('') +
      `</ul><p class="cu-nota">${esc(t('cu.privacidad'))}</p>${b('ok', t('cu.entendido'))}` +
      (todosConAR() && cu.fuente !== 'ar' ? b('ar', t('cu.usarAR'), 'secundario') : '') +
      (cu.fuente === 'ar' ? `<p class="md-cuenta">${esc(t('cu.conAR'))}</p>` : '') + '</div>';
  } else if (cu.fase === 'ver') {
    h = `<div class="tarjeta cu-t cu-baja">${queda}${htmlVer(b)}</div>`;
  } else if (cu.fase === 'sinc') {
    const n = cu.sincIds.size, tot = 1 + conectados().length;
    h = `<div class="tarjeta cu-t"><h2>${esc(t('cu.sincTitulo'))}</h2><p>${esc(t(cu.resinc ? 'cu.resincTexto' : 'cu.sincTexto'))}</p>` +
      (ventana ? `<p class="cu-cuenta">${esc(t('cu.ventana', { n: ventana }))}</p>` : '') +
      (cu.resinc ? '' : `<p class="md-cuenta">${esc(t('cu.sincronizados', { n, tot }))}</p>`) +
      `${queda}${b('sinc', t('cu.sincronizar'))}${sinAR()}</div>`;
  } else if (cu.fase === 'lugar') {
    const c = caminoALugar();
    h = `<div class="tarjeta cu-t cu-baja"><h2>${esc(t('cu.lugarTitulo'))}</h2><p>${esc(c.pasos > 0 ? t('cu.lugarTexto', { n: c.pasos }) : t('cu.lugarAqui'))}</p>` +
      `${queda}${b('lugar', t('cu.estoyEnLugar'))}</div>`;
  } else if (cu.fase === 'espera') {
    const faltan = [];
    if (coop.host) for (const f of conectados()) if (!cu.listos.has(f.id)) faltan.push(f.nombre);
    h = `<div class="tarjeta cu-t cu-baja"><h2>${esc(t('cu.esperaTitulo'))}</h2>` +
      (faltan.length ? `<p>${esc(t('cu.faltan', { lista: faltan.join(', ') }))}</p>` : `<p>${esc(t(entreDos() ? 'cu.esperaDos' : 'cu.esperaTexto'))}</p>`) +
      (noVen().length || cu.pideLejos ? htmlLejos(b) : '') +
      (coop.host && cu.listos.size >= 2 ? b('ya', t('cu.empezarYa')) : '') + '</div>';
  } else if (cu.fase === 'juego') {
    const chico = (k, txt) => `<button type="button" class="cu-resinc" data-cu="${k}">${esc(txt)}</button>`;
    if (cu.fuente !== 'ar' && cu.ve === 'no') h += `<p class="cu-aviso">${esc(t('cu.no.' + cu.razon))}</p>` + chico('otra', t(cu.razon === 'camara' ? 'cam.activar' : 'cu.reintentar'));
    if ((cu.fuente !== 'ar' && cu.ve === 'no') || cu.pideLejos || noVen().length) h += cu.pedi && !coop.host ? `<p class="cu-aviso">${esc(t('cu.lejosPedido'))}</p>` : chico('lejos', t(coop.host ? 'cu.lejos' : 'cu.lejosPedir'));
    if (!entreDos()) h += chico('resinc', t('cu.resincronizar'));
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
.cu-aviso{pointer-events:none;margin:0 0 6px;max-width:320px;background:rgba(0,0,0,.6);color:#fff;border-radius:10px;padding:8px 12px;font:600 13px system-ui;text-align:center}
.cu-panel.cu-min .cu-resinc{min-height:36px;margin-bottom:6px}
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
