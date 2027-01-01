// Sonidos sintetizados con WebAudio (sin archivos externos): disparos por capas con eco,
// mecánica de recarga, casquillos, gemidos con formantes, impactos y latido con poca vida.
import { settings } from './settings.js';
import { haptico } from './fx-haptics.js';
import { generarDisparo, generarCola, generarPieza, recetaDe, CLAVES, CLASES_COLA, CLAVES_PIEZA, COLA_DE, VARIANTES, FREC, FREC_COLA } from './armas/sintesis.js';
import { iniciar3D, voz3D, tick3D as mover3D } from './armas/audio3d.js';
import { cam } from './world.js';
import { efectos } from './rendimiento.js';

let ctx = null;
let master = null, seco = null, reverb = null, eco = null, baja = null, tapon = null, grande = null;
let noiseBuf = null, crunch = null;
let groans = 0;

function impulso(seg, caida) {
  const n = Math.round(ctx.sampleRate * seg);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      lp += ((Math.random() * 2 - 1) - lp) * (0.35 - t * 0.25); // cola más oscura al final
      d[i] = lp * Math.pow(1 - t, caida) * (i < 40 ? i / 40 : 1);
    }
  }
  return b;
}

const VOL_GRANDE = 0.33; // con esto el golpe llega al tope sin recortarse
const ABIERTO = 20000; // Hz: el filtro deja pasar todo
const alArrancar = [];
/** Llama a f cuando haya sonido: ya, o con el primer toque. */
export function conAudio(f) { if (ctx) f(); else alArrancar.push(f); }
export function initAudio() {
  if (ctx) { reanudar(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.12;
    master = ctx.createGain();
    master.gain.value = settings.sonido ? 0.85 : 0;
    // todo lo de siempre pasa por aquí: una explosión lo baja medio segundo (baja) y, pegada a uno, lo tapa un instante (tapon)
    baja = ctx.createGain(); tapon = ctx.createBiquadFilter(); tapon.type = 'lowpass'; tapon.Q.value = 0.1; tapon.frequency.value = ABIERTO;
    master.connect(baja); baja.connect(tapon); tapon.connect(comp); comp.connect(ctx.destination);
    grande = ctx.createGain(); grande.gain.value = settings.sonido ? VOL_GRANDE : 0; grande.connect(comp); // la explosión misma, que no se baja a sí misma
    seco = ctx.createGain(); seco.connect(master);
    // reverberación por convolución con ruido generado
    reverb = ctx.createConvolver();
    reverb.buffer = impulso(1.6, 3.2);
    const wet = ctx.createGain(); wet.gain.value = 0.55;
    reverb.connect(wet); wet.connect(master);
    // eco lejano (rebote en edificios)
    eco = ctx.createDelay(1); eco.delayTime.value = 0.19;
    const fb = ctx.createGain(); fb.gain.value = 0.28;
    const ecoLp = ctx.createBiquadFilter(); ecoLp.type = 'lowpass'; ecoLp.frequency.value = 1400;
    const ecoOut = ctx.createGain(); ecoOut.gain.value = 0.35;
    eco.connect(ecoLp); ecoLp.connect(fb); fb.connect(eco); ecoLp.connect(ecoOut); ecoOut.connect(master);
    const len = ctx.sampleRate | 0;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // saturación suave para el golpe grave
    crunch = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; crunch[i] = Math.tanh(x * 2.6); }
    iniciar3D(ctx, seco, reverb);
    prepararDisparos();
    for (const f of alArrancar.splice(0)) f();
  } catch (e) { ctx = null; }
}

export function setSonido(on) {
  if (master) { master.gain.setTargetAtTime(on ? 0.85 : 0, ctx.currentTime, 0.02); grande.gain.setTargetAtTime(on ? VOL_GRANDE : 0, ctx.currentTime, 0.02); }
}
export function suspender() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }
// 'interrupted' es de iPhone: una llamada o Siri tomó el sonido.
export function reanudar() { if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) ctx.resume().catch(() => {}); }

function ok() { return ctx && settings.sonido && ctx.state === 'running'; }
function rnd(a, b) { return a + Math.random() * (b - a); }

// Tope de sonidos a la vez: una ráfaga con casquillos e impactos pasaba de 100 osciladores y en un celular lento
// el sonido se corta. Cada casilla guarda cuándo termina su sonido; si no hay libre, ese sonido no se crea.
const TOPE = [24, 36, 48]; // según la calidad (rendimiento.js)
const fines = new Float64Array(48);
/** ¿Cabe un sonido de t a t + dur? parte: fracción del tope que puede ocupar (los menos importantes, menos). */
function cabe(t, dur, parte) {
  const n = Math.round(TOPE[efectos()] * (parte || 1)), ya = ctx.currentTime;
  for (let i = 0; i < n; i++) if (fines[i] <= ya) { fines[i] = t + dur; return true; }
  return false;
}
/** Sonidos en curso (pruebas). */
export function sonidosActivos() { let n = 0; if (ctx) for (let i = 0; i < fines.length; i++) if (fines[i] > ctx.currentTime) n++; return n; }

