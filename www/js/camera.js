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
//
// Una sola petición a la vez: dos llamadas juntas comparten la misma, y si se vuelve al menú mientras el permiso
// está en pantalla, la cámara que llegue tarde se apaga sola. Si la imagen queda congelada (pasa al volver del
// segundo plano en algunos Android, sin que la pista avise), se vuelve a abrir la cámara sin preguntar.
import { rend } from './rendimiento.js';

export const camara = { activa: false, intentada: false, error: '', pidiendo: false, perdida: false, stream: null, etiqueta: '' };

export const UMBRAL_OSCURA = 0.08;   // brillo medio 0..1 por debajo del cual "hay poca luz"
export const UMBRAL_NEGRA = 0.025;   // casi negro: rgb ≈ (1,3,2) da 0,009
export const SEG_A_VIRTUAL = 3;      // segundos negros o congelados antes de pasar a la escena virtual
export const REVISION_MS = 1000;

export const salud = {
  luz: -1, avanza: true, oscura: false, negra: false, congelada: false, virtual: false,
  malaT: 0, buenas: 0, revisiones: 0, exposicion: 0, cambios: 0, reaperturas: 0,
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
// Con "Ahorro de batería" o 2 GB de memoria o menos se empieza en 1280×720. 30 cuadros por segundo bastan y dejan
// a la cámara más tiempo de exposición (menos oscura y menos calor que a 60).
const TAMANOS = [{ width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }, { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }];
function tamanos() {
  let poca = false;
  try { poca = rend.modo === 'ahorro' || navigator.deviceMemory <= 2; } catch (e) { /* nada */ }
  return poca ? TAMANOS.slice(1) : TAMANOS;
}
let idPrincipal = ''; // la trasera principal ya encontrada en esta sesión: las próximas veces se abre directo
async function abrir(md) {
  const pedidos = tamanos().map((t) => Object.assign({ facingMode: { ideal: 'environment' } }, t));
  if (idPrincipal) pedidos.unshift(Object.assign({ deviceId: { exact: idPrincipal } }, tamanos()[0]));
  pedidos.push({ facingMode: 'environment' }, true);
  let ultimoError = null;
  for (const v of pedidos) {
    try { return await md.getUserMedia({ video: v, audio: false }); } catch (e) {
      ultimoError = e;
      // sin permiso no tiene sentido insistir con otros tamaños
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) break;
    }
  }
  throw ultimoError || new Error('error');
}
function parar(stream) {
  try { for (const p of (stream.getTracks ? stream.getTracks() : stream.getVideoTracks())) if (p.stop) p.stop(); } catch (e) { /* nada */ }
}
async function principal(md, stream) {
  let id = null;
  try {
    if (!md.enumerateDevices) return stream;
    const pista = stream.getVideoTracks()[0];
    const actual = pista && pista.getSettings ? pista.getSettings().deviceId : '';
    id = elegirPrincipal(await md.enumerateDevices());
    if (!id || id === actual) { idPrincipal = id || ''; return stream; }
  } catch (e) { return stream; } // sin lista de cámaras: sirve la que ya está abierta
  // Muchos celulares no pueden tener dos cámaras abiertas a la vez (falla la segunda o se cae la primera):
  // primero se apaga la que eligió el navegador y luego se abre la principal.
  parar(stream);
  try {
    const otro = await md.getUserMedia({ video: Object.assign({ deviceId: { exact: id } }, tamanos()[0]), audio: false });
    idPrincipal = id;
    return otro;
  } catch (e) { return abrir(md); }
}

function error(nombre) { const e = new Error(nombre); e.name = nombre; return e; }
/** video.play() a veces no responde (la cámara abrió pero no manda cuadros): no se espera para siempre. */
function reproducir(video, ms) {
  let reloj = 0;
  const p = Promise.resolve().then(() => video.play()).catch(() => {});
  return Promise.race([p, new Promise((r) => { reloj = setTimeout(r, ms); })]).then(() => clearTimeout(reloj));
}

let enCurso = null, turno = 0; // turno: cambia al apagar; lo que llegue de un turno viejo se descarta
export function iniciarCamara(video) {
  if (camara.activa) return Promise.resolve(true);
  if (enCurso) return enCurso;
  if (camara.intentada) return Promise.resolve(false);
  const p = conectar(video, ++turno).then((ok) => { if (enCurso === p) enCurso = null; return ok; });
  if (camara.pidiendo) enCurso = p;
  return p;
}

