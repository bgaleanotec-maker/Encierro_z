// Guerra en el mismo cuarto: la armadura de luz que el juego le pone encima al rival de verdad, y lo que le hacen los tiros.
//
// Cada placa sigue una parte del cuerpo (modos/cuerpo-calculo.js). Un tiro la enciende y la agrieta donde pegó; si es de
// cerca o ya venía agrietada, salta en pedazos. Al caer se le deshace toda. La persona es de verdad: aquí no hay heridas,
// ni sangre, ni se toca su imagen; solo se dibuja luz y metal inventado por encima, y la cara queda libre.
// Es adorno: dónde está cada quien y cuánto daño hace un tiro lo deciden guerra-cuarto.js y versus.js.
import { sitioDe } from '../modos/cuerpo-calculo.js';
import { rend } from '../rendimiento.js';

const TAU = Math.PI * 2, CERCA_M = 3, MARCA_S = 6, TOPE_PEDAZOS = 90;
const jug = new Map(); // id -> { rotas: Map placa -> s desde que saltó, grietas: Map placa -> n, marcas: [], vivo, cae, u }
const pedazos = [];    // en pantalla: { x, y, vx, vy, g, vg, l, t, dura, pts, color, chispa }
let antes = 0, semilla = 7;
const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
const lim = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const poco = () => rend.escalon >= 2;

export function limpiar() { jug.clear(); pedazos.length = 0; }
function de(id) { let j = jug.get(id); if (!j) { j = { rotas: new Map(), grietas: new Map(), marcas: [], pend: [], vivo: true, cae: -1, u: 0 }; jug.set(id, j); } return j; }
/** Para pruebas. */
export function estado(id) { const j = jug.get(id); return { rotas: j ? [...j.rotas.keys()] : [], marcas: j ? j.marcas.length + j.pend.length : 0, pedazos: pedazos.length }; }

/** Un tiro mío le pegó. donde: { ancla (sitio del cuerpo) | null, x, y (0..1 en su caja) }; d: a cuántos metros está. */
export function golpe(id, donde, d) { const j = de(id); if (j.pend.length < 6) j.pend.push({ donde, cerca: lim((CERCA_M + 1.5 - d) / CERCA_M) }); }

