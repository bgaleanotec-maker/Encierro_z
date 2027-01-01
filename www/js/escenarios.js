// Escenarios: filtros de ambiente sobre tu casa (o la escena virtual sin cámara).
// Cada escenario es datos: corrección de color, mezcla de zombis, velocidad, por dónde
// aparecen, sonido de ambiente y si usa la cámara real. Para agregar uno, suma una entrada a
// ESCENARIOS y a ORDEN, y sus textos esc.<id> y esc.<id>.x en www/i18n/*.js.
//
// También aplica el modo "cuarto" con la cámara: altura del celular, radio del cuarto
// (calibracion.js) y apariciones a escala de una habitación.
import { camara, salud as saludCamara } from './camera.js';
import { aim } from './aim.js';
import { cam, ponerOjo, OJO_ESCENA, horizonteY } from './world.js';
import * as Z from './enemies.js';
import * as Cal from './calibracion.js';
import * as Mu from './cuarto/muebles.js';
import { salidaAmbiente } from './audio.js';
import { luzDisparo, parpadeo } from './armas/destello.js';

export const ALTURA_DEF = 1.35, ALTURA_MIN = 0.9, ALTURA_MAX = 1.8;
const VEL_CUARTO = 0.55; // en un cuarto los zombis caminan a paso humano, no de maratón

export const ESCENARIOS = {
  // Tu casa tal cual, sin capa de color: el escenario por defecto con cámara (imagen clara y nítida).
  casa: {
    id: 'casa', usaCamara: true, color: '#7fc8ff',
    capa: null, vel: 1, rangoMin: 0, bata: 0,
    mezcla: { runner: 1, brute: 1 },
    audio: { tipo: 'zumbido', vol: 0.05 },
  },
  apagon: {
    id: 'apagon', usaCamara: true, color: '#ffcf4a',
    capa: 'linterna', vel: 0.8, rangoMin: Math.PI, bata: 0,
    mezcla: { runner: 0.4, brute: 1 },
    audio: { tipo: 'zumbido', vol: 0.32 },
  },
  cuarentena: {
    id: 'cuarentena', usaCamara: true, color: '#ff3b30',
    capa: 'alarma', vel: 1, rangoMin: 0, bata: 0,
    mezcla: { runner: 1.8, runnerMin: 0.25, brute: 1 },
    audio: { tipo: 'sirena', vol: 0.06 },
  },
  hospital: {
    id: 'hospital', usaCamara: true, color: '#5fd38a',
    capa: 'neblinaVerde', vel: 1, rangoMin: 0, bata: 0.7,
    mezcla: { runner: 1, brute: 1.8, bruteDesde: 2 },
    audio: { tipo: 'hospital', vol: 0.05 },
  },
  niebla: {
    id: 'niebla', usaCamara: false, color: '#9fb4b8',
    capa: null, vel: 1, rangoMin: 0, bata: 0,
    mezcla: { runner: 1, brute: 1 },
    audio: { tipo: 'viento', vol: 0.1 },
  },
};
export const ORDEN = ['casa', 'apagon', 'cuarentena', 'hospital', 'niebla'];

// ------------------------------------------------------------------ ajustes guardados
const CLAVE = 'sv.ambiente.v1';
export const ambiente = { escenario: '', altura: ALTURA_DEF, preguntarCal: true };
let temporal = ''; // elegido por el anfitrión de la sala (no se guarda)
(function leer() {
  try {
    const o = JSON.parse(localStorage.getItem(CLAVE) || '{}') || {};
    if (Object.prototype.hasOwnProperty.call(ESCENARIOS, o.escenario)) ambiente.escenario = o.escenario;
    const h = +o.altura;
    if (h >= ALTURA_MIN && h <= ALTURA_MAX) ambiente.altura = h;
    if (o.preguntarCal === false) ambiente.preguntarCal = false;
  } catch (e) { /* nada */ }
})();
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(ambiente)); } catch (e) { /* nada */ }
}

/** ¿Este dispositivo tiene (o podría tener) cámara? Decide el escenario por defecto. */
export function camaraDisponible() {
  if (camara.activa) return true;
  if (camara.error) return false;
  try { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); } catch (e) { return false; }
}

