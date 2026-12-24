// «El que pierde…»: la penitencia que se escoge antes del duelo. Lista cerrada a propósito: nada de texto libre,
// dinero, alcohol, retos físicos ni nada que exponga a alguien. Para agregar una: va AL FINAL (el enlace del duelo
// que espera guarda su número) y sus textos pen.<id> y pen.<id>.paga en www/i18n/*.js. Caben 15.
import { t } from '../i18n.js';

export const PENITENCIAS = ['ninguna', 'cantar', 'zombi', 'halago', 'chiste', 'emojis', 'baile'];
const CLAVE = 'sv.penitencia.v1';

export const valida = (id) => (PENITENCIAS.includes(id) ? id : 'ninguna');
export const indice = (id) => PENITENCIAS.indexOf(valida(id));
export const deIndice = (n) => PENITENCIAS[n] || 'ninguna';
/** La última que escogió este jugador. */
export function guardada() { try { return valida(localStorage.getItem(CLAVE)); } catch (e) { return 'ninguna'; } }
export function guardar(id) { try { localStorage.setItem(CLAVE, valida(id)); } catch (e) { /* nada */ } }

/** «canta un coro en nota de voz» · '' si no hay penitencia. */
export function texto(id) { return valida(id) === 'ninguna' ? '' : t('pen.' + id); }
/** «Paga Ana: canta un coro en nota de voz» · '' si no hay penitencia o nadie perdió. */
export function linea(id, quien) { const x = texto(id); return x && quien ? t('pen.paga', { jugador: quien, penitencia: x }) : ''; }
/** Opciones para un <select>. */
export function opciones(actual, esc) {
  return PENITENCIAS.map((p) => `<option value="${p}"${p === valida(actual) ? ' selected' : ''}>${esc(t(p === 'ninguna' ? 'pen.ninguna' : 'pen.' + p))}</option>`).join('');
}
/** Quién paga en una partida de sala: un nombre, el equipo que perdió, o '' (empate, nadie más, se cortó). */
export function pierde(st) {
  if (!st || !st.versus || !Array.isArray(st.tabla) || st.titulo === 'vs.empate' || !['ultimo', 'limite', 'tiempo'].includes(st.razon)) return '';
  if (st.equipos) { const yo = st.tabla.find((x) => x.id === st.yo); if (!yo) return ''; const mio = yo.equipo | 0, gano = st.titulo === 'vs.ganoTuEquipo'; return t('pen.equipo', { equipo: t('vs.equipo' + (gano ? 1 - mio : mio)) }); }
  return st.tabla.length > 1 ? st.tabla[st.tabla.length - 1].nombre : '';
}
