// La baja en cámara lenta: la bala sale, pega y el soldado cae con el remate que le toca a esa arma y a esa parte del
// cuerpo. Lo pone teatro.js.
//
//   salida    la bala sale y la cámara va detrás de ella hasta el soldado (el del juego, no la persona de la cámara)
//   impacto   corte de lado: la bala llega
//   remate    remates.js: once maneras de caer. En la baja que decide la partida, al final los cuatro arcos se cierran y
//             toda la armadura se deshace en brasas
// Sin 3D (el celular no puede) queda la versión corta de siempre sobre la foto: la placa se rompe y, en la que decide,
// «Último cerco». Sin heridas ni sangre: lo que se rompe es la armadura. Aquí no se decide nada de la partida, y versus.js
// solo lo llama cuando nadie pierde el control por verlo. Se salta con un toque. Con «Quitar animaciones» es un solo
// cuadro quieto y corto.
import { t } from '../i18n.js';
import { OJO } from '../world.js';
import { maquetar, capaAvatar } from '../avatares.js';
import { hayLugar } from '../bg.js';
import * as Re from './remates.js';

const TAU = Math.PI * 2, HUESO = '#f1ebdd', AMBAR = '#ffb52e', NEGRO = '#07090a';
export const VUELO = 0.50, CHOQUE = 0.72, LENTO = 1.75, REMATE = 1.45; // s: corte al impacto, cuándo pega; sin 3D: cuándo acaba y lo que suma el remate
/** Cuánto dura. R: el remate en 3D, si hay. */
export const dura = (final, quieto, R) => (quieto ? (final ? 1.8 : 1.1) : R ? CHOQUE + Re.largo(R, final) : LENTO + (final ? REMATE : 0));
/** Segundos que le faltan. */
export const falta = () => (S.on ? dura(S.o.final, S.quieto, S.R) - S.s : 0);
/** ¿Este celular tiene con qué mostrar los remates? */
export const en3D = () => !!(capaAvatar.cuadro && capaAvatar.escena);
const lim = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), suave = (x) => { x = lim(x); return x * x * (3 - 2 * x); }, golpe = (x) => { const k = 1 - lim(x); return 1 - k * k * k * k; };
const S = { on: false, s: 0, o: null, f: null, otra: null, base: null, yaw: 0, pedazos: [], brasas: [], quieto: false, hecho: '', R: null, estudio: false }; // estudio: como si hubiera cámara (imágenes de muestra)
export const estado = S;
let semilla = 11; const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };

/** o: { figura (soldado de la escena, teatro.js), parte, remate: cuál (remates.js) o '', final, titulo, sub, color, yaw, opaco, tipo: arma } */
export function empezar(o, quieto) {
  S.on = true; S.s = 0; S.o = o; S.f = o.figura; S.otra = { ...o.figura, id: 'esc-remate', o3: { ...o.figura.o3 } }; S.base = null; S.yaw = o.yaw; S.quieto = quieto; S.pedazos.length = S.brasas.length = 0; S.hecho = '';
  S.R = !quieto && o.remate && en3D() ? Re.REMATES[o.remate] : null; S.f.golpe0 = null; S.f.o3.rem = null;
  if (S.R && o.parte === 'granada') S.s = CHOQUE - 0.06; // sin bala: directo al estallido
  if (quieto) romper(1);
}
export function terminar() { S.on = false; S.f = S.otra = S.base = null; S.o = S.R = null; }
export function paso(dt) { if (!S.on) return; S.s += dt; if (S.s >= dura(S.o.final, S.quieto, S.R)) terminar(); }
/** Un toque: directo al final. */
export function saltar() { if (S.on && S.s > 0.3) terminar(); }

const lado = () => S.quieto || S.s >= VUELO;                       // ¿ya es el corte de lado?
const enRemate = () => !S.quieto && !S.R && S.o.final && S.s >= LENTO;
/** El reloj de la cámara lenta: 0 al pegar; casi se para y de ahí sigue despacio. */
const lento = () => { const s = S.quieto ? 0.55 : S.s - CHOQUE; return s <= 0 ? 0 : s < 0.16 ? s * 0.25 : 0.04 + (s - 0.16) * 0.42; };
const ALTO = { cabeza: 1.62, torso: 1.24 }, PEGA = { cabeza: 1.695, torso: 1.27 }; // a dónde mira la cámara y dónde pega: en el casco, nunca en la cara

