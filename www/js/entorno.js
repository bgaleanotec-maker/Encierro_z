// ¿Es desarrollo (localhost por http en el PC) o el juego publicado? Lo usan la tienda de prueba y los
// atajos de desarrollo. Una app publicada nunca puede creer que está en desarrollo:
//   - `npm run construir` define __PUBLICADO__ y todo lo que está detrás de «typeof __PUBLICADO__» se BORRA del
//     código que sale (en www/ esa palabra no existe, así que ahí no cambia nada);
//   - si alguien publica www/ sin construir: la app de Android corre en https://localhost (no http), y en
//     una vista web de Android ("; wv)") tampoco cuenta, aunque el puente de Capacitor no haya cargado.
/* global __PUBLICADO__, __PRUEBAS__ */

/** ¿Localhost por http en un navegador del PC? (o en Node, con el DOM simulado de las pruebas) */
export function esDesarrollo(g = globalThis) {
  if (typeof __PUBLICADO__ !== 'undefined') return false;
  try {
    const l = g.location;
    if (!l || l.protocol !== 'http:' || (l.hostname !== 'localhost' && l.hostname !== '127.0.0.1')) return false;
    return !/; wv\)/.test(String((g.navigator && g.navigator.userAgent) || ''));
  } catch (e) { return false; }
}

/** Deja el estado del juego a mano de las pruebas automáticas (window.__juego). Nunca en el juego publicado. */
export function exponerParaPruebas(o) {
  if (typeof __PRUEBAS__ !== 'undefined' && !__PRUEBAS__) return; // construido: de aquí en adelante no existe
  if (typeof __PUBLICADO__ !== 'undefined' || typeof process === 'object' || esDesarrollo()) globalThis.__juego = o; // Node, o el PC de desarrollo
}
