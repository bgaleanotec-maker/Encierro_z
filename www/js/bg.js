// Fondo cuando no hay cámara: el lugar en 360 grados del escenario elegido (mundo3d/vista.js), que se descarga al usarlo.
// Mientras llega, una franja de la misma foto; y si nada de eso se puede, el fondo dibujado de siempre.
import { cam, proyectar, OJO, horizonteY } from './world.js';
import { idActual } from './escenarios.js';
import { mundo as zombis } from './enemies.js';

export let vista = null; let pedida = false;
function traerVista() { if (pedida) return; pedida = true; import('./mundo3d/vista.js').then((m) => { vista = m; }).catch(() => { setTimeout(() => { pedida = false; }, 8000); }); }
/** Con la cámara a la vista, el lugar se esconde. */
export function esconderLugar() { hay = false; if (vista) { vista.esconder(); zombis.acomodar = null; } }
let hay = false;
/** ¿Se está viendo un lugar (en 3D o su franja)? Trae su propia luz: no lleva encima el color del escenario. */
export function hayLugar() { return hay; }
export function dibujarFondo(ctx, t) {
  if (!vista) traerVista();
  else { const id = idActual(); hay = true; if (vista.dibujar(id, t)) { ctx.clearRect(0, 0, cam.W, cam.H); zombis.acomodar = vista.acomodar; return; } zombis.acomodar = null; if (vista.dibujarPlana(ctx, id)) return; }
  hay = false;
  dibujado(ctx, t);
}

const tmp = { x: 0, y: 0, d: 0, s: 0 };
const tmp2 = { x: 0, y: 0, d: 0, s: 0 };
let niebla = null;

// columnas / árboles secos fijos alrededor del jugador
const POSTES = [];
for (let i = 0; i < 18; i++) {
  const a = (i / 18) * Math.PI * 2 + Math.sin(i * 7.3) * 0.15;
  POSTES.push({ a, d: 26 + (Math.sin(i * 3.1) + 1) * 8, h: 3 + (Math.sin(i * 5.7) + 1) * 2.5, w: 0.35 + (i % 3) * 0.15, arbol: i % 3 !== 0 });
}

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
  // luna difusa
  if (proyectar(Math.sin(0.6) * 100, 38, Math.cos(0.6) * 100, tmp, 1)) {
    const r = 34 * (cam.focal / 900);
    ctx.fillStyle = 'rgba(200,210,200,0.10)';
    ctx.beginPath(); ctx.arc(tmp.x, tmp.y, r * 3, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(214,220,206,0.55)';
    ctx.beginPath(); ctx.arc(tmp.x, tmp.y, r, 0, 6.2832); ctx.fill();
  }
  // anillos y radios en el piso
  ctx.strokeStyle = 'rgba(120,140,140,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const radios = [2, 4, 7, 11, 16, 23];
  for (let ri = 0; ri < radios.length; ri++) {
    const R = radios[ri];
    let pen = false;
    for (let k = -14; k <= 14; k++) {
      const a = cam.yaw + k * 0.09;
      if (proyectar(Math.sin(a) * R, -OJO, Math.cos(a) * R, tmp, 0.3)) {
        if (pen) ctx.lineTo(tmp.x, tmp.y); else { ctx.moveTo(tmp.x, tmp.y); pen = true; }
      } else pen = false;
    }
  }
  const base = Math.round(cam.yaw / 0.2618) * 0.2618;
  for (let k = -5; k <= 5; k++) {
    const a = base + k * 0.2618;
    const sa = Math.sin(a), ca = Math.cos(a);
    if (proyectar(sa * 1.5, -OJO, ca * 1.5, tmp, 0.3) && proyectar(sa * 30, -OJO, ca * 30, tmp2, 0.3)) {
      ctx.moveTo(tmp.x, tmp.y); ctx.lineTo(tmp2.x, tmp2.y);
    }
  }
  ctx.stroke();
  // postes y árboles
  for (let i = 0; i < POSTES.length; i++) {
    const p = POSTES[i];
    const X = Math.sin(p.a) * p.d, Z = Math.cos(p.a) * p.d;
    if (!proyectar(X, -OJO, Z, tmp, 1)) continue;
    if (!proyectar(X, -OJO + p.h, Z, tmp2, 1)) continue;
    const w = p.w * tmp.s;
    if (tmp.x + w * 6 < 0 || tmp.x - w * 6 > W) continue;
    ctx.fillStyle = 'rgba(6,8,9,0.9)';
    ctx.fillRect(tmp.x - w / 2, tmp2.y, w, tmp.y - tmp2.y);
    if (p.arbol) {
      ctx.strokeStyle = 'rgba(6,8,9,0.85)';
      ctx.lineWidth = Math.max(1, w * 0.35);
      ctx.beginPath();
      const hh = tmp.y - tmp2.y;
      for (let b = 0; b < 4; b++) {
        const y0 = tmp2.y + hh * (0.15 + b * 0.12);
        const dir = b % 2 ? 1 : -1;
        ctx.moveTo(tmp.x, y0);
        ctx.lineTo(tmp.x + dir * w * (2.5 + b), y0 - hh * 0.12);
        ctx.lineTo(tmp.x + dir * w * (3.4 + b), y0 - hh * 0.2);
      }
      ctx.stroke();
    }
  }
  // niebla baja a la deriva
  if (!niebla) crearNiebla();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + t * 0.012 * (i % 2 ? 1 : -1);
    const d = 9 + (i % 4) * 4;
    if (!proyectar(Math.sin(a) * d, -1.2, Math.cos(a) * d, tmp, 1)) continue;
    const r = 6 * tmp.s;
    ctx.drawImage(niebla, tmp.x - r * 1.6, tmp.y - r * 0.6, r * 3.2, r * 1.2);
  }
  // bruma en el horizonte
  const hz = ctx.createLinearGradient(0, hy - H * 0.12, 0, hy + H * 0.1);
  hz.addColorStop(0, 'rgba(70,84,88,0)');
  hz.addColorStop(0.5, 'rgba(70,84,88,0.22)');
  hz.addColorStop(1, 'rgba(70,84,88,0)');
  ctx.fillStyle = hz;
  ctx.fillRect(0, hy - H * 0.12, W, H * 0.22);
}