/** Un hueso del soldado en 3D, en la pantalla. Sin 3D no hay: la foto se queda de pie, porque caída desaparece. */
const hueso = (h) => (capaAvatar.punto ? capaAvatar.punto(S.f, h, 0, 0.1, 0) : null);
/** El soldado de este cuadro, ya ubicado. */
export function figura(tiempo) {
  if (enRemate() && S.f !== S.otra) S.f = S.otra; // otro soldado: el de antes ya venía cayendo
  const f = S.f, o = f.o3; o.t = tiempo; o.flash = false; o.vx = o.vz = 0;
  if (S.R && lado()) { // el remate en 3D: el cuerpo y la cámara salen de remates.js
    const s = Math.max(0, S.s - CHOQUE); f.dist = Re.leer(S.R.cam, s, 1) + 0.85 * hacia(S.R, s)[1]; f.a = 0; o.rel = 0.98; o.muerto = false; o.hp = 100; Re.ponerFigura(o, S.R, s, S.o.final, S.o.color); maquetar(f, S.yaw, f.dist); f.vis = true; return [f];
  }
  if (!lado()) { f.dist = 9.5 - 6.2 * suave(S.s / VUELO); f.a = 0; o.rel = 0.10; o.muerto = false; o.hp = 100; }
  else if (enRemate()) { const k = S.s - LENTO; f.dist = 3.3; f.a = 0; o.rel = 0.32; o.muerto = false; o.hp = 100; }
  else { const q = lento(); f.dist = S.o.parte === 'cabeza' ? 1.75 : 2.05; f.a = 0; o.rel = 0.92; o.hp = q > 0 ? 40 : 100; o.muerto = q > 0.10 && !!hueso('pecho'); o.tm = Math.max(0, q - 0.10) * 0.42; o.lado = 1; }
  maquetar(f, S.yaw + f.a, f.dist);
  return [f];
}
const C = { yaw: 0, pitch: 0, fov: 1, sola: true };
export function camara(fov, W, H) {
  if (S.R && lado()) return camaraRemate(fov, W, H);
  const focal = (Math.max(W, H) / 2) / Math.tan(fov / 2), d = S.f.dist || 3; let alto = 1.35, z = 1, y = 0.46, gira = 0;
  if (!lado()) z = 1 - 0.18 * suave(S.s / VUELO);
  else if (enRemate()) { alto = 0.95; z = 0.74 - 0.05 * suave((S.s - LENTO) / REMATE); y = 0.455; }
  else { const q = S.quieto ? 1 : suave((S.s - VUELO) / (LENTO - VUELO)); alto = ALTO[S.o.parte] - 0.05; z = (S.o.parte === 'cabeza' ? 0.60 : 0.68) - 0.07 * q; y = 0.45; gira = 0.03 * (1 - q); }
  C.fov = fov * z; const fz = focal * Math.tan(fov / 2) / Math.tan(C.fov / 2);
  C.yaw = S.yaw + gira; C.pitch = Math.atan((alto - OJO) / d) - Math.atan((0.5 - y) * H / fz);
  return C;
}

/** Cuánto se ha corrido el cuerpo, visto desde la cámara: [a la derecha, hacia ella]. */
function hacia(R, s) { const [x, z] = Re.sigue(R, s), fr = Math.PI - 0.98 + Re.leer(R.cam, s, 4); return [Math.cos(fr) * x + Math.sin(fr) * z, -Math.sin(fr) * x + Math.cos(fr) * z]; }
/** Sigue al cuerpo por donde se vaya; tiembla un poco con el golpe. */
function camaraRemate(fov, W, H) {
  const R = S.R, s = Math.max(0, S.s - CHOQUE), D = Re.leer(R.cam, s, 1), alto = Re.leer(R.cam, s, 3), focal = (Math.max(W, H) / 2) / Math.tan(fov / 2);
  let z = Re.leer(R.cam, s, 2); if (W > H) z *= 1 + 0.30 * suave((D - 2) / 1.2); // de lado cabe menos alto
  const [X, Z] = hacia(R, s), d = S.f.dist - Z, te = 0.012 * Math.exp(-s * 6);
  C.fov = fov * z; const fz = focal * Math.tan(fov / 2) / Math.tan(C.fov / 2);
  C.yaw = S.yaw + Math.atan2(X, d) + te * Math.sin(s * 90); C.pitch = Math.atan((alto - OJO) / Math.hypot(X, d)) - Math.atan((0.5 - (W > H ? 0.47 : 0.44)) * H / fz) + te * Math.cos(s * 77);
  return C;
}

