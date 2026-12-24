// Cómo se ven el puño y la patada (golpe.js dice cuándo). Se descargan con el primer zombi de la partida.
//   en 3D     modelos/golpe, con los mismos guantes, manga y pintura de las armas, dibujado por armas3d/visor.js
//   sin 3D    una foto de cada uno, movida con la misma postura
// Los gestos son listas de números: guardado, tomando impulso y pegando. Para cambiarlos, cambiar esas listas.
import { capa3d, capaGolpe } from '../gun.js';
import { cero, id3, mano, orienta, porFoto, traerFoto } from '../armas3d/vista.js';

//                       x      y      z     sube   gira   rueda     (metros desde el ojo y radianes; x a la derecha)
const GESTOS = {
  puno: [[-0.300, -0.430, 0.36, 0.95, -0.30, 0.30], [-0.270, -0.330, 0.32, 1.00, -0.25, 0.40], [-0.035, -0.070, 0.56, 0.42, -0.42, -0.30]],
  patada: [[0.120, -0.900, 0.60, -0.10, 0.05, 0.00], [0.090, -0.520, 0.54, 0.70, 0.10, -0.05], [-0.045, -0.105, 0.80, 0.40, 0.10, 0.10]],
};
export const FOTOS = {
  puno: { lado: 480, alto: 800, mx: 300, my: 200, F: 900, z: 0.56, pose: [0, 0, 0.56, 0.72, -0.25, -0.20] },
  patada: { lado: 380, alto: 840, mx: 190, my: 230, F: 900, z: 0.80, pose: [0, 0, 0.80, 0.80, 0.0, 0.0] },
};
const pieza = { puno: mano(), patada: mano() }, nada = { vis: false, m: id3, p: cero, t: cero }, P = new Float64Array(6), fotos = {};
const datos = { id: 'golpe', mejoras: null, grupos: [pieza.puno, nada, nada, pieza.patada, nada, nada, nada, nada], GM: id3, GP: cero, GO: cero, F: 1, W: 0, H: 0, flash: 0, flX: 0, flY: 0, flZ: 0, sinApoyo: false, sinMano: false };

/** b: cuánto toma impulso, d: cuánto pega (0..1, de gun.js). F, W, H: la cámara del arma. */
function dibujar(ctx, tipo, b, d, F, W, H) {
  const [A, B, C] = GESTOS[tipo], o = pieza[tipo];
  for (let i = 0; i < 6; i++) { P[i] = A[i] + (B[i] - A[i]) * Math.min(1, b * 1.2); P[i] += (C[i] - P[i]) * d; }
  orienta(o, 1, P[3], P[4], P[5]); o.t[0] = P[0]; o.t[1] = P[1]; o.t[2] = P[2];
  pieza.puno.vis = tipo === 'puno'; pieza.patada.vis = tipo === 'patada';
  datos.F = F; datos.W = W; datos.H = H;
  if (capa3d.dibujar && capa3d.lista(datos) && capa3d.dibujar(ctx, datos, ctx.canvas ? ctx.canvas.width / W : 1) === true) return;
  const f = fotos[tipo], q = FOTOS[tipo];
  if (!f || !f.complete || !f.naturalWidth) return;
  o.giro = -(P[4] - q.pose[4]); o.alza = 0.7 + 0.3 * Math.min(1.2, Math.sin(P[3] + 0.35) / Math.sin(q.pose[3] + 0.35));
  const baja = (q.alto - q.my) * F / q.F * q.z / P[2] * Math.cos(o.giro); // el corte del brazo o de la pierna queda siempre fuera de la pantalla
  o.alza = Math.max(o.alza, (H / 2 + P[1] / P[2] * F + 24) / baja);
  porFoto(ctx, f, q, o, 1, datos);
}
export function preparar() { for (const t in FOTOS) fotos[t] = fotos[t] || traerFoto(`modelos/golpe/${t}.webp`); capaGolpe.dibujar = dibujar; capaGolpe.modelo = 'golpe'; }
/** Solo para hacer las fotos (tools/armas3d/foto-garra.mjs). */
export function _fija(tipo, x, y) { const q = FOTOS[tipo], o = pieza[tipo]; orienta(o, 1, q.pose[3], q.pose[4], q.pose[5]); o.t = [x, y, q.z]; pieza.puno.vis = tipo === 'puno'; pieza.patada.vis = tipo === 'patada'; return Object.assign(datos, { F: q.F, W: q.lado, H: q.alto }); }
