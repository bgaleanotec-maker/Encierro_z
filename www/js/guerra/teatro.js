// Guerra, lo que se ve alrededor del combate: la presentación de los rivales, la cuenta para salir, el sello de cada
// eliminación, la tensión de la última vida, la baja final y la escena del ganador. Se descarga aparte, al entrar a una
// sala de Guerra; sin él, versus.js sigue con sus letreros de siempre. Aquí no se decide nada de la partida.
//
// La figura que se repite es «el cerco»: los cuatro arcos de la mira que se cierran sobre alguien.
// Cuidado con la luz y el mareo: sin destellos repetidos, la cámara no gira sola más de lo que tarda un parpadeo y con
// «Quitar animaciones» puesto en el celular todo sale quieto.
import { t } from '../i18n.js';
import { cam, OJO } from '../world.js';
import { maquetar, capaAvatar } from '../avatares.js';
import * as Rival from './foto-rival.js';
import { salidaAmbiente } from '../audio.js';
import { vibrar } from '../settings.js';
import { PRESENTA, CUENTA } from '../modos/duelo.js';
import * as Vital from './vital.js';
import * as Re from './remates.js';
import { rend } from '../rendimiento.js';
import * as Rango from '../modos/rango.js';
const { insignia, nombreRango } = Rango;
export { Rango };

const TAU = Math.PI * 2, HUESO = '#f1ebdd', AMBAR = '#ffb52e', ROJO = '#e02f24', NEGRO = '#07090a';
const FUENTE = '"sans-serif-condensed","Roboto Condensed","Arial Narrow",system-ui,sans-serif';
const lim = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const suave = (x) => { x = lim(x); return x * x * (3 - 2 * x); };
const golpe = (x) => { const k = 1 - lim(x); return 1 - k * k * k * k; }; // llega rápido y frena
const quieto = () => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };

const S = { fase: '', s: 0, info: null, av: [], yaw: 0, baja: null, ultima: 0, cierre: null, ganador: null, dicho: -1, sinMover: false, toque: null };
/** Para pruebas y para las imágenes de muestra. */
export const estado = S;

