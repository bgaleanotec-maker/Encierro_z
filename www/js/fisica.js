// Física mínima propia (sin dependencias, ~6 KB sin comprimir al minificar):
// - cuerpos puntuales / esferas con paso fijo de 1/120 s (estable y reproducible en cualquier celular),
// - piso (y = piso), paredes del cuarto calibrado (limite(yaw) = distancia a la pared) y planos sueltos,
// - rebote (restitución), fricción de Coulomb al chocar, rodadura en el piso y reposo (dormir),
// - choques esfera-esfera entre cuerpos y contra obstáculos (zombis como cilindros verticales),
// - impulsos de explosión con caída por distancia,
// - enlaces de distancia (muñeco de 2-3 puntos para las caídas de los zombis),
// - bisagras de 1 grado de libertad (blancos del polígono que se mecen o se caen).
// Marco: el del jugador (ojo en el origen, y hacia arriba, z al frente). Ver docs/v2/fisica.md.

export const PASO = 1 / 120;
const MAX_SUB = 8; // si el celular se traba, no se acumula una avalancha de pasos (se ralentiza la física)

export class Mundo {
  /**
   * opts: { gravedad: 9.8, piso: -1.6 | () => -OJO, limite: null | (yaw) => metros, max: 64 }
   */
  constructor(opts) {
    const o = opts || {};
    this.g = o.gravedad === undefined ? 9.8 : o.gravedad;
    this.piso = o.piso === undefined ? 0 : o.piso;
    this.limite = o.limite || null;
    this.planos = [];
    this.enlaces = [];
    this.obstaculos = []; // { x, z, r, y0, y1, vx, vz, ref } (cilindros verticales, los mueve el juego)
    this.cuerpos = [];
    this.acum = 0;
    this.pasos = 0;
    const max = o.max || 64;
    this.libres = [];
    for (let i = 0; i < max; i++) this.libres.push(nuevoCuerpo());
  }

  pisoY() { return typeof this.piso === 'function' ? this.piso() : this.piso; }

  /** Agrega un cuerpo (sale de una reserva fija: nada de basura por cuadro). null si no queda. */
  cuerpo(p) {
    let b = this.libres.pop();
    if (!b) { // sin cupo: se recicla el cuerpo dormido (o el más viejo) que no esté enlazado
      let viejo = null;
      for (const c of this.cuerpos) if (!c.fijo && !c.enlazado && (!viejo || (c.dormido && !viejo.dormido) || c.t > viejo.t)) viejo = c;
      if (!viejo) return null;
      this.quitar(viejo);
      b = this.libres.pop();
    }
    reiniciarCuerpo(b, p || {});
    this.cuerpos.push(b);
    return b;
  }

  quitar(b) {
    const i = this.cuerpos.indexOf(b);
    if (i < 0) return;
    this.cuerpos[i] = this.cuerpos[this.cuerpos.length - 1];
    this.cuerpos.pop();
    b.vivo = false;
    if (b.enlazado) this.enlaces = this.enlaces.filter((e) => e.a !== b && e.b !== b);
    b.enlazado = false;
    this.libres.push(b);
  }

  vaciar() {
    while (this.cuerpos.length) this.quitar(this.cuerpos[this.cuerpos.length - 1]);
    this.enlaces.length = 0;
    this.acum = 0;
  }

  /** Plano n·p + d >= 0 es el lado libre (n unitario). */
  plano(nx, ny, nz, d, rest, fric) {
    const l = Math.hypot(nx, ny, nz) || 1;
    const p = { nx: nx / l, ny: ny / l, nz: nz / l, d: d / l, rest: rest === undefined ? 0.4 : rest, fric: fric === undefined ? 0.5 : fric };
    this.planos.push(p);
    return p;
  }

  /** Enlace de distancia entre dos cuerpos. min/max: rango permitido (por defecto, rígido en L). */
  enlace(a, b, L, min, max) {
    const e = { a, b, L, min: min === undefined ? L : min, max: max === undefined ? L : max };
    a.enlazado = b.enlazado = true;
    this.enlaces.push(e);
    return e;
  }

