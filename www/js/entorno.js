// ¿Es desarrollo (localhost por http en el PC) o el juego publicado? Lo usan la tienda de prueba y los
// atajos de desarrollo. Una app publicada nunca puede creer que está en desarrollo:
//   - `npm run construir` pone __PUBLICADO__ = true y todo lo de desarrollo se BORRA del código que sale;
//   - si alguien publica www/ sin construir: la app de Android corre en https://localhost (no http), y en
//     una vista web de Android ("; wv)") tampoco cuenta, aunque el puente de Capacitor no haya cargado.
/* global __PUBLICADO__, __PRUEBAS__ */

/** true solo en el juego construido (dist/). */
export const PUBLICADO = typeof __PUBLICADO__ !== 'undefined' && __PUBLICADO__ === true;

/** ¿Localhost por http en un navegador del PC? (o en Node, con el DOM simulado de las pruebas) */
export function esDesarrollo(g = globalThis) {
  if (PUBLICADO) return false;
  try {
    const l = g.location;
    if (!l || l.protocol !== 'http:' || (l.hostname !== 'localhost' && l.hostname !== '127.0.0.1')) return false;
    return !/; wv\)/.test(String((g.navigator && g.navigator.userAgent) || ''));
  } catch (e) { return false; }
}

/** Deja el estado del juego a mano de las pruebas automáticas (window.__juego). Nunca en el juego publicado. */
export function exponerParaPruebas(o) {
  const enNode = typeof process === 'object' && !!(process && process.versions && process.versions.node);
  if (typeof __PRUEBAS__ !== 'undefined' ? __PRUEBAS__ : (!PUBLICADO && (enNode || esDesarrollo()))) globalThis.__juego = o;
}
