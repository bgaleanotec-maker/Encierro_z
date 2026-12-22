// Tabla de armas. Para agregar un arma nueva basta con sumar una entrada aquí
// (y un modelo en gun.js con el mismo "modelo"; si no existe se usa el de pistola).
// El nombre visible sale de la clave 'arma.<id>' de www/i18n/*.js; "nombre" aquí es el respaldo.
import { t, existe } from './i18n.js';
import { conMejoras } from './armas-niveles.js';

export const WEAPONS = [
  {
    id: 'pistola', nombre: 'Pistola', modelo: 'pistola',
    cargador: 12, dano: 34, perdigones: 1, dispersion: 0.006,
    automatica: false, cadencia: 0.18, recarga: 1.1,
    reservaMax: Infinity, reservaInicial: Infinity, reponer: 0,
    perfora: 1, oleada: 1, soloApp: false,
    retroceso: 1, sacudida: 3, empuje: 0.05,
    // patrón de retroceso: [arriba, lado] por disparo (rad); se recorre en orden y se repite el final
    patron: [[0.010, 0.002], [0.011, -0.003], [0.010, 0.003]],
    sonido: { f0: 3800, f1: 500, dur: 0.16, gain: 0.9, golpe: 0.35, tono: 120 },
    icono: 'M6 6h26l2 2v4H20l-2 2v6h-6l1-6H6z',
  },
  {
    id: 'escopeta', nombre: 'Escopeta', modelo: 'escopeta',
    cargador: 6, dano: 14, perdigones: 8, dispersion: 0.07,
    automatica: false, cadencia: 0.7, recarga: 2.0,
    reservaMax: 36, reservaInicial: 18, reponer: 12,
    perfora: 1, oleada: 2, soloApp: false,
    retroceso: 2.2, sacudida: 11, empuje: 0.08,
    patron: [[0.030, 0.006], [0.030, -0.007]],
    sonido: { f0: 2200, f1: 180, dur: 0.42, gain: 1.0, golpe: 0.9, tono: 70 },
    icono: 'M2 7h36v3H24v2h-8l-3 6H7l2-6H2z M26 12h10v2H26z',
  },
  {
    id: 'rifle', nombre: 'Rifle', modelo: 'rifle',
    cargador: 30, dano: 22, perdigones: 1, dispersion: 0.008,
    automatica: true, cadencia: 0.09, recarga: 1.6,
    crece: 0.0045, dispersionMax: 0.055,
    reservaMax: 150, reservaInicial: 90, reponer: 60,
    perfora: 1, oleada: 3, soloApp: true,
    retroceso: 0.7, sacudida: 2.5, empuje: 0.03,
    // ráfaga: sube y se va a la derecha, luego corrige a la izquierda (aprendible, como un fusil real)
    patron: [[0.007, 0], [0.008, 0.001], [0.008, 0.002], [0.008, 0.003], [0.007, 0.003], [0.006, 0.001], [0.006, -0.002], [0.005, -0.003], [0.005, -0.003], [0.005, 0.001], [0.005, 0.002]],
    sonido: { f0: 4200, f1: 420, dur: 0.12, gain: 0.75, golpe: 0.3, tono: 95 },
    icono: 'M2 8h10V5h8v3h18v3H26l-2 2h-4v6h-5l1-6h-4l-3 3H5l2-3H2z',
  },
  {
    id: 'magnum', nombre: 'Magnum', modelo: 'magnum',
    cargador: 6, dano: 110, perdigones: 1, dispersion: 0.004,
    automatica: false, cadencia: 0.5, recarga: 1.8,
    reservaMax: 30, reservaInicial: 12, reponer: 12,
    perfora: 2, oleada: 5, soloApp: true,
    retroceso: 2.6, sacudida: 9, empuje: 0.35,
    patron: [[0.042, 0.009], [0.042, 0.004]],
    sonido: { f0: 2600, f1: 140, dur: 0.5, gain: 1.0, golpe: 1.0, tono: 55 },
    icono: 'M4 6h28v4H22a5 5 0 0 1-10 0h-2l-3 10H3l2-10H4z',
  },
];

// Nombre visible traducido: def.nombre lee 'arma.<id>' en el idioma actual (respaldo: el nombre fijo).
for (const def of WEAPONS) {
  const base = def.nombre;
  Object.defineProperty(def, 'nombre', {
    get() { return existe('arma.' + def.id) ? t('arma.' + def.id) : base; },
    enumerable: true, configurable: true,
  });
}

// Multiplicador por tiro a la cabeza.
export const HEADSHOT = 2.2;

export function esApp() {
  try {
    if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' &&
        window.Capacitor.isNativePlatform()) return true;
    // Solo para pruebas locales: ?app=1 en localhost simula la app.
    const h = location.hostname;
    if ((h === 'localhost' || h === '127.0.0.1') && /[?&]app=1\b/.test(location.search) &&
        location.protocol === 'http:') return true;
  } catch (e) { /* nada */ }
  return false;
}

// Filtro de acceso (lo instala www/js/tienda-ui.js): devuelve 'pase' si el arma necesita el Pase
// (prueba de 3 días terminada y sin Pase). Sin filtro, todo como antes.
let filtroAcceso = null;
export function ponerFiltroAcceso(fn) { filtroAcceso = typeof fn === 'function' ? fn : null; }

// 'ok' | 'oleada' | 'app' | 'pase'
export function disponibilidad(def, oleada, app) {
  if (def.soloApp && !app) return 'app';
  if (filtroAcceso && filtroAcceso(def) === 'pase') return 'pase';
  if (oleada < def.oleada) return 'oleada';
  return 'ok';
}

// Cada arma del inventario usa la definición con sus mejoras de nivel (armas-niveles.js).
export function crearInventario() {
  return WEAPONS.map(base => {
    const def = conMejoras(base);
    return {
    def,
    cargador: def.cargador,
    reserva: def.reservaInicial,
    bloom: 0,
    racha: 0, // disparos seguidos (para el patrón de retroceso)
    };
  });
}

export function reponerMunicion(inv) {
  for (const w of inv) {
    if (w.def.reservaMax === Infinity || w.def.reponer <= 0 || w.reserva === Infinity) continue; // ∞: munición ilimitada (tienda)
    w.reserva = Math.min(w.def.reservaMax, w.reserva + w.def.reponer);
  }
}
