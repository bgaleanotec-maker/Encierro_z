// Sello de victoria: la animación con la que el ganador le firma la derrota a su rival. Dura 2,6 s, se quita con un
// toque y la ven todos los de la partida. Es un aspecto: solo se ve, no da ninguna ventaja.
//
// Para agregar uno: su id al final de SELLOS (cuenta.js), su dibujo en DIBUJOS, su frase sello.<id>.frase en
// www/i18n/*.js y, si se vende, su producto en cobro-config.js (da: { sello: '<id>' }).
// El del mes no se vende ni va en DIBUJOS: se gana con las misiones y su id trae el mes y el metal (cuenta.js: esSelloMes).
// Cuidado con la luz: nada de destellos. Lo que se mueve va a menos de 2 vueltas por segundo, y con «Quitar
// animaciones» puesto en el celular sale quieto. Todo se dibuja y suena desde aquí: no descarga imágenes ni voces.
import { t, existe } from '../i18n.js';
import { selloValido, esSelloMes } from '../cuenta.js';
import { MES, METAL } from '../carrera/insignias.js';
import { salidaAmbiente } from '../audio.js';
import { vibrar } from '../settings.js';

export const DURA = 2.6; // s
/** Al que perdió le habla el ganador; el ganador lee su propia frase, si la hay. */
const tipoDe = (id) => (esSelloMes(id) ? 'mes' : id);
const fraseDe = (id0, mio) => { const id = tipoDe(id0); return t(mio && existe('sello.' + id + '.mia') ? 'sello.' + id + '.mia' : 'sello.' + id + '.frase'); };
const TAU = Math.PI * 2, AMBAR = '#ffb52e', ROJO = '#e02f24';
const suave = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const golpe = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; const k = 1 - x; return 1 - k * k * k; }; // llega rápido y frena
const azar = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ------------------------------------------------------------ los sellos. (ctx, W, H, s segundos, u lado corto)
const DIBUJOS = {
  // El de todos: los cuatro arcos de la mira se cierran como un candado.
  cerco(c, W, H, s, u) {
    const k = golpe(s / 0.55), cx = W / 2, cy = H * 0.42, r = u * (0.95 - 0.63 * k), g = 0.95 * (1 - suave((s - 0.55) / 0.3)) + 0.06;
    c.lineCap = 'butt';
    for (const [ancho, color] of [[u * 0.075, 'rgba(0,0,0,0.7)'], [u * 0.05, AMBAR]]) {
      c.lineWidth = ancho; c.strokeStyle = color;
      for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2 + (1 - k) * 2.2, m = Math.PI / 4 - g * 0.35; c.beginPath(); c.arc(cx, cy, r, a - m, a + m); c.stroke(); }
    }
    const p = suave((s - 0.6) / 0.25);
    if (p > 0) { c.globalAlpha *= p; c.strokeStyle = AMBAR; c.lineWidth = u * 0.012; c.beginPath(); c.arc(cx, cy, r + u * (0.05 + 0.10 * p), 0, TAU); c.stroke(); }
  },
  // Dos haces de alarma que barren la pantalla (menos de una vuelta por segundo).
  sirena(c, W, H, s, u) {
    const cx = W / 2, cy = H * 0.40, R = Math.hypot(W, H), a0 = s * 4.2, e = golpe(s / 0.4);
    for (const [d, color] of [[0, '224,47,36'], [Math.PI, '255,150,40']]) {
      const a = a0 + d, g = c.createRadialGradient(cx, cy, 0, cx, cy, R * 0.8);
      g.addColorStop(0, `rgba(${color},0.75)`); g.addColorStop(0.5, `rgba(${color},0.28)`); g.addColorStop(1, `rgba(${color},0)`);
      c.fillStyle = g; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a - 0.34 * e, a + 0.34 * e); c.closePath(); c.fill();
    }
    const r = u * 0.16 * e; // la lámpara
    c.fillStyle = '#15181a'; c.beginPath(); c.ellipse(cx, cy + r * 1.15, r * 1.35, r * 0.34, 0, 0, TAU); c.fill();
    const l = c.createRadialGradient(cx + Math.cos(a0) * r * 0.45, cy - r * 0.1, r * 0.05, cx, cy, r * 1.2);
    l.addColorStop(0, '#ffe2b0'); l.addColorStop(0.3, '#ff6a3a'); l.addColorStop(1, '#7a0f0c');
    c.fillStyle = l; c.beginPath(); c.moveTo(cx - r, cy + r * 1.1); c.lineTo(cx - r, cy); c.arc(cx, cy, r, Math.PI, 0); c.lineTo(cx + r, cy + r * 1.1); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = r * 0.07; for (const q of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(cx + q * r, cy - Math.sqrt(1 - q * q) * r); c.lineTo(cx + q * r, cy + r * 1.1); c.stroke(); }
  },
  // Cintas de peligro que cruzan y clausuran, y un sello estampado.
  cuarentena(c, W, H, s, u) {
    const L = Math.hypot(W, H) * 1.1, h = u * 0.13, txt = t('sello.cuarentena.cinta') + '   ▲   ';
    const cintas = [[-0.30, H * 0.16, 1, 0], [0.24, H * 0.34, -1, 0.16], [-0.13, H * 0.86, 1, 0.32]];
    for (const [a, y, dir, en] of cintas) {
      const k = golpe((s - en) / 0.45); if (k <= 0) continue;
      c.save(); c.translate(W / 2, y); c.rotate(a);
      c.beginPath(); c.rect(dir > 0 ? -L / 2 : L / 2 - L * k, -h, L * k, h * 2); c.clip();
      c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(-L / 2, -h / 2 + h * 0.12, L, h);
      c.fillStyle = '#f0b323'; c.fillRect(-L / 2, -h / 2, L, h);
      c.fillStyle = '#16181a'; c.fillRect(-L / 2, -h / 2, L, h * 0.1); c.fillRect(-L / 2, h / 2 - h * 0.1, L, h * 0.1);
      c.font = `900 ${Math.round(h * 0.56)}px system-ui, sans-serif`; c.textBaseline = 'middle'; c.textAlign = 'left';
      const w = Math.max(10, c.measureText(txt).width); for (let x = -L / 2 - w * 0.3; x < L / 2; x += w) c.fillText(txt, x, 0);
      c.restore();
    }
  },
  // Tres zarpazos que rasgan la pantalla.
  garra(c, W, H, s, u) {
    for (let i = 0; i < 3; i++) {
      const k = golpe((s - 0.08 * i) / 0.22); if (k <= 0) continue;
      const x0 = W * (0.80 - 0.02 * i) - i * u * 0.22, y0 = H * (0.06 + 0.02 * i), x1 = x0 - u * 0.42, y1 = H * 0.80, g = u * (0.045 + 0.012 * (i === 1));
      const izq = [], der = [], N = 22;
      for (let j = 0; j <= N; j++) { const q = (j / N) * k, b = Math.sin(Math.PI * Math.min(1, j / N)) * g * (0.75 + 0.5 * azar(i * 40 + j)), x = x0 + (x1 - x0) * q + Math.sin(q * 3) * u * 0.05, y = y0 + (y1 - y0) * q; izq.push([x - b, y]); der.push([x + b * 0.8, y + b * 0.25]); }
      const forma = (d) => { c.beginPath(); izq.forEach(([x, y], j) => (j ? c.lineTo(x - d, y) : c.moveTo(x - d, y))); der.reverse().forEach(([x, y]) => c.lineTo(x + d, y)); der.reverse(); c.closePath(); };
      c.fillStyle = '#7d0d0d'; forma(u * 0.014); c.fill(); c.fillStyle = '#c51d18'; forma(u * 0.004); c.fill();
      c.fillStyle = '#050505'; forma(-u * 0.008); c.fill();
      // la sangre escurre
      c.fillStyle = '#8f1110'; for (let j = 0; j < 4; j++) { const q = 0.25 + 0.2 * j; if (k < q) continue; const p = izq[Math.round(q * N)], l = u * 0.22 * suave((s - 0.35 - 0.1 * j) / 1.4) * (0.5 + azar(i * 9 + j)), a = u * 0.009; c.beginPath(); c.moveTo(p[0] - a, p[1]); c.lineTo(p[0] - a, p[1] + l); c.arc(p[0], p[1] + l, a * 1.5, Math.PI, 0, true); c.lineTo(p[0] + a, p[1]); c.closePath(); c.fill(); }
    }
  },
};

