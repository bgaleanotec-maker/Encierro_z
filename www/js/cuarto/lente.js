// El ángulo real de la cámara de este celular. El juego suponía 70° para todos; si la cámara abre más o menos, al girar
// los zombis se resbalan sobre el piso. Mientras el jugador repasa el cuarto se compara cuánto giró el celular con cuánto
// se corrió la imagen, y de ahí sale el ángulo. Nadie tiene que hacer nada.
//
// Se mira solo una franja de 192 puntos del centro del video, se compara con la anterior y se bota. Lo único que queda
// es un número (el ángulo), en memoria. El video llega con retraso respecto al giroscopio: se busca a la vez.
// Las cuentas (estimar) se prueban en Node: tests/cuarto/lente.mjs.
export const DEFECTO = 70 * Math.PI / 180, MENOR = 52 * Math.PI / 180, MAYOR = 86 * Math.PI / 180;
export const ANCHO = 192, CORRE = 44;
const ALTO = 12, CADA = 62; // ms entre muestras
export const lente = { fov: DEFECTO, medido: false, retraso: 0, calidad: 0 };

/** Perfil de la franja: una fila de brillos, sin las manchas grandes (para que mande el detalle y no la luz). */
export function perfil(data, w = ANCHO, h = ALTO) {
  const s = new Float32Array(w), o = new Float32Array(w);
  for (let x = 0; x < w; x++) { let v = 0; for (let y = 0; y < h; y++) { const k = (y * w + x) * 4; v += data[k] + 2 * data[k + 1] + data[k + 2]; } s[x] = v / (4 * h); }
  for (let x = 0; x < w; x++) { let v = 0, n = 0; for (let k = -9; k <= 9; k++) if (s[x + k] !== undefined) { v += s[x + k]; n++; } o[x] = s[x] - v / n; }
  return o;
}
/** Cuántos puntos se corrió b respecto a a (positivo: lo que se veía quedó más a la izquierda). null si no se parecen. */
export function corrimiento(a, b) {
  const n = a.length; let m = -2, j = 0; const v = new Float32Array(CORRE * 2 + 1);
  for (let c = -CORRE; c <= CORRE; c++) {
    let p = 0, q = 0, r = 0; for (let x = Math.max(0, -c) + 4; x < n - 4 - Math.max(0, c); x++) { const A = a[x + c], B = b[x]; p += A * B; q += A * A; r += B * B; }
    const z = q > 30 && r > 30 ? p / Math.sqrt(q * r) : -1; v[c + CORRE] = z; if (z > m) { m = z; j = c; }
  }
  if (m < 0.72 || Math.abs(j) >= CORRE) return null;
  const l = v[j + CORRE - 1], r = v[j + CORRE + 1], d = l - 2 * m + r; // parábola: décimas de punto
  return { c: j + (d < -1e-6 ? Math.max(-0.5, Math.min(0.5, (l - r) / (2 * d))) : 0), z: m };
}
/**
 * pares: [{ t0, t1, c }] corrimiento en puntos entre dos cuadros; giros: [{ t, yaw, pitch }] con yaw continuo.
 * Devuelve { f (puntos), retraso (ms), error (relativo), giro (rad usados) } o null.
 */