  /** Explosión: empuje radial con caída lineal hasta R (m). F en m/s para una masa de 1 kg en el centro. */
  impulso(x, y, z, R, F) {
    for (const b of this.cuerpos) {
      if (b.fijo) continue;
      const dx = b.x - x, dy = b.y - y + 0.15, dz = b.z - z; // un poco hacia arriba: levanta del piso
      const d = Math.hypot(dx, dy, dz);
      if (d >= R) continue;
      const k = (1 - d / R) * F * b.im;
      const inv = 1 / (d || 1);
      b.vx += dx * inv * k; b.vy += dy * inv * k; b.vz += dz * inv * k;
      b.dormido = false; b.quietoT = 0;
    }
  }

  /** Avanza dt (s) en pasos fijos de 1/120. Devuelve cuántos pasos corrió. */
  paso(dt) {
    this.acum += Math.min(dt, MAX_SUB * PASO);
    let n = 0;
    while (this.acum >= PASO) { this.sub(PASO); this.acum -= PASO; n++; }
    this.pasos += n;
    return n;
  }

  sub(h) {
    const piso = this.pisoY(), g = this.g, C = this.cuerpos;
    for (let i = 0; i < C.length; i++) {
      const b = C[i];
      b.t += h;
      if (b.fijo || b.dormido) continue;
      b.vy -= g * b.grav * h;
      if (b.aire > 0) { const k = 1 - b.aire * h; b.vx *= k; b.vy *= k; b.vz *= k; }
      b.px = b.x; b.py = b.y; b.pz = b.z;
      b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
      b.giro += b.vgiro * h;
    }
    // enlaces (2 iteraciones bastan para 2-3 puntos)
    for (let it = 0; it < 2; it++) for (let i = 0; i < this.enlaces.length; i++) resolverEnlace(this.enlaces[i], h);
    // choques entre cuerpos
    for (let i = 0; i < C.length; i++) {
      const a = C[i];
      if (!a.choca) continue;
      for (let j = i + 1; j < C.length; j++) {
        const b = C[j];
        if (!b.choca || (a.dormido && b.dormido) || (a.grupo && a.grupo === b.grupo)) continue;
        esferaEsfera(a, b);
      }
    }
    // obstáculos (cilindros verticales)
    const O = this.obstaculos;
    if (O.length) for (let i = 0; i < C.length; i++) { const b = C[i]; if (b.choca && !b.dormido && !b.fijo) for (let j = 0; j < O.length; j++) cilindro(b, O[j], piso); }
    // paredes, planos y piso
    for (let i = 0; i < C.length; i++) {
      const b = C[i];
      if (b.fijo || b.dormido) continue;
      if (this.limite) pared(b, this.limite);
      for (let j = 0; j < this.planos.length; j++) planoChoque(b, this.planos[j]);
      contactoPiso(b, piso + b.r, g, h);
      // reposo: si apenas se mueve en el piso durante 0,4 s, se duerme (deja de costar)
      if (b.enPiso && b.vx * b.vx + b.vy * b.vy + b.vz * b.vz < 0.0009 && !b.enlazado) {
        b.quietoT += h;
        if (b.quietoT > 0.4) { b.dormido = true; b.vx = b.vy = b.vz = 0; b.vgiro = 0; }
      } else b.quietoT = 0;
    }
  }
}

function nuevoCuerpo() {
  return { vivo: false, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, r: 0.03, im: 1, rest: 0.4, fric: 0.5, rod: 0.3, desliza: 0,
    grav: 1, aire: 0, choca: false, fijo: false, dormido: false, enPiso: false, quietoT: 0, t: 0, giro: 0, vgiro: 0,
    enlazado: false, grupo: 0, tipo: '', datos: null, alChocar: null, choques: 0 };
}