// ------------------------------------------------------------ sonido (sintetizado: no se descarga nada)
function sonido() {
  const A = salidaAmbiente(); if (!A) return null;
  const { ctx, salida, ruido } = A, t0 = ctx.currentTime + 0.01;
  return {
    tono(en, dura, tipo, f0, f1, vol) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f0, t0 + en); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + en + dura); g.gain.setValueAtTime(0.0001, t0 + en); g.gain.exponentialRampToValueAtTime(vol, t0 + en + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + en + dura); o.connect(g); g.connect(salida); o.start(t0 + en); o.stop(t0 + en + dura + 0.02); },
    soplo(en, dura, f0, f1, q, vol, sube) { if (!ruido) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruido; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t0 + en); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + en + dura); g.gain.setValueAtTime(0.0001, t0 + en); g.gain.exponentialRampToValueAtTime(vol, t0 + en + (sube ? dura * 0.9 : 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + en + dura); s.connect(f); f.connect(g); g.connect(salida); s.start(t0 + en); s.stop(t0 + en + dura + 0.02); },
  };
}
const SON = {
  placa(a) { a.tono(0, 0.5, 'sine', 110, 38, 0.6); a.soplo(0, 0.12, 1800, 500, 1.2, 0.5); },
  choque(a) { a.tono(0, 0.9, 'sine', 90, 30, 0.9); a.tono(0, 0.35, 'triangle', 220, 70, 0.4); a.soplo(0, 0.25, 3000, 400, 0.8, 0.7); },
  tic(a) { a.tono(0, 0.09, 'triangle', 620, 560, 0.25); a.tono(0, 0.22, 'sine', 130, 70, 0.5); },
  ya(a) { a.tono(0, 0.7, 'sine', 120, 40, 0.9); a.tono(0, 0.4, 'sawtooth', 196, 196, 0.12); a.tono(0, 0.4, 'sawtooth', 294, 294, 0.1); a.soplo(0, 0.4, 700, 3200, 0.9, 0.5); },
  cierra(a) { a.tono(0, 0.05, 'square', 300, 180, 0.12); a.tono(0.05, 0.28, 'sine', 170, 62, 0.6); a.tono(0.05, 0.16, 'triangle', 1320, 1760, 0.1); },
  cabeza(a) { SON.cierra(a); a.tono(0.05, 0.5, 'sine', 2093, 2080, 0.09); a.tono(0.05, 0.36, 'sine', 3140, 3120, 0.05); },
  racha(a) { a.tono(0.14, 0.16, 'triangle', 660, 660, 0.12); a.tono(0.26, 0.3, 'triangle', 990, 990, 0.12); },
  bala(a) { a.soplo(0, 0.6, 2600, 700, 1.4, 0.28); a.tono(0, 0.62, 'sine', 180, 60, 0.35); a.tono(0.62, 0.3, 'sine', 58, 52, 0.5); },
  impacto(a) { a.tono(0, 0.9, 'sine', 84, 26, 1); a.soplo(0, 0.10, 5200, 1800, 0.9, 0.7); [2210, 3120, 4370].forEach((f, i) => a.tono(0.02 + i * 0.05, 0.7, 'sine', f, f * 0.97, 0.07)); a.soplo(0.12, 0.9, 3400, 900, 2.2, 0.16); },
  remate(a) { a.soplo(0, 0.62, 240, 2600, 0.8, 0.4, true); a.tono(0.62, 1.2, 'sine', 66, 24, 1); a.soplo(0.62, 0.8, 1600, 5200, 0.7, 0.3); },
  // remates (remates.js)
  casco(a) { a.tono(0, 0.5, 'sine', 96, 30, 1); a.soplo(0, 0.07, 6200, 2400, 0.8, 0.8); [1870, 2790, 4180].forEach((f, i) => a.tono(0.006 * i, 0.55 - 0.1 * i, 'sine', f, f * 0.985, 0.10 - 0.02 * i)); a.soplo(0.05, 0.5, 5200, 2600, 3, 0.08); },
  placa3(a) { a.tono(0, 0.7, 'sine', 88, 26, 1); a.tono(0, 0.16, 'triangle', 240, 80, 0.5); a.soplo(0, 0.16, 2600, 500, 0.7, 0.85); a.soplo(0.05, 0.6, 3800, 1500, 2.5, 0.10); a.tono(0.01, 0.3, 'sine', 640, 600, 0.10); },
  metal(a) { a.tono(0, 0.4, 'sine', 120, 40, 0.8); a.soplo(0, 0.08, 5000, 1600, 0.9, 0.7); [980, 1530, 2470].forEach((f) => a.tono(0, 0.4, 'triangle', f, f * 0.96, 0.07)); },
  silencio(a) { a.tono(0, 1.0, 'sine', 3900, 3860, 0.035); a.tono(0.1, 1.1, 'sine', 48, 40, 0.5); },
  gira(a) { for (let i = 0; i < 4; i++) a.soplo(i * 0.17, 0.2, 380 + 60 * i, 900 - 90 * i, 1.6, 0.32 - 0.05 * i, true); },
  vuela(a) { a.soplo(0, 0.62, 260, 1100, 1.2, 0.34, true); a.tono(0, 0.6, 'sine', 70, 52, 0.4); },
  cae(a) { a.tono(0, 0.45, 'sine', 78, 28, 1); a.soplo(0, 0.14, 700, 160, 0.7, 0.9); a.soplo(0.03, 0.5, 2400, 700, 1.2, 0.16); a.tono(0.05, 0.14, 'triangle', 310, 190, 0.16); a.soplo(0.17, 0.12, 500, 160, 0.8, 0.35); },
  rodillas(a) { a.tono(0, 0.22, 'sine', 96, 40, 0.8); a.soplo(0, 0.08, 900, 240, 0.8, 0.6); a.tono(0.09, 0.22, 'sine', 88, 38, 0.6); a.soplo(0.09, 0.1, 800, 200, 0.8, 0.45); },
  arrastra(a) { a.soplo(0, 0.55, 1900, 520, 0.9, 0.34); a.soplo(0.04, 0.45, 420, 140, 0.8, 0.4); },
  rifle(a) { [[0, 1], [0.13, 0.5], [0.21, 0.25]].forEach(([e, k]) => { a.soplo(e, 0.06, 3200, 1200, 1.5, 0.5 * k); a.tono(e, 0.12, 'triangle', 760, 520, 0.2 * k); a.tono(e, 0.1, 'sine', 190, 90, 0.4 * k); }); },
  piedra(a) { a.soplo(0, 0.85, 320, 2100, 1.8, 0.26, true); for (let i = 0; i < 9; i++) a.soplo(0.05 + i * 0.09 + 0.02 * (i % 3), 0.03, 2600 + 300 * (i % 4), 1400, 3, 0.22); },
  grieta(a) { [0, 0.05, 0.08, 0.13].forEach((e, i) => { a.soplo(e, 0.05, 4200 - 500 * i, 900, 1.2, 0.6); a.tono(e, 0.07, 'square', 420 - 60 * i, 120, 0.10); }); },
  derrumbe(a) { a.tono(0, 0.9, 'sine', 66, 24, 1); a.soplo(0, 1.1, 1300, 180, 0.6, 0.75); for (let i = 0; i < 12; i++) a.soplo(0.10 + i * 0.065, 0.05, 1500 - 80 * i, 420, 1.4, 0.42 - 0.03 * i); },
  campana(a) { a.tono(0, 0.9, 'sine', 82, 27, 1); a.soplo(0, 0.1, 3600, 900, 0.8, 0.8); [[196, 0.34], [392, 0.16], [523, 0.13], [706, 0.10], [1061, 0.07], [1470, 0.04]].forEach(([f, v]) => a.tono(0, 1.9, 'sine', f, f * 0.996, v)); },
  estalla(a) { a.tono(0, 1.3, 'sine', 74, 20, 1); a.tono(0, 0.35, 'triangle', 160, 40, 0.6); a.soplo(0, 0.3, 4200, 700, 0.6, 1); a.soplo(0.05, 1.3, 900, 120, 0.5, 0.7); },
  final(a) { a.soplo(0, 0.7, 300, 2400, 0.8, 0.35, true); a.tono(0.1, 1.4, 'sine', 70, 28, 0.9); },
  gana(a) { [[0, 294], [0.14, 370], [0.28, 440], [0.46, 587]].forEach(([e, f]) => { a.tono(e, 0.5, 'triangle', f, f, 0.16); a.tono(e, 0.5, 'sawtooth', f / 2, f / 2, 0.05); }); a.tono(0.46, 1.1, 'sine', 73, 73, 0.4); },
  pierde(a) { [[0, 220], [0.22, 196], [0.44, 147]].forEach(([e, f]) => a.tono(e, 0.6, 'triangle', f, f * 0.98, 0.14)); },
};
function suena(id, vib) { if (id === 'placa' && vib !== undefined) id = 'placa3'; if (vib) vibrar(vib); try { const a = sonido(); if (a) SON[id](a); } catch (e) { /* sin sonido */ } }
function una(clave, id, vib) { if (S.dicho === clave) return; S.dicho = clave; suena(id); if (vib) vibrar(vib); }

