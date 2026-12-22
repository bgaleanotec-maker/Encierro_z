// Base de las pruebas de Android: el DOM mínimo del juego más oyentes de documento que sí funcionan,
// consulta por clase / id y un Capacitor falso que anota cada llamada nativa.
import { pathToFileURL } from 'node:url';
import { instalar, el, stub } from '../juego/dom.mjs';
export { el, stub };
export const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
export const mod = (r) => import(pathToFileURL(base + '/' + r).href);
export const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** nativo: true = app de Android. responder(plugin, metodo, datos) -> valor, promesa o error. */
export function montar({ nativo = false, responder = () => ({}), url, storage, ua } = {}) {
  instalar({ W: 411, H: 914, url: url || (nativo ? 'https://localhost/' : 'http://localhost:8080/'), storage });
  const d = document, oy = {}, creados = [];
  if (ua) Object.defineProperty(globalThis, 'navigator', { value: { ...navigator, userAgent: ua, language: 'es-CO' }, configurable: true });
  d.addEventListener = (t, f) => { (oy[t] = oy[t] || []).push(f); };
  d.dispatchEvent = (e) => { (oy[e.type] || []).forEach((f) => f(e)); return true; };
  globalThis.KeyboardEvent = class { constructor(type, o) { Object.assign(this, { type }, o); } };
  const ce = d.createElement.bind(d);
  d.createElement = (t) => { const e = ce(t); creados.push(e); if (!e.remove || t !== 'canvas') e.remove = () => { e._fuera = true; }; return e; };
  // selectores de una clase o id, con :not([hidden])
  d.querySelector = (sel) => {
    const m = /^([.#])([\w-]+)(:not\(\[hidden\]\))?$/.exec(sel);
    if (!m) return null;
    return creados.find((e) => !e._fuera && (m[1] === '#' ? e.id === m[2] : String(e.className).split(' ').includes(m[2])) && !(m[3] && e.hidden)) || null;
  };
  const llamadas = [];
  if (nativo) {
    globalThis.Capacitor = {
      isNativePlatform: () => true,
      nativePromise: (p, m, x) => { llamadas.push({ p, m, x }); try { return Promise.resolve(responder(p, m, x)); } catch (e) { return Promise.reject(e); } },
    };
  }
  return { llamadas, creados, emitir: (t, e) => (oy[t] || []).forEach((f) => f(e || {})), ocultar(v) { d.hidden = v; (oy.visibilitychange || []).forEach((f) => f({})); } };
}