// Con cámara, el escenario por defecto es uno claro (Tu casa). Apagón solo si la persona lo elige.
export function porDefecto() { return camaraDisponible() ? 'casa' : 'niebla'; }
/** Id del escenario en uso. */
export function idActual() { return temporal || ambiente.escenario || porDefecto(); }
/** El que se manda a la sala: que yo juegue sin cámara no se la quita a los demás. Sin cámara, «Tu casa» ya trae su lugar dibujado. */
export function idSala() { return temporal || ambiente.escenario || 'casa'; }
export function actual() { return ESCENARIOS[idActual()] || ESCENARIOS.niebla; }

/** Elige escenario. opts.temporal: lo eligió el anfitrión (no cambia la preferencia guardada). */
export function elegir(id, opts) {
  if (!Object.prototype.hasOwnProperty.call(ESCENARIOS, id)) return false; // el id puede llegar del anfitrión: «__proto__» no es un escenario
  if (opts && opts.temporal) temporal = id;
  else { temporal = ''; ambiente.escenario = id; guardar(); }
  sincronizar();
  for (const f of oyentes) { try { f(id); } catch (e) { /* nada */ } }
  return true;
}
export function soltarTemporal() { temporal = ''; }
const oyentes = new Set();
export function alCambiar(f) { oyentes.add(f); return () => oyentes.delete(f); }

export function ponerAltura(h) {
  const v = Math.max(ALTURA_MIN, Math.min(ALTURA_MAX, Math.round((+h || ALTURA_DEF) * 100) / 100));
  ambiente.altura = v;
  guardar();
  sincronizar();
  return v;
}
export function noPreguntarCal(v) { ambiente.preguntarCal = !v; guardar(); }

/**
 * ¿Se ve la cámara real (y no la escena virtual)? Si la imagen llega negra o congelada (camera.js > salud),
 * se usa la escena virtual hasta que vuelva.
 */
export function verCamara() { return camara.activa && actual().usaCamara && !saludCamara.virtual; }
/** Modo cuarto: cámara real con la escala de una habitación. */
export function modoSala() { return verCamara(); }

// ------------------------------------------------------------------ cada cuadro
let ultimoSinVideo = null;
/** Aplica escenario y cuarto al mundo. estado = G.estado (para el sonido de ambiente). */
export function sincronizar(estado) {
  const E = actual();
  const sala = modoSala();
  ponerOjo(sala ? ambiente.altura : OJO_ESCENA);
  const M = Z.mundo;
  M.sala = sala;
  M.limite = sala ? Cal.limite : null;
  M.aparicion = sala ? Cal.distanciaAparicion : null;
  M.puerta = sala ? Cal.puerta : null;
  const mu = sala && Mu.hay(); M.salida = mu ? Mu.acomodar : null; M.rodear = mu ? Mu.rodear : null;
  M.velMult = (sala ? VEL_CUARTO : 1) * E.vel;
  M.rangoMin = E.rangoMin;
  M.bata = E.bata;
  M.desvanecerPies = sala;
  M.ocultar = Cal.cal.activa;
  const sinVideo = camara.activa && (!E.usaCamara || saludCamara.virtual);
  if (sinVideo !== ultimoSinVideo && typeof document !== 'undefined' && document.body) {
    ultimoSinVideo = sinVideo;
    document.body.classList.toggle('sin-video', sinVideo);
  }
  Cal.actualizarCal();
  if (estado !== undefined) audioAmbiente(estado === 'juego' || estado === 'pausa' ? E : null);
}

/** Reparte el tipo de zombis de una oleada según el escenario (mismo total). */
export function mezclar(gen, n) {
  const m = actual().mezcla;
  const total = gen.walker + gen.runner + gen.brute;
  let r = Math.round(gen.runner * (m.runner || 1));
  let b = Math.round(gen.brute * (m.brute || 1));
  if (m.runnerMin) r = Math.max(r, Math.round(total * m.runnerMin));
  if (m.bruteDesde && n >= m.bruteDesde) b = Math.max(b, 1);
  b = Math.min(b, total);
  r = Math.min(r, total - b);
  gen.brute = b; gen.runner = r; gen.walker = total - r - b;
  return gen;
}

