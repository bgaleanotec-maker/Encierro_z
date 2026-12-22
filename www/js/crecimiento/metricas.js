// Métricas de crecimiento guardadas solo en el teléfono (no se envían a ningún lado).
// Sirven para probar en celulares reales y, más adelante, para mandar a una analítica con consentimiento.
import { leer, escribir } from './almacen.js';

const KEY = 'sv.crec.metricas.v1';
const base = () => ({ aperturas: 0, porEnlace: 0, partidas: 0, partidasSala: 0, invitaciones: 0, compartidos: 0, ttfs: [] });

export function cargar() { return Object.assign(base(), leer(KEY, {})); }
export function sumar(k, n) { const m = cargar(); m[k] = (m[k] | 0) + (n || 1); escribir(KEY, m); return m[k]; }
/** Tiempo hasta el primer disparo (ms desde que abrió la página). Guarda los últimos 10. */
export function ttfs(ms, porEnlace) {
  const m = cargar();
  m.ttfs = (Array.isArray(m.ttfs) ? m.ttfs : []).concat([{ ms: Math.round(ms), enlace: !!porEnlace }]).slice(-10);
  escribir(KEY, m);
  return m.ttfs;
}
/** Mediana de ttfs en segundos (o null). */
export function medianaTtfs(lista) {
  const v = (lista || cargar().ttfs).map((x) => x.ms).filter((x) => x > 0).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return (v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2) / 1000;
}
