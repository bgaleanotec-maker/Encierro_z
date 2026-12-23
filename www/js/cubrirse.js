// «Cúbrete de verdad»: bajas el celular y quedas detrás de una barricada; de paso recargas. Lo subes y disparas.
//
// Para que no se active solo: hay que inclinarlo bastante (54° hacia el piso) y sostenerlo un instante; se sale más
// arriba de donde se entra. Funciona con el giroscopio y también arrastrando la vista hacia abajo.
// Para que nadie se quede escondido: la barricada aguanta TOPE segundos y se repone mientras estás descubierto.
// En Guerra protege de las balas; no de las granadas ni de las garras. En Zombis solo recarga.
// Es igual para todos: no se vende nada que la mejore.
import { aim } from './aim.js';
import { settings } from './settings.js';

export const ENTRA = -0.94, SALE = -0.68; // rad hacia abajo
export const SOSTEN = 0.14;               // s abajo antes de contar como cubierto
export const TOPE = 3;                    // s que aguanta la barricada
export const REPONE = 0.6;                // s de barricada que vuelven por segundo descubierto
const MINIMO = 0.5;                       // con menos que esto no alcanza a cubrir

export const cub = {
  abajo: false,    // el celular está abajo: no se dispara ni se apunta
  activo: false,   // abajo y con barricada: protegido (solo en Guerra)
  queda: TOPE, roto: false, t: 0, v: 0, // v: 0..1, para la animación
};
export function reiniciar() { cub.abajo = cub.activo = cub.roto = false; cub.queda = TOPE; cub.t = cub.v = 0; }

/** Vida nueva: barricada entera (si sigue con el celular abajo y ya se le rompió, primero tiene que subirlo). */
export function reponer() { cub.queda = TOPE; }

/**
 * Cada paso de juego. o: { puede: de pie y jugando, protege: hay barricada en este modo }.
 * Devuelve 'baja' (hay que recargar), 'sube', 'rota' (se acabó la barricada) o ''.
 */
export function actualizar(dt, o) {
  let ev = '';
  if (!o.puede || settings.cubrirse === false) {
    if (cub.abajo) ev = 'sube';
    cub.abajo = cub.activo = cub.roto = false; cub.t = 0;
  } else if (!cub.abajo) {
    cub.t = aim.pitch < ENTRA ? cub.t + dt : 0;
    if (cub.t >= SOSTEN) { cub.abajo = true; cub.roto = false; cub.activo = !!o.protege && cub.queda >= MINIMO; ev = 'baja'; }
  } else if (aim.pitch > SALE) { cub.abajo = cub.activo = cub.roto = false; cub.t = 0; ev = 'sube'; }
  if (cub.activo) {
    cub.queda -= dt;
    if (cub.queda <= 0) { cub.queda = 0; cub.activo = false; cub.roto = true; ev = 'rota'; }
  } else if (!cub.abajo) cub.queda = Math.min(TOPE, cub.queda + REPONE * dt);
  cub.v += ((cub.abajo ? 1 : 0) - cub.v) * Math.min(1, dt * 14);
  if (cub.v < 0.01 && !cub.abajo) cub.v = 0;
  return ev;
}

const TAU = Math.PI * 2;
/** Mi barricada, vista desde adentro: sube desde abajo y muestra cuánto le queda. letrero: texto bajo la mira. */
export function dibujar(ctx, W, H, o) {
  if (cub.v <= 0.01) return;
  const k = cub.v, u = Math.min(W, H);
  if (o.protege) {
    const y = H - (H > W ? H * 0.40 : H * 0.46) * k;
    placas(ctx, -W * 0.05, y, W * 1.1, H - y + 20, u / 380, cub.roto ? 0.35 : 1, cub.queda / TOPE);
  }
  if (!cub.abajo) return;
  const cx = W / 2, cy = H * 0.40, r = u * 0.085;
  ctx.save();
  ctx.lineWidth = Math.max(4, u * 0.012); ctx.lineCap = 'round';
  if (o.protege) { // el mismo cerco de la mira, que se va gastando
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = cub.roto ? '#ff5a45' : '#ffb52e'; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.001, cub.queda / TOPE)); ctx.stroke();
  }
  // flecha hacia arriba: qué hacer para salir
  const a = r * 0.42; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth += 3; flecha(ctx, cx, cy, a); ctx.strokeStyle = '#fff'; ctx.lineWidth -= 3; flecha(ctx, cx, cy, a);
  ctx.font = `800 ${Math.round(Math.max(15, u * 0.045))}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineJoin = 'round'; ctx.strokeText(o.letrero, cx, cy + r + u * 0.06);
  ctx.fillStyle = cub.roto ? '#ff8a7a' : '#fff'; ctx.fillText(o.letrero, cx, cy + r + u * 0.06);
  ctx.restore();
}
function flecha(ctx, x, y, a) { ctx.beginPath(); ctx.moveTo(x, y + a); ctx.lineTo(x, y - a); ctx.moveTo(x - a * 0.7, y - a * 0.3); ctx.lineTo(x, y - a); ctx.lineTo(x + a * 0.7, y - a * 0.3); ctx.stroke(); }

/** Barricada de placas con franja de peligro. e: escala; vida 0..1: con poca, se agrieta. También la usa avatares.js. */
export function placas(ctx, x, y, w, h, e, alfa, vida) {
  ctx.save(); ctx.globalAlpha *= alfa;
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#59625f'); g.addColorStop(0.12, '#3b4341'); g.addColorStop(1, '#1c2120');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  // franja ámbar y negra arriba
  const f = Math.min(h * 0.3, 20 * e); ctx.beginPath(); ctx.rect(x, y, w, f); ctx.clip();
  ctx.fillStyle = '#d99a22'; ctx.fillRect(x, y, w, f); ctx.fillStyle = '#17191a';
  for (let i = x - f; i < x + w + f; i += f * 1.6) { ctx.beginPath(); ctx.moveTo(i, y + f); ctx.lineTo(i + f, y); ctx.lineTo(i + f * 1.8, y); ctx.lineTo(i + f * 0.8, y + f); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.save(); ctx.globalAlpha *= alfa;
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(x, y, w, Math.max(1, 1.6 * e));
  // uniones y remaches
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = Math.max(1, 2 * e); ctx.fillStyle = 'rgba(210,216,210,0.35)';
  const n = Math.max(2, Math.round(w / (150 * e))), p = w / n;
  for (let i = 0; i <= n; i++) {
    const X = x + i * p; if (i && i < n) { ctx.beginPath(); ctx.moveTo(X, y + f); ctx.lineTo(X, y + h); ctx.stroke(); }
    for (const s of [-1, 1]) for (const q of [0.45, 0.8]) { ctx.beginPath(); ctx.arc(X + s * 9 * e, y + h * q, Math.max(0.8, 2.6 * e), 0, TAU); ctx.fill(); }
  }
  if (vida < 0.6) { // grietas: siempre las mismas, se abren al gastarse
    const q = (0.6 - vida) / 0.6; ctx.strokeStyle = 'rgba(5,6,6,0.85)'; ctx.lineWidth = Math.max(1, 3 * e * q); ctx.beginPath();
    for (let i = 0; i < 5; i++) { let X = x + w * (0.14 + 0.18 * i), Y = y + f; ctx.moveTo(X, Y); for (let j = 1; j < 5; j++) { X += Math.sin(i * 7.3 + j * 2.1) * 16 * e; Y += h * 0.13 * q; ctx.lineTo(X, Y); } }
    ctx.stroke();
  }
  ctx.restore();
}