// Salida con paneo y envíos opcionales a reverberación y eco.
function salida(pan, rev, ecoK) {
  let n = seco;
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(seco);
    n = p;
  }
  if (!rev && !ecoK) return n;
  const g = ctx.createGain();
  g.connect(n);
  if (rev) { const r = ctx.createGain(); r.gain.value = rev; g.connect(r); r.connect(reverb); }
  if (ecoK) { const e = ctx.createGain(); e.gain.value = ecoK; g.connect(e); e.connect(eco); }
  return g;
}

function ruido(t, dur, tipo, f0, f1, q, gain, dest, ataque) {
  if (!cabe(t, dur)) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = tipo; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + (ataque || 0.002));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(dest);
  src.start(t, Math.random() * 0.6, dur + 0.05);
}

function tono(t, dur, tipo, f0, f1, gain, dest, saturar) {
  if (!cabe(t, dur)) return;
  const o = ctx.createOscillator();
  o.type = tipo;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (saturar) {
    const ws = ctx.createWaveShaper(); ws.curve = crunch;
    o.connect(ws); ws.connect(g);
  } else o.connect(g);
  g.connect(dest);
  o.start(t); o.stop(t + dur + 0.05);
}

// Golpe metálico resonante (clics de mecanismos).
function clic(t, f, q, gain, dest, dur) {
  ruido(t, dur || 0.035, 'bandpass', f, f * 0.85, q, gain, dest, 0.0008);
}

// ------------------------------------------------------------------ disparos
// Se generan una vez (armas/sintesis.js) y se guardan. envío a [reverberación, eco] por arma.
const ENVIO = { pistola: [0.16, 0.12], escopeta: [0.26, 0.2], rifle: [0.13, 0.1], magnum: [0.28, 0.22], 'pistola:sil': [0.08, 0], 'rifle:sil': [0.08, 0] };
const tiros = new Map(); // 'clave|variante' -> AudioBuffer

// Sonido espacial barato (sirve para cualquier celular): paneo estéreo + la distancia apaga los agudos y el volumen.
// Con audífonos se nota mucho más de dónde viene cada cosa.
function espacial(pan, dist, rev, ecoK) {
  const d = Math.max(0, dist || 0);
  const dest = salida(pan, rev, ecoK);
  if (d < 1.5) return dest;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.value = Math.max(700, 16000 * Math.exp(-d / 7));
  const g = ctx.createGain(); g.gain.value = 1 / (1 + (d - 1.5) / 5);
  lp.connect(g); g.connect(dest);
  return lp;
}

function bufferDisparo(clave, v) {
  const k = clave + '|' + v;
  let b = tiros.get(k);
  if (!b) {
    const d = generarDisparo(clave, v);
    b = ctx.createBuffer(1, d.length, FREC);
    b.getChannelData(0).set(d);
    tiros.set(k, b);
  }
  return b;
}
const otros = new Map(); // colas de los tiros y piezas de metal: nombre -> AudioBuffer
function bufferOtro(k) {
  let b = otros.get(k);
  if (b || otros.has(k)) return b;
  const cola = CLASES_COLA.includes(k), d = cola ? generarCola(k) : [generarPieza(k)];
  b = d[0] ? ctx.createBuffer(d.length, d[0].length, cola ? FREC_COLA : FREC) : null;
  if (b) d.forEach((x, i) => b.getChannelData(i).set(x));
  otros.set(k, b);
  return b;
}
// De a uno por turno, para no congelar la pantalla al empezar.
function prepararDisparos() {
  const cola = [];
  for (let v = 0; v < VARIANTES; v++) for (const c of CLAVES) cola.push([c, v]);
  for (const k of [...CLASES_COLA, ...CLAVES_PIEZA]) cola.push([k]);
  const uno = () => {
    const x = cola.shift();
    if (!x || !ctx) return;
    try { if (x.length > 1) bufferDisparo(x[0], x[1]); else bufferOtro(x[0]); } catch (e) { return; }
    setTimeout(uno, 15);
  };
  setTimeout(uno, 0);
}
/** Toca una pieza ya hecha. Devuelve false si no existe. */
function pieza(nombre, dest, vol, retraso, tono) {
  const b = bufferOtro(nombre);
  if (!b) return false;
  const t = ctx.currentTime + (retraso || 0);
  if (!cabe(t, b.duration || 0.4)) return true;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = b; src.playbackRate.value = (tono || 1) * rnd(0.97, 1.03); g.gain.value = vol;
  src.connect(g); g.connect(dest); src.start(t);
  return true;
}
/** Guarda un sonido hecho en otro módulo. hacer() -> [canales]. false si el audio aún no arrancó. */
export function guardarSonido(nombre, hacer, frec) {
  if (!ctx) return false;
  if (otros.has(nombre)) return true;
  const d = hacer(), b = ctx.createBuffer(d.length, d[0].length, frec);
  d.forEach((x, i) => b.getChannelData(i).set(x)); otros.set(nombre, b);
  return true;
}
/** Toca un sonido guardado, desde donde está. o: { pan, dist, vol, rev, tono }. false si no se pudo. */
export function tocar(nombre, o) {
  if (!ok() || !otros.get(nombre)) return false;
  return pieza(nombre, espacial(o.pan, o.dist, o.rev || 0, 0), o.vol === undefined ? 1 : o.vol, 0, o.tono);
}
/**
 * Una explosión, por capas que se siguen: el golpe ya hecho (nombre), la cola con el eco del lugar y los restos que caen (restos).
 * Lo demás baja medio segundo para que se sienta grande sin subirle el volumen. o: { pan, dist (m), adentro, menor: otra igual acaba de sonar }.
 */
