// Idiomas. t('clave', {marcadores}) devuelve el texto en el idioma actual.
// Los textos viven en www/i18n/<código>.js y se registran en www/i18n/index.js.
// {nombre} es siempre CONFIG.nombre (la marca) y no se traduce.
//
// En el HTML:
//   <b data-i18n="clave">            -> textContent
//   <button data-i18n-aria="clave">  -> aria-label
//   <input data-i18n-placeholder="clave"> -> placeholder
import { CONFIG } from './config.js';
import { IDIOMAS } from '../i18n/index.js';

const KEY = 'sv.idioma.v1';
const POR_CODIGO = new Map(IDIOMAS.map((m) => [m.meta.code, m]));
const BASE = IDIOMAS[0];
const oyentes = new Set();

/** [{ code, nombre }] para el selector de idioma. */
export const availableLangs = IDIOMAS.map((m) => ({ code: m.meta.code, nombre: m.meta.nombre }));

let actual = BASE;

function normalizar(code) {
  if (!code) return null;
  const c = String(code).toLowerCase();
  if (POR_CODIGO.has(c)) return c;
  const corto = c.split(/[-_]/)[0];
  return POR_CODIGO.has(corto) ? corto : null;
}

function detectar() {
  try {
    const g = normalizar(localStorage.getItem(KEY));
    if (g) return g;
  } catch (e) { /* almacenamiento no disponible */ }
  let nav = null;
  try { nav = (typeof navigator !== 'undefined' && (navigator.language || (navigator.languages && navigator.languages[0]))) || null; } catch (e) { nav = null; }
  if (!nav) return BASE.meta.code;
  return normalizar(nav) || (POR_CODIGO.has('en') ? 'en' : BASE.meta.code);
}

function rellenar(s, params) {
  return s.replace(/\{(\w+)\}/g, (m, k) => {
    if (params && params[k] !== undefined && params[k] !== null) return String(params[k]);
    if (k === 'nombre') return CONFIG.nombre || '';
    return m;
  });
}

/** ¿Existe la clave en el idioma actual o en el de respaldo? */
export function existe(key) {
  return Object.prototype.hasOwnProperty.call(actual.default, key) ||
    Object.prototype.hasOwnProperty.call(BASE.default, key);
}

/** Texto traducido. Si falta en el idioma actual usa el de respaldo; si falta en ambos, la clave. */
export function t(key, params) {
  let s = actual.default[key];
  if (s === undefined) s = BASE.default[key];
  if (s === undefined) return key;
  return rellenar(s, params);
}

export function getLang() { return actual.meta.code; }

/** Cambia el idioma, lo guarda y vuelve a pintar el DOM. Devuelve el código aplicado. */
export function setLang(code, opts) {
  const c = normalizar(code) || BASE.meta.code;
  const cambio = c !== actual.meta.code;
  actual = POR_CODIGO.get(c);
  if (!opts || opts.guardar !== false) {
    try { localStorage.setItem(KEY, c); } catch (e) { /* nada */ }
  }
  aplicarIdiomaDocumento();
  if (typeof document !== 'undefined') applyDom(document);
  if (cambio) for (const f of oyentes) { try { f(c); } catch (e) { console.error(e); } }
  return c;
}

/** Avisa cuando cambia el idioma (para repintar textos dinámicos). Devuelve la función para quitarlo. */
export function onLang(fn) { oyentes.add(fn); return () => oyentes.delete(fn); }

function aplicarIdiomaDocumento() {
  if (typeof document === 'undefined' || !document.documentElement) return;
  const html = actual.meta.html || actual.meta.code;
  try {
    if (typeof document.documentElement.setAttribute === 'function') document.documentElement.setAttribute('lang', html);
    document.documentElement.lang = html;
  } catch (e) { /* nada */ }
}

/** Llena los elementos con data-i18n, data-i18n-aria y data-i18n-placeholder dentro de root. */
export function applyDom(root) {
  const r = root || (typeof document !== 'undefined' ? document : null);
  if (!r || typeof r.querySelectorAll !== 'function') return;
  for (const el of r.querySelectorAll('[data-i18n]')) el.textContent = t(el.getAttribute('data-i18n'));
  for (const el of r.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
  for (const el of r.querySelectorAll('[data-i18n-placeholder]')) el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
}

// Textos dinámicos que se repintan solos al cambiar de idioma.
const vivos = new Map();
/**
 * Pone un texto traducido en el elemento y lo recuerda para repintarlo si cambia el idioma.
 * texto(el, 'clave', {…}) o texto(el, () => 'texto armado con t(…)').
 */
export function texto(el, clave, params) {
  if (!el) return;
  const fn = typeof clave === 'function' ? clave : () => t(clave, params);
  vivos.set(el, fn);
  el.textContent = fn();
}
onLang(() => { for (const [el, fn] of vivos) el.textContent = fn(); });

// Idioma inicial (sin guardar: si el usuario nunca eligió, se sigue el idioma del celular).
actual = POR_CODIGO.get(detectar());
aplicarIdiomaDocumento();
