// De qué están hechos el barril, la caja y el muro: las mallas y las pinturas, todo por código (no se descarga nada).
//   mallas(T)          cada cosa entera y los trozos en que se parte, en metros: x a la derecha, y arriba, z hacia su frente
//   PINTURAS[n](T, k)  madera, lata y concreto: color y, en el canal alfa, el relieve
// Cada punto lleva aE = (cuánta luz le llega, qué tan rota está ahí: concreto 1 por dentro y 2 varilla; madera 1 en la punta astillada; lata 1 en el filo del rasgón).
const azar = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const MEDIDA = { caja: { w: 0.74, h: 0.735, d: 0.66 }, barril: { r: 0.29, h: 0.90 }, muro: { w: 1.32, h: 0.95, d: 0.30, arriba: 0.21 } };

// ---------------------------------------------------------------- mallas
const suma = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uni = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
class Malla {
  constructor() { this.p = []; this.n = []; this.u = []; this.e = []; this.fin = 0; } // fin: hasta dónde va el cuerpo; lo demás (varillas) no cuenta para apoyarse
  v(p, n, u, v, luz, roto) { this.p.push(...p); this.n.push(...n); this.u.push(u, v); this.e.push(luz, roto || 0); }
  /** a, b, c, d en contra de las agujas vistos desde afuera; uv: [u0, v0, u1, v1] con a = (u0, v1), c = (u1, v0). */
  cara(a, b, c, d, n, q, luz, roto) { const A = [a, q[0], q[3]], B = [b, q[2], q[3]], C = [c, q[2], q[1]], D = [d, q[0], q[1]]; for (const [p, u, v] of [A, B, C, A, C, D]) this.v(p, n, u, v, luz, roto); }
  /** Lista para Three. centrar: el origen pasa al centro (los trozos giran alrededor de él). */
  hacer(T, centrar) {
    const p = this.p, n = this.fin || p.length, mide = (n) => { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) { const k = i % 3; a[k] = Math.min(a[k], p[i]); b[k] = Math.max(b[k], p[i]); } return [a, b]; };
    const [a, b] = mide(n), todo = mide(p.length), c = [0, 1, 2].map((k) => (a[k] + b[k]) / 2), e = [0, 1, 2].map((k) => (b[k] - a[k]) / 2), o = centrar ? c : [0, 0, 0]; if (centrar) for (let i = 0; i < p.length; i++) p[i] -= c[i % 3];
    const ver = todo.map((q) => q.map((v, k) => v - o[k])), pisa = []; // ver: todo lo que se ve, para el recuadro de la foto. pisa: sus puntas más salidas, con las que toca el piso
    if (centrar) { const ya = new Set(), salta = n > 1800 ? 9 : 3; for (let y = -2; y < 3; y++) for (let t = 0; t < 12; t++) { const r = Math.sqrt(1 - y * y / 4.01), d = [Math.sin(t * 0.5236) * r, y / 2, Math.cos(t * 0.5236) * r]; let m = -9, j = 0; for (let i = 0; i < n; i += salta) { const q = p[i] * d[0] + p[i + 1] * d[1] + p[i + 2] * d[2]; if (q > m) { m = q; j = i; } } if (!ya.has(j)) { ya.add(j); pisa.push(p[j], p[j + 1], p[j + 2]); } } }
    const g = new T.BufferGeometry(); for (const [n, l, k] of [['position', p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['aE', this.e, 2]]) g.setAttribute(n, new T.BufferAttribute(new Float32Array(l), k));
    return { g, c, e, ver, pisa, tri: p.length / 9 };
  }
}
// La hoja de la madera (512 × 512): cuatro tablas, dos listones y los retazos de abajo.
const TABLA = (i) => i * 88, LISTON = (i) => 352 + i * 54, PLACA = [4, 464, 48, 508], PUNTA = [60, 464, 104, 508], PX = 690;
/**
 * Una tabla: centro c, a lo largo A (medio largo a), a lo ancho B (b), hacia afuera C (t, medio grueso). fila: su franja en la hoja.
 * rompe = [izquierda arriba, izquierda abajo, derecha arriba, derecha abajo]: cuánto le falta en cada punta; si le falta, la punta sale astillada.
 */
