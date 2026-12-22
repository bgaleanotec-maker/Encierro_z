// Comodidad contra el mareo (pedido de Brian, 22 dic): en Zombis los enemigos aparecen al frente
// y no alrededor, y unas ayudas ligeras para quien se marea al girar con el celular.
//   giro (ajuste): ancho total del arco al frente: '90', '120' (por defecto), '180' o '360' (todo alrededor).
//   comodo (ajuste, encendido por defecto): oscurece los bordes de la imagen mientras giras rápido
//   (viñeta de giro, técnica usual en realidad virtual) y propone un descanso cada 20 minutos.
// El frente se fija al empezar la partida, donde mira el celular: los zombis no lo persiguen al girar.
import { settings } from './settings.js';

/** Medio ángulo (rad) del arco de aparición según el ajuste. */
export const ARCOS = { '90': Math.PI / 4, '120': Math.PI / 3, '180': Math.PI / 2, '360': Math.PI };
export function arcoAjuste(v) { return ARCOS[v] != null ? ARCOS[v] : ARCOS['120']; }

/** Sacudida de pantalla: va al arma (no mueve el mundo ni la imagen de la cámara) y solo al 30 %. */
export const SACUDIDA_ARMA = 0.3;

/** "Me mareo": deja todo en lo más cómodo, al instante. Devuelve el medio ángulo nuevo. */
export function meMareo(s) {
  s.giro = '90'; s.temblor = false; s.comodo = true;
  return ARCOS['90'];
}

const DESCANSO_S = 20 * 60;
const c = { v: 0, juego: 0, proximo: DESCANSO_S };

/** Reinicia el conteo (nueva partida). */
export function reiniciar() { c.v = 0; c.juego = 0; c.proximo = DESCANSO_S; }

/**
 * Cada cuadro. deltaYaw: giro del último cuadro (rad). jugando: la partida corre (no en pausa ni menú).
 * Devuelve true cuando toca proponer un descanso (una vez cada 20 min de juego).
 */
export function actualizar(dt, deltaYaw, jugando) {
  if (dt > 0) {
    const vel = Math.abs(deltaYaw) / dt; // rad/s
    const k = 1 - Math.exp(-dt * (vel > c.v ? 14 : 5)); // sube rápido, baja suave
    c.v += (vel - c.v) * k;
  }
  if (!jugando) return false;
  c.juego += dt;
  if (settings.comodo !== false && c.juego >= c.proximo) { c.proximo = c.juego + DESCANSO_S; return true; }
  return false;
}

/** Opacidad de la viñeta (0 a 0,55) para la velocidad de giro actual. */
export function intensidad() {
  if (settings.comodo === false) return 0;
  return Math.max(0, Math.min(0.55, (c.v - 1.3) / 3.2));
}

/** Viñeta de giro: un solo degradado radial, solo cuando hace falta. */
export function dibujar(ctx, W, H) {
  const a = intensidad();
  if (a < 0.02) return;
  const r = Math.hypot(W, H) / 2;
  const g = ctx.createRadialGradient(W / 2, H / 2, r * 0.42, W / 2, H / 2, r);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${(a * 1.6).toFixed(3)})`);
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

export const _estado = c; // para pruebas
