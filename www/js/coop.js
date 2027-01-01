// Salas de 2 a 8 jugadores: sesión de red, sala de espera y reparto de mensajes a los modos.
// Modos: 'zonas' (cooperativo: liberar zonas, www/js/modos/zonas.js),
//        'todos' (todos contra todos) y 'equipos' (www/js/modos/versus.js). 'mixto' = zombis también en versus.
//        'infeccion' (de 3 en adelante: quien cae vuelve como zombi; versus.js + modos/infeccion.js),
//        'cuarto' (guerra en el mismo cuarto, personas reales: versus.js + modos/guerra-cuarto.js), con reglas
//        'todos' | 'equipos'.
// Cada jugador está en su propio lugar y ve su propia cámara; el mundo compartido es virtual.
import * as net from './net.js';
import { G } from './game.js';
import * as H from './hud.js';
import { sfxAviso } from './audio.js';
import { vibrar } from './settings.js';
import { t } from './i18n.js';
import * as Zonas from './modos/zonas.js';
import * as Versus from './modos/versus.js';
import * as Esc from './escenarios.js';
import * as Cuarto from './modos/guerra-cuarto.js';
import { MINIMO as MINIMO_INFECCION } from './modos/infeccion.js';
import * as Pen from './modos/penitencias.js';

export const MODOS = ['zonas', 'todos', 'equipos', 'cuarto', 'infeccion'];
const aDistancia = (m) => m === 'todos' || m === 'equipos' || m === 'infeccion'; // Guerra a distancia: se puede volver tras recargar
export const TIEMPOS = [180, 300, 600]; // s (guerra)
export const RADIOS = [1.5, 2, 3];      // m (guerra en el cuarto: radio del área alrededor de la marca)
const tiempoValido = (s) => (TIEMPOS.includes(s | 0) ? s | 0 : Versus.TIEMPO);
const radioValido = (r) => (RADIOS.includes(+r) ? +r : Cuarto.RADIO_DEF);
export const MAX_JUGADORES = 8;

function fichaNueva(id, nombre) {
  return {
    id, nombre: nombre || '', hp: 100, kills: 0, score: 0, alive: true, caido: false, arma: '',
    conectado: true, lento: false, visto: performance.now(), listo: false,
    cupos: null, pausaDesde: 0, reviveT: 0, // límites de mensajes; en pausa desde (ms); levantado por el anfitrión (ms)
    equipo: 0, frags: 0, muertes: 0,
    // versus: posición en la arena virtual (x, z en metros), hacia dónde mira (a), objetivo de interpolación
    x: 0, z: 0, a: 0, p: 0, tx: 0, tz: 0, ta: 0, tp: 0, conPos: false, vivo: true, inv: 0, flash: 0, tiros: 0,
  };
}
const SIN_COMP = Object.assign(fichaNueva('', ''), { conectado: false });

export const coop = {
  s: null, host: false, nombre: 'Jugador', codigo: '', myId: '',
  modo: 'zonas', mixto: false, max: MAX_JUGADORES, // opciones de la sala (las decide el anfitrión)
  vidas: 3, // versus: vidas por jugador (0 = sin límite, gana por bajas)
  pen: 'ninguna', // Guerra: «el que pierde…» (modos/penitencias.js)
  reglas: 'todos', tiempo: 300, radio: 2, // guerra: reglas del cuarto, duración (s), área (m)
  modoPartida: '', enPartida: false, listo: false, anfitrionSalio: false,
  jugadores: new Map(), // los demás (sin mí), en orden de llegada
  comp: SIN_COMP,       // el primero de los demás (tarjeta de compañero cuando son 2)
  // ganchos para la interfaz (screens.js / lobby.js)
  alUnirse: null, alSalir: null, alError: null, alEmpezar: null, alSala: null, alAnfitrionSalio: null,
  anfitrionCallado: false, // invitado: el anfitrión lleva unos segundos sin dar señales (net.js 'host-silent')
  alAnfitrionCallado: null, // fn(true|false)
  alLlena: null,           // fn({name, max}): anfitrión, un amigo no cupo en la sala
  alRed: null,              // fn(ok): anfitrión, ¿pueden encontrar la sala los que lleguen?
  salaALaVista: true,
  anfitrionEnSala: false,   // invitado en la pantalla final: el anfitrión ya volvió a la sala
};