// ------------------------------------------------------------ figuras en escena
function figura(j, a, d, rel, extra) {
  const f = { id: 'esc-' + j.id, ca: 0, d, vis: false, j, a, dist: d };
  f.o3 = Object.assign({ color: j.color, nombre: '', hp: 100, frente: true, rel, vx: 0, vz: 0, lado: 1, flash: false, muerto: false, tm: 0, inv: false, t: 0, paso: 0, golpe: false, senal: '', cub: 0 }, extra);
  return f;
}
/** Las figuras de la escena de este momento, ya ubicadas (versus.js las pinta con sus rivales de siempre), o null. */
export function elenco(tiempo) {
  if (S.fase === 'vital') return Vital.figura(tiempo);
  if (S.fase !== 'presenta' && S.fase !== 'ganador') return null;
  for (const f of S.av) { f.o3.t = tiempo; maquetar(f, S.yaw + f.a, f.dist); }
  return S.av.slice().sort((p, q) => q.prof - p.prof);
}
function repartir() {
  const l = S.info.jugadores, yo = l.filter((j) => j.yo), otros = l.filter((j) => !j.yo);
  S.av = [];
  if (l.length === 2) { S.av.push(figura(yo[0], -0.145, 2.12, -0.42), figura(otros[0], 0.145, 2.5, 0.42)); return; }
  // tres o más: yo adelante y los demás en abanico; en equipos, cada uno de su lado
  const filas = S.info.equipos ? [l.filter((j) => j.equipo === 0), l.filter((j) => j.equipo === 1)] : [yo.concat(otros)];
  if (S.info.equipos) filas.forEach((f, e) => f.forEach((j, i) => S.av.push(figura(j, (e ? 1 : -1) * (0.09 + 0.085 * (i % 2) + 0.02 * i), 3.4 + 0.75 * i, e ? 0.4 : -0.4))));
  else { S.av.push(figura(yo[0], 0, 2.9, 0)); otros.forEach((j, i) => { const lado = i % 2 ? 1 : -1, n = i >> 1; S.av.push(figura(j, lado * (0.125 + 0.055 * n), 4.2 + 0.85 * n, lado * 0.25)); }); }
}

// Sin 3D (el celular no puede o todavía carga): fotos del mismo soldado, no el dibujo plano. Una hoja con tres poses:
// mirando a la derecha, a la izquierda y de frente (tools/guerra/fotos-soldado.mjs).
const HOJA = { w: 496, h: 804, cx: 248, pies: 683.8, m: 391.7 };
let hoja = null, pide = null; const tenidas = new Map();
/** Trae las fotos (una vez). La pide la sala de espera. leer: para las pruebas sin navegador. */
export function traerFotos(leer, texto) {
  Rival.cargar(leer ? { imagen: leer, texto } : {}); // y las del combate
  return pide || (pide = (async () => { try { if (leer) hoja = await leer('modelos/fotos/soldados.webp'); else { const i = new Image(); i.src = 'modelos/fotos/soldados.webp'; await i.decode(); hoja = i; } } catch (e) { pide = null; } return hoja; })());
}
function tenida(pose, color) { // con la luz del color del jugador de un lado
  const k = pose + color; let l = tenidas.get(k); if (l) return l;
  l = document.createElement('canvas'); l.width = HOJA.w; l.height = HOJA.h; const g = l.getContext('2d'); g.drawImage(hoja, pose * HOJA.w, 0, HOJA.w, HOJA.h, 0, 0, HOJA.w, HOJA.h);
  g.globalCompositeOperation = 'source-atop'; const d = g.createLinearGradient(pose === 1 ? HOJA.w : 0, 0, pose === 1 ? HOJA.w * 0.35 : HOJA.w * 0.65, 0); d.addColorStop(0, color); d.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 0.5; g.fillStyle = d; g.fillRect(0, 0, HOJA.w, HOJA.h); g.globalAlpha = 0.22; g.fillStyle = '#05070a'; g.fillRect(0, 0, HOJA.w, HOJA.h);
  if (tenidas.size > 16) tenidas.clear(); tenidas.set(k, l); return l;
}
/** Pinta un soldado de la escena si no hay 3D. true = ya quedó (o no hay con qué: mejor nada que el dibujo plano). */
export function pintarFoto(c, f) {
  if (capaAvatar.cuadro) return false;
  if (!hoja || !hoja.width || f.o3.muerto) return true;
  const k = f.u / HOJA.m, x = f.sx, y = f.sy;
  c.fillStyle = 'rgba(0,0,0,0.42)'; c.beginPath(); c.ellipse(x, y, 0.42 * f.u, 0.10 * f.u, 0, 0, TAU); c.fill();
  c.drawImage(tenida(f.o3.rel < -0.2 ? 0 : f.o3.rel > 0.2 ? 1 : 2, f.o3.color), x - HOJA.cx * k, y - HOJA.pies * k, HOJA.w * k, HOJA.h * k); return true;
}