export function estallido(nombre, restos, o) {
  if (!ok() || !otros.get(nombre)) return false;
  const d = Math.max(0, o.dist), t = d / 340, k = 1 / (1 + Math.max(0, d - 1.5) / 14) * (o.menor ? 0.7 : 1), ya = ctx.currentTime + t; // el sonido tarda en llegar
  const lp = ctx.createBiquadFilter(), p = salida(o.pan * 0.6, o.adentro ? 0.75 : 0.4, o.adentro ? 0.1 : 0.55), g = ctx.createGain(); // p: lo que rebota; g: el golpe directo
  lp.type = 'lowpass'; lp.frequency.value = Math.max(1100, 17000 * Math.exp(-d / 11)); g.gain.value = 1; lp.connect(g); g.connect(grande);
  const q = ctx.createGain(); q.gain.value = 0.5; lp.connect(q); q.connect(p);
  pieza(nombre, lp, k, t, 0.94 + Math.random() * 0.12); pieza('larga', p, (o.adentro ? 2 : 2.8) * k, t + 0.03, o.adentro ? 0.9 : 0.68);
  if (!o.menor) pieza(restos, espacial(-o.pan * 0.4 + rnd(-0.3, 0.3), d * 0.6, 0.3, 0), 1.5, t + rnd(0.2, 0.34), rnd(0.9, 1.1));
  baja.gain.cancelScheduledValues(ya); baja.gain.setTargetAtTime(1 - 0.62 * k, ya, 0.012); baja.gain.setTargetAtTime(1, ya + 0.5, 0.16);
  if (d < 3.4 && settings.ensordece !== false) { const f = tapon.frequency; f.cancelScheduledValues(ya); f.setTargetAtTime(700 + 500 * d, ya + 0.06, 0.03); f.setTargetAtTime(ABIERTO, ya + 0.75, 0.3); } // oído tapado: suave, corto y sin pitido
  return true;
}
// La cola del último tiro: una sola a la vez. El tiro nuevo apaga la anterior y pone la suya, así que en una ráfaga
// nunca hay más de una (y la que se va), y al soltar el gatillo la última queda sonando entera.
let colaG = null;
function retumbo(id, vol) {
  const b = bufferOtro(COLA_DE[id] || 'media'), t = ctx.currentTime;
  if (colaG) colaG.gain.setTargetAtTime(0, t, 0.045);
  if (!b) return;
  const src = ctx.createBufferSource(), g = colaG = ctx.createGain();
  src.buffer = b; src.playbackRate.value = rnd(0.94, 1.06); g.gain.value = vol;
  src.connect(g); g.connect(master); src.start(t + 0.012);
  src.onended = () => { g.disconnect(); if (colaG === g) colaG = null; };
}

let varAnt = 0;
/**
 * Disparo propio, con muestras generadas (armas/sintesis.js): tres variantes por arma, nunca la misma
 * dos veces seguidas. opc.silenciador (o def.silenciador): versión con silenciador; las armas sin
 * receta silenciada usan el golpe sordo de disparoSilenciado().
 */
export function sfxDisparo(def, opc) {
  if (!ok()) return;
  const sil = !!((opc && opc.silenciador) || def.silenciador);
  const clave = recetaDe(def.id, sil, def);
  if (sil && !/:sil$/.test(clave)) { disparoSilenciado(def, ctx.currentTime); return; }
  varAnt = (varAnt + 1 + ((Math.random() * (VARIANTES - 1)) | 0)) % VARIANTES; // nunca la misma dos veces seguidas
  const src = ctx.createBufferSource();
  src.buffer = bufferDisparo(clave, varAnt);
  src.playbackRate.value = rnd(0.96, 1.04);
  const e = ENVIO[clave];
  src.connect(salida(0, e[0], e[1]));
  src.start();
  if (!sil) retumbo(clave, 1.5);
}

/**
 * Disparo de otro jugador (Guerra a distancia): la misma muestra, desde donde está. Un tiro se oye lejos, así que
 * la distancia pesa la mitad que en un zombi. voz: 0,85 a 1,18, el tono propio de cada rival (vozDe): en una sala
 * llena se reconoce quién dispara sin mirarlo. Al menos 35 ms entre uno y otro: una sala de 8 no satura el sonido.
 */