// ------------------------------------------------------------ placas
const mezcla = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
function franja(a, b, r0, r1, t0, t1) { // placa a lo largo de un hueso, con las esquinas cortadas
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, p = mezcla(a, b, t0), q = mezcla(a, b, t1), c = 0.22;
  const e = (o, r) => [o.x + nx * r, o.y + ny * r], p2 = mezcla(p, q, c), q2 = mezcla(q, p, c);
  return [e(p, r0 * 0.55), e(p2, r0), e(q2, r1), e(q, r1 * 0.55), e(q, -r1 * 0.55), e(q2, -r1), e(p2, -r0), e(p, -r0 * 0.55)];
}
/** Las placas del cuerpo como está ahora: [{ n, parte, pts, ejes }]. */
function placas(q) {
  const u = q.u, l = [], [hI, hD, cD, cI] = q.torso, P = (s, t) => { const a = mezcla(hI, cI, t), b = mezcla(hD, cD, t), m = mezcla(a, b, 0.5), w = 1 + 0.16 * (1 - t); return [m.x + (b.x - a.x) * w * s, m.y + (b.y - a.y) * w * s]; };
  l.push({ n: 'pecho', parte: 'torso', pts: [P(-0.40, -0.02), P(-0.13, 0.03), P(0, 0.09), P(0.13, 0.03), P(0.40, -0.02), P(0.50, 0.20), P(0.40, 0.44), P(0, 0.52), P(-0.40, 0.44), P(-0.50, 0.20)], ejes: [[P(0, 0.09), P(0, 0.52)], [P(-0.5, 0.2), P(-0.12, 0.30)], [P(0.5, 0.2), P(0.12, 0.30)]] });
  l.push({ n: 'faja', parte: 'torso', pts: [P(-0.40, 0.50), P(0, 0.58), P(0.40, 0.50), P(0.42, 0.72), P(0, 0.80), P(-0.42, 0.72)], ejes: [[P(0, 0.58), P(0, 0.80)]] });
  l.push({ n: 'cinto', parte: 'torso', pts: [P(-0.42, 0.78), P(0, 0.86), P(0.42, 0.78), P(0.50, 1.0), P(0.12, 1.12), P(-0.12, 1.12), P(-0.50, 1.0)], ejes: [] });
  const N = [['hombro', 0.09, 0.075, -0.06, 0.5], ['puno', 0.062, 0.05, 0.12, 0.92]], M = [['muslo', 0.105, 0.085, 0.16, 0.86], ['canilla', 0.08, 0.058, 0.10, 0.88]];
  for (const s of q.tramos) { const brazo = s.parte.startsWith('brazo'), k = (brazo ? N : M)[s.i]; if (k) l.push({ n: k[0] + s.parte.slice(-1), parte: s.parte, pts: franja(s.a, s.b, k[1] * u, k[2] * u, k[3], k[4]), ejes: [] }); }
  return l;
}
function camino(c, pts) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); }
const centro = (pts) => { let x = 0, y = 0; for (const p of pts) { x += p[0]; y += p[1]; } return [x / pts.length, y / pts.length]; };
/** Metal oscuro con el borde alumbrado de arriba y un filo del color del jugador. */
function metal(c, pts, u, color, a, golpeada) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const g = c.createLinearGradient(x0, y0, x0 + (x1 - x0) * 0.75, y1), k = golpeada ? 0.72 : 1, t = (r, v, b) => `rgb(${r * k | 0},${v * k | 0},${b * k | 0})`;
  g.addColorStop(0, t(96, 108, 117)); g.addColorStop(0.22, t(47, 56, 63)); g.addColorStop(0.62, t(22, 27, 31)); g.addColorStop(1, t(58, 67, 74));
  camino(c, pts); c.globalAlpha = a * 0.84; c.fillStyle = g; c.fill();
  c.globalAlpha = a * 0.9; c.strokeStyle = '#070a0c'; c.lineWidth = Math.max(1.2, u * 0.012); c.stroke();
  c.save(); camino(c, pts); c.clip(); c.translate(u * 0.010, u * 0.013); camino(c, pts); c.globalAlpha = a * 0.55; c.strokeStyle = '#b9c7d1'; c.lineWidth = Math.max(1, u * 0.009); c.stroke(); // canto de arriba, con luz
  c.restore();
  if (color) { c.save(); camino(c, pts); c.clip(); c.globalAlpha = a * 0.95; c.strokeStyle = color; c.lineWidth = Math.max(1.4, u * 0.013); c.stroke(); c.restore(); }
}
/** El casco: media concha de la frente para arriba. La cara queda libre. */
function casco(c, q, color, a, rota) {
  const k = q.cabeza; if (!k || rota) return; const r = k.r * 1.08, y = k.y - r * 0.16, pts = [];
  for (let i = 0; i <= 10; i++) { const t = Math.PI * (1 + i / 10); pts.push([k.x + Math.cos(t) * r * 0.98, y + Math.sin(t) * r * 1.02]); }
  pts.push([k.x + r * 0.96, k.y + r * 0.42], [k.x + r * 0.74, k.y + r * 0.36], [k.x + r * 0.70, y - r * 0.06], [k.x, y - r * 0.24], [k.x - r * 0.70, y - r * 0.06], [k.x - r * 0.74, k.y + r * 0.36], [k.x - r * 0.96, k.y + r * 0.42]);
  metal(c, pts, q.u, color, a);
  c.globalAlpha = a * 0.5; c.strokeStyle = '#0a0e11'; c.lineWidth = Math.max(1, q.u * 0.010); c.beginPath(); c.moveTo(k.x, y - r * 1.0); c.lineTo(k.x, y - r * 0.26); c.stroke();
}