// Volver al menú con la cámara abriéndose y jugar otra vez: la nueva espera a que la anterior llegue y se apague
// (muchos celulares no pueden tener dos abiertas). Como mucho 5 s, por si el celular nunca responde.
let abriendo = null;
async function conectar(video, mio) {
  camara.intentada = true;
  camara.pidiendo = true;
  let stream = null, soltar = null;
  const previa = abriendo, mia = new Promise((res) => { soltar = res; });
  abriendo = mia;
  const llego = () => { soltar(); if (abriendo === mia) abriendo = null; };
  try {
    const md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) throw new Error('sin-api');
    if (previa) {
      let reloj = 0;
      await Promise.race([previa, new Promise((res) => { reloj = setTimeout(res, 5000); })]);
      clearTimeout(reloj);
      if (mio !== turno) return false;
    }
    stream = await abrir(md);
    if (mio !== turno) { parar(stream); return false; } // volvió al menú con el permiso en pantalla
    stream = await principal(md, stream);
    if (mio !== turno) { parar(stream); return false; }
    llego();
    const pista = stream.getVideoTracks()[0];
    if (!pista || pista.readyState === 'ended') throw error('NotReadableError');
    camara.stream = stream;
    camara.etiqueta = pista.label || '';
    pista.addEventListener('ended', () => {
      if (camara.stream !== stream) return; // la apagó el juego (detenerCamara): no es una pérdida
      const estaba = camara.activa;
      soltarEstado();
      if (estaba) perder(); // si aún se estaba abriendo, lo resuelve conectar()
    });
    video.muted = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('muted', '');
    video.srcObject = stream;
    await reproducir(video, 3000);
    if (mio !== turno) { parar(stream); return false; }
    if (camara.stream !== stream) throw error('NotReadableError');
    camara.activa = true;
    camara.perdida = false;
    camara.error = '';
    const b = cuerpo(); if (b) b.classList.add('con-camara');
    iniciarSalud(video);
  } catch (e) {
    if (mio !== turno) { if (stream) parar(stream); return false; }
    if (stream) parar(stream);
    camara.stream = null;
    camara.activa = false;
    camara.error = e && e.message === 'sin-api' ? 'sin-api' : (e && e.name) || 'error';
  } finally {
    llego();
    if (mio === turno) camara.pidiendo = false;
  }
  return camara.activa;
}

function soltarEstado() {
  camara.stream = null;
  camara.activa = false;
  pararSalud();
  const b = cuerpo(); if (b) b.classList.remove('con-camara');
}
function perder() {
  camara.intentada = false; // se puede volver a pedir
  camara.perdida = true;
  if (alPerder) { try { alPerder(); } catch (e) { console.error(e); } }
}

/** Apaga la cámara (al volver al menú: ahorra batería). La próxima partida la vuelve a pedir. */
export function detenerCamara(video) {
  const s = camara.stream;
  // también si Android ya se la había quitado: si no, el reintento pendiente la prendía en el menú
  if (!camara.activa && !s && !enCurso) { camara.perdida = false; return false; }
  turno++; enCurso = null; // si todavía se estaba pidiendo, lo que llegue se apaga
  soltarEstado();
  if (s) parar(s);
  if (video) { try { video.srcObject = null; } catch (e) { /* nada */ } }
  camara.pidiendo = false;
  camara.intentada = false;
  camara.perdida = false;
  return true;
}

/** Apaga y vuelve a abrir la cámara sin pasar por el menú (imagen congelada). */
export async function reabrir(video) {
  if (!camara.activa || enCurso) return false;
  const s = camara.stream, tries = salud.reaperturas;
  camara.stream = null;
  parar(s);
  pararSalud();
  salud.reaperturas = tries;
  camara.activa = false; camara.intentada = false;
  const ok = await iniciarCamara(video);
  salud.reaperturas = tries;
  if (!ok && camara.error) { const b = cuerpo(); if (b) b.classList.remove('con-camara'); perder(); }
  return ok;
}

// Permite reintentar (por ejemplo desde Ajustes).
export function reiniciarIntento() { if (!camara.activa && !enCurso) { camara.intentada = false; camara.error = ''; } }

// ------------------------------------------------------------------ salud de la imagen
let lienzo = null, lctx = null;
/** Última muestra de la cámara (32 × 18, RGBA), para quien necesite el color de la luz sin volver a leer el video. */
export const muestraColor = { d: null, w: 32, h: 18, n: 0 };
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
    muestraColor.d = d; muestraColor.n++;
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

