// Crecimiento: premios por invitar, reto diario, carrera (rangos y misiones, en ../carrera), tabla con amigos, compartir resultado,
// permisos explicados y medición del tiempo hasta el primer disparo. Todo local, sin servidor.
// Se engancha sin tocar el núcleo del juego: envuelve G.ui.fin, mira el estado del juego cada 250 ms
// (barato) y agrega un oyente propio a la sesión de red para saludar con el id anónimo.
import { G, ponerAyuda } from '../game.js';
import * as Co from '../coop.js';
import * as net from '../net.js';
import * as Esc from '../escenarios.js';
import * as H from '../hud.js';
import * as Guia from '../guia.js';
import { avisoGlobal } from '../hud.js';
import { settings } from '../settings.js';
import { idParaAmigos, leer, escribir } from './almacen.js';
import { t } from '../i18n.js';
import { esInvitadoWeb } from '../acceso.js';
import * as Lobby from '../lobby.js';
import * as TiendaUI from '../tienda-ui.js';
import * as ModosUI from '../modos-ui.js';
import { estilos } from './estilos.js';
import * as Reto from './reto-diario.js';
import * as Inv from './invitaciones.js';
import * as Amigos from './amigos.js';
import * as Permisos from './permisos.js';
import * as Post from './post-partida.js';
import * as Met from './metricas.js';

export { Permisos };

const ids = new Map(); // id de red -> id anónimo de instalación (de quien saludó en la sala)
const crudas = new Map(); // lo que llegó antes de que bajara la carrera
const tarjetas = new Map(); // id de red -> rango y medalla que luce (carrera/)
let Carr = null, salaAnterior = null; // carrera/index.js, cuando termina de bajar
let sesion = null;
let porEnlace = false, primerDisparo = false, estadoPrevio = '';
const partida = { activa: false, inicio: 0, esc: '', bajasPorArma: {}, ultBajas: 0, jugadores: 1, sala: false, peers: new Set(), nombres: new Map(), avisado: false, oleada: 0 };

// Uno propio, no el de cuenta.js: ese acompaña las compras y no tiene por qué llegar a los celulares de otros.
const miId = idParaAmigos;

// ---------------------------------------------------------------- carrera (rango, misiones y medallas)
function repintarSala() { try { if (G.estado === 'titulo') Lobby.pintarSala(); else if (G.estado === 'fin') Lobby.repintarFin(); } catch (e) { /* sin sala en pantalla */ } }
/** Baja la carrera con el menú ya pintado. Sin internet o con un fallo, el juego sigue igual sin ella. */
export function cargarCarrera() {
  return import('../carrera/index.js').then((m) => {
    Carr = m;
    m.preparar({ tienda: esInvitadoWeb() ? null : () => TiendaUI.abrir(), cambio: () => { saludar(); repintarSala(); }, finde: crearFinde, trasTienda: TiendaUI.repintar, cerrarTienda: TiendaUI.cerrar, enMenu: () => G.estado === 'titulo' });
    if (m.lleva()) { TiendaUI.ganable.html = m.htmlTienda; ModosUI.evento.linea = m.lineaFinde; ModosUI.evento.tocar = m.tocarFinde; ModosUI.repintar(); TiendaUI.repintar(); }
    for (const [k, r] of crudas) tarjetas.set(k, m.leerTarjeta(r));
    Lobby.adornos.jugador = (p) => m.insigniaDe(p.yo ? m.leerTarjeta(m.miTarjeta()) : tarjetas.get(String(p.id)));
    if (m.lleva()) Post.extra.titulo = m.chip, Post.extra.alTocar = m.abrir;
    Post.extra.fin = () => m.htmlFin();
    Post.extra.idioma = m.idioma;
    Post.pintarTitulo(); saludar(); repintarSala();
    return m;
  }).catch((e) => { console.error(e); return null; });
}

// Fin de semana de Guerra: la sala nace con esas reglas y, al volver al menú, las tuyas quedan como estaban.
const CLAVE_ANTES = 'sv.sala.antes.v1';
function crearFinde(reglas) {
  if (!leer(CLAVE_ANTES, null)) { const { vidas, tiempo, mixto, reglas: r } = Lobby.opcionesSala; escribir(CLAVE_ANTES, { vidas, tiempo, mixto, reglas: r }); }
  porVolver = -4; // un segundo para que la sala alcance a abrir
  ModosUI.crearGuerra(reglas);
}
let porVolver = 0;
function devolverReglas() {
  const tit = document.getElementById('pTitulo');
  if (G.estado !== 'titulo' || sesion || !tit || tit.hidden) return;
  if (++porVolver < 1) return;
  porVolver = 0;
  const a = leer(CLAVE_ANTES, null);
  if (!a) return;
  escribir(CLAVE_ANTES, null); Lobby.elegir(a);
}