// ------------------------------------------------------------ volver tras recargar (Guerra a distancia)
// El celular económico cierra la pestaña cuando el jugador pasa a WhatsApp y vuelve; al regresar, la página se carga
// de cero. Con esta nota (solo en esta pestaña) el invitado recupera su puesto, sus vidas y sus bajas.
export const PUESTO_MS = 25000;
// En la sala de espera: el anfitrión va a WhatsApp a invitar a otro y Android le congela el juego. Los que ya entraron lo esperan.
const ESPERA_SALA_MS = 60000;
const NOTA = 'sv.vuelta.v1';
let volver = null; // equipaje con el que se regresa (de la nota)
function anotarVuelta() {
  const s = coop.s;
  if (coop.host || !s || !s.llave) return;
  try { sessionStorage.setItem(NOTA, JSON.stringify({ c: coop.codigo, k: s.llave, n: coop.nombre, t: Date.now(), e: Versus.equipaje() })); } catch (e) { /* sin almacenamiento */ }
}
// La llave de esta sala, también para otra pestaña: quien vuelve a tocar el enlace recupera su puesto en vez de chocar con
// «La sala está llena» por el puesto que él mismo ocupa.
const NOTA_LLAVE = 'sv.llaveSala.v1';
function anotarLlave() {
  try { if (coop.s && coop.s.llave) localStorage.setItem(NOTA_LLAVE, JSON.stringify({ c: coop.codigo, k: coop.s.llave, t: Date.now() })); } catch (e) { /* sin almacenamiento */ }
}
function llaveDe(codigo) {
  try {
    const x = JSON.parse(localStorage.getItem(NOTA_LLAVE) || 'null');
    if (x && x.c === String(codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '') && Date.now() - x.t < 3600000) return String(x.k);
  } catch (e) { /* nota dañada */ }
  return '';
}
export function olvidarVuelta() { try { sessionStorage.removeItem(NOTA); } catch (e) { /* nada */ } }
/** { codigo, llave, nombre } si esta pestaña estaba en una partida hace un momento; si no, null. */
export function vueltaPendiente() {
  try {
    const x = JSON.parse(sessionStorage.getItem(NOTA) || 'null');
    if (x && x.c && x.k && Math.abs(Date.now() - x.t) < PUESTO_MS + 5000) return { codigo: String(x.c), llave: String(x.k), nombre: String(x.n || ''), equipaje: x.e };
  } catch (e) { /* nota dañada */ }
  return null;
}

// Al cerrar o recargar, la nota queda al día (con la pestaña atrás, el reloj del juego casi no corre).
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pagehide', () => {
  if (coop.s && !coop.anfitrionSalio && coop.enPartida && aDistancia(coop.modoPartida)) anotarVuelta();
});

// ------------------------------------------------------------ la misma sala si Android cerró el juego
// Con poca memoria, Android cierra el juego mientras el anfitrión manda el enlace por WhatsApp. Con esta nota la sala se
// vuelve a abrir con el mismo código y el enlace enviado sigue sirviendo. Solo en la sala de espera; se borra al salir o empezar.
export const SALA_MS = 10 * 60000;
const NOTA_SALA = 'sv.salaAbierta.v1';
function anotarSala() {
  try { if (coop.s && coop.host && !coop.enPartida && !coop.s.local) localStorage.setItem(NOTA_SALA, JSON.stringify({ c: coop.codigo, n: coop.nombre, t: Date.now() })); } catch (e) { /* sin almacenamiento */ }
}
function olvidarSala() { try { localStorage.removeItem(NOTA_SALA); } catch (e) { /* nada */ } }
/** { codigo, nombre } si hace un momento había una sala esperando amigos y el juego se cerró sin que nadie la cancelara. */
export function salaPendiente() {
  try {
    const x = JSON.parse(localStorage.getItem(NOTA_SALA) || 'null');
    if (x && /^[A-Z0-9]{8}$/.test(x.c) && Date.now() - x.t >= 0 && Date.now() - x.t < SALA_MS) return { codigo: x.c, nombre: String(x.n || '') };
  } catch (e) { /* nota dañada */ }
  return null;
}
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if (document.hidden) anotarSala(); });

