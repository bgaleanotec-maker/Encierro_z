// Reto diario: el mismo para todos los teléfonos en la misma fecha (sale de un hash de la fecha),
// con progreso que se suma entre partidas del día y la cuenta de retos cumplidos. Antes había una racha de días seguidos
// que volvía a cero al faltar un día: se quitó (dic 2026) porque castiga no entrar y, rota, desanima (docs/v2/carrera.md).
// Las funciones puras (retoDelDia, aplicarPartida) no tocan el almacenamiento: se prueban solas.
import { leer, escribir, fechaLocal, hash } from './almacen.js';

const KEY = 'sv.crec.reto.v1';

// Solo lo que queda gratis después de la prueba (cobro-config.js: escenariosGratis y armasGratis): el reto de hoy nunca
// pide algo que haya que comprar. Lo revisa tests/crecimiento/reto.mjs.
export const ESCENARIOS = ['apagon', 'niebla', 'casa'];
export const ARMAS_RETO = ['pistola'];

// Tipos con peso (más peso = sale más seguido). n: metas posibles.
const TIPOS = [
  { tipo: 'bajasArmaEsc', peso: 4, metas: [20, 25, 30, 40] },
  { tipo: 'bajasEsc', peso: 2, metas: [40, 50, 60] },
  { tipo: 'oleada', peso: 2, metas: [4, 5, 6] },
  { tipo: 'conAmigo', peso: 1, metas: [1] },
];
const PESO_TOTAL = TIPOS.reduce((s, x) => s + x.peso, 0);

/** Reto de una fecha 'AAAA-MM-DD'. Determinista: misma fecha, mismo reto. */
export function retoDelDia(fecha) {
  const f = fecha || fechaLocal();
  const h = hash(f + '|encierro-z|reto');
  let r = h % PESO_TOTAL;
  let def = TIPOS[0];
  for (const x of TIPOS) { if (r < x.peso) { def = x; break; } r -= x.peso; }
  const h2 = hash(f + '|meta');
  const reto = { fecha: f, tipo: def.tipo, n: def.metas[h2 % def.metas.length] };
  if (def.tipo === 'bajasArmaEsc') { reto.arma = ARMAS_RETO[(h2 >>> 4) % ARMAS_RETO.length]; reto.esc = ESCENARIOS[(h2 >>> 8) % ESCENARIOS.length]; }
  if (def.tipo === 'bajasEsc') reto.esc = ESCENARIOS[(h2 >>> 8) % ESCENARIOS.length];
  reto.id = [reto.tipo, reto.n, reto.arma || '', reto.esc || ''].join(':');
  return reto;
}

/** Texto del reto con la función de traducción t. */
export function textoReto(reto, t) {
  const p = { n: reto.n };
  if (reto.arma) p.arma = t('arma.' + reto.arma);
  if (reto.esc) p.esc = t('esc.' + reto.esc);
  return t('crec.reto.' + reto.tipo, p);
}

/**
 * Cuánto aporta una partida al reto.
 * partida: { esc, bajasPorArma: {id: n}, bajas, oleada, jugadores (incluyéndome), duracion (s) }
 */
export function aporte(reto, partida) {
  if (!partida) return 0;
  switch (reto.tipo) {
    case 'bajasArmaEsc': return partida.esc === reto.esc ? ((partida.bajasPorArma && partida.bajasPorArma[reto.arma]) | 0) : 0;
    case 'bajasEsc': return partida.esc === reto.esc ? (partida.bajas | 0) : 0;
    case 'oleada': return partida.oleada | 0; // se toma el máximo, no se suma
    case 'conAmigo': return (partida.jugadores | 0) >= 2 && (partida.duracion || 0) >= 60 ? 1 : 0;
    default: return 0;
  }
}

/** Estado vacío para la fecha. */
export function estadoInicial() { return { fecha: '', id: '', valor: 0, hecho: false, total: 0, ultimaCumplida: '' }; }

/**
 * Suma una partida. Devuelve { estado, reto, recienCumplido }. No muta el estado recibido.
 * Si cambió el día, el progreso vuelve a 0 (los cumplidos se conservan).
 */
export function aplicarPartida(estado, partida, hoy) {
  const reto = retoDelDia(hoy);
  const e = Object.assign(estadoInicial(), estado || {});
  if (e.fecha !== reto.fecha || e.id !== reto.id) { e.fecha = reto.fecha; e.id = reto.id; e.valor = 0; e.hecho = false; }
  const a = aporte(reto, partida);
  e.valor = reto.tipo === 'oleada' ? Math.max(e.valor, a) : e.valor + a;
  let recienCumplido = false;
  if (!e.hecho && e.valor >= reto.n) {
    e.hecho = true;
    recienCumplido = true;
    if (e.ultimaCumplida !== reto.fecha) e.total = (e.total | 0) + 1;
    e.ultimaCumplida = reto.fecha;
  }
  e.valor = Math.min(e.valor, 9999);
  return { estado: e, reto, recienCumplido };
}

/** Progreso de hoy (0 si el guardado es de otro día). */
export function progresoHoy(estado, hoy) {
  const reto = retoDelDia(hoy);
  const e = estado || {};
  const mismo = e.fecha === reto.fecha && e.id === reto.id;
  return { reto, valor: mismo ? Math.min(e.valor | 0, reto.n) : 0, hecho: mismo && !!e.hecho, total: e.total | 0 };
}

// ---------- con almacenamiento ----------
export function cargar() {
  const e = Object.assign(estadoInicial(), leer(KEY, {}));
  e.total = Math.max(e.total | 0, e.mejorRacha | 0); delete e.racha; delete e.mejorRacha; // guardado por una versión con racha
  for (const k of ['valor', 'total']) e[k] = Math.max(0, e[k] | 0);
  for (const k of ['fecha', 'id', 'ultimaCumplida']) if (typeof e[k] !== 'string') e[k] = '';
  return e;
}
export function registrarPartida(partida, hoy) {
  const r = aplicarPartida(cargar(), partida, hoy || fechaLocal());
  escribir(KEY, r.estado);
  return r;
}
