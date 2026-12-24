// Crecimiento: premios por invitar, reto diario con racha, tabla con amigos, compartir resultado,
// permisos explicados y medición del tiempo hasta el primer disparo. Todo local, sin servidor.
// Se engancha sin tocar el núcleo del juego: envuelve G.ui.fin, mira el estado del juego cada 250 ms
// (barato) y agrega un oyente propio a la sesión de red para saludar con el id anónimo.
import { G } from '../game.js';
import * as Co from '../coop.js';
import * as net from '../net.js';
import * as Esc from '../escenarios.js';
import * as H from '../hud.js';
import { settings } from '../settings.js';
import { idParaAmigos } from './almacen.js';
import { t } from '../i18n.js';
import { estilos } from './estilos.js';
import * as Reto from './reto-diario.js';
import * as Inv from './invitaciones.js';
import * as Amigos from './amigos.js';
import * as Permisos from './permisos.js';
import * as Post from './post-partida.js';
import * as Met from './metricas.js';

export { Permisos };

const ids = new Map(); // id de red -> id anónimo de instalación (de quien saludó en la sala)
let sesion = null;
let porEnlace = false, primerDisparo = false, estadoPrevio = '';
const partida = { activa: false, inicio: 0, esc: '', bajasPorArma: {}, ultBajas: 0, jugadores: 1, sala: false, peers: new Set(), nombres: new Map(), avisado: false, oleada: 0 };

// Uno propio, no el de cuenta.js: ese acompaña las compras y no tiene por qué llegar a los celulares de otros.
const miId = idParaAmigos;

// ---------------------------------------------------------------- saludo en la sala
function alMensaje(m, from) {
  if (typeof m === 'string') { try { m = JSON.parse(m); } catch (e) { return; } }
  if (!m || m.t !== 'crec' || typeof m.id !== 'string' || !from) return;
  ids.set(String(from), m.id.slice(0, 64));
}
function saludar() { if (sesion) try { sesion.send({ t: 'crec', v: 1, id: miId() }); } catch (e) { /* nada */ } }
function vigilarSesion() {
  const s = Co.coop.s || null;
  if (s === sesion) return;
  if (sesion && sesion.off) { try { sesion.off('message', alMensaje); sesion.off('peer-join', saludar); } catch (e) { /* nada */ } }
  sesion = s; ids.clear();
  if (!s || !s.on) return;
  s.on('message', alMensaje);
  s.on('peer-join', saludar);
  saludar();
}

// ---------------------------------------------------------------- seguimiento de la partida
function armaActual() { const w = G.inv && G.inv[G.cur]; return (w && w.def && w.def.id) || ''; }

function empezarPartida() {
  partida.activa = true; partida.inicio = Date.now(); partida.bajasPorArma = {}; partida.ultBajas = G.bajas | 0;
  partida.esc = Esc.idActual(); partida.sala = Co.activo(); partida.jugadores = Co.total(); partida.peers = new Set();
  partida.nombres = new Map(); partida.avisado = false; partida.oleada = 0;
  Met.sumar('partidas');
  if (partida.sala) Met.sumar('partidasSala');
  // Quien entra por un enlace no ve el tutorial de tarjetas: una pista corta en el HUD.
  if (!settings.tutorialVisto) setTimeout(() => { if (G.estado === 'juego') H.hudAviso(t('crec.coach'), 5000); }, 400);
}

function seguirPartida() {
  const b = G.bajas | 0;
  if (b < partida.ultBajas) partida.ultBajas = b;
  if (b > partida.ultBajas) {
    const a = armaActual() || 'otra';
    partida.bajasPorArma[a] = (partida.bajasPorArma[a] | 0) + (b - partida.ultBajas);
    partida.ultBajas = b;
  }
  partida.oleada = Math.max(partida.oleada, G.oleada | 0);
  if (Co.activo()) {
    partida.jugadores = Math.max(partida.jugadores, Co.total());
    for (const f of Co.conectados()) { partida.peers.add(f.id); partida.nombres.set(f.id, f.nombre); }
  }
  if (!partida.avisado) {
    const r = Reto.aplicarPartida(Reto.cargar(), resumen(), undefined);
    if (r.recienCumplido) { partida.avisado = true; H.hudAviso(t('crec.reto.cumplidoHud'), 2800); }
  }
}

function resumen() {
  return { esc: partida.esc, bajasPorArma: partida.bajasPorArma, bajas: G.bajas | 0, oleada: Math.max(partida.oleada, G.oleada | 0), jugadores: partida.jugadores, duracion: (Date.now() - partida.inicio) / 1000 };
}

