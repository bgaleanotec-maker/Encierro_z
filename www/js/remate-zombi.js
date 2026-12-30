// El remate de los zombis: en las bajas que valen la pena (la última de la oleada, un bruto, un tiro a la cabeza de cerca)
// el zombi cae con una coreografía propia y, si se juega solo, el tiempo se frena un instante. Se sigue apuntando con el
// celular a la velocidad de siempre: solo el mundo va más lento. No da puntos ni cambia ninguna regla.
// Sin partir cuerpos: se desploma, sale volando, se vuelve piedra o se deshace en brasas.
//
// Se descarga ya empezada la partida, igual que la destrucción. Los tiempos de aquí (q) son los del zombi: van despacio
// mientras el mundo va despacio.
import { cam } from './world.js';
import { capaZombi } from './enemies.js';
import { vibrar, settings } from './settings.js';
import { t } from './i18n.js';
import { REMATES, efectos, brasas } from './guerra/remates.js';
import { CAIDAS } from './armas3d/coreografia.js';
import { tocar } from './guerra/sonido.js';

const lim = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), suave = (x) => { x = lim(x); return x * x * (3 - 2 * x); };
const K = (id) => REMATES[id].K;
/** dura: hasta cuándo se ve el cuerpo. fx y son, con el reloj del zombi. brasa / piedra / grieta / roto: lo que le pasa a la piel. */
export const TIPOS = {
  trompo: { K: K('trompo'), dura: 2.6, fx: [['viento', 0.22, 1.05], ['polvo', 1.0, 0.1, 0.3, 0.6], ['polvo', 1.50, 0.18, 0.4, 1.1]], son: [[0.10, 'gira'], [1.50, 'cae']] },
  volantin: { K: K('volantin'), dura: 2.6, fx: [['polvo', 0.98, 0, 1.5, 1.3], ['polvo', 1.16, 0, 1.8, 0.7]], son: [[0.06, 'vuela'], [0.96, 'cae']] },
  portazo: { K: K('portazo'), dura: 2.6, fx: [['polvo', 0.70, 0, 2.0, 1.2], ['arrastre', 0.80, 2.2, 2.95]], son: [[0.05, 'vuela'], [0.72, 'cae'], [0.80, 'arrastra']] },
  campanazo: { K: K('campanazo'), dura: 2.8, fx: [['anillos', 0], ['polvo', 1.02, 0, 0.85, 0.8], ['polvo', 1.52, 0, 0.1, 1.1]], son: [[0, 'campana'], [1.02, 'rodillas'], [1.52, 'cae']] },
  punto: { K: K('punto'), dura: 2.8, fx: [['polvo', 1.05, 0, 0.15, 0.6], ['polvo', 1.72, 0, -0.9, 1.0]], son: [[0.02, 'silencio'], [1.05, 'rodillas'], [1.72, 'cae']] },
  barrida: { K: K('barrida'), dura: 2.4, fx: [['polvo', 0.04, 0, -0.1, 0.5], ['polvo', 0.68, 0.3, 0.1, 1.2]], son: [[0.10, 'vuela'], [0.68, 'cae']] },
  cielo: { K: K('cielo'), dura: 2.9, fx: [['polvo', 0.02, 0, -0.1, 1.9], ['polvo', 1.34, 0, 1.0, 1.5]], son: [[0.05, 'vuela'], [1.36, 'cae']] },
  estatua: { K: K('estatua'), dura: 3.0, piedra: [0.05, 0.50], grieta: [0.52, 0.72], roto: 0.76, fx: [['derrumbe', 0.76]], son: [[0.04, 'piedra'], [0.54, 'grieta'], [0.76, 'derrumbe']] },
  ceniza: { K: K('cerco'), dura: 2.5, brasa: [0.95, 2.15], fx: [['polvo', 0.92, 0, 0.35, 0.8]], son: [[0.90, 'rodillas'], [0.98, 'remate']] },
  mole: { K: CAIDAS.mole.K, dura: 3.2, tiembla: [[1.06, 5], [1.48, 12]], fx: [['polvo', 1.06, 0, 0.3, 1.1], ['polvo', 1.47, 0, -0.7, 2.2], ['polvo', 1.52, 0, 0.1, 1.6]], son: [[1.05, 'rodillas'], [1.46, 'derrumbe'], [1.47, 'cae']] },
};
for (const id in TIPOS) TIPOS[id].id = id;
const POR_ARMA = { rifle: ['trompo', 'campanazo'], magnum: ['estatua', 'campanazo'], escopeta: ['volantin', 'portazo'], pistola: ['punto', 'ceniza'] };
/** Cuál le toca. b: { arma, zona, tipo: 'walker' | 'runner' | 'brute', ultimo }. */
export function cual(b) {
  if (b.tipo === 'brute') return 'mole';
  if (b.zona === 'explosion') return 'cielo';
  if (b.zona === 'golpe') return b.ultimo ? 'ceniza' : 'trompo';
  if (b.zona === 'pierna') return 'barrida';
  if (b.ultimo && b.zona !== 'cabeza' && (b.arma === 'rifle' || b.arma === 'pistola')) return 'ceniza';
  return (POR_ARMA[b.arma] || POR_ARMA.rifle)[b.zona === 'cabeza' ? 0 : 1];
}