// ------------------------------------------------------------------ video de la cámara
// Al apuntar (zoom) y con las sacudidas, el mundo dibujado cambia de escala y se mueve; el
// video de la cámara hace lo mismo para que los pies sigan en el mismo punto del piso real.
let videoEl = null, ultTrans = '';
/** real: aumentos que ya pone la cámara (zoom de la lente o del sensor); solo se estira lo que falte. */
export function alinearVideo(fov, fovBase, sx, sy, real) {
  if (typeof document === 'undefined') return;
  if (!videoEl) videoEl = document.getElementById('cam');
  if (!videoEl || !videoEl.style) return;
  let tr = '';
  if (verCamara()) {
    const k = Math.max(1, Math.tan(fovBase / 2) / Math.tan(fov / 2) / (real || 1)); // nunca menos de 1: dejaría bordes negros
    const x = Math.round((sx || 0) * 2) / 2, y = Math.round((sy || 0) * 2) / 2;
    if (Math.abs(k - 1) > 0.003 || x || y) tr = `translate(${x}px,${y}px) scale(${k.toFixed(3)})`;
  }
  if (tr !== ultTrans) { ultTrans = tr; videoEl.style.transform = tr; }
}

// ------------------------------------------------------------------ dibujo
/** Dentro del giro del mundo, antes de los zombis: malla de calibración. */
export function dibujarMundo(ctx) {
  Cal.dibujarCalibracion(ctx);
}

let lx = 0, ly = 0; // retraso de la linterna respecto a la mira
function ruido1(t) { const x = Math.sin(t * 127.1) * 43758.5453; return x - Math.floor(x); }