let intervalo = 0;
let intento = 0; // cada entrada, creación o cierre de sala; lo que responda tarde ya no cuenta
// Si el jugador se devolvió mientras la sala se abría, la que llega tarde se cierra (antes aparecía sola).
function vigente(n, s) {
  if (n === intento) return s;
  try { s.close(); } catch (e) { /* nada */ }
  const e = new Error(net.MENSAJES.cancelado); e.code = 'cancelado'; throw e;
}
let ultimaAyuda = 0;

export function otros() { return Array.from(coop.jugadores.values()); }
export function conectados() { return otros().filter((p) => p.conectado); }
/** Total de jugadores en la sala, contándome. */
export function total() { return coop.s ? 1 + conectados().length : 1; }
export function ficha(id) { return coop.jugadores.get(id) || null; }
export function nombreDe(id) {
  if (id === coop.myId) return coop.nombre;
  const p = coop.jugadores.get(id);
  return p ? p.nombre : t('hud.companero');
}

function actualizarComp() {
  const p = otros()[0];
  coop.comp = p || SIN_COMP;
}

export async function crear(nombre, opts) {
  cerrar();
  const o = opts || {};
  coop.nombre = nombre;
  coop.modo = MODOS.includes(o.modo) ? o.modo : 'zonas';
  coop.mixto = !!o.mixto;
  coop.vidas = Versus.vidasValidas(o.vidas);
  ponerGuerra(o);
  coop.max = Math.max(2, Math.min(MAX_JUGADORES, (o.max | 0) || MAX_JUGADORES));
  const n = intento;
  coop.s = vigente(n, await net.createRoom({ name: nombre, max: coop.max, code: o.codigo }));
  coop.host = true;
  coop.codigo = coop.s.code;
  coop.myId = coop.s.myId;
  cablear();
  coop.s.guardarPuesto(ESPERA_SALA_MS, true);
  anotarSala();
  return coop.s.code;
}

/** Sala que no sale de este celular: el rival es la máquina (modos/maquina.js). s: sesión con la misma forma que las de net.js. */
export function crearLocal(s, nombre) {
  cerrar();
  coop.nombre = nombre; coop.max = 2; coop.s = s; coop.host = true; coop.codigo = s.code; coop.myId = s.myId;
  cablear();
}
/** ¿El rival es la máquina? */
export function esLocal() { return !!(coop.s && coop.s.local); }

/**
 * vuelta: la de vueltaPendiente(), para volver al mismo puesto. Devuelve true si volvió a su puesto.
 * alEstado: con esto no se rinde a la primera y va contando en qué va (net.js: joinRoom, insistir).
 */
export async function unirse(codigo, nombre, vuelta, alEstado) {
  cerrar(!!vuelta); // la nota se conserva hasta volver de verdad: puede recargar otra vez mientras reconecta
  coop.nombre = nombre;
  const n = intento;
  coop.s = vigente(n, await net.joinRoom(codigo, {
    name: nombre, vuelta: vuelta && vuelta.llave, llave: llaveDe(codigo), insistir: alEstado ? net.INSISTIR_MS : 0,
    alEstado: alEstado ? (x) => { if (n === intento) alEstado(x); } : null, sigue: () => n === intento,
  }));
  volver = coop.s.volvio && vuelta ? vuelta.equipaje || {} : null;
  coop.host = false;
  coop.codigo = coop.s.code || codigo;
  coop.myId = coop.s.myId;
  coop.max = coop.s.max || MAX_JUGADORES;
  cablear();
  if (!coop.s.volvio) olvidarVuelta();
  anotarLlave();
  return !!coop.s.volvio;
}

