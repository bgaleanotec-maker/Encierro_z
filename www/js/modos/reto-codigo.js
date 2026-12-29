// El duelo que espera viaja completo en el enlace: aquí se empaca y se desempaca. Sin red, sin cámara y sin DOM.
//
// Qué lleva: nombre, escenario, penitencia, sello, por dónde se movió, cuándo se cubrió y cada disparo (arma y qué
// tan lejos del blanco pasó). NO lleva imágenes, sonido, ubicación ni el identificador de la instalación.
// Va después de # en la dirección (…/#reto=XXXX): esa parte no se manda al servidor al abrir el enlace.
//
// El enlace lo puede alterar cualquiera: por eso todo se valida al leer y un reto nunca da premios.
// Cada número ocupa solo los bits que necesita. Un reto movido queda en unos 700 caracteres (tope: MAX_LARGO).

export const VERSION = 1;
export const PASO = 0.25;            // s entre muestras de posición
export const DURACION = 45;          // s de duelo
export const MUESTRAS = DURACION / PASO + 1;
export const MAX_TIROS = 150;
export const MAX_LARGO = 1800;       // caracteres; más largo no se lee
export const ARMAS = ['pistola', 'escopeta']; // las mismas para los dos (son las que tiene el invitado sin la app)
const GRANO = 0.15;                  // m: precisión de la posición
const TICK = 0.05;                   // s: precisión del momento de cada tiro
export const LADO = 1.5, ALTO = 2.1; // m: lo más que se anota del desvío a un lado y de la altura
export const FUERA = 14;             // m: nadie está más lejos del centro

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VAL = new Map([...ABC].map((c, i) => [c, i]));

