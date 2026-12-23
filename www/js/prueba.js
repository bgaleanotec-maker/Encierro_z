// Prueba gratis con TODO desbloqueado (3 días por defecto: COBRO.prueba.dias en cobro-config.js).
// Sin tarjeta, sin registro y sin cobro automático. Abre armas, modos y escenarios con munición
// normal; la munición ilimitada, el kit y los aspectos se compran aparte, también durante la prueba.
//
// Estados: 'no-iniciada' → 'activa' (N días desde que empieza la PRIMERA partida) → 'terminada'.
// Al terminar sigue gratis: modo básico (pistola) en Zombis, Polígono con todas las armas y
// unirse a salas por invitación. El Pase se ofrece, pero nunca se cobra nada solo.
//
// Dónde se guarda (sin pedir ningún dato personal):
//   - localStorage 'sv.prueba.v1' (lectura síncrona, para pintar al instante);
//   - IndexedDB 'encierroz' / 'kv' (copia: sobrevive a quien borra solo el localStorage).
//   Al arrancar se juntan las dos copias y gana la más restrictiva (el inicio más antiguo).
//
// Límite honesto: quien borra TODOS los datos de la app (o la reinstala) puede volver a empezar la
// prueba. Se acepta al lanzar: impedirlo pide un servidor y guardar un identificador del dispositivo
// (ver docs/monetizacion.md).
//
// Reloj: se guarda el último momento visto. Si alguien atrasa el reloj del celular, la cuenta
// sigue desde el último momento visto (atrasar la hora no devuelve días de prueba). Mientras el reloj siga
// atrasado, ese momento avanza con el tiempo que el juego lleva abierto (marcarHora): antes se quedaba quieto,
// y poner la misma fecha antes de cada partida daba prueba y munición de 24 h sin fin.
import { t } from './i18n.js';
import { COBRO, duracionPruebaMs } from './cobro-config.js';

export const DURACION_MS = duracionPruebaMs();
export const DIAS = COBRO.prueba.dias;
const KEY = 'sv.prueba.v1';
const IDB_DB = 'encierroz', IDB_STORE = 'kv';

const oyentes = new Set();
let estadoMem = null; // { inicio: ms|null, visto: ms, finAvisado: bool, ancla?: ms de la última compra }
let relojInterno = null; // performance.now() de la última marcarHora(): no depende de la fecha del celular

function almacen() { try { return globalThis.localStorage || null; } catch (e) { return null; } }

function valido(d) {
  return d && typeof d === 'object' && (d.inicio === null || Number.isFinite(d.inicio));
}

function normal(d) {
  const e = {
    inicio: d && Number.isFinite(d.inicio) ? d.inicio : null,
    visto: d && Number.isFinite(d.visto) ? d.visto : 0,
    finAvisado: !!(d && d.finAvisado),
  };
  if (d && d.ancla > 0) e.ancla = d.ancla;
  return e;
}

// Junta dos copias: gana el inicio más antiguo, el último visto más reciente y el aviso ya dado.
export function juntar(a, b) {
  const x = normal(a), y = normal(b);
  let inicio = x.inicio;
  if (y.inicio !== null && (inicio === null || y.inicio < inicio)) inicio = y.inicio;
  const r = { inicio, visto: Math.max(x.visto, y.visto), finAvisado: x.finAvisado || y.finAvisado };
  if (x.ancla || y.ancla) r.ancla = Math.max(x.ancla || 0, y.ancla || 0);
  return r;
}

function leerLocal() {
  const s = almacen();
  if (!s) return null;
  try { const d = JSON.parse(s.getItem(KEY) || 'null'); return valido(d) ? d : null; } catch (e) { return null; }
}

function guardar() {
  const s = almacen();
  const v = JSON.stringify(estadoMem);
  if (s) { try { s.setItem(KEY, v); } catch (e) { /* lleno o bloqueado */ } }
  idbPoner(v);
}

function cargar() {
  if (!estadoMem) estadoMem = normal(leerLocal());
  return estadoMem;
}

// ---------- IndexedDB (copia de respaldo; todo opcional y sin errores visibles) ----------
let conexion = null;
function idbAbrir() {
  if (!conexion) conexion = new Promise((res) => {
    try {
      const idb = globalThis.indexedDB;
      if (!idb) { res(null); return; }
      const r = idb.open(IDB_DB, 1);
      r.onupgradeneeded = () => { try { r.result.createObjectStore(IDB_STORE); } catch (e) { /* ya existe */ } };
      r.onsuccess = () => { r.result.onclose = () => { conexion = null; }; res(r.result); };
      r.onerror = () => res(null);
    } catch (e) { res(null); }
  });
  return conexion;
}
async function idbPoner(v) {
  const db = await idbAbrir();
  if (!db) return;
  try { db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(v, KEY); } catch (e) { conexion = null; }
}
async function idbLeer() {
  const d = await leerCopia(KEY);
  return valido(d) ? d : null;
}

/** Lee un JSON de la copia en IndexedDB (null si no hay). */
export async function leerCopia(clave) {
  const db = await idbAbrir();
  if (!db) return null;
  return new Promise((res) => {
    try {
      const r = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(clave);
      r.onsuccess = () => { try { res(JSON.parse(r.result || 'null')); } catch (e) { res(null); } };
      r.onerror = () => res(null);
    } catch (e) { conexion = null; res(null); }
  });
}

/**
 * Guarda un JSON en IndexedDB y espera a que esté escrito en el disco (hasta 3 s). true si quedó.
 * El localStorage de Chrome se escribe en memoria y baja al disco segundos después: no basta para lo pagado.
 */