let lejosT = -1;
const VOCES = [1, 0.86, 1.14, 0.93, 1.07, 0.82, 1.2, 0.97];
/** El tono del arma de un jugador, siempre el mismo para el mismo identificador. */
export function vozDe(id) { let h = 0; const x = String(id); for (let i = 0; i < x.length; i++) h = (h * 31 + x.charCodeAt(i)) >>> 0; return VOCES[h % VOCES.length]; }
export function sfxDisparoLejos(def, pan, dist, voz) {
  if (!ok()) return;
  const t = ctx.currentTime;
  if (t - lejosT < 0.035 && t >= lejosT) return;
  lejosT = t;
  varAnt = (varAnt + 1 + ((Math.random() * (VARIANTES - 1)) | 0)) % VARIANTES;
  const clave = recetaDe(def.id, false, def), e = ENVIO[clave] || [0.3, 0.2];
  const b = bufferDisparo(clave, varAnt);
  if (!cabe(t, b.duration || 0.5)) return;
  const src = ctx.createBufferSource();
  src.buffer = b;
  src.playbackRate.value = rnd(0.97, 1.02) * (voz || 1);
  src.connect(espacial(pan, (dist || 0) * 0.5, Math.min(0.7, e[0] * 2.6), e[1] * 2));
  src.start();
}
/** Bala que pasa cerca. lejos: 0 (rozando) a 1. */
export function sfxSilbido(pan, lejos) {
  if (!ok()) return;
  const t = ctx.currentTime, k = 1 - 0.6 * Math.max(0, Math.min(1, lejos || 0));
  ruido(t + 0.02, 0.13, 'bandpass', 4200, 1100, 5, 0.5 * k, salida(pan, 0.06), 0.02);
}

function disparoSilenciado(def, t) {
  const v = rnd(0.94, 1.06);
  const fuerte = def.id === 'magnum' || def.id === 'escopeta';
  const d = salida(0, 0.1, 0.04);
  ruido(t, 0.05, 'bandpass', 1400 * v, 600, 1.2, fuerte ? 0.6 : 0.42, d, 0.001); // "fup" del gas
  ruido(t, 0.09, 'lowpass', 900 * v, 200, 0.9, fuerte ? 0.5 : 0.32, d, 0.002);
  tono(t, 0.07, 'sine', 180 * v, 70, fuerte ? 0.5 : 0.3, d, true);
  // el mecanismo se oye más que el disparo
  if (def.id === 'pistola') { clic(t + 0.03, 2600, 6, 0.3, seco); clic(t + 0.055, 1700, 5, 0.24, seco); }
  else if (def.id === 'rifle') clic(t + 0.025, 3000, 7, 0.22, seco, 0.025);
  else clic(t + 0.02, 2000, 5, 0.25, seco, 0.03);
}

export function sfxVacio() {
  haptico('vacio');
  if (!ok()) return;
  const t = ctx.currentTime;
  clic(t, 3400, 9, 0.5, seco, 0.03);
  clic(t + 0.012, 1800, 6, 0.25, seco, 0.04);
}

// ------------------------------------------------------------------ mecánica (la anima gun.js)
let porArma = false;
export function usarMecanicaArma(v) { porArma = v !== false; }

export function sfxMecanica(nombre) {
  porArma = true;
  if (!ok()) return;
  const t = ctx.currentTime;
  const d = salida(0.1, 0.12);
  if (nombre === 'casquillos') { for (let i = 0; i < 6; i++) tintineo(t + 0.15 + Math.random() * 0.35, 0.3, d); return; }
  if (nombre === 'cargadorFuera') pieza('cargadorCae', d, 0.5, 0.42);
  if (!pieza(nombre, d, 0.8)) clic(t, 2000, 6, 0.4, d);
}

// Fallback si nadie anima la recarga (se mantiene la API anterior).
export function sfxRecarga(fase) {
  if (porArma || !ok()) return;
  sfxMecanica(fase === 0 ? 'cargadorFuera' : 'cargadorDentro');
}

const ARMONICOS = [[1, 1], [2.71, 0.5], [4.1, 0.3]];
function tintineo(t, vol, d) {
  const f = rnd(3800, 6200);
  for (const [k, a] of ARMONICOS) {
    if (!cabe(t, 0.25, 0.4)) return;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * k;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * a * 0.12, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + rnd(0.08, 0.18) / k);
    o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.25);
  }
}

// Casquillo que cae al suelo (tipo 'metal' | 'escopeta').
// pan y vol opcionales: los casquillos con física suenan al tocar el piso, desde donde cayeron.
export function sfxCasquillo(tipo, retraso, pan, vol) {
  if (!ok()) return;
  const t = ctx.currentTime + (retraso === undefined ? rnd(0.32, 0.5) : retraso);
  let d = salida(pan === undefined ? 0.45 : pan, 0.05);
  if (vol !== undefined) { const g = ctx.createGain(); g.gain.value = Math.max(0.05, Math.min(1, vol)); g.connect(d); d = g; }
  if (tipo === 'escopeta') {
    ruido(t, 0.05, 'bandpass', 700, 500, 3, 0.18, d);
    ruido(t + 0.13, 0.04, 'bandpass', 650, 450, 3, 0.1, d);
  } else {
    tintineo(t, 0.55, d);
    tintineo(t + rnd(0.09, 0.14), 0.3, d);
    if (Math.random() < 0.6) tintineo(t + rnd(0.2, 0.28), 0.15, d);
  }
}