/** Capa de pantalla: color del escenario (y la mira de calibración). */
export function dibujarCapa(ctx, t) {
  const W = cam.W, H = cam.H;
  if (Cal.cal.activa) { Cal.dibujarMiraCal(ctx); return; }
  const E = actual();
  if (!E.capa) return;
  ctx.save();
  if (E.capa === 'linterna') {
    const m = Math.min(W, H);
    // la luz sigue a la mira con un poco de inercia
    lx += (Math.max(-0.12, Math.min(0.12, -aim.deltaYaw * 3)) * W - lx) * 0.15;
    ly += (Math.max(-0.12, Math.min(0.12, aim.deltaPitch * 3)) * H - ly) * 0.15;
    const cx = W / 2 + lx, cy = H / 2 + ly;
    // parpadeo: de vez en cuando la linterna falla un instante
    const falla = parpadeo(t, 0.35);
    // el fogonazo deja ver el cuarto un instante
    const luz = luzDisparo(), osc = 1 - 0.62 * luz;
    const r0 = m * 0.2 * falla * (1 + luz), r1 = m * 0.62 * (1 + 0.8 * luz);
    const g = ctx.createRadialGradient(cx, cy, r0 * 0.25, cx, cy, Math.max(r0 + 1, r1));
    g.addColorStop(0, 'rgba(255,214,150,0.06)');
    g.addColorStop(0.3, `rgba(0,0,0,${(0.18 * osc).toFixed(2)})`);
    g.addColorStop(0.7, `rgba(0,0,0,${((0.78 + (1 - falla) * 0.2) * osc).toFixed(2)})`);
    g.addColorStop(1, `rgba(0,0,0,${(0.93 * osc).toFixed(2)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else if (E.capa === 'alarma') {
    const p = 0.5 + 0.5 * Math.sin(t * 2.4);
    ctx.fillStyle = `rgba(150,0,0,${(0.1 + 0.17 * p * p).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    // haz giratorio de la baliza que barre la habitación
    const x = (((t * 0.42) % 1) * 1.8 - 0.4) * W;
    const g = ctx.createLinearGradient(x - W * 0.3, 0, x + W * 0.3, 0);
    g.addColorStop(0, 'rgba(255,40,30,0)');
    g.addColorStop(0.5, `rgba(255,40,30,${(0.06 + 0.1 * p).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255,40,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    vineta(ctx, W, H, 'rgba(30,0,0,0.7)');
  } else if (E.capa === 'neblinaVerde') {
    const zumbido = ruido1(Math.floor(t * 12)) > 0.93 ? 0.1 : 0; // tubo fluorescente fallando
    ctx.fillStyle = `rgba(40,110,60,${(0.2 + zumbido).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    const hy = Math.max(0, Math.min(H, horizonteY()));
    const g = ctx.createLinearGradient(0, hy - H * 0.08, 0, H);
    g.addColorStop(0, 'rgba(170,215,185,0)');
    g.addColorStop(0.35, 'rgba(170,215,185,0.16)');
    g.addColorStop(1, 'rgba(150,200,170,0.3)');
    ctx.fillStyle = g;
    ctx.fillRect(0, hy - H * 0.08, W, H - hy + H * 0.08);
    vineta(ctx, W, H, 'rgba(0,18,8,0.6)');
  }
  ctx.restore();
}

function vineta(ctx, W, H, borde) {
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.55);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, borde);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

// ------------------------------------------------------------------ sonido de ambiente
let amb = null; // { id, ctx, g, nodos, prox }
function audioAmbiente(E) {
  const id = E ? E.id : '';
  if (amb && amb.id === id) { tickAudio(); return; }
  if (amb) pararAudio();
  if (!E) return;
  const A = salidaAmbiente();
  if (!A) return;
  try { amb = crearAudio(E, A); } catch (e) { amb = null; }
}

function fuenteRuido(c, buf) {
  const s = c.createBufferSource();
  s.buffer = buf; s.loop = true;
  return s;
}

function crearAudio(E, A) {
  const { ctx: c, salida, ruido } = A;
  const now = c.currentTime;
  const g = c.createGain();
  g.gain.value = 0;
  g.gain.setTargetAtTime(E.audio.vol, now, 0.9);
  g.connect(salida);
  const nodos = [];
  const empezar = (n) => { n.start(now); nodos.push(n); return n; };
  const tipo = E.audio.tipo;
  if (tipo === 'zumbido' || tipo === 'viento') {
    // apagón: rumor grave de la casa a oscuras; niebla: viento
    const s = empezar(fuenteRuido(c, ruido));
    const f = c.createBiquadFilter();
    f.type = tipo === 'zumbido' ? 'lowpass' : 'bandpass';
    f.frequency.value = tipo === 'zumbido' ? 160 : 480;
    f.Q.value = tipo === 'zumbido' ? 0.7 : 0.6;
    const lfo = empezar(c.createOscillator());
    lfo.frequency.value = tipo === 'zumbido' ? 0.07 : 0.11;
    const lg = c.createGain(); lg.gain.value = tipo === 'zumbido' ? 60 : 260;
    lfo.connect(lg); lg.connect(f.frequency);
    s.connect(f); f.connect(g);
  } else if (tipo === 'sirena') {
    // sirena lejana: lamento que sube y baja, filtrada y con eco de calle
    const o = empezar(c.createOscillator());
    o.type = 'sawtooth'; o.frequency.value = 720;
    const lfo = empezar(c.createOscillator());
    lfo.frequency.value = 0.21;
    const lg = c.createGain(); lg.gain.value = 190;
    lfo.connect(lg); lg.connect(o.frequency);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.4;
    const d = c.createDelay(1); d.delayTime.value = 0.31;
    const fb = c.createGain(); fb.gain.value = 0.38;
    o.connect(f); f.connect(g); f.connect(d); d.connect(fb); fb.connect(d); d.connect(g);
  } else if (tipo === 'hospital') {
    // zumbido de tubo fluorescente + pitido de monitor (los pitidos se programan en tickAudio)
    const o = empezar(c.createOscillator());
    o.type = 'square'; o.frequency.value = 120;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    const og = c.createGain(); og.gain.value = 0.35;
    o.connect(f); f.connect(og); og.connect(g);
  }
  return { id: E.id, ctx: c, g, nodos, tipo, prox: now + 1.5 };
}

function tickAudio() {
  if (!amb || amb.tipo !== 'hospital') return;
  const c = amb.ctx;
  if (c.currentTime < amb.prox) return;
  amb.prox = c.currentTime + 1.15;
  try {
    const o = c.createOscillator(), e = c.createGain();
    o.type = 'sine'; o.frequency.value = 980;
    const t0 = c.currentTime + 0.02;
    e.gain.setValueAtTime(0, t0);
    e.gain.linearRampToValueAtTime(0.5, t0 + 0.01);
    e.gain.setTargetAtTime(0, t0 + 0.12, 0.03);
    o.connect(e); e.connect(amb.g);
    o.start(t0); o.stop(t0 + 0.4);
  } catch (err) { /* nada */ }
}

function pararAudio() {
  const a = amb; amb = null;
  if (!a) return;
  try {
    const now = a.ctx.currentTime;
    a.g.gain.cancelScheduledValues(now);
    a.g.gain.setTargetAtTime(0, now, 0.4);
    for (const n of a.nodos) { try { n.stop(now + 2); } catch (e) { /* nada */ } }
    setTimeout(() => { try { a.g.disconnect(); } catch (e) { /* nada */ } }, 2500);
  } catch (e) { /* nada */ }
}
