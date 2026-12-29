// Versión mínima: si algún día una versión vieja de la app deja de servir (p. ej. ya no se entiende con las
// salas nuevas), pide actualizarla. Solo en la app de Android.
// En la web: si el navegador guardó archivos de una versión anterior (pasa con el sitio agregado a la pantalla de
// inicio), al abrir se nota porque version.json dice un número mayor que el de este código; entonces se vuelven a
// pedir los archivos al sitio y se recarga una sola vez, sin borrar nada del jugador (ver refrescarWeb).
//
// Cómo funciona: al abrir se lee <webUrl>/version.json, que `npm run marca` escribe desde marca.json. Si el
// versionCode de esta app es menor que versionMinima, sale una pantalla con un solo botón a Google Play.
// - No frena nada: sin internet, con error o con una respuesta rara, se juega normal.
// - Se recuerda el último mínimo conocido (también vale sin internet). Si el sitio lo baja, se desbloquea.
// - Solo en el menú: nunca en medio de una partida ni en una sala.
// - La dirección del botón sale de esta app (CONFIG.playStoreUrl), jamás de lo que llega por la red. Sin esa
//   dirección no bloquea: no habría cómo salir.
// Se pide con el HTTP nativo de Capacitor: desde https://localhost, fetch() necesitaría permiso CORS del sitio.
import { CONFIG } from './config.js';
import { G } from './game.js';
import * as Co from './coop.js';
import { esNativa, urlPlayStore } from './acceso.js';
import { llamar } from './puente.js';
import { texto } from './i18n.js';

const CLAVE = 'sv.versionMinima.v1';
export const LIMITE_MS = 4000;
const REPETIR_MS = 6 * 3600 * 1000;
const MAXIMO = 2100000000; // tope de versionCode en Google Play
let capa = null, bloquea = false, pedidoEn = 0;
/** versionCode que publica el sitio (0 = no se sabe). Ajustes avisa si es mayor que el de esta app. */
export let versionSitio = 0;

const entero = (n) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAXIMO;

/** Lee version.json (objeto o texto). Devuelve versionMinima, o null si algo no cuadra. */
export function leerMinima(dato) {
  let d = dato;
  if (typeof d === 'string') { if (d.length > 2000) return null; try { d = JSON.parse(d); } catch (e) { return null; } }
  if (!d || typeof d !== 'object' || !entero(d.versionMinima) || !entero(d.versionCode)) return null;
  // Exigir una versión que ni siquiera existe dejaría a todos por fuera: es un error de quien publicó.
  return d.versionMinima <= d.versionCode ? d.versionMinima : null;
}

function anotarSitio(dato) {
  let d = dato;
  try { if (typeof d === 'string' && d.length < 2000) d = JSON.parse(d); } catch (e) { return; }
  if (d && entero(d.versionCode)) versionSitio = d.versionCode;
}

/** ¿Esta app debe actualizarse? */
export function debeActualizar(minima, propia, url) { return !!url && entero(minima) && entero(propia) && propia < minima; }

export function minimaGuardada() { try { const n = Number(localStorage.getItem(CLAVE)); return entero(n) ? n : 0; } catch (e) { return 0; } }

