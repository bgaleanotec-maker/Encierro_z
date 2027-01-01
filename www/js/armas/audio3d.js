// Sonido con dirección. Cada voz sale de un punto alrededor de la cabeza: con audífonos se oye si el
// zombi está a un lado o detrás. Usa el modelo HRTF del navegador (sin archivos). En celulares
// lentos, o si se apaga en ajustes, usa paneo simple. Lo que queda a la espalda suena más opaco,
// que ayuda también con el parlante del celular.
import { settings } from '../settings.js';
import { calidad } from './calidad.js';

let ctx = null, seco = null, reverb = null;
const MAX_VOCES = 8;
const voces = []; // { e, p, lp, hasta }

export function iniciar3D(c, s, r) { ctx = c; seco = s; reverb = r; voces.length = 0; }

function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

/** Punto en el espacio de audio (oyente en el origen, mirando a -Z) para un ángulo a la derecha. */
export function punto3D(ang) { return [Math.sin(ang), 0, -Math.cos(ang)]; }
/** Corte de agudos según el ángulo: 16 kHz al frente, 3,5 kHz detrás. */
export function corteAtras(ang) { return 3500 + 12500 * (0.5 + 0.5 * Math.cos(ang)); }

function ubicar(v, camYaw, ya) {
  const ang = wrap(v.e.a - camYaw), [x, y, z] = punto3D(ang), t = ctx.currentTime;
  const poner = (param, val) => { if (ya) param.value = val; else param.setTargetAtTime(val, t, 0.03); };
  if (v.p.positionX) { poner(v.p.positionX, x); poner(v.p.positionY, y); poner(v.p.positionZ, z); } else if (v.p.setPosition) v.p.setPosition(x, y, z);
  poner(v.lp.frequency, corteAtras(ang));
}

/**
 * Abre una voz pegada al zombi e. Devuelve el nodo donde conectar el sonido, o null si no se puede
 * (sin audio, o demasiadas voces a la vez): quien llama usa entonces el paneo simple.
 */
export function voz3D(e, camYaw, dur, rev) {
  if (!ctx || !ctx.createPanner || settings.audio3d === false || typeof e.a !== 'number') return null;
  const ahora = ctx.currentTime;
  limpiar(ahora);
  if (voces.length >= (calidad() === 2 ? MAX_VOCES : 4)) return null;
  const p = ctx.createPanner();
  p.panningModel = calidad() === 0 ? 'equalpower' : 'HRTF';
  p.rolloffFactor = 0; // el volumen por distancia lo pone cada sonido
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.connect(p); p.connect(seco);
  let g = null;
  if (rev) { // más lejos, más reverberación
    g = ctx.createGain();
    g.gain.value = rev * Math.min(1.6, 0.5 + (e.d || 0) / 10);
    lp.connect(g); g.connect(reverb);
  }
  const v = { e, p, lp, g, hasta: ahora + dur + 0.3 };
  voces.push(v);
  ubicar(v, camYaw, true);
  return lp;
}

function limpiar(ahora) {
  for (let i = voces.length - 1; i >= 0; i--) {
    const v = voces[i];
    if (v.hasta > ahora) continue;
    try { v.lp.disconnect(); v.p.disconnect(); if (v.g) v.g.disconnect(); } catch (err) { /* nada */ }
    voces.splice(i, 1);
  }
}
export function vocesActivas() { return voces.length; }

// ------------------------------------------------------------------ pasos y aliento
const OIR = 10;          // metros
const cerca = [];
let alientoT = 0;

export function tick3D(enemigos, camYaw, dt, paso, aliento) {
  if (!ctx) return;
  limpiar(ctx.currentTime);
  for (const v of voces) ubicar(v, camYaw, false);
  // los tres vivos más cercanos (sin ordenar toda la lista)
  cerca.length = 0;
  for (let i = 0; i < enemigos.length; i++) {
    const e = enemigos[i];
    if (e.muerto || e.pacifico || e.d > OIR) continue;
    let j = cerca.length;
    while (j > 0 && cerca[j - 1].d > e.d) j--;
    if (j < 3) { cerca.splice(j, 0, e); if (cerca.length > 3) cerca.pop(); }
  }
  for (const e of cerca) {
    const s = Math.sin(e.anda === undefined ? e.fase : e.anda) >= 0; // suena cuando el pie toca el piso
    // cada medio ciclo de la caminata es un paso. El bruto ya tiene su pisada en enemies.js.
    if (e.oido !== undefined && s !== e.oido && e.d > 1.2 && !(e.entra > 0) && e.T.id !== 'brute') paso(e, Math.pow(1 - e.d / OIR, 1.4));
    e.oido = s;
  }
  alientoT -= dt;
  const m = cerca[0];
  if (alientoT <= 0 && m && m.d < 3.2 && Math.abs(wrap(m.a - camYaw)) > 1.75) { alientoT = 1.8; aliento(m, 1 - m.d / 6); }
}