// ------------------------------------------------------------ pedazos y chispas
function pedazo(x, y, ang, v, l, color, dura) {
  if (pedazos.length >= (poco() ? TOPE_PEDAZOS / 2 : TOPE_PEDAZOS)) pedazos.shift();
  const n = 3 + ((azar() * 3) | 0), pts = []; if (azar() < 0.7) color = '#8b9aa5'; // casi todos son metal; algunos traen el filo de color
  for (let i = 0; i < n; i++) { const a = (i + azar() * 0.7) / n * TAU, r = l * (0.55 + azar() * 0.6); pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.7]); }
  pedazos.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, g: azar() * TAU, vg: (azar() - 0.5) * 16, l, t: 0, dura, pts, color, chispa: false });
}
function chispa(x, y, ang, v, l) { if (pedazos.length < TOPE_PEDAZOS) pedazos.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, g: 0, vg: 0, l, t: 0, dura: 0.18 + azar() * 0.25, pts: null, color: '', chispa: true }); }
function saltar(pl, u, color, fuerza) { // la placa entera, desde su centro hacia afuera
  const [cx, cy] = centro(pl.pts), n = Math.round((poco() ? 5 : 9) * fuerza);
  for (let i = 0; i < n; i++) { const p = pl.pts[(azar() * pl.pts.length) | 0], x = cx + (p[0] - cx) * azar(), y = cy + (p[1] - cy) * azar(); pedazo(x, y, Math.atan2(y - cy, x - cx) + (azar() - 0.5), u * (0.7 + 1.5 * azar()) * fuerza, u * (0.025 + 0.045 * azar()), color, 0.55 + 0.5 * azar()); }
}
function pintarPedazos(c, dt, u) {
  if (!pedazos.length) return;
  c.save(); c.lineCap = 'round';
  for (let i = pedazos.length - 1; i >= 0; i--) {
    const p = pedazos[i]; p.t += dt; if (p.t >= p.dura) { pedazos.splice(i, 1); continue; }
    p.vy += (p.chispa ? 3 : 4.2) * u * dt; p.vx *= 1 - 1.6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.g += p.vg * dt;
    const o = 1 - p.t / p.dura;
    if (p.chispa) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = o; c.strokeStyle = '#ffd27a'; c.lineWidth = Math.max(1, p.l * 0.12); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); c.stroke(); continue; }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = Math.min(1, o * 1.6);
    c.save(); c.translate(p.x, p.y); c.rotate(p.g); camino(c, p.pts); c.fillStyle = p.g % 2 > 0.9 ? '#3a444c' : '#1a2025'; c.fill(); c.strokeStyle = p.t < 0.14 ? '#ffd58a' : p.color; c.lineWidth = Math.max(0.8, p.l * 0.10); c.stroke(); c.restore();
  }
  c.restore();
}

// ------------------------------------------------------------ marcas de los tiros
function dentro(pts, x, y) { let d = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) d = !d; } return d; }
/** Donde no hay placa (la cara, un codo, una placa que ya saltó) el tiro lo para un escudo de luz: sobre la persona no queda nada. */
function pintarEscudo(c, m, x, y, u, dt) {
  m.t += dt; const s = m.t / 0.55; if (s >= 1) { m.t = MARCA_S; return; }
  const r = u * (0.12 + 0.06 * m.cerca) * (0.75 + 0.35 * Math.sqrt(s)); c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.4, 'rgba(150,215,255,0.35)'); g.addColorStop(1, 'rgba(90,170,255,0)'); c.globalAlpha = (1 - s) * 0.9;
  const hex = (e, k) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * TAU / 6; c.lineTo(e[0] + Math.cos(a) * k, e[1] + Math.sin(a) * k); } c.closePath(); };
  hex([0, 0], r); c.fillStyle = g; c.fill(); c.strokeStyle = '#bfe6ff'; c.lineWidth = Math.max(1, u * 0.008); const k = r * 0.36;
  for (const [q, w] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]) { hex([k * 1.75 * (q + w / 2), k * 1.52 * w], k * 0.94); c.stroke(); }
  c.restore();
}
function grietas(n) { // rayos quebrados que salen del punto, con ramas: [[ [dx, dy], … ], …] en metros
  const l = [], rayo = (x, y, a, m, s0) => { const r = [[x, y]]; for (let k = 0; k < m; k++) { const s = s0 * (0.5 + azar()); x += Math.cos(a) * s; y += Math.sin(a) * s; r.push([x, y]); if (m > 2 && azar() < 0.45) rayo(x, y, a + (azar() < 0.5 ? 0.9 : -0.9), 2, s0 * 0.6); a += (azar() - 0.5) * 1.1; } l.push(r); };
  for (let i = 0; i < n; i++) rayo(0, 0, (i + azar() * 0.8) / n * TAU, 3, 0.022);
  return l;
}
function pintarMarca(c, m, x, y, u, dt) {
  m.t += dt; const s = m.t, k = 1 + 0.9 * m.cerca;
  c.save(); c.translate(x, y);
  if (s < 0.14) { // un destello corto, uno solo por tiro
    c.globalCompositeOperation = 'lighter'; const r = u * 0.17 * k * (0.5 + s / 0.14 * 0.7), g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,244,214,0.95)'); g.addColorStop(0.35, 'rgba(255,181,46,0.55)'); g.addColorStop(1, 'rgba(255,120,20,0)');
    c.globalAlpha = 1 - s / 0.14; c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over';
  }
  if (s < 0.32) { const q = s / 0.32; c.globalAlpha = (1 - q) * 0.9; c.strokeStyle = '#ffcf7a'; c.lineWidth = Math.max(1, u * 0.02 * (1 - q)); c.beginPath(); c.arc(0, 0, u * (0.05 + 0.24 * k * Math.sqrt(q)), 0, TAU); c.stroke(); }
  if (s < 0.9) for (let i = 0; i < 3; i++) { // humo del metal caliente
    const q = lim(s / 0.9), r = u * (0.03 + 0.10 * q) * k, x1 = Math.sin(i * 2.1 + m.cerca) * u * 0.05 * q, y1 = -u * (0.05 + 0.16 * i * 0.5) * q, g = c.createRadialGradient(x1, y1, 0, x1, y1, r);
    g.addColorStop(0, 'rgba(190,196,200,0.42)'); g.addColorStop(1, 'rgba(150,156,160,0)'); c.globalAlpha = (1 - q) * 0.8; c.fillStyle = g; c.beginPath(); c.arc(x1, y1, r, 0, TAU); c.fill();
  }
  const o = lim((MARCA_S - s) / 1.5), cal = lim(1 - s / 1.6), e = Math.min(1, s / 0.07) * k * u; // la abolladura sale al rojo vivo y se enfría
  c.lineJoin = 'round'; c.lineCap = 'round';
  for (const [w, col, al] of [[0.011, 'rgba(4,6,8,0.9)', 0.9], [0.0045, cal > 0.04 ? `rgb(255,${Math.round(120 + 110 * cal)},${Math.round(40 + 120 * cal)})` : '#9fb0bb', 0.9]]) {
    c.globalAlpha = al * o; c.lineWidth = Math.max(0.8, u * w); c.strokeStyle = col; c.beginPath();
    for (const r of m.rayos) r.forEach((p, i) => { if (i) c.lineTo(p[0] * e, p[1] * e); else c.moveTo(p[0] * e, p[1] * e); }); c.stroke();
  }
  { const r = u * 0.034 * k, g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, '#a9b4bb'); g.addColorStop(0.28, '#6b767e'); g.addColorStop(0.45, '#14191d'); g.addColorStop(0.62, cal > 0.04 ? `rgba(255,${Math.round(110 + 100 * cal)},40,${0.4 + 0.6 * cal})` : 'rgba(160,176,186,0.8)'); g.addColorStop(1, 'rgba(20,24,28,0)'); c.globalAlpha = o; c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); }
  c.restore();
}