function tabla(m, c, A, a, B, b, C, t, fila, alto, luz = 1, rompe) {
  const r = rompe || [0, 0, 0, 0], P = (s, h, k) => suma(suma(suma(c, A, s), B, h), C, k), v0 = (fila + 1) / 512, v1 = (fila + alto - 1) / 512, U = (s) => (s + a) * Math.min(PX / 512, 0.5 / a);
  // el borde, de izquierda a derecha por abajo y de vuelta por arriba; las puntas rotas se abren en astillas
  const fu = Math.min(1, a / 0.22), az = azar(1 + Math.abs(Math.round((c[0] * 7 + c[1] * 91 + c[2] * 13) * 997))), dientes = (s, x0, x1) => { const o = []; const n = 10; for (let i = 1; i < n; i++) { const q = (i + 0.7 * (az() - 0.5)) / n, h = az(); o.push([x0 + (x1 - x0) * q + s * fu * (i % 2 ? 0.02 + 0.11 * h * h : -0.005 - 0.05 * h * h), q]); } return o; }; // astillas: unas cortas y pocas largas
  const rd = r[2] || r[3], ri = r[0] || r[1], bo = [[-a + r[1], -b], [a - r[3], -b], ...(rd ? dientes(-1, a - r[3], a - r[2]).map(([x, q]) => [x, -b + 2 * b * q]) : []), [a - r[2], b], [-a + r[0], b], ...(ri ? dientes(1, -a + r[0], -a + r[1]).map(([x, q]) => [x, b - 2 * b * q]) : [])], pr = (q) => (q[2] ? 1 : 0); for (const q of rd ? bo.slice(1, 12) : []) q.push(1); for (const q of ri ? bo.slice(rd ? 12 : 3).concat([bo[0]]) : []) q.push(1); // pr: ¿es de la punta rota?
  const V = (h) => v1 + (v0 - v1) * (h + b) / (2 * b), n = bo.length;
  const tri = (x, y, z, k, no, l) => { for (const q of k > 0 ? [x, y, z] : [x, z, y]) m.v(P(q[0], q[1], k), no, U(q[0]), V(q[1]), l, pr(q)); }, atras = uni([-C[0], -C[1], -C[2]]);
  if (n === 4) for (const [k, no, l] of [[t, C, luz], [-t, atras, luz * 0.3]]) { tri(bo[0], bo[1], bo[2], k, no, l); tri(bo[0], bo[2], bo[3], k, no, l); }
  else { // el cuerpo entero hasta donde empiezan las astillas, y de ahí una tira hasta cada punta
    const de = bo.slice(1, rd ? 12 : 3), iz = ri ? bo.slice(rd ? 12 : 3).concat([bo[0]]) : [bo[n - 1], bo[0]]; let xr = Math.min(...de.map((q) => q[0])) - 0.004, xl = Math.max(...iz.map((q) => q[0])) + 0.004; if (xl > xr) xl = xr = (xl + xr) / 2;
    for (const [k, no, l] of [[t, C, luz], [-t, atras, luz * 0.3]]) { tri([xl, -b], [xr, -b], [xr, b], k, no, l); tri([xl, -b], [xr, b], [xl, b], k, no, l); for (const [L, x] of [[de, xr], [iz, xl]]) for (let i = 0; i < L.length - 1; i++) { const p = L[i], q = L[i + 1]; tri([x, p[1]], p, q, k, no, l); tri([x, p[1]], q, [x, q[1]], k, no, l); } }
  }
  for (let i = 0; i < n; i++) { // los cantos: a lo largo, veta; en las puntas, el corte
    const p = bo[i], q = bo[(i + 1) % n], largo = Math.abs(p[1] - q[1]) < 1e-6, no = uni(cruz(suma([0, 0, 0], resta(P(q[0], q[1], 0), P(p[0], p[1], 0)), 1), C)), uv = largo ? [U(p[0]), V(p[1] * 0.9), U(q[0]), V(p[1] * 0.9) + 0.012] : [PUNTA[0] / 512, PUNTA[1] / 512, PUNTA[2] / 512, PUNTA[3] / 512];
    m.cara(P(p[0], p[1], -t), P(q[0], q[1], -t), P(q[0], q[1], t), P(p[0], p[1], t), no, uv, luz * (largo ? 0.62 : 0.85), !largo && pr(p) && pr(q) ? 1 : 0);
  }
}
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], NX = [-1, 0, 0], NZ = [0, 0, -1];
function piezasCaja() {
  const { w, d } = MEDIDA.caja, g = 0.009, fx = w / 2 - 2 * g, fz = d / 2 - 2 * g, r = azar(4217), y = (i) => 0.095 + i * 0.135, torcer = (A, B) => { const k = (r() - 0.5) * 0.014; return [uni(suma(A, B, k)), uni(suma(B, A, -k))]; };
  // lado: 0 frente, 1 derecha, 2 atrás, 3 izquierda
  const L = [[X, Z, fz - g, fx, NX], [NZ, X, fx - g, fz - 2 * g, Z], [NX, NZ, fz - g, fx, X], [Z, NX, fx - g, fz - 2 * g, NZ]];
  const tab = (m, l, i, rompe) => { const [A, C, lejos, a] = L[l], [A2, B2] = torcer(A, Y); tabla(m, suma([0, y(i), 0], C, lejos + (r() - 0.5) * 0.003), A2, a, B2, 0.065, C, g, TABLA(l % 2 ? 1 + (i + l) % 3 : i === 3 ? 0 : 1 + (i + l) % 3), 88, 1, rompe); };
  // poste: el de la izquierda (s = -1) o la derecha (1) de ese lado, entre y0 e y1
  const poste = (m, l, s, y0, y1, rompe) => { const [A, C, lejos, a] = L[l], x = (l % 2 ? a : a + 2 * g) - 0.0425; tabla(m, suma(suma([0, (y0 + y1) / 2, 0], C, lejos + 2 * g), A, s * x), Y, (y1 - y0) / 2, suma([0, 0, 0], A, -1), 0.0425, C, g, LISTON((l + (s > 0 ? 1 : 0)) % 2), 54, 1, rompe); };
  const placa = (m, l, s, arriba) => { const [A, C, lejos, a] = L[l], x = s * ((l % 2 ? a : a + 2 * g) - 0.040), h = arriba ? 0.655 : 0.045, P = (i, j) => suma(suma(suma([0, h, 0], C, lejos + 3 * g + 0.0025), A, x + i * 0.043), Y, j * 0.045); m.cara(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), C, PLACA.map((q) => q / 512), 1); };
  const diagonal = (m, l, k0, k1, rompe) => { const [A, C, lejos] = L[l], an = 0.80, D = uni(suma([0, -Math.sin(an), 0], A, Math.cos(an))), E = uni(suma([0, Math.cos(an), 0], A, Math.sin(an))), me = (k0 + k1) / 2; tabla(m, suma(suma([0, 0.352, 0], C, lejos + 2 * g - 0.003), D, me), D, (k1 - k0) / 2, E, 0.038, C, g, LISTON(1), 54, 1, rompe); };
  const tapa = (m, i, rompe) => tabla(m, [0, 0.709, -0.272 + i * 0.136], X, w / 2 + 0.004, NZ, 0.0665, Y, g, TABLA(1 + (i * 2) % 3), 88, 1, rompe), travesano = (m, s, rompe) => tabla(m, [s * 0.255, 0.7262, 0], Z, d / 2 - 0.02, X, 0.036, Y, g * 0.9, LISTON(s > 0 ? 1 : 0), 54, 1, rompe);
  const fondo = (m) => tabla(m, [0, 0.022, 0], X, fx - g, NZ, fz - g, Y, 0.008, TABLA(2), 88, 0.55);
  return { tab, poste, placa, diagonal, tapa, travesano, fondo };
}
function caja(T) {
  const K = piezasCaja(), m = new Malla(); K.fondo(m);
  for (let l = 0; l < 4; l++) { for (let i = 0; i < 5; i++) K.tab(m, l, i); for (const s of [-1, 1]) { K.poste(m, l, s, 0.0, 0.70); K.placa(m, l, s, 0); K.placa(m, l, s, 1); } }
  K.diagonal(m, 0, -0.44, 0.44); K.diagonal(m, 2, -0.44, 0.44); for (let i = 0; i < 5; i++) K.tapa(m, i); K.travesano(m, -1); K.travesano(m, 1);
  // rota: lo que queda en el piso y cinco pedazos grandes
  const t = [(q) => { K.fondo(q); K.tab(q, 0, 0); K.tab(q, 0, 1, [0, 0, 0.36, 0.30]); K.tab(q, 1, 0); K.tab(q, 2, 0, [0.22, 0.16, 0, 0]); K.tab(q, 2, 1, [0.44, 0.40, 0, 0]); K.tab(q, 3, 0); K.tab(q, 3, 1, [0.20, 0.26, 0, 0]);
  K.poste(q, 0, -1, 0, 0.34, [0, 0, 0.05, 0.01]); K.poste(q, 0, 1, 0, 0.17, [0, 0, 0.01, 0.04]); K.poste(q, 2, -1, 0, 0.15, [0, 0, 0.03, 0.01]); K.poste(q, 2, 1, 0, 0.30, [0, 0, 0.01, 0.06]); K.poste(q, 1, -1, 0, 0.15, [0, 0, 0.02, 0.05]); K.poste(q, 3, 1, 0, 0.30, [0, 0, 0.05, 0.01]); for (const s of [-1, 1]) { K.placa(q, 0, s, 0); K.placa(q, 2, s, 0); } },
    (q) => { K.tapa(q, 0, [0, 0, 0.26, 0.20]); K.tapa(q, 1); K.tapa(q, 2); K.tapa(q, 3); K.tapa(q, 4, [0.18, 0.12, 0, 0]); K.travesano(q, -1); K.travesano(q, 1, [0, 0, 0.16, 0.10]); },
    (q) => { K.tab(q, 0, 2, [0, 0, 0.34, 0.28]); K.tab(q, 0, 3, [0, 0, 0.20, 0.27]); K.tab(q, 0, 4, [0, 0, 0.36, 0.30]); K.poste(q, 0, -1, 0.22, 0.70, [0.02, 0.06, 0, 0]); K.placa(q, 0, -1, 1); K.diagonal(q, 0, -0.44, 0.02, [0, 0, 0.02, 0.07]); },
    (q) => { for (let i = 1; i < 5; i++) K.tab(q, 1, i, i === 2 ? [0.12, 0.17, 0, 0] : i === 1 ? [0, 0, 0.20, 0.26] : undefined); K.poste(q, 1, -1, 0.10, 0.70, [0.05, 0.01, 0, 0]); K.poste(q, 1, 1, 0.06, 0.70); K.placa(q, 1, -1, 1); K.placa(q, 1, 1, 1); },
    (q) => { K.tab(q, 2, 2, [0.10, 0.16, 0, 0]); K.tab(q, 2, 3, [0.05, 0, 0.06, 0]); K.tab(q, 2, 4); K.poste(q, 2, 1, 0.26, 0.70, [0.05, 0.01, 0, 0]); K.diagonal(q, 2, -0.10, 0.44, [0.02, 0.08, 0, 0]); K.placa(q, 2, 1, 1); },
    (q) => { for (let i = 2; i < 5; i++) K.tab(q, 3, i, i === 3 ? [0, 0, 0.14, 0.20] : undefined); K.poste(q, 3, -1, 0.14, 0.70, [0.01, 0.06, 0, 0]); K.placa(q, 3, -1, 1); }];
  return { entera: m.hacer(T), trozos: t.map((f, i) => () => { const q = new Malla(); f(q); return q.hacer(T, i > 0); }) };
}

