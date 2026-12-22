// Calidad de los efectos de las armas (humo, casquillos, degradados, voces 3D): 2 = todo, 1 = menos,
// 0 = lo mínimo. No mide nada por su cuenta: la decide el gobernador único de rendimiento.js
// (escalón actual y ajuste "Calidad"). Así hay un solo control de calidad en todo el juego.
import { efectos } from '../rendimiento.js';

let fijada = -1;
export function calidad() { return fijada >= 0 ? fijada : efectos(); }
/** Deja fija la calidad (pruebas) o la suelta con null. */
export function fijarCalidad(v) { fijada = v === null || v === undefined ? -1 : Math.max(0, Math.min(2, v | 0)); }
/** Se conserva por compatibilidad: el gobernador ya mide los cuadros en game.js. */
export function medirCuadro() {}
