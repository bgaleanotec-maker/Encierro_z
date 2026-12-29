// Botón Atrás de Android. Regla: cierra lo que esté encima, luego pausa o vuelve un paso, y nunca termina una
// partida ni una sala sin avisar.
// - App: MainActivity.java llama a window.__atras(). true = ya se hizo algo; false = la app pasa a segundo
//   plano (sigue viva).
// - Web (invitado en Chrome): Atrás salía de la página y perdía la partida. Mientras se juega o se está en una
//   sala se agrega una entrada al historial, y Atrás hace lo mismo que en la app.
import { G } from './game.js';
import * as Co from './coop.js';
import * as Cal from './calibracion.js';
import * as Permisos from './crecimiento/permisos.js';
import { avisoGlobal } from './hud.js';
import { t } from './i18n.js';
import { esNativa } from './acceso.js';
import { pantallaActual, mostrar, alternarPausa } from './screens.js';

const $ = (id) => document.getElementById(id);
const VENTANA_MS = 2500; // tiempo para el segundo toque que sí sale de la sala
let primerToque = -1e9;

const visible = (sel) => document.querySelector(sel + ':not([hidden])');
const tocar = (b) => { if (b && b.click) b.click(); return true; };

/** Hace un paso atrás. ahora: reloj en ms (para pruebas). Devuelve false si no había nada que cerrar. */
export function atras(ahora = Date.now()) {
  // avisos que piden una decisión: Atrás no decide por el jugador
  if (visible('.version-capa') || visible('.aviso-luces')) return false;
  if (Permisos.abierta()) return tocar(Permisos._ui().no);
  if (visible('.tnd-dlg') || visible('.tnd-capa')) { // la tienda ya cierra por pasos con Escape
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    return true;
  }
  if (Cal.cal.activa) { Cal.cerrar(false); return true; }
  const pol = visible('#polCaja');
  if (pol) return tocar(pol.querySelector('[data-pol="volver"]') || pol.querySelector('[data-pol="menu"]'));

  switch (pantallaActual()) {
    case null:
      // en pausa sin menú (reconectando con el anfitrión) abre el menú, para poder salir
      if (G.estado === 'juego' || G.estado === 'pausa') alternarPausa();
      return true; // jugando, o en el segundo entre morir y el resultado
    case 'pPausa':
      if (visible('#confirmaSalir')) { mostrar('pPausa'); return true; } // solo cierra la pregunta
      return tocar($('btnSeguir'));
    case 'pTutorial':
      mostrar(G.estado === 'pausa' ? 'pPausa' : Co.activo() ? 'pSala' : 'pTitulo');
      return true;
    case 'pApp': return tocar($('btnAppCerrar'));
    case 'pReto': { const b = document.querySelector('#pReto [data-r="menu"]'); return b ? tocar(b) : false; } // el invitado no tiene menú
    case 'pFin': return tocar($(Co.conectado() ? 'btnOtraVez' : 'btnMenuFin')); // con sala abierta vuelve a la sala
    case 'pNombre':
      if ($('btnNombreVolver').hidden) return false; // invitado de la web: no hay a dónde volver
      return tocar($('btnNombreVolver'));
    case 'pSala':
      if (ahora - primerToque < VENTANA_MS) { primerToque = -1e9; return tocar($('btnSalaCancelar')); }
      primerToque = ahora;
      avisoGlobal(t(Co.coop.host ? 'atras.salaAnfitrion' : 'atras.sala'), VENTANA_MS);
      return true;
    case 'pTitulo': {
      const a = $('ajustesTitulo');
      if (a && a.open) { a.open = false; return true; }
      return false;
    }
    default: return false;
  }
}

// ---------------------------------------------------------------- web
let puesta = false;
function enJuego() { return G.estado === 'juego' || G.estado === 'pausa' || G.estado === 'fin' || pantallaActual() === 'pSala'; }
function proteger() {
  if (puesta || !enJuego() || typeof history.pushState !== 'function') return;
  try { history.pushState({ svAtras: 1 }, ''); puesta = true; } catch (e) { /* nada */ }
}

export function iniciarAtras() {
  if (esNativa()) { window.__atras = () => atras(); return; }
  // Chrome ignora las entradas que se agregan sin un toque: por eso se hace dentro de uno.
  for (const ev of ['pointerup', 'click']) document.addEventListener(ev, proteger);
  window.addEventListener('popstate', () => {
    if (!puesta) return;
    puesta = false;
    if (!enJuego()) return;
    atras();
    proteger();
  });
}