function ponerGuerra(o) {
  if (!o) return;
  if (o.reglas === 'todos' || o.reglas === 'equipos') coop.reglas = o.reglas;
  if ('tiempo' in o) coop.tiempo = tiempoValido(o.tiempo);
  if ('radio' in o) coop.radio = radioValido(o.radio);
  if ('pen' in o) coop.pen = Pen.valida(o.pen);
}

export function enlace() { return coop.codigo ? net.inviteLink(coop.codigo) : ''; }
export function urlWhatsapp() {
  const texto = t('invitar.whatsapp', { jugador: coop.nombre || t('invitar.tuPareja'), enlace: enlace() });
  return net.whatsappUrl(coop.codigo, coop.nombre, texto);
}
export function activo() { return !!coop.s; }
export function conectado() { return !!coop.s && conectados().length > 0; }

export function enviar(m) {
  if (!coop.s) return;
  try { coop.s.send(m); } catch (e) { /* la desconexión se detecta aparte */ }
}
export function enviarA(id, m) {
  if (!coop.s || id === coop.myId) return;
  try { coop.s.sendTo(id, m); } catch (e) { /* nada */ }
}

// ------------------------------------------------------------ sala de espera
function mensajeSala() {
  const listos = {};
  for (const p of coop.jugadores.values()) listos[p.id] = !!p.listo;
  return {
    t: 'sala', modo: coop.modo, mixto: coop.mixto, max: coop.max, vidas: coop.vidas, esc: Esc.idSala(), listos,
    reglas: coop.reglas, tiempo: coop.tiempo, radio: coop.radio, det: true, pen: coop.pen,
  };
}
function firmaReglas() { return [coop.modo, coop.mixto, coop.vidas, coop.reglas, coop.tiempo, coop.radio, coop.pen, Esc.idSala()].join('|'); }
/** Anfitrión: cambia modo / mixto de la sala y avisa a todos. */
export function configurar(opts) {
  if (!coop.host || coop.enPartida) return;
  if (opts && MODOS.includes(opts.modo)) coop.modo = opts.modo;
  if (opts && 'mixto' in opts) coop.mixto = !!opts.mixto;
  if (opts && 'vidas' in opts) coop.vidas = Versus.vidasValidas(opts.vidas);
  ponerGuerra(opts);
  // Cambió lo que ya habían aceptado: «Estoy listo» se pide otra vez.
  const firma = firmaReglas(), nuevas = coop.firma !== undefined && firma !== coop.firma;
  coop.firma = firma;
  if (nuevas) for (const p of coop.jugadores.values()) p.listo = false;
  enviar(nuevas ? Object.assign(mensajeSala(), { nuevas: 1 }) : mensajeSala());
  if (coop.alSala) coop.alSala();
}
/** Invitado: marca si está listo. */
export function ponerListo(v) {
  coop.listo = !!v; coop.reglasNuevas = false;
  enviar({ t: 'listo', v: coop.listo, pt: Versus.v.partida || undefined });
  if (coop.alSala) coop.alSala();
}
/** Equipo de cada jugador (0/1) en orden de llegada, alternando para equilibrar. */
export function repartoEquipos() {
  const ids = [];
  const lista = coop.s ? coop.s.players().map((p) => p.id) : [coop.myId];
  for (const id of lista) if (!ids.includes(id)) ids.push(id);
  const r = {};
  ids.forEach((id, i) => { r[id] = i % 2; });
  return r;
}
/** Para la interfaz: [{id, nombre, host, yo, listo, equipo}] en orden de llegada. */
export function lista() {
  if (!coop.s) return [];
  const eq = repartoEquipos();
  return coop.s.players().map((p) => {
    const f = coop.jugadores.get(p.id);
    const yo = p.id === coop.myId;
    return {
      id: p.id, nombre: yo ? coop.nombre : (f ? f.nombre : p.name), host: !!p.isHost, yo,
      listo: !!p.isHost || (yo ? coop.listo : !!(f && f.listo)), equipo: eq[p.id] || 0, via: coop.s.via ? coop.s.via(p.id) : '',
    };
  });
}