// El del mes: no se vende, se gana con las misiones (carrera/). La medalla cae, se asienta y le salen rayos.
function medalla(c, W, H, s, u, id) {
  const col = METAL[+id.slice(6)] || METAL[1], cx = W / 2, cy = H * 0.36, k = golpe(s / 0.5), r = u * 0.24 * (1 + 1.4 * (1 - k)), p = suave((s - 0.45) / 0.3);
  const hex = (q) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; c.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } c.closePath(); };
  c.save(); c.globalAlpha *= p * 0.5; c.fillStyle = col[0]; // rayos quietos, que solo crecen
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + 0.26, l = r * (1.25 + (i % 2 ? 0.55 : 0.85) * p); c.beginPath(); c.moveTo(cx + Math.cos(a - 0.05) * r * 1.12, cy + Math.sin(a - 0.05) * r * 1.12); c.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); c.lineTo(cx + Math.cos(a + 0.05) * r * 1.12, cy + Math.sin(a + 0.05) * r * 1.12); c.closePath(); c.fill(); }
  c.restore();
  const g = c.createLinearGradient(cx - r, cy - r, cx + r, cy + r); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
  c.fillStyle = 'rgba(0,0,0,0.6)'; hex(r * 1.06); c.fill(); c.fillStyle = g; hex(r); c.fill(); c.fillStyle = '#14181b'; hex(r * 0.79); c.fill();
  if (typeof Path2D === 'undefined') return;
  const e = r * 0.044; c.translate(cx - 12 * e, cy - 12 * e); c.scale(e, e); c.fillStyle = col[0]; c.fill(new Path2D(MES[+id.slice(3, 5) - 1]), 'evenodd');
}

