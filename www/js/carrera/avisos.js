// Aviso de misiones nuevas con el juego cerrado: solo en la app de Android, con la pieza de Capacitor
// @capacitor/local-notifications. Lo programa el propio celular; no hay servidor ni sale ningún dato.
//
// Reglas que no se cambian sin pensarlo (docs/v2/carrera.md):
//   - apagado hasta que el jugador lo active, y el permiso de Android se pide en ese momento, nunca antes;
//   - uno por grupo de misiones: cuatro al mes como mucho, a las 6 de la tarde;
//   - si ya abrió el juego ese día, no llega: ya las vio;
//   - si deja de abrir el juego, se callan después de tres.
import { leer, escribir, fechaLocal } from '../crecimiento/almacen.js';
import { esNativa } from '../acceso.js';
import { llamar } from '../puente.js';
import * as C from './calculo.js';

const KEY = 'sv.avisos.v1', PIEZA = 'LocalNotifications', CANAL = 'misiones';
export const HORA = 18, SEGUIDOS = 3, IDS = Array.from({ length: SEGUIDOS }, (_, i) => 7101 + i);
const pieza = () => { const g = globalThis.Capacitor; return (esNativa() && g && g.Plugins && g.Plugins[PIEZA]) || null; };
const pedir = (metodo, datos) => llamar(metodo, datos, PIEZA);

/** Fechas de los próximos grupos de misiones, después de hoy. */
export function fechas(hoy, n = SEGUIDOS) { const l = []; for (let d = hoy; l.length < n;) l.push(d = C.proximas(d)); return l; }
/** Las tres misiones que se abren ese día. */
export function misiones(dia) { return C.misionesDe(dia.slice(0, 7)).filter((m) => m.dia === +dia.slice(8)); }
/** Las 6 de la tarde de ese día en la hora del celular. */
export function momento(dia) { const [a, m, d] = dia.split('-').map(Number); return new Date(a, m - 1, d, HORA); }

export const estado = { hay: false, permiso: false, bloqueado: false };
const quiere = () => !!(leer(KEY, null) || {}).on;
/** ¿Va a llegar? Lo pidió y Android lo deja. */
export const activos = () => estado.hay && estado.permiso && quiere();

let textos = null, alCambiar = null, turno = 0, esperaPermiso = false;
async function programar() {
  const yo = ++turno;
  // Quita también el que esté a la vista: si está en el juego, ya no hace falta.
  await pedir('cancel', { notifications: IDS.map((id) => ({ id })) });
  if (yo !== turno || !activos()) return;
  const x = textos.canal();
  await pedir('createChannel', { id: CANAL, name: x.nombre, description: x.detalle, importance: 2 }); // 2: sin sonido
  if (yo !== turno || !activos()) return;
  await pedir('schedule', {
    notifications: fechas(fechaLocal()).map((dia, i) => Object.assign({ id: IDS[i], channelId: CANAL, schedule: { at: momento(dia).toISOString() } }, textos.aviso(dia))),
  });
}
async function mirar(metodo) {
  const r = await pedir(metodo);
  estado.permiso = !!r && r.display === 'granted';
  if (estado.permiso) estado.bloqueado = false;
}

/** Al abrir el juego, al volver a él y al cambiar de idioma: vuelve a contar desde hoy. */
export async function revisar() {
  if (!estado.hay || !(quiere() || esperaPermiso)) return;
  const antes = activos();
  await mirar('checkPermissions');
  if (esperaPermiso && estado.permiso) { esperaPermiso = false; escribir(KEY, { on: true }); } // lo dio en los ajustes
  if (quiere()) await programar();
  if (activos() !== antes && alCambiar) alCambiar();
}

let ocupado = false;
/** Toque en el interruptor. */
export async function cambiar() {
  if (!estado.hay || ocupado) return;
  ocupado = true;
  if (activos()) { escribir(KEY, { on: false }); esperaPermiso = false; await programar(); } else {
    await mirar('requestPermissions');
    if (estado.permiso) { escribir(KEY, { on: true }); await programar(); } else { estado.bloqueado = esperaPermiso = true; }
  }
  ocupado = false;
  if (alCambiar) alCambiar();
}
/** «Borrar mis datos» (datos.js): los programados los guarda Android, no el juego, así que hay que quitarlos aparte. */
export function olvidar() {
  if (!pieza()) return null;
  turno++; esperaPermiso = false; escribir(KEY, { on: false }); // que nada los vuelva a poner mientras tanto
  return pedir('cancel', { notifications: IDS.map((id) => ({ id })) });
}
export function abrirAjustes() { llamar('ajustesApp'); }

/** o: { aviso(dia): { title, body, largeBody }, canal(): { nombre, detalle }, cambio(): repintar, tocar(): lo abrió desde el aviso } */
export function preparar(o) {
  const p = pieza();
  estado.hay = !!p;
  if (!p) return Promise.resolve();
  textos = o; alCambiar = o.cambio;
  try { p.addListener('localNotificationActionPerformed', () => o.tocar()); } catch (e) { /* solo no abre la pantalla */ }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) revisar(); });
  return revisar();
}