// El barril: un perfil (alto, radio) que da la vuelta. u va dos veces por vuelta: nunca se ven las dos copias a la vez.
const PERFIL = [[0, 0.281], [0.006, 0.290], [0.020, 0.290], [0.028, 0.283], [0.285, 0.283], [0.300, 0.294], [0.315, 0.283], [0.585, 0.283], [0.600, 0.294], [0.615, 0.283], [0.872, 0.283], [0.880, 0.290], [0.894, 0.290], [0.900, 0.283]], LATA_V = 384 / 512, TAPA = [64, 448, 60], DENTRO = [192, 448, 58];
function pared(m, seg, de, a, filas, cambia, luz) { // entre dos ángulos; cambia(alto, radio, ángulo) -> [x, y, z]
  const P = filas.map(([y, r]) => Array.from({ length: seg + 1 }, (_, i) => { const t = de + (a - de) * i / seg; const p = cambia ? cambia(y, r, t) : [Math.sin(t) * r, y, Math.cos(t) * r]; return { p: p.slice(0, 3), x: p[3] || 0, u: t / Math.PI, v: (1 - y / 0.9) * LATA_V }; }));
  const nor = (j, i) => { const g = a - de > 6.2, I = (k) => (g ? (k + seg) % seg : Math.max(0, Math.min(seg, k))), q = P[Math.max(0, j - 1)][i].p, s = P[Math.min(P.length - 1, j + 1)][i].p, n = uni(cruz(resta(P[j][I(i + 1)].p, P[j][I(i - 1)].p), resta(s, q))); return n; };
  const N = P.map((f, j) => f.map((_, i) => nor(j, i)));
  for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < seg; i++) for (const [jj, ii] of [[j, i], [j, i + 1], [j + 1, i + 1], [j, i], [j + 1, i + 1], [j + 1, i]]) { const q = P[jj][ii]; m.v(q.p, N[jj][ii], q.u, q.v, luz ? luz(filas[jj][0]) : 1, q.x); }
}
function disco(m, y, r, seg, zona, dobla, luz, borde) { // tapa: dobla(x, z) -> cuánto sube ahí
  const P = (i, k) => { const t = i / seg * Math.PI * 2, x = Math.sin(t) * r * k, z = Math.cos(t) * r * k; return [[x, y + (dobla ? dobla(x, z) : 0), z], (zona[0] + Math.sin(t) * k * zona[2]) / 512, (zona[1] + Math.cos(t) * k * zona[2]) / 512, k]; };
  for (let i = 0; i < seg; i++) for (const t of [[P(i, 0), P(i, 0.6), P(i + 1, 0.6)], [P(i, 0.6), P(i, 1), P(i + 1, 1)], [P(i, 0.6), P(i + 1, 1), P(i + 1, 0.6)]]) { const n = uni(cruz(resta(t[1][0], t[0][0]), resta(t[2][0], t[0][0]))); for (const q of t) m.v(q[0], dobla ? n : Y, q[1], q[2], luz * (q[3] > 0.9 ? borde : 1)); }
}
function tapon(m, x, z, r, h) { const y = 0.876, n = 7, P = (i, k) => [x + Math.sin(i / n * 6.2832) * r, y + k, z + Math.cos(i / n * 6.2832) * r]; for (let i = 0; i < n; i++) { const a = P(i, 0), b = P(i + 1, 0), c = P(i + 1, h), d = P(i, h), q = [0.05, 0.9, 0.06, 0.91]; m.cara(a, b, c, d, uni([a[0] + b[0] - 2 * x, 0, a[2] + b[2] - 2 * z]), q, 0.8); for (const p of [[x, y + h, z], d, c]) m.v(p, Y, 0.05, 0.9, 1); } }
function barril(T, seg) {
  const m = new Malla(), vu = Math.PI * 2, luzY = (y) => 0.62 + 0.38 * Math.min(1, y / 0.12), B = [[1.1, 0.46, 0.13, 0.010], [3.9, 0.20, 0.10, 0.013], [5.2, 0.74, 0.12, 0.011], [2.4, 0.70, 0.09, 0.007]]; // abolladuras de uso: [ángulo, alto, tamaño, hondo]
  const uso = (y, r, t) => { let q = r; for (const [a, h, s, k] of B) { const da = Math.atan2(Math.sin(t - a), Math.cos(t - a)) * 0.29; q -= k * Math.exp(-(da * da + (y - h) * (y - h)) / (s * s)); } return [Math.sin(t) * q, y, Math.cos(t) * q]; };
  pared(m, seg, 0, vu, PERFIL, uso, luzY); pared(m, seg, 0, vu, [[0.900, 0.283], [0.894, 0.274], [0.876, 0.272]], null, (y) => (y > 0.89 ? 0.9 : 0.5)); disco(m, 0.876, 0.272, seg, TAPA, null, 1, 0.6); tapon(m, 0.17, 0.06, 0.034, 0.012); tapon(m, -0.18, -0.07, 0.018, 0.010);
  // reventado: el casco hundido y rasgado (el filo lo recorta el dibujo con ruido, según lo que falta para llegar a él), la tapa doblada y tres tiras de lámina
  const S = azar(77), ondas = Array.from({ length: 9 }, () => [S() * 6.28, 0.1 + S() * 0.6, 0.09 + S() * 0.13, 0.02 + S() * 0.045]), filo = (d) => Math.max(0.02, Math.min(1.7, 1 - d / 0.15)), vu2 = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)) * 0.283;
  const roto = (y, r, t) => {
    let q = r; for (const [a, al, s, k] of ondas) { const da = vu2(t, a); q -= k * Math.exp(-(da * da + (y - al) * (y - al)) / (s * s)); }
    const arriba = 0.71 + 0.05 * Math.sin(t * 2 + 0.6) + 0.035 * Math.sin(t * 5 + 1) - y, b = Math.abs(vu2(t, 1.2)), raja = y > 0.24 ? b - (y - 0.24) * 0.24 : Math.hypot(b, y - 0.24), hueco = Math.hypot(vu2(t, 4.1), (y - 0.45) * 0.8) - 0.055, d = Math.min(arriba, raja, hueco); // m que faltan hasta el borde de arriba, la rajadura del costado y el hueco
    const c = Math.max(0, 1 - Math.max(0, d) / 0.09); q += c * c * (d === hueco || d === raja ? 0.030 : 0.022 * Math.sin(t * 3)); return [Math.sin(t) * q, y, Math.cos(t) * q, filo(d)];
  };
  const fina = seg > 14 ? 40 : 26, casco = () => { const q = new Malla(); pared(q, fina, 0, vu, [[0, 0.281], [0.01, 0.290], [0.028, 0.283], [0.10, 0.283], [0.17, 0.283], [0.23, 0.283], [0.285, 0.283], [0.300, 0.294], [0.315, 0.283], [0.37, 0.283], [0.42, 0.283], [0.47, 0.283], [0.53, 0.283], [0.585, 0.283], [0.600, 0.294], [0.615, 0.283], [0.66, 0.283], [0.71, 0.283], [0.76, 0.283], [0.81, 0.283]], roto, () => 1); disco(q, 0.02, 0.28, seg, DENTRO, null, 0.3, 1); const i0 = q.p.length; disco(q, 0.014, 0.283, seg, TAPA, null, 0.85, 0.45); for (let i = i0; i < q.p.length; i += 9) for (let k = 0; k < 3; k++) { const v = q.p[i + 3 + k]; q.p[i + 3 + k] = q.p[i + 6 + k]; q.p[i + 6 + k] = v; } for (let i = i0; i < q.n.length; i++) q.n[i] *= -1; for (let i = i0 / 3 * 2; i < q.u.length; i += 6) for (const L of [q.u, q.e]) for (let k = 0; k < 2; k++) { const v = L[i + 2 + k]; L[i + 2 + k] = L[i + 4 + k]; L[i + 4 + k] = v; } return q; }; // el segundo disco es el fondo visto por debajo
  const tapa = new Malla(), dob = (x, z) => 0.9 * Math.max(0, x - 0.02) ** 2 - 0.10 * Math.max(0, -z - 0.05); disco(tapa, 0, 0.283, seg, TAPA, dob, 1, 1); pared(tapa, seg, 0, vu, [[-0.03, 0.281], [0, 0.290], [0.006, 0.283]], (y, r, t) => { const x = Math.sin(t) * r, z = Math.cos(t) * r; return [x, y + dob(x, z), z]; }, () => 1);
  const tira = (de, a, y0, y1, k) => () => { const q = new Malla(), n = 10; pared(q, n, de, a, Array.from({ length: 9 }, (_, i) => [y0 + (y1 - y0) * i / 8, 0.283]), (y, r, t) => { const s = (t - de) / (a - de) * 2 - 1, v = (y - y0) / (y1 - y0) * 2 - 1, R = r * (1 + k * v * v), t2 = t + k * 0.5 * s * v, d = Math.min((1 - Math.abs(s)) * (a - de) * 0.14, (1 - Math.abs(v)) * (y1 - y0) * 0.5); return [Math.sin(t2) * R, y, Math.cos(t2) * R, filo(d + 0.025)]; }, () => 1); return q; };
  return { entera: m.hacer(T), trozos: [casco, () => tapa, tira(0.4, 1.35, 0.40, 0.80, 0.18), tira(3.2, 3.95, 0.30, 0.62, -0.12), tira(4.6, 5.7, 0.58, 0.84, 0.22)].map((x) => () => x().hacer(T, true)) };
}