// ------------------------------------------------------------ dibujo
/** Detrás del soldado: un lugar oscuro con las rayas de la velocidad. Tapa la cámara, y con ella a la persona de verdad. */
export function telon(c, W, H) {
  const sitio = S.R && !S.estudio && hayLugar(); // en un lugar en 3D no hay nadie de verdad detrás: se deja ver, oscuro
  c.save(); c.globalAlpha = sitio ? (lado() ? 0.46 : 0.66) : S.o.opaco || enRemate() || S.R || S.quieto ? 1 : 0.94; c.fillStyle = NEGRO; c.fillRect(0, 0, W, H);
  const x = W / 2, y = H * 0.45, r = Math.max(W, H) * 0.62, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, lado() ? 'rgba(74,58,40,0.75)' : 'rgba(58,66,72,0.8)'); g.addColorStop(1, 'rgba(7,9,10,0)'); c.fillStyle = g; if (sitio) c.globalAlpha = 0.35; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  if (S.R && lado() && !sitio) Re.piso(c, S.f);
  { // un haz de luz desde arriba y polvo quieto: que se sienta un sitio
    c.globalCompositeOperation = 'lighter'; const h = c.createLinearGradient(W * 0.85, 0, W * 0.4, H * 0.85); h.addColorStop(0, 'rgba(255,214,160,0.032)'); h.addColorStop(1, 'rgba(255,214,160,0)'); c.fillStyle = h;
    for (let i = 0; i < 7; i++) { const e = i * 0.055; c.beginPath(); c.moveTo(W * (0.62 + e * 0.5), 0); c.lineTo(W * (1.08 - e * 0.5), 0); c.lineTo(W * (0.92 - e * 1.6), H); c.lineTo(W * (e * 1.6 - 0.25), H); c.closePath(); c.fill(); } // borde suave: varias capas
    c.fillStyle = '#ffe2b8'; for (let i = 0; i < 40; i++) { const px = ((i * 0.6180 + S.s * 0.008 * (1 + i % 3)) % 1) * W, py = ((i * 0.3819 + S.s * 0.006) % 1) * H; c.globalAlpha = 0.05 + 0.10 * ((i * 7) % 5) / 5; const q = 0.6 + (i % 4) * 0.5; c.fillRect(px, py, q, q); }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }
  if (!S.quieto && !enRemate()) {
    c.lineCap = 'round'; const n = S.R && S.s > CHOQUE ? 0 : 34;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, q = (i * 0.618) % 1;
      if (!lado()) { const k = (q + S.s * 2.6) % 1, r0 = r * (0.10 + 0.95 * k * k), l = r * 0.16 * k; c.globalAlpha = 0.28 * k; c.strokeStyle = HUESO; c.lineWidth = 0.6 + 2.2 * k; c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * (r0 + l), y + Math.sin(a) * (r0 + l)); c.stroke(); }
      else { const v = S.s < CHOQUE ? 0.55 : 0.05, k = (q + S.s * v) % 1; c.globalAlpha = (S.s < CHOQUE ? 0.16 : 0.07); c.strokeStyle = HUESO; c.lineWidth = 1 + (i % 3); c.beginPath(); c.moveTo(W * (k * 1.4 - 0.2), H * ((i * 0.381) % 1)); c.lineTo(W * (k * 1.4 - 0.2) + W * 0.13, H * ((i * 0.381) % 1)); c.stroke(); }
    }
  }
  c.restore();
}
/** La bala: cobre con la punta clara, el surco del cañón girando y el aire que empuja. ang: hacia dónde va. */
const BALA = { pistola: [0.72, 0.215], magnum: [0.92, 0.225], rifle: [1.08, 0.135] };
function bala(c, x, y, l, ang, giro) {
  const T = S.o.tipo; if (T === 'escopeta') { // nueve perdigones que se van abriendo
    for (let i = 0; i < 9; i++) { const a = i * 2.4, q = Math.sqrt(i / 9) * l * 0.62; perdigon(c, x + Math.cos(a) * q - Math.cos(ang) * l * 0.5 * ((i * 0.618) % 1), y + Math.sin(a) * q - Math.sin(ang) * l * 0.5 * ((i * 0.618) % 1), l * 0.095, ang, l); } return;
  }
  const F = BALA[T] || BALA.rifle; l *= F[0]; const r = l * F[1]; c.save(); c.translate(x, y); c.rotate(ang);
  // estela de aire caliente
  let g = c.createLinearGradient(-l * 5.5, 0, -l * 0.4, 0); g.addColorStop(0, 'rgba(255,190,90,0)'); g.addColorStop(1, 'rgba(255,214,150,0.20)'); c.fillStyle = g; c.beginPath(); c.moveTo(-l * 0.45, -r * 0.85); c.lineTo(-l * 5.5, -r * 0.2); c.lineTo(-l * 5.5, r * 0.2); c.lineTo(-l * 0.45, r * 0.85); c.fill();
  c.strokeStyle = 'rgba(241,235,221,0.16)'; for (let i = 0; i < 3; i++) { c.lineWidth = Math.max(1, l * 0.012 * (3 - i)); c.beginPath(); c.moveTo(-l * (0.35 + 0.75 * i), -r * (3.0 + 2.2 * i)); c.quadraticCurveTo(l * (0.86 - 0.42 * i), 0, -l * (0.35 + 0.75 * i), r * (3.0 + 2.2 * i)); c.stroke(); }
  // cuerpo
  c.beginPath(); c.moveTo(-l * 0.5, -r * 0.86); c.lineTo(-l * 0.43, -r); c.lineTo(l * 0.06, -r); c.quadraticCurveTo(l * 0.38, -r * 0.80, l * 0.5, 0); c.quadraticCurveTo(l * 0.38, r * 0.80, l * 0.06, r); c.lineTo(-l * 0.43, r); c.lineTo(-l * 0.5, r * 0.86); c.closePath();
  g = c.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#6b3a1c'); g.addColorStop(0.18, '#d98d4f'); g.addColorStop(0.32, '#ffe3bd'); g.addColorStop(0.5, '#c4713a'); g.addColorStop(0.82, '#5a2d14'); g.addColorStop(1, '#8a4a24'); c.fillStyle = g; c.fill();
  c.save(); c.clip();
  c.strokeStyle = 'rgba(48,22,8,0.55)'; c.lineWidth = Math.max(1, l * 0.022); for (let i = -2; i < 6; i++) { const k = ((i + giro) % 6) * l * 0.13 - l * 0.45; c.beginPath(); c.moveTo(k, -r); c.lineTo(k + l * 0.16, r); c.stroke(); }
  g = c.createLinearGradient(l * 0.12, 0, l * 0.5, 0); g.addColorStop(0, 'rgba(255,240,214,0)'); g.addColorStop(1, 'rgba(255,240,214,0.55)'); c.fillStyle = g; c.fillRect(l * 0.12, -r, l * 0.4, r * 2);
  c.fillStyle = 'rgba(30,14,6,0.6)'; c.fillRect(-l * 0.30, -r, l * 0.025, r * 2); c.fillRect(-l * 0.25, -r, l * 0.012, r * 2); c.restore();
  c.restore();
}
function perdigon(c, x, y, r, ang, l) {
  const g = c.createLinearGradient(x, y, x - Math.cos(ang) * l * 2.6, y - Math.sin(ang) * l * 2.6); g.addColorStop(0, 'rgba(255,206,130,0.34)'); g.addColorStop(1, 'rgba(255,170,70,0)'); c.strokeStyle = g; c.lineWidth = r * 1.1; c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(ang) * l * 2.6, y - Math.sin(ang) * l * 2.6); c.stroke();
  const b = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); b.addColorStop(0, '#f4f1ea'); b.addColorStop(0.35, '#8f969b'); b.addColorStop(1, '#22282c'); c.fillStyle = b; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}