export function estimar(pares, giros) {
  if (pares.length < 12 || giros.length < 8) return null;
  const en = (t) => { let a = 0, b = giros.length - 1; if (t <= giros[0].t || t >= giros[b].t) return null; while (b - a > 1) { const m = (a + b) >> 1; if (giros[m].t <= t) a = m; else b = m; } const k = (t - giros[a].t) / (giros[b].t - giros[a].t || 1); return { yaw: giros[a].yaw + (giros[b].yaw - giros[a].yaw) * k, pitch: giros[a].pitch + (giros[b].pitch - giros[a].pitch) * k }; };
  let mejor = null;
  for (let r = 0; r <= 240; r += 15) {
    const D = []; for (const p of pares) { const a = en(p.t0 - r), b = en(p.t1 - r); if (a && b) D.push([Math.tan((b.yaw - a.yaw) * Math.cos((a.pitch + b.pitch) / 2)), p.c]); }
    if (D.length < 10) continue;
    let sx = 0, sy = 0, syy = 0, f = 0, malos = D; for (let v = 0; v < 2; v++) { sx = sy = syy = 0; for (const [x, y] of malos) { sx += x * x; sy += x * y; syy += y * y; } if (!sx) break; f = sy / sx; if (!v) { const e = D.map(([x, y]) => Math.abs(y - f * x)).sort((a, b) => a - b)[Math.floor(D.length * 0.8)]; malos = D.filter(([x, y]) => Math.abs(y - f * x) <= e + 1e-6); } }
    const er = Math.sqrt(Math.max(0, syy - f * sy) / (syy || 1)), g = D.reduce((s, q) => s + Math.abs(q[0]), 0);
    if (f > 0 && (!mejor || er < mejor.error)) mejor = { f, retraso: r, error: er, giro: g };
  }
  // hacia las orillas de la franja la imagen se corre más que en el centro: se descuenta ese promedio
  if (mejor) { const k = ANCHO * ANCHO / 12, q = mejor.f * mejor.f - 4 * k; if (q <= 0) return null; mejor.f = (mejor.f + Math.sqrt(q)) / 2; }
  return mejor;
}

// ------------------------------------------------------------------ en el juego, mientras se repasa
let lien = null, x2 = null, antes = null, tAntes = 0, ult = 0, pares = [], giros = [], yawC = 0, yawP = null;
export function empezar() { antes = null; pares = []; giros = []; yawC = 0; yawP = null; ult = 0; }
/** En cada paso mientras se repasa. Cuesta una copia diminuta del video 16 veces por segundo. */
export function mirar(video, yaw, pitch, t) {
  if (yawP !== null) { let d = yaw - yawP; d = Math.atan2(Math.sin(d), Math.cos(d)); yawC += d; } yawP = yaw;
  giros.push({ t, yaw: yawC, pitch });
  if (t - ult < CADA || !video || !(video.videoWidth > 0)) return; ult = t;
  try {
    if (!lien) { lien = document.createElement('canvas'); lien.width = ANCHO; lien.height = ALTO; x2 = lien.getContext('2d', { willReadFrequently: true }); }
    const W = video.videoWidth, H = video.videoHeight, an = Math.min(W, H), al = an * 0.1; // el ancho de pie; en acostado, el mismo pedazo del centro
    x2.drawImage(video, (W - an) / 2, (H - al) / 2, an, al, 0, 0, ANCHO, ALTO);
    const p = perfil(x2.getImageData(0, 0, ANCHO, ALTO).data);
    if (antes) { const c = corrimiento(antes, p); if (c) pares.push({ t0: tAntes, t1: t, c: c.c }); }
    antes = p; tAntes = t; if (pares.length > 500) pares.shift(); if (giros.length > 9000) giros.shift();
  } catch (e) { antes = null; /* sin lectura del video: queda el ángulo de siempre */ }
}
/** Al terminar de repasar. W, H: la pantalla. Cambia lente.fov solo si la medida es clara. */
export function terminar(video, W, H) {
  const e = estimar(pares, giros); empezar();
  if (!e || !video || !(video.videoWidth > 0)) return false;
  lente.calidad = 1 - e.error; lente.retraso = e.retraso;
  if (e.giro < 1 || e.error > 0.3) return false; // poco giro o no cuadra
  const vw = video.videoWidth, vh = video.videoHeight, f = e.f / ANCHO * Math.min(vw, vh) * Math.max(W / vw, H / vh); // puntos de la franja -> video -> pantalla (object-fit: cover)
  const fov = 2 * Math.atan(Math.max(W, H) / 2 / f);
  if (!(fov > MENOR && fov < MAYOR)) return false;
  lente.fov = fov; lente.medido = true; return true;
}
export function olvidar() { Object.assign(lente, { fov: DEFECTO, medido: false, retraso: 0, calidad: 0 }); empezar(); }