function reiniciarCuerpo(b, p) {
  b.vivo = true;
  b.x = b.px = p.x || 0; b.y = b.py = p.y || 0; b.z = b.pz = p.z || 0;
  b.vx = p.vx || 0; b.vy = p.vy || 0; b.vz = p.vz || 0;
  b.r = p.r === undefined ? 0.03 : p.r;
  b.im = p.masa === undefined ? 1 : (p.masa > 0 ? 1 / p.masa : 0);
  b.rest = p.rest === undefined ? 0.4 : p.rest;
  b.fric = p.fric === undefined ? 0.5 : p.fric;
  b.rod = p.rod === undefined ? 0.3 : p.rod;
  b.desliza = p.desliza || 0; // parte de la velocidad de lado que conserva al menos en cada golpe. 0 = fricción pura: así siguen las granadas, que en Guerra caen igual en todos los celulares
  b.grav = p.grav === undefined ? 1 : p.grav;
  b.aire = p.aire || 0;
  b.choca = !!p.choca;
  b.fijo = !!p.fijo;
  b.dormido = false; b.enPiso = false; b.quietoT = 0; b.t = 0;
  b.giro = p.giro || 0; b.vgiro = p.vgiro || 0;
  b.enlazado = false; b.grupo = p.grupo || 0;
  b.tipo = p.tipo || ''; b.datos = p.datos === undefined ? null : p.datos;
  b.alChocar = p.alChocar || null; b.choques = 0;
}

// Respuesta de choque contra una superficie de normal n (unitaria) con velocidad normal vn < 0.
// Rebote con restitución y fricción de Coulomb: el impulso tangencial no pasa de fric·|Δvn|.
function rebotar(b, nx, ny, nz, rest, fric, tipo) {
  const vn = b.vx * nx + b.vy * ny + b.vz * nz;
  if (vn >= 0) return 0;
  const tx = b.vx - vn * nx, ty = b.vy - vn * ny, tz = b.vz - vn * nz;
  const vt = Math.hypot(tx, ty, tz);
  const e = vn < -0.6 ? rest : 0; // choques suaves no rebotan (evita el temblor en reposo)
  const dvn = -(1 + e) * vn;
  let k = 1;
  if (vt > 1e-6) k = Math.max(0, 1 - (fric * dvn) / vt);
  if (b.desliza) k = Math.max(k, b.desliza); // un pedazo no se clava donde cae: resbala y rueda
  b.vx = tx * k + nx * (-e * vn); b.vy = ty * k + ny * (-e * vn); b.vz = tz * k + nz * (-e * vn);
  if (vt > 0.05) b.vgiro = vt * k / Math.max(0.005, b.r) * (b.vgiro >= 0 ? 1 : -1) * 0.5;
  if (b.desliza) b.vgiro = Math.max(-20, Math.min(20, b.vgiro)); // tan chicos, girarían más rápido de lo que se alcanza a ver
  const fuerza = -vn;
  if (fuerza > 0.6) { b.choques++; if (b.alChocar) b.alChocar(b, fuerza, tipo); }
  return fuerza;
}

function contactoPiso(b, yMin, g, h) {
  if (b.y > yMin + 0.002) { b.enPiso = false; return; }
  if (b.y < yMin) b.y = yMin;
  const fuerte = b.vy < -0.6;
  if (fuerte) rebotar(b, 0, 1, 0, b.rest, b.fric, 'piso'); // golpe: rebote + fricción de Coulomb
  else if (b.vy < 0) b.vy = 0;                             // apoyo: solo rodadura / arrastre
  b.enPiso = !fuerte || b.vy < 0.3;
  if (b.enPiso) {
    if (b.vy < 0) b.vy = 0;
    // rodadura / arrastre: desaceleración constante rod·g en el plano del piso
    const v = Math.hypot(b.vx, b.vz);
    if (v > 0) { const k = Math.max(0, v - b.rod * g * h) / v; b.vx *= k; b.vz *= k; b.vgiro *= k; }
  }
}

function pared(b, limite) {
  const r = Math.hypot(b.x, b.z);
  if (r < 0.01) return;
  const lim = limite(Math.atan2(b.x, b.z)) - b.r;
  if (!(lim > 0.3) || r <= lim) return;
  b.x *= lim / r; b.z *= lim / r;
  rebotar(b, -b.x / lim, 0, -b.z / lim, Math.max(0.35, b.rest + 0.15), b.fric, 'pared');
}

function planoChoque(b, p) {
  const s = b.x * p.nx + b.y * p.ny + b.z * p.nz + p.d - b.r;
  if (s >= 0) return;
  b.x -= p.nx * s; b.y -= p.ny * s; b.z -= p.nz * s;
  rebotar(b, p.nx, p.ny, p.nz, p.rest, p.fric, 'pared');
}

