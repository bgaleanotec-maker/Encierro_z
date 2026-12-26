// Carrera del jugador: misiones del mes, medallas y los méritos que dan. Aquí solo hay cuentas (sin pantalla ni guardado),
// para poder probarlas solas. La pantalla está en index.js y las medallas en insignias.js. El rango y sus puntos son de
// modos/rango.js, que suma cada Guerra por su cuenta; de aquí salen los méritos de lo demás.
//
// Reglas que no se cambian sin pensarlo (docs/v2/carrera.md explica por qué):
//   - nada se pierde por no entrar: no hay rachas que se rompan y las misiones quedan abiertas hasta fin de mes;
//   - todo se puede hacer sin el Pase: duelo de Guerra de 2, el duelo que espera, pistola y lugares gratis;
//   - no se compran méritos, misiones ni medallas, y nada de esto da ventaja en la partida;
//   - la medalla de oro pide 9 de 12 misiones: siempre sobran tres.
import { hash, sumarDias } from '../crecimiento/almacen.js';

export const MIN_S = 45;          // una partida más corta no suma
export const BLOQUES = [1, 8, 15, 22]; // día del mes en que se abre cada grupo de tres misiones
export const MEDALLAS = [3, 6, 9]; // misiones cumplidas en el mes para bronce, plata y oro
export const PREMIO_MISION = 60, PREMIO_RETO = 20, DIAS_VUELTA = 4;
export const ESC_GRATIS = ['casa', 'apagon', 'niebla']; // los mismos de cobro-config.js (escenariosGratis); lo revisa la prueba

// ---------------------------------------------------------------- misiones
// De cada grupo, dos son de Guerra y una de Zombis. Las cuatro de cada lista salen una vez al mes, en otro orden.
const SOCIALES = [{ k: 'guerras', n: 3 }, { k: 'seguidas', n: 1 }, { k: 'retos', n: 2 }, { k: 'ganar', n: 2 }];
const ZOMBIS = [{ k: 'bajasZ', n: 60 }, { k: 'oleadas', n: 15 }, { k: 'pistolaZ', n: 30 }, { k: 'lugar', n: 40 }];