// ------------------------------------------------------------ red
function cablear() {
  const s = coop.s;
  coop.jugadores.clear();
  actualizarComp();
  coop.anfitrionSalio = false;
  coop.anfitrionCallado = false;
  coop.enPartida = false;
  coop.listo = false; coop.reglasNuevas = false; coop.firma = coop.host ? firmaReglas() : undefined;
  let entradas = 0;
  s.on('peer-join', (p) => {
    if (!p || p.id === coop.myId) return;
    entradas++;
    const f = coop.jugadores.get(p.id) || fichaNueva(p.id, p.name);
    f.nombre = String(p.name || f.nombre || t('hud.companero')).slice(0, 24);
    f.conectado = true; f.visto = performance.now();
    coop.jugadores.set(p.id, f);
    actualizarComp();
    if (coop.host) enviar(mensajeSala()); // el nuevo recibe modo, mixto y quién está listo
    if (coop.alUnirse) coop.alUnirse(f.nombre, f.id);
    if (coop.alSala) coop.alSala();
  });
  // Recargó la página en plena partida: se le cuenta cómo va y sigue con sus vidas y sus bajas.
  s.on('peer-full', (p) => { if (coop.s === s && coop.alLlena) coop.alLlena(p); }); // un amigo no cupo (solo lo sabe el anfitrión)
  s.on('peer-back', (p) => {
    const f = p && coop.jugadores.get(p.id);
    if (!f || !coop.host) return;
    f.visto = performance.now(); f.conectado = true; f.cupos = null;
    enviarA(p.id, mensajeSala());
    const est = coop.enPartida && inicio && coop.modoPartida !== 'zonas' ? Versus.estadoPara(p.id) : null;
    if (est) enviarA(p.id, Object.assign({}, inicio, { vuelta: est }));
    if (coop.alSala) coop.alSala();
  });
  s.on('peer-leave', (p) => {
    if (!p) return;
    if (!coop.host && p.id === 'host') { anfitrionSeFue(); return; }
    const f = coop.jugadores.get(p.id);
    if (!f) return;
    coop.jugadores.delete(p.id);
    actualizarComp();
    const nombre = f.nombre || p.name || '', antes = entradas;
    // diferido: si en el mismo instante se va el anfitrión, eso manda (fin de la partida para todos)
    setTimeout(() => {
      if (coop.anfitrionSalio || !coop.s) return;
      if (coop.enPartida) {
        if (coop.modoPartida === 'zonas') Zonas.alSalirJugador(p.id, nombre);
        else Versus.alSalirJugador(p.id, nombre);
      }
      // si su puesto se ocupó en ese mismo instante (abrió otra vez el enlace), lo que queda escrito es quién entró
      if (coop.alSalir && (coop.enPartida || antes === entradas)) coop.alSalir(nombre, p.id);
      probarRevancha();
      if (coop.alSala) coop.alSala();
    }, 0);
  });
  s.on('host-left', () => anfitrionSeFue());
  // Anfitrión congelado (llamada, WhatsApp…): se avisa y se espera hasta 20 s antes de darlo por ido.
  s.on('host-silent', () => { if (coop.s !== s || coop.anfitrionSalio) return; coop.anfitrionCallado = true; if (coop.alAnfitrionCallado) coop.alAnfitrionCallado(true); });
  s.on('host-back', () => { if (coop.s !== s || !coop.anfitrionCallado) return; coop.anfitrionCallado = false; if (coop.alAnfitrionCallado) coop.alAnfitrionCallado(false); });
  s.on('message', (m, from) => {
    if (typeof m === 'string') { try { m = JSON.parse(m); } catch (e) { return; } }
    if (m && typeof m === 'object' && typeof m.t === 'string') {
      try { recibir(m, from); } catch (e) { console.error(e); }
    }
  });
  s.on('error', (e) => { if (coop.alError) coop.alError(e); });
  coop.salaALaVista = true;
  s.on('red', (x) => { if (coop.s !== s) return; coop.salaALaVista = !!x.ok; if (coop.alRed) coop.alRed(coop.salaALaVista); });
  clearInterval(intervalo);
  intervalo = setInterval(latido, 125);
}