function enSegundoPlano() { try { return !!globalThis.document.hidden; } catch (e) { return false; } }
let volvio = false;
/** La pantalla volvió a verse: el conteo empieza de cero y el video sigue si Android lo dejó en pausa. */
export function alVolverPantalla() {
  if (!camara.activa) return;
  volvio = !salud.negra;
  prev.t = -1; salud.malaT = 0; salud.buenas = 0;
  if (videoSalud) revisarSalud(videoSalud, 0.01, true);
}
try { document.addEventListener('visibilitychange', () => { if (!enSegundoPlano()) alVolverPantalla(); }); } catch (e) { /* sin documento */ }
let reloj = null, videoSalud = null;
function iniciarSalud(video) {
  pararSalud();
  videoSalud = video;
  reiniciarSalud();
  contarCuadros(video);
  if (typeof setInterval === 'function') {
    let n = 0;
    reloj = setInterval(() => {
      if (enSegundoPlano()) { prev.t = -1; return; } // sin pantalla no llegan cuadros: no es una falla
      // Leer el brillo copia el cuadro de la memoria gráfica y puede dar un tirón: con buena imagen, cada 3 s.
      n++;
      const estable = salud.buenas >= 3 && !salud.oscura && !salud.virtual;
      revisarSalud(videoSalud, REVISION_MS / 1000, estable && n % 3 !== 0);
    }, REVISION_MS);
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
  Object.assign(salud, { luz: -1, avanza: true, oscura: false, negra: false, congelada: false, virtual: false, malaT: 0, buenas: 0, revisiones: 0, exposicion: 0, reaperturas: 0 });
  prev.t = -1; prev.firma = NaN; prev.cuadros = -1; expo.intentos = 0; expo.pendiente = false; expo.subida = false;
}

/**
 * Una revisión (la llama un reloj cada REVISION_MS; las pruebas la llaman a mano). dt: segundos desde la
 * anterior. sinBrillo: no copia la imagen, solo mira si llegan cuadros. Devuelve salud.
 */
export function revisarSalud(video, dt, sinBrillo) {
  const v = video || videoSalud;
  if (!v) return salud;
  const paso = dt > 0 ? dt : REVISION_MS / 1000;
  // Android pausa el video en segundo plano y a veces no lo sigue solo al volver.
  if (v.paused === true && typeof v.play === 'function') { try { Promise.resolve(v.play()).catch(() => {}); } catch (e) { /* nada */ } }
  const m = sinBrillo ? { luz: salud.luz, firma: prev.firma } : muestreo(v) || { luz: -1, firma: 0 };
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
  // para salir de "poca luz" pide un poco más que para entrar: en el borde, el brillo y el aviso no parpadean
  salud.oscura = m.luz >= 0 && m.luz < UMBRAL_OSCURA * (salud.oscura ? 1.4 : 1);
  if (salud.negra || salud.congelada) { salud.malaT += paso; salud.buenas = 0; } else { salud.malaT = 0; salud.buenas++; }
  if (!salud.virtual && salud.malaT >= SEG_A_VIRTUAL - 1e-6) { salud.virtual = true; salud.cambios++; }
  else if (salud.virtual && salud.buenas >= 2) { salud.virtual = false; salud.cambios++; }
  if (salud.oscura && !salud.virtual) mejorarExposicion(v);
  else if (expo.subida && salud.luz > LUZ_DE_SOBRA) normalizarExposicion(v);
  if (salud.buenas >= 10) salud.reaperturas = 0;
  if (salud.buenas >= 2) volvio = false;
  // Tras volver del segundo plano la imagen llega negra aunque antes se veía: se abre de nuevo una vez.
  if (volvio && salud.negra && camara.activa && salud.malaT >= 5) { volvio = false; salud.reaperturas++; reabrir(v); return salud; }
  // Congelada y sin aviso de la pista: se abre de nuevo (a los 5 s y, si sigue igual, a los 15 s).
  if (salud.congelada && camara.activa && salud.malaT >= (salud.reaperturas ? 15 : 5) && salud.reaperturas < 2) { salud.reaperturas++; reabrir(v); return salud; }
  const ahora = salud.oscura + '|' + salud.virtual + '|' + Math.round(salud.luz * 50);
  if (ahora !== antes) avisarSalud();
  return salud;
}

// Con poca luz: pedir a la cámara exposición automática, más compensación y más brillo, si los ofrece.
// Cada applyConstraints reemplaza lo pedido antes: si el zoom, la linterna y la exposición van por separado, una borra a
// la otra. Aquí se suman y se piden juntas.
let pedido = { pista: null, todo: {} };
/** Suma ajustes (torch, zoom, exposición...) a los que ya tiene la pista y los pide. Devuelve la promesa de applyConstraints. */
export function ajustarPista(pista, algo) {
  if (pedido.pista !== pista) pedido = { pista, todo: {} };
  const junto = Object.assign({}, pedido.todo, algo), mio = pedido;
  return Promise.resolve().then(() => pista.applyConstraints({ advanced: [junto] })).then((r) => { Object.assign(mio.todo, algo); return r; });
}

// Zoom de la cámara para la mira (mira.js). max: aumentos que ofrece esta cámara (1 = no tiene). puesto: el que ya se ve.
export const zoomCamara = { max: 1, puesto: 1, quiere: 1, ms: 0, fallos: 0, cambios: 0 };
let zc = { pista: null, base: 1, tope: 1, ocupado: false };
function pistaZoom() {
  const p = camara.stream && camara.stream.getVideoTracks ? camara.stream.getVideoTracks()[0] : null;
  if (p !== zc.pista) { zc = { pista: p, base: 1, tope: 1, ocupado: false }; Object.assign(zoomCamara, { max: 1, puesto: 1, quiere: 1, fallos: 0 }); }
  if (p && zc.tope === 1 && zoomCamara.fallos < 2 && typeof p.getCapabilities === 'function') { // las capacidades llegan un momento después
    try { const c = p.getCapabilities().zoom, s = p.getSettings ? p.getSettings().zoom : 0; if (c && c.max > c.min) { zc.base = s > 0 ? s : Math.max(1, c.min); zc.tope = c.max; zoomCamara.max = c.max / zc.base; } } catch (e) { /* sin zoom */ }
  }
  return p;
}
/** Pide k aumentos sobre la imagen normal. La imagen cambia cuando la cámara responde: zoomCamara.puesto lo dice. */
export async function pedirZoom(k) {
  const p = pistaZoom(); zoomCamara.quiere = p && zoomCamara.max > 1 ? Math.min(zoomCamara.max, Math.max(1, k)) : 1;
  if (!p || zc.ocupado || zoomCamara.max <= 1) return;
  const mio = zc; mio.ocupado = true;
  while (mio === zc && Math.abs(zoomCamara.quiere - zoomCamara.puesto) > 0.01) {
    const q = zoomCamara.quiere, t0 = performance.now();
    try { await ajustarPista(p, { zoom: q * mio.base }); await cuadroNuevo(); } catch (e) { if (mio === zc) { zoomCamara.max = 1; zoomCamara.quiere = 1; zoomCamara.fallos = 9; if (q > 1) zoomCamara.puesto = 1; } break; }
    if (mio !== zc) break;
    zoomCamara.puesto = q; zoomCamara.cambios++; zoomCamara.ms += (performance.now() - t0 - zoomCamara.ms) * (zoomCamara.cambios > 1 ? 0.4 : 1);
  }
  mio.ocupado = false;
}
/** ¿Tiene zoom esta cámara? Lo mira sin pedir nada. */
export function revisarZoom() { pistaZoom(); return zoomCamara.max; }
// La cámara ya aceptó, pero en pantalla sigue un cuadro viejo: se espera al siguiente.
function cuadroNuevo() {
  const v = typeof document !== 'undefined' && document.getElementById('cam');
  return new Promise((res) => { const r = setTimeout(res, 120); if (v && v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => { clearTimeout(r); res(); }); });
}

// Se intenta dos veces como mucho por cámara abierta (cada intento puede reiniciar el enfoque).
const expo = { intentos: 0, pendiente: false, subida: false };
const EV_MAX = 2;            // más compensación solo agrega ruido
const LUZ_DE_SOBRA = 0.6;    // ya hay luz: la exposición extra dejaría la imagen quemada
/** Volvió la luz: se quita la exposición extra (si no, la imagen queda blanca). */
function normalizarExposicion(video) {
  if (expo.pendiente) return;
  let pista = null, c = null;
  try { pista = video.srcObject.getVideoTracks()[0]; c = pista.getCapabilities() || {}; } catch (e) { return; }
  const pedir = {};
  if (c.exposureCompensation) pedir.exposureCompensation = 0;
  if (c.brightness && c.brightness.max > c.brightness.min) pedir.brightness = (c.brightness.min + c.brightness.max) / 2;
  expo.subida = false; expo.intentos = 0; expo.pendiente = true;
  ajustarPista(pista, pedir).catch(() => {}).then(() => { expo.pendiente = false; salud.exposicion = 0; });
}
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
  if (c.exposureCompensation && c.exposureCompensation.max > 0) pedir.exposureCompensation = Math.min(EV_MAX, c.exposureCompensation.max) * k;
  if (c.brightness && c.brightness.max > c.brightness.min) pedir.brightness = c.brightness.min + (c.brightness.max - c.brightness.min) * (0.5 + 0.5 * k);
  expo.intentos++;
  if (!Object.keys(pedir).length) return;
  expo.pendiente = true;
  ajustarPista(pista, pedir)
    .then(() => { salud.exposicion = expo.intentos; expo.subida = true; })
    .catch(() => { /* el celular no lo acepta: queda el brillo en pantalla de luz.js */ })
    .then(() => { expo.pendiente = false; });
}