/** Dónde pega, en la pantalla. */
function blanco() {
  if (S.R) { const g = capaAvatar.punto && capaAvatar.punto(S.f, S.R.hueso, 0, S.R.hueso === 'cabeza' ? 0.10 : 0.02, -0.12); if (g) return { x: g.x, y: g.y, u: g.s }; }
  const f = S.f, cab = S.o.parte === 'cabeza', b = { x: f.sx + (cab ? -0.045 : -0.20) * f.u, y: f.sy - PEGA[S.o.parte] * f.u, u: f.u };
  const h = hueso(cab ? 'cabeza' : 'pecho'); // la abolladura va con el hueso
  if (h && S.s >= CHOQUE) { if (!S.base) S.base = { x: (b.x - h.x) / b.u, y: (b.y - h.y) / b.u }; b.x = h.x + S.base.x * b.u; b.y = h.y + S.base.y * b.u; }
  return b;
}
function romper(k) {
  const n = 44; for (let i = 0; i < n; i++) { const a = (azar() - 0.5) * 2.3, v = 0.5 + 2.2 * azar(), l = 0.010 + 0.050 * azar() * azar() * azar(), pts = [], m = 3 + ((azar() * 3) | 0); for (let j = 0; j < m; j++) { const q = (j + azar() * 0.7) / m * TAU, r = l * (0.5 + azar() * 0.7); pts.push([Math.cos(q) * r, Math.sin(q) * r * 0.75]); } S.pedazos.push({ x: (azar() - 0.5) * 0.12, y: (azar() - 0.5) * 0.20, vx: Math.cos(a) * v * (azar() < 0.16 ? -0.45 : 1), vy: Math.sin(a) * v - 0.25, g: azar() * TAU, vg: (azar() - 0.5) * 9, pts, l, cerca: 0.7 + azar() * 1.1, filo: azar() < 0.14, tono: azar() }); }
  for (let i = 0; i < 46; i++) { const a = (azar() - 0.5) * 2.7, v = 1.6 + 4 * azar(); S.brasas.push({ vx: Math.cos(a) * v * (azar() < 0.25 ? -0.6 : 1), vy: Math.sin(a) * v, l: 0.02 + 0.05 * azar(), o: 0.5 + 0.5 * azar() }); }
  S.hecho = 'roto'; return k;
}
function dibujarRotura(c, b, q) { // q: segundos de cámara lenta desde que pegó
  const u = b.u, o = 1 - suave((q - 0.42) / 0.2);
  c.save(); c.translate(b.x, b.y);
  // onda y destello: uno solo, corto
  const s = S.quieto ? 0.2 : S.s - CHOQUE;
  if (s < 0.22) { const r = u * (0.16 + 0.9 * s), g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,248,226,0.95)'); g.addColorStop(0.3, 'rgba(255,190,80,0.6)'); g.addColorStop(1, 'rgba(255,120,20,0)'); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - s / 0.22; c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; }
  for (const [d, w] of [[0, 0.014], [0.07, 0.008]]) { const k = lim((s - d) / 0.75); if (k > 0 && k < 1) { c.globalAlpha = (1 - k) * 0.7; c.strokeStyle = HUESO; c.lineWidth = Math.max(1, u * w * (1 - k)); c.beginPath(); c.ellipse(0, 0, u * 0.24 * Math.sqrt(k), u * 0.62 * Math.sqrt(k), 0, 0, TAU); c.stroke(); } }
  // la placa: grietas al rojo que se abren desde el golpe
  c.globalAlpha = 0.95 * o; c.lineCap = c.lineJoin = 'round'; semilla = 97; const abre = golpe(s / 0.2);
  const cal = 1 - suave(s / 0.9); for (const [w, col] of [[0.008, 'rgba(5,7,8,0.92)'], [0.003, `rgb(255,${130 + 80 * cal | 0},${50 + 90 * cal | 0})`]]) { semilla = 97; c.strokeStyle = col; c.lineWidth = Math.max(1, u * w); c.beginPath(); for (let i = 0; i < 9; i++) { let a = i / 9 * TAU + azar() * 0.5, x = 0, y = 0; c.moveTo(0, 0); for (let j = 0; j < 4; j++) { const l = u * (0.018 + 0.030 * azar()) * abre; x += Math.cos(a) * l * 0.62; y += Math.sin(a) * l; c.lineTo(x, y); a += (azar() - 0.5) * 1.2; } } c.stroke(); }
  { const r = u * 0.05, g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, '#c9a27c'); g.addColorStop(0.22, '#7a5236'); g.addColorStop(0.42, '#120d0a'); g.addColorStop(0.6, `rgba(255,${120 + 90 * cal | 0},50,${0.35 + 0.6 * cal})`); g.addColorStop(1, 'rgba(255,110,20,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); } // la bala aplastada contra la placa
  // humo y polvo del golpe
  for (let i = 0; i < 6; i++) { const k = lim(s / 1.1), a = i * 1.05 - 1.6, r = u * (0.05 + (0.10 + 0.02 * i) * k), x = Math.cos(a) * u * 0.20 * k, y = Math.sin(a) * u * 0.16 * k - u * 0.03 * k, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(196,186,172,0.30)'); g.addColorStop(1, 'rgba(120,112,104,0)'); c.globalAlpha = (1 - k * 0.7) * o; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  // chispas y pedazos
  c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#ffcf7a';
  for (const p of S.brasas) { const k = q * 2.1, d = (1 - Math.exp(-k * 1.9)) / 1.9, x = p.vx * d * u * 0.62, y = (p.vy * d + 1.1 * k * k * 0.4) * u * 0.62; c.globalAlpha = p.o * o * lim(1.3 - k * 0.9); c.lineWidth = Math.max(1, u * 0.006); c.beginPath(); c.moveTo(x, y); c.lineTo(x - p.vx * u * p.l * 0.55, y - p.vy * u * p.l * 0.55); c.stroke(); }
  c.globalCompositeOperation = 'source-over';
  for (const p of S.pedazos) {
    const k = q * 1.5, x = (p.x + p.vx * k * 0.62) * u, y = (p.y + p.vy * k * 0.62 + 0.9 * k * k) * u, e = p.cerca * (1 + k * 0.5);
    c.save(); c.globalAlpha = o; c.translate(x, y); c.rotate(p.g + p.vg * k); c.scale(e * u, e * u); c.beginPath(); p.pts.forEach((z, i) => (i ? c.lineTo(z[0], z[1]) : c.moveTo(z[0], z[1]))); c.closePath();
    const g = c.createLinearGradient(-p.l, -p.l, p.l, p.l), v = p.tono; g.addColorStop(0, v < 0.4 ? '#a7b4bd' : '#6d7a83'); g.addColorStop(0.3, v < 0.4 ? '#55626b' : '#333d44'); g.addColorStop(0.75, '#171d21'); g.addColorStop(1, '#2b343a'); c.fillStyle = g; c.fill(); c.lineWidth = 0.0016; c.strokeStyle = p.filo ? S.o.color : k < 0.30 ? 'rgba(255,196,110,0.95)' : 'rgba(170,186,196,0.55)'; c.stroke(); c.restore();
  }
  c.restore();
}
function texto(c, txt, x, y, px, max, color) {
  c.font = `900 ${Math.round(px)}px "sans-serif-condensed","Roboto Condensed","Arial Narrow",system-ui,sans-serif`; const w = (c.measureText(txt) || {}).width || 1; if (w > max) { px *= max / w; c.font = `900 ${Math.round(px)}px "sans-serif-condensed","Roboto Condensed","Arial Narrow",system-ui,sans-serif`; }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(2, px * 0.14); c.strokeStyle = 'rgba(0,0,0,0.75)'; c.strokeText(txt, x, y); c.fillStyle = color; c.fillText(txt, x, y);
}
/** El remate en 3D: efectos, nombre y, si decidió la partida, el cerco que se cierra y las brasas. */
function encimaRemate(c, W, H, cerco, suena, barra) {
  const R = S.R, s = S.s - CHOQUE, o = S.o, u = Math.min(W, H), f = S.f;
  if (s < 0) { if (o.parte === 'granada') return; const b = blanco(), k = 1 + s / (CHOQUE - VUELO), l = b.u * 0.24; bala(c, b.x - l * 0.45 - (1 - k) * W * 0.62, b.y, l, 0, S.s * 5); return; }
  R.son.forEach(([a, id], i) => { const k = '#' + i + '.'; if (s >= a && !S.hecho.includes(k)) { S.hecho += k; suena(id, i === 0 ? R.vib : null); } });
  Re.efectos(c, f, R, s);
  const fin = o.final ? s - R.corto : -1;
  if (fin > 0) {
    if (!S.hecho.includes('r')) { S.hecho += 'r'; suena('remate'); }
    const p = capaAvatar.punto && capaAvatar.punto(f, 'pelvis', 0, 0.1, 0), k = golpe(fin / 0.42);
    if (p && !R.roto) { c.save(); c.globalAlpha = 0.95 * lim(fin / 0.08) * (1 - suave((fin - 0.55) / 0.3)); cerco(c, p.x, p.y, p.s * (1.7 - 0.72 * k), 0.85 * (1 - k), (1 - k) * 1.1, p.s * 0.035, AMBAR); c.restore(); }
    if (!R.roto) Re.brasas(c, f, f.o3.rem ? f.o3.rem.brasa : 0, o.color);
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = NEGRO; c.fillRect(0, 0, W, barra); c.fillRect(0, H - barra, W, barra);
  const q = golpe((s - 0.34) / 0.22); // el nombre: entra grande y se asienta
  if (s > 0.34) {
    c.save(); c.globalAlpha = lim((s - 0.34) / 0.1); const de = W > H; c.translate(de ? W * 0.20 : W / 2, H * (de ? 0.60 : 0.815)); c.scale(1.4 - 0.4 * q, 1.4 - 0.4 * q); // de lado, a la izquierda: abajo taparía al que cae
    texto(c, o.titulo.toUpperCase(), 0, 0, u * 0.135, de ? W * 0.34 : W * 0.88, AMBAR); texto(c, o.sub, 0, u * 0.112, u * 0.048, de ? W * 0.34 : W * 0.86, HUESO);
    if (o.final) { c.globalAlpha *= suave((s - R.corto + 0.15) / 0.25); texto(c, t('vs.bajaFinal').toUpperCase(), 0, -u * 0.118, u * 0.056, W * 0.7, '#ff8a7d'); } c.restore();
  }
  const z = o.final ? suave((s - Re.largo(R, true) + 0.22) / 0.2) : 0; if (z > 0) { c.fillStyle = `rgba(5,7,8,${z})`; c.fillRect(0, 0, W, H); }
}
/** Encima del soldado. cerco: el de teatro.js. suena(id): los sonidos de teatro.js. */
export function encima(c, W, H, cerco, suena) {
  const u = Math.min(W, H), s = S.s, o = S.o, una = (k, id) => { if (!S.hecho.includes(k)) { S.hecho += k; suena(id); } };
  const barra = H * 0.10; c.fillStyle = NEGRO; c.fillRect(0, 0, W, barra); c.fillRect(0, H - barra, W, barra);
  if (!S.quieto) una('s', 'bala');
  if (!lado()) {
    const k = suave(s / VUELO), f = S.f, tx = f.sx, ty = f.sy - (ALTO[o.parte] || (o.parte === 'pierna' ? 0.62 : 1.3)) * f.u, x = W * 0.5 + (tx - W * 0.5) * k * 0.35, y = H * 0.70 + (ty - H * 0.70) * (0.25 + 0.45 * k);
    bala(c, x, y, u * (0.50 - 0.16 * k), Math.atan2(ty - y, tx - x + 0.01), s * 9);
    const z = 1 - suave(s / 0.12); if (z > 0) { c.fillStyle = `rgba(5,7,8,${z})`; c.fillRect(0, 0, W, H); }
  } else if (S.R) encimaRemate(c, W, H, cerco, suena, barra);
  else if (!enRemate()) {
    const b = blanco();
    if (s < CHOQUE && !S.quieto) { const k = (s - VUELO) / (CHOQUE - VUELO), l = b.u * 0.24; bala(c, b.x - l * 0.45 - (1 - k) * W * 0.62, b.y, l, 0, s * 5); }
    else { if (!S.hecho.includes('roto')) { S.hecho += 'roto'; romper(1); suena('impacto'); } dibujarRotura(c, b, lento()); }
    const q = S.quieto ? 1 : golpe((s - CHOQUE - 0.10) / 0.2);
    if (q > 0) { c.save(); c.globalAlpha = q; c.translate(W / 2, H * (W > H ? 0.80 : 0.755)); c.scale(1.35 - 0.35 * q, 1.35 - 0.35 * q); texto(c, o.titulo.toUpperCase(), 0, 0, u * 0.125, W * 0.88, AMBAR); texto(c, o.sub, 0, u * 0.105, u * 0.048, W * 0.86, HUESO); c.restore(); }
  } else { // el remate: el cerco se cierra y la armadura se va en brasas
    const k = s - LENTO, f = S.f, x = f.sx, y = f.sy - 0.95 * f.u; una('r', 'remate');
    c.save(); c.globalAlpha = 0.95 * (1 - suave((k - 0.62) / 0.2)); cerco(c, x, y, f.u * (1.35 - 0.62 * golpe(k / 0.62)), 0.85 * (1 - golpe(k / 0.62)), (1 - golpe(k / 0.62)) * 1.1, f.u * 0.035, AMBAR); c.restore();
    const q = lim((k - 0.62) / 0.75);
    if (q > 0) {
      // de abajo hacia arriba, el soldado se apaga en cuadros y cada cuadro sale volando como brasa
      const t0 = f.u * 0.085, w = 13, h = 25; semilla = 31;
      const cuadros = []; c.save(); c.beginPath();
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const a = azar(), e = azar(), en = (1 - j / h) * 0.55 + a * 0.35, z = (q - (0.9 - en) * 0.75) / 0.25; if (z <= 0) continue;
        const px = x + (i - w / 2) * t0, py = f.sy - (h - j) * t0 + t0 * 2.4; c.rect(px - 0.6, py - 0.6, t0 + 1.2, t0 + 1.2); if (z < 1.6 && a < 0.62) cuadros.push(px, py, z, e);
      }
      c.clip(); telon(c, W, H); c.restore(); // donde ya no hay soldado se ve otra vez el fondo
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < cuadros.length; i += 4) { const px = cuadros[i], py = cuadros[i + 1], z = cuadros[i + 2], e = cuadros[i + 3], r = t0 * (0.42 - 0.22 * lim(z / 1.6)); if (Math.abs(px - x) > f.u * 0.42) continue; c.globalAlpha = lim(1.6 - z) * 0.9; c.fillStyle = e < 0.3 ? o.color : '#ff9d3c'; c.fillRect(px + t0 / 2 + (e - 0.5) * f.u * 0.7 * z - r / 2, py - f.u * 0.45 * z * (0.4 + e) - r / 2, r, r); }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      const g = c.createRadialGradient(x, y, 0, x, y, f.u * 1.1); g.addColorStop(0, 'rgba(255,176,80,0.5)'); g.addColorStop(1, 'rgba(255,120,20,0)'); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.7 * Math.sin(Math.PI * lim(q * 1.1)); c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      const p = golpe(q / 0.25); c.save(); c.globalAlpha = lim(q / 0.12); c.translate(W / 2, H * (W > H ? 0.80 : 0.765)); c.scale(1.12 - 0.12 * p, 1.12 - 0.12 * p); texto(c, t('gt.ultimoCerco').toUpperCase(), 0, 0, u * 0.15, W * 0.9, AMBAR); c.restore();
      c.fillStyle = NEGRO; c.fillRect(0, 0, W, barra); c.fillRect(0, H - barra, W, barra);
    }
  }
  if (S.quieto && o.final && s > 0.9) texto(c, t('gt.ultimoCerco').toUpperCase(), W / 2, H * 0.20, u * 0.12, W * 0.9, AMBAR);
  c.globalAlpha = 0.6 * lim((s - 0.5) / 0.3); c.font = `600 ${Math.round(Math.max(11, u * 0.032))}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = HUESO; c.fillText(t('gt.saltar'), W / 2, H - barra * 0.5); c.globalAlpha = 1;
}
