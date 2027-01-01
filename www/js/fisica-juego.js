// Física del juego sobre fisica.js: casquillos que caen al piso de verdad (con su tintineo cuando tocan),
// escombros de las explosiones y la caída de los zombis abatidos (muñeco de 3 puntos).
// Marco del jugador (ojo en el origen, piso en y = -OJO). Un solo mundo con cupo fijo.
import { Mundo, munecoCaida, inclinacion, soltarMuneco } from './fisica.js';
import { OJO, cam, proyectar } from './world.js';
import { wrap } from './aim.js';
import * as S from './audio.js';
import { factorParticulas } from './rendimiento.js';

export const mundo = new Mundo({ piso: () => -OJO, max: 80 });
const VIDA_CASQUILLO = 14, VIDA_ESCOMBRO = 7;
let nMun = 0;
function contar(tipo) { let n = 0; for (const b of mundo.cuerpos) if (b.tipo === tipo) n++; return n; }

/** Paredes del cuarto calibrado (o ninguna). Llamar cada cuadro. */
export function sincronizar(limite) { mundo.limite = limite || null; }

export function actualizar(dt) {
  mundo.paso(dt);
  // los casquillos y escombros viejos se van (los dormidos siguen hasta su tiempo)
  const C = mundo.cuerpos;
  for (let i = C.length - 1; i >= 0; i--) {
    const b = C[i];
    if ((b.tipo === 'casquillo' && b.t > VIDA_CASQUILLO) || (b.tipo === 'escombro' && b.t > VIDA_ESCOMBRO) || b.y < -OJO - 2) {
      if (!b.enlazado) mundo.quitar(b);
    }
  }
}

export function vaciar() { mundo.vaciar(); nMun = 0; }

function panDe(b) { return Math.sin(wrap(Math.atan2(b.x, b.z) - cam.yaw)); }
function chocaCasquillo(b, fuerza) {
  if (b.datos.sonidos >= 2 || fuerza < 0.8) return;
  b.datos.sonidos++;
  const d = Math.hypot(b.x, b.y, b.z);
  S.sfxCasquillo(b.datos.tipo === 'esc' ? 'escopeta' : 'metal', 0, panDe(b), Math.min(1, fuerza / 3) * Math.max(0.25, 1 - d / 6) * (b.datos.sonidos === 1 ? 1 : 0.5));
}

/** Casquillo expulsado por el arma (tipo 'p9' | 'r556' | 'esc' | 'm357'). caer: cae a los pies (revólver). lado: 1 derecha, -1 izquierda. */
export function casquillo(tipo, caer, lado = 1) {
  const max = Math.round(24 * factorParticulas());
  if (contar('casquillo') >= max) { // recicla el más viejo
    let viejo = null;
    for (const b of mundo.cuerpos) if (b.tipo === 'casquillo' && (!viejo || b.t > viejo.t)) viejo = b;
    if (viejo) mundo.quitar(viejo);
  }
  // sale de un costado del arma, a la altura del pecho, un poco adelante
  const rx = cam.rx * lado, rz = cam.rz * lado, fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  const x = rx * 0.12 + fx * 0.35, z = rz * 0.12 + fz * 0.35, y = -0.22;
  const v = caer ? 0.3 : 1.6 + Math.random() * 0.9;
  const b = mundo.cuerpo({
    x, y, z, r: tipo === 'esc' ? 0.012 : 0.006, masa: 0.01, rest: tipo === 'esc' ? 0.25 : 0.5, fric: 0.6, rod: 0.9, desliza: 0.6,
    vx: rx * v - fx * 0.3 + (Math.random() - 0.5) * 0.3, vy: caer ? -0.5 : 1.2 + Math.random() * 0.8, vz: rz * v - fz * 0.3 + (Math.random() - 0.5) * 0.3,
    vgiro: (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 14), giro: Math.random() * 6.28,
    tipo: 'casquillo', datos: { tipo, sonidos: 0, L: tipo === 'esc' ? 0.07 : tipo === 'r556' ? 0.045 : tipo === 'm357' ? 0.033 : 0.019 },
    alChocar: chocaCasquillo,
  });
  return b;
}

