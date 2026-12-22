// Vibración: cada sistema pide un patrón durante el cuadro y al final se manda uno solo
// (navigator.vibrate reemplaza el patrón anterior, así no se pisan entre sí). Un patrón fuerte que
// todavía suena (una explosión) no lo corta uno más débil (un tiro).
// Respeta el interruptor de vibración: vibrar() no hace nada si está apagado.
//
// La web no deja elegir la intensidad, solo la duración. Los pulsos de menos de ~18 ms casi no se
// sienten en motores económicos, por eso los de las armas van de ahí para arriba.
import { vibrar } from './settings.js';

const PATRONES = {
  // armas: [vibra, pausa, vibra…] en ms
  pistola: [22],
  escopeta: [60, 140, 18, 122, 22],   // patada, bomba atrás (0,20 s) y adelante (0,34 s)
  rifle: [18],
  magnum: [75, 25, 30, 190, 14],      // patada larga, rebote y martillo (0,32 s)
  silenciada: [18],
  vacio: [12],
  // recarga y mecánica
  recarga: [20], cambio: [12],
  // golpe cuerpo a cuerpo
  amague: [16], cuerpo: [48, 22, 24],
  // aciertos
  cabeza: [14, 28, 34], baja: [18, 30, 18],
  // daño y vida
  golpe: [55, 30, 85], herida: [35, 25, 35, 25, 80], latido: [32, 118, 24], curado: [18, 40, 18],
  // zombis, granadas y niveles
  pisada: [24],
  explosion: [160, 35, 110, 30, 70, 30, 40], explosionLejos: [55, 30, 40],
  pin: [14], pitido: [14], lanzar: [26],
  nivel: [30, 50, 30, 50, 90],
};
// Quién gana si coinciden. De 4 en adelante se acompaña con el disparo del mismo cuadro.
const PRIO = {
  explosion: 9, herida: 7, golpe: 6, nivel: 5, cabeza: 4, explosionLejos: 4, baja: 3, curado: 3,
  magnum: 2, escopeta: 2, pistola: 2, rifle: 2, silenciada: 2, lanzar: 1, pitido: 1, recarga: 1, latido: 1, amague: 1, cuerpo: 5,
  cambio: 0, vacio: 0, pisada: 0, pin: 0,
};
const ARMAS = { pistola: 1, escopeta: 1, rifle: 1, magnum: 1, silenciada: 1 };

let arma = null, extra = null;
let hasta = 0, prioActual = -1; // patrón que está vibrando
const ahora = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Pide una vibración para este cuadro. tipo: cualquier clave de PATRONES. */
export function haptico(tipo) {
  if (!PATRONES[tipo]) return;
  if (ARMAS[tipo]) { arma = tipo; return; }
  if (!extra || PRIO[tipo] > PRIO[extra]) extra = tipo;
}
export function duracion(tipo) { return (PATRONES[tipo] || []).reduce((a, b) => a + b, 0); }

const salida = [];
export function vaciarHapticos() {
  if (!arma && !extra) return;
  const prio = Math.max(arma ? PRIO[arma] : -1, extra ? PRIO[extra] : -1);
  const t = ahora();
  const a = arma, x = extra;
  arma = null; extra = null;
  if (t < hasta && prio < prioActual) return;
  salida.length = 0;
  if (a) for (const v of PATRONES[a]) salida.push(v);
  // el golpe del arma ya se siente solo: los detalles menores no lo alargan
  if (x && (!a || PRIO[x] >= 3)) {
    if (a) { salida.length = Math.min(salida.length, 1); salida.push(24); }
    for (const v of PATRONES[x]) salida.push(v);
  }
  let ms = 0;
  for (const v of salida) ms += v;
  hasta = t + ms; prioActual = prio;
  vibrar(salida.length === 1 ? salida[0] : salida.slice());
}
/** Olvida lo que estaba vibrando (al empezar una partida y en las pruebas). */
export function reiniciarHapticos() { arma = extra = null; hasta = 0; prioActual = -1; }