function esferaEsfera(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const R = a.r + b.r, d2 = dx * dx + dy * dy + dz * dz;
  if (d2 >= R * R || d2 < 1e-12) return;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d;
  const W = a.im + b.im;
  if (W <= 0) return;
  const pen = R - d;
  a.x -= nx * pen * a.im / W; a.y -= ny * pen * a.im / W; a.z -= nz * pen * a.im / W;
  b.x += nx * pen * b.im / W; b.y += ny * pen * b.im / W; b.z += nz * pen * b.im / W;
  const vr = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
  if (vr >= 0) return;
  const e = Math.min(a.rest, b.rest);
  const j = -(1 + e) * vr / W;
  a.vx -= j * nx * a.im; a.vy -= j * ny * a.im; a.vz -= j * nz * a.im;
  b.vx += j * nx * b.im; b.vy += j * ny * b.im; b.vz += j * nz * b.im;
  a.dormido = b.dormido = false;
  if (-vr > 0.6) { a.choques++; b.choques++; if (a.alChocar) a.alChocar(a, -vr, 'cuerpo', b); if (b.alChocar) b.alChocar(b, -vr, 'cuerpo', a); }
}

// Cilindro vertical (zombi): radio r entre y0 y y1 (relativo al piso). El obstáculo no se mueve por el choque
// (lo mueve el juego), pero su velocidad cuenta para el rebote.
function cilindro(b, o, piso) {
  const yb = b.y - piso;
  if (yb < o.y0 - b.r || yb > o.y1 + b.r) return;
  const dx = b.x - o.x, dz = b.z - o.z, R = o.r + b.r, d2 = dx * dx + dz * dz;
  if (d2 >= R * R) return;
  const d = Math.sqrt(d2) || 1e-6, nx = dx / d, nz = dz / d;
  b.x = o.x + nx * R; b.z = o.z + nz * R;
  const ovx = o.vx || 0, ovz = o.vz || 0;
  b.vx -= ovx; b.vz -= ovz;
  rebotar(b, nx, 0, nz, 0.3, 0.4, 'obstaculo');
  b.vx += ovx; b.vz += ovz;
  if (o.alTocar) o.alTocar(o, b);
}

function resolverEnlace(e, h) {
  const a = e.a, b = e.b;
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const d = Math.hypot(dx, dy, dz) || 1e-6;
  let obj = d;
  if (d < e.min) obj = e.min; else if (d > e.max) obj = e.max; else return;
  const W = a.im + b.im;
  if (W <= 0) return;
  const c = (d - obj) / d / W;
  const ax = dx * c * a.im, ay = dy * c * a.im, az = dz * c * a.im;
  const bx = dx * c * b.im, by = dy * c * b.im, bz = dz * c * b.im;
  a.x += ax; a.y += ay; a.z += az; b.x -= bx; b.y -= by; b.z -= bz;
  // la corrección de posición también corrige la velocidad (estilo Verlet), si no el enlace "rebota"
  const ih = 1 / h;
  a.vx += ax * ih; a.vy += ay * ih; a.vz += az * ih;
  b.vx -= bx * ih; b.vy -= by * ih; b.vz -= bz * ih;
  if (a.dormido || b.dormido) { a.dormido = b.dormido = false; }
}

/**
 * Bisagra de 1 grado de libertad (blancos del polígono). ang en rad, 0 = en reposo.
 * tipo 'colgante': placa de acero colgada de arriba (péndulo amortiguado, vuelve a 0).
 * tipo 'pie': silueta con bisagra abajo y pestillo: aguanta derecha hasta que un golpe vence el pestillo;
 *             entonces la gravedad la tumba hasta ±tope (el piso) y rebota un poco.
 * tipo 'resorte': papel en un soporte: se mece y vuelve (resorte + amortiguación).
 */
