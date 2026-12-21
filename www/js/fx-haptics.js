// Vibración: cada sistema pide un patrón durante el cuadro y al final se manda uno solo
// (navigator.vibrate reemplaza el patrón anterior, así no se pisan entre sí).
import { vibrar } from './settings.js';

const PATRONES = {
  pistola: [14],
  escopeta: [38, 18, 22],
  rifle: [9],
  magnum: [48, 22, 16],
  cabeza: [12, 28, 30],
  baja: [8, 30, 14],
  golpe: [40, 30, 70],
  pisada: [22],
  recarga: [8],
};
const PRIO = { golpe: 5, cabeza: 4, baja: 3, magnum: 2, escopeta: 2, pistola: 1, rifle: 1, pisada: 0, recarga: 0 };

let arma = null, extra = null;

// tipo: id de arma o 'cabeza' | 'baja' | 'golpe' | 'pisada' | 'recarga'
export function haptico(tipo) {
  if (!PATRONES[tipo]) return;
  if (tipo === 'pistola' || tipo === 'escopeta' || tipo === 'rifle' || tipo === 'magnum') { arma = tipo; return; }
  if (!extra || PRIO[tipo] > PRIO[extra]) extra = tipo;
}

const salida = [];
export function vaciarHapticos() {
  if (!arma && !extra) return;
  salida.length = 0;
  if (arma) for (const v of PATRONES[arma]) salida.push(v);
  if (extra) {
    if (salida.length) salida.push(salida.length % 2 ? 24 : 0);
    for (const v of PATRONES[extra]) salida.push(v);
  }
  arma = null; extra = null;
  vibrar(salida.length === 1 ? salida[0] : salida.slice());
}
