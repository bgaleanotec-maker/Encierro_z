// Modo AR real (WebXR + ARCore en Chrome Android). Punto de entrada para el resto del juego.
//
//   import { arSoportado, iniciarAR } from './xr/index.js';
//   if (await arSoportado()) boton.hidden = false;
//   boton.onclick = async () => {               // debe ser dentro del toque del usuario
//     const ar = await iniciarAR({
//       raizOverlay: document.getElementById('hud'), // opcional: el HUD sigue visible y usable en AR
//       botonDisparo: false,                    // si el juego ya tiene su botón de disparo
//       dano: () => armaActual.dano,            // daño por impacto al cuerpo (cabeza x2,5)
//       hooks: { onDisparo, onKill, onDano, onMision, onOleada, onFase, onFuera, onFin, onSalir },
//     });
//     botonDelJuego.onpointerdown = () => ar.disparar();   // o disparar({ dano })
//     const resumen = await ar.terminado;      // al salir: volver al modo 2D
//   };
//
// three.js (unos 700 kB) se carga solo al entrar en AR.
import { abrirSesionAR, ErrorAR } from './controlador.js';
import { crearCapa } from './capa.js';
import { tx } from './textos.js';

export { ErrorAR, tx };

/** ¿Este navegador puede abrir una sesión 'immersive-ar'? (false en WebView/Capacitor, iPhone y sin HTTPS) */
export async function arSoportado(xr = (typeof navigator !== 'undefined' ? navigator.xr : undefined)) {
  if (!xr || typeof xr.isSessionSupported !== 'function') return false;
  try { return !!(await xr.isSessionSupported('immersive-ar')); } catch (e) { return false; }
}

/** Motivo legible por el que no hay AR (para mostrar al usuario). */
export function motivoSinAR() {
  if (typeof window !== 'undefined' && window.isSecureContext === false) return tx('noSeguro');
  return tx('noSoportado');
}

let precarga = null;
/** Descarga three.js y la vista por adelantado (llamar cuando arSoportado() da true). */
export function precargarAR() {
  if (!precarga) precarga = import('./vista3d.js');
  return precarga;
}

/**
 * Abre el modo AR. Llamar dentro de un toque (activación del usuario): la sesión se pide primero,
 * antes de cargar three.js, para no perder esa activación.
 * opciones: raizOverlay, botonDisparo, marcador, dano, tocarDispara, logica (ver LogicaAR), hooks, xr.
 */
export async function iniciarAR(opciones = {}) {
  const xr = opciones.xr || navigator.xr;
  if (!xr) throw new ErrorAR('no-soportado');
  const doc = document;
  let raiz = opciones.raizOverlay || null;
  let raizPropia = false;
  if (!raiz) {
    raiz = doc.createElement('div');
    raiz.id = 'xrRaiz';
    raiz.style.cssText = 'position:fixed;inset:0;z-index:1000;pointer-events:none';
    doc.body.appendChild(raiz);
    raizPropia = true;
  }
  // Durante la sesión el overlay se dibuja encima de la cámara: fondo transparente y visible.
  const antes = { hidden: raiz.hidden, fondo: raiz.style.background };
  raiz.hidden = false;
  raiz.style.background = 'transparent';
  const ui = crearCapa(raiz, opciones);
  const restaurar = () => {
    if (raizPropia) raiz.remove();
    else { raiz.hidden = antes.hidden; raiz.style.background = antes.fondo; }
  };

  const hooks = Object.assign({}, opciones.hooks);
  const alSalir = hooks.onSalir;
  hooks.onSalir = (r) => { restaurar(); if (alSalir) alSalir(r); };

  try {
    return await abrirSesionAR({
      xr, raiz, ui, hooks,
      logica: opciones.logica,
      dano: opciones.dano,
      tocarDispara: opciones.tocarDispara,
      crearVista: async (session, funciones) => {
        const { crearVista3D } = await precargarAR();
        return crearVista3D(session, funciones, opciones);
      },
    });
  } catch (e) {
    ui.destruir();
    restaurar();
    throw e;
  }
}