export class Bisagra {
  constructor(tipo, L, opts) {
    const o = opts || {};
    this.tipo = tipo; this.L = L || 0.5;
    this.ang = 0; this.w = 0;
    this.amort = o.amort === undefined ? (tipo === 'colgante' ? 1.2 : 5) : o.amort;
    this.k = o.k === undefined ? 60 : o.k;
    this.pestillo = o.pestillo === undefined ? 2.2 : o.pestillo; // rad/s para tumbarla
    this.tope = o.tope === undefined ? Math.PI / 2 : o.tope;
    this.rest = o.rest === undefined ? 0.25 : o.rest;
    this.caida = false; this.enPiso = false; this.acum = 0; this.g = o.gravedad === undefined ? 9.8 : o.gravedad;
  }
  /** Golpe: velocidad angular instantánea (rad/s); signo = sentido. Devuelve true si la tumbó. */
  golpe(dw) {
    this.w += dw;
    if (this.tipo === 'pie' && !this.caida && Math.abs(this.w) >= this.pestillo) { this.caida = true; return true; }
    return false;
  }
  levantar() { this.ang = 0; this.w = 0; this.caida = false; this.enPiso = false; }
  paso(dt) {
    this.acum += Math.min(dt, MAX_SUB * PASO);
    while (this.acum >= PASO) { this.sub(PASO); this.acum -= PASO; }
  }
  sub(h) {
    let a;
    if (this.tipo === 'colgante') a = -(this.g / this.L) * Math.sin(this.ang) - this.amort * this.w;
    else if (this.tipo === 'pie' && this.caida) a = (this.g / this.L) * Math.sin(this.ang || (this.w >= 0 ? 1e-3 : -1e-3)) * 1.5;
    else a = -this.k * this.ang - this.amort * this.w; // resorte o pie con pestillo
    this.w += a * h;
    this.ang += this.w * h;
    if (this.tipo === 'pie' && this.caida && Math.abs(this.ang) >= this.tope) {
      this.ang = Math.sign(this.ang) * this.tope;
      if (Math.abs(this.w) > 0.4) this.w = -this.w * this.rest; else { this.w = 0; this.enPiso = true; }
    }
  }
}

/**
 * Muñeco de 3 puntos (pies, cadera, cabeza) para la caída de un zombi.
 * (x, z): posición en el piso; alto: estatura; empuje: [vx, vz] que recibe la cabeza (m/s).
 */
export function munecoCaida(mundo, x, z, alto, vx, vz, grupo) {
  const piso = mundo.pisoY();
  const pies = mundo.cuerpo({ x, y: piso + 0.05, z, r: 0.05, masa: 10, rest: 0, fric: 0.9, rod: 6, grupo, tipo: 'pies' });
  const cad = mundo.cuerpo({ x, y: piso + alto * 0.52, z, r: 0.12, masa: 6, rest: 0.05, fric: 0.8, rod: 3, grupo, tipo: 'cadera' });
  const cab = mundo.cuerpo({ x: x + vx * 0.01, y: piso + alto * 0.92, z: z + vz * 0.01, vx, vz, vy: 0.4, r: 0.11, masa: 2, rest: 0.1, fric: 0.7, rod: 3, grupo, tipo: 'cabeza' });
  if (!pies || !cad || !cab) { for (const c of [pies, cad, cab]) if (c) mundo.quitar(c); return null; }
  cad.vx = vx * 0.45; cad.vz = vz * 0.45;
  mundo.enlace(pies, cad, alto * 0.47, alto * 0.25, alto * 0.47); // las rodillas se doblan
  mundo.enlace(cad, cab, alto * 0.4);                             // el tronco no
  mundo.enlace(pies, cab, alto * 0.87, alto * 0.35, alto * 0.87);
  return { pies, cad, cab, alto };
}

/** Inclinación del muñeco: ángulo (rad) del tronco respecto a la vertical y su dirección en el piso. */
export function inclinacion(m, out) {
  const dx = m.cab.x - m.pies.x, dy = m.cab.y - m.pies.y, dz = m.cab.z - m.pies.z;
  const hz = Math.hypot(dx, dz);
  out.ang = Math.atan2(hz, Math.max(1e-4, dy));
  out.dx = hz > 1e-6 ? dx / hz : 0; out.dz = hz > 1e-6 ? dz / hz : 0;
  out.alto = Math.max(0, m.cab.y - m.pies.y);
  return out;
}

export function soltarMuneco(mundo, m) {
  if (!m) return;
  mundo.quitar(m.pies); mundo.quitar(m.cad); mundo.quitar(m.cab);
}