// ------------------------------------------------------------ lo que cuenta versus.js
/**
 * Empieza la partida. info: { tipo: 'p' presentación y cuenta | 'c' solo la cuenta, jugadores: [{ id, nombre, color, equipo,
 * yo, rango }], equipos, titulo, sub, apunta: a quién se le dispara, serie: texto o '', yaw: hacia dónde miro }. Los jugadores se leen en vivo (el rango llega después).
 */
export function presentar(info) {
  S.info = info; S.yaw = info.yaw; S.baja = null; S.ultima = 0; S.cierre = null; S.ganador = null; S.dicho = -1; S.sinMover = quieto();
  S.fase = info.tipo === 'p' ? 'presenta' : info.tipo ? 'cuenta' : ''; S.s = 0;
  if (S.fase === 'presenta') repartir();
}
/** Segundos que faltan para salir; al cumplirse, ¡a pelear! (el reloj lo lleva versus.js) */
export function faltan(s) {
  if (S.fase === 'presenta' && s <= CUENTA) { S.fase = 'cuenta'; S.s = 0; }
  if (S.fase === 'presenta') S.s = PRESENTA + CUENTA - s; else if (S.fase === 'cuenta') S.s = CUENTA - s;
  if (S.fase === 'cuenta' && s <= 0) { S.fase = 'ya'; S.s = 0; una('ya', 'ya', [30, 40, 90]); }
}
/** Eliminé a alguien. o: { nombre, color, cabeza, d (m), arma, extra (texto de racha…), fuera } */
export function baja(o) { S.baja = Object.assign({ s: 0 }, o); suena(o.cabeza ? 'cabeza' : 'cierra'); if (o.extra) suena('racha'); }
/**
 * La baja en cámara lenta (vital.js). o: { victima: { id, color }, parte: 'cabeza' | 'torso' | 'brazo' | 'pierna' | 'granada',
 * final: ¿decide la partida?, tipo: id del arma, arma: su nombre, d (m), yaw, opaco: no dejar ver la cámara detrás }.
 */
export function vital(o) {
  const en3D = Vital.en3D() && !quieto(), remate = en3D ? Re.cual(o.tipo, o.parte) : '';
  const sub = [o.parte === 'granada' ? '' : t('gt.' + o.parte), o.arma, o.d >= 1 ? t('gt.metros', { n: Math.round(o.d) }) : ''].filter(Boolean).join(' · ');
  S.sinMover = quieto(); S.fase = 'vital'; rend.escena = true; S.baja = null; S.cierre = null;
  Vital.empezar({ figura: figura(o.victima, 0, 9, 0), parte: o.parte, remate, tipo: o.tipo, final: !!o.final, titulo: t(remate ? 'gt.r.' + remate : 'gt.vital'), sub, color: o.victima.color, yaw: o.yaw, opaco: o.opaco }, S.sinMover);
  vibrar(remate ? 30 : o.final ? [30, 560, 90, 60, 160] : [30, 560, 90]);
  escucharToque(true);
}
/** ¿Hay con qué mostrar la caída por un tiro en el brazo o la pierna, o por una granada? Sin 3D, no. */
export function todosLosRemates() { return Vital.en3D() && !quieto(); }
/** ms que le quedan a la escena: el resultado sale cuando termina. */
export function duraVital() { return Math.max(0, Vital.falta() * 1000); }
/** ¿Está corriendo? */
export function enVital() { return S.fase === 'vital'; }
/** Detrás de las figuras de la escena. */
export function telon(c, W, H) { if (S.fase === 'vital') Vital.telon(c, W, H); }
function acabarVital() { if (S.fase !== 'vital') return; S.fase = ''; rend.escena = false; Vital.terminar(); escucharToque(false); }
export function saltarVital() { if (S.fase === 'vital') { Vital.saltar(); if (!Vital.estado.on) acabarVital(); } }
let oyendo = false;
function escucharToque(on) {
  if (typeof window === 'undefined' || !window.addEventListener || on === oyendo) return; oyendo = on;
  if (on) window.addEventListener('pointerdown', saltarVital, true); else if (window.removeEventListener) window.removeEventListener('pointerdown', saltarVital, true);
}
/** En pleno combate: le di en la cabeza o el torso. Un gesto muy corto alrededor de la mira; no frena nada. */
export function toque(cabeza) { if (S.fase && S.fase !== 'ya') return; if (S.toque && S.toque.s < 0.5 && !(cabeza && !S.toque.cabeza)) return; S.toque = { s: 0, cabeza }; }
/** Me queda una sola vida (o la partida entró en sus últimos segundos). */
export function ultimaVida(si) { if (si && !S.ultima) S.ultima = 0.001; else if (!si) S.ultima = 0; }
/** Cayó el que decidía. a: hacia dónde cayó (rumbo en el marco de la cámara) o null. */
export function bajaFinal(a) { if (S.cierre || S.fase === 'vital') return; S.cierre = { s: 0, a }; suena('final'); vibrar([40, 60, 160]); }
/** Escena del final. o: { ganador: { id, nombre, color }, caido: { … } | null, mio, empate } */
export function final(o) {
  acabarVital();
  S.fase = 'ganador'; S.s = 0; S.baja = null; S.ultima = 0; S.cierre = null; S.info = S.info || {}; S.ganador = o; S.yaw = o.yaw; S.sinMover = quieto();
  S.av = o.ganador ? [figura(o.ganador, 0, 2.35, 0.12)] : [];
  if (o.caido) S.av.push(figura(o.caido, 0.17, 3.5, 0.9, { muerto: true, tm: 0.6, lado: 1 }));
  suena(o.empate ? 'final' : o.mio ? 'gana' : 'pierde');
}
export function terminar() { acabarVital(); S.toque = null; S.fase = ''; S.av = []; S.baja = null; S.ultima = 0; S.cierre = null; S.ganador = null; }