function barajar(lista, semilla) {
  const l = lista.slice();
  for (let i = l.length - 1; i > 0; i--) { const j = hash(semilla + '|' + i) % (i + 1); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}

/** Las 12 misiones de un mes 'AAAA-MM', iguales en todos los celulares. */
export function misionesDe(mes) {
  const s = barajar(SOCIALES, mes + '|s'), z = barajar(ZOMBIS, mes + '|z'), h = hash(mes + '|b'), out = [];
  BLOQUES.forEach((dia, b) => {
    const volumen = b % 2 === h % 2 ? { k: 'bajasG', n: [10, 12, 15][((h >>> 3) + (b >> 1)) % 3] }
      : { k: 'armaG', n: [5, 6, 8][((h >>> 5) + (b >> 1)) % 3], arma: ((h >>> 9) + (b >> 1)) % 2 ? 'pistola' : 'escopeta' };
    const zona = Object.assign({}, z[b]);
    if (zona.k === 'lugar') zona.esc = ESC_GRATIS[(h >>> 11) % ESC_GRATIS.length];
    [volumen, s[b], zona].forEach((m, i) => out.push({ id: b + '.' + i, bloque: b, dia, ...m }));
  });
  return out;
}

/** Misiones abiertas en una fecha 'AAAA-MM-DD'. Las de semanas anteriores siguen abiertas todo el mes. */
export function abiertas(hoy) { const d = +hoy.slice(8, 10); return misionesDe(hoy.slice(0, 7)).filter((m) => m.dia <= d); }
/** Día en que se abren las próximas ('AAAA-MM-DD'): las del mes, o el primer día del mes que sigue. */
export function proximas(hoy) {
  const d = +hoy.slice(8, 10), b = BLOQUES.find((x) => x > d);
  return b ? hoy.slice(0, 8) + String(b).padStart(2, '0') : sumarDias(ultimoDia(hoy), 1);
}
export function ultimoDia(hoy) { const [a, m] = hoy.split('-').map(Number); return new Date(Date.UTC(a, m, 0, 12)).toISOString().slice(0, 10); }

// ---------------------------------------------------------------- fin de semana de Guerra
// Uno al mes, de viernes a domingo: el primer viernes desde el 15. Sale de la fecha, igual en todos los celulares. Las
// reglas son opciones que la sala ya tiene y que sirven con dos jugadores, así nadie necesita el Pase para jugarlo.
export const REGLAS_FINDE = { una: { vidas: 1, tiempo: 300, mixto: false }, zombis: { vidas: 3, tiempo: 300, mixto: true }, relampago: { vidas: 0, tiempo: 180, mixto: false } };
export const MISION_FINDE = { id: 'f', bloque: 9, dia: 1, k: 'finde', n: 2 }; // vale como una misión más del mes: nunca hace falta para el oro
/** { ini, fin, regla } del mes 'AAAA-MM' (viernes y domingo). */
export function finde(mes) {
  const [a, m] = mes.split('-').map(Number), sem = new Date(Date.UTC(a, m - 1, 15, 12)).getUTCDay(), ini = `${mes}-${String(15 + (5 - sem + 7) % 7).padStart(2, '0')}`;
  return { ini, fin: sumarDias(ini, 2), regla: Object.keys(REGLAS_FINDE)[(a * 12 + m + 2) % 3] };
}
/** El que está en curso o el próximo. activo: es hoy. cerca: es esta semana (se anuncia desde el lunes). */
export function findeProximo(hoy) {
  let f = finde(hoy.slice(0, 7));
  if (hoy > f.fin) f = finde(sumarDias(ultimoDia(hoy), 1).slice(0, 7));
  return { ...f, activo: hoy >= f.ini && hoy <= f.fin, cerca: hoy >= sumarDias(f.ini, -4) && hoy <= f.fin };
}
/** ¿Esta partida se jugó con las reglas de este fin de semana? r: { vidas, tiempo, mixto } de la sala. */
export function esDelFinde(hoy, r) {
  const f = findeProximo(hoy);
  if (!f.activo || !r) return false;
  return f.regla === 'una' ? r.vidas === 1 : f.regla === 'zombis' ? !!r.mixto : r.tiempo === REGLAS_FINDE.relampago.tiempo;
}

const esGuerra = (d) => d.modo === 'guerra', combate = (d) => d.modo === 'guerra' || d.modo === 'reto' || d.modo === 'graba';

/**
 * Cuánto suma una partida a una misión.
 * d: { modo: 'guerra' | 'zombis' | 'reto' (jugó el de un amigo) | 'graba' (dejó uno), completa, gano, bajas, porArma: {id: n}, oleada, esc, seguida, duracion, finde: true si fue con las reglas del fin de semana de Guerra }
 */
export function aporte(m, d) {
  const arma = (id) => Math.min(d.bajas | 0, ((d.porArma || {})[id]) | 0);
  switch (m.k) {
    case 'bajasG': return combate(d) ? d.bajas | 0 : 0;
    case 'armaG': return combate(d) ? arma(m.arma) : 0;
    case 'guerras': return esGuerra(d) && d.completa ? 1 : 0;
    case 'seguidas': return esGuerra(d) && d.completa && d.seguida ? 1 : 0;
    case 'retos': return d.modo === 'graba' ? 1 : 0;
    case 'ganar': return (esGuerra(d) && d.completa || d.modo === 'reto') && d.gano ? 1 : 0;
    case 'bajasZ': return d.modo === 'zombis' ? d.bajas | 0 : 0;
    case 'oleadas': return d.modo === 'zombis' ? d.oleada | 0 : 0;
    case 'pistolaZ': return d.modo === 'zombis' ? arma('pistola') : 0;
    case 'finde': return esGuerra(d) && d.completa && d.finde ? 1 : 0;
    case 'lugar': return d.modo === 'zombis' && d.esc === m.esc ? d.bajas | 0 : 0;
    default: return 0;
  }
}

/** Méritos de una partida que no fue Guerra: [{ k, n, x? }]. Dan menos: una Guerra ganada da 100 y más (modos/rango.js). */
export function meritos(d) {
  const l = [], b = d.bajas | 0;
  if (d.modo === 'reto' || d.modo === 'graba') {
    l.push({ k: 'partida', n: 20 });
    if (b) l.push({ k: 'bajas', n: 5 * Math.min(8, b), x: b });
    if (d.gano && d.modo === 'reto') l.push({ k: 'victoria', n: 20 });
  } else if (d.modo === 'zombis' && d.completa) {
    l.push({ k: 'partida', n: 10 });
    const o = Math.min(10, d.oleada | 0);
    if (o) l.push({ k: 'oleadas', n: 3 * o, x: d.oleada | 0 });
  }
  return l;
}

// ---------------------------------------------------------------- estado
export function estadoInicial() { return { mes: '', prog: {}, medallas: {}, luce: '', ultima: '', cumplidas: 0 }; }

/** Limpia lo guardado (dañado, de otra versión o tocado a mano): nunca rompe la pantalla. */
export function sanear(x) {
  const e = estadoInicial(), o = x && typeof x === 'object' ? x : {};
  const n = (v, max) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0);
  e.cumplidas = n(o.cumplidas, 99999);
  if (/^\d{4}-\d\d$/.test(o.mes)) e.mes = o.mes;
  if (/^\d{4}-\d\d-\d\d$/.test(o.ultima)) e.ultima = o.ultima;
  if (o.prog && typeof o.prog === 'object') for (const k of Object.keys(o.prog)) if (/^([0-3]\.[0-2]|f)$/.test(k)) e.prog[k] = n(o.prog[k], 9999);
  if (o.medallas && typeof o.medallas === 'object') for (const k of Object.keys(o.medallas)) if (/^\d{4}-(0[1-9]|1[0-2])$/.test(k)) { const v = Math.min(3, n(o.medallas[k], 3)); if (v) e.medallas[k] = v; }
  if (e.medallas[o.luce]) e.luce = o.luce;
  return e;
}