export function sfxCambio() {
  haptico('cambio');
  if (!ok()) return;
  const t = ctx.currentTime;
  ruido(t, 0.12, 'bandpass', 700, 400, 1.5, 0.18, seco, 0.02); // tela / funda
  clic(t + 0.1, 1800, 6, 0.35, seco);
  clic(t + 0.16, 2600, 8, 0.3, seco, 0.03);
}

// ------------------------------------------------------------------ impactos y zombis
let impT = -1, impN = 0, impCab = false;
export function sfxImpacto(cabeza, pan, dist) {
  if (!ok()) return;
  const t = ctx.currentTime;
  // los 8 perdigones de la escopeta dan a la vez: suenan dos impactos (y el de cabeza), no ocho encimados
  if (t - impT > 0.03 || t < impT) { impT = t; impN = 0; impCab = false; }
  if (impN >= 2 && (!cabeza || impCab)) return;
  impN++; if (cabeza) impCab = true;
  const d = espacial(pan, dist, 0.05);
  // golpe en carne: grave apagado
  tono(t, 0.09, 'sine', 140, 60, 0.35, d);
  ruido(t, 0.08, 'lowpass', 900, 200, 1.5, 0.35, d);
  if (cabeza) {
    ruido(t, 0.05, 'bandpass', 2200, 1400, 3, 0.35, d, 0.0005); // crujido
    // confirmación metálica tipo "ding"
    tono(t + 0.01, 0.16, 'triangle', 2350, 2300, 0.09, seco);
    tono(t + 0.01, 0.12, 'sine', 4700, 4600, 0.03, seco);
  } else {
    tono(t, 0.04, 'triangle', 1500, 1300, 0.04, seco);
  }
}

const VOCALES = {
  u: [320, 800, 2300], o: [480, 900, 2500], a: [740, 1150, 2500], e: [550, 1700, 2500],
};
const LISTA_V = ['u', 'o', 'a', 'e'];

// Gemido con fuente glotal + 3 formantes que se deslizan entre vocales.
// e: el zombi que gime. Con él, el sonido sale de donde está y lo sigue si se mueve o si giras.
export function sfxGemido(tipo, pan, vol, e) {
  if (!ok() || groans >= 3) return;
  groans++;
  const t = ctx.currentTime;
  const runner = tipo === 'runner', brute = tipo === 'brute';
  const base = runner ? rnd(150, 210) : brute ? rnd(52, 68) : rnd(82, 112);
  const dur = (runner ? 0.6 : brute ? 1.5 : 1.2) + Math.random() * 0.5;
  const v = Math.max(0.02, Math.min(0.55, vol));
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(base, t);
  o.frequency.linearRampToValueAtTime(base * rnd(1.1, 1.35), t + dur * 0.3);
  o.frequency.exponentialRampToValueAtTime(base * 0.65, t + dur);
  // temblor irregular de la voz
  const lfo = ctx.createOscillator(); lfo.frequency.value = rnd(4, 11);
  const lfoG = ctx.createGain(); lfoG.gain.value = base * (runner ? 0.12 : 0.07);
  lfo.connect(lfoG); lfoG.connect(o.frequency);
  // respiración ronca
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = runner ? 2500 : 1200; nf.Q.value = 0.8;
  const ng = ctx.createGain(); ng.gain.value = runner ? 0.5 : 0.28;
  src.connect(nf); nf.connect(ng);
  const fuente = ctx.createGain(); fuente.gain.value = 1;
  if (brute) { const ws = ctx.createWaveShaper(); ws.curve = crunch; o.connect(ws); ws.connect(fuente); } else o.connect(fuente);
  ng.connect(fuente);
  // formantes
  const v0 = VOCALES[LISTA_V[(Math.random() * 4) | 0]], v1 = VOCALES[LISTA_V[(Math.random() * 4) | 0]];
  const esc = runner ? 1.15 : brute ? 0.82 : 1;
  const sum = ctx.createGain();
  const ganF = [1, 0.55, 0.22];
  for (let i = 0; i < 3; i++) {
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = [6, 9, 12][i];
    f.frequency.setValueAtTime(v0[i] * esc, t);
    f.frequency.linearRampToValueAtTime(v1[i] * esc, t + dur * 0.7);
    const g = ctx.createGain(); g.gain.value = ganF[i];
    fuente.connect(f); f.connect(g); g.connect(sum);
  }
  // la distancia apaga los agudos
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900 + 5000 * v;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(v * 1.6, t + (runner ? 0.05 : 0.18));
  env.gain.setValueAtTime(v * 1.6, t + dur * 0.55);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  sum.connect(lp); lp.connect(env); env.connect((e && voz3D(e, cam.yaw, dur, 0.25)) || salida(pan, 0.25));
  o.start(t); lfo.start(t); src.start(t, Math.random() * 0.5, dur + 0.1);
  o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  o.onended = () => { groans = Math.max(0, groans - 1); };
}

// Pisada pesada del bruto. e: el zombi (con dirección 3D si hay audífonos) o la distancia en metros.
export function sfxPisada(pan, vol, e) {
  if (!ok()) return;
  const t = ctx.currentTime;
  const obj = e && typeof e === 'object';
  const d = (obj && voz3D(e, cam.yaw, 0.4, 0.15)) || espacial(pan, obj ? e.d : e, 0.15);
  const v = Math.max(0.05, Math.min(1, vol));
  tono(t, 0.22, 'sine', 70, 32, 0.6 * v, d, true);
  ruido(t, 0.14, 'lowpass', 500, 90, 1, 0.35 * v, d);
}

