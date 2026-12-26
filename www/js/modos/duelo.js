// Guerra a distancia: lo que hace entendible un duelo contra alguien que no está en el cuarto.
//   - los disparos ajenos se oyen desde donde salen y dejan una trazadora; si pasan cerca, silban y una marca ámbar
//     en la mira dice de dónde vienen (la roja es de daño);
//   - cuentas de cada vida: cuánto le quité, cuánto me quitó y con qué me eliminó;
//   - racha, venganza y marcador de la serie de revanchas de esta sala.
// Aquí no se decide nada de la partida: versus.js manda. No importa versus.js (se lo pasan en 'o').
import { cam, proyectar } from '../world.js';
import { rend } from '../rendimiento.js';
import * as S from '../audio.js';
import { disparoDesde, Des } from '../fx.js';
import { wrap } from '../aim.js';

const ALTO_ARMA = 1.35, OJOS = 1.6, ALCANCE = 34;
const ESTELA = 7, VELOCIDAD = 190; // m y m/s de la trazadora: se alcanza a ver y no parece un láser
export const PRESENTA = 2.8, CUENTA = 2.4; // s: presentación de los rivales y cuenta para salir (guerra/teatro.js)
export const CERCA = 1.4;          // m: un tiro que pasa a menos de esto silba

// ------------------------------------------------------------ trazadoras (reserva fija, sin basura)
const MAX = 14, B = [];
for (let i = 0; i < MAX; i++) B.push({ vivo: false, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, t: 0, color: '' });
let bn = 0;
const espera = []; // tiros de una misma pose que faltan por sonar: { en, f, def, pitch, rumbo }

/** Distancia (m) de un punto P a la semirrecta que sale de O con dirección unitaria D; Infinity si queda detrás. */
export function distanciaARayo(ox, oy, oz, dx, dy, dz, px, py, pz) {
  const k = (px - ox) * dx + (py - oy) * dy + (pz - oz) * dz;
  if (k <= 0) return Infinity;
  return Math.hypot(ox + dx * k - px, oy + dy * k - py, oz + dz * k - pz);
}

/**
 * Otro jugador disparó n veces desde su última pose. f: ficha (x, z, ta, tp); def: su arma; o: { yo:{x,z}, off, amigo, vivo }.
 * El primero suena ya; los demás, separados por la cadencia de su arma (la pose va cada 125 ms y los junta).
 */
export function disparoAjeno(f, def, n, o) {
  const tiros = Math.max(1, Math.min(4, n | 0));
  const ahora = performance.now();
  for (let i = 0; i < tiros; i++) {
    if (i === 0) soltar(f, def, o);
    else if (espera.length < 12) espera.push({ en: ahora + i * Math.min(110, def.cadencia * 1000), f, def });
  }
}
function soltar(f, def, o) {
  const cp = Math.cos(f.tp || 0), dx = Math.sin(f.ta) * cp, dz = Math.cos(f.ta) * cp, dy = Math.sin(f.tp || 0);
  const rx = f.x - o.yo.x, rz = f.z - o.yo.z, d = Math.hypot(rx, rz);
  const rumbo = wrap(Math.atan2(rx, rz) - o.off); // en el marco de la cámara
  const pan = Math.sin(wrap(rumbo - cam.yaw));
  S.sfxDisparoLejos(def, pan, d, S.vozDe(f.id));
  const b = B[bn]; bn = (bn + 1) % MAX;
  b.vivo = true; b.t = 0; b.color = o.amigo ? '150,205,255' : '255,214,140';
  // sale del cañón del soldado, no de su centro
  b.x = f.x + dx * 0.5; b.z = f.z + dz * 0.5; b.y = ALTO_ARMA; b.dx = dx; b.dy = dy; b.dz = dz;
  if (o.amigo || !o.vivo) return;
  const cerca = distanciaARayo(b.x, b.y, b.z, dx, dy, dz, o.yo.x, OJOS - 0.4, o.yo.z);
  if (cerca < CERCA) { S.sfxSilbido(pan, cerca / CERCA); disparoDesde(rumbo); if (Des.m) Des.m.tiroAjeno(rumbo); }
}

/** Cada cuadro. o: como en disparoAjeno; amigo(id) dice si es de mi equipo. */
export function actualizar(dt, o, amigo) {
  if (espera.length) {
    const ahora = performance.now();
    for (let i = 0; i < espera.length; i++) {
      const e = espera[i];
      if (e.en > ahora) continue;
      espera.splice(i--, 1);
      o.amigo = amigo(e.f.id);
      if (e.f.vivo && e.f.conectado) soltar(e.f, e.def, o);
    }
  }
  for (let i = 0; i < MAX; i++) { const b = B[i]; if (b.vivo) { b.t += dt; if (b.t * VELOCIDAD - ESTELA > ALCANCE) b.vivo = false; } }
}
const p1 = { x: 0, y: 0, d: 0, s: 0 }, p2 = { x: 0, y: 0, d: 0, s: 0 };
/** aLocal(x, z) -> [x, z] del marco de la cámara (versus.js). */
export function dibujar(ctx, aLocal) {
  let abierto = false;
  for (let i = 0; i < MAX; i++) {
    const b = B[i];
    if (!b.vivo) continue;
    const hasta = Math.min(ALCANCE, b.t * VELOCIDAD + 1.5), desde = Math.max(0, b.t * VELOCIDAD - ESTELA);
    let a = desde, c = hasta;
    if (!punto(b, a, aLocal, p1)) { // la cola quedó detrás de mí: se recorta donde se empieza a ver
      let lo = a, hi = c; if (!punto(b, c, aLocal, p2)) continue;
      for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (punto(b, m, aLocal, p1)) hi = m; else lo = m; }
      a = hi; if (!punto(b, a, aLocal, p1)) continue;
    } else if (!punto(b, c, aLocal, p2)) {
      let lo = a, hi = c;
      for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (punto(b, m, aLocal, p2)) lo = m; else hi = m; }
      c = lo; if (!punto(b, c, aLocal, p2)) continue;
    }
    if (!abierto) { ctx.save(); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter'; abierto = true; }
    const g = Math.max(1, Math.min(5, 14 / Math.max(1, p2.d)));
    if (rend.escalon < 3) { ctx.strokeStyle = `rgba(${b.color},0.22)`; ctx.lineWidth = g * 3; linea(ctx); }
    ctx.strokeStyle = `rgba(${b.color},0.9)`; ctx.lineWidth = g; linea(ctx);
  }
  if (abierto) ctx.restore();
}
function linea(ctx) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
function punto(b, k, aLocal, sale) {
  const l = aLocal(b.x + b.dx * k, b.z + b.dz * k);
  return proyectar(l[0], b.y + b.dy * k - OJOS, l[1], sale, 0.25);
}
/** Para pruebas: trazadoras en vuelo. */
export function trazadoras() { return B.reduce((n, b) => n + (b.vivo ? 1 : 0), 0); }

