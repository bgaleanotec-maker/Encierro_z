// "Tu tabla con amigos": después de una partida en sala, guarda el mejor resultado de cada compañero
// y el tuyo jugando con ellos. Solo en este teléfono. Máximo MAX amigos (se olvidan los más viejos).
import { leer, escribir, fechaLocal } from './almacen.js';

const KEY = 'sv.crec.amigos.v1';
export const MAX = 20;

export function estadoInicial() { return { amigos: {}, yo: { mejor: 0, bajas: 0 } }; }

/** Clave estable: id anónimo si lo mandó, si no su nombre. */
export function clave(j) { return j && j.idCrec ? 'id:' + j.idCrec : 'n:' + String((j && j.nombre) || '').trim().toLowerCase(); }

/**
 * Suma una partida en sala.
 * yo: { puntos, bajas }   otros: [{ idCrec?, nombre, puntos, bajas }]
 */
export function sumarPartida(estado, yo, otros, hoy) {
  const e = Object.assign(estadoInicial(), JSON.parse(JSON.stringify(estado || {})));
  const f = hoy || fechaLocal();
  e.yo.mejor = Math.max(e.yo.mejor | 0, (yo && yo.puntos) | 0);
  e.yo.bajas = Math.max(e.yo.bajas | 0, (yo && yo.bajas) | 0);
  for (const j of otros || []) {
    const nombre = String((j && j.nombre) || '').trim().slice(0, 16);
    if (!nombre) continue;
    const k = clave(j);
    const a = e.amigos[k] || { nombre, mejor: 0, bajas: 0, partidas: 0, ultima: f, miMejor: 0 };
    a.nombre = nombre;
    a.mejor = Math.max(a.mejor | 0, j.puntos | 0);
    a.bajas = Math.max(a.bajas | 0, j.bajas | 0);
    a.miMejor = Math.max(a.miMejor | 0, (yo && yo.puntos) | 0);
    a.partidas = (a.partidas | 0) + 1;
    a.ultima = f;
    e.amigos[k] = a;
  }
  const ks = Object.keys(e.amigos);
  if (ks.length > MAX) {
    ks.sort((x, y) => (e.amigos[x].ultima < e.amigos[y].ultima ? -1 : 1));
    for (const k of ks.slice(0, ks.length - MAX)) delete e.amigos[k];
  }
  return e;
}

/** Filas ordenadas por mejor puntaje (incluye "yo"). */
export function tabla(estado, nombreYo, n) {
  const e = Object.assign(estadoInicial(), estado || {});
  const filas = Object.values(e.amigos).map((a) => ({ nombre: a.nombre, mejor: a.mejor | 0, bajas: a.bajas | 0, partidas: a.partidas | 0, yo: false }));
  if (filas.length) filas.push({ nombre: nombreYo, mejor: e.yo.mejor | 0, bajas: e.yo.bajas | 0, partidas: 0, yo: true });
  filas.sort((a, b) => b.mejor - a.mejor || b.bajas - a.bajas);
  return filas.slice(0, n || 6);
}

/** Lo guardado, sin partes dañadas (o de otra versión) que tumben la pantalla de fin. */
export function cargar() {
  const g = leer(KEY, estadoInicial()), e = estadoInicial();
  if (g.yo && typeof g.yo === 'object') e.yo = { mejor: g.yo.mejor | 0, bajas: g.yo.bajas | 0 };
  if (g.amigos && typeof g.amigos === 'object') for (const k in g.amigos) { const a = g.amigos[k]; if (a && typeof a === 'object' && typeof a.nombre === 'string') e.amigos[k] = a; }
  return e;
}
export function registrar(yo, otros, hoy) { const e = sumarPartida(cargar(), yo, otros, hoy); escribir(KEY, e); return e; }
