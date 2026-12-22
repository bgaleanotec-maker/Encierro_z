// Modo "Liberar zonas" (cooperativo, 1 a 8 jugadores).
// Una serie de zonas con nombre (Casa, Calle, Mercado, Hospital, Estación). Cada zona pide un cupo de bajas
// del equipo (según cuántos juegan). Cada quien pelea con los zombis que le salen en su propio lugar; las bajas
// van al anfitrión, que cuenta, avisa el avance y abre la siguiente zona (más difícil).
// Si alguien cae, vuelve cuando el equipo suma REVIVIR_BAJAS bajas o al liberar la zona. Si caen todos, se acaba.
import { coop, enviar, conectados, total, permitido, numero } from '../coop.js';
import { G, nuevaPartida, iniciarOleada, finPartida, pasarASolo } from '../game.js';
import * as Z from '../enemies.js';
import * as H from '../hud.js';
import { sfxAviso } from '../audio.js';
import { vibrar } from '../settings.js';
import { t } from '../i18n.js';
import * as Tarjeta from './tarjeta.js';
import { reapareciendo } from '../combate.js';

export const ZONAS = ['casa', 'calle', 'mercado', 'hospital', 'estacion'];
export const REVIVIR_BAJAS = 5;
const PAUSA_ZONA_MS = 3000;
export const ESPERA_PAUSADOS_MS = 60000; // si todos los que quedan en pie llevan esto en pausa, se acaba
// Bajas que se le creen a un invitado: 25 seguidas (una granada, o lo que juntó un corte de red) y luego 6 por segundo.
const BAJAS_RAFAGA = 25, BAJA_CADA_MS = 165;

/** Bajas que pide la zona n con 'jugadores' en la sala. */
export function cuota(n, jugadores) {
  const j = Math.max(1, Math.min(8, jugadores | 0));
  return Math.round((6 + 4 * (n - 1)) * (0.6 + 0.4 * j));
}
export function nombreZona(n) {
  const id = ZONAS[Math.max(0, Math.min(ZONAS.length - 1, n - 1))];
  return t('zona.' + id);
}

export const z = {
  n: 1, k: 0, q: 0, limpia: false, victoria: false, razon: '',
  revivir: new Map(), // (anfitrión) id caído -> bajas del equipo desde que cayó
  invulT: 0, timer: 0, esperaPausados: ESPERA_PAUSADOS_MS,
};

// ------------------------------------------------------------ ganchos del juego
const modo = {
  id: 'zonas', sinFin: true,
  banner(n) {
    return [t('zona.titulo', { i: n, n: ZONAS.length, zona: nombreZona(n) }), t('zona.sub', { q: z.q })];
  },
  hud() {
    poner('oleadaTexto', t('zona.hud', { i: z.n, n: ZONAS.length, zona: nombreZona(z.n) }));
    const falta = Math.max(0, z.q - z.k);
    poner('quedanTexto', z.limpia ? t('zona.liberada') : t('zona.faltan', { n: falta }));
  },
  invulnerable() { return z.invulT > 0; },
  actualizar(dt) { if (z.invulT > 0) z.invulT -= dt; },
  fin() {
    const r = { zonas: true, victoria: z.victoria, zona: z.n, zonaNombre: nombreZona(z.n) };
    if (z.razon === 'anfitrion') r.titulo = 'fin.anfitrionSalio';
    else if (z.victoria) r.titulo = 'zona.victoria';
    else if (coop.jugadores.size > 1) r.titulo = 'fin.cayeronTodos';
    return r;
  },
  alSalir() { Tarjeta.ocultar(); clearTimeout(z.timer); },
};

// Escribe en un elemento del HUD sin pasar por la caché de hud.js (se reinicia al salir del modo).
const ultimos = {};
function poner(id, txt) {
  if (ultimos[id] === txt || typeof document === 'undefined') return;
  const e = document.getElementById(id);
  if (e) { e.textContent = txt; ultimos[id] = txt; }
}

