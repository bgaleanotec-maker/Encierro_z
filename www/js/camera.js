// Cámara trasera de fondo. Si no hay permiso o no existe, se usa el fondo de respaldo.
//   pidiendo: el permiso o la apertura está en curso (no empezar la partida todavía).
//   perdida:  la cámara estaba encendida y Android se la quitó al juego (llamada, otra app):
//             se vuelve a pedir al regresar (crecimiento/permisos.js > recuperar).
//
// Salud de la imagen (revisarSalud, cada ~1 s): se copia el video a un lienzo diminuto (32×18) para medir el
// brillo medio y ver si llegan cuadros nuevos. Con poca luz se intenta subir la exposición de la cámara (si el
// celular lo permite) y luz.js aclara la imagen y ofrece la linterna. Si la imagen llega negra o congelada
// 3 s seguidos (pasa en algunos webviews dentro de otras apps), el juego pasa solo a la escena virtual y vuelve
// a la cámara cuando la imagen se recupera: nunca se queda una pantalla negra.
export const camara = { activa: false, intentada: false, error: '', pidiendo: false, perdida: false, stream: null, etiqueta: '' };

export const UMBRAL_OSCURA = 0.08;   // brillo medio 0..1 por debajo del cual "hay poca luz"
export const UMBRAL_NEGRA = 0.025;   // casi negro: rgb ≈ (1,3,2) da 0,009
export const SEG_A_VIRTUAL = 3;      // segundos negros o congelados antes de pasar a la escena virtual
export const REVISION_MS = 1000;

export const salud = {
  luz: -1, avanza: true, oscura: false, negra: false, congelada: false, virtual: false,
  malaT: 0, buenas: 0, revisiones: 0, exposicion: 0, cambios: 0,
};

let alPerder = null;
/** fn() se llama cuando la pista de video termina sin que el juego la haya apagado. */
export function alPerderCamara(fn) { alPerder = typeof fn === 'function' ? fn : null; }

const oyentesSalud = new Set();
/** fn(salud) cuando cambia "oscura", "virtual" o el brillo medido. Devuelve la función para quitarlo. */
export function alCambiarSalud(fn) { oyentesSalud.add(fn); return () => oyentesSalud.delete(fn); }
function avisarSalud() { for (const f of oyentesSalud) { try { f(salud); } catch (e) { console.error(e); } } }

function cuerpo() { try { return globalThis.document && globalThis.document.body; } catch (e) { return null; } }

// ------------------------------------------------------------------ elegir la cámara principal
const NO_PRINCIPAL = /ultra|0[.,]5\s*x|tele|macro|depth|profundidad|infrarr|\bir\b|dual|triple|front|frontal|user|selfie/i;
const TRASERA = /back|rear|environment|trasera|traseira|posterior|facing back/i;
/**
 * De la lista de enumerateDevices elige la cámara trasera principal (no la gran angular, ni la tele, ni la
 * de profundidad). Las etiquetas solo existen después de dar permiso. Devuelve el deviceId o null si no
 * hay datos para decidir (entonces se queda la que eligió el navegador con facingMode).
 */
export function elegirPrincipal(dispositivos) {
  const v = (dispositivos || []).filter((d) => d && d.kind === 'videoinput' && d.label);
  const traseras = v.filter((d) => TRASERA.test(d.label));
  if (!traseras.length) return null;
  const buenas = traseras.filter((d) => !NO_PRINCIPAL.test(d.label));
  const lista = buenas.length ? buenas : traseras;
  // en Android las etiquetas son "camera2 0, facing back": la de número menor es la principal
  const num = (d) => { const m = /camera\d*\s+(\d+)/i.exec(d.label) || /(\d+)\D*$/.exec(d.label); return m ? +m[1] : 99; };
  return lista.slice().sort((a, b) => num(a) - num(b))[0].deviceId || null;
}

