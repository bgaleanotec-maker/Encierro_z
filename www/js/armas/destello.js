// Destellos de luz: el fogonazo que ilumina la pantalla y el flash (LED) del celular.
//
// Seguridad: nunca más de 3 destellos grandes por segundo entre pantalla, LED y explosiones (WCAG 2.3.1,
// por fotosensibilidad). El arma automática dispara más rápido que eso, así que los tiros de en
// medio solo muestran la llama pequeña del cañón.
//
// LED: la única vía web es la restricción "torch" de la misma pista de video que usa el juego
// (camera.js), y solo si el celular la ofrece. Con la cámara abierta ninguna otra parte de la app
// puede prender el LED. Se envía "torch" sola: Chrome no la acepta mezclada con el tamaño del video.
// En modo AR (WebXR) no hay forma de prender el LED: ahí queda la luz de la pantalla.
import { settings, guardar } from '../settings.js';
import { enMinimo } from '../rendimiento.js';
import { ajustarPista } from '../camera.js';

export const MAX_POR_SEGUNDO = 3;
const SEPARACION = 340;      // ms: con esto nunca caben 4 en un segundo
const PULSO = 70;            // ms prendido; menos no alcanza a verse en muchos celulares
const LENTO = 220;           // ms: si el celular tarda más, el LED llega tarde y no se usa al disparar
const BATERIA_MIN = 0.2;

let reloj = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
/** Solo para pruebas. */
export function ponerReloj(f) { reloj = f; reiniciar(); }

// ------------------------------------------------------------------ ajustes
// Hasta que la persona responda el aviso de luces, no se usa el LED y los destellos son suaves.
export function avisoPendiente() { return settings.avisoLuz !== true; }
export function responderAviso(conDestellos) {
  settings.avisoLuz = true;
  settings.destellos = !!conDestellos;
  settings.flash = !!conDestellos;
  guardar();
  if (!conDestellos) apagar();
}
export function destellosFuertes() { return !avisoPendiente() && settings.destellos !== false; }
/**
 * Cuánto alumbra un tubo que falla en el segundo t (0 a 1). Sin destellos no parpadea; con ellos cambia como mucho una vez
 * cada 0,36 s y nunca baja de 0,6: menos de 3 cambios de luz por segundo (WCAG 2.3.1). Antes llegaba a 6 por segundo aunque
 * la persona hubiera pedido «Jugar sin destellos».
 */
const PASO_TUBO = 0.36;
export function parpadeo(t, cada) {
  if (!destellosFuertes()) return 1;
  const az = (x) => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); };
  const b = Math.floor(t / PASO_TUBO); // todo cambia en los mismos bordes: si no, dos cambios podían caer juntos
  return az(Math.floor(b * PASO_TUBO * (cada || 0.5))) > 0.55 && az(b + 0.5) > 0.5 ? 0.6 : 1;
}
export function flashPermitido() { return !avisoPendiente() && settings.flash !== false && !bateria.baja && !enXR && !enMinimo(); }

// Durante una sesión WebXR (modo AR) la cámara la maneja el navegador: no hay LED, solo la luz en pantalla.
let enXR = false;
export function marcarXR(v) { enXR = !!v; if (enXR) apagar(); }

// ------------------------------------------------------------------ límite de 3 por segundo
let ultimo = -1e9, mayor = -1e9, mayor0 = -1e9; // mayor, mayor0: las dos últimas explosiones
const previos = new Float64Array(MAX_POR_SEGUNDO).fill(-1e9); // los últimos tres, del más viejo al más nuevo
const cuenta = (t) => { ultimo = t; previos.copyWithin(0, 1); previos[MAX_POR_SEGUNDO - 1] = t; };
/** Pide permiso para un destello grande. true = se puede; cuenta para el límite. */
export function pedirDestello() {
  const t = reloj();
  if (t - ultimo < SEPARACION || t - previos[0] < 1000) return false;
  cuenta(t);
  return true;
}
/**
 * La luz de una explosión: no espera la separación entre tiros y manda sobre ellos. Devuelve cuántos ms falta para prenderla: 0 casi
 * siempre; si acaban de salir tres fogonazos, hasta un tercio de segundo, y ese turno le queda apartado. -1 = no cabe (varias explosiones
 * seguidas; de ellas solo caben dos por segundo): solo un resplandor leve. Así nunca son más de tres por segundo. Dos avisos de la misma explosión cuentan una vez.
 */
export function destelloMayor() {
  const t = reloj();
  if (t - mayor < 60) return Math.max(0, mayor - t);
  if (t - mayor0 < 1000) return -1;
  if (t - ultimo < 60) { mayor0 = mayor; mayor = t; return 0; } // el fogonazo que la causó: se funden en un solo destello
  const espera = Math.max(0, previos[0] + 1000 - t);
  if (espera > SEPARACION) return -1;
  mayor0 = mayor; mayor = t + espera; cuenta(mayor);
  return espera;
}

// ------------------------------------------------------------------ luz del disparo en pantalla
let luzT = -1e9, luzV = 0;
/**
 * Cuánto ilumina ahora el último fogonazo (0..1). Lo usa el arma y también el escenario
 * Apagón, para que el tiro deje ver el cuarto un instante.
 */
export function luzDisparo() {
  const k = 1 - (reloj() - luzT) / 110;
  return k <= 0 ? 0 : luzV * Math.min(1, k * 1.4);
}

let sinLed = false;
/** En Guerra el LED no se usa: los jugadores se apuntan a la cara. Lo pone el modo de juego. */
export function bloquearLed(v) { sinLed = !!v; if (sinLed) apagar(); }

