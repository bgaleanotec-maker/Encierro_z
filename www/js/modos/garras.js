// Las manos del zombi en primera persona (Infección). Se descargan solo al jugar ese modo.
//   en 3D     el modelo de modelos/garras, con la luz del cuarto, dibujado por armas3d/visor.js
//   sin 3D    una foto de ese mismo modelo (modelos/garras/garra.webp), movida con la misma postura
// Las posturas son listas de números; el juego pasa de una a otra. Para cambiar el gesto, cambiar esas listas.
import { capa3d } from '../gun.js';
import { aim } from '../aim.js';
import { cub } from '../cubrirse.js';

//              x      y     z    sube  gira  rueda  cierra    (metros, radianes y 0..1; x hacia afuera, y sobre el borde de abajo)
const REPOSO = [0.122, 0.150, 0.52, 0.80, 0.20, 0.16, 0.10];
const ACECHO = [0.112, 0.180, 0.55, 0.92, 0.16, 0.06, -0.10]; // con alguien al alcance: manos arriba y dedos abiertos
const CARGA = [0.125, 0.285, 0.50, 1.32, -0.05, -0.30, -0.22];
const GOLPE = [-0.030, 0.225, 0.56, 0.34, 0.62, 0.70, 1.00];
// La foto se toma con esta postura y este F (px por metro a 1 m); la muñeca queda en (mx, my) de la imagen. La hace tools/armas3d/foto-garra.mjs
export const FOTO = { lado: 400, alto: 980, mx: 195, my: 350, F: 860, z: 0.52, pose: [0, 0, 0.52, 1.12, 0.10, 0.10, 0.06] };

const id3 = [1, 0, 0, 0, 1, 0, 0, 0, 1], cero = [0, 0, 0];
const mano = () => ({ m: new Float64Array(9), p: cero, t: [0, 0, 0], vis: true, cierra: 0, giro: 0, alza: 1 });
const der = mano(), izq = mano(), nada = { vis: false, m: id3, p: cero, t: cero };
const datos = { id: 'garras', mejoras: null, grupos: [der, nada, nada, izq, nada, nada, nada, nada], GM: id3, GP: cero, GO: cero, F: 1, W: 0, H: 0, flash: 0, flX: 0, flY: 0, flZ: 0, sinApoyo: false, sinMano: false };
const P = new Float64Array(7);
let foto = null, sale = 0, alerta = 0, lx = 0, ly = 0;

/** Trae la foto de respaldo. El modelo 3D lo pide armas3d/encender.js. */
export function preparar() {
  if (foto || typeof Image === 'undefined') return;
  foto = new Image(); foto.decoding = 'async'; foto.src = 'modelos/garras/garra.webp';
}
/** Recién convertido: las manos entran desde abajo. */
export function entrar() { sale = 0; }

function orienta(o, s, a, b, c) {
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c), m = o.m;
  // giro·subida·rueda; en espejo cambian de signo la primera fila y la primera columna, menos la esquina
  m[0] = cb * cc + sb * sa * sc; m[1] = -s * (cb * sc - sb * sa * cc); m[2] = -s * sb * ca;
  m[3] = s * ca * sc; m[4] = ca * cc; m[5] = sa;
  m[6] = s * (sb * cc - cb * sa * sc); m[7] = -(sb * sc + cb * sa * cc); m[8] = cb * ca;
}

const suave = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const hacia = (B, k) => { for (let i = 0; i < 7; i++) P[i] += (B[i] - P[i]) * k; };

/** Solo para hacer la foto. */
export function _fija(e) { alerta = 0; const l = FOTO.pose; orienta(der, 1, l[3], l[4], l[5]); der.t = [(e.x), (e.y), FOTO.z]; der.cierra = l[6]; izq.vis = false; Object.assign(datos, { F: FOTO.F, W: FOTO.lado, H: FOTO.alto }); return datos; }