function escritor() {
  const b = []; let n = 0, q = 0;
  return {
    poner(v, bits) { for (let i = bits - 1; i >= 0; i--) { q = (q << 1) | ((v >> i) & 1); if (++n === 8) { b.push(q); n = q = 0; } } },
    fin() { while (n) this.poner(0, 1); return b; },
  };
}
function lector(b) {
  let i = 0; const total = b.length * 8;
  return { sacar(bits) { if (i + bits > total) throw new Error('corto'); let v = 0; while (bits--) { v = (v << 1) | ((b[i >> 3] >> (7 - (i & 7))) & 1); i++; } return v; } };
}
/** Suma de control de 16 bits (CRC-CCITT): detecta un enlace cortado o mal copiado. No es seguridad. */
function suma(b) {
  let c = 0xffff;
  for (const x of b) { c ^= x << 8; for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
  return c;
}
const entre = (x, a, b) => (x < a ? a : x > b ? b : x);
const signo = (v, bits) => (v >= 1 << (bits - 1) ? v - (1 << bits) : v);
const cuantos = (x, paso, max) => entre(Math.round((x || 0) / paso), 0, max);

/** Nombre corto y sin nada raro: se muestra en la pantalla de otra persona. */
export function limpiarNombre(n) {
  return Array.from(String(n == null ? '' : n).normalize('NFC').replace(/[\p{C}<>"'`\\&]/gu, '').replace(/\s+/g, ' ').trim()).slice(0, 14).join('').trim();
}

/**
 * r: { id, nombre, esc, pen, sello (índices), pos: [[x, z, cubierto]] (una cada PASO s), tiros: [[t, arma, lado, y]] }
 * En un tiro: arma = 0 pistola, 1 escopeta; lado = m a la derecha del blanco; y = altura en m (pistola) o cuántos
 * perdigones dieron, 0 a 8 (escopeta). Devuelve el texto para el enlace.
 */
export function codificar(r) {
  const w = escritor(), nombre = new TextEncoder().encode(limpiarNombre(r.nombre)).slice(0, 63);
  w.poner(VERSION, 4); w.poner(r.id & 0xffff, 16); w.poner(r.esc & 15, 4); w.poner(r.pen & 15, 4); w.poner(r.sello & 15, 4);
  w.poner(nombre.length, 6); for (const c of nombre) w.poner(c, 8);
  const p = r.pos.slice(0, MUESTRAS), g = (v) => Math.round(entre(v, -FUERA, FUERA) / GRANO);
  let x = g(p[0][0]), z = g(p[0][1]), cub = 0;
  w.poner(x & 255, 8); w.poner(z & 255, 8); w.poner(p.length, 8);
  for (const [px, pz, c] of p) {
    const k = c ? 1 : 0; w.poner(k ^ cub, 1); cub = k;
    // lo que no cabe en una muestra (un esquive) se completa en la siguiente
    const dx = entre(g(px) - x, -7, 7), dz = entre(g(pz) - z, -7, 7);
    if (!dx && !dz) { w.poner(0, 1); continue; }
    w.poner(1, 1); w.poner(dx & 15, 4); w.poner(dz & 15, 4); x += dx; z += dz;
  }
  const t = r.tiros.slice(0, MAX_TIROS); let antes = 0;
  w.poner(t.length, 8);
  for (const [seg, arma, lado, y] of t) {
    const en = Math.max(antes, Math.round(seg / TICK)); let d = en - antes; antes = en;
    while (d >= 63) { w.poner(63, 6); d -= 63; }
    w.poner(d, 6); w.poner(arma ? 1 : 0, 1);
    w.poner(entre(Math.round(entre(lado, -LADO, LADO) / 0.1) + 15, 0, 30), 5);
    w.poner(arma ? entre(Math.round(y), 0, 8) : cuantos(y, ALTO / 15, 15), 4);
  }
  const b = w.fin(), s = suma(b); b.push(s >> 8, s & 255);
  let txt = '';
  for (let i = 0; i < b.length; i += 3) {
    const v = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0), n = Math.min(3, b.length - i) + 1;
    for (let k = 0; k < n; k++) txt += ABC[(v >> (18 - 6 * k)) & 63];
  }
  return txt + 'z'; // termina en letra: WhatsApp deja por fuera del enlace un guion al final
}

/** Lee un reto. Devuelve lo mismo que recibe codificar, ya validado, o null si está cortado, dañado o es de otra versión. */
export function descodificar(txt) {
  try {
    const s = String(txt || '');
    if (s.length < 40 || s.length > MAX_LARGO || s[s.length - 1] !== 'z') return null;
    const q = s.slice(0, -1), b = [];
    for (let i = 0; i < q.length; i += 4) {
      const n = Math.min(4, q.length - i); if (n < 2) return null;
      let v = 0; for (let k = 0; k < 4; k++) { const c = k < n ? VAL.get(q[i + k]) : 0; if (c === undefined) return null; v = (v << 6) | c; }
      for (let k = 0; k < n - 1; k++) b.push((v >> (16 - 8 * k)) & 255);
    }
    const mia = (b[b.length - 2] << 8) | b[b.length - 1]; b.length -= 2;
    if (suma(b) !== mia) return null;
    const l = lector(b);
    if (l.sacar(4) !== VERSION) return null;
    const r = { id: l.sacar(16), esc: l.sacar(4), pen: l.sacar(4), sello: l.sacar(4), nombre: '', pos: [], tiros: [] };
    const nb = new Uint8Array(l.sacar(6)); for (let i = 0; i < nb.length; i++) nb[i] = l.sacar(8);
    r.nombre = limpiarNombre(new TextDecoder().decode(nb));
    let x = signo(l.sacar(8), 8), z = signo(l.sacar(8), 8), cub = 0; const tope = Math.floor(FUERA / GRANO);
    const n = l.sacar(8); if (n < 4 || n > MUESTRAS) return null;
    for (let i = 0; i < n; i++) {
      cub ^= l.sacar(1);
      if (l.sacar(1)) { x = entre(x + signo(l.sacar(4), 4), -tope, tope); z = entre(z + signo(l.sacar(4), 4), -tope, tope); }
      r.pos.push([x * GRANO, z * GRANO, cub]);
    }
    const nt = l.sacar(8); if (nt > MAX_TIROS) return null;
    let t = 0;
    for (let i = 0; i < nt; i++) {
      let d; do { d = l.sacar(6); t += d; } while (d === 63);
      const arma = l.sacar(1), lado = (l.sacar(5) - 15) * 0.1, y = l.sacar(4);
      if (t * TICK > DURACION + 1) return null;
      r.tiros.push([t * TICK, arma, lado, arma ? Math.min(8, y) : y * ALTO / 15]);
    }
    return r;
  } catch (e) { return null; }
}

export function enlaceReto(base, codigo) { return `${String(base).replace(/\/+$/, '')}/#reto=${codigo}`; }
