// Detección de personas en el celular: con ella "Guerra en el mismo cuarto" sabe dónde está el rival de verdad.
// Un disparo cuenta si la mira está sobre una persona de la imagen. Nunca identifica a nadie, nunca guarda imágenes
// y nada sale del celular: cada cuadro se reduce a 320 px, se analiza y se descarta.
//
// Motor: MediaPipe Tasks Vision (Apache-2.0) + EfficientDet-Lite0 int8 (Apache-2.0), en un Web Worker y en CPU.
// Los archivos (~14,5 MB en disco, ~6,4 MB comprimidos al descargar) están en www/vendor/deteccion/ (los renueva
// `node scripts/deteccion.mjs`, verificados con SHA-256) y solo se bajan al entrar a una sala de Mismo cuarto.
//
// El cuerpo por partes (cabeza, brazos, torso, piernas) es un extra: BlazePose Lite (Apache-2.0), ~5 MB más, en el mismo
// hilo. Mira solo a una persona, la que está más cerca de la mira, en un recorte de la misma imagen. Llega después y no
// se espera: mientras baja, si falla o si el celular va lento, todo sigue con las cajas. Son 33 puntos de postura; no dice
// quién es nadie. Se probó también YOLO: es AGPL (obliga a abrir todo el juego) o de pago. Ver docs/v2/guerra-cuarto.md.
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

// ---------------------------------------------------------------- el cuerpo por partes
export const ARCHIVO_CUERPO = 'pose_landmarker_lite.task';
const PESO_CUERPO = [['pose_landmarker_lite.task', 5777746]];
const LADO_CUERPO = 256;   // px del recorte
const CUERPO_LENTO = 260;  // ms por análisis: de ahí para arriba no vale la pena y se apaga
export const cuerpo = {
  estado: 'no',      // 'no' | 'cargando' | 'listo' | 'lento' | 'error'
  puntos: null,      // [{x, y, v}] x 33 en px de la imagen analizada (como det.cajas) | null
  tImg: 0, pose: null, // de qué imagen son
  malos: 0,          // cuántos no cuadraron con la persona
  n: 0, ms: 0, msD: 0, // cuántos van, cuánto tarda este y cuánto las cajas (promedios)
  cada: 1,           // cada cuántas imágenes se mira (1 si el celular puede, hasta 3)
};
let buscar = null, salteo = 0, malos = 0, fallosC = 0, vacios = 0, turnoC = 0, bajandoC = null;
/** Un celular justo de memoria, con ahorro de datos o de batería juega con las cajas y no baja lo demás. */
export function convieneCuerpo() {
  if (fabrica) return true;
  if (typeof navigator === 'undefined') return false;
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return false;
  return !(navigator.connection && navigator.connection.saveData);
}
/** Deja el archivo en la caché del navegador. */
export function precargarCuerpo(base) {
  if (fabrica) return Promise.resolve(true);
  return bajandoC || (bajandoC = fetch((base || BASE) + ARCHIVO_CUERPO).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); await r.arrayBuffer(); return true; }).catch(() => { bajandoC = null; return false; }));
}
/**
 * Prende el cuerpo por partes. objetivo() -> { x0, y0, x1, y1 } de 0 a 1 en lo que se ve de la imagen: a quién mirar
 * (o null). Se puede llamar en cualquier momento con la detección lista.
 */