/** Pie que se arrastra (caminante) o paso rápido (corredor). */
function sfxPaso(e, vol) {
  const d = voz3D(e, cam.yaw, 0.35, 0.12);
  if (!d) return;
  const t = ctx.currentTime;
  if (e.T.id === 'runner') {
    ruido(t, 0.05, 'bandpass', 900 * rnd(0.85, 1.15), 380, 1.4, 0.5 * vol, d);
    tono(t, 0.05, 'sine', 130, 70, 0.4 * vol, d);
  } else {
    ruido(t, 0.2, 'bandpass', 1500 * rnd(0.8, 1.2), 600, 0.9, 0.34 * vol, d, 0.06);
    tono(t + 0.17, 0.06, 'sine', 105, 60, 0.4 * vol, d);
  }
}
/** Respiración ronca de un zombi que está cerca y a tu espalda: es el aviso para voltear. */
function sfxAliento(e, vol) {
  const d = voz3D(e, cam.yaw, 0.9, 0.05);
  if (!d) return;
  const t = ctx.currentTime;
  ruido(t, 0.38, 'bandpass', 700, 1300, 2.2, 0.5 * vol, d, 0.2);
  ruido(t + 0.42, 0.4, 'bandpass', 1100, 420, 2, 0.6 * vol, d, 0.08);
}
/**
 * Sonido con dirección: llamar en cada cuadro de juego con los zombis. Mueve las voces que están
 * sonando y agrega los pasos de los tres más cercanos.
 */
export function tick3D(enemigos, dt) {
  if (!ok()) return;
  mover3D(enemigos, cam.yaw, dt, sfxPaso, sfxAliento);
}

export function sfxDano() {
  if (!ok()) return;
  const t = ctx.currentTime;
  tono(t, 0.3, 'sine', 120, 42, 0.85, seco, true);
  ruido(t, 0.22, 'lowpass', 900, 120, 1, 0.5, seco);
  ruido(t, 0.12, 'bandpass', 2600, 1500, 2, 0.18, seco); // arañazo
  ruido(t, 0.1, 'bandpass', 1300, 520, 1.2, 0.5, seco); // lo que sí alcanza a dar el parlante de un celular
}

// Latido grave "lub-dub".
export function sfxLatido(intensidad) {
  if (!ok()) return;
  const t = ctx.currentTime;
  const v = 0.35 + 0.5 * Math.max(0, Math.min(1, intensidad === undefined ? 1 : intensidad));
  tono(t, 0.16, 'sine', 62, 40, 0.9 * v, seco);
  tono(t + 0.2, 0.14, 'sine', 56, 38, 0.65 * v, seco);
}

// Llamar cada cuadro con la vida actual: late más rápido por debajo del 30 %.
let proxLatido = 0;
export function latidoSalud(hp, max) {
  if (!ctx) return;
  const k = max > 0 ? hp / max : 1;
  if (hp <= 0 || k >= 0.3) { proxLatido = 0; return; }
  const now = ctx.currentTime;
  if (now < proxLatido) return;
  const urg = 1 - k / 0.3;
  sfxLatido(urg);
  haptico('latido'); // el corazón también se siente en la mano
  proxLatido = now + 0.95 - 0.4 * urg;
}

export function sfxOleada() {
  if (!ok()) return;
  const t = ctx.currentTime;
  const d = salida(0, 0.4);
  tono(t, 1.4, 'sawtooth', 55, 52, 0.18, d);
  tono(t, 1.4, 'sine', 82, 80, 0.25, d);
  ruido(t, 1.2, 'bandpass', 300, 120, 2, 0.12, d, 0.2);
}

export function sfxAviso() {
  if (!ok()) return;
  const t = ctx.currentTime;
  tono(t, 0.12, 'square', 880, 880, 0.12, seco);
  tono(t + 0.16, 0.12, 'square', 1175, 1175, 0.12, seco);
}

// Confirmación de baja.
export function sfxBaja() {
  if (!ok()) return;
  const t = ctx.currentTime;
  // un instante después del tiro y con fuerza: al mismo tiempo y a 0,07 quedaba tapada por el disparo
  tono(t + 0.05, 0.11, 'triangle', 1400, 1900, 0.4, seco);
  tono(t + 0.13, 0.2, 'triangle', 2100, 2200, 0.35, seco);
}

// ------------------------------------------------------------------ granadas, bengalas y curación
// Ruido largo (en bucle) para estruendos de más de medio segundo.
function ruidoLargo(t, dur, tipo, f0, f1, q, gain, dest, ataque) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf; src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = tipo; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + (ataque || 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(dest);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
}