/** Llamado cada 250 ms (y desde las pruebas). */
export function tic() {
  vigilarSesion();
  Permisos.vigilarJuego();
  const e = G.estado;
  if (e === 'juego' && !partida.activa) empezarPartida();
  if (partida.activa && (e === 'juego' || e === 'pausa')) seguirPartida();
  if (e === 'titulo' && partida.activa) partida.activa = false; // salió sin terminar
  if (!primerDisparo && e === 'juego' && G.gatillo) {
    primerDisparo = true;
    const ms = typeof performance !== 'undefined' && performance.now ? performance.now() : 0;
    if (ms > 0) Met.ttfs(ms, porEnlace);
  }
  if (e === 'titulo' && estadoPrevio !== 'titulo') Post.pintarTitulo();
  estadoPrevio = e;
}

// ---------------------------------------------------------------- fin de partida
function textoModo(st) {
  if (!partida.sala) return t('crec.modo.solo');
  const m = Co.coop.modoPartida || Co.coop.modo || 'zonas';
  return t('crec.modo.' + (['zonas', 'todos', 'equipos', 'infeccion'].includes(m) ? m : 'zonas'));
}

export function alFin(st) {
  if (!partida.activa) return null;
  seguirPartida();
  partida.activa = false;
  const res = resumen();
  const reto = Reto.registrarPartida(res);
  let premio = null, amigos = null;
  if (partida.sala) {
    const soyAnfitrion = !!Co.coop.host;
    const presentes = [...partida.peers];
    const datos = {
      yo: miId(), soyAnfitrion, terminada: true, duracion: res.duracion,
      idsInvitados: soyAnfitrion ? presentes.map((p) => ids.get(p)).filter(Boolean) : [],
      idsAnfitrion: soyAnfitrion ? [] : [ids.get('host')].filter(Boolean),
    };
    const r = Inv.registrar(datos);
    if (r.dias > 0) {
      const porId = new Map(presentes.map((p) => [ids.get(p), partida.nombres.get(p) || '']));
      premio = { dias: r.dias, nombres: r.premiados.map((x) => porId.get(x) || t('sala.tuCompanero')).filter(Boolean) };
    }
    // Tabla con amigos: en zonas puntaje y bajas de cada uno; en versus, bajas (frags).
    const otros = [];
    if (st && st.versus && Array.isArray(st.tabla)) {
      for (const f of st.tabla) if (f.id !== st.yo) otros.push({ idCrec: ids.get(f.id), nombre: f.nombre, puntos: 0, bajas: f.frags | 0 });
    } else {
      for (const p of presentes) {
        const f = Co.ficha(p);
        otros.push({ idCrec: ids.get(p), nombre: (f && f.nombre) || partida.nombres.get(p), puntos: f ? f.score | 0 : 0, bajas: f ? f.kills | 0 : 0 });
      }
    }
    const mio = st && st.versus && Array.isArray(st.tabla) ? (st.tabla.find((x) => x.id === st.yo) || {}) : null;
    amigos = Amigos.registrar({ puntos: mio ? 0 : (st ? st.puntos | 0 : 0), bajas: mio ? mio.frags | 0 : (st ? st.bajas | 0 : 0) }, otros);
  }
  const r = { st: st || {}, reto, premio, amigos, enSala: Co.conectado(), modoTexto: textoModo(st), escTexto: t('esc.' + partida.esc) };
  try { Post.pintarFin(r); } catch (e) { console.error(e); }
  return r;
}

// ---------------------------------------------------------------- arranque
export function iniciarCrecimiento() {
  estilos();
  porEnlace = !!net.roomFromUrl();
  Met.sumar('aperturas');
  if (porEnlace) Met.sumar('porEnlace');
  Permisos.vigilarPermiso();
  if (G.ui && typeof G.ui.fin === 'function' && !G.ui.fin.__crec) {
    const previo = G.ui.fin;
    const f = (st) => { previo(st); try { alFin(st); } catch (e) { console.error(e); } };
    f.__crec = true;
    G.ui.fin = f;
  }
  for (const id of ['btnWhatsapp', 'btnCopiar']) {
    const b = document.getElementById(id);
    if (b && b.addEventListener) b.addEventListener('click', () => Met.sumar('invitaciones'));
  }
  Post.pintarTitulo();
  const h = setInterval(tic, 250);
  if (h && h.unref) h.unref(); // en Node (pruebas) no mantiene vivo el proceso
}
export const _partida = partida;
export const _ids = ids;
