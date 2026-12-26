// Fondo cuando no hay cámara: el lugar en 360 grados del escenario elegido (mundo3d/vista.js), que se descarga al usarlo.
// Mientras llega, una franja de la misma foto; y si nada de eso se puede, solo noche y niebla.
import { cam, proyectar, horizonteY } from './world.js';
import { idActual } from './escenarios.js';
import { mundo as zombis } from './enemies.js';
import * as vista from './mundo3d/vista.js';

/** Con la cámara a la vista, el lugar se esconde. */
export function esconderLugar() { hay = false; vista.esconder(); zombis.acomodar = null; }
let hay = false;
/** ¿Se está viendo un lugar (en 3D o su franja)? Trae su propia luz: no lleva encima el color del escenario. */
export function hayLugar() { return hay; }
export function dibujarFondo(ctx, t) {
  const id = idActual(); hay = true;
  if (vista.dibujar(id, t)) { ctx.clearRect(0, 0, cam.W, cam.H); zombis.acomodar = vista.acomodar; return; }
  zombis.acomodar = null; if (vista.dibujarPlana(ctx, id)) return;
  hay = false;
  dibujado(ctx, t);
}

const tmp = { x: 0, y: 0, d: 0, s: 0 };
let niebla = null;

export function rehacerDibujos() { niebla = null; }
function crearNiebla() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  rg.addColorStop(0, 'rgba(120,135,140,0.32)');
  rg.addColorStop(1, 'rgba(120,135,140,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  niebla = c;
}

function dibujado(ctx, t) {
  const W = cam.W, H = cam.H;
  const hy = horizonteY(); // horizonte (misma proyección que el mundo)
  // cielo
  const sky = ctx.createLinearGradient(0, Math.min(hy, H) - H, 0, Math.max(0, hy));
  sky.addColorStop(0, '#05070a');
  sky.addColorStop(1, '#1b2429');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, Math.max(0, Math.min(H, hy)));
  // piso
  if (hy < H) {
    const fl = ctx.createLinearGradient(0, Math.max(0, hy), 0, H);
    fl.addColorStop(0, '#141a1b');
    fl.addColorStop(1, '#070908');
    ctx.fillStyle = fl;
    ctx.fillRect(0, Math.max(0, hy), W, H - Math.max(0, hy));
  }
  // niebla baja a la deriva
  if (!niebla) crearNiebla();
  // bancos fijos al mundo, de lejos a cerca: dejan sentir el giro y la distancia sin dibujar nada que parezca un muñeco
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996 + t * 0.012 * (i % 2 ? 1 : -1), d = 26 - i * 0.85;
    if (!proyectar(Math.sin(a) * d, -1.1 + (i % 5) * 0.35, Math.cos(a) * d, tmp, 1)) continue;
    const r = (4.5 + (i * 7 % 5)) * tmp.s;
    if (tmp.x + r * 1.7 < 0 || tmp.x - r * 1.7 > W) continue;
    ctx.globalAlpha = 0.35 + 0.65 * Math.min(1, d / 14);
    ctx.drawImage(niebla, tmp.x - r * 1.7, tmp.y - r * 0.5, r * 3.4, r);
  }
  ctx.globalAlpha = 1;
  // bruma en el horizonte
  const hz = ctx.createLinearGradient(0, hy - H * 0.12, 0, hy + H * 0.1);
  hz.addColorStop(0, 'rgba(70,84,88,0)');
  hz.addColorStop(0.5, 'rgba(70,84,88,0.22)');
  hz.addColorStop(1, 'rgba(70,84,88,0)');
  ctx.fillStyle = hz;
  ctx.fillRect(0, hy - H * 0.12, W, H * 0.22);
}