const E = { s: 9, largo: 0, e: null, R: null, q: 0, ultima: -99, reloj: 0, lento: false, nombre: '', oido: 0, tembl: 0, temblor: null };
/** Para pruebas y para las imágenes de muestra. */
export const estado = E;
const ESPERA = { normal: 14, bruto: 6, ultimo: 3 }; // s entre un remate y otro: que sean un premio, no el pan de cada día
const quieto = () => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
/** ¿Esta baja merece remate? b: lo de cual() más { d: metros, solo: sin otros jugadores }. */
export function merece(b) {
  const hace = E.reloj - E.ultima; if (b.d > (b.ultimo ? 16 : 10)) return false;
  if (b.ultimo) return hace > ESPERA.ultimo;
  if (b.tipo === 'brute') return hace > ESPERA.bruto;
  return hace > ESPERA.normal && (b.zona === 'cabeza' || b.zona === 'explosion' || b.zona === 'golpe' || (b.arma === 'escopeta' && b.d < 4.5) || (b.arma === 'magnum' && b.d < 6));
}
export function baja(e, b) {
  if (!merece(b)) return false;
  const en3D = !!capaZombi.cuadro; if (!en3D && !b.ultimo && b.tipo !== 'brute') return false; // dibujado plano no se ve la coreografía: solo el tiempo lento, y en las que importan
  const R = TIPOS[cual(b)]; Object.assign(E, { s: 0, largo: b.ultimo ? 1.5 : 1.2, e, R, q: 0, ultima: E.reloj, lento: !!b.solo && !quieto(), nombre: en3D ? t('gt.r.' + R.id) : '', oido: 0, tembl: 0 });
  // en brasas se va el que cierra la oleada, haya caído como haya caído
  e.rem = en3D ? { K: R.K, tipo: R, golpe: b.zona === 'cabeza' ? [0, 1.62, -0.10] : [0, 1.25, -0.14], hueso: b.zona === 'cabeza' ? 'cabeza' : 'pecho', dura: R.dura + (b.ultimo && !R.roto && !R.brasa ? 0.9 : 0), quema: b.ultimo && !R.roto && !R.brasa ? [R.dura - 0.75, R.dura + 0.55] : R.brasa || null, grieta: 0, piedra: 0, brasa: 0, roto: 0, calor: 0, fuerza: 0.35 } : null;
  if (en3D && R.roto && capaZombi.prepara) capaZombi.prepara(e);
  tocar('impacto', 0.8); vibrar(b.ultimo ? [70, 60, 40, 60, 40] : [60, 50, 30]); return true;
}
/** Cuánto avanza el mundo en este cuadro. dt: segundos de verdad. */
export function paso(dt) {
  E.reloj += dt; if (E.s > 4) return dt; E.s += dt;
  const s = E.s; if (!E.lento) return dt;
  const k = s < 0.07 ? 0.05 : s < E.largo - 0.45 ? 0.40 : 0.40 + 0.60 * suave((s - E.largo + 0.45) / 0.45); return dt * k;
}
/** Cuánto se acerca la vista (1 = nada). */
export function zoom() { if (!E.lento || E.s > E.largo + 0.4 || settings.temblor === false) return 1; return 1 - 0.13 * suave(E.s / 0.16) * (1 - suave((E.s - E.largo + 0.55) / 0.75)); }