// s: 1 derecha, -1 izquierda (es la derecha en espejo). k: avance del zarpazo, 0..1, o -1 si no ataca
function pose(o, s, k, e) {
  for (let i = 0; i < 7; i++) P[i] = REPOSO[i];
  hacia(ACECHO, alerta);
  const f = e.fase + (s > 0 ? 1.7 : 0);
  P[1] += Math.sin(f) * 0.009; P[2] += Math.cos(f) * 0.010; P[3] += Math.sin(f * 0.5 + s) * 0.045; P[5] += Math.sin(e.t * 0.9 + s) * 0.05;
  P[6] += 0.09 * Math.sin(e.t * 1.7 + s * 1.3) + 0.12 * Math.max(0, Math.sin(e.t * 3.1 + s * 2) - 0.8) * 5 * (1 - alerta);
  if (s < 0) { P[0] += 0.010; P[1] -= 0.014; P[5] += 0.12; P[6] += 0.12; } // que no parezcan calcadas
  if (k >= 0) { hacia(CARGA, suave(k / 0.26)); hacia(GOLPE, suave((k - 0.26) / 0.24)); const v = suave((k - 0.62) / 0.38); if (v > 0) { const r = s < 0 ? 0.12 : 0; for (let i = 0; i < 7; i++) P[i] += ((alerta > 0.5 ? ACECHO : REPOSO)[i] + (i > 4 ? r : 0) - P[i]) * v; } }
  else if (e.k >= 0) { const b = Math.sin(Math.PI * e.k); P[0] += 0.045 * b; P[1] -= 0.055 * b; } // la otra deja pasar
  P[1] -= (1 - suave(sale)) * 0.30 + cub.v * 0.20;
  const b = P[4]; orienta(o, s, P[3], b, P[5]);
  const borde = -(e.H / 2 / e.F) * P[2];
  o.t[0] = s * P[0] * e.abre + lx; o.t[1] = borde + P[1] * e.sube + ly; o.t[2] = P[2]; o.cierra = Math.max(-0.35, Math.min(1.1, P[6])); o.giro = -s * (b * 1.1 - FOTO.pose[4]); o.alza = 0.62 + 0.38 * Math.min(1.3, Math.sin(P[3] + 0.32) / 0.9);
}

/** e: { W, H, t, dt, fase (del paso), k (avance del zarpazo o -1), lado, cerca } */
function porFoto(ctx, o, s, e) {
  const k = e.F / FOTO.F * FOTO.z / o.t[2];
  ctx.save(); ctx.translate(e.W / 2 + o.t[0] / o.t[2] * e.F, e.H / 2 - o.t[1] / o.t[2] * e.F); ctx.rotate(o.giro); ctx.scale(s * k, k * o.alza);
  ctx.drawImage(foto, -FOTO.mx, -FOTO.my, FOTO.lado, FOTO.alto); ctx.restore();
}
export function dibujar(ctx, e) {
  const vert = e.H > e.W;
  e.F = vert ? Math.min(e.W * 1.32, e.H * 0.80) : Math.min(e.H * 1.12, e.W * 0.70);
  e.abre = vert ? 1 : 1.9; e.sube = vert ? 1 : 0.80;
  sale = Math.min(1, sale + e.dt / 0.55); alerta += ((e.cerca ? 1 : 0) - alerta) * Math.min(1, e.dt * 7);
  lx += (Math.max(-0.02, Math.min(0.02, -aim.deltaYaw * 0.6)) - lx) * 0.35; ly += (Math.max(-0.02, Math.min(0.02, aim.deltaPitch * 0.6)) - ly) * 0.35;
  pose(der, 1, e.lado > 0 ? e.k : -1, e); pose(izq, -1, e.lado < 0 ? e.k : -1, e);
  datos.F = e.F; datos.W = e.W; datos.H = e.H;
  if (capa3d.dibujar) {
    try { if (capa3d.lista(datos) && capa3d.dibujar(ctx, datos, ctx.canvas ? ctx.canvas.width / e.W : 1) === true) return; } catch (x) { capa3d.dibujar = null; } // encender.js lo ve y no insiste
  }
  if (foto && foto.complete && foto.naturalWidth) { porFoto(ctx, izq, -1, e); porFoto(ctx, der, 1, e); }
}