/** Lo que la carrera necesita saber de una partida (ver aporte() en carrera/calculo.js). */
export function datosCarrera(st, res, retoDelDia) {
  const d = { modo: 'zombis', completa: res.duracion >= 45, gano: false, bajas: res.bajas, porArma: res.bajasPorArma, oleada: res.oleada, esc: res.esc, seguida: false, duracion: res.duracion, retoDelDia };
  if (st && st.reto) return Object.assign(d, { modo: st.papel === 'graba' ? 'graba' : 'reto', gano: !!st.gane, bajas: st.yo | 0, porArma: st.porArma || {} });
  if (!st || !st.versus) return d;
  const mio = (st.tabla || []).find((x) => x.id === st.yo) || {}, decidida = ['ultimo', 'limite', 'tiempo'].includes(st.razon);
  Object.assign(d, { reglas: { vidas: st.vidas, mixto: !!Co.coop.mixto, tiempo: Co.coop.tiempo }, modo: 'guerra', completa: d.completa || decidida, gano: decidida && (st.titulo === 'vs.ganaste' || st.titulo === 'vs.ganoTuEquipo'), bajas: mio.frags | 0, guerra: st.rango ? st.rango.sumo : 0 });
  d.seguida = d.completa && salaAnterior === sesion && !!sesion;
  if (d.completa) salaAnterior = sesion;
  return d;
}

// ---------------------------------------------------------------- saludo en la sala
function alMensaje(m, from) {
  if (typeof m === 'string') { try { m = JSON.parse(m); } catch (e) { return; } }
  if (!m || m.t !== 'crec' || typeof m.id !== 'string' || !from) return;
  ids.set(String(from), m.id.slice(0, 64));
  // Se le contesta a quien saluda. El anfitrión saluda apenas alguien entra, y en ese instante el que entra todavía no
  // está escuchando (vigilarSesion mira cada 250 ms): sin la respuesta, no veía la insignia del anfitrión.
  if (!m.re) contestar(String(from));
  if (!m.r) return;
  crudas.set(String(from), m.r);
  if (Carr) { tarjetas.set(String(from), Carr.leerTarjeta(m.r)); repintarSala(); }
}
const saludo = (re) => ({ t: 'crec', v: 1, id: miId(), r: (Carr && Carr.miTarjeta()) || undefined, re });
function saludar() { if (sesion) try { sesion.send(saludo()); } catch (e) { /* nada */ } }
const contestados = new Map(); // id de red -> cuándo: a nadie se le contesta más de una vez por segundo
function contestar(id) {
  const ya = performance.now(), antes = contestados.get(id);
  if (!sesion || !sesion.sendTo || (antes !== undefined && ya - antes < 1000)) return;
  contestados.set(id, ya);
  try { sesion.sendTo(id, saludo(1)); } catch (e) { /* nada */ }
}
function vigilarSesion() {
  const s = Co.coop.s || null;
  if (s === sesion) return;
  if (sesion && sesion.off) { try { sesion.off('message', alMensaje); sesion.off('peer-join', saludar); } catch (e) { /* nada */ } }
  sesion = s; ids.clear(); tarjetas.clear(); crudas.clear(); contestados.clear(); salaAnterior = null;
  if (!s || !s.on) return;
  s.on('message', alMensaje);
  s.on('peer-join', saludar);
  saludar();
}

// ---------------------------------------------------------------- seguimiento de la partida
function armaActual() { const w = G.inv && G.inv[G.cur]; return (w && w.def && w.def.id) || ''; }

const zombisSolo = () => !G.modo && !G.coop && !Co.activo() && !Guia.guia.activa;
const enPoligono = () => !!(G.modo && G.modo.id === 'poligono');
function empezarPartida() {
  partida.practica = enPoligono();
  partida.activa = true; partida.inicio = Date.now(); partida.bajasPorArma = {}; partida.ultBajas = G.bajas | 0;
  partida.esc = Esc.idActual(); partida.sala = Co.activo() && !Co.esLocal(); partida.maquina = Co.esLocal(); partida.jugadores = Co.total(); partida.peers = new Set();
  partida.nombres = new Map(); partida.avisado = false; partida.oleada = 0;
  Met.sumar('partidas');
  if (Carr && zombisSolo() && Carr.Ayuda.toca()) { ponerAyuda(); avisoGlobal(t('ayuda.empieza'), 4200); }
  if (partida.sala) Met.sumar('partidasSala');
  // Quien entra por un enlace no ve el tutorial de tarjetas: una pista corta en el HUD.
  if (!settings.tutorialVisto) setTimeout(coach, 400);
}
// En Guerra espera a que pasen la presentación y la cuenta: debajo de ellas no se alcanzaba a leer.
function coach() {
  if (G.estado !== 'juego') return;
  const cl = document.body.classList;
  if (cl.contains('guerra-escena') || cl.contains('guerra-cuenta')) { const x = setTimeout(coach, 250); if (x && x.unref) x.unref(); return; }
  H.hudAviso(t('crec.coach'), 6000);
}