// El muro: un sólido convexo que se recorta con planos. Los trozos son el mismo sólido repartido.
function recortar(C, n, d, roto) { // se queda con lo que cumple n · p <= d
  const s = [], borde = [];
  for (const f of C) {
    const o = []; for (let i = 0; i < f.p.length; i++) { const a = f.p[i], b = f.p[(i + 1) % f.p.length], x = punto(n, a) - d, y = punto(n, b) - d; if (x <= 1e-7) o.push(a); if (Math.abs(x) <= 1e-7) borde.push(a); if ((x < -1e-7 && y > 1e-7) || (x > 1e-7 && y < -1e-7)) { const q = suma(a, resta(b, a), x / (x - y)); o.push(q); borde.push(q); } }
    if (o.length > 2) s.push({ p: o, n: f.n, roto: f.roto });
  }
  if (borde.length > 2) { const c = borde.reduce((a, q) => suma(a, q, 1 / borde.length), [0, 0, 0]), N = uni(n), u = uni(resta(borde[0], c)), v = cruz(N, u), an = (q) => Math.atan2(punto(resta(q, c), v), punto(resta(q, c), u)); borde.sort((a, b) => an(a) - an(b)); s.push({ p: borde.filter((q, i) => i === 0 || Math.hypot(...resta(q, borde[i - 1])) > 1e-5), n: N, roto }); }
  return s;
}
// Concreto partido: el corte plano se divide en puntos que se corren con ruido. Cada punto se corre según dónde está, sin
// salirse de las caras de afuera que toca: así dos caras vecinas siguen pegadas y el borde queda mordido, no cortado a tijera.
const gr = Float32Array.from({ length: 4096 }, azar(613)), gi = (x, y, z) => gr[(x & 15) | (y & 15) << 4 | (z & 15) << 8], su = (t) => t * t * (3 - 2 * t);
function ruido3(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z0 = Math.floor(z), a = su(x - X), b = su(y - Y), c = su(z - Z0), f = (k) => { const p = gi(X, Y, k), q = gi(X, Y + 1, k), u = p + (gi(X + 1, Y, k) - p) * a; return u + (q + (gi(X + 1, Y + 1, k) - q) * a - u) * b; }, v = f(Z0); return v + (f(Z0 + 1) - v) * c - 0.5; }
const TALADRO = [[9, 0.085], [27, 0.034]]; // [veces por metro, m]
function correr(p, fuera) {
  let v = [0, 0, 0]; for (const [f, k] of TALADRO) for (let i = 0; i < 3; i++) v[i] += k * ruido3(p[0] * f + i * 17.3, p[1] * f + i * 5.1, p[2] * f + 40);
  for (let k = 0; k < 2; k++) for (const [n, d] of fuera) if (Math.abs(punto(n, p) - d) < 1e-5) v = suma(v, n, -punto(n, v)); return suma(p, v, 1);
}
/** Una varilla de acero por los puntos L. */
function varilla(m, L, r = 0.0075) {
  const A = L.map((p, i) => { const d = uni(resta(L[Math.min(L.length - 1, i + 1)], L[Math.max(0, i - 1)])), u = uni(cruz(d, Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), v = cruz(d, u); return Array.from({ length: 6 }, (_, k) => { const a = k * Math.PI / 3, n = suma(suma([0, 0, 0], u, Math.cos(a)), v, Math.sin(a)); return [suma(p, n, r), n]; }); });
  for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < 6; k++) { const a = A[i][k], b = A[i][(k + 1) % 6], c = A[i + 1][(k + 1) % 6], d = A[i + 1][k]; for (const q of [a, b, c, a, c, d]) m.v(q[0], q[1], i, k / 6, 0.9, 2); }
}
function muro(T, ligera) {
  const { w, h, d, arriba } = MEDIDA.muro, W = w / 2, D = d / 2, c = [[-W, 0, -D], [W, 0, -D], [W, h, -D], [-W, h, -D], [-W, 0, D], [W, 0, D], [W, h, D], [-W, h, D]], k = (D - arriba / 2) / h, R = 0.7071;
  let C = [[4, 5, 6, 7, Z], [1, 0, 3, 2, NZ], [5, 1, 2, 6, X], [0, 4, 7, 3, NX], [7, 6, 2, 3, Y], [0, 1, 5, 4, [0, -1, 0]]].map(([a, b, e, f, n]) => ({ p: [c[a], c[b], c[e], c[f]], n, roto: 0 }));
  const fuera = C.map((f) => [f.n, punto(f.n, f.p[0])]), lijar = (n, d) => { const g = Math.hypot(...n); fuera.push([uni(n), d / g]); C = recortar(C, n, d, 0); };
  for (const s of [-1, 1]) { const n = uni([0, k, s]); lijar(n, punto(n, [0, 0, s * D])); }
  for (const s of [-1, 1]) { lijar([0, R, s * R], R * (h + arriba / 2 - 0.022)); lijar([s * R, R, 0], R * (W + h - 0.018)); for (const t of [-1, 1]) { const n = uni([s, k, t]); lijar(n, punto(n, [s * W, 0, t * D]) - 0.018); } }
  const uvDe = (f, p) => (Math.abs(f.n[0]) > 0.75 ? [p[2] / w + 0.3, 1 - p[1] / h] : Math.abs(f.n[1]) > 0.75 ? [p[0] / w + 0.5, p[2] / h + 0.60] : [p[0] / w + 0.5, 1 - p[1] / h]), luzDe = (p) => 0.58 + 0.42 * Math.min(1, p[1] / 0.16), paso = ligera ? 0.09 : 0.06;
  const malla = (L) => {
    const m = new Malla(), pon = (f, p, n) => { const q = uvDe(f, p); m.v(p, n, q[0], q[1], luzDe(p), f.roto); };
    for (const S of L) {
      const cortes = S.filter((f) => f.roto).map((f) => [f.n, punto(f.n, f.p[0])]), ya = new Map(), corre = (p) => { const k = Math.round(p[0] * 1e4) * 1e8 + Math.round(p[1] * 1e4) * 1e4 + Math.round(p[2] * 1e4); let q = ya.get(k); if (!q) ya.set(k, q = mueve(p)); return q; }, mueve = (p) => (cortes.some(([n, d]) => Math.abs(punto(n, p) - d) < 1e-5) ? correr(p, fuera) : p);
      for (const f of S) {
        const B = []; f.p.forEach((a, i) => { const b = f.p[(i + 1) % f.p.length], me = suma(a, resta(b, a), 0.5), l = Math.hypot(...resta(b, a)), n = cortes.some(([q, d]) => Math.abs(punto(q, me) - d) < 1e-5) ? Math.max(1, Math.round(l / paso)) : 1; for (let k = 0; k < n; k++) B.push(suma(a, resta(b, a), k / n)); }); // el borde, con más puntos donde se partió
        const c = B.reduce((a, q) => suma(a, q, 1 / B.length), [0, 0, 0]), N = B.length; if (!f.roto) { const C = B.map(corre), ce = C.reduce((a, q) => suma(a, q, 1 / N), [0, 0, 0]); for (let i = 0; i < N; i++) for (const p of [ce, C[i], C[(i + 1) % N]]) pon(f, p, f.n); continue; }
        const an = ligera ? [0.5, 1] : [0.34, 0.68, 1], G = an.map((k) => B.map((q) => corre(suma(c, resta(q, c), k)))), ce = corre(c), no = an.map(() => B.map(() => [0, 0, 0])), nc = [0, 0, 0], T3 = []; // anillos del centro al borde
        for (let j = 0; j < an.length; j++) for (let i = 0; i < N; i++) { const i2 = (i + 1) % N; if (!j) T3.push([[ce, nc], [G[0][i], no[0][i]], [G[0][i2], no[0][i2]]]); else T3.push([[G[j - 1][i], no[j - 1][i]], [G[j][i], no[j][i]], [G[j][i2], no[j][i2]]], [[G[j - 1][i], no[j - 1][i]], [G[j][i2], no[j][i2]], [G[j - 1][i2], no[j - 1][i2]]]); }
        for (const t of T3) { const q = cruz(resta(t[1][0], t[0][0]), resta(t[2][0], t[0][0])); for (const v of t) for (let k = 0; k < 3; k++) v[1][k] += q[k]; } for (const t of T3) for (const v of t) pon(f, v[0], uni(v[1]));
      }
    }
    // varillas: dos a lo largo y tres de pie. Salen dobladas por donde se partió
    m.fin = m.p.length; const r = azar(7 + Math.round(1e4 * Math.abs(L[0][0].p[0][0]))), V = [[[0, 0.27, 0.055], X], [[0, 0.64, -0.035], X], [[-0.40, 0, 0], Y], [[0.07, 0, 0.02], Y], [[0.45, 0, -0.01], Y]];
    for (const S of L) for (const [o, d] of V) { let a = -9, b = 9, ra = 0, rb = 0; for (const f of S) { const k = punto(f.n, d), l = punto(f.n, f.p[0]) - punto(f.n, o); if (Math.abs(k) < 1e-6) { if (l < 0) a = 9; } else if (k > 0) { if (l / k < b) { b = l / k; rb = f.roto; } } else if (l / k > a) { a = l / k; ra = f.roto; } } if (b - a < 0.05) continue;
      for (const [t, s, si] of [[a, -1, ra], [b, 1, rb]]) if (si && r() < 0.72) { const l = 0.07 + r() * 0.11, x = [r() - 0.5, r() * 0.3 - 0.25, r() - 0.5], P = (k, g) => suma(suma(o, d, t + s * l * k), x, g * l); varilla(m, [P(-0.6, 0), P(0.35, 0.02), P(0.72, 0.25), P(0.95, 0.75)]); } }
    return m;
  };
  const S = [[-0.36, 0.02, 0.02], [0.34, 0.00, -0.02], [-0.47, 0.47, 0.03], [0.02, 0.38, -0.05], [0.47, 0.50, 0.04], [-0.21, 0.83, -0.03], [0.24, 0.86, 0.05]];
  const celda = S.map((a, i) => { let q = C; S.forEach((b, j) => { if (i !== j) q = recortar(q, resta(b, a), (punto(b, b) - punto(a, a)) / 2, 1); }); return q; });
  return { entera: malla([C]).hacer(T), trozos: [() => malla([celda[0], celda[1]]).hacer(T), ...celda.slice(2).map((q) => () => malla([q]).hacer(T, true))] };
}
/** { caja, barril, muro }: cada una { entera, trozos }. Cada trozo es una función que lo arma: cosas3d.js los hace de a uno, para no trabar un cuadro. trozos[0] de la caja y del muro es lo que se queda en su sitio. */
export const mallas = { caja, barril: (T, ligera) => barril(T, ligera ? 14 : 18), muro };