function prepararRed() {
  G.red = {
    onKill(kind) { if (G.modo !== modo) return; enviar({ t: 'kill', kind }); if (coop.host) contarBaja(coop.myId); },
    onDown() { enviar({ t: 'down' }); if (coop.host) alCaer(coop.myId); },
    onWaveClear() { /* las zonas las cierra el anfitrión */ },
    onEnd() { enviar({ t: 'end' }); },
    // Solo el anfitrión decide si cayeron todos. Un invitado que cae siempre queda "caído" y espera su respuesta:
    // con lo que él sabe podía darse por perdido justo cuando al otro lo levantaban, y su partida terminaba
    // mientras la del anfitrión seguía esperándolo para siempre. Con la zona recién liberada nadie pierde: al
    // abrir la siguiente se levantan todos.
    companeroVivo() { return coop.host ? z.limpia || conectados().some((p) => !p.caido) : conectados().length > 0; },
    companeroListo() { return true; },
    puntosCompanero() { let s = 0; for (const p of coop.jugadores.values()) s += p.score | 0; return s; },
    hud() { pintarEquipo(); },
  };
}

function pintarEquipo() {
  const otros = Array.from(coop.jugadores.values());
  const equipo = G.puntos + G.red.puntosCompanero();
  if (otros.length <= 1) { // dos jugadores: la tarjeta de compañero de siempre
    Tarjeta.ocultar();
    H.hudCompanero(coop.comp, equipo);
    return;
  }
  const comp = document.getElementById('companero');
  if (comp && !comp.hidden) comp.hidden = true;
  const filas = [{ nombre: coop.nombre, hp: G.hp, txt: t('zona.bajas', { n: G.bajas }), estado: G.caido ? 'caido' : 'ok', yo: true }];
  for (const p of otros) {
    filas.push({
      nombre: p.nombre, hp: p.hp, txt: p.caido ? t('hud.compCaido') : t('zona.bajas', { n: p.kills }),
      estado: !p.conectado ? 'off' : p.caido ? 'caido' : p.lento ? 'lento' : 'ok',
    });
  }
  Tarjeta.pintar(filas, t('zona.equipo', { n: total() }), t('hud.equipo', { n: equipo }));
}

// ------------------------------------------------------------ inicio
export function empezar(m) {
  clearTimeout(z.timer);
  z.n = 1; z.k = 0; z.q = (m && m.q) || cuota(1, total());
  z.limpia = false; z.victoria = false; z.razon = ''; z.invulT = 0; miPausa = 0;
  z.revivir.clear();
  for (const k in ultimos) delete ultimos[k];
  prepararRed();
  nuevaPartida(true);
  G.modo = modo;
  iniciarOleada(1);
}

function empezarZona(n, q) {
  if (G.modo !== modo) return;
  clearTimeout(z.timer);
  z.n = n; z.k = 0; z.q = q || cuota(n, total()); z.limpia = false;
  z.revivir.clear();
  for (const p of coop.jugadores.values()) { p.caido = false; p.alive = true; p.reviveT = performance.now(); }
  if (G.estado === 'juego' || G.estado === 'pausa') iniciarOleada(n); // también levanta al que estaba caído
}