/** Pregunta al sitio. Siempre termina, a más tardar en limite ms: versionMinima o null. */
export function consultar(limite = LIMITE_MS) {
  const url = String(CONFIG.webUrl || '').replace(/\/+$/, '') + '/version.json';
  if (!/^https:\/\//.test(url)) return Promise.resolve(null);
  const pedido = llamar('request', {
    url, method: 'GET', headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' }, responseType: 'json',
    connectTimeout: limite, readTimeout: limite, disableRedirects: true,
  }, 'CapacitorHttp').then((r) => { if (!r || r.status !== 200) return null; anotarSitio(r.data); return leerMinima(r.data); });
  return Promise.race([pedido, new Promise((ok) => { const x = setTimeout(() => ok(null), limite); if (x && x.unref) x.unref(); })]);
}

function pintar() {
  const mostrar = bloquea && G.estado === 'titulo' && !Co.activo();
  if (!capa) {
    if (!mostrar) return;
    const d = document;
    capa = d.createElement('div');
    capa.className = 'version-capa';
    capa.setAttribute('role', 'alertdialog'); capa.setAttribute('aria-modal', 'true');
    capa.style.cssText = 'position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;padding:20px;background:#0b0b0d';
    const caja = d.createElement('div'); caja.className = 'tarjeta';
    const h = d.createElement('h2'), p = d.createElement('p'), a = d.createElement('a');
    texto(h, 'version.titulo'); texto(p, 'version.texto'); texto(a, 'version.actualizar');
    a.className = 'btn primario grande'; a.href = urlPlayStore(); a.target = '_blank'; a.rel = 'noopener';
    caja.appendChild(h); caja.appendChild(p); caja.appendChild(a);
    capa.appendChild(caja);
    capa._boton = a;
    d.body.appendChild(capa);
  }
  capa.hidden = !mostrar;
  capa.style.display = mostrar ? 'flex' : 'none';
}
/** Para pruebas. */
export function _capa() { return capa; }

function aplicar(minima) { bloquea = debeActualizar(minima, CONFIG.versionCode, urlPlayStore()); pintar(); }

export async function revisarVersion(limite) {
  pedidoEn = Date.now();
  const m = await consultar(limite);
  if (m === null) return bloquea; // sin respuesta útil: queda lo último que se supo
  try { localStorage.setItem(CLAVE, String(m)); } catch (e) { /* nada */ }
  aplicar(m);
  return bloquea;
}

const REFRESCO = 'sv.refresco';
/**
 * Web: si el sitio ya tiene una versión más nueva que el código que está corriendo, vuelve a pedir al sitio los
 * archivos de la página (los que index.html precarga, más los estilos) saltándose lo guardado, y recarga una vez.
 * No toca localStorage: nombre, récords, compras y ajustes se quedan. Si algo falla o tarda, se juega con lo que hay.
 * doc, loc, pedir y recargar: para las pruebas.
 */
export async function refrescarWeb(o = {}) {
  const doc = o.doc || globalThis.document, loc = o.loc || globalThis.location, pedir = o.pedir || ((u, op) => fetch(u, op));
  const recargar = o.recargar || (() => loc.reload()), ses = o.ses || globalThis.sessionStorage, limite = o.limite || LIMITE_MS;
  try {
    const r = await Promise.race([pedir('version.json?t=' + Date.now(), { cache: 'no-store' }).then((x) => (x && x.ok ? x.json() : null)), new Promise((ok) => { const x = setTimeout(() => ok(null), limite); if (x && x.unref) x.unref(); })]);
    if (!r || !entero(r.versionCode)) return 'sin-dato';
    versionSitio = r.versionCode;
    if (r.versionCode <= CONFIG.versionCode) return 'al-dia';
    if (ses && ses.getItem(REFRESCO) === String(r.versionCode)) return 'ya-intento'; // una sola vez: nunca en bucle
    if (ses) ses.setItem(REFRESCO, String(r.versionCode));
    const urls = [...doc.querySelectorAll('link[rel="modulepreload"], link[rel="stylesheet"], script[type="module"][src]')].map((e) => e.getAttribute('href') || e.getAttribute('src')).filter(Boolean);
    urls.push(loc.pathname || 'index.html');
    await Promise.race([Promise.all(urls.map((u) => pedir(u, { cache: 'reload' }).catch(() => null))), new Promise((ok) => { const x = setTimeout(ok, limite * 2); if (x && x.unref) x.unref(); })]);
    // Con mala señal esto puede tardar: si ya está jugando o en una sala no se le corta, se refresca la próxima vez que abra.
    if (G.estado !== 'titulo' || Co.activo()) { if (ses) ses.removeItem(REFRESCO); return 'jugando'; }
    recargar();
    return 'recarga';
  } catch (e) { return 'error'; }
}

export function iniciarVersion() {
  if (!esNativa()) { if (typeof fetch === 'function' && !/[?&](sala|reto)=/.test((globalThis.location && location.search) || '')) refrescarWeb(); return null; }
  aplicar(minimaGuardada());
  const iv = setInterval(() => { if (bloquea) pintar(); }, 1000); // espera a que termine la partida
  if (iv && iv.unref) iv.unref();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - pedidoEn > REPETIR_MS) revisarVersion(); });
  return revisarVersion();
}
