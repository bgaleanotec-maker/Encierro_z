// ¿Quién está jugando? La app instalada (todo el juego) o un invitado en la web pública (solo la sala
// a la que lo invitaron). Regla del producto: quien no tiene la app y abre un enlace de sala juega SOLO
// en esa sala; no crea salas, no juega solo, no abre la tienda ni empieza la prueba de 3 días. Sin
// enlace de sala ve la presentación del juego con el botón de descarga. Detalles: docs/v2/invitado.md.
//
// Es una barrera de mercadeo, NO de seguridad: cualquiera puede agregar ?origen=app a la dirección.
// Las compras no dependen de esto: solo existen dentro de la app, con Google Play (docs/monetizacion.md).
//
// Cómo se reconoce la app:
//   1. Capacitor nativo: window.Capacitor.isNativePlatform().
//   2. TWA (Trusted Web Activity, más adelante): en la primera carga document.referrer empieza por
//      'android-app://<CONFIG.appId>', o la dirección trae ?origen=app (startUrl del twa-manifest).
//      Se recuerda en sessionStorage, así que sigue valiendo al navegar a ar.html o al limpiar la URL.
//   3. Solo en desarrollo (localhost / 127.0.0.1 por http): ?app=1 simula la app.
// En localhost, sin ?app=1, se ve el menú completo (desarrollo y pruebas); ?invitado=1 simula al
// invitado de la web pública.
import { CONFIG } from './config.js';

const CLAVE = 'sv.origen.v1';
let memoria = ''; // respaldo si no hay sessionStorage (modo privado, pruebas en Node)

function sesion() { try { return globalThis.sessionStorage || null; } catch (e) { return null; } }
function leerMarca() { const s = sesion(); try { return (s && s.getItem(CLAVE)) || memoria; } catch (e) { return memoria; } }
function ponerMarca(v) { memoria = v; const s = sesion(); try { if (s) s.setItem(CLAVE, v); } catch (e) { /* nada */ } }

function parametro(nombre) {
  try { return new URLSearchParams(globalThis.location ? globalThis.location.search : '').get(nombre); } catch (e) { return null; }
}

/** localhost o 127.0.0.1 (desarrollo y pruebas automáticas). */
export function esLocal() {
  try { const h = globalThis.location && globalThis.location.hostname; return h === 'localhost' || h === '127.0.0.1'; } catch (e) { return false; }
}

/** App Capacitor (WebView nativo). */
export function esNativa() {
  try { const c = globalThis.Capacitor; return !!(c && typeof c.isNativePlatform === 'function' && c.isNativePlatform()); } catch (e) { return false; }
}

/** Referrer con el que Android abre una TWA: android-app://<paquete>(/...). */
export function referrerDeApp(ref, appId = CONFIG.appId) {
  const r = String(ref || '');
  const id = String(appId || '');
  return !!id && (r === 'android-app://' + id || r.startsWith('android-app://' + id + '/'));
}

/** Mira la dirección y el referrer de esta carga; si vienen de la app, lo recuerda en la sesión. */
export function detectar() {
  let ref = '';
  try { ref = (globalThis.document && globalThis.document.referrer) || ''; } catch (e) { ref = ''; }
  if (parametro('origen') === 'app' || referrerDeApp(ref)) ponerMarca('app');
  return leerMarca() === 'app';
}

/** TWA (o cualquier carga marcada como de la app en esta sesión). */
export function esTWA() { return detectar(); }

/** Simulación local de la app: ?app=1, solo en localhost por http. */
export function appSimulada() {
  try { return esLocal() && globalThis.location.protocol === 'http:' && /[?&]app=1\b/.test(globalThis.location.search); } catch (e) { return false; }
}

/** ¿Corre la app instalada? (todo el juego disponible) */
export function esAppInstalada() { return esNativa() || appSimulada() || esTWA(); }

/**
 * ¿Es un invitado sin la app? Web pública (cualquier dominio que no sea localhost) sin marca de app.
 * En localhost solo con ?invitado=1, para poder probarlo.
 */
export function esInvitadoWeb() {
  if (esAppInstalada()) return false;
  if (esLocal()) return parametro('invitado') === '1';
  return true;
}

/** Dirección de la ficha en Google Play (marca.json > playStoreUrl). '' = todavía no está publicada. */
export function urlPlayStore() {
  const u = String(CONFIG.playStoreUrl || '').trim();
  return /^https:\/\//.test(u) ? u : '';
}

/** Para pruebas: olvida la marca de la sesión. */
export function _olvidar() { memoria = ''; const s = sesion(); try { if (s) s.removeItem(CLAVE); } catch (e) { /* nada */ } }

detectar(); // en la primera carga: el referrer solo está en esa navegación