function anfitrionSeFue() {
  if (coop.anfitrionSalio) return;
  coop.anfitrionSalio = true; olvidarVuelta();
  if (coop.anfitrionCallado) { coop.anfitrionCallado = false; if (coop.alAnfitrionCallado) coop.alAnfitrionCallado(false); }
  coop.jugadores.clear(); actualizarComp();
  const enJuego = coop.enPartida && (G.estado === 'juego' || G.estado === 'pausa');
  if (enJuego) {
    if (coop.modoPartida === 'zonas') Zonas.terminar('anfitrion');
    else Versus.terminar('anfitrion');
  }
  coop.enPartida = false;
  if (coop.alAnfitrionSalio) coop.alAnfitrionSalio(enJuego);
}

let pasoLatido = 0;
function latido() {
  if (!coop.s) return;
  const ahora = performance.now();
  for (const f of coop.jugadores.values()) f.lento = f.conectado && !coop.s.local && ahora - f.visto > 2500;
  pasoLatido++;
  // también en la pantalla final: quien recarga ahí vuelve a la sala
  if (coop.enPartida && pasoLatido % 16 === 0 && aDistancia(coop.modoPartida) && G.estado !== 'titulo') anotarVuelta();
  if (!coop.enPartida || (G.estado !== 'juego' && G.estado !== 'pausa')) return;
  if (coop.modoPartida === 'zonas') { if (pasoLatido % 2 === 0) Zonas.latido(); }
  else Versus.latido();
}

/**
 * Límite por jugador y tipo de mensaje: 'rafaga' seguidos y después uno cada 'cadaMs'. Devuelve false si se pasa.
 * Con ráfaga porque la red (o una reconexión) puede juntar mensajes legítimos.
 */
export function permitido(f, tipo, rafaga, cadaMs) {
  const ahora = performance.now();
  const c = f.cupos || (f.cupos = new Map());
  let x = c.get(tipo);
  if (!x) { x = { n: rafaga, t: ahora }; c.set(tipo, x); }
  x.n = Math.min(rafaga, x.n + (ahora - x.t) / cadaMs); x.t = ahora;
  if (x.n < 1) return false;
  x.n--;
  return true;
}
/** Número dentro de [min, max]; 'def' si no es un número. */
export function numero(x, min, max, def) {
  if (typeof x !== 'number' || x !== x) return def;
  return x < min ? min : x > max ? max : x;
}

