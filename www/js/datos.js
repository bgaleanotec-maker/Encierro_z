// «Borrar mis datos»: el juego no tiene cuentas ni servidor, así que todo lo del jugador está en este celular y se borra
// aquí mismo. Se va el nombre, los récords, los amigos, las medidas del cuarto, los ajustes y el informe de fallos.
// También los avisos de misiones que Android tenga programados.
// Se quedan las compras, la prueba y el idioma: sin el comprobante guardado se perderían partidas del kit u horas de
// munición ya pagadas, y no dicen quién es la persona.
import { G } from './game.js';
import * as Co from './coop.js';
import { avisoGlobal } from './hud.js';
import { t } from './i18n.js';
import { olvidar } from './carrera/avisos.js';

const PREFIJO = 'sv.';
export const SE_QUEDA = Object.freeze(['sv.pase.v1', 'sv.tienda.v1', 'sv.prueba.v1', 'sv.idioma.v1', 'sv.versionMinima.v1', 'sv.origen.v1']);
export const ESPERA_MS = 6000; // para el segundo toque
const AVISOS_MS = 1500; // si Android no contesta, se borra igual

function limpiar(s) {
  let n = 0;
  if (!s) return n;
  const claves = [];
  for (let i = 0; i < s.length; i++) claves.push(s.key(i));
  for (const k of claves) if (k && k.startsWith(PREFIJO) && !SE_QUEDA.includes(k)) { s.removeItem(k); n++; }
  return n;
}
/** Borra todo lo del juego menos SE_QUEDA (lo nuevo también se borra sin tener que anotarlo aquí). true si pudo. */
export function borrar(local, sesion) {
  try {
    const E = globalThis.__errores; // lo que tenga por escribir, que lo escriba antes y no después
    if (E && E.guardarYa) E.guardarYa();
    limpiar(local === undefined ? globalThis.localStorage : local);
    limpiar(sesion === undefined ? globalThis.sessionStorage : sesion);
    return true;
  } catch (e) { return false; }
}

let hasta = 0;
/** Toque en el botón de Ajustes (lo pone screens.js). El primero explica qué se borra; el segundo borra y vuelve a abrir el juego limpio. */
export function tocar(b, recargar = () => globalThis.location.reload()) {
  if (G.estado !== 'titulo' || Co.activo()) { avisoGlobal(t('datos.enPartida'), 4000); return; }
  if (Date.now() > hasta) {
    hasta = Date.now() + ESPERA_MS;
    b.textContent = t('datos.confirmar');
    avisoGlobal(t('datos.explica'), ESPERA_MS);
    const x = setTimeout(() => { hasta = 0; b.textContent = t('datos.borrar'); }, ESPERA_MS);
    if (x && x.unref) x.unref();
    return;
  }
  hasta = 0;
  const fin = () => { b.disabled = false; if (borrar()) recargar(); else avisoGlobal(t('datos.noPudo'), 4000); };
  const quitando = olvidar();
  if (!quitando) { fin(); return; }
  b.disabled = true;
  Promise.race([quitando, new Promise((r) => { setTimeout(r, AVISOS_MS); })]).then(fin);
}