export async function asegurarCopia(clave, valor) {
  const db = await idbAbrir();
  if (!db) return false;
  return new Promise((res) => {
    const reloj = setTimeout(() => res(false), 3000);
    const fin = (ok) => { clearTimeout(reloj); res(ok); };
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite', { durability: 'strict' });
      tx.oncomplete = () => fin(true);
      tx.onerror = tx.onabort = () => fin(false);
      tx.objectStore(IDB_STORE).put(JSON.stringify(valor), clave);
    } catch (e) { conexion = null; fin(false); }
  });
}

/** Lee la copia de IndexedDB y la junta con la de localStorage. Llamar una vez al arrancar. */
export async function sincronizar() {
  const antes = estado();
  const otra = await idbLeer();
  estadoMem = juntar(cargar(), otra);
  guardar();
  if (estado() !== antes) avisar();
  return estado();
}

// ---------- reloj ----------
function ahoraEfectivo(ahora) {
  const e = cargar();
  return Math.max(ahora, e.visto || 0);
}
function marcarVisto(ahora) {
  const e = cargar();
  if (ahora > (e.visto || 0)) { e.visto = ahora; guardar(); }
}

const SALTO_MS = 60 * 24 * 3600e3, DIA_MS = 24 * 3600e3;
/**
 * Hora para vencimientos de lo comprado: si alguien atrasó el reloj, cuenta desde el último momento
 * visto. Un salto de más de 60 días es un reloj dañado: se ignora, para no quitarle nada a quien pagó.
 * Salvo que el reloj marque una fecha anterior a la última compra: ahí el dañado (o movido) es el de ahora.
 */
export function horaSegura(real = Date.now()) {
  const e = cargar(), v = e.visto || 0, a = e.ancla || 0;
  if (a && real < a - DIA_MS) return v > a && v - a < SALTO_MS ? v : a;
  return v > real && v - real < SALTO_MS ? v : real;
}
/**
 * Recuerda la hora actual (al empezar cualquier partida y cada minuto de juego). Con el reloj atrasado,
 * suma el tiempo que de verdad pasó desde la marca anterior.
 */
export function marcarHora(ahora = Date.now(), interno = performance.now()) {
  const e = cargar(), paso = relojInterno === null ? 0 : interno - relojInterno;
  relojInterno = interno;
  if (ahora < e.visto && paso > 0) { e.visto += paso; guardar(); } else marcarVisto(ahora);
}
/** Google acaba de cobrar: con el reloj muy dañado no habría podido, así que esta fecha es de fiar. */
export function anclar(ahora = Date.now()) {
  const e = cargar();
  if (ahora > (e.ancla || 0)) { e.ancla = ahora; guardar(); }
}

// ---------- consulta ----------
/** 'no-iniciada' | 'activa' | 'terminada' */
export function estado(ahora = Date.now()) {
  const e = cargar();
  if (e.inicio === null) return 'no-iniciada';
  return ahoraEfectivo(ahora) - e.inicio < DURACION_MS ? 'activa' : 'terminada';
}

export function activa(ahora = Date.now()) { return estado(ahora) === 'activa'; }

/** Milisegundos que quedan (la prueba completa si no ha empezado; 0 si terminó). */
export function restante(ahora = Date.now()) {
  const e = cargar();
  if (e.inicio === null) return DURACION_MS;
  return Math.max(0, e.inicio + DURACION_MS - ahoraEfectivo(ahora));
}

/** Momento en que termina (ms) o null si no ha empezado. */
export function finEn() {
  const e = cargar();
  return e.inicio === null ? null : e.inicio + DURACION_MS;
}

/** Partes del tiempo restante: { d, h, m } (redondeo hacia abajo; nunca negativo). */
export function partes(ms) {
  const min = Math.max(0, Math.floor(ms / 60000));
  return { d: Math.floor(min / 1440), h: Math.floor((min % 1440) / 60), m: min % 60 };
}

/** Texto del tiempo que queda, ej. "Te quedan 2 días y 5 h de prueba completa". */
export function textoRestante(ahora = Date.now()) {
  const st = estado(ahora);
  if (st === 'no-iniciada') return t('prueba.antes', { d: DIAS });
  if (st === 'terminada') return t('prueba.terminada', { d: DIAS });
  const { d, h, m } = partes(restante(ahora));
  if (d >= 2) return t('prueba.quedanDias', { d, h });
  if (d === 1) return t('prueba.quedan1Dia', { h });
  if (h >= 1) return t('prueba.quedanHoras', { h, m });
  return t('prueba.quedanMin', { m: Math.max(1, m) });
}

// ---------- cambios ----------
/** Empieza la prueba si aún no empezó (al iniciar la primera partida). Devuelve el estado. */
export function alEmpezarPartida(ahora = Date.now()) {
  const e = cargar();
  marcarVisto(ahora);
  if (e.inicio === null) {
    e.inicio = ahora;
    guardar();
    avisar(estado(ahora));
  }
  return estado(ahora);
}

/** ¿Hay que mostrar la pantalla de fin de prueba? Solo una vez y solo si terminó. */
export function debeAvisarFin(ahora = Date.now()) {
  return estado(ahora) === 'terminada' && !cargar().finAvisado;
}
export function marcarFinAvisado() {
  const e = cargar();
  if (!e.finAvisado) { e.finAvisado = true; guardar(); }
}

/** fn(estado) cuando la prueba empieza o termina (al sincronizar). Devuelve la baja. */
export function alCambiar(fn) {
  if (typeof fn !== 'function') return () => {};
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}
function avisar(st = estado()) {
  for (const fn of Array.from(oyentes)) { try { fn(st); } catch (e) { /* nada */ } }
}

/** Solo para pruebas. */
export function _reiniciarParaPruebas() { estadoMem = null; relojInterno = null; conexion = null; oyentes.clear(); }