export async function activarCuerpo(o) {
  buscar = (o && o.objetivo) || buscar;
  if (!motor || !motor.cuerpo || cuerpo.estado === 'listo' || cuerpo.estado === 'cargando' || cuerpo.estado === 'lento') return cuerpo.estado === 'listo';
  const mio = ++turnoC, m = motor;
  cuerpo.estado = 'cargando'; cuerpo.n = 0; cuerpo.ms = cuerpo.msD = 0; cuerpo.cada = 1; malos = salteo = fallosC = vacios = 0;
  const base = (o && o.base) || BASE;
  const ok = await precargarCuerpo(base) && mio === turnoC && motor === m && await m.cuerpo(base);
  if (mio !== turnoC) return false;
  cuerpo.estado = ok ? 'listo' : 'error';
  return !!ok;
}
export function apagarCuerpo(estado) {
  turnoC++;
  if (motor && motor.sinCuerpo) motor.sinCuerpo();
  cuerpo.estado = estado || 'no'; cuerpo.puntos = null; cuerpo.pose = null; cuerpo.tImg = 0;
}
/** Recorte cuadrado alrededor de la persona, en px del video. zona: lo que se ve { x, y, w, h }; b: de 0 a 1. */
export function recorteDe(b, zona) {
  const w = (b.x1 - b.x0) * zona.w, h = (b.y1 - b.y0) * zona.h;
  if (!(w > 6) || !(h > 12)) return null;
  const lado = Math.round(Math.min(Math.max(w * 1.25, h * 1.22), Math.max(zona.w, zona.h) * 1.2));
  return { x: Math.round(zona.x + (b.x0 + b.x1) / 2 * zona.w - lado / 2), y: Math.round(zona.y + (b.y0 + b.y1) / 2 * zona.h - lado / 2), lado };
}
/** ¿Esos 33 puntos son de la persona de alguna caja? Hombros arriba, y de hombros a caderas lo que mide un torso. */
export function creible(l, cajas, alto) {
  if (!cajas.length) return true; // no hay con qué comparar
  const x = (l[11].x + l[12].x) / 2, y = (l[11].y + l[12].y) / 2, conCadera = l[23].v > 0.5 && l[24].v > 0.5, tr = Math.hypot((l[23].x + l[24].x) / 2 - x, (l[23].y + l[24].y) / 2 - y);
  return cajas.some((c) => {
    const t = (y - c.y) / c.h, entera = c.y > alto * 0.01 && c.y + c.h < alto * 0.99; // cortada por el borde, no se sabe qué tanto falta
    if (x < c.x - c.w * 0.15 || x > c.x + c.w * 1.15 || t < -0.05 || t > (entera ? 0.45 : 0.8)) return false;
    return !conCadera || !entera || (tr > c.h * 0.13 && tr < c.h * 0.55);
  });
}
function anotarCuerpo(r, rec, zona, k, tImg, pose) {
  if (r.falloC) { if (++fallosC >= 3) apagarCuerpo('error'); return; }
  fallosC = 0;
  if (++cuerpo.n > 2) { // las dos primeras calientan motores
    const m = cuerpo.n === 3 ? 1 : 0.15;
    cuerpo.ms += (r.msC - cuerpo.ms) * m; cuerpo.msD += (r.msD - cuerpo.msD) * m;
    const t = cuerpo.ms + cuerpo.msD;
    cuerpo.cada = t <= 120 ? 1 : t <= 260 ? 2 : 3;
    if (cuerpo.n > 7 && cuerpo.ms > CUERPO_LENTO) { apagarCuerpo('lento'); return; }
  }
  if (!r.puntos || r.puntos.length < 99) { if (++vacios > 3) cuerpo.puntos = null; return; }
  const l = [];
  for (let i = 0; i < 33; i++) l.push({ x: (rec.x + r.puntos[i * 3] * rec.lado - zona.x) * k, y: (rec.y + r.puntos[i * 3 + 1] * rec.lado - zona.y) * k, v: r.puntos[i * 3 + 2] });
  // el modelo a veces ve un cuerpo donde no es (una pierna, un perchero): se compara con el marco de la persona
  if (!creible(l, det.cajas, det.imgH)) { cuerpo.malos++; if (++malos > 4) { cuerpo.puntos = null; cuerpo.cada = 6; } return; }
  vacios = malos = 0;
  cuerpo.puntos = l; cuerpo.tImg = tImg; cuerpo.pose = pose || null;
}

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
      nuevo = { detectar: async (img, ms, rec) => m.detectar(img, ms, rec), cerrar() { if (m.cerrar) m.cerrar(); }, cuerpo: m.cuerpo ? async () => m.cuerpo() : null, sinCuerpo() {} };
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
  apagarCuerpo();
  clearInterval(timer); timer = 0;
  if (motor && motor.cerrar) { try { motor.cerrar(); } catch (e) { /* nada */ } }
  motor = null; det.cajas = []; det.t = 0;
}

export function desactivar() {
  turno++;
  apagarMotor();
  video = null; ocupado = false; leerPose = null; buscar = null; ultTick = 0;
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
  let bmp = null, rec = null;
  try {
    const x = (vw - sw) >> 1, y = (vh - sh) >> 1, pide = createImageBitmap(video, x, y, sw, sh, { resizeWidth: w, resizeHeight: h, resizeQuality: 'low' });
    // el cuerpo se mira más de cerca, en el mismo instante de la misma imagen
    if (cuerpo.estado === 'listo' && buscar && ++salteo >= cuerpo.cada) {
      const b = buscar(), zona = { x, y, w: sw, h: sh }; rec = b && recorteDe(b, zona);
      if (rec) { salteo = 0; rec.zona = zona; rec.olvida = malos > 0; try { rec.img = await createImageBitmap(video, rec.x, rec.y, rec.lado, rec.lado, { resizeWidth: LADO_CUERPO, resizeHeight: LADO_CUERPO, resizeQuality: 'low' }); } catch (e) { rec = null; } }
    }
    bmp = await pide;
    if (mio === turno) await analizar(bmp, w, h, sw, sh, pose, tImg, rec);
  } catch (e) { /* cuadro perdido: sigue */ }
  finally {
    if (bmp && bmp.close) { try { bmp.close(); } catch (e) { /* ya transferido */ } }
    if (rec && rec.img && rec.img.close) { try { rec.img.close(); } catch (e) { /* ya transferido */ } }
    if (mio === turno) ocupado = false;
  }
}