/** Un disparo. fuerza 0..1; silenciada = casi sin luz. Devuelve true si hubo destello grande. */
export function destelloDisparo(fuerza, silenciada) {
  if (silenciada) return false;
  if (!pedirDestello()) return false;
  luzT = reloj();
  luzV = Math.min(1, fuerza) * (destellosFuertes() ? 1 : 0.25);
  if (!sinLed && !linternaFija) pulso(PULSO);
  return true;
}

// ------------------------------------------------------------------ batería
const bateria = { pedida: false, baja: false };
function revisarBateria() {
  if (bateria.pedida || typeof navigator === 'undefined' || typeof navigator.getBattery !== 'function') return;
  bateria.pedida = true;
  try {
    navigator.getBattery().then((b) => {
      const ver = () => {
        bateria.baja = !b.charging && b.level <= BATERIA_MIN;
        if (bateria.baja) apagar();
      };
      ver();
      b.addEventListener('levelchange', ver);
      b.addEventListener('chargingchange', ver);
    }).catch(() => {});
  } catch (e) { /* sin dato de batería: se usa con normalidad */ }
}

// ------------------------------------------------------------------ LED
const led = { pista: null, sirve: false, quiere: false, tiene: false, ocupado: false, fallos: 0, retraso: 0, medidas: 0, apagaEn: 0 };
let linternaFija = false;

function pistaCamara() {
  if (typeof document === 'undefined') return null;
  const v = document.getElementById('cam');
  const s = v && v.srcObject;
  const p = s && s.getVideoTracks ? s.getVideoTracks()[0] : null;
  return p && p.readyState !== 'ended' ? p : null;
}

function buscarLed() {
  const p = pistaCamara();
  if (p !== led.pista) {
    led.pista = p; led.sirve = false; led.tiene = false; led.quiere = false; led.fallos = 0; led.retraso = 0; led.medidas = 0;
  }
  // las capacidades aparecen un momento después de abrir la cámara: se mira hasta que estén
  if (p && !led.sirve && led.fallos < 3) {
    try { const c = p.getCapabilities ? p.getCapabilities() : null; led.sirve = !!(c && c.torch); } catch (e) { led.sirve = false; }
  }
  return !!p && led.sirve && led.fallos < 3;
}

/** 'no' (el celular o el navegador no lo ofrece) | 'lento' (solo linterna) | 'si' */
export function estadoLed() {
  if (!buscarLed()) return 'no';
  return led.medidas >= 2 && led.retraso > LENTO ? 'lento' : 'si';
}
/** Milisegundos que tarda el celular en aceptar la orden (0 = aún sin medir). */
export function retrasoLed() { return Math.round(led.retraso); }

// Una orden a la vez: si llegan más mientras la cámara responde, solo importa la última.
async function mandar() {
  if (led.ocupado) return;
  led.ocupado = true;
  try {
    while (led.pista && led.quiere !== led.tiene) {
      const pista = led.pista, v = led.quiere, t0 = reloj();
      await ajustarPista(pista, { torch: v });
      if (pista !== led.pista) continue;
      const ms = reloj() - t0;
      led.retraso = led.medidas ? led.retraso + (ms - led.retraso) * 0.4 : ms;
      led.medidas++;
      led.tiene = v; led.fallos = 0;
      if (v && led.apagaEn) { const espera = led.apagaEn; led.apagaEn = 0; setTimeout(() => { led.quiere = linternaFija; mandar(); }, espera); }
    }
  } catch (e) {
    led.fallos++; led.quiere = false;
    if (led.fallos >= 3) led.sirve = false;
    // si quedó prendido y no respondió, un intento más de apagarlo
    else if (led.tiene) setTimeout(mandar, 200);
  } finally { led.ocupado = false; }
}

function pulso(ms) {
  if (!flashPermitido() || led.ocupado || led.quiere) return;
  if (estadoLed() !== 'si') return;
  revisarBateria();
  led.apagaEn = ms; led.quiere = true;
  mandar();
}

/**
 * Linterna fija (escenario Apagón, o el botón "Usar linterna" cuando hay poca luz). Se puede llamar en cada
 * cuadro; solo actúa si cambia. manual = la pidió la persona: no depende del aviso ni del interruptor de
 * flash al disparar, pero sí de la batería, de WebXR y de Guerra.
 */
let pedidaManual = false;
export function linternaManual(v) { pedidaManual = !!v; linterna(pedidaManual); return linternaDisponible(); }
export function linternaDisponible() { return buscarLed() && !sinLed && !enXR; }
export function linterna(encendida) {
  const permitida = pedidaManual ? !bateria.baja && !enXR : flashPermitido();
  const v = (!!encendida || pedidaManual) && !sinLed && permitida;
  if (v === linternaFija && (!v || led.quiere)) return;
  if (v && !buscarLed()) return;
  if (v) revisarBateria();
  linternaFija = v; led.quiere = v; led.apagaEn = 0;
  if (led.pista) mandar();
}
export function linternaPrendida() { return linternaFija && led.tiene; }

/** Apaga todo ya (pausa, salir, pantalla apagada, batería baja). */
export function apagar() {
  pedidaManual = false; linternaFija = false; led.quiere = false; led.apagaEn = 0; luzV = 0;
  if (led.pista && led.tiene) mandar();
}

function reiniciar() { enXR = false; pedidaManual = false; ultimo = mayor = -1e9; previos.fill(-1e9); luzT = -1e9; luzV = 0; linternaFija = false; sinLed = false; bateria.pedida = false; bateria.baja = false; led.pista = null; led.fallos = 0; led.ocupado = false; }

if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('visibilitychange', () => { if (document.hidden) apagar(); });
}