// ---------------------------------------------------------------- pinturas
let gris = null;
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// Tres ruidos suaves sumados, en n × n, que se repiten en los bordes. Las manchas de una misma semilla salen del mismo campo.
const campos = new Map();
function campo(n, celdas, s) {
  const k = n + ' ' + celdas + ' ' + s; if (campos.has(k)) return campos.get(k); const o = new Float32Array(n * n), I = new Int32Array(n), J = new Int32Array(n), W = new Float32Array(n);
  [[1, 0.5, 0], [3, 0.3, 4], [9, 0.2, 8]].forEach(([m, a, t]) => {
    const c = celdas * m, r = azar(s + t), g = new Float32Array(c * c); for (let i = 0; i < g.length; i++) g[i] = r() * a; for (let i = 0; i < n; i++) { const x = i * c / n, f = x - (x | 0); I[i] = x | 0; J[i] = (I[i] + 1) % c; W[i] = f * f * (3 - 2 * f); }
    for (let y = 0, q = 0; y < n; y++) { const u = I[y] * c, v = J[y] * c, w = W[y]; for (let x = 0; x < n; x++, q++) { const i = I[x], j = J[x], f = W[x], h = g[u + i] + (g[u + j] - g[u + i]) * f; o[q] += h + (g[v + i] + (g[v + j] - g[v + i]) * f - h) * w; } }
  });
  campos.set(k, o); return o;
}
/** Ruido gris suelto de 128 × 128: estirado y encimado da veta, mugre y grano sin calcular cada punto. */
function granos() { if (gris) return gris; gris = lienzo(128, 128); const x = gris.getContext('2d'), d = x.createImageData(128, 128), r = azar(9); for (let i = 0; i < 16384; i++) { const v = (0.5 + (r() + r() - 1) * 0.5) * 255; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); return gris; }
function grano(x, X0, Y0, w, h, sx, sy, a, modo = 'overlay') { x.save(); x.beginPath(); x.rect(X0, Y0, w, h); x.clip(); x.globalAlpha = a; x.globalCompositeOperation = modo; for (let j = 0; j < h; j += 128 * sy) for (let i = 0; i < w; i += 128 * sx) x.drawImage(granos(), X0 + i, Y0 + j, 128 * sx, 128 * sy); x.restore(); }
/** Mancha de un color con bordes de ruido (se repite en los bordes). f(u, v) suma o quita según el sitio; umbral 0..1. */
function mancha(n, celdas, s, umbral, suave, color, f) {
  const c = lienzo(n, n), x = c.getContext('2d'), d = x.createImageData(n, n), D = new Uint32Array(d.data.buffer), r = campo(n, celdas, s), C = color[2] << 16 | color[1] << 8 | color[0];
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) { const a = (r[o] + (f ? f(i / n, j / n) : 0) - umbral) / suave; if (a > 0) D[o] = C | (a >= 1 ? 255 : a * 255) << 24; }
  x.putImageData(d, 0, 0); return c;
}
/** Junta el color y el relieve en una textura de n × n. */
function juntar(T, n, color, alto, repite) {
  const a = color.getContext('2d').getImageData(0, 0, n, n).data, b = alto.getContext('2d').getImageData(0, 0, n, n).data, d = new Uint8Array(n * n * 4);
  for (let i = 0; i < d.length; i += 4) { d[i] = a[i]; d[i + 1] = a[i + 1]; d[i + 2] = a[i + 2]; d[i + 3] = b[i]; }
  const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.wrapS = t.wrapT = repite ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.needsUpdate = true; color.width = alto.width = 1; return t;
}
const dos = (n) => { const r = [lienzo(n, n), lienzo(n, n)]; for (const c of r) { const x = c.getContext('2d', { willReadFrequently: true }); x.scale(n / 512, n / 512); x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512); } return r; };
const linea = (x, c, w, ...p) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); };
const bola = (x, c, X0, Y0, r, k = 1) => { x.fillStyle = c; x.beginPath(); x.ellipse(X0, Y0, r, r * k, 0, 0, 6.3); x.fill(); };