export function hechas(e, mes) { return e.mes === mes ? [...misionesDe(mes), MISION_FINDE].filter((m) => (e.prog[m.id] | 0) >= m.n).length : 0; }
export function medallaPor(n) { return MEDALLAS.filter((x) => n >= x).length; } // 0 ninguna, 1 bronce, 2 plata, 3 oro
export function diasEntre(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); }

/** Suma una partida. No cambia el estado recibido. d.guerra: méritos que modos/rango.js ya sumó por esta Guerra.
 *  Devuelve lo que falta sumar al rango (total) y lo que hay que contar en la pantalla de fin. */
export function aplicar(estado, d, hoy) {
  const e = sanear(estado), mes = hoy.slice(0, 7);
  if (e.mes !== mes) { e.mes = mes; e.prog = {}; }
  const renglones = meritos(d), base = renglones.reduce((s, x) => s + x.n, 0) + (d.guerra | 0);
  // Volver después de unos días se premia; no volver no quita nada.
  if (base && e.ultima && diasEntre(e.ultima, hoy) >= DIAS_VUELTA) renglones.push({ k: 'vuelta', n: base });
  const avances = []; let premios = 0;
  for (const m of [...abiertas(hoy), MISION_FINDE]) {
    const v = e.prog[m.id] | 0;
    if (v >= m.n) continue;
    const a = aporte(m, d);
    if (!a) continue;
    e.prog[m.id] = Math.min(m.n, v + a);
    const lista = e.prog[m.id] >= m.n;
    avances.push({ mision: m, valor: e.prog[m.id], lista });
    if (lista) { e.cumplidas++; premios++; }
  }
  if (premios) renglones.push({ k: 'mision', n: premios * PREMIO_MISION, x: premios });
  if (d.retoDelDia) renglones.push({ k: 'reto', n: PREMIO_RETO });
  const total = renglones.reduce((s, x) => s + x.n, 0);
  if (total || base) e.ultima = hoy;
  const medalla = medallaPor(hechas(e, mes)), nueva = medalla > (e.medallas[mes] | 0) ? medalla : 0;
  if (nueva) { e.medallas[mes] = nueva; e.luce = mes; } // la recién ganada se luce sola
  avances.sort((a, b) => b.lista - a.lista || b.valor / b.mision.n - a.valor / a.mision.n);
  return { estado: e, renglones, total, avances, medalla: nueva };
}

// ---------------------------------------------------------------- lo que ven los demás en la sala
/** [rango, 'AAAA-MM' de la medalla que luce o '', metal]. */
export function tarjeta(e, rango) { return [rango, e.luce, e.luce ? e.medallas[e.luce] | 0 : 0]; }
/** Lo que llega de otro celular se valida: solo sirve para dibujar, nunca para decidir algo de la partida. */
export function leerTarjeta(x) {
  if (!Array.isArray(x)) return null;
  const ent = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null), n = ent(x[0], 0, 7);
  if (n === null) return null;
  const mes = typeof x[1] === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(x[1]) ? x[1] : '', metal = mes ? ent(x[2], 1, 3) : 0;
  return { n, mes: metal ? mes : '', metal: metal || 0 };
}

// ---------------------------------------------------------------- descanso
export const DESCANSO_S = 20 * 60, PAUSA_S = 10 * 60;
/** Tiempo jugado sin una pausa de 10 minutos. c: { jugado, fin, avisado } (segundos). true = toca proponer un descanso. */
export function descanso(c, ahoraS, duracion) {
  const empezo = ahoraS - duracion;
  if (!(c.fin > 0) || empezo - c.fin > PAUSA_S || ahoraS < c.fin) { c.jugado = 0; c.avisado = 0; }
  c.jugado += Math.max(0, duracion); c.fin = ahoraS;
  if (c.jugado - c.avisado < DESCANSO_S) return false;
  c.avisado = c.jugado;
  return true;
}
