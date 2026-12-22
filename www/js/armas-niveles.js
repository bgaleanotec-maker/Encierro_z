// Niveles de armas: cada arma sube de nivel con el uso (XP por impacto, baja y tiro a la cabeza) y cada
// nivel desbloquea una mejora. Se guarda en el teléfono (localStorage).
//   Nv 1 mira (punto rojo; en el rifle, holográfica)   Nv 2 cargador ampliado
//   Nv 3 silenciador (suena más bajo, fogonazo pequeño)  Nv 4 empuñadura (menos retroceso)
//   Nv 5 acabado (solo estética)
// Regla de Guerra (versus): los niveles solo cambian el aspecto. Cargador ampliado y menos retroceso se
// apagan (nadie gana ventaja por haber jugado más); la mira, el silenciador y el acabado se ven igual.
// En Zombis y en Polígono las mejoras sí cuentan.
import { t } from './i18n.js';

const CLAVE = 'sv.armas.v1';
export const UMBRALES = [0, 60, 180, 400, 750, 1250]; // XP acumulada para llegar a cada nivel
export const MAX_NIVEL = 5;
export const MEJORAS = ['mira', 'cargador', 'silenciador', 'empunadura', 'acabado']; // la del nivel i+1
export const XP = { impacto: 5, baja: 20, cabeza: 15, blanco: 4, blancoAbajo: 10 };
// cargador ampliado: +50 % redondeado (pistola 12→18, escopeta 6→8, rifle 30→40, magnum 6→8)
const EXTRA = { pistola: 6, escopeta: 2, rifle: 10, magnum: 2 };
const RETRO = 0.65; // empuñadura: el retroceso que queda

// El juego dice en qué modo estamos (lo pone game.js). Así este módulo no depende del juego.
export const contexto = { guerra: () => false };

let datos = leer();
function leer() {
  try {
    const o = JSON.parse(localStorage.getItem(CLAVE) || '{}');
    if (o && typeof o === 'object') return o;
  } catch (e) { /* sin almacenamiento */ }
  return {};
}
function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch (e) { /* nada */ } }
/** Solo para pruebas: vuelve a leer del almacenamiento. */
export function recargarDatos() { datos = leer(); }

export function xp(id) { return Math.max(0, +(datos[id] && datos[id].xp) || 0); }
export function nivel(id) {
  const x = xp(id);
  let n = 0;
  for (let i = 1; i <= MAX_NIVEL; i++) if (x >= UMBRALES[i]) n = i;
  return n;
}
/** Avance hacia el siguiente nivel, 0..1 (1 en el máximo). */
export function progreso(id) {
  const n = nivel(id);
  if (n >= MAX_NIVEL) return 1;
  return (xp(id) - UMBRALES[n]) / (UMBRALES[n + 1] - UMBRALES[n]);
}
export function tiene(id, mejora) { return nivel(id) >= MEJORAS.indexOf(mejora) + 1; }

/**
 * Suma XP por un evento ('impacto' | 'baja' | 'cabeza' | 'blanco' | 'blancoAbajo').
 * Devuelve { nivel, mejora } si subió de nivel, o null.
 */
export function sumar(id, evento, veces) {
  const v = (XP[evento] || 0) * (veces || 1);
  if (!id || !(v > 0)) return null;
  const antes = nivel(id);
  if (antes >= MAX_NIVEL) { datos[id] = { xp: xp(id) + v }; pedirGuardar(); return null; }
  datos[id] = { xp: xp(id) + v };
  pedirGuardar();
  const ahora = nivel(id);
  if (ahora > antes) { guardar(); return { id, nivel: ahora, mejora: MEJORAS[ahora - 1] }; }
  return null;
}
// guardar como mucho una vez por segundo (los impactos llegan en ráfagas)
let pendiente = null;
function pedirGuardar() {
  if (pendiente) return;
  pendiente = setTimeout(() => { pendiente = null; guardar(); }, 1000);
}
export function guardarYa() { if (pendiente) { clearTimeout(pendiente); pendiente = null; } guardar(); }
/** Solo para pruebas y para el botón de reiniciar progreso. */
export function reiniciarNiveles() { datos = {}; guardar(); }
export function ponerXp(id, v) { datos[id] = { xp: Math.max(0, +v || 0) }; guardar(); }

/**
 * Mejoras visibles y de sonido (se ven igual en Guerra). Si hay un aspecto comprado en la tienda
 * ({ id, cuerpo, detalle }), manda sobre el acabado de nivel 5. Devuelve objetos reusados (sin basura).
 */
const ASPECTOS = [0, 1, 2, 3, 4, 5].map((n) => Object.freeze({ mira: n >= 1, silenciador: n >= 3, empunadura: n >= 4, acabado: n >= 5 ? 'veterano' : '' }));
const conTienda = new Map();
export function aspecto(id, tienda) {
  const a = ASPECTOS[nivel(id)];
  if (!tienda || !tienda.id) return a;
  const k = nivel(id) + '|' + tienda.id;
  let o = conTienda.get(k);
  if (!o) { o = Object.freeze(Object.assign({}, a, { acabado: tienda })); conTienda.set(k, o); }
  return o;
}

/** Lo que cambia el juego: tamaño del cargador y retroceso. En Guerra, nada. */
export function cargadorDe(def) {
  const base = def.cargadorBase === undefined ? def.cargador : def.cargadorBase;
  if (contexto.guerra() || nivel(def.id) < 2) return base;
  return base + (EXTRA[def.id] || Math.ceil(base * 0.5));
}
export function factorRetroceso(id) {
  if (contexto.guerra() || nivel(id) < 4) return 1;
  return RETRO;
}

/**
 * Definición de arma con las mejoras: hereda de la base (nombre, sonido, icono…) y cambia "cargador"
 * en vivo según el nivel y el modo. Todo el código que lee def.cargador ve el valor mejorado.
 */
export function conMejoras(base) {
  const d = Object.create(base);
  Object.defineProperty(d, 'cargadorBase', { value: base.cargador, enumerable: false });
  Object.defineProperty(d, 'cargador', { get() { return cargadorDe(d); }, enumerable: true });
  Object.defineProperty(d, 'base', { value: base, enumerable: false });
  return d;
}

/** Texto del aviso de nivel nuevo. */
export function textoNivel(def, r) {
  return t('niveles.subio', { arma: def.nombre, n: r.nivel, mejora: t('niveles.mejora.' + r.mejora) });
}
