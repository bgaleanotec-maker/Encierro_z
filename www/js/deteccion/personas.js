// Detección de personas en el celular (opcional, solo en "Guerra en el mismo cuarto").
// Para qué: (a) marcar a la persona que tienes en la mira (ayuda de puntería) y (b) cuando está activa,
// un disparo solo cuenta si hay una persona bajo la mira. Nunca identifica a nadie, nunca guarda imágenes
// y nada sale del celular: cada cuadro se reduce a 320 px, se analiza y se descarta.
//
// Motor: MediaPipe Tasks Vision (Apache-2.0) + EfficientDet-Lite0 int8 (Apache-2.0), en un Web Worker.
// Los archivos (~19 MB en disco, ~7,3 MB comprimidos al descargar) NO vienen en el repositorio ni en el APK:
// `node scripts/deteccion.mjs` los baja a www/vendor/deteccion/ (verificados con SHA-256). Si no están,
// disponible() da false y el juego sigue con la validación por posiciones (sin detección).
//
//   import * as Det from './deteccion/personas.js';
//   if (await Det.disponible()) await Det.activar({ video });   // carga perezosa (solo en Guerra-cuarto)
//   Det.personaEnMira(cx, cy, W, H)  -> caja en pantalla bajo la mira o null
//   Det.cajasPantalla(W, H)          -> [{x0, y0, x1, y1, score}]
//   Det.desactivar()
//
// Pruebas: ponerFabrica(() => ({ detectar(imagen, ms) -> [{x, y, w, h, score}] (px de la imagen) })) evita
// el worker y el modelo (detector simulado).

export const BASE = 'vendor/deteccion/';
export const ARCHIVO_MODELO = 'efficientdet_lite0.tflite';
const LADO = 320;          // px del lado largo del cuadro que se analiza
const CADA_MS = 200;       // 5 análisis por segundo como máximo
const VIGENCIA_MS = 500;   // una caja más vieja que esto no cuenta
const UMBRAL = 0.45;

export const det = {
  estado: 'apagado', // 'apagado' | 'cargando' | 'listo' | 'error'
  error: '',
  cajas: [],         // [{x, y, w, h, score}] en px de la imagen analizada
  imgW: 0, imgH: 0,  // tamaño de la imagen analizada
  vidW: 0, vidH: 0,  // tamaño del video original
  t: 0,              // ms (performance.now) del último resultado
  ms: 0,             // duración de la última inferencia (ms)
  msProm: 0,         // promedio móvil
  n: 0,
};

let fabrica = null;     // pruebas
let motor = null;       // { detectar(imagen, ms) -> Promise<cajas> }, { cerrar() }
let video = null;
let timer = 0;
let ocupado = false;

/** Inyecta un detector (pruebas). null vuelve al real. */
export function ponerFabrica(f) { fabrica = f; }

/** ¿Están los archivos del modelo? (sin descargarlo: pide solo los encabezados) */
export async function disponible(base) {
  if (fabrica) return true;
  if (typeof fetch !== 'function' || typeof Worker === 'undefined' || typeof createImageBitmap !== 'function') return false;
  try {
    const r = await fetch((base || BASE) + ARCHIVO_MODELO, { method: 'HEAD', cache: 'no-store' });
    return r.ok;
  } catch (e) { return false; }
}

export function activo() { return det.estado === 'listo'; }
/** ¿Hay un análisis reciente (con o sin personas)? Si la cámara no entrega cuadros (p. ej. en WebXR), no. */
export function fresco(ms) { return det.estado === 'listo' && det.t > 0 && performance.now() - det.t < (ms || 1000); }

/** Carga el detector (perezoso) y empieza a analizar el video. */
export async function activar(o) {
  const op = o || {};
  if (det.estado === 'listo' || det.estado === 'cargando') { video = op.video || video; return det.estado === 'listo'; }
  video = op.video || null;
  det.estado = 'cargando'; det.error = '';
  try {
    if (fabrica) {
      const m = fabrica();
      motor = { detectar: async (img, ms) => m.detectar(img, ms), cerrar() { if (m.cerrar) m.cerrar(); } };
    } else {
      motor = await motorWorker(op.base || BASE);
    }
    det.estado = 'listo';
    clearInterval(timer);
    if (video && !op.sinBucle) timer = setInterval(tick, CADA_MS);
    return true;
  } catch (e) {
    det.estado = 'error'; det.error = String(e && e.message || e);
    motor = null;
    return false;
  }
}

export function desactivar() {
  clearInterval(timer); timer = 0;
  if (motor && motor.cerrar) { try { motor.cerrar(); } catch (e) { /* nada */ } }
  motor = null; video = null; ocupado = false;
  det.estado = 'apagado'; det.cajas = []; det.t = 0;
}

