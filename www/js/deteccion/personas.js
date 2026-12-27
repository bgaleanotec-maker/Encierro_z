// Detección de personas en el celular: con ella "Guerra en el mismo cuarto" sabe dónde está el rival de verdad.
// Un disparo cuenta si la mira está sobre una persona de la imagen. Nunca identifica a nadie, nunca guarda imágenes
// y nada sale del celular: cada cuadro se reduce a 320 px, se analiza y se descarta.
//
// Motor: MediaPipe Tasks Vision (Apache-2.0) + EfficientDet-Lite0 int8 (Apache-2.0), en un Web Worker y en CPU.
// Los archivos (~14,5 MB en disco, ~6,4 MB comprimidos al descargar) están en www/vendor/deteccion/ (los renueva
// `node scripts/deteccion.mjs`, verificados con SHA-256) y solo se bajan al entrar a una sala de Mismo cuarto.
//
//   import * as Det from './deteccion/personas.js';
//   Det.precargar()                             // en la sala: los deja en la caché del navegador
//   if (await Det.disponible()) await Det.activar({ video, pose });
//   Det.cajasPantalla(W, H)          -> [{x0, y0, x1, y1, score}] de la última imagen
//   Det.desactivar()
// pose(): hacia dónde miraba el celular; se toma al capturar la imagen y queda en det.pose con sus cajas.
//
// Pruebas: ponerFabrica(() => ({ detectar(imagen, ms) -> [{x, y, w, h, score}] (px de la imagen) })) evita
// el worker y el modelo (detector simulado).

export const BASE = 'vendor/deteccion/';
export const ARCHIVO_MODELO = 'efficientdet_lite0.tflite';
const LADO = 320;          // px del lado largo del cuadro que se analiza
const CADA_MS = 125;       // 8 análisis por segundo como máximo
const RESPIRO = 1.6;       // un celular lento descansa entre uno y otro: cada 1,6 veces lo que tarda
const VIGENCIA_MS = 700;   // una caja más vieja que esto no cuenta (más, si el celular es lento)
const UMBRAL = 0.4;
const ESPERA_MS = 90000;   // lo que puede tardar en bajar y arrancar con datos móviles
// lo que se baja, con su tamaño sin comprimir (para el porcentaje)
const ARCHIVOS = [['vision_bundle.mjs', 137735], ['vision_wasm_internal.js', 204284], ['efficientdet_lite0.tflite', 4602795], ['vision_wasm_internal.wasm', 9574032]];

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
  ciclo: CADA_MS,    // ms entre un resultado y otro (promedio)
  tImg: 0,           // ms en que se capturó esa imagen (el resultado llega después)
  pose: null,        // lo que devolvió pose() al capturar la imagen de estas cajas
  fallos: 0,         // análisis seguidos que fallaron
  bajado: 0,         // 0..1 de la descarga
};

let turno = 0;           // cambia al apagar: lo que termine de cargar después se descarta
let fabrica = null;     // pruebas
let motor = null;       // { detectar(imagen, ms) -> Promise<cajas> }, { cerrar() }
let video = null;
let timer = 0;
let ocupado = false, ultTick = 0, leerPose = null, bajando = null;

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

/** Baja los archivos a la caché del navegador, para que al empezar ya estén. det.bajado dice cuánto va. */
export function precargar(base) {
  if (fabrica) { det.bajado = 1; return Promise.resolve(true); }
  if (bajando) return bajando;
  if (typeof fetch !== 'function' || typeof Worker === 'undefined') return Promise.resolve(false);
  const total = ARCHIVOS.reduce((a, x) => a + x[1], 0);
  let van = 0;
  const p = (async () => {
    try {
      for (const [n, tam] of ARCHIVOS) {
        const r = await fetch((base || BASE) + n);
        if (!r.ok) throw new Error(n);
        const antes = van;
        if (r.body && r.body.getReader) {
          const l = r.body.getReader();
          for (;;) { const x = await l.read(); if (x.done) break; van += x.value.length; det.bajado = Math.min(0.99, van / total); }
        } else await r.arrayBuffer();
        van = antes + tam; det.bajado = Math.min(0.99, van / total);
      }
      det.bajado = 1;
      return true;
    } catch (e) { bajando = null; return false; } // se vuelve a intentar la próxima vez
  })();
  bajando = p;
  return p;
}

