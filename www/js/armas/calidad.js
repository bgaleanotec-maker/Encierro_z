// Calidad de los efectos según lo que aguante el celular: 2 = todo, 1 = menos humo y casquillos,
// 0 = lo mínimo. Baja sola si el juego pierde fluidez y vuelve a subir si se recupera.
// Solo se recortan los adornos: el arma, el disparo y la respuesta son siempre los mismos.
let nivel = 2, fijada = false;
let ema = 16, malos = 0, buenos = 0, bajadas = 0;
const LENTO = 25;   // ms por cuadro (menos de 40 cuadros por segundo)
const BIEN = 18.5;  // ms por cuadro (54 o más)

export function calidad() { return nivel; }
/** Deja fija la calidad (pruebas) o la suelta con null. */
export function fijarCalidad(v) { fijada = v !== null; nivel = fijada ? v : 2; ema = 16; malos = buenos = bajadas = 0; }

/** Llamar en cada cuadro con los milisegundos desde el anterior. */
export function medirCuadro(ms) {
  if (fijada || !(ms > 0) || ms > 250) return; // pausas y cambios de pestaña no cuentan
  ema += (ms - ema) * 0.05;
  if (ema > LENTO) { malos += ms; buenos = 0; } else if (ema < BIEN) { buenos += ms; malos = 0; } else malos = buenos = 0;
  if (malos > 1500 && nivel > 0) { nivel--; bajadas++; malos = 0; ema = 20; }
  // tras dos bajadas se queda abajo: subir y bajar a cada rato se nota más que el efecto
  else if (buenos > 15000 && nivel < 2 && bajadas < 2) { nivel++; buenos = 0; }
}
