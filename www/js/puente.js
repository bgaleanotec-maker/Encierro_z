// Puente con la app de Android (SistemaPlugin.java) y salida a otras apps. Sin dependencias del juego:
// lo puede usar cualquier módulo. En la web, llamar() responde null y no pasa nada.
import { esNativa } from './acceso.js';

/** Llama a SistemaPlugin (u otro puente). Nunca lanza error: responde null si no existe o falla. */
export function llamar(metodo, datos, plugin = 'Sistema') {
  const C = globalThis.Capacitor;
  if (!esNativa() || !C || typeof C.nativePromise !== 'function') return Promise.resolve(null);
  try { return Promise.resolve(C.nativePromise(plugin, metodo, datos || {})).then((r) => r || {}, () => null); } catch (e) { return Promise.resolve(null); }
}

/**
 * Abre una dirección de otro sitio (WhatsApp, Google Play) sin perder el juego.
 * - App: Capacitor intercepta la navegación y la manda a la app que corresponda; la página del juego sigue.
 *   Una sola navegación: con window.open y location.href a la vez se pedía dos veces.
 * - Web: pestaña nueva. No se pasa 'noopener' a window.open porque entonces SIEMPRE devuelve null y no se
 *   distingue de una ventana bloqueada (el juego se iba a WhatsApp y se perdía la sala). Se corta a mano.
 */
export function abrirFuera(url) {
  const g = globalThis;
  if (esNativa()) { g.location.href = url; return true; }
  let w = null;
  try { w = g.open ? g.open(url, '_blank') : null; } catch (e) { w = null; }
  if (w) { try { w.opener = null; } catch (e) { /* nada */ } return true; }
  if (g.location) g.location.href = url; // ventana bloqueada: mejor salir que no hacer nada
  return false;
}