/** Un cuadro del sello en el segundo s. o: { id, nombre, mio }. Lo usan la pantalla, la tienda y las imágenes de muestra. */
export function dibujar(ctx, W, H, s, o) {
  const id = selloValido(o.id), u = Math.min(W, H);
  const sale = 1 - suave((s - (DURA - 0.35)) / 0.35);
  ctx.save();
  ctx.globalAlpha = sale;
  ctx.fillStyle = `rgba(6,8,9,${0.78 * suave(s / 0.25)})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); (DIBUJOS[id] || medalla)(ctx, W, H, s, u, id); ctx.restore();
  // la frase entra como un sello: grande y se asienta
  const k = suave((s - 0.55) / 0.22);
  if (k > 0) {
    ctx.globalAlpha = sale * k; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const frase = fraseDe(id, o.mio).toUpperCase(), y = H * (id === 'cerco' ? 0.42 : esSelloMes(id) ? (W > H ? 0.74 : 0.62) : id === 'sirena' ? 0.62 : 0.56);
    let f = u * (id === 'cerco' ? 0.105 : 0.13); ctx.font = `900 ${Math.round(f)}px system-ui, sans-serif`;
    const max = id === 'cerco' ? u * 0.56 : W * 0.88, partes = id === 'cerco' ? frase.split(' ') : [frase];
    const w = Math.max(...partes.map((p) => ctx.measureText(p).width)) || 1; if (w > max) { f *= max / w; ctx.font = `900 ${Math.round(f)}px system-ui, sans-serif`; }
    ctx.save(); ctx.translate(W / 2, y); const e = 1 + 0.5 * (1 - k); ctx.scale(e, e); ctx.rotate(id === 'cuarentena' ? -0.06 : 0);
    partes.forEach((p, i) => { const dy = (i - (partes.length - 1) / 2) * f * 1.05; ctx.lineWidth = f * 0.2; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(p, 0, dy); ctx.fillStyle = '#fff'; ctx.fillText(p, 0, dy); });
    ctx.restore();
    const abajo = H * (id === 'cerco' ? 0.42 : esSelloMes(id) ? (W > H ? 0.74 : 0.62) : id === 'sirena' ? 0.62 : 0.56) + (id === 'cerco' ? u * 0.52 : f * 1.15);
    ctx.font = `800 ${Math.round(u * 0.055)}px system-ui, sans-serif`; ctx.lineWidth = u * 0.014; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    const linea = o.mio ? t('sello.tuyo') : t('vs.gano', { jugador: o.nombre || '' });
    ctx.strokeText(linea, W / 2, abajo, W * 0.9); ctx.fillStyle = o.mio ? '#9be36b' : AMBAR; ctx.fillText(linea, W / 2, abajo, W * 0.9);
  }
  ctx.restore();
}

// ------------------------------------------------------------ sonido (sintetizado; corto y sin voces)
function sonar(id) {
  const A = salidaAmbiente(); if (!A) return;
  const { ctx, salida, ruido } = A, t0 = ctx.currentTime + 0.02;
  const g = ctx.createGain(); g.gain.value = 0.5; g.connect(salida);
  const tono = (en, dura, tipo, f0, f1, vol) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f0, t0 + en); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + en + dura); v.gain.setValueAtTime(0.0001, t0 + en); v.gain.exponentialRampToValueAtTime(vol, t0 + en + 0.02); v.gain.exponentialRampToValueAtTime(0.0001, t0 + en + dura); o.connect(v); v.connect(g); o.start(t0 + en); o.stop(t0 + en + dura + 0.05); };
  const soplo = (en, dura, f0, f1, q, vol) => { if (!ruido) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = ruido; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t0 + en); f.frequency.exponentialRampToValueAtTime(f1, t0 + en + dura); v.gain.setValueAtTime(vol, t0 + en); v.gain.exponentialRampToValueAtTime(0.0001, t0 + en + dura); s.connect(f); f.connect(v); v.connect(g); s.start(t0 + en); s.stop(t0 + en + dura + 0.05); };
  if (id === 'sirena') for (const i of [0, 1]) { tono(i * 0.9, 0.5, 'sawtooth', 330, 620, 0.14); tono(i * 0.9 + 0.45, 0.45, 'sawtooth', 620, 330, 0.14); }
  else if (id === 'cuarentena') for (const i of [0, 1, 2]) soplo(i * 0.16, 0.35, 700, 2600, 1.2, 0.5);
  else if (id === 'garra') for (const i of [0, 1, 2]) soplo(i * 0.08, 0.28, 3200, 500, 0.8, 0.8);
  else if (esSelloMes(id)) for (const [i, f] of [523, 659, 784].entries()) tono(0.45 + i * 0.14, 0.7, 'triangle', f, f * 0.995, 0.3);
  else { soplo(0, 0.5, 400, 1800, 2, 0.3); tono(0.52, 0.5, 'triangle', 180, 60, 0.7); soplo(0.52, 0.12, 2400, 900, 2, 0.7); }
  tono(0.58, 0.9, 'sine', 95, 42, 0.8); // el golpe con el que cae la frase
}

// ------------------------------------------------------------ en pantalla
let capa = null, id0 = 0;
const quieto = () => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
/** Quita el sello (también lo hace un toque). */
export function quitar() { id0++; if (capa) { capa.remove(); capa = null; } }
/** Muestra el sello encima de todo. s: { id, nombre, mio }. */
export function mostrar(s) {
  quitar();
  const mia = ++id0, W = window.innerWidth, H = window.innerHeight, k = Math.min(1.5, window.devicePixelRatio || 1);
  capa = document.createElement('canvas');
  capa.id = 'sello'; capa.width = Math.round(W * k); capa.height = Math.round(H * k);
  Object.assign(capa.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '45' });
  capa.setAttribute('role', 'img');
  capa.setAttribute('aria-label', `${fraseDe(selloValido(s.id), s.mio)}. ${s.mio ? t('sello.tuyo') : t('vs.gano', { jugador: s.nombre || '' })}`);
  capa.addEventListener('pointerdown', (e) => { if (e.preventDefault) e.preventDefault(); quitar(); });
  const ctx = capa.getContext('2d');
  if (!ctx) { capa = null; return; }
  document.body.appendChild(capa);
  sonar(selloValido(s.id)); vibrar(s.mio ? [30, 60, 90] : [120]);
  const t0 = performance.now(), fijo = quieto();
  const cuadro = () => {
    if (mia !== id0 || !capa) return;
    const seg = (performance.now() - t0) / 1000;
    if (seg >= DURA) { quitar(); return; }
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, W, H);
    dibujar(ctx, W, H, fijo ? Math.max(1.4, seg) : seg, s);
    requestAnimationFrame(cuadro);
  };
  cuadro();
  setTimeout(() => { if (mia === id0) quitar(); }, DURA * 1000 + 400); // con la app atrás no hay cuadros: que no quede puesto
}