/** Cámara de la escena, o null si manda el jugador: { yaw, pitch, fov, sola }. sola: sin arma ni mira en la mano. */
const C = { yaw: 0, pitch: 0, fov: 1, sola: true };
export function camara(fov, yaw, pitch, W, H) {
  if (S.fase === 'vital') return Vital.camara(fov, W, H);
  if (S.fase === 'presenta' || S.fase === 'ganador') {
    const g = S.fase === 'ganador', k = S.sinMover ? 1 : golpe(S.s / (g ? 1.6 : PRESENTA)), focal = (Math.max(W, H) / 2) / Math.tan(fov / 2);
    // el pecho del soldado queda a la altura que deja libre el panel o los nombres
    const alto = g ? 1.42 : 1.30, y = W > H ? 0.50 : g ? 0.235 : S.av.length > 2 ? 0.36 : 0.345, d = g ? 2.35 : 2.3;
    C.yaw = S.yaw + (g && W > H ? 0.30 : 0) + (1 - k) * (g ? 0 : 0.05); C.pitch = Math.atan((alto - OJO) / d) - Math.atan((0.5 - y) * H / focal);
    C.fov = fov * (1 + 0.10 * (1 - k)); C.sola = true; return C;
  }
  if (S.cierre && S.cierre.a !== null && !S.sinMover) { C.yaw = yaw; C.pitch = pitch; C.fov = fov * (1 - 0.22 * suave(S.cierre.s / 0.9)); C.sola = false; return C; }
  return null;
}