// Guerra y el duelo que espera ponen G.oleada en 5 solo para dar todas las armas: eso no cumple «Llega a la oleada 5».
const cuentaOleada = () => G.armasModo !== 'guerra';

function seguirPartida() {
  const b = G.bajas | 0;
  if (b < partida.ultBajas) partida.ultBajas = b;
  if (b > partida.ultBajas) {
    const a = armaActual() || 'otra';
    partida.bajasPorArma[a] = (partida.bajasPorArma[a] | 0) + (b - partida.ultBajas);
    partida.ultBajas = b;
  }
  if (cuentaOleada()) partida.oleada = Math.max(partida.oleada, G.oleada | 0);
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
  return { esc: partida.esc, bajasPorArma: partida.bajasPorArma, bajas: G.bajas | 0, oleada: Math.max(partida.oleada, cuentaOleada() ? G.oleada | 0 : 0), jugadores: partida.jugadores, duracion: (Date.now() - partida.inicio) / 1000 };
}

/** Llamado cada 250 ms (y desde las pruebas). */
export function tic() {
  vigilarSesion();
  Permisos.vigilarJuego();
  const e = G.estado;
  if (e === 'juego' && (!partida.activa || (partida.practica && !enPoligono()))) empezarPartida(); // de la práctica en la sala a la partida: se cuenta desde cero
  if (partida.activa && (e === 'juego' || e === 'pausa')) seguirPartida();
  if (e === 'titulo' && partida.activa) partida.activa = false; // salió sin terminar
  if (!primerDisparo && e === 'juego' && G.gatillo) {
    primerDisparo = true;
    const ms = typeof performance !== 'undefined' && performance.now ? performance.now() : 0;
    if (ms > 0) Met.ttfs(ms, porEnlace);
  }
  if (e === 'titulo' && estadoPrevio !== 'titulo') Post.pintarTitulo();
  if (e === 'titulo') devolverReglas();
  estadoPrevio = e;
}

// ---------------------------------------------------------------- fin de partida
function textoModo(st) {
  if (partida.maquina) return t('crec.modo.maquina');
  if (!partida.sala) return t('crec.modo.solo');
  const m = Co.coop.modoPartida || Co.coop.modo || 'zonas';
  return t('crec.modo.' + (['zonas', 'todos', 'equipos', 'infeccion'].includes(m) ? m : 'zonas'));
}

/** Zombis solo, salió por la pausa: el reto del día y la carrera cuentan lo que alcanzó a jugar, sin pantalla final. */
function alSalirSolo() {
  if (!partida.activa || partida.sala) return;
  seguirPartida();
  partida.activa = false;
  const res = resumen();
  if (!res.bajas) return;
  const reto = Reto.registrarPartida(res);
  if (Carr) Carr.sumar(datosCarrera(null, res, reto.recienCumplido));
}

export function alFin(st) {
  if (!partida.activa) return null;
  seguirPartida();
  partida.activa = false;
  const res = resumen();
  if (Carr && zombisSolo() && !(st && (st.versus || st.reto))) Carr.Ayuda.anotar(res);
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
  if (Carr) {
    Carr.sumar(datosCarrera(st, res, reto.recienCumplido));
    saludar(); // si subió de rango, la sala lo ve
    if (st && st.reto) { const f = Carr.fraseFin(); if (f) setTimeout(() => avisoGlobal(f, 4500), 1200); }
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
    G.ui.fin = f; G.ui.salirSolo = () => { try { alSalirSolo(); } catch (e) { console.error(e); } };
  }
  for (const id of ['btnWhatsapp', 'btnCopiar']) {
    const b = document.getElementById(id);
    if (b && b.addEventListener) b.addEventListener('click', () => Met.sumar('invitaciones'));
  }
  Post.pintarTitulo();
  cargarCarrera();
  const h = setInterval(tic, 250);
  if (h && h.unref) h.unref(); // en Node (pruebas) no mantiene vivo el proceso
}
export const _partida = partida;
export const _ids = ids;