// ------------------------------------------------------------ cuentas de cada vida
const cuentas = new Map(); // id -> { di, nd: daño y aciertos que le hice en su vida actual; re, nr: los que me hizo en la mía }
export function cuenta(id) {
  let c = cuentas.get(id);
  if (!c) { c = { di: 0, nd: 0, re: 0, nr: 0 }; cuentas.set(id, c); }
  return c;
}
export function leDi(id, d) { const c = cuenta(id); c.di += d; c.nd++; }
export function meDio(id, d) { const c = cuenta(id); c.re += d; c.nr++; }
/** Cayó otro: sus cuentas empiezan de cero. */
export function cayo(id) { const c = cuenta(id); c.di = 0; c.nd = 0; }
/** Reaparecí: lo que me hicieron en la vida anterior ya se contó. */
export function volvi() { for (const c of cuentas.values()) { c.re = 0; c.nr = 0; } }

// ------------------------------------------------------------ racha y venganza
const racha = { n: 0, meElimino: '' };
/** Eliminé a alguien. Devuelve '' o la clave del texto que lo celebra, con n = bajas sin caer. */
export function miBaja(id) {
  racha.n++;
  const venganza = racha.meElimino === id;
  if (venganza) racha.meElimino = '';
  return { clave: racha.n >= 3 ? 'vs.racha' : racha.n === 2 ? 'vs.doble' : venganza ? 'vs.venganza' : '', n: racha.n };
}
export function cai(by) { racha.n = 0; racha.meElimino = by || ''; }

// Lo que hice en la partida, para las medallas del final.
export const hechos = { tiros: 0, aciertos: 0, cabezas: 0, racha: 0, lejos: 0, dano: 0 };
const ultimoTiro = new Map(); // id -> cómo le di la última vez { cabeza, arma, d }
export function acerte(id, a, d) { hechos.aciertos++; hechos.dano += a.dano; ultimoTiro.set(id, { cabeza: !!a.cabeza, arma: a.arma, d }); }
/** Eliminé a alguien con esa arma: cómo fue. */
export function remate(id, arma) {
  const u = ultimoTiro.get(id), mio = u && u.arma === arma ? u : { cabeza: false, arma, d: 0 };
  if (mio.cabeza) hechos.cabezas++;
  hechos.lejos = Math.max(hechos.lejos, mio.d); hechos.racha = Math.max(hechos.racha, racha.n);
  return mio;
}
/** ¿Ya se jugó otra partida en esta sala? (revancha: entrada corta) */
export function hayAnterior(sala) { return !!sala && serie.sala === sala && serie.partidas > 0; }

export function reiniciar() {
  for (const k in hechos) hechos[k] = 0; ultimoTiro.clear();
  cuentas.clear(); espera.length = 0; racha.n = 0; racha.meElimino = '';
  for (const b of B) b.vivo = false;
}

// ------------------------------------------------------------ serie de revanchas (mientras dure la sala)
const serie = { sala: '', ganadas: new Map(), partidas: 0 };
/** Terminó una partida. ids: quienes la jugaron; gano: id del ganador ('' = empate). */
export function anotar(sala, ids, gano) {
  if (serie.sala !== sala) { serie.sala = sala; serie.ganadas.clear(); serie.partidas = 0; }
  serie.partidas++;
  for (const id of ids) if (!serie.ganadas.has(id)) serie.ganadas.set(id, 0);
  if (gano && serie.ganadas.has(gano)) serie.ganadas.set(gano, serie.ganadas.get(gano) + 1);
}
/** Partidas ganadas por id, o null si es la primera de la sala. */
export function serieDe(sala) { return serie.sala === sala && serie.partidas > 1 ? serie.ganadas : null; }
/** Lo mismo, también desde la primera revancha. */
export function ganadasDe(sala) { return hayAnterior(sala) ? serie.ganadas : null; }
/** Para mandar en 'vfin': { p: partidas, g: { id: ganadas } }. */
export function exportarSerie(sala) { return serie.sala === sala ? { p: serie.partidas, g: Object.fromEntries(serie.ganadas) } : undefined; }
export function ponerSerie(sala, s) {
  if (!s || typeof s !== 'object' || !s.g || typeof s.g !== 'object') return;
  serie.sala = sala; serie.partidas = s.p | 0; serie.ganadas.clear();
  for (const id of Object.keys(s.g).slice(0, 16)) serie.ganadas.set(id, Math.max(0, s.g[id] | 0));
}
export function _reiniciarSerie() { serie.sala = ''; serie.ganadas.clear(); serie.partidas = 0; }
