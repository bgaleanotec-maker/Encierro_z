// Movimiento parejo en cualquier pantalla.
//
// El juego se calcula en pasos fijos de 1/60 s (game.js > avanzar), pero la pantalla pide cuadros a su propio ritmo: a
// 90 Hz uno de cada tres cuadros caía entre dos pasos y salía sin que nada se moviera; a 60 Hz pasaba cuando el reloj
// temblaba. Ahora lo que camina se dibuja en el punto que le toca entre el paso anterior y el último (la técnica de
// «Fix Your Timestep», gafferongames.com). Solo cambia lo que se pinta: al terminar el dibujo todo vuelve a su valor
// exacto, así que las reglas, los golpes y la red siguen iguales. El tiro se juzga con lo pintado, como siempre.
//
// Se dibuja hasta un paso (16 ms) atrás. La mira no pasa por aquí: sigue al celular sin esperar.
import { wrap } from './aim.js';

const ZOMBI = ['a', 'd', 'fase', 'anda'], ANGULO = { a: true };
const SALTO = { a: 0.5, d: 0.8, x: 0.8, z: 0.8, fase: 1, anda: 1 }; // más que esto en un paso no es caminar: apareció, reapareció o lo movió la red
const l = []; let n = 0;               // { o, c (campos), id, p (antes), q (ahora) }: se reusan, sin basura por cuadro
let puesto = false;

/** Anota dónde está algo antes del paso. c: los campos que se mueven. id: si cambia, ya es otro (los zombis se reusan). */
export function anotar(o, c, id) {
  const r = l[n] || (l[n] = { o: null, c: null, id: 0, p: [0, 0, 0, 0], q: [0, 0, 0, 0] });
  n++; r.o = o; r.c = c; r.id = id;
  for (let i = 0; i < c.length; i++) r.p[i] = o[c[i]];
}
/** Antes de cada paso. zombis: la lista viva. modo: su moviles(anotar) agrega a los jugadores. */
export function antesDelPaso(zombis, modo) {
  for (let i = 0; i < n; i++) l[i].o = null;
  n = 0;
  for (let i = 0; i < zombis.length; i++) if (!zombis[i].muerto) anotar(zombis[i], ZOMBI, zombis[i].seed);
  if (modo && modo.moviles) modo.moviles(anotar);
}
/** Antes de dibujar: k de 0 (el paso anterior) a 1 (el último). */
export function mezclar(k) {
  if (puesto) soltar();
  puesto = true;
  for (let i = 0; i < n; i++) {
    const r = l[i], o = r.o, igual = o && !o.muerto && (r.id === undefined || o.seed === r.id);
    let camina = igual;
    for (let j = 0; camina && j < r.c.length; j++) {
      const c = r.c[j], de = ANGULO[c] ? wrap(o[c] - r.p[j]) : o[c] - r.p[j];
      if (Math.abs(de) > SALTO[c]) camina = false; // si falta el campo, la resta no es un número y se deja pasar
    }
    for (let j = 0; j < r.c.length; j++) {
      const c = r.c[j], a = r.p[j], b = r.q[j] = igual ? o[c] : undefined;
      if (camina && typeof b === 'number' && typeof a === 'number') o[c] = ANGULO[c] ? wrap(a + wrap(b - a) * k) : a + (b - a) * k;
    }
    if (!igual) r.o = null; // murió o ya es otro: no se toca
  }
}
/** Después de dibujar: todo a su valor exacto. */
export function soltar() {
  if (!puesto) return;
  puesto = false;
  for (let i = 0; i < n; i++) { const r = l[i]; if (r.o) for (let j = 0; j < r.c.length; j++) if (r.q[j] !== undefined) r.o[r.c[j]] = r.q[j]; }
}