function recibir(m, from) {
  const f = coop.jugadores.get(from);
  if (f) { f.visto = performance.now(); f.conectado = true; }
  switch (m.t) {
    case 'sala':
      if (coop.host || from !== 'host') return; // las opciones de la sala solo las cambia el anfitrión
      if (coop.enPartida && G.estado === 'fin') { coop.anfitrionEnSala = true; if (f) f.listo = false; } // terminó y se fue a la sala
      if (MODOS.includes(m.modo)) coop.modo = m.modo;
      coop.mixto = !!m.mixto;
      if (m.esc) Esc.elegir(m.esc, { temporal: true }); // escenario del anfitrión
      if (m.vidas !== undefined) coop.vidas = Versus.vidasValidas(m.vidas);
      if (m.max) coop.max = Math.max(2, Math.min(MAX_JUGADORES, m.max | 0));
      ponerGuerra(m);
      if (m.nuevas) { coop.reglasNuevas = coop.listo; coop.listo = false; }
      if (m.listos && typeof m.listos === 'object') for (const id in m.listos) { const x = coop.jugadores.get(id); if (x) x.listo = !!m.listos[id]; }
      if (coop.alSala) coop.alSala();
      return;
    case 'listo':
      // un "listo" que se cruzó con el inicio no cuenta para la revancha siguiente
      if (coop.enPartida && (G.estado === 'juego' || G.estado === 'pausa')) return;
      if (m.pt && Versus.v.partida && m.pt !== Versus.v.partida) return;
      if (f) f.listo = !!m.v;
      if (coop.alSala) coop.alSala();
      probarRevancha();
      return;
    case 'start':
      if (from !== 'host' || coop.host) return;
      empezarLocal(m);
      return;
    case 'ping':
      if (!f || !permitido(f, 'ping', 1, 2500)) return; // no se puede llenar de alertas a los demás
      if (coop.enPartida && G.estado !== 'titulo') {
        H.hudAlerta(t('coop.necesitaAyuda', { jugador: f ? f.nombre : t('hud.companero') }));
        sfxAviso();
        vibrar([90, 50, 90]);
      }
      return;
  }
  if (!f || !coop.enPartida) return; // datos de juego de alguien que ya no está o fuera de partida
  if (coop.modoPartida === 'zonas') Zonas.recibir(m, from, f);
  else Versus.recibir(m, from, f);
}

// ------------------------------------------------------------ partida
function reiniciarFichas() {
  for (const f of coop.jugadores.values()) {
    f.hp = 100; f.kills = 0; f.score = 0; f.alive = true; f.caido = false; f.lento = false;
    f.frags = 0; f.muertes = 0; f.vivo = true; f.conPos = false; f.inv = 0; f.flash = 0;
    f.listo = false; // para la próxima: se pide otra vez al volver a la sala
    f.cupos = null; f.pausaDesde = 0; f.reviveT = 0;
  }
  coop.listo = false;
}

function empezarLocal(m) {
  if (!coop.host && m.esc) Esc.elegir(m.esc, { temporal: true });
  const modo = MODOS.includes(m.modo) ? m.modo : 'zonas';
  if (coop.enPartida) { // ya había una partida (p. ej. reinicio): se cierra limpia
    if (coop.modoPartida === 'zonas') Zonas.limpiar(); else Versus.limpiar();
  }
  coop.modoPartida = modo;
  coop.mixto = !!m.mixto;
  coop.enPartida = true;
  olvidarSala();
  reiniciarFichas();
  if (coop.alEmpezar) coop.alEmpezar(modo);
  coop.anfitrionEnSala = false;
  olvidarVuelta();
  if (m.vuelta && volver) m.vuelta.equipaje = volver;
  volver = null;
  if (modo === 'zonas') Zonas.empezar(m);
  else { Versus.empezar(m); if (modo !== 'cuarto') anotarVuelta(); }
}

let inicio = null; // lo que se mandó al empezar esta partida (para quien recarga)
/** Cuántos jugadores pide el modo de la sala. */
export function minimo() { return coop.modo === 'infeccion' ? MINIMO_INFECCION : 2; }
export function alcanzan() { return conectado() && total() >= minimo(); }
/** Anfitrión pulsa "Empezar". Devuelve false si aún faltan jugadores en la sala. */
export function empezar() {
  if (!coop.host || !coop.s) return false;
  if (!alcanzan()) return false;
  coop.s.setLocked(true);
  const m = { t: 'start', modo: coop.modo, mixto: coop.mixto, wave: 1, esc: Esc.idSala() };
  if (coop.modo === 'zonas') m.q = Zonas.cuota(1, total());
  else if (coop.modo === 'cuarto') {
    const eq = repartoEquipos();
    Object.assign(m, Versus.preparar(coop.reglas, eq), { vidas: coop.vidas, tiempo: coop.tiempo, reglas: coop.reglas, det: true, mixto: false },
      Cuarto.preparar(Object.keys(eq), coop.radio, coop.reglas === 'equipos' ? eq : null));
  } else Object.assign(m, Versus.preparar(coop.modo, repartoEquipos()), { vidas: coop.vidas, tiempo: coop.tiempo });
  if (coop.modo !== 'zonas') m.pen = coop.pen;
  inicio = m;
  // en el cuarto hay que volver a sincronizar la posición y en Zombis el estado de la zona: ahí, como siempre
  coop.s.guardarPuesto(aDistancia(coop.modo) ? PUESTO_MS : 0);
  enviar(m);
  empezarLocal(m);
  return true;
}