// ------------------------------------------------------------ dibujo
const ancho = (c, txt) => { const m = c.measureText(txt); return (m && m.width) || txt.length * 8 || 1; };
function letra(c, px, peso) { c.font = `${peso || 900} ${Math.round(px)}px ${FUENTE}`; }
/** Texto con borde negro que cabe en 'max'. Devuelve el tamaño que usó. */
function rotulo(c, txt, x, y, px, max, color, alinea) {
  letra(c, px); const w = ancho(c, txt); if (w > max) { px *= max / w; letra(c, px); }
  c.textAlign = alinea || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(2, px * 0.14); c.strokeStyle = 'rgba(0,0,0,0.72)'; c.strokeText(txt, x, y); c.fillStyle = color; c.fillText(txt, x, y);
  return px;
}
/** El cerco: cuatro arcos de radio r; g = abertura entre uno y otro (0 cerrado, 1 muy abierto). */
export function cerco(c, x, y, r, g, giro, ancho, color) {
  c.lineCap = 'butt';
  for (const [a, k] of [[ancho * 1.7, 'rgba(0,0,0,0.55)'], [ancho, color]]) {
    c.lineWidth = a; c.strokeStyle = k; const m = Math.PI / 4 * (1 - 0.82 * g) - 0.04;
    for (let i = 0; i < 4; i++) { const q = giro + Math.PI / 4 + i * Math.PI / 2; c.beginPath(); c.arc(x, y, r, q - m, q + m); c.stroke(); }
  }
}
function franjas(c, W, H, k) { const h = H * 0.085 * k; c.fillStyle = NEGRO; c.fillRect(0, 0, W, h); c.fillRect(0, H - h, W, h); }
function vineta(c, W, H, a) {
  const g = c.createRadialGradient(W / 2, H * 0.42, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.hypot(W, H) * 0.62);
  g.addColorStop(0, 'rgba(5,7,8,0)'); g.addColorStop(1, `rgba(5,7,8,${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
}
/** Placa inclinada con el nombre: entra desde su lado. dir -1 izquierda, 1 derecha. */
function placa(c, W, j, y, h, k, dir) {
  if (k <= 0) return;
  const w = Math.min(W * 0.80, 460), incl = h * 0.42, x0 = dir < 0 ? -incl - (1 - k) * w : W - w + incl + (1 - k) * w;
  c.save(); c.globalAlpha *= lim(k * 2);
  c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + w + (dir < 0 ? incl : 0), y); c.lineTo(x0 + w - (dir < 0 ? 0 : 0), y + h); c.lineTo(x0 - (dir < 0 ? 0 : incl), y + h); c.closePath();
  c.fillStyle = 'rgba(8,10,11,0.86)'; c.fill();
  const g = c.createLinearGradient(dir < 0 ? 0 : W, 0, dir < 0 ? w : W - w, 0); g.addColorStop(0, j.color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha *= 0.42; c.fillStyle = g; c.fill(); c.globalAlpha /= 0.42;
  c.fillStyle = j.color; c.fillRect(dir < 0 ? x0 : x0 - incl, y + h - 3, w + incl, 3);
  const m = 16, r = h * 0.30, xi = dir < 0 ? m + r : W - m - r, xt = dir < 0 ? xi + r + 12 : xi - r - 12, al = dir < 0 ? 'left' : 'right';
  insignia(c, j.rango | 0, xi, y + h * 0.5, r);
  rotulo(c, String(j.nombre || '').toUpperCase(), xt, y + h * 0.40, h * 0.50, w - r * 2 - 50, HUESO, al);
  c.textBaseline = 'middle'; letra(c, Math.max(11, h * 0.19), 700); c.fillStyle = AMBAR; c.fillText((j.yo ? t('gt.tu') + ' · ' : '') + nombreRango(j.rango | 0).toUpperCase(), xt, y + h * 0.80);
  c.restore();
}
function dibujarPresenta(c, W, H) {
  const s = S.sinMover ? Math.max(S.s, 1.5) : S.s, l = S.info.jugadores, acostado = W > H, u = Math.min(W, H);
  vineta(c, W, H, 0.82); franjas(c, W, H, golpe(s / 0.4));
  c.fillStyle = `rgba(5,7,8,${0.92 * (1 - suave(s / 0.35))})`; c.fillRect(0, 0, W, H); // abre desde negro
  const arriba = H * (acostado ? 0.10 : 0.125), kt = suave((s - 0.1) / 0.3);
  c.globalAlpha = kt; rotulo(c, S.info.titulo.toUpperCase(), W / 2, arriba + u * 0.03, u * 0.062, W * 0.8, AMBAR);
  if (S.info.sub) { letra(c, u * 0.036, 700); c.textAlign = 'center'; c.fillStyle = HUESO; c.fillText(S.info.sub, W / 2, arriba + u * 0.085, W * 0.9); }
  c.globalAlpha = 1;
  if (l.length === 2) {
    const yo = l.find((j) => j.yo) || l[0], el = l.find((j) => j !== yo), h = acostado ? H * 0.17 : Math.min(84, H * 0.092), y1 = H * (acostado ? 0.62 : 0.655), y2 = acostado ? y1 : y1 + h * 1.62;
    if (s > 0.35) una('a', 'placa', [18]); if (s > 0.75) una('b', 'placa', [18]); if (s > 1.25) una('c', 'choque', [40, 30, 60]);
    if (acostado) { c.save(); c.beginPath(); c.rect(0, 0, W * 0.44, H); c.clip(); } placa(c, W, yo, y1, h, golpe((s - 0.35) / 0.35), -1); if (acostado) c.restore();
    if (acostado) { c.save(); c.beginPath(); c.rect(W * 0.56, 0, W * 0.44, H); c.clip(); } placa(c, W, el, y2, h, golpe((s - 0.75) / 0.35), 1); if (acostado) c.restore();
    const k = lim((s - 1.18) / 0.16); // el choque: entra grande y se asienta
    if (k > 0) {
      const yv = acostado ? y1 + h / 2 : (y1 + h + y2) / 2, r = u * 0.085, e = S.sinMover ? 1 : 1 + 1.6 * (1 - suave(k));
      c.save(); c.globalAlpha = k; c.translate(W / 2, yv); c.scale(e, e);
      c.fillStyle = 'rgba(7,9,10,0.92)'; c.beginPath(); c.arc(0, 0, r * 1.1, 0, TAU); c.fill(); cerco(c, 0, 0, r, 0.45 * (1 - suave((s - 1.35) / 0.4)), 0, u * 0.014, AMBAR); rotulo(c, 'VS', 0, r * 0.05, r * 1.05, r * 1.7, HUESO); c.restore();
      const o = 1 - lim((s - 1.25) / 0.45); if (o > 0 && !S.sinMover) { c.strokeStyle = `rgba(255,181,46,${0.6 * o})`; c.lineWidth = 2 + 6 * o; c.beginPath(); c.arc(W / 2, yv, r * (1.1 + 4 * (1 - o)), 0, TAU); c.stroke(); }
    }
    if (S.info.serie) { c.globalAlpha = suave((s - 1.5) / 0.3); rotulo(c, S.info.serie, W / 2, acostado ? H * 0.86 : y2 + h * 1.42, u * 0.044, W * 0.86, HUESO); c.globalAlpha = 1; }
  } else dibujarLista(c, W, H, s, l, u, acostado);
  // al terminar, el cerco se cierra y al abrir ya estás en tu puesto
  const z = suave((s - (PRESENTA - 0.32)) / 0.3); if (z > 0) { c.fillStyle = `rgba(5,7,8,${z})`; c.fillRect(0, 0, W, H); }
}
function dibujarLista(c, W, H, s, l, u, acostado) {
  if (s > 0.35) una('a', 'placa', [18]); if (s > 1.0) una('c', 'choque', [40, 30, 60]);
  const col = S.info.equipos ? [l.filter((j) => j.equipo === 0), l.filter((j) => j.equipo === 1)] : [l.filter((x, i) => i % 2 === 0), l.filter((x, i) => i % 2 === 1)];
  const h = Math.min(46, H * 0.056), y0 = H * (acostado ? 0.58 : 0.63), w = Math.min(W * 0.46, 300);
  col.forEach((g, e) => {
    if (S.info.equipos && g.length) { c.globalAlpha = suave((s - 0.3) / 0.3); rotulo(c, t('vs.equipo' + e).toUpperCase(), e ? W - 14 : 14, y0 - h * 0.45, h * 0.62, w, g[0].color, e ? 'right' : 'left'); c.globalAlpha = 1; }
    g.forEach((j, i) => {
      const k = golpe((s - 0.35 - 0.12 * (i * 2 + e)) / 0.3); if (k <= 0) return;
      const x = e ? W - w + (1 - k) * w : -(1 - k) * w, y = y0 + i * (h + 6);
      c.save(); c.globalAlpha = lim(k * 2); c.fillStyle = 'rgba(8,10,11,0.84)'; c.fillRect(x, y, w, h); c.fillStyle = j.color; c.fillRect(e ? x + w - 4 : x, y, 4, h);
      const r = h * 0.32, xi = e ? x + w - 16 - r : x + 16 + r; insignia(c, j.rango | 0, xi, y + h / 2, r);
      rotulo(c, String(j.nombre || '').toUpperCase(), e ? xi - r - 8 : xi + r + 8, y + h * 0.53, h * 0.46, w - r * 2 - 40, j.yo ? AMBAR : HUESO, e ? 'right' : 'left'); c.restore();
    });
  });
}
function dibujarCuenta(c, W, H) {
  const paso = CUENTA / 3, i = Math.min(2, Math.max(0, Math.floor(S.s / paso))), f = lim(S.s / paso - i), n = 3 - i, u = Math.min(W, H), x = W / 2, y = H * 0.5;
  una('n' + n, 'tic', [25]);
  const abre = 1 - suave(S.s / 0.3); if (abre > 0 && S.info.tipo === 'p') { c.fillStyle = `rgba(5,7,8,${abre})`; c.fillRect(0, 0, W, H); }
  // en cada número el cerco se cierra un paso más alrededor de tu mira
  const r = u * (0.36 - 0.075 * (i + golpe(f / 0.4))), k = S.sinMover ? 1 : golpe(f / 0.28), a = 1 - 0.55 * suave((f - 0.6) / 0.4);
  c.save(); c.globalAlpha = 0.95; cerco(c, x, y, r, 0.75 - 0.25 * (i + golpe(f / 0.4)), S.sinMover ? 0 : (1 - golpe(f / 0.5)) * 0.5, u * 0.016, i === 2 ? ROJO : AMBAR); c.restore();
  const lado = W > H; // de lado, encima de la mira no cabe: el número va a la izquierda
  c.save(); c.globalAlpha = a; c.translate(lado ? x - u * 0.62 : x, lado ? y : y - u * 0.60); c.scale(1.7 - 0.7 * k, 1.7 - 0.7 * k); rotulo(c, String(n), 0, 0, u * 0.30, W, HUESO); c.restore();
  letra(c, u * 0.046, 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalAlpha = 0.95; rotulo(c, S.info.apunta || t('gt.apunta'), x, y + u * (lado ? 0.43 : 0.45), u * 0.05, W * 0.86, HUESO);
  if (S.info.serie && S.info.tipo === 'c') rotulo(c, S.info.serie, x, lado ? y - u * 0.43 : y + u * 0.52, u * 0.05, W * 0.86, AMBAR); c.globalAlpha = 1;
}
function dibujarYa(c, W, H) {
  const u = Math.min(W, H), k = golpe(S.s / 0.2), o = 1 - suave((S.s - 0.55) / 0.35); if (o <= 0) { S.fase = ''; return; }
  c.save(); c.globalAlpha = o; if (!S.sinMover) cerco(c, W / 2, H / 2, u * (0.14 + 1.1 * golpe(S.s / 0.7)), 0.5, 0, u * 0.02 * o, AMBAR);
  c.translate(W / 2, W > H ? H * 0.17 : H * 0.5 - u * 0.52); c.scale(1.5 - 0.5 * k, 1.5 - 0.5 * k); rotulo(c, t('gt.ya').toUpperCase(), 0, 0, u * 0.19, W * 0.92, AMBAR); c.restore();
}
function dibujarToque(c, W, H, dt) {
  const q = S.toque; q.s += dt; const k = q.s / 0.24; if (k >= 1) { if (q.s > 0.5) S.toque = null; return; }
  const u = Math.min(W, H); c.save(); c.globalAlpha = 0.9 * (1 - k); cerco(c, W / 2, H / 2, u * (S.sinMover ? 0.12 : 0.19 - 0.07 * golpe(k)), 0.7 * (1 - k), 0, u * 0.009, q.cabeza ? AMBAR : HUESO); c.restore();
}
const DURA_BAJA = 1.55;
function dibujarBaja(c, W, H, dt) {
  const b = S.baja; b.s += dt; if (b.s > DURA_BAJA) { S.baja = null; return; }
  const u = Math.min(W, H), s = b.s, o = 1 - suave((s - (DURA_BAJA - 0.3)) / 0.3), k = S.sinMover ? 1 : golpe(s / 0.16), color = b.cabeza ? AMBAR : HUESO;
  // el cerco se cierra sobre la mira y se queda un instante cerrado
  c.save(); c.globalAlpha = o * (1 - suave((s - 0.45) / 0.25)); if (c.globalAlpha > 0.01) cerco(c, W / 2, H / 2, u * (0.30 - 0.185 * k), 0.85 * (1 - k), (1 - k) * 0.9, u * (b.cabeza ? 0.017 : 0.013), b.cabeza ? AMBAR : ROJO); c.restore();
  const y = H / 2 - u * (W > H ? 0.30 : 0.44), e = S.sinMover ? 1 : 1.35 - 0.35 * golpe((s - 0.05) / 0.18);
  c.save(); c.globalAlpha = o * lim((s - 0.04) / 0.08); c.translate(W / 2, y); c.scale(e, e);
  letra(c, u * 0.036, 800); c.textAlign = 'center'; c.textBaseline = 'middle';
  rotulo(c, t(b.fuera ? 'gt.fuera' : b.cabeza ? 'gt.cabeza' : 'gt.eliminado').toUpperCase(), 0, -u * 0.072, u * 0.044, W * 0.8, b.cabeza ? AMBAR : '#ff8a7d');
  const px = rotulo(c, String(b.nombre || '').toUpperCase(), 0, 0, u * 0.115, W * 0.84, color);
  const sub = [b.arma, b.d ? t('gt.metros', { n: Math.round(b.d) }) : ''].filter(Boolean).join(' · '); rotulo(c, sub, 0, px * 0.62 + u * 0.018, u * 0.040, W * 0.8, HUESO);
  if (b.extra) { const w = Math.min(W * 0.8, 40 + (letra(c, u * 0.05), ancho(c, b.extra))), yb = px * 0.62 + u * 0.085, q = golpe((s - 0.16) / 0.2); if (q > 0) { c.globalAlpha *= q; c.fillStyle = AMBAR; c.beginPath(); c.moveTo(-w / 2 + 8, yb - u * 0.036); c.lineTo(w / 2 + 8, yb - u * 0.036); c.lineTo(w / 2 - 8, yb + u * 0.036); c.lineTo(-w / 2 - 8, yb + u * 0.036); c.closePath(); c.fill(); c.fillStyle = '#14100a'; letra(c, u * 0.05); c.fillText(b.extra.toUpperCase(), 0, yb + 1, w - 20); } }
  c.restore();
}
function dibujarUltima(c, W, H, dt) { // las cuatro esquinas laten: no tapan nada y se ven de reojo
  S.ultima += dt; const m = 7, l = Math.min(W, H) * 0.17, a = S.sinMover ? 0.7 : 0.48 + 0.34 * Math.sin(S.ultima * 4.4);
  c.save(); c.strokeStyle = `rgba(224,47,36,${a})`; c.lineWidth = 5; c.lineCap = 'butt'; c.beginPath();
  for (const [x, y, p, q] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) { c.moveTo(x + p * l, y); c.lineTo(x, y); c.lineTo(x, y + q * l); } c.stroke();
  const o = 1 - suave((S.ultima - 1.7) / 0.4); if (o > 0) { const u = Math.min(W, H); c.globalAlpha = o * suave(S.ultima / 0.15); rotulo(c, t('gt.ultimaVida').toUpperCase(), W / 2, H * 0.5 + u * 0.46, u * 0.085, W * 0.86, '#ff6a5c'); }
  c.restore();
}
function dibujarCierre(c, W, H, dt) {
  S.cierre.s += dt; const s = S.cierre.s, u = Math.min(W, H); franjas(c, W, H, 1.25 * golpe(s / 0.3)); vineta(c, W, H, 0.55 * suave(s / 0.4));
  const k = S.sinMover ? 1 : golpe(s / 0.22); c.save(); c.globalAlpha = lim(s / 0.1); c.translate(W / 2, H * (W > H ? 0.76 : 0.72)); c.scale(1.5 - 0.5 * k, 1.5 - 0.5 * k); rotulo(c, t('vs.bajaFinal').toUpperCase(), 0, 0, u * 0.15, W * 0.9, AMBAR); c.restore();
}
function dibujarGanador(c, W, H, dt) {
  const s = S.s, g = S.ganador, u = Math.min(W, H), acostado = W > H; if (!g) return;
  // contraluz del color del ganador, y el piso se pierde detrás del panel
  c.save(); c.globalCompositeOperation = 'lighter'; const x = acostado ? W * 0.28 : W / 2, y = H * (acostado ? 0.45 : 0.24), l = c.createRadialGradient(x, y, 0, x, y, u * 0.75);
  c.globalAlpha = 0.20 * suave(s / 0.6); l.addColorStop(0, g.mio ? AMBAR : (g.ganador && g.ganador.color) || AMBAR); l.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = l; c.fillRect(0, 0, W, H); c.restore();
  vineta(c, W, H, 0.75);
  const f = acostado ? c.createLinearGradient(W * 0.40, 0, W * 0.62, 0) : c.createLinearGradient(0, H * 0.34, 0, H * 0.54); f.addColorStop(0, 'rgba(7,9,10,0)'); f.addColorStop(1, 'rgba(7,9,10,0.94)'); c.fillStyle = f; c.fillRect(0, 0, W, H);
  const z = 1 - suave(s / 0.4); if (z > 0) { c.fillStyle = `rgba(5,7,8,${z})`; c.fillRect(0, 0, W, H); }
}
/** Un cuadro, encima de todo lo del juego. */
export function encima(c, dt, W, H) {
  c.save();
  if (S.fase === 'presenta') dibujarPresenta(c, W, H);
  else if (S.fase === 'vital') { Vital.encima(c, W, H, cerco, suena); Vital.paso(dt); if (!Vital.estado.on) acabarVital(); }
  else {
    if (S.fase === 'cuenta') dibujarCuenta(c, W, H);
    else if (S.fase === 'ya') { S.s += dt; dibujarYa(c, W, H); }
    else if (S.fase === 'ganador') { S.s += dt; dibujarGanador(c, W, H, dt); }
    if (S.toque) dibujarToque(c, W, H, dt);
    if (S.fase !== 'ganador') { if (S.ultima && !S.cierre) dibujarUltima(c, W, H, dt); if (S.baja) dibujarBaja(c, W, H, dt); if (S.cierre) dibujarCierre(c, W, H, dt); }
  }
  c.restore();
}
/** ¿Se esconden los botones y barras del juego? */
export function contando() { return S.fase === 'cuenta'; }
export function sinHud() { return S.fase === 'presenta' || S.fase === 'ganador' || S.fase === 'vital'; }
