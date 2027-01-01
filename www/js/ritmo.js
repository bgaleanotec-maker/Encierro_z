// El ritmo de las oleadas de Zombis en solitario: en grupos, con un respiro entre uno y otro, en vez de un goteo parejo.
//
// Antes los zombis salían de a uno cada dos segundos, a 18-28 m: a quien ya apuntaba bien no le llegaba ninguno en las primeras
// cinco oleadas y dos tercios del tiempo no había nada cerca. Left 4 Dead lo resuelve midiendo la tensión del jugador: aprieta
// hasta un pico, lo sostiene y suelta (M. Booth, «The AI Systems of Left 4 Dead», Valve, 2009). Aquí es lo mismo en chico:
//   tensión  sube con los golpes y con lo que se elimina cerca; baja sola cuando no hay nadie encima.
//   grupo    salen juntos y más cerca. El siguiente espera a que quede uno o ninguno, y a que baje la tensión.
//   presión  si los grupos caen sin que le lleguen, el siguiente es más grande; si lo están golpeando, más chico.
// El total de zombis de cada oleada es el de siempre. Sala con amigos y Zonas siguen con su propio reparto.
export const D = { on: false, tension: 0, presion: 0.85, quedan: 0, n: 1, t: 0, esp: 0, limpio: true, grupos: 0 };
const lim = (x, a, b) => Math.max(a, Math.min(b, x));
export const ESPERA_MAX = 6.5; // s: lo más que se espera por el grupo siguiente aunque quede alguien en pie (el doble si va justo)
const INICIO = 0.85, PISO = 0.6, TOPE = 1.9;

export function reiniciar() { D.on = false; D.tension = 0; D.presion = INICIO; D.quedan = 0; D.t = 0; D.esp = 0; D.limpio = true; D.grupos = 0; }
/** Empieza la oleada n. */
export function oleada(n) { D.on = true; D.n = n; D.quedan = 0; D.esp = 0; D.t = 1.1; D.grupos = 0; D.limpio = true; }
export function golpe(dano) { D.tension = lim(D.tension + dano / 55, 0, 1.3); D.limpio = false; D.presion = lim(D.presion - dano / 110, PISO, TOPE); }
export function baja(d) { if (d < 9) D.tension = lim(D.tension + 0.07 * (1 - d / 9), 0, 1.3); }
/** Cuántos trae un grupo de la oleada n. */
export function tamano(n, presion = 1) { return Math.max(2, Math.min(10, Math.round((2 + n * 0.5) * presion))); }
/** A qué distancia salen: más cerca que antes, sin aparecer encima. */
export function distancia(n) { const d = (n <= 1 ? 14 : 12) + (D.presion < 1 ? 2.5 : 0); return [d, d + 5]; }

/**
 * Cada paso. o: { vivos, cerca: m al más próximo, faltan: cuántos quedan por salir, calma: 0.8 con la ayuda }.
 * Devuelve 0 (todavía no) o 1 (sale uno ahora); D.nuevo dice si con él empieza un grupo.
 */
export function paso(dt, o) {
  if (!(o.cerca < 4.5)) D.tension = Math.max(0, D.tension - dt * 0.11);
  D.nuevo = false; D.t -= dt;
  if (o.faltan <= 0) return 0;
  if (D.quedan > 0) { if (D.t > 0) return 0; D.quedan--; D.t = (0.16 + Math.random() * 0.34) / o.calma; if (D.quedan === 0) { D.esp = 0; D.t = 0.9 / o.calma; } return 1; }
  D.esp += dt;
  const sobran = D.presion > 1.25 && D.n > 3 ? 2 : D.presion < 0.8 ? 0 : 1, tope = D.presion < 1 ? ESPERA_MAX * 2 : ESPERA_MAX, listo = o.vivos <= sobran && D.tension < 0.62;
  if (D.t > 0 || !(listo || D.esp > (D.tension > 0.62 ? tope + 3 : tope) / o.calma)) return 0;
  if (D.grupos && D.limpio) D.presion = lim(D.presion + 0.12, PISO, TOPE); // el grupo anterior ni lo tocó
  D.quedan = Math.min(o.faltan, tamano(D.n, D.presion)); if (o.faltan - D.quedan === 1) D.quedan++; // que no quede uno suelto para el final
  D.grupos++; D.limpio = true; D.nuevo = true; D.quedan--; D.t = 0.3;
  if (D.quedan === 0) { D.esp = 0; D.t = 0.9; }
  return 1;
}