// ------------------------------------------------------------ mensajes
export function recibir(m, from, f) {
  if (G.modo !== modo && m.t !== 'state') return; // ya no hay zonas (p. ej. quedó solo)
  switch (m.t) {
    case 'state':
      f.hp = numero(m.hp, 0, 200, 0); f.kills = numero(m.kills, 0, 99999, 0) | 0; f.score = numero(m.score, 0, 99999999, 0) | 0;
      f.arma = typeof m.weapon === 'string' ? m.weapon.slice(0, 16) : '';
      f.pausaDesde = m.pz ? f.pausaDesde || performance.now() : 0;
      // Recién levantado: un estado que salió antes de enterarse todavía dice "caído"; no cuenta.
      if (!m.alive && performance.now() - (f.reviveT || -9999) < 1500) break;
      f.alive = !!m.alive; f.caido = !f.alive;
      break;
    case 'kill':
      if (!permitido(f, 'kill', BAJAS_RAFAGA, BAJA_CADA_MS)) break;
      f.kills++;
      if (coop.host) contarBaja(from);
      break;
    case 'down':
      if (!permitido(f, 'down', 3, 1500)) break;
      f.caido = true; f.alive = false; f.hp = 0; f.reviveT = 0;
      if (G.coop && G.estado === 'juego') {
        H.hudAviso(t('zona.cayo', { jugador: f.nombre, n: REVIVIR_BAJAS }), 3200);
      }
      if (coop.host) alCaer(from);
      break;
    case 'zona': // progreso de la zona: solo lo cuenta el anfitrión
      if (from === 'host' && (m.n | 0) === z.n) { z.k = m.k | 0; z.q = m.q | 0 || z.q; }
      break;
    case 'zona-ok':
      if (from === 'host') alZonaOk(m.n | 0);
      break;
    case 'zona-start':
      if (from === 'host') empezarZona(m.n | 0, m.q | 0);
      break;
    case 'revive':
      if (from !== 'host') break;
      if (m.id === coop.myId) revivirme();
      else levantarFicha(m.id);
      break;
    case 'victoria':
      if (from === 'host') victoria();
      break;
    case 'end': // fin de la partida: solo lo decide el anfitrión (un invitado con el navegador modificado no la termina)
      if (from === 'host') { if (G.coop && (G.estado === 'juego' || G.estado === 'pausa')) finPartida(); break; }
      // De otro jugador solo significa "yo caí" (su partida terminó): cuenta como caído y se revisa si cayeron todos.
      if (!permitido(f, 'down', 3, 1500)) break;
      f.caido = true; f.alive = false; f.hp = 0; f.reviveT = 0;
      if (coop.host) alCaer(from);
      break;
  }
}

export function latido() {
  if (!G.coop) return;
  // quien está por reaparecer (le quedan vidas) cuenta como en pie para el equipo
  enviar({ t: 'state', hp: Math.round(G.hp), kills: G.bajas, score: G.puntos, alive: !G.caido || reapareciendo(), weapon: G.inv[G.cur].def.nombre, pz: G.estado === 'pausa' ? 1 : 0 });
  if (coop.host) revisarPausados();
}

// ------------------------------------------------------------ anfitrión
// Los caídos no pueden hacer nada y nadie más está jugando: quien queda en pie dejó el juego en pausa (o el celular
// en el bolsillo) y todos esperarían sin fin. Pasado un minuto, se acaba.
let miPausa = 0;
function revisarPausados() {
  const ahora = performance.now();
  miPausa = G.estado === 'pausa' ? miPausa || ahora : 0;
  if (z.limpia) return;
  let caidos = 0, desde = 0; // desde: la pausa más reciente de los que siguen en pie
  if (heCaido()) caidos++;
  else if (miPausa) desde = miPausa;
  else return;
  for (const p of conectados()) {
    if (p.caido) caidos++;
    else if (p.pausaDesde) desde = Math.max(desde, p.pausaDesde);
    else return;
  }
  if (caidos && desde && ahora - desde > z.esperaPausados) finPartida();
}
function contarBaja(fromId) {
  if (G.modo !== modo || z.limpia || G.estado === 'fin' || G.estado === 'titulo') return;
  z.k++;
  for (const [id, n] of z.revivir) {
    if (id === fromId) continue;
    const k = n + 1;
    if (k >= REVIVIR_BAJAS) levantar(id); else z.revivir.set(id, k);
  }
  enviar({ t: 'zona', n: z.n, k: z.k, q: z.q });
  if (z.k >= z.q) zonaLimpia();
}