export function activo() { return det.estado === 'listo'; }
/** ¿Hay un análisis reciente (con o sin personas)? Si la cámara no entrega cuadros (p. ej. en WebXR), no. */
export function fresco(ms) { return det.estado === 'listo' && det.t > 0 && performance.now() - det.t < (ms || 1000); }

/** Carga el detector (perezoso) y empieza a analizar el video. */
export async function activar(o) {
  const op = o || {};
  if (op.pose) leerPose = op.pose;
  if (det.estado === 'listo' || det.estado === 'cargando') { video = op.video || video; return det.estado === 'listo'; }
  video = op.video || null;
  det.estado = 'cargando'; det.error = ''; det.fallos = 0;
  const mio = ++turno;
  try {
    let nuevo;
    if (fabrica) {
      const m = fabrica();
      nuevo = { detectar: async (img, ms) => m.detectar(img, ms), cerrar() { if (m.cerrar) m.cerrar(); } };
    } else {
      await precargar(op.base);
      if (mio !== turno) return false;
      nuevo = await motorWorker(op.base || BASE);
    }
    if (mio !== turno) { nuevo.cerrar(); return false; } // se apagó mientras cargaba
    motor = nuevo;
    det.estado = 'listo';
    clearInterval(timer);
    if (video && !op.sinBucle) timer = setInterval(tick, 30);
    return true;
  } catch (e) {
    if (mio !== turno) return false;
    det.estado = 'error'; det.error = String(e && e.message || e);
    motor = null;
    return false;
  }
}

function apagarMotor() {
  clearInterval(timer); timer = 0;
  if (motor && motor.cerrar) { try { motor.cerrar(); } catch (e) { /* nada */ } }
  motor = null; det.cajas = []; det.t = 0;
}

export function desactivar() {
  turno++;
  apagarMotor();
  video = null; ocupado = false; leerPose = null; ultTick = 0;
  det.estado = 'apagado'; det.pose = null; det.msProm = 0; det.n = 0; det.ciclo = CADA_MS;
}

async function tick() {
  if (ocupado || !motor || !video) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const vw = video.videoWidth | 0, vh = video.videoHeight | 0;
  if (!vw || !vh) return;
  const ahora = performance.now();
  if (ahora - ultTick < Math.max(CADA_MS, det.msProm * RESPIRO) - 8) return;
  ultTick = ahora;
  ocupado = true;
  const mio = turno, pose = leerPose ? leerPose() : null, tImg = ahora;
  // solo lo que se ve en pantalla (object-fit: cover recorta): más detalle y nadie que el jugador no vea
  const W = typeof innerWidth === 'number' && innerWidth > 0 ? innerWidth : vw, H = typeof innerHeight === 'number' && innerHeight > 0 ? innerHeight : vh;
  const e = Math.max(W / vw, H / vh), sw = Math.min(vw, Math.round(W / e)), sh = Math.min(vh, Math.round(H / e));
  const k = LADO / Math.max(sw, sh);
  const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  let bmp = null;
  try {
    bmp = await createImageBitmap(video, (vw - sw) >> 1, (vh - sh) >> 1, sw, sh, { resizeWidth: w, resizeHeight: h, resizeQuality: 'low' });
    if (mio === turno) await analizar(bmp, w, h, sw, sh, pose, tImg);
  } catch (e) { /* cuadro perdido: sigue */ }
  finally {
    if (bmp && bmp.close) { try { bmp.close(); } catch (e) { /* ya transferido */ } }
    if (mio === turno) ocupado = false;
  }
}