function madera(T, n) {
  const [C, A] = dos(n), c = C.getContext('2d'), h = A.getContext('2d'), r = azar(31), tira = (y, al, base, rotulo) => {
    c.save(); h.save(); for (const x of [c, h]) { x.beginPath(); x.rect(0, y, 512, al); x.clip(); }
    c.fillStyle = base; c.fillRect(0, y, 512, al); grano(c, 0, y, 512, al, 12, 0.6, 0.34); grano(c, 0, y, 512, al, 4, 0.22, 0.22); grano(c, 0, y, 512, al, 24, 2.4, 0.40, 'soft-light'); grano(h, 0, y, 512, al, 9, 0.5, 0.40); grano(h, 0, y, 512, al, 3.4, 0.25, 0.25);
    const ny = y + al * (0.3 + r() * 0.4), nx = 90 + r() * 330, nudo = r() < 0.75; // la veta rodea el nudo
    for (let i = 0; i < 15; i++) { const y0 = y + al * (i + r()) / 15, a = 0.10 + r() * 0.22, f = r() * 6, p = []; for (let x = 0; x <= 512; x += 16) { const d = (x - nx) / 42, e = nudo ? Math.exp(-d * d) * (y0 > ny ? 1 : -1) * 9 * Math.exp(-Math.abs(y0 - ny) / 26) : 0; p.push(x, y0 + 1.8 * Math.sin(x * 0.011 + f) + e); } linea(c, `rgba(44,27,14,${a})`, 0.7 + r() * 1.1, ...p); linea(h, `rgba(40,40,40,${a * 1.2})`, 1.1, ...p); }
    if (nudo) { for (let k = 0; k < 4; k++) bola(c, `rgba(${62 - k * 9},${38 - k * 6},${20 - k * 3},0.55)`, nx, ny, 11 - k * 2.6, 0.62); bola(h, 'rgba(60,60,60,0.7)', nx, ny, 7, 0.62); }
    for (let k = 0; k < 3; k++) if (r() < 0.6) { const iz = r() < 0.5, l = 40 + r() * 90, yy = y + al * (0.2 + r() * 0.6), p = iz ? [0, yy, l * 0.5, yy + 1.5, l, yy - 1] : [512, yy, 512 - l * 0.5, yy - 1.5, 512 - l, yy + 1]; linea(c, 'rgba(18,11,6,0.75)', 1.5, ...p); linea(h, '#101010', 2.2, ...p); } // rajaduras de las puntas
    if (rotulo) { const s = lienzo(260, 80), q = s.getContext('2d'); q.fillStyle = '#1b1712'; q.font = '900 62px Impact, "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif'; q.textBaseline = 'middle'; q.save(); q.scale(0.92, 1.1); q.fillText('EZ·17', 6, 38); q.restore(); q.globalCompositeOperation = 'destination-out'; for (const z of [24, 62, 139, 176]) q.fillRect(z, 0, 3.5, 80); q.drawImage(mancha(128, 9, 51, 0.62, 0.12, [0, 0, 0]), 0, 0, 260, 80); c.globalAlpha = 0.86; c.drawImage(s, 206, y + 4); c.globalAlpha = 1; }
    const g = c.createLinearGradient(0, y, 0, y + al); g.addColorStop(0, 'rgba(12,8,5,0.85)'); g.addColorStop(0.022, 'rgba(20,13,8,0.5)'); g.addColorStop(0.035, 'rgba(226,196,150,0.34)'); g.addColorStop(0.075, 'rgba(226,196,150,0)'); g.addColorStop(0.86, 'rgba(20,13,8,0)'); g.addColorStop(0.96, 'rgba(20,13,8,0.42)'); g.addColorStop(1, 'rgba(8,5,3,0.9)'); c.fillStyle = g; c.fillRect(0, y, 512, al);
    const e = h.createLinearGradient(0, y, 0, y + al); e.addColorStop(0, 'rgba(0,0,0,0.9)'); e.addColorStop(0.05, 'rgba(0,0,0,0)'); e.addColorStop(0.95, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,0.9)'); h.fillStyle = e; h.fillRect(0, y, 512, al); c.restore(); h.restore();
  };
  const TONO = ['rgb(132,106,80)', 'rgb(117,95,73)', 'rgb(138,114,88)', 'rgb(108,89,70)']; for (let i = 0; i < 4; i++) tira(TABLA(i), 88, TONO[i], i === 0); tira(LISTON(0), 54, 'rgb(104,83,62)'); tira(LISTON(1), 54, 'rgb(120,96,71)');
  const clavo = (x, y) => { const g = c.createLinearGradient(0, y, 0, y + 26); g.addColorStop(0, 'rgba(70,32,14,0.55)'); g.addColorStop(1, 'rgba(70,32,14,0)'); c.fillStyle = g; c.fillRect(x - 2.2, y, 4.4, 26); bola(c, 'rgba(20,12,8,0.75)', x, y + 0.6, 4.8); bola(c, 'rgb(96,90,84)', x, y, 3.3); bola(c, 'rgba(215,210,200,0.8)', x - 1, y - 1.1, 1.2); bola(h, '#202020', x, y, 5); bola(h, '#a8a8a8', x, y, 3.2); };
  for (let i = 0; i < 4; i++) for (const x of [66, 90, 424, 446]) clavo(x + r() * 4, TABLA(i) + (x % 4 < 2 ? 24 : 62)); for (let i = 0; i < 2; i++) for (let k = 0; k < 10; k++) clavo(30 + k * 50, LISTON(i) + (k % 2 ? 18 : 36));
  c.drawImage(mancha(128, 5, 12, 0.56, 0.35, [26, 19, 12]), 0, 0, 512, 460); // mugre suelta
  // esquinera de chapa y corte de la madera (se agrandan unos píxeles para que el borde no se mezcle)
  const placa = (x, a) => { x.save(); x.beginPath(); x.rect(0, 460, 52, 52); x.clip(); a(x); x.restore(); };
  placa(c, (x) => { x.fillStyle = 'rgb(104,108,110)'; x.fillRect(0, 460, 52, 52); grano(x, 0, 460, 52, 52, 0.5, 0.5, 0.35); grano(x, 0, 460, 52, 52, 2, 0.3, 0.3); x.globalAlpha = 0.9; x.drawImage(mancha(64, 4, 91, 0.55, 0.10, [92, 46, 22]), 0, 460, 52, 52); x.globalAlpha = 1; x.strokeStyle = 'rgba(22,20,18,0.95)'; x.lineWidth = 2; x.strokeRect(4.5, 464.5, 43, 43); x.strokeStyle = 'rgba(205,210,212,0.75)'; x.lineWidth = 1; x.strokeRect(6.5, 466.5, 39, 39); for (const i of [14, 38]) for (const j of [474, 498]) { bola(x, 'rgba(18,16,15,0.9)', i, j + 0.5, 3.6); bola(x, 'rgb(150,152,152)', i, j, 2.5); linea(x, 'rgba(30,28,26,0.9)', 0.8, i - 1.8, j - 1, i + 1.8, j + 1); } });
  placa(h, (x) => { x.fillStyle = '#909090'; x.fillRect(0, 460, 52, 52); x.strokeStyle = '#202020'; x.lineWidth = 3; x.strokeRect(4, 464, 44, 44); for (const i of [14, 38]) for (const j of [474, 498]) { bola(x, '#404040', i, j, 4); bola(x, '#d0d0d0', i, j, 2.6); } });
  c.save(); c.beginPath(); c.rect(56, 460, 52, 52); c.clip(); c.fillStyle = 'rgb(150,120,84)'; c.fillRect(56, 460, 52, 52); for (let k = 3; k < 70; k += 4) { c.strokeStyle = `rgba(66,42,24,${0.25 + 0.3 * r()})`; c.lineWidth = 1.2; c.beginPath(); c.arc(70, 528, k, 0, 6.3); c.stroke(); } grano(c, 56, 460, 52, 52, 0.5, 0.5, 0.5); c.restore();
  return juntar(T, n, C, A, false);
}
function lata(T, n) {
  const [C, A] = dos(n), c = C.getContext('2d'), h = A.getContext('2d'), r = azar(57), Yy = (y) => (1 - y / 0.9) * 384, vuelta = (f) => { f(0); f(-512); };
  c.fillStyle = 'rgb(106,25,19)'; c.fillRect(0, 0, 512, 512); grano(c, 0, 0, 512, 512, 4, 4, 0.20); grano(c, 0, 0, 512, 512, 1, 8, 0.10); grano(c, 0, 0, 512, 512, 0.5, 0.5, 0.14); grano(h, 0, 0, 512, 512, 4, 4, 0.10);
  // la franja, pintada a mano: más gastada en los bordes
  const fr = lienzo(512, 64), f = fr.getContext('2d'); f.fillStyle = 'rgb(172,128,38)'; f.fillRect(0, 4, 512, 54); grano(f, 0, 0, 512, 64, 4, 1, 0.3, 'source-atop'); grano(f, 0, 4, 512, 54, 4, 4, 0.25); f.globalCompositeOperation = 'destination-out'; f.drawImage(mancha(256, 12, 23, 0.60, 0.05, [0, 0, 0], (u, v) => 0.34 * Math.abs(v - 0.5) ** 1.5), 0, 0, 512, 64); c.drawImage(fr, 0, Yy(0.525));
  // pintura saltada: borde claro, imprimación y metal con óxido. Donde más se golpea: abajo, las costillas y el borde de arriba
  const filas = new Map(), donde = (u, v) => { let q = filas.get(v); if (q === undefined) filas.set(v, q = gasto(v)); return q; }, gasto = (v) => { const y = 0.9 * (1 - v * 512 / 384), cerca = (a, s) => Math.exp(-(((y - a) / s) ** 2)); return v > 0.75 ? 0 : 0.17 * cerca(0, 0.13) + 0.10 * cerca(0.3, 0.02) + 0.10 * cerca(0.6, 0.02) + 0.12 * cerca(0.9, 0.05) - 0.07 * cerca(0.47, 0.06); };
  c.globalAlpha = 0.55; c.drawImage(mancha(256, 8, 5, 0.545, 0.03, [172, 88, 66], donde), 0, 0, 512, 512); c.globalAlpha = 1;
  c.drawImage(mancha(256, 8, 5, 0.560, 0.03, [70, 40, 27], donde), 0, 0, 512, 512); c.drawImage(mancha(256, 8, 5, 0.60, 0.07, [112, 58, 28], donde), 0, 0, 512, 512); c.drawImage(mancha(256, 8, 5, 0.69, 0.08, [88, 84, 80], donde), 0, 0, 512, 512); h.drawImage(mancha(256, 8, 5, 0.553, 0.03, [66, 66, 66], donde), 0, 0, 512, 512); grano(c, 0, 0, 512, 384, 0.5, 0.5, 0.12);
  // chorreado: óxido que baja de las costillas y del borde, y mugre
  for (let i = 0; i < 46; i++) { const x = r() * 512, y = Yy([0.895, 0.6, 0.3][i % 3]), l = 20 + r() * r() * 110, w = 1 + r() * 4, a = 0.14 + r() * 0.34, g = c.createLinearGradient(0, y, 0, y + l), k = i % 4 ? '64,30,14' : '20,14,10'; g.addColorStop(0, `rgba(${k},${a})`); g.addColorStop(1, `rgba(${k},0)`); vuelta((d) => { c.fillStyle = g; c.fillRect(x + d, y, w, l); }); }
  for (let i = 0; i < 34; i++) { const x = r() * 512, y = r() * 370, l = (r() - 0.5) * 60, q = r() * 16; vuelta((d) => { linea(c, `rgba(214,168,146,${0.16 + 0.3 * r()})`, 0.6 + r() * 0.6, x + d, y, x + d + l, y + q); }); }
  { const g = c.createLinearGradient(0, 0, 0, 384); g.addColorStop(0, 'rgba(0,0,0,0.0)'); g.addColorStop(0.72, 'rgba(18,13,9,0.0)'); g.addColorStop(1, 'rgba(24,18,12,0.62)'); c.fillStyle = g; c.fillRect(0, 0, 512, 384); for (const y of [0.283, 0.583]) { const q = c.createLinearGradient(0, Yy(y) - 3, 0, Yy(y) + 9); q.addColorStop(0, 'rgba(10,5,3,0)'); q.addColorStop(0.3, 'rgba(10,5,3,0.5)'); q.addColorStop(1, 'rgba(10,5,3,0)'); c.fillStyle = q; c.fillRect(0, Yy(y) - 3, 512, 12); } }
  // tapa: un charco seco y rayones en redondo; adentro, quemado
  const ronda = (X0, base, f2) => { for (const x of [c]) { x.save(); x.beginPath(); x.rect(X0 - 64, 384, 128, 128); x.clip(); x.fillStyle = base; x.fillRect(X0 - 64, 384, 128, 128); f2(x); x.restore(); } };
  ronda(64, 'rgb(92,25,20)', (x) => { grano(x, 0, 384, 128, 128, 1, 1, 0.3); for (let k = 8; k < 62; k += 5) { x.strokeStyle = `rgba(${k % 2 ? '190,140,120' : '30,12,8'},0.16)`; x.lineWidth = 1; x.beginPath(); x.arc(64, 448, k, r() * 6, r() * 6 + 3); x.stroke(); } x.drawImage(mancha(128, 4, 61, 0.50, 0.06, [72, 38, 22]), 0, 384, 128, 128); x.drawImage(mancha(128, 4, 61, 0.60, 0.10, [34, 26, 20]), 0, 384, 128, 128); });
  ronda(192, 'rgb(40,32,27)', (x) => { grano(x, 128, 384, 128, 128, 1, 1, 0.5); x.drawImage(mancha(128, 5, 15, 0.52, 0.10, [84, 46, 24]), 128, 384, 128, 128); }); h.fillStyle = '#808080'; h.fillRect(0, 384, 256, 128); grano(h, 0, 384, 256, 128, 2, 2, 0.10);
  return juntar(T, n, C, A, true);
}
function concreto(T, n) {
  const [C, A] = dos(n), c = C.getContext('2d'), h = A.getContext('2d'), r = azar(83);
  c.fillStyle = 'rgb(138,134,126)'; c.fillRect(0, 0, 512, 512); c.drawImage(mancha(256, 4, 3, 0.44, 0.34, [104, 100, 92]), 0, 0, 512, 512); c.globalAlpha = 0.6; c.drawImage(mancha(256, 5, 29, 0.50, 0.28, [172, 167, 157]), 0, 0, 512, 512); c.globalAlpha = 1; grano(c, 0, 0, 512, 512, 2, 2, 0.20); grano(c, 0, 0, 512, 512, 0.5, 0.5, 0.26); grano(h, 0, 0, 512, 512, 4, 4, 0.16); grano(h, 0, 0, 512, 512, 1, 1, 0.20); grano(h, 0, 0, 512, 512, 0.5, 0.5, 0.20);
  // franja vieja de señal, casi borrada
  const f = lienzo(512, 72), q = f.getContext('2d'); q.fillStyle = 'rgb(176,134,38)'; q.fillRect(0, 0, 512, 72); q.fillStyle = 'rgb(38,36,33)'; for (let i = -1; i < 9; i++) { q.beginPath(); q.moveTo(i * 64, 72); q.lineTo(i * 64 + 32, 72); q.lineTo(i * 64 + 76, 0); q.lineTo(i * 64 + 44, 0); q.fill(); } grano(q, 0, 0, 512, 72, 1, 1, 0.3); q.globalCompositeOperation = 'destination-out'; q.drawImage(mancha(256, 11, 17, 0.44, 0.10, [0, 0, 0], (u, v) => 0.30 * Math.abs(v - 0.5)), 0, 0, 512, 72); c.globalAlpha = 0.78; c.drawImage(f, 0, 108); c.globalAlpha = 1;
  for (let i = 0; i < 30; i++) { const x = r() * 512, l = 60 + r() * 260, w = 3 + r() * 16, g = c.createLinearGradient(0, 0, 0, l), a = 0.06 + r() * 0.16; g.addColorStop(0, `rgba(42,38,32,${a})`); g.addColorStop(1, 'rgba(42,38,32,0)'); c.fillStyle = g; c.fillRect(x, 0, w, l); } // agua que escurre
  for (const y of [226, 392]) { linea(c, 'rgba(58,55,50,0.55)', 1.6, 0, y, 170, y + 1, 340, y - 1, 512, y); linea(c, 'rgba(206,202,192,0.35)', 1.2, 0, y + 2, 512, y + 2); linea(h, '#3c3c3c', 2.4, 0, y, 512, y); } // juntas de la formaleta
  for (const x of [92, 420]) for (const y of [300]) { bola(c, 'rgba(44,41,37,0.9)', x, y, 8); bola(c, 'rgba(24,22,20,0.9)', x, y + 1, 5.5); bola(h, '#202020', x, y, 8); c.fillStyle = 'rgba(88,52,30,0.34)'; c.fillRect(x - 3, y + 6, 5, 44); } // amarres
  for (let i = 0; i < 300; i++) { const x = r() * 512, y = r() * 512, s = 0.7 + r() * r() * 3.6, k = 0.7 + r() * 0.5; bola(c, `rgba(216,211,200,0.35)`, x + 0.4, y + 0.9, s * 1.15, k); bola(c, `rgba(46,43,39,${0.45 + 0.4 * r()})`, x, y, s, k); bola(h, '#1c1c1c', x, y, s * 1.1, k); }
  for (const [x0, y0, n2, d] of [[170, 0, 17, 0.35], [512, 330, 13, 2.7], [300, 512, 12, -1.9]]) { let x = x0, y = y0, a = Math.PI / 2 * 0 + d; const p = [x, y]; for (let i = 0; i < n2; i++) { a += (r() - 0.5) * 1.0; x += Math.cos(a + (d === 0.35 ? 1 : 0)) * 13; y += Math.sin(a + (d === 0.35 ? 1 : 0)) * 13; p.push(x, y); } linea(c, 'rgba(38,35,31,0.85)', 1.3, ...p); linea(c, 'rgba(210,205,195,0.25)', 1, ...p.map((v, i) => v + (i % 2 ? 1.4 : 0.8))); linea(h, '#0c0c0c', 2, ...p); }
  { const g = c.createLinearGradient(0, 400, 0, 512); g.addColorStop(0, 'rgba(40,34,26,0)'); g.addColorStop(1, 'rgba(40,34,26,0.55)'); c.fillStyle = g; c.fillRect(0, 400, 512, 112); }
  return juntar(T, n, C, A, true);
}
export const PINTURAS = { caja: madera, barril: lata, muro: concreto };
export function soltar() { gris = null; campos.clear(); }
