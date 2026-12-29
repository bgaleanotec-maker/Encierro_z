// Ayuda en Zombis: después de dos partidas cortas seguidas jugando solo, la siguiente arranca más suave y lo dice.
// Por qué: en un experimento con más de 300.000 jugadores, bajarle la dificultad a quien estaba por irse lo hizo volver
// más (docs/v2/carrera.md). Se avisa siempre: el jugador sabe que esta vez le dieron una mano.
import { leer, escribir } from '../crecimiento/almacen.js';

const CLAVE = 'sv.ayuda.v1';
export const OLEADA_CORTA = 3, MIN_S = 15, SEGUIDAS = 2; // cayó en la oleada 3 o antes; salirse al empezar no cuenta

/** Terminó una partida de Zombis en solitario. d: { oleada, duracion }. Devuelve cuántas cortas van seguidas. */
export function anotar(d) {
  if (d.duracion < MIN_S) return cortas();
  const n = d.oleada <= OLEADA_CORTA ? cortas() + 1 : 0;
  escribir(CLAVE, { n });
  return n;
}
export function cortas() { const o = leer(CLAVE, null); return o && Number.isInteger(o.n) && o.n > 0 ? Math.min(99, o.n) : 0; }
/** ¿La partida que empieza lleva ayuda? Sigue mientras sigan siendo cortas. */
export function toca() { return cortas() >= SEGUIDAS; }