/** Explosión de granada. pan: -1..1; dist: metros (más lejos, más sorda y suave). */
export function sfxExplosion(pan, dist) {
  if (!ok()) return;
  const t = ctx.currentTime;
  const k = Math.max(0.25, Math.min(1, 1.4 - (dist || 0) / 14));
  const d = salida(pan * 0.7, 0.7, 0.6);
  ruido(t, 0.02, 'highpass', 5000, 2500, 0.7, 0.9 * k, d, 0.0004);           // chasquido
  ruidoLargo(t, 1.7, 'lowpass', 2600 * k, 90, 0.9, 1.0 * k, d, 0.003);       // estruendo
  tono(t, 0.9, 'sine', 70, 22, 1.0 * k, d, true);                           // golpe grave
  tono(t + 0.01, 0.5, 'sine', 140, 40, 0.5 * k, d, true);
  ruidoLargo(t + 0.08, 1.2, 'bandpass', 900, 200, 1.2, 0.25 * k, d, 0.05);   // escombros
  for (let i = 0; i < 5; i++) clic(t + 0.25 + Math.random() * 0.7, 900 + Math.random() * 1600, 4, 0.12 * k, d, 0.04);
}

/** Pasador de la granada / tapa de la bengala. */
export function sfxPin() {
  if (!ok()) return;
  const t = ctx.currentTime;
  clic(t, 3400, 8, 0.35, seco, 0.03);
  tono(t + 0.02, 0.35, 'sine', 4200, 4100, 0.05, seco);
  clic(t + 0.09, 2200, 6, 0.25, seco, 0.03);
}

/** Lanzamiento (silbido corto del brazo). */
export function sfxLanzar() {
  haptico('lanzar');
  if (!ok()) return;
  const t = ctx.currentTime;
  ruido(t, 0.22, 'bandpass', 600, 1800, 1.5, 0.22, seco, 0.04);
}

/** Rebote metálico contra el piso. vol 0..1 */
export function sfxRebote(pan, vol) {
  if (!ok()) return;
  const t = ctx.currentTime;
  const d = salida(pan, 0.2);
  const v = Math.max(0.05, Math.min(1, vol));
  clic(t, 1800 + Math.random() * 600, 5, 0.3 * v, d, 0.05);
  tono(t, 0.08, 'triangle', 380, 260, 0.15 * v, d);
}

/** Pitido de la granada cocinada que está por explotar. */
export function sfxPitido() {
  haptico('pitido');
  if (!ok()) return;
  tono(ctx.currentTime, 0.05, 'square', 2200, 2200, 0.06, seco);
}

/** Bengala encendiéndose (siseo). */
export function sfxBengala(pan) {
  if (!ok()) return;
  const t = ctx.currentTime;
  const d = salida(pan, 0.25);
  ruidoLargo(t, 2.2, 'highpass', 3000, 1600, 0.8, 0.28, d, 0.05);
  ruido(t, 0.1, 'bandpass', 1200, 600, 2, 0.3, d);
}

/** Venda (tela que se rasga) o botiquín (cierre y clic). */
export function sfxCura(tipo) {
  if (!ok()) return;
  const t = ctx.currentTime;
  if (tipo === 'botiquin') { clic(t, 1500, 4, 0.25, seco, 0.05); clic(t + 0.12, 1100, 4, 0.2, seco, 0.05); return; }
  for (let i = 0; i < 3; i++) ruido(t + i * 0.13, 0.11, 'bandpass', 2800 + i * 300, 1400, 1.4, 0.18, seco, 0.01);
}

/** Curación lista. */
export function sfxCurado() {
  if (!ok()) return;
  const t = ctx.currentTime;
  tono(t, 0.18, 'sine', 660, 660, 0.08, seco);
  tono(t + 0.12, 0.26, 'sine', 990, 990, 0.07, seco);
}

/** Herida nueva (punzada). */
export function sfxHerida() {
  if (!ok()) return;
  const t = ctx.currentTime;
  tono(t, 0.25, 'sawtooth', 300, 120, 0.1, seco);
  ruido(t, 0.18, 'bandpass', 1800, 900, 3, 0.12, seco);
}

// Contexto y salida general para sonidos de ambiente de los escenarios (escenarios.js).
// La salida respeta el ajuste de sonido. null si el audio aún no se inició.
export function salidaAmbiente() { return ctx && master ? { ctx, salida: master, ruido: noiseBuf } : null; }