/** Analiza una imagen (ImageBitmap, canvas o lo que acepte el motor). rec: { img, x, y, lado, zona } para el cuerpo. Exportado para pruebas. */
export async function analizar(imagen, w, h, vw, vh, pose, tImg, rec) {
  if (!motor) return [];
  const mio = turno, m = motor;
  const t0 = performance.now();
  let r = null;
  try { r = await m.detectar(imagen, t0, rec || null); } catch (e) { r = null; det.error = String(e && e.message || e); }
  if (mio !== turno) return [];
  // un análisis que falla no es «no hay nadie»: tres seguidos y se dice que no funciona
  if (!r) { if (++det.fallos >= 3) { det.estado = 'error'; apagarMotor(); } return []; }
  det.fallos = 0;
  const con = Array.isArray(r) ? null : r;
  if (con) r = con.cajas || [];
  const ms = performance.now() - t0;
  det.ms = ms; det.n++;
  det.msProm = det.n === 1 ? ms : det.msProm * 0.9 + ms * 0.1;
  if (det.t) det.ciclo = det.ciclo * 0.8 + Math.min(3000, performance.now() - det.t) * 0.2;
  det.pose = pose || null; det.tImg = tImg || t0;
  det.cajas = r.filter((c) => c && (c.score == null || c.score >= UMBRAL)).slice(0, 6);
  det.imgW = w; det.imgH = h; det.vidW = vw || w; det.vidH = vh || h;
  det.t = performance.now();
  if (con && rec && cuerpo.estado === 'listo') anotarCuerpo(con, rec, rec.zona, w / rec.zona.w, det.tImg, det.pose);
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
  const { k, ox, oy } = aPantalla(W, H);
  return det.cajas.map((c) => ({
    x0: ox + c.x * k, y0: oy + c.y * k, x1: ox + (c.x + c.w) * k, y1: oy + (c.y + c.h) * k, score: c.score == null ? 1 : c.score,
  }));
}
function aPantalla(W, H) {
  const kImg = det.vidW / det.imgW;                         // px de la imagen -> px del video
  const s = Math.max(W / det.vidW, H / det.vidH);           // video -> pantalla
  return { k: kImg * s, ox: (W - det.vidW * s) / 2, oy: (H - det.vidH * s) / 2 };
}
/** Los 33 puntos del cuerpo en coordenadas de pantalla: [{x, y, v}] o null. */
export function cuerpoPantalla(W, H) {
  if (!cuerpo.puntos || !det.imgW) return null;
  const { k, ox, oy } = aPantalla(W, H);
  return cuerpo.puntos.map((p) => ({ x: ox + p.x * k, y: oy + p.y * k, v: p.v }));
}

// ------------------------------------------------------------ motor real (Web Worker + MediaPipe)
function motorWorker(base) {
  return new Promise((resolve, reject) => {
    let w;
    // worker clásico: MediaPipe carga su .js de wasm con importScripts (en un worker de módulo falla)
    try { w = new Worker(new URL('./trabajador.js', import.meta.url)); } catch (e) { reject(e); return; }
    let n = 0;
    const pend = new Map();
    let alCuerpo = null;
    const fin = setTimeout(() => { try { w.terminate(); } catch (e) { /* nada */ } reject(new Error('tiempo')); }, ESPERA_MS);
    w.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.listo) { clearTimeout(fin); resolve(api); return; }
      if (m.error && !m.id) { clearTimeout(fin); try { w.terminate(); } catch (e) { /* nada */ } reject(new Error(m.error)); return; }
      if (m.cuerpo !== undefined) { if (alCuerpo) alCuerpo(m.cuerpo); return; }
      const f = pend.get(m.id);
      if (f) { pend.delete(m.id); if (m.fallo) f.no(new Error(m.fallo)); else f.si(m.msC === undefined ? m.cajas || [] : m); }
    };
    w.onerror = (e) => { clearTimeout(fin); reject(new Error(e && e.message || 'worker')); };
    const abs = new URL(base, typeof location !== 'undefined' ? location.href : import.meta.url).href;
    w.postMessage({ cmd: 'cargar', base: abs, umbral: UMBRAL });
    const api = {
      detectar(img, ms, rec) {
        return new Promise((si, no) => {
          const id = ++n;
          pend.set(id, { si, no });
          try { const van = [img, rec && rec.img].filter((x) => x && x.close); w.postMessage({ cmd: 'detectar', id, img, ms, rec: rec ? rec.img : null, olvida: !!(rec && rec.olvida) }, van); } catch (e) { pend.delete(id); no(e); }
          setTimeout(() => { if (pend.has(id)) { pend.delete(id); no(new Error('lento')); } }, 4000);
        });
      },
      cuerpo(b) {
        return new Promise((si) => {
          const f = setTimeout(() => { alCuerpo = null; si(false); }, 20000);
          alCuerpo = (ok) => { clearTimeout(f); alCuerpo = null; si(ok); };
          w.postMessage({ cmd: 'cuerpo', base: new URL(b, typeof location !== 'undefined' ? location.href : import.meta.url).href });
        });
      },
      sinCuerpo() { try { w.postMessage({ cmd: 'sinCuerpo' }); } catch (e) { /* ya no está */ } },
      cerrar() { try { w.terminate(); } catch (e) { /* nada */ } },
    };
  });
}