async function tick() {
  if (ocupado || !motor || !video) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const vw = video.videoWidth | 0, vh = video.videoHeight | 0;
  if (!vw || !vh) return;
  ocupado = true;
  const k = LADO / Math.max(vw, vh);
  const w = Math.max(1, Math.round(vw * k)), h = Math.max(1, Math.round(vh * k));
  let bmp = null;
  try {
    bmp = await createImageBitmap(video, { resizeWidth: w, resizeHeight: h, resizeQuality: 'low' });
    await analizar(bmp, w, h, vw, vh);
  } catch (e) { /* cuadro perdido: sigue */ }
  finally {
    if (bmp && bmp.close) { try { bmp.close(); } catch (e) { /* ya transferido */ } }
    ocupado = false;
  }
}

/** Analiza una imagen (ImageBitmap, canvas o lo que acepte el motor). Exportado para pruebas. */
export async function analizar(imagen, w, h, vw, vh) {
  if (!motor) return [];
  const t0 = performance.now();
  const r = await motor.detectar(imagen, t0);
  const ms = performance.now() - t0;
  det.ms = ms; det.n++;
  det.msProm = det.n === 1 ? ms : det.msProm * 0.9 + ms * 0.1;
  det.cajas = (r || []).filter((c) => c && (c.score == null || c.score >= UMBRAL)).slice(0, 6);
  det.imgW = w; det.imgH = h; det.vidW = vw || w; det.vidH = vh || h;
  det.t = performance.now();
  return det.cajas;
}

/**
 * Cajas en coordenadas de pantalla. El video se muestra con object-fit: cover (lleno, recortado al centro):
 * escala = max(W/vw, H/vh) y se centra.
 */
export function cajasPantalla(W, H) {
  if (!det.cajas.length || !det.imgW || performance.now() - det.t > VIGENCIA_MS) return [];
  const kImg = det.vidW / det.imgW;                         // px de la imagen -> px del video
  const s = Math.max(W / det.vidW, H / det.vidH);           // video -> pantalla
  const ox = (W - det.vidW * s) / 2, oy = (H - det.vidH * s) / 2;
  return det.cajas.map((c) => ({
    x0: ox + c.x * kImg * s, y0: oy + c.y * kImg * s,
    x1: ox + (c.x + c.w) * kImg * s, y1: oy + (c.y + c.h) * kImg * s, score: c.score == null ? 1 : c.score,
  }));
}

/** Caja de persona bajo el punto (cx, cy) de la pantalla (con un margen del 12 %), la más cercana al centro. */
export function personaEnMira(cx, cy, W, H, margen) {
  const m = margen == null ? 0.12 : margen;
  let mejor = null, md = Infinity;
  for (const c of cajasPantalla(W, H)) {
    const mx = (c.x1 - c.x0) * m, my = (c.y1 - c.y0) * m;
    if (cx < c.x0 - mx || cx > c.x1 + mx || cy < c.y0 - my || cy > c.y1 + my) continue;
    const dd = Math.hypot(cx - (c.x0 + c.x1) / 2, cy - (c.y0 + c.y1) / 2);
    if (dd < md) { md = dd; mejor = c; }
  }
  return mejor;
}

// ------------------------------------------------------------ motor real (Web Worker + MediaPipe)
function motorWorker(base) {
  return new Promise((resolve, reject) => {
    let w;
    // worker clásico: MediaPipe carga su .js de wasm con importScripts (en un worker de módulo falla)
    try { w = new Worker(new URL('./trabajador.js', import.meta.url)); } catch (e) { reject(e); return; }
    let n = 0;
    const pend = new Map();
    const fin = setTimeout(() => { try { w.terminate(); } catch (e) { /* nada */ } reject(new Error('tiempo')); }, 30000);
    w.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.listo) { clearTimeout(fin); resolve(api); return; }
      if (m.error && !m.id) { clearTimeout(fin); try { w.terminate(); } catch (e) { /* nada */ } reject(new Error(m.error)); return; }
      const f = pend.get(m.id);
      if (f) { pend.delete(m.id); f(m.cajas || []); }
    };
    w.onerror = (e) => { clearTimeout(fin); reject(new Error(e && e.message || 'worker')); };
    const abs = new URL(base, typeof location !== 'undefined' ? location.href : import.meta.url).href;
    w.postMessage({ cmd: 'cargar', base: abs, umbral: UMBRAL });
    const api = {
      detectar(img, ms) {
        return new Promise((res) => {
          const id = ++n;
          pend.set(id, res);
          try { w.postMessage({ cmd: 'detectar', id, img, ms }, img && img.close ? [img] : []); } catch (e) { pend.delete(id); res([]); }
          setTimeout(() => { if (pend.has(id)) { pend.delete(id); res([]); } }, 1500);
        });
      },
      cerrar() { try { w.terminate(); } catch (e) { /* nada */ } },
    };
  });
}
