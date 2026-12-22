// Premio por invitar: cuando un amigo entra a tu sala con tu enlace y juegan una partida completa,
// los dos ganan +1 día de prueba completa (y suben de nivel la insignia de reclutador).
//
// Regla local y honesta (no hay servidor):
//   - Solo cuentan parejas anfitrión ↔ invitado: el anfitrión cuenta a cada invitado; el invitado cuenta
//     al anfitrión que lo invitó. Dos invitados de la misma sala no se premian entre sí.
//   - Se identifica a cada amigo por su id anónimo de instalación (cuenta.js), que viaja en un saludo
//     {t:'crec', id} dentro de la sala. Un mismo amigo premia una sola vez, para siempre.
//   - La partida debe durar al menos MIN_SEGUNDOS y terminar (no cuenta salir a los 5 segundos).
//   - Máximo MAX_POR_DIA premios por día y MAX_TOTAL en total.
// Límite conocido: borrando los datos del navegador se puede repetir. Para que el premio valga dinero
// (días de prueba en la app) hace falta un servidor que valide ids y partidas; ver docs/v2/crecimiento.md.
import { leer, escribir, fechaLocal } from './almacen.js';

const KEY = 'sv.crec.invitaciones.v1';
export const MIN_SEGUNDOS = 90;
export const MAX_POR_DIA = 3;
export const MAX_TOTAL = 30;
export const DIAS_POR_AMIGO = 1;
export const NIVELES = [1, 3, 10]; // insignia de reclutador: bronce, plata, oro

export function estadoInicial() { return { amigos: {}, dia: '', hoy: 0, total: 0, diasExtra: 0 }; }

function idValido(id) { return typeof id === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(id); }

/**
 * Decide los premios de una partida terminada.
 * datos: { yo, soyAnfitrion, idsAnfitrion: [id del anfitrión], idsInvitados: [ids], duracion (s), terminada }
 * Devuelve { estado, premiados: [ids], dias }. No muta el estado recibido.
 */
export function premiarPartida(estado, datos, hoy) {
  const e = Object.assign(estadoInicial(), JSON.parse(JSON.stringify(estado || {})));
  const f = hoy || fechaLocal();
  if (e.dia !== f) { e.dia = f; e.hoy = 0; }
  const fuera = { estado: e, premiados: [], dias: 0 };
  if (!datos || !datos.terminada || (datos.duracion || 0) < MIN_SEGUNDOS) return fuera;
  const candidatos = datos.soyAnfitrion ? (datos.idsInvitados || []) : (datos.idsAnfitrion || []).slice(0, 1);
  const vistos = new Set();
  for (const id of candidatos) {
    if (!idValido(id) || id === datos.yo || vistos.has(id)) continue;
    vistos.add(id);
    if (e.amigos[id]) continue;
    if (e.hoy >= MAX_POR_DIA || e.total >= MAX_TOTAL) break;
    e.amigos[id] = f;
    e.hoy++; e.total++;
    e.diasExtra += DIAS_POR_AMIGO;
    fuera.premiados.push(id);
    fuera.dias += DIAS_POR_AMIGO;
  }
  return fuera;
}

/** Nivel de la insignia (0 = sin insignia, 1 bronce, 2 plata, 3 oro). */
export function nivelInsignia(total) { return NIVELES.filter((n) => (total | 0) >= n).length; }

// ---------- con almacenamiento ----------
export function cargar() { return leer(KEY, estadoInicial()); }

// La prueba de 3 días (prueba.js) llama conectarPremio() cuando ya suma diasExtraPrueba() a su duración.
// Mientras no lo haga, la interfaz NO promete días: solo muestra la insignia (honesto). Los días se
// acumulan igual y valen desde que se conecte.
const premio = { conectado: false };
export function conectarPremio() { premio.conectado = true; }
export function premioConectado() { return premio.conectado; }

/** Días de prueba extra ganados invitando. Contrato para prueba.js (la prueba de 3 días). */
export function diasExtraPrueba() { return cargar().diasExtra | 0; }

export function registrar(datos, hoy) {
  const r = premiarPartida(cargar(), datos, hoy);
  escribir(KEY, r.estado);
  if (r.dias > 0) {
    try {
      // Aviso para quien maneje la prueba (prueba.js) sin acoplar módulos.
      globalThis.dispatchEvent && typeof CustomEvent === 'function' &&
        globalThis.dispatchEvent(new CustomEvent('encierroz:recompensa', { detail: { tipo: 'diaPrueba', dias: r.dias, total: r.estado.diasExtra } }));
    } catch (e) { /* nada */ }
  }
  return r;
}