// Resolución: se pide 1920×1080; si el celular o el webview no la acepta, 1280×720 y luego lo que haya.
const PEDIDOS = [
  { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
  { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
  { facingMode: 'environment' },
  true,
];
async function abrir(md, video) {
  let ultimoError = null;
  for (const v of video ? [video] : PEDIDOS) {
    try { return await md.getUserMedia({ video: v, audio: false }); } catch (e) {
      ultimoError = e;
      // sin permiso no tiene sentido insistir con otros tamaños
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) break;
    }
  }
  throw ultimoError || new Error('error');
}
function parar(stream) {
  try { for (const p of stream.getTracks()) p.stop(); } catch (e) { /* nada */ }
}
async function principal(md, stream) {
  try {
    if (!md.enumerateDevices) return stream;
    const pista = stream.getVideoTracks()[0];
    const actual = pista && pista.getSettings ? pista.getSettings().deviceId : '';
    const id = elegirPrincipal(await md.enumerateDevices());
    if (!id || id === actual) return stream;
    const otro = await md.getUserMedia({ video: { deviceId: { exact: id }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    parar(stream);
    return otro;
  } catch (e) { return stream; } // si no se pudo cambiar, la que ya estaba abierta sirve
}

export async function iniciarCamara(video) {
  if (camara.activa || camara.intentada) return camara.activa;
  camara.intentada = true;
  camara.pidiendo = true;
  try {
    const md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) throw new Error('sin-api');
    const stream = await principal(md, await abrir(md));
    video.muted = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('muted', '');
    video.srcObject = stream;
    await video.play().catch(() => {});
    camara.activa = true;
    camara.perdida = false;
    camara.error = '';
    camara.stream = stream;
    const b = cuerpo(); if (b) b.classList.add('con-camara');
    const pista = stream.getVideoTracks()[0];
    camara.etiqueta = (pista && pista.label) || '';
    if (pista) pista.addEventListener('ended', () => {
      if (camara.stream !== stream) return; // la apagó el juego (detenerCamara): no es una pérdida
      camara.activa = false;
      camara.intentada = false; // se puede volver a pedir
      camara.perdida = true;
      camara.stream = null;
      pararSalud();
      const c = cuerpo(); if (c) c.classList.remove('con-camara');
      if (alPerder) { try { alPerder(); } catch (e) { console.error(e); } }
    });
    iniciarSalud(video);
  } catch (e) {
    camara.activa = false;
    camara.error = e && e.message === 'sin-api' ? 'sin-api' : (e && e.name) || 'error';
  } finally {
    camara.pidiendo = false;
  }
  return camara.activa;
}

/** Apaga la cámara (al volver al menú: ahorra batería). La próxima partida la vuelve a pedir. */
export function detenerCamara(video) {
  const s = camara.stream;
  if (!camara.activa && !s) return false;
  camara.stream = null;
  pararSalud();
  if (s) {
    const pistas = typeof s.getTracks === 'function' ? s.getTracks() : (typeof s.getVideoTracks === 'function' ? s.getVideoTracks() : []);
    for (const p of pistas) { try { if (p.stop) p.stop(); } catch (e) { /* nada */ } }
  }
  if (video) { try { video.srcObject = null; } catch (e) { /* nada */ } }
  camara.activa = false;
  camara.intentada = false;
  camara.perdida = false;
  const b = cuerpo(); if (b) b.classList.remove('con-camara');
  return true;
}

// Permite reintentar (por ejemplo desde Ajustes).
export function reiniciarIntento() { if (!camara.activa) { camara.intentada = false; camara.error = ''; } }

// ------------------------------------------------------------------ salud de la imagen
let lienzo = null, lctx = null;
/**
 * Muestra del video: { luz: brillo medio 0..1 (-1 si no se pudo leer), firma: número que cambia si cambia
 * la imagen }. Se puede reemplazar en las pruebas con ponerMuestreo().
 */
function muestrearLienzo(video) {
  try {
    if (!video || !(video.videoWidth > 0) || (video.readyState !== undefined && video.readyState < 2)) return { luz: -1, firma: 0 };
    if (!lienzo) {
      lienzo = document.createElement('canvas'); lienzo.width = 32; lienzo.height = 18;
      lctx = lienzo.getContext('2d', { willReadFrequently: true });
    }
    lctx.drawImage(video, 0, 0, 32, 18);
    const d = lctx.getImageData(0, 0, 32, 18).data;
    let s = 0, f = 0;
    for (let i = 0, k = 1; i < d.length; i += 4, k++) {
      const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      s += y; f = (f + y * k) % 1000003;
    }
    return { luz: s / (d.length / 4) / 255, firma: f };
  } catch (e) { return { luz: -1, firma: 0 }; }
}
let muestreo = muestrearLienzo;
/** Solo para pruebas: fn(video) -> { luz, firma }. null vuelve al lienzo real. */
export function ponerMuestreo(fn) { muestreo = typeof fn === 'function' ? fn : muestrearLienzo; }

const prev = { t: -1, firma: NaN, cuadros: -1 };
let cuadrosVideo = 0, rvfcVideo = null;
function contarCuadros(video) {
  if (!video || typeof video.requestVideoFrameCallback !== 'function' || rvfcVideo === video) return;
  rvfcVideo = video;
  const uno = () => { cuadrosVideo++; if (rvfcVideo === video) { try { video.requestVideoFrameCallback(uno); } catch (e) { /* nada */ } } };
  try { video.requestVideoFrameCallback(uno); } catch (e) { rvfcVideo = null; }
}

let reloj = null, videoSalud = null;
function iniciarSalud(video) {
  pararSalud();
  videoSalud = video;
  reiniciarSalud();
  contarCuadros(video);
  if (typeof setInterval === 'function') {
    reloj = setInterval(() => revisarSalud(videoSalud, REVISION_MS / 1000), REVISION_MS);
    if (reloj && typeof reloj.unref === 'function') reloj.unref(); // en Node (pruebas) no mantiene vivo el proceso
  }
}
function pararSalud() {
  if (reloj) { clearInterval(reloj); reloj = null; }
  rvfcVideo = null;
  const habia = salud.virtual || salud.oscura;
  reiniciarSalud();
  if (habia) avisarSalud();
}
/** Vuelve la salud a "todo bien" (nueva cámara o pruebas). */
export function reiniciarSalud() {
  Object.assign(salud, { luz: -1, avanza: true, oscura: false, negra: false, congelada: false, virtual: false, malaT: 0, buenas: 0, revisiones: 0, exposicion: 0 });
  prev.t = -1; prev.firma = NaN; prev.cuadros = -1; expo.intentos = 0; expo.pendiente = false;
}

/**
 * Una revisión (la llama un reloj cada REVISION_MS; las pruebas la llaman a mano). dt: segundos desde la
 * anterior. Devuelve salud.
 */
export function revisarSalud(video, dt) {
  const v = video || videoSalud;
  if (!v) return salud;
  const paso = dt > 0 ? dt : REVISION_MS / 1000;
  const m = muestreo(v) || { luz: -1, firma: 0 };
  const t = +v.currentTime || 0;
  // ¿llegan cuadros? Basta con una de tres señales: contador de cuadros, reloj del video o imagen distinta.
  const avanzaT = prev.t >= 0 && t !== prev.t;
  const avanzaF = !Number.isNaN(prev.firma) && m.luz >= 0 && m.firma !== prev.firma;
  const avanzaC = prev.cuadros >= 0 && cuadrosVideo !== prev.cuadros;
  const primera = prev.t < 0;
  prev.t = t; prev.firma = m.luz >= 0 ? m.firma : NaN; prev.cuadros = rvfcVideo ? cuadrosVideo : -1;
  const antes = salud.oscura + '|' + salud.virtual + '|' + Math.round(salud.luz * 50);
  salud.revisiones++;
  salud.luz = m.luz;
  salud.avanza = primera || avanzaT || avanzaF || avanzaC;
  salud.congelada = !salud.avanza;
  salud.negra = m.luz >= 0 && m.luz < UMBRAL_NEGRA;
  salud.oscura = m.luz >= 0 && m.luz < UMBRAL_OSCURA;
  if (salud.negra || salud.congelada) { salud.malaT += paso; salud.buenas = 0; } else { salud.malaT = 0; salud.buenas++; }
  if (!salud.virtual && salud.malaT >= SEG_A_VIRTUAL - 1e-6) { salud.virtual = true; salud.cambios++; }
  else if (salud.virtual && salud.buenas >= 2) { salud.virtual = false; salud.cambios++; }
  if (salud.oscura && !salud.virtual) mejorarExposicion(v);
  const ahora = salud.oscura + '|' + salud.virtual + '|' + Math.round(salud.luz * 50);
  if (ahora !== antes) avisarSalud();
  return salud;
}

// Con poca luz: pedir a la cámara exposición automática, más compensación y más brillo, si los ofrece.
// Se intenta dos veces como mucho por cámara abierta (cada intento puede reiniciar el enfoque).
const expo = { intentos: 0, pendiente: false };
function mejorarExposicion(video) {
  if (expo.intentos >= 2 || expo.pendiente) return;
  let pista = null;
  try { const s = video.srcObject; pista = s && s.getVideoTracks ? s.getVideoTracks()[0] : null; } catch (e) { pista = null; }
  if (!pista || typeof pista.getCapabilities !== 'function' || typeof pista.applyConstraints !== 'function') return;
  let c = null;
  try { c = pista.getCapabilities() || {}; } catch (e) { return; }
  const k = expo.intentos ? 1 : 0.6;
  const pedir = {};
  if (Array.isArray(c.exposureMode) && c.exposureMode.includes('continuous')) pedir.exposureMode = 'continuous';
  if (c.exposureCompensation && c.exposureCompensation.max > 0) pedir.exposureCompensation = c.exposureCompensation.max * k;
  if (c.brightness && c.brightness.max > c.brightness.min) pedir.brightness = c.brightness.min + (c.brightness.max - c.brightness.min) * (0.5 + 0.5 * k);
  expo.intentos++;
  if (!Object.keys(pedir).length) return;
  expo.pendiente = true;
  Promise.resolve().then(() => pista.applyConstraints({ advanced: [pedir] }))
    .then(() => { salud.exposicion = expo.intentos; })
    .catch(() => { /* el celular no lo acepta: queda el brillo en pantalla de luz.js */ })
    .then(() => { expo.pendiente = false; });
}