// ------------------------------------------------------------------ polígono
/** Impacto en un blanco: 'acero' (campanazo metálico), 'papel' o 'carton' (golpe seco). */
export function sfxBlanco(tipo, pan, dist) {
  if (!ok()) return;
  const t = ctx.currentTime;
  const d = espacial(pan, dist, tipo === 'acero' ? 0.4 : 0.1, tipo === 'acero' ? 0.2 : 0);
  if (tipo === 'acero') {
    const f = rnd(1100, 1500);
    for (const [k, a, dur] of [[1, 0.5, 0.9], [2.32, 0.28, 0.6], [3.9, 0.14, 0.35], [5.4, 0.08, 0.2]]) tono(t, dur, 'sine', f * k, f * k * 0.995, a, d);
    ruido(t, 0.02, 'highpass', 5000, 3000, 0.8, 0.4, d, 0.0005);
  } else {
    ruido(t, 0.05, 'bandpass', tipo === 'papel' ? 2400 : 900, 500, 1.4, 0.5, d, 0.001);
    tono(t, 0.06, 'sine', 160, 80, 0.25, d);
  }
}
/** Le diste a un rival: un golpe corto y agudo que se oye por encima del propio disparo, también en el parlante del celular. */
let disteT = -1;
export function sfxDiste() {
  if (!ok()) return;
  const t = ctx.currentTime;
  if (t - disteT < 0.05 && t >= disteT) return; // los perdigones de la escopeta suenan una vez
  disteT = t;
  tono(t + 0.04, 0.07, 'triangle', 2600, 2000, 0.4, seco);
}
/** Bala en el casco de un rival: el «clinc» que confirma el tiro a la cabeza. */
export function sfxCasco(pan, dist) {
  if (!ok()) return;
  const t = ctx.currentTime, d = espacial(pan, (dist || 0) * 0.4, 0.25, 0.1), f = rnd(1750, 2050);
  for (const [k, a, dur] of [[1, 0.42, 0.34], [1.62, 0.3, 0.26], [2.71, 0.2, 0.18], [4.2, 0.1, 0.1]]) tono(t, dur, 'sine', f * k, f * k * 0.992, a, d);
  ruido(t, 0.018, 'highpass', 5200, 3000, 0.8, 0.6, d, 0.0004);
}
/** Blanco que cae al piso. */
export function sfxBlancoCae(tipo, pan, dist) {
  if (!ok()) return;
  const t = ctx.currentTime;
  const d = espacial(pan, dist, 0.2);
  ruido(t, 0.12, 'lowpass', tipo === 'acero' ? 2400 : 700, 120, 1, 0.45, d, 0.003);
  tono(t, 0.15, 'sine', 95, 45, 0.35, d, true);
}
/** Le diste a un rehén: zumbido de error. */
export function sfxRehen() {
  if (!ok()) return;
  const t = ctx.currentTime;
  tono(t, 0.32, 'square', 150, 140, 0.18, seco);
  tono(t, 0.32, 'square', 157, 147, 0.14, seco);
}
/** Estrella ganada (n = 1, 2, 3: cada una más aguda). */
export function sfxEstrella(n) {
  if (!ok()) return;
  const t = ctx.currentTime;
  const f = [660, 880, 1175][Math.max(0, Math.min(2, (n | 0) - 1))];
  tono(t, 0.5, 'triangle', f, f, 0.22, salida(0, 0.4));
  tono(t + 0.03, 0.45, 'sine', f * 2, f * 2, 0.08, salida(0, 0.4));
}
/** Blanco que aparece (polígono, nivel de reacción). */
export function sfxAparece(pan) {
  if (!ok()) return;
  const t = ctx.currentTime;
  const d = salida(pan, 0.1);
  ruido(t, 0.08, 'bandpass', 600, 1400, 2, 0.25, d, 0.01);
  clic(t + 0.07, 1800, 6, 0.2, d, 0.03);
}

/** Golpe cuerpo a cuerpo. fase 0 = el movimiento en el aire; 1 = conecta. */
export function sfxGolpe(tipo, fase) {
  if (!ok()) return;
  const t = ctx.currentTime, d = salida(tipo === 'puno' ? -0.2 : 0.1, 0.08), patada = tipo === 'patada';
  if (!fase) { ruido(t, 0.16, 'bandpass', patada ? 380 : 620, patada ? 1300 : 2100, 1.3, 0.3, d, 0.05); return; }
  tono(t, patada ? 0.2 : 0.13, 'sine', patada ? 120 : 165, 48, patada ? 0.95 : 0.7, d, true); // golpe en el cuerpo
  ruido(t, 0.09, 'lowpass', 1300, 260, 1.2, 0.55, d);
  ruido(t + 0.01, 0.05, 'bandpass', 2300, 1500, 2.6, 0.22, d);
  if (tipo === 'cachazo' || tipo === 'culatazo') { clic(t, 1500, 6, 0.4, d, 0.05); clic(t + 0.03, 2500, 8, 0.2, d, 0.04); } // el arma
}

/** Barricada de «Cúbrete»: golpe seco de lámina. fuerza 0..1: al ponerla, o una bala que pega en ella. */
export function sfxBarricada(pan, fuerza) {
  if (!ok()) return;
  const t = ctx.currentTime, v = Math.max(0.1, Math.min(1, fuerza)), d = salida(pan, 0.15);
  tono(t, 0.12, 'triangle', 210, 90, 0.4 * v, d); clic(t, 1250, 5, 0.3 * v, d, 0.06);
  ruido(t, 0.07, 'bandpass', 900, 380, 1.4, 0.35 * v, d);
}

/** Subir de nivel un arma: tres golpes de metal y un acorde corto. */
export function sfxNivel() {
  haptico('nivel');
  if (!ok()) return;
  const t = ctx.currentTime, d = salida(0, 0.3);
  clic(t, 1900, 7, 0.4, d, 0.05); clic(t + 0.09, 2500, 8, 0.45, d, 0.05); clic(t + 0.18, 3100, 9, 0.5, d, 0.05);
  for (const [i, f] of [392, 523.3, 784].entries()) tono(t + 0.2 + i * 0.05, 0.5, 'triangle', f, f, 0.09, d);
}