/** Escombros de una explosión en (x, y, z). Solo mientras bajan las imágenes de destruccion/: después, los pedazos los pone huellas.js. */
export function escombros(x, y, z, n) {
  const k = Math.max(2, Math.round((n || 10) * factorParticulas()));
  let n0 = contar('escombro');
  for (let i = 0; i < k; i++) {
    if (n0++ >= 18) break;
    const a = Math.random() * 6.2832, sp = 2.5 + Math.random() * 5;
    const b = mundo.cuerpo({
      x: x + Math.cos(a) * 0.1, y: Math.max(y, -OJO + 0.05) + 0.05, z: z + Math.sin(a) * 0.1,
      vx: Math.cos(a) * sp, vy: 1.2 + Math.random() * 3, vz: Math.sin(a) * sp,
      r: 0.015 + Math.random() * 0.03, masa: 0.2, rest: 0.3, fric: 0.7, rod: 1.1, desliza: 0.55, aire: 0.15,
      vgiro: (Math.random() - 0.5) * 30, tipo: 'escombro', datos: { c: Math.random(), lados: 3 + ((Math.random() * 3) | 0) },
    });
  }
}

/** Empuje de explosión a todo lo suelto (casquillos, escombros y cuerpos que caen). */
export function impulso(x, y, z, R, F) {
  mundo.impulso(x, y, z, R, F);
  // un casquillo pesa 10 gramos: sin tope, la onda lo sacaba del mapa. Sale rodando por el piso, no hacia el techo
  for (const b of mundo.cuerpos) {
    if (b.tipo !== 'casquillo' && b.tipo !== 'escombro') continue;
    const v = Math.hypot(b.vx, b.vz); if (v > 5) { b.vx *= 5 / v; b.vz *= 5 / v; } if (b.vy > 2.4) b.vy = 2.4;
  }
}

/**
 * Caída de un zombi abatido: (x, z) donde está, alto, (vx, vz) empuje en m/s.
 * Devuelve el muñeco o null si no hay cupo (entonces se usa la animación de siempre).
 */
export function caida(x, z, alto, vx, vz) {
  if (nMun >= 8) return null;
  const m = munecoCaida(mundo, x, z, alto, vx, vz, 100 + nMun);
  if (m) nMun++;
  return m;
}
export function soltarCaida(m) { if (m) { soltarMuneco(mundo, m); nMun = Math.max(0, nMun - 1); } }
const inc = { ang: 0, dx: 0, dz: 0, alto: 0 };
/** Inclinación del muñeco (ver fisica.inclinacion). Reusa el mismo objeto. */
export function leerCaida(m) { return inclinacion(m, inc); }

// ------------------------------------------------------------------ dibujo
const p = { x: 0, y: 0, d: 0, s: 0 };
export function dibujar(ctx) {
  const C = mundo.cuerpos;
  for (let i = 0; i < C.length; i++) {
    const b = C[i];
    if (b.tipo !== 'casquillo' && b.tipo !== 'escombro') continue;
    if (!proyectar(b.x, b.y, b.z, p, 0.15)) continue;
    const vida = b.tipo === 'casquillo' ? VIDA_CASQUILLO : VIDA_ESCOMBRO;
    const a = Math.min(1, (vida - b.t) / 1.5);
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(b.giro);
    if (b.tipo === 'casquillo') {
      const esc = b.datos.tipo === 'esc';
      const L = Math.max(2, b.datos.L * p.s), D = Math.max(1, (esc ? 0.02 : 0.0095) * p.s);
      ctx.fillStyle = esc ? '#9c241d' : '#c69540';
      ctx.fillRect(-L / 2, -D / 2, L, D);
      ctx.fillStyle = esc ? '#c9a050' : 'rgba(255,240,190,0.7)';
      ctx.fillRect(esc ? L * 0.2 : -L / 2, -D / 2, esc ? L * 0.3 : L, Math.max(1, D * 0.3));
    } else {
      const r = Math.max(1.5, b.r * p.s), n = b.datos.lados;
      const g = 40 + b.datos.c * 40 | 0;
      for (let m = 0; m < 2; m++) { // dos caras: la de sombra y, encima, la que mira a la luz
        ctx.fillStyle = m ? `rgb(${g + 34},${g + 29},${g + 23})` : `rgb(${g * 0.6 | 0},${g * 0.56 | 0},${g * 0.52 | 0})`;
        ctx.beginPath();
        for (let j = 0; j < n + 2; j++) { const an = (j / (n + 2)) * 6.2832, rr = r * (0.7 + 0.3 * ((j * 7 + n) % 3) / 2) * (m ? 0.72 : 1), q = m ? r * 0.2 : 0; if (j) ctx.lineTo(Math.cos(an) * rr - q, Math.sin(an) * rr - q); else ctx.moveTo(Math.cos(an) * rr - q, Math.sin(an) * rr - q); }
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function cuenta() { return { casquillos: contar('casquillo'), escombros: contar('escombro'), munecos: nMun, cuerpos: mundo.cuerpos.length }; }
