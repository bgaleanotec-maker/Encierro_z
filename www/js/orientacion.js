// Orientación de la pantalla y mano dominante.
//
// Decisión (ver docs/orientacion.md):
// - Por defecto se juega en VERTICAL: el celular de pie, como se sostiene un arma real
//   (la cámara trasera mira al frente y la pantalla al jugador).
// - Ajustes: Orientación (Vertical / Horizontal / Automática) y Mano (Derecha / Izquierda).
// - App Android: el manifiesto deja rotar ("fullUser") y un puente nativo mínimo
//   (OrientacionPlugin.java, sin dependencias) fija la orientación elegida y la recuerda
//   para el próximo arranque.
// - Web: screen.orientation.lock() cuando el navegador lo permite (solo en pantalla
//   completa); si no se puede, el diseño se adapta a lo que muestre el celular y, si no
//   coincide con lo elegido, aparece un aviso pequeño "Gira el celular" que no bloquea.
// - Rotar a mitad de partida no rompe nada: lienzo y focal se recalculan, el HUD se
//   reacomoda con CSS, los toques activos se cancelan y la puntería no salta.
import { G, redimensionar } from './game.js';
import { settings } from './settings.js';
import { alRotarPantalla } from './aim.js';
import { t, onLang } from './i18n.js';

const $ = (id) => document.getElementById(id);
const oyentes = new Set();
let vertPrev = null, wPrev = 0, hPrev = 0, iniciado = false, bloqueoPedido = '';

export function esVertical() { return window.innerHeight >= window.innerWidth; }

// Llama fn() cada vez que la pantalla pasa de vertical a horizontal o al revés.
export function alRotar(fn) { oyentes.add(fn); return () => oyentes.delete(fn); }

function nativo() {
  try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (e) { return false; }
}

// Fija la orientación elegida. Nunca lanza error.
export function bloquear() {
  const modo = settings.orientacion || 'vertical';
  if (nativo()) {
    try {
      const C = window.Capacitor;
      if (typeof C.nativePromise === 'function') C.nativePromise('Orientacion', 'bloquear', { modo }).catch(() => {});
    } catch (e) { /* app vieja sin el puente */ }
    return;
  }
  try {
    const so = typeof screen !== 'undefined' && screen.orientation;
    if (!so) return;
    if (modo === 'auto') { if (typeof so.unlock === 'function') so.unlock(); bloqueoPedido = ''; return; }
    if (typeof so.lock !== 'function') return;
    const destino = modo === 'horizontal' ? 'landscape' : 'portrait';
    bloqueoPedido = destino;
    const p = so.lock(destino);
    if (p && p.catch) p.catch(() => { bloqueoPedido = ''; });
  } catch (e) { bloqueoPedido = ''; }
}

// En la web: pantalla completa + bloqueo, solo dentro de un toque y en celulares.
function pantallaCompletaYBloqueo() {
  if (nativo() || settings.orientacion === 'auto') return;
  const tactil = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (!tactil) return;
  const d = document;
  const fs = d.fullscreenElement || d.webkitFullscreenElement;
  const raiz = d.documentElement;
  const pedir = raiz && (raiz.requestFullscreen || raiz.webkitRequestFullscreen);
  if (fs || !pedir) { bloquear(); return; }
  try {
    const p = pedir.call(raiz, { navigationUI: 'hide' });
    if (p && p.then) p.then(bloquear, () => {});
    else bloquear();
  } catch (e) { /* sin pantalla completa */ }
}

// Clases en <body>: vertical/horizontal (lo que se ve), zurdo, y el aviso de girar.
export function aplicar() {
  const b = document.body;
  if (!b || !b.classList) return;
  const v = esVertical();
  b.classList.toggle('vertical', v);
  b.classList.toggle('horizontal', !v);
  b.classList.toggle('zurdo', settings.mano === 'izq');
  const pide = settings.orientacion;
  const malo = (pide === 'vertical' && !v) || (pide === 'horizontal' && v);
  b.classList.toggle('orientacion-distinta', malo);
  const txt = $('girarTexto');
  if (txt) txt.textContent = malo ? t(pide === 'vertical' ? 'hud.girarVertical' : 'hud.girarHorizontal') : '';
  const av = $('girar');
  if (av && av.classList) {
    av.classList.toggle('a-vertical', pide === 'vertical');
    av.classList.toggle('a-horizontal', pide === 'horizontal');
  }
}

// Cambió la orientación elegida en Ajustes.
export function cambiarOrientacion(modo) {
  settings.orientacion = modo;
  bloquear();
  aplicar();
}
export function cambiarMano(mano) {
  settings.mano = mano;
  aplicar();
  avisar(true);
}

function avisar(forzar) {
  for (const fn of oyentes) { try { fn(forzar); } catch (e) { /* nada */ } }
}

// Revisa el tamaño de la ventana. En algunos Android innerWidth/innerHeight cambian
// unos cuadros después de 'orientationchange', por eso también se revisa con retraso.
function revisar() {
  const w = window.innerWidth, h = window.innerHeight;
  if (w === wPrev && h === hPrev) return;
  wPrev = w; hPrev = h;
  if (G.canvas) redimensionar();
  const v = esVertical();
  aplicar();
  if (vertPrev !== null && v !== vertPrev) {
    alRotarPantalla();
    avisar(false);
  }
  vertPrev = v;
}

function revisarConRetraso() {
  revisar();
  setTimeout(revisar, 60);
  setTimeout(revisar, 250);
  setTimeout(revisar, 700);
}

export function iniciarOrientacion() {
  if (iniciado) return;
  iniciado = true;
  wPrev = window.innerWidth; hPrev = window.innerHeight;
  vertPrev = esVertical();
  aplicar();
  bloquear();
  onLang(aplicar); // repinta el texto del aviso de girar
  window.addEventListener('resize', revisar);
  window.addEventListener('orientationchange', revisarConRetraso);
  try {
    if (typeof screen !== 'undefined' && screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', () => { alRotarPantalla(); revisarConRetraso(); });
    }
  } catch (e) { /* nada */ }
  try { if (window.visualViewport) window.visualViewport.addEventListener('resize', revisar); } catch (e) { /* nada */ }
  document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) bloquear(); revisarConRetraso(); });
  // Red de seguridad: si algún evento no llegó, igual se reacomoda.
  const iv = setInterval(revisar, 500);
  if (iv && iv.unref) iv.unref();
  // Los botones grandes (jugar, empezar, otra vez…) son un toque del usuario: en la web
  // se aprovecha para pedir pantalla completa y bloquear la orientación.
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('.btn.grande');
    if (b) pantallaCompletaYBloqueo();
  }, true);
}

// Para pruebas: forzar una revisión inmediata.
export { revisar as revisarOrientacion };