/**
 * Un cuadro. f: ficha del rival; q: su cuerpo por partes (null: solo se tiene la caja); o: { b (caja), color, parte (la que
 * está en la mira), nombre: ¿ya se sabe quién es? }.
 */
export function dibujar(c, f, q, o) {
  const ahora = performance.now(), dt = Math.min(0.05, Math.max(0, (ahora - antes) / 1000)); antes = ahora;
  const j = de(f.id), b = o.b, u = q ? q.u : Math.max(20, (b.alto || b.y1 - b.y0) / 1.75); j.u = u;
  if (f.vivo && !j.vivo) { j.rotas.clear(); j.grietas.clear(); j.marcas.length = 0; j.cae = -1; } // volvió: armadura nueva
  const l = q ? placas(q) : [];
  if (!f.vivo && j.vivo) { j.cae = 0; for (const p of l) if (!j.rotas.has(p.n)) { saltar(p, u, o.color, 1.35); j.rotas.set(p.n, 0); } for (let i = 0; i < 14; i++) chispa((b.x0 + b.x1) / 2, (b.y0 * 0.6 + b.y1 * 0.4), azar() * TAU, u * (1.5 + 2 * azar()), u * 0.1); }
  j.vivo = f.vivo;
  if (j.cae >= 0) j.cae += dt;
  // tiros nuevos
  for (const g of j.pend.splice(0)) {
    const s = g.donde.ancla && q ? sitioDe(q, g.donde.ancla) : null, x = s ? s.x : b.x0 + (b.x1 - b.x0) * g.donde.x, y = s ? s.y : b.y0 + (b.y1 - b.y0) * g.donde.y;
    if (j.marcas.length >= 8) j.marcas.shift();
    const cab = !!(g.donde.ancla && g.donde.ancla.parte === 'cabeza'), en = q ? (cab ? y < q.cabeza.y - q.cabeza.r * 0.30 : l.some((p) => !j.rotas.has(p.n) && dentro(p.pts, x, y))) : false;
    j.marcas.push({ ancla: s ? g.donde.ancla : null, rx: g.donde.x, ry: g.donde.y, t: 0, cerca: g.cerca, metal: en, rayos: en ? grietas(5 + Math.round(3 * g.cerca)) : null });
    const n = Math.round((poco() ? 4 : 8) * (0.7 + 0.8 * g.cerca)); for (let i = 0; i < n; i++) chispa(x, y, azar() * TAU, u * (1 + 2.2 * azar()) * (0.8 + g.cerca * 0.6), u * 0.09);
    if (en) for (let i = 0; i < 2 + 3 * g.cerca; i++) pedazo(x, y, azar() * TAU, u * (0.6 + 1.2 * azar()), u * (0.018 + 0.02 * azar()), o.color, 0.4 + 0.4 * azar());
    // la placa de ahí: se agrieta, y de cerca o a la segunda salta
    let pl = null, d = Infinity; for (const p of l) { const [cx, cy] = centro(p.pts), e = Math.hypot(cx - x, cy - y); if (e < d) { d = e; pl = p; } }
    if (en && !cab && pl && d < u * 0.35) { const n1 = (j.grietas.get(pl.n) || 0) + (g.cerca > 0.5 ? 2 : 1); j.grietas.set(pl.n, n1); if (n1 >= 3 && !j.rotas.has(pl.n)) { saltar(pl, u, o.color, 1); j.rotas.set(pl.n, 0); } }
  }
  // placas
  if (q && f.vivo) {
    const baja = lim((60 - (f.hp == null ? 100 : f.hp)) / 45), base = c.globalAlpha;
    c.save(); c.lineJoin = 'round';
    for (const p of l) {
      const rota = j.rotas.has(p.n), mira = o.parte && o.parte === p.parte, tr = j.grietas.get(p.n) || 0;
      if (rota) { c.globalAlpha = base * 0.35; c.strokeStyle = o.color; camino(c, p.pts); c.setLineDash([u * 0.02, u * 0.05]); c.lineWidth = 1; c.stroke(); c.setLineDash([]); continue; } // hueco: por ahí ya no hay armadura
      metal(c, p.pts, u, mira ? '#ffcf4a' : o.color, base * (1 - 0.18 * baja * (0.5 + 0.5 * Math.sin(ahora / 90))), tr > 0);
      c.globalAlpha = base * 0.7; c.strokeStyle = '#0a0e11'; c.lineWidth = Math.max(1, u * 0.008); c.beginPath(); for (const [a, e] of p.ejes) { c.moveTo(a[0], a[1]); c.lineTo(e[0], e[1]); } c.stroke();
    }
    casco(c, q, o.parte === 'cabeza' ? '#ffcf4a' : o.color, base, false);
    c.restore();
  }
  // al caer, la armadura se deshace en luz que sube
  if (j.cae >= 0 && j.cae < 1.1) {
    const k = j.cae / 1.1, x0 = b.x0, w = b.x1 - b.x0, y1 = b.y1, h = b.y1 - b.y0, n = poco() ? 18 : 46;
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const r = Math.sin(i * 78.233) * 43758.5453, a = r - Math.floor(r), s = Math.sin(i * 12.9898) * 43758.5453, e = s - Math.floor(s), y = y1 - h * (a * 0.85 + k * (0.35 + e * 0.7)), x = x0 + w * (0.12 + 0.76 * e) + Math.sin(k * 6 + i) * u * 0.05; c.globalAlpha = (1 - k) * (0.35 + 0.6 * a); c.strokeStyle = i % 3 ? '#ffb85a' : o.color; c.lineWidth = u * (0.006 + 0.012 * a); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(i) * u * 0.02, y + u * (0.03 + 0.10 * a * (1 - k))); c.stroke(); }
    c.restore();
  }
  j.marcas = j.marcas.filter((m) => m.t < MARCA_S && f.vivo);
  for (const m of j.marcas) { const s = m.ancla ? (q ? sitioDe(q, m.ancla) : null) : { x: b.x0 + (b.x1 - b.x0) * m.rx, y: b.y0 + (b.y1 - b.y0) * m.ry }; if (s) (m.metal ? pintarMarca : pintarEscudo)(c, m, s.x, s.y, u, dt); else m.t += dt; }
  pintarPedazos(c, dt, u);
}