/** Lo que cambia en su piel con el tiempo; lo llama armas3d/figuras.js antes de pintarlo. */
export function piel(e) {
  const r = e.rem, R = r.tipo, q = e.tm;
  r.piedra = R.piedra ? 2 * suave((q - R.piedra[0]) / (R.piedra[1] - R.piedra[0])) : 0;
  r.grieta = R.grieta ? 3.6 * suave((q - R.grieta[0]) / (R.grieta[1] - R.grieta[0])) : r.quema ? 1.6 * suave((q - r.quema[0] + 0.5) / 0.7) : 0;
  r.calor = r.quema ? 1.4 * suave((q - r.quema[0] + 0.5) / 0.6) : R.grieta ? 0.7 * (1 - suave(q / 0.9)) : 0;
  r.roto = R.roto && q > R.roto ? q - R.roto : 0; r.brasa = r.quema && !r.roto ? lim((q - r.quema[0]) / (r.quema[1] - r.quema[0])) : 0;
}
capaZombi.piel = piel;

/** Polvo, viento y brasas alrededor del cuerpo. Con el mundo ya dibujado. */
export function dibujarMundo(c, temblar) {
  const e = E.e, R = E.R; if (!e || !R) return;
  if (!e.rem || !e.muerto || e.rem.tipo !== R) { E.e = null; return; }
  const q = e.tm; while (E.oido < R.son.length && R.son[E.oido][0] <= q) tocar(R.son[E.oido++][1], Math.max(0.35, 1 - e.d / 22));
  if (R.tiembla) while (E.tembl < R.tiembla.length && R.tiembla[E.tembl][0] <= q) { temblar(R.tiembla[E.tembl++][1] * Math.max(0.3, 1 - e.d / 14)); vibrar(50); }
  try { efectos(c, e, { fx: R.fx, ritmo: [[0, 0], [9, 9]], hueso: e.rem.hueso }, q, q); if (e.rem.brasa > 0) brasas(c, e, e.rem.brasa); } catch (x) { E.e = null; }
}
/** El nombre del remate y un marco oscuro mientras el tiempo va lento. */
export function dibujarEncima(c, W, H) {
  const s = E.s; if (s > 2.2) return;
  const a = E.lento ? suave(s / 0.10) * (1 - suave((s - E.largo + 0.35) / 0.6)) : 0;
  if (a > 0.01) { const r = Math.hypot(W, H) / 2, g = c.createRadialGradient(W / 2, H / 2, r * 0.42, W / 2, H / 2, r); g.addColorStop(0, 'rgba(6,8,9,0)'); g.addColorStop(1, `rgba(6,8,9,${(0.72 * a).toFixed(3)})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  if (!E.nombre || s < 0.12) return;
  const k = suave((s - 0.12) / 0.22), fin = 1 - suave((s - 1.55) / 0.5); if (fin <= 0) return;
  const px = Math.round(Math.min(W * 0.075, H * 0.05, 34)), y = H * (H > W ? 0.215 : 0.17), txt = E.nombre.toLocaleUpperCase(); c.save(); c.globalAlpha = k * fin; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `800 ${px}px "sans-serif-condensed","Roboto Condensed","Arial Narrow",system-ui,sans-serif`; const w = c.measureText(txt).width;
  c.lineWidth = px * 0.16; c.lineJoin = 'round'; c.strokeStyle = 'rgba(7,9,10,0.72)'; c.strokeText(txt, W / 2, y); c.fillStyle = '#f1ebdd'; c.fillText(txt, W / 2, y);
  c.fillStyle = '#ffb52e'; const l = w * 0.5 * k, h = Math.max(2, px * 0.09); c.fillRect(W / 2 - l, y + px * 0.72, l * 2, h); c.restore();
}
export function vaciar() { E.e = null; E.s = 9; E.lento = false; E.ultima = -99; E.nombre = ''; }