/** Anfitrión, en plena guerra del mismo cuarto: seguir A distancia con la misma gente y las mismas reglas. */
export function pasarADistancia() {
  if (!coop.host || !coop.s || !coop.enPartida || coop.modoPartida !== 'cuarto') return false;
  coop.modo = coop.reglas === 'equipos' ? 'equipos' : 'todos';
  enviar(mensajeSala());
  return empezar();
}

/** Pantalla final: pedir la revancha. Con el "listo" de siempre, así también la acepta quien ya volvió a la sala. */
export function pedirRevancha() {
  ponerListo(true);
  probarRevancha();
}
/** { pedida (por mí), quieren: [nombres], faltan: [nombres] } */
export function revancha() {
  const l = conectados();
  return { pedida: coop.listo, quieren: l.filter((f) => f.listo).map((f) => f.nombre), faltan: l.filter((f) => !f.listo).map((f) => f.nombre) };
}
function probarRevancha() { // el anfitrión empieza cuando la pidieron todos
  if (!coop.host || !coop.listo || !coop.enPartida || G.estado !== 'fin') return;
  const l = conectados();
  if (l.length && l.every((f) => f.listo)) empezar();
}

/** Al terminar la partida y volver a la sala. */
export function volverASala() {
  if (coop.enPartida) { if (coop.modoPartida === 'zonas') Zonas.limpiar(); else Versus.limpiar(); }
  coop.enPartida = false;
  coop.modoPartida = '';
  // Los "listo" se borran al empezar la partida, no aquí: un invitado puede volver a la sala y marcarse listo
  // antes que el anfitrión, y no debe perderse.
  coop.anfitrionEnSala = false;
  if (coop.host && coop.s) { coop.listo = false; coop.s.setLocked(false); coop.s.guardarPuesto(ESPERA_SALA_MS, true); inicio = null; enviar(mensajeSala()); }
}

export function pedirAyuda() {
  if (!coop.enPartida) return;
  const now = performance.now();
  if (now - ultimaAyuda < 3000) { H.hudAviso(t('coop.yaAvisaste'), 1400); return; }
  ultimaAyuda = now;
  enviar({ t: 'ping' });
  H.hudAviso(t('coop.avisaste'), 1600);
}

/** conNota: sin borrar la nota para volver (se está intentando volver). */
export function cerrar(conNota) {
  intento++; if (coop.s) olvidarSala(); if (conNota !== true) olvidarVuelta(); inicio = null; volver = null; coop.anfitrionEnSala = false;
  clearInterval(intervalo);
  if (coop.enPartida) {
    if (coop.modoPartida === 'zonas') Zonas.limpiar(); else Versus.limpiar();
  }
  if (coop.s) { try { coop.s.close(); } catch (e) { /* nada */ } }
  coop.s = null; coop.codigo = ''; coop.myId = '';
  coop.jugadores.clear(); actualizarComp();
  coop.enPartida = false; coop.modoPartida = ''; coop.listo = false;
  if (coop.anfitrionCallado) { coop.anfitrionCallado = false; if (coop.alAnfitrionCallado) coop.alAnfitrionCallado(false); }
  Esc.soltarTemporal();
}

/** ¿Sigue abierta la sala? (para "Volver a la sala" del invitado) */
export function salaViva() { return !!coop.s && !coop.anfitrionSalio && !coop.s.closed; }