/** Analiza una imagen (ImageBitmap, canvas o lo que acepte el motor). Exportado para pruebas. */
export async function analizar(imagen, w, h, vw, vh, pose, tImg) {
  if (!motor) return [];
  const mio = turno, m = motor;
  const t0 = performance.now();
  let r = null;
  try { r = await m.detectar(imagen, t0); } catch (e) { r = null; det.error = String(e && e.message || e); }
  if (mio !== turno) return [];
  // un análisis que falla no es «no hay nadie»: tres seguidos y se dice que no funciona
  if (!r) { if (++det.fallos >= 3) { det.estado = 'error'; apagarMotor(); } return []; }
  det.fallos = 0;
  const ms = performance.now() - t0;
  det.ms = ms; det.n++;
  det.msProm = det.n === 1 ? ms : det.msProm * 0.9 + ms * 0.1;
  if (det.t) det.ciclo = det.ciclo * 0.8 + Math.min(3000, performance.now() - det.t) * 0.2;
  det.pose = pose || null; det.tImg = tImg || t0;
  det.cajas = r.filter((c) => c && (c.score == null || c.score >= UMBRAL)).slice(0, 6);
  det.imgW = w; det.imgH = h; det.vidW = vw || w; det.vidH = vh || h;
  det.t = performance.now();
  return det.cajas;
}

/** ms que vale una caja: en un celular lento las imágenes llegan más separadas. */
export function vigencia() { return Math.max(VIGENCIA_MS, Math.min(1600, det.ciclo * 2.5 + det.msProm)); }

/**
 * Cajas en coordenadas de pantalla. El video se muestra con object-fit: cover (lleno, recortado al centro):
 * escala = max(W/vw, H/vh) y se centra.
 */
export function cajasPantalla(W, H) {
  if (!det.cajas.length || !det.imgW || performance.now() - det.tImg > vigencia()) return [];
  const kImg = det.vidW / det.imgW;                         // px de la imagen -> px del video
  const s = Math.max(W / det.vidW, H / det.vidH);           // video -> pantalla
  const ox = (W - det.vidW * s) / 2, oy = (H - det.vidH * s) / 2;
  return det.cajas.map((c) => ({
    x0: ox + c.x * kImg * s, y0: oy + c.y * kImg * s,
    x1: ox + (c.x + c.w) * kImg * s, y1: oy + (c.y + c.h) * kImg * s, score: c.score == null ? 1 : c.score,
  }));
}

// ------------------------------------------------------------ motor real (Web Worker + MediaPipe)
function motorWorker(base) {
  return new Promise((resolve, reject) => {
    let w;
    // worker clásico: MediaPipe carga su .js de wasm con importScripts (en un worker de módulo falla)
    try { w = new Worker(new URL('./trabajador.js', import.meta.url)); } catch (e) { reject(e); return; }
    let n = 0;
    const pend = new Map();
    const fin = setTimeout(() => { try { w.terminate(); } catch (e) { /* nada */ } reject(new Error('tiempo')); }, ESPERA_MS);
    w.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.listo) { clearTimeout(fin); resolve(api); return; }
      if (m.error && !m.id) { clearTimeout(fin); try { w.terminate(); } catch (e) { /* nada */ } reject(new Error(m.error)); return; }
      const f = pend.get(m.id);
      if (f) { pend.delete(m.id); if (m.fallo) f.no(new Error(m.fallo)); else f.si(m.cajas || []); }
    };
    w.onerror = (e) => { clearTimeout(fin); reject(new Error(e && e.message || 'worker')); };
    const abs = new URL(base, typeof location !== 'undefined' ? location.href : import.meta.url).href;
    w.postMessage({ cmd: 'cargar', base: abs, umbral: UMBRAL });
    const api = {
      detectar(img, ms) {
        return new Promise((si, no) => {
          const id = ++n;
          pend.set(id, { si, no });
          try { w.postMessage({ cmd: 'detectar', id, img, ms }, img && img.close ? [img] : []); } catch (e) { pend.delete(id); no(e); }
          setTimeout(() => { if (pend.has(id)) { pend.delete(id); no(new Error('lento')); } }, 4000);
        });
      },
      cerrar() { try { w.terminate(); } catch (e) { /* nada */ } },
    };
  });
}