// Caído de verdad: sin vidas. Mientras corre la cuenta para reaparecer sigo en la partida (antes, si el invitado
// caía justo en esos 3 segundos, se acababa para los dos aunque al anfitrión le quedaran vidas).
function heCaido() { return G.caido && !reapareciendo(); }

function alCaer(id) {
  if (z.limpia) return;
  z.revivir.set(id, 0);
  // ¿cayeron todos? (por si los avisos se cruzaron)
  const todos = heCaido() && conectados().every((p) => p.caido);
  if (todos && (G.estado === 'juego' || G.estado === 'pausa')) finPartida();
}

function levantar(id) {
  z.revivir.delete(id);
  enviar({ t: 'revive', id });
  if (id === coop.myId) revivirme();
  else levantarFicha(id);
}
function levantarFicha(id) {
  const p = coop.jugadores.get(id);
  if (!p) return;
  p.caido = false; p.alive = true; p.reviveT = performance.now();
  H.hudAviso(t('zona.volvio', { jugador: p.nombre }), 2200);
}

function zonaLimpia() {
  z.limpia = true;
  const n = z.n;
  enviar({ t: 'zona-ok', n });
  alZonaOk(n);
  clearTimeout(z.timer);
  z.timer = setTimeout(() => {
    if (!G.coop || G.modo !== modo || (G.estado !== 'juego' && G.estado !== 'pausa')) return;
    if (n >= ZONAS.length) { enviar({ t: 'victoria' }); victoria(); return; }
    const q = cuota(n + 1, total());
    enviar({ t: 'zona-start', n: n + 1, q });
    empezarZona(n + 1, q);
  }, PAUSA_ZONA_MS);
}

// ------------------------------------------------------------ todos
function alZonaOk(n) {
  if (G.modo !== modo) return;
  z.limpia = true; z.k = Math.max(z.k, z.q);
  // los zombis que quedan huyen: la zona quedó libre
  for (const e of Z.enemigos) if (!e.muerto) { e.muerto = true; e.tm = 1.0; }
  G.porGenerar = 0; G.oleadaActiva = false;
  const sig = n < ZONAS.length ? t('zona.siguiente', { zona: nombreZona(n + 1) }) : t('zona.ultima');
  H.hudBanner(t('zona.liberadaTitulo', { zona: nombreZona(n) }), sig, PAUSA_ZONA_MS - 300);
  sfxAviso();
  vibrar([60, 40, 60]);
}

function revivirme() {
  if (!G.caido) return;
  G.caido = false;
  G.hp = 60;
  z.invulT = 2;
  H.hudCaido(false);
  H.hudAviso(t('zona.levantaron'), 2400);
  // el equipo te abrió espacio: los zombis cercanos retroceden
  for (const e of Z.enemigos) if (!e.muerto && e.d < 7) e.d += 9;
  vibrar([40, 30, 40]);
}

function victoria() {
  z.victoria = true;
  if (G.estado === 'juego' || G.estado === 'pausa') finPartida();
}

/** Alguien salió de la sala en plena partida. */
export function alSalirJugador(id, nombre) {
  z.revivir.delete(id);
  if (!G.coop || (G.estado !== 'juego' && G.estado !== 'pausa')) return;
  if (coop.jugadores.size === 0) {
    H.hudAviso(t('coop.desconecto'), 3600);
    pasarASolo(); // sin nadie más, este jugador sigue con oleadas normales
    return;
  }
  H.hudAviso(t('zona.salio', { jugador: nombre }), 3000);
  if (coop.host) {
    if (heCaido() && !z.limpia && conectados().every((p) => p.caido)) finPartida();
  }
}

/** El anfitrión se fue: la partida termina para todos. */
export function terminar(razon) {
  z.razon = razon || '';
  if (G.estado === 'juego' || G.estado === 'pausa') finPartida();
}

export function limpiar() {
  clearTimeout(z.timer);
  Tarjeta.ocultar();
  z.revivir.clear();
}
