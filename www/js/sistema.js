// Lo que depende del celular y no del juego: pantalla encendida, segundo plano, permiso real de la cámara
// y enlaces de invitación que abren la app. Se arranca una vez desde main.js.
import { G } from './game.js';
import { camara, detenerCamara } from './camera.js';
import * as Permisos from './crecimiento/permisos.js';
import * as Co from './coop.js';
import * as Cal from './calibracion.js';
import { record, guardarRecord } from './settings.js';
import { guardarYa } from './armas-niveles.js';
import { esNativa, esInvitadoWeb, urlPlayStore } from './acceso.js';
import { roomFromUrl } from './net.js';
import { CONFIG } from './config.js';
import { entrarConSala, entrarConReto } from './screens.js';
import { llamar } from './puente.js';
import { texto } from './i18n.js';

const CLAVE_PEND = 'sv.recordPendiente.v1';
const video = () => document.getElementById('cam');

// ---------------------------------------------------------------- pantalla encendida
// Antes quedaba encendida siempre, también en el menú (gasta batería). Ahora solo si se está jugando,
// midiendo el cuarto o en una sala: si el celular del anfitrión se duerme, la partida se corta para todos.
let encendida = null, candado = null;
export function pantallaNecesaria() { return G.estado === 'juego' || Cal.cal.activa || Co.activo(); }
export function revisarPantalla() {
  const v = pantallaNecesaria() && !document.hidden;
  if (v === encendida) return;
  encendida = v;
  if (esNativa()) { llamar('pantalla', { encendida: v }); return; }
  const wl = globalThis.navigator && navigator.wakeLock; // el WebView no lo permite; Chrome sí
  if (!wl || !wl.request) return;
  if (v) wl.request('screen').then((c) => { if (encendida) candado = c; else c.release(); }).catch(() => {});
  else if (candado) { try { candado.release().catch(() => {}); } catch (e) { /* nada */ } candado = null; }
}

// ---------------------------------------------------------------- segundo plano
// La cámara se suelta al salir y se vuelve a abrir al regresar. Android se la quita igual a las apps que no
// se ven, pero el WebView no siempre lo avisa (Camera2 onDisconnected no termina la pista de video): el
// juego creía tenerla y al volver quedaba la última imagen congelada.
// Solo Android: el iPhone la pausa y la devuelve solo, y pedirla otra vez puede repetir el permiso.
const enAndroid = () => esNativa() || /Android/i.test((globalThis.navigator && navigator.userAgent) || '');
let soltada = false;
export function alOcultar() {
  if (camara.activa && enAndroid()) {
    detenerCamara(video());
    camara.perdida = true; // para que Permisos.recuperar la vuelva a pedir
    soltada = true;
  }
  guardarYa();
  // Si Android cierra la app dormida, al menos el récord no se pierde.
  if (G.estado === 'juego' || G.estado === 'pausa') { try { localStorage.setItem(CLAVE_PEND, String(G.puntos | 0)); } catch (e) { /* nada */ } }
  revisarPantalla();
}
export function alVolver() {
  try { localStorage.removeItem(CLAVE_PEND); } catch (e) { /* nada */ }
  if (soltada) { soltada = false; if (camara.perdida) Permisos.recuperar(video()); }
  revisarPantalla();
  // después de saber el permiso: si lo dio en los ajustes, la cámara vuelve sola a la partida en pausa
  permisoReal().then(() => { if (G.estado === 'juego' || G.estado === 'pausa') Permisos.recuperar(video()); });
  pedirEnlace();
}
/** Al abrir: si la app se cerró sola en plena partida, su puntaje cuenta para el récord. */
export function rescatarRecord() {
  try {
    const n = parseInt(localStorage.getItem(CLAVE_PEND) || '0', 10) || 0;
    localStorage.removeItem(CLAVE_PEND);
    if (n > record()) guardarRecord(n);
  } catch (e) { /* nada */ }
}

// ---------------------------------------------------------------- permiso real de la cámara
// navigator.permissions no sirve dentro de la app: el WebView responde siempre "preguntar" (o "negado").
export async function permisoReal() {
  const r = await llamar('estado');
  if (!r || typeof r.camara !== 'boolean') return null;
  Permisos.ponerEstadoNativo(r.camara);
  const E = globalThis.__errores;
  if (E && E.cierres) E.cierres(r.cierres, r.cierreWeb);
  return r;
}

// ---------------------------------------------------------------- enlaces de invitación
/** App: ¿la abrió un enlace https://sitio/?sala=XXXXX o un reto https://sitio/#reto=XXXX? Se entrega una sola vez. */
export async function pedirEnlace() {
  const r = await llamar('enlace');
  if (r && r.reto && !r.sala) return entrarConReto(String(r.reto));
  return r && r.sala ? entrarConSala(r.sala) : false;
}
/** Dirección que abre la app instalada desde Chrome aunque los enlaces no estén verificados todavía. */
export function urlEnApp(codigo) {
  const host = CONFIG.webUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  return `intent://${host}/?sala=${codigo}#Intent;scheme=https;package=${CONFIG.appId};S.browser_fallback_url=${encodeURIComponent(urlPlayStore())};end`;
}
// Web, con enlace de sala, en Android y con la app ya publicada: "Ya tengo la app".
function botonEnApp() {
  const sala = roomFromUrl(), tras = document.getElementById('btnNombreVolver');
  if (!sala || !tras || !tras.after || !esInvitadoWeb() || !urlPlayStore() || !/Android/i.test(navigator.userAgent || '')) return;
  const a = document.createElement('a');
  a.id = 'btnEnApp'; a.className = 'btn texto'; a.href = urlEnApp(sala);
  texto(a, 'enlace.enApp');
  tras.after(a);
}

export function iniciarSistema() {
  rescatarRecord();
  document.addEventListener('visibilitychange', () => { if (document.hidden) alOcultar(); else alVolver(); });
  const iv = setInterval(revisarPantalla, 1000);
  if (iv && iv.unref) iv.unref();
  revisarPantalla();
  permisoReal();
  pedirEnlace();
  botonEnApp();
}
