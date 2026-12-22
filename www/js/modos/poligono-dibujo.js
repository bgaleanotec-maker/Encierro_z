// Dibujo del polígono: blancos procedurales (papel con anillos, silueta de cartón, rehén, placa de acero
// colgante y pines blindados) y el campo de tiro cuando no hay cámara. Sin imágenes: todo en canvas 2D.
// Cada blanco se dibuja en su propio marco (metros, v hacia arriba) que da poligono.js: así la física
// (inclinación de la bisagra) y la perspectiva salen solas.
import { cam, proyectar, OJO, horizonteY } from '../world.js';
import { t } from '../i18n.js';

const q = { x: 0, y: 0, d: 0, s: 0 }, q2 = { x: 0, y: 0, d: 0, s: 0 };

function enMarco(ctx, b, E) {
  const s = b.scr, R = s.R;
  ctx.save();
  ctx.transform(R.x, R.y, E.x, E.y, s.P.x - s.piv * E.x, s.P.y - s.piv * E.y);
}
// marco sin inclinar (patas, soportes)
const E0 = { x: 0, y: 0 };

export function dibujarBlanco(ctx, b, f) {
  const s = b.scr;
  ctx.globalAlpha = b.estado === 'oculto' ? 0 : 1;
  sombra(ctx, b);
  if (b.tipo === 'acero') { dibujarAcero(ctx, b, f); ctx.globalAlpha = 1; return; }
  // soporte fijo (patas) solo para papel: el cartón cae con sus patas (bisagra en el piso)
  enMarco(ctx, b, s.E);
  if (b.tipo === 'papel') papel(ctx, b, f);
  else if (b.tipo === 'carton') silueta(ctx, b, f, false);
  else if (b.tipo === 'rehen') silueta(ctx, b, f, true);
  else if (b.tipo === 'blindado') pin(ctx, b, f);
  ctx.restore();
  // etiqueta del rehén (en pantalla, sin deformar)
  if (b.tipo === 'rehen' && b.estado !== 'oculto') {
    const ty = s.P.y + s.E.y * (f.cabeza + 0.32), tx = s.P.x + s.E.x * (f.cabeza + 0.32);
    const fs = Math.max(10, Math.min(18, Math.hypot(s.R.x, s.R.y) * 0.11));
    ctx.font = `800 ${Math.round(fs)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.fillStyle = b.rehenT > 0 ? '#ff6b5e' : '#9fd3ff';
    ctx.strokeText(t('pol.rehen'), tx, ty); ctx.fillText(t('pol.rehen'), tx, ty);
  }
  ctx.globalAlpha = 1;
}

function sombra(ctx, b) {
  if (!proyectar(b.x, -OJO, b.z, q, 0.3)) return;
  const rx = Math.hypot(b.scr.R.x, b.scr.R.y) * (b.tipo === 'blindado' ? 0.12 : 0.3);
  const ry = rx * Math.max(0.08, Math.min(0.5, OJO / Math.max(1, b.d) * 0.4));
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(q.x, q.y, rx, ry, 0, 0, 6.2832); ctx.fill();
}

function patas(ctx, alto, sep, color) {
  ctx.fillStyle = color;
  ctx.fillRect(-sep - 0.02, 0, 0.04, alto);
  ctx.fillRect(sep - 0.02, 0, 0.04, alto);
  ctx.fillRect(-sep - 0.08, 0, sep * 2 + 0.16, 0.035); // base
}

function agujeros(ctx, b) {
  const A = b.agujeros;
  for (let i = 0; i < A.length; i += 2) {
    ctx.fillStyle = 'rgba(20,14,8,0.9)';
    ctx.beginPath(); ctx.arc(A[i], A[i + 1], 0.009, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.003;
    ctx.beginPath(); ctx.arc(A[i], A[i + 1], 0.013, 0, 6.2832); ctx.stroke();
  }
}

function papel(ctx, b, f) {
  patas(ctx, f.v0, 0.16, '#6b4a2b');
  const w = f.ancho / 2;
  ctx.fillStyle = b.golpeT > 0 ? '#ffffff' : '#ece6d6';
  ctx.fillRect(-w, f.v0, w * 2, f.v1 - f.v0);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.006; ctx.strokeRect(-w, f.v0, w * 2, f.v1 - f.v0);
  // anillos
  const anillos = [0.21, 0.16, 0.11, 0.06];
  anillos.forEach((r, i) => {
    ctx.fillStyle = i % 2 ? '#ece6d6' : '#1d1d1d';
    if (i === 3) ctx.fillStyle = '#c8102e';
    ctx.beginPath(); ctx.arc(0, f.cv, r, 0, 6.2832); ctx.fill();
  });
  ctx.strokeStyle = '#1d1d1d'; ctx.lineWidth = 0.004;
  ctx.beginPath(); ctx.moveTo(-w, f.cv); ctx.lineTo(w, f.cv); ctx.moveTo(0, f.v0); ctx.lineTo(0, f.v1); ctx.stroke();
  agujeros(ctx, b);
}

function silueta(ctx, b, f, rehen) {
  patas(ctx, f.t0, 0.12, rehen ? '#7d8c99' : '#6b4a2b');
  const claro = b.golpeT > 0;
  const base = rehen ? (b.rehenT > 0 ? '#ffd9d5' : '#e8eef3') : claro ? '#d7b17d' : '#b8895a';
  const borde = rehen ? '#2f7fd1' : '#6e4a28';
  ctx.fillStyle = base;
  ctx.beginPath();
  const t0 = f.t0, t1 = f.t1;
  ctx.moveTo(-0.18, t0); ctx.lineTo(0.18, t0);
  ctx.lineTo(0.23, t1 - 0.12); ctx.quadraticCurveTo(0.23, t1, 0.12, t1);
  ctx.lineTo(0.06, t1); ctx.lineTo(0.05, t1 + 0.04); ctx.lineTo(-0.05, t1 + 0.04); ctx.lineTo(-0.06, t1);
  ctx.lineTo(-0.12, t1); ctx.quadraticCurveTo(-0.23, t1, -0.23, t1 - 0.12);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, f.cabeza, f.rc, 0, 6.2832); ctx.fill();
  if (rehen) {
    // manos arriba
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * 0.17, t1 - 0.1); ctx.lineTo(sx * 0.27, 1.7); ctx.lineTo(sx * 0.21, 1.72); ctx.lineTo(sx * 0.13, t1 - 0.04);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(sx * 0.245, 1.74, 0.04, 0, 6.2832); ctx.fill();
    }
    // camisa azul y franja de "no disparar"
    ctx.fillStyle = 'rgba(47,127,209,0.75)';
    ctx.fillRect(-0.16, t0 + 0.08, 0.32, 0.32);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.02;
    ctx.beginPath(); ctx.moveTo(-0.1, t0 + 0.14); ctx.lineTo(0.1, t0 + 0.34); ctx.moveTo(0.1, t0 + 0.14); ctx.lineTo(-0.1, t0 + 0.34); ctx.stroke();
  } else {
    // zonas de puntaje marcadas (A en el pecho y la cabeza)
    ctx.strokeStyle = 'rgba(80,50,25,0.55)'; ctx.lineWidth = 0.006;
    ctx.strokeRect(-0.075, t0 + 0.32, 0.15, 0.28);
    ctx.beginPath(); ctx.arc(0, f.cabeza, f.rc * 0.55, 0, 6.2832); ctx.stroke();
  }
  ctx.strokeStyle = borde; ctx.lineWidth = rehen ? 0.02 : 0.01;
  ctx.beginPath(); ctx.arc(0, f.cabeza, f.rc, 0, 6.2832); ctx.stroke();
  agujeros(ctx, b);
}

function pin(ctx, b, f) {
  ctx.fillStyle = b.golpeT > 0 ? '#c9d1d6' : '#7f8a91';
  ctx.fillRect(-f.ancho, 0.03, f.ancho * 2, f.alto - 0.03);
  ctx.beginPath(); ctx.arc(0, f.alto + 0.05, f.rc, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#3b4247'; ctx.fillRect(-f.ancho - 0.03, 0, f.ancho * 2 + 0.06, 0.035);
  ctx.fillStyle = '#ffcf4a';
  ctx.fillRect(-f.ancho, f.alto * 0.45, f.ancho * 2, 0.03); // franja: "blindado"
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-f.ancho + 0.01, 0.05, 0.015, f.alto - 0.08);
}

// Placa de acero colgada de un marco: el marco no se mueve, la placa es un péndulo.
function dibujarAcero(ctx, b, f) {
  const s = b.scr;
  E0.x = s.U.x; E0.y = s.U.y;
  enMarco(ctx, b, E0);
  ctx.fillStyle = '#3d3f43';
  ctx.fillRect(-0.32, 0, 0.04, f.piv + 0.08);
  ctx.fillRect(0.28, 0, 0.04, f.piv + 0.08);
  ctx.fillRect(-0.34, f.piv, 0.68, 0.05);
  ctx.fillRect(-0.4, 0, 0.18, 0.03); ctx.fillRect(0.22, 0, 0.18, 0.03);
  ctx.restore();
  enMarco(ctx, b, s.E);
  const cy = f.piv - f.L;
  ctx.strokeStyle = '#8b8f94'; ctx.lineWidth = 0.008;
  ctx.beginPath(); ctx.moveTo(-0.05, f.piv); ctx.lineTo(-0.04, cy + f.r * 0.8); ctx.moveTo(0.05, f.piv); ctx.lineTo(0.04, cy + f.r * 0.8); ctx.stroke();
  ctx.fillStyle = b.golpeT > 0 ? '#f5f5f0' : b.estado === 'abajo' ? '#9aa4aa' : '#d9dde0';
  ctx.beginPath(); ctx.arc(0, cy, f.r, 0, 6.2832); ctx.fill();
  ctx.strokeStyle = '#5a6066'; ctx.lineWidth = 0.012; ctx.stroke();
  ctx.fillStyle = b.estado === 'abajo' ? 'rgba(200,16,46,0.45)' : '#c8102e';
  ctx.beginPath(); ctx.arc(0, cy, f.r * 0.35, 0, 6.2832); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------ campo de tiro (sin cámara)
const P0 = { x: 0, y: 0, d: 0, s: 0 }, P1 = { x: 0, y: 0, d: 0, s: 0 };
function linea(ctx, x0, z0, x1, z1, y) {
  if (!proyectar(x0, y, z0, P0, 0.4) || !proyectar(x1, y, z1, P1, 0.4)) return false;
  ctx.moveTo(P0.x, P0.y); ctx.lineTo(P1.x, P1.y);
  return true;
}
export function dibujarCampo(ctx, tt, yaw0) {
  const W = cam.W, Hh = cam.H;
  const hy = horizonteY();
  // cielo de atardecer
  const g = ctx.createLinearGradient(0, hy - Hh, 0, hy);
  g.addColorStop(0, '#0d1420'); g.addColorStop(0.7, '#27323d'); g.addColorStop(1, '#4b4a46');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, Math.max(0, Math.min(Hh, hy)));
  // piso de tierra
  const g2 = ctx.createLinearGradient(0, hy, 0, hy + Hh);
  g2.addColorStop(0, '#3a362f'); g2.addColorStop(1, '#2a2621');
  ctx.fillStyle = g2; ctx.fillRect(0, Math.max(0, hy), W, Hh);
  const s = Math.sin(yaw0), c = Math.cos(yaw0);
  const X = (u, v) => u * c + v * s, Zz = (u, v) => -u * s + v * c; // (u lateral, v al frente) en el marco del campo
  const y = -OJO;
  // talud de tierra al fondo (13 m) y muros laterales
  ctx.fillStyle = '#4a3b2c';
  poligono(ctx, [[-9, 13, y], [9, 13, y], [9, 13.6, y + 3.2], [-9, 13.6, y + 3.2]], X, Zz);
  ctx.fillStyle = '#3c3e40';
  poligono(ctx, [[-5, 0.5, y], [-5, 13, y], [-5, 13, y + 2.4], [-5, 0.5, y + 2.4]], X, Zz);
  poligono(ctx, [[5, 0.5, y], [5, 13, y], [5, 13, y + 2.4], [5, 0.5, y + 2.4]], X, Zz);
  // carriles y distancias
  ctx.strokeStyle = 'rgba(235,228,210,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let u = -4; u <= 4; u += 2) linea(ctx, X(u, 1), Zz(u, 1), X(u, 13), Zz(u, 13), y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,207,74,0.5)'; ctx.lineWidth = 2;
  ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,207,74,0.8)';
  for (const v of [3, 5, 8, 12]) {
    ctx.beginPath();
    if (linea(ctx, X(-4.5, v), Zz(-4.5, v), X(4.5, v), Zz(4.5, v), y)) ctx.stroke();
    if (proyectar(X(-1.7, v), y + 0.02, Zz(-1.7, v), P0, 0.4)) ctx.fillText(v + ' m', P0.x, P0.y - 4);
  }
  // luces del campo
  for (const [u, v] of [[-4.8, 4], [4.8, 4], [-4.8, 10], [4.8, 10]]) {
    if (!proyectar(X(u, v), y + 2.6, Zz(u, v), P0, 0.4)) continue;
    const r = Math.max(6, 0.9 * P0.s);
    const gl = ctx.createRadialGradient(P0.x, P0.y, 0, P0.x, P0.y, r);
    gl.addColorStop(0, 'rgba(255,240,200,0.9)'); gl.addColorStop(0.2, 'rgba(255,220,150,0.35)'); gl.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = gl; ctx.fillRect(P0.x - r, P0.y - r, r * 2, r * 2);
  }
}
function poligono(ctx, pts, X, Zz) {
  ctx.beginPath();
  let n = 0;
  for (const [u, v, y] of pts) {
    if (!proyectar(X(u, v), y, Zz(u, v), q2, 0.3)) continue;
    if (n++) ctx.lineTo(q2.x, q2.y); else ctx.moveTo(q2.x, q2.y);
  }
  if (n > 2) { ctx.closePath(); ctx.fill(); }
}
