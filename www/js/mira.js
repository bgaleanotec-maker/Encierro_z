// La mira con aumento, «el cerco»: un visor alargado que aprovecha la pantalla entera, de pie o de lado, y una
// retícula de cuatro esquinas que se cierra sobre el blanco cuando la mira está encima. Diseño propio, todo por código.
//
// Se descarga al empezar la primera partida (no frena el arranque); mientras llega, se apunta como siempre.
// Mientras se mira por el visor el arma no se dibuja: el visor es una imagen ya hecha que se copia, así que apuntar
// cuesta menos que llevar el arma en la mano.
//
// Aumento. El mundo (rivales, zombis, piso) se dibuja de nuevo a ese tamaño y siempre queda nítido. La imagen de la
// cámara se amplía de dos maneras: al principio se estira; si el celular tiene zoom de cámara y el jugador se queda
// apuntando, se le pide a la cámara y la imagen gana detalle. Donde no hay zoom queda estirada, un poco más suave.
import { cam } from './world.js';
import { settings } from './settings.js';
import * as Z from './enemies.js';
import { zoomCamara, pedirZoom } from './camera.js';
import { t } from './i18n.js';

const AMBAR = '#ffb52e', ROJO = '#ff4a36', AZUL = '#58a6ff', LETRA = '"sans-serif-condensed", "Roboto Condensed", "Arial Narrow", system-ui, sans-serif';
export const AUMENTOS = { rifle: [2, 4, 6] };      // arma -> aumentos; las demás apuntan con su propia mira
const ABRE = 0.15, CIERRA = 0.10, DESDE = 0.82;    // segundos de la compuerta; desde qué punto de subir el arma se abre
const QUIETO = 0.35, ESPERA = 0.45;                // segundos apuntando antes de pedir zoom a la cámara; lo más que se la espera al bajar

export const mira = { v: 0, abierta: false, aum: 1 };
const est = { id: '', i: 1, t: 0, baja: 0, px: 0, py: 0, golpe: 0, x: 0, y: 0, w: 0, h: 0, cierre: 0, color: AMBAR, dist: 0, nitida: 0 };
const elegido = {};                                // aumento que dejó puesto en cada arma, en esta sesión

export const tiene = (id) => !!AUMENTOS[id];
export const aumento = (id) => AUMENTOS[id][elegido[id] === undefined ? 1 : elegido[id]];
/** Siguiente aumento del arma. Devuelve el nuevo. */
export function alternar(id) { const l = AUMENTOS[id]; if (!l) return 1; elegido[id] = ((elegido[id] === undefined ? 1 : elegido[id]) + 1) % l.length; est.t = 0; return aumento(id); }
export function poner(id, x) { const i = (AUMENTOS[id] || []).indexOf(x); if (i >= 0) elegido[id] = i; }

/**
 * Cada paso. ads: 0..1 de subir el arma. quiere: el jugador está apuntando. Devuelve cuánto se amplía el mundo (1 = nada).
 */
export function actualizar(dt, id, ads, quiere) {
  if (est.id !== id) { est.id = id; mira.v = 0; }
  const sube = quiere && tiene(id) && ads > DESDE;
  if (sube) { mira.v = Math.min(1, mira.v + dt / ABRE); est.t += dt; est.baja = 0; } else if (mira.v > 0) {
    // con el zoom de la cámara puesto, la compuerta espera cerrada a que la cámara vuelva: así la imagen no salta
    est.baja += dt; est.t = 0; if (zoomCamara.puesto > 1.01 || zoomCamara.quiere > 1.01) pedirZoom(1);
    const piso = zoomCamara.puesto > 1.01 && est.baja < ESPERA ? 0.02 : 0; mira.v = Math.max(piso, mira.v - dt / CIERRA);
  }
  if (mira.v <= 0 && (zoomCamara.quiere > 1.01)) pedirZoom(1);
  mira.abierta = mira.v > 0; mira.aum = mira.abierta ? aumento(id) : 1;
  if (sube && est.t > QUIETO && zoomCamara.max > 1.2) pedirZoom(Math.min(zoomCamara.max, mira.aum));
  const n = zoomCamara.puesto > 1.05 ? 1 : 0; est.nitida += (n - est.nitida) * Math.min(1, dt * 5);
  return mira.aum;
}
/** Al salir de la partida, al pausar o al morir: compuerta cerrada y la cámara como estaba. */
export function cerrar() { mira.v = 0; mira.abierta = false; mira.aum = 1; est.t = 0; if (zoomCamara.quiere > 1.01) pedirZoom(1); }

// ---------------------------------------------------------------- la forma del visor
const f = { W: 0, H: 0, a: 0, b: 0, r: 0, cx: 0, cy: 0 };
function medir() {
  const W = cam.W, H = cam.H; if (f.W === W && f.H === H) return;
  f.W = W; f.H = H; f.cx = W / 2; f.cy = H / 2;
  if (H > W) { f.a = W * 0.455; f.b = Math.min(H * 0.285, f.a * 1.42); } else { f.b = H * 0.42; f.a = Math.min(W * 0.30, f.b * 1.5); }
  f.r = Math.min(f.a, f.b); marco = null;
}
export const lente = () => { medir(); return f; };
function capsula(c, m, dx = 0, dy = 0) { const a = f.a + m, b = f.b + m, r = Math.max(1, Math.min(a, b)); c.roundRect ? c.roundRect(f.cx + dx - a, f.cy + dy - b, a * 2, b * 2, r) : recta(c, f.cx + dx - a, f.cy + dy - b, a * 2, b * 2, r); }
function recta(c, x, y, w, h, r) { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const q = { x: 0, y: 0, nx: 0, ny: 0 };
/** Punto del borde a s píxeles del centro de un lado (abajo: lado 0; izquierda: 1; derecha: 2), metido m hacia adentro. */
function borde(lado, s, m) {
  const A = lado ? f.b : f.a, B = lado ? f.a : f.b, R = f.r, L = A - R, g = Math.sign(s) || 1, e = Math.abs(s); let u, v, nu, nv;
  if (e <= L) { u = e; v = B; nu = 0; nv = 1; } else { const k = Math.min(Math.PI / 2, (e - L) / R), resto = e - L - k * R; nu = Math.sin(k); nv = Math.cos(k); u = L + R * nu; v = B - R + R * nv - resto; }
  u = (u - nu * m) * g; v -= nv * m; nu *= g;
  if (!lado) { q.x = f.cx + u; q.y = f.cy + v; q.nx = nu; q.ny = nv; } else { const h = lado === 1 ? -1 : 1; q.x = f.cx + h * v; q.y = f.cy + u; q.nx = h * nv; q.ny = nu; }
  return q;
}

// ---------------------------------------------------------------- lo que se dibuja una vez y luego se copia
let marco = null, sombra = null, escala = 0;
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const VUELA = 26;                                   // margen para que el marco se sacuda sin mostrar el borde
export function soltar() { marco = null; sombra = null; }
/** Deja hechas las imágenes del visor mientras se saca el arma, para que la primera mirada no dé un tirón. */
export function precalentar(dpr) { medir(); preparar(dpr); }
function preparar(dpr) {
  if (marco && escala === dpr) return;
  escala = dpr; const W = f.W + VUELA * 2, H = f.H + VUELA * 2, R = f.r, esp = R * 0.19;
  // sombra del ojo dentro del lente: se mueve al revés que el marco y da profundidad
  sombra = lienzo(W * dpr / 2, H * dpr / 2); let c = sombra.getContext('2d'); c.scale(dpr / 2, dpr / 2); c.translate(VUELA, VUELA);
  for (let i = 0; i < 14; i++) { const k = i / 13; c.beginPath(); c.rect(-VUELA, -VUELA, W, H); capsula(c, -R * 0.20 * (1 - k) + 1); c.fillStyle = `rgba(2,4,4,${(0.03 + 0.115 * k * k).toFixed(3)})`; c.fill('evenodd'); }

  marco = lienzo(W * dpr, H * dpr); c = marco.getContext('2d'); c.scale(dpr, dpr); c.translate(VUELA, VUELA);
  // alrededor: el ojo pegado a la mira. No es negro del todo: algo se alcanza a ver por fuera
  c.beginPath(); c.rect(-VUELA, -VUELA, W, H); capsula(c, 0); c.fillStyle = 'rgba(7,8,9,0.90)'; c.fill('evenodd');
  // cuerpo del visor: anillo con su bisel, muescas de agarre y una junta de goma por fuera
  const anillo = (m0, m1, color) => { c.beginPath(); capsula(c, m1); capsula(c, m0); c.fillStyle = color; c.fill('evenodd'); };
  anillo(esp * 0.98, esp * 1.32, '#0b0c0d');
  let g = c.createLinearGradient(f.cx - f.a, f.cy - f.b, f.cx + f.a * 0.6, f.cy + f.b);
  g.addColorStop(0, '#5b5f63'); g.addColorStop(0.16, '#2c2f32'); g.addColorStop(0.5, '#1a1c1e'); g.addColorStop(0.82, '#24272a'); g.addColorStop(1, '#3d4144');
  anillo(esp * 0.30, esp, g);
  c.save(); c.beginPath(); capsula(c, esp * 0.99); capsula(c, esp * 0.56); c.clip('evenodd');
  const per = 4 * ((f.a - R) + (f.b - R)) + 2 * Math.PI * R, paso = 7.2, n = Math.round(per / 4 / paso);
  for (const lado of [0, 3]) for (let i = -n; i <= n; i++) { // muescas
    borde(0, (i + 0.5) * per / 4 / n, 0); const s = lado ? -1 : 1, x = lado ? 2 * f.cx - q.x : q.x, y = lado ? 2 * f.cy - q.y : q.y, nx = q.nx * s, ny = q.ny * s;
    for (const [o, col, w] of [[0, 'rgba(0,0,0,.62)', 2.6], [1.7, 'rgba(255,255,255,.10)', 0.8]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x + nx * esp * 0.62 - ny * o, y + ny * esp * 0.62 + nx * o); c.lineTo(x + nx * esp * 1.02 - ny * o, y + ny * esp * 1.02 + nx * o); c.stroke(); }
  }
  c.restore();
  const raya = (m, w, col) => { c.beginPath(); capsula(c, m); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  g = c.createLinearGradient(0, f.cy - f.b - esp, 0, f.cy + f.b + esp); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.35, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,.20)');
  raya(esp, 1.2, g); raya(esp * 0.55, 1, 'rgba(0,0,0,.8)'); raya(esp * 0.52, 0.8, 'rgba(255,255,255,.13)');
  g = c.createLinearGradient(0, f.cy - f.b, 0, f.cy + f.b); g.addColorStop(0, '#050606'); g.addColorStop(0.75, '#191b1d'); g.addColorStop(1, '#34383b'); anillo(-0.5, esp * 0.31, g);
  // el aro ámbar, abierto en cuatro esquinas: la misma figura de la retícula y de los botones
  c.save(); c.setLineDash([]); c.lineCap = 'round'; c.lineWidth = 2; c.strokeStyle = AMBAR; c.shadowColor = AMBAR; c.shadowBlur = 7 * dpr;
  const cuarto = per / 4, hueco = cuarto * 0.42;
  for (const lado of [0, 3]) for (const sg of [-1, 1]) { c.beginPath(); for (let s = cuarto / 2 - hueco / 2; s <= cuarto / 2 + hueco / 2; s += 3) { borde(0, s * sg, -esp * 0.155); const x = lado ? 2 * f.cx - q.x : q.x, y = lado ? 2 * f.cy - q.y : q.y; c.lineTo(x, y); } c.stroke(); }
  c.restore();
  // rótulo grabado
  c.font = `700 ${Math.max(8, esp * 0.30).toFixed(1)}px ${LETRA}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  if ('letterSpacing' in c) c.letterSpacing = '2px';
  c.fillStyle = 'rgba(12,13,14,.94)'; const an = c.measureText('ENCIERRO Z').width + 20, yr = H > W ? f.cy - f.b - esp * 0.98 : f.cy + f.b + esp * 0.55; c.beginPath(); recta(c, f.cx - an / 2, yr, an, esp * 0.42, 3); c.fill(); // de pie, abajo van los botones
  c.fillStyle = 'rgba(235,235,225,.62)'; c.fillText('ENCIERRO Z', f.cx + 1, yr + esp * 0.22);
  // el lente: capa antirreflejo en el borde, un brillo suave y una malla finísima que disimula la imagen estirada
  c.save(); c.beginPath(); capsula(c, 0); c.clip();
  g = c.createLinearGradient(f.cx - f.a, f.cy - f.b, f.cx + f.a * 0.35, f.cy + f.b * 0.35); g.addColorStop(0, 'rgba(190,220,255,.13)'); g.addColorStop(0.26, 'rgba(190,220,255,.035)'); g.addColorStop(0.27, 'rgba(190,220,255,0)'); c.fillStyle = g; c.fillRect(0, 0, f.W, f.H);
  c.lineWidth = R * 0.05; c.strokeStyle = 'rgba(255,150,40,.07)'; c.beginPath(); capsula(c, -R * 0.025); c.stroke(); c.lineWidth = R * 0.02; c.strokeStyle = 'rgba(70,200,255,.10)'; c.beginPath(); capsula(c, -R * 0.01); c.stroke();
  const tr = lienzo(3 * dpr, 3 * dpr), tc = tr.getContext('2d'); tc.fillStyle = 'rgba(0,0,0,.045)'; tc.fillRect(0, 0, 3 * dpr, dpr); tc.fillStyle = 'rgba(255,240,210,.014)'; tc.fillRect(0, dpr, 3 * dpr, dpr);
  const pat = c.createPattern(tr, 'repeat'); if (pat) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = pat; c.fillRect(0, 0, marco.width, marco.height); }
  c.restore();
}

// ---------------------------------------------------------------- a qué se le apunta
const b0 = { hay: false, x: 0, y: 0, w: 0, h: 0, d: 0, amigo: false, cabeza: false };
function buscar(modo, px, py) {
  b0.hay = false;
  const cabe = (hx, hy, hr, x0, y0, x1, y1, d, amigo) => {
    if (b0.hay && d >= b0.d) return; const m = 10;
    if (px < x0 - m || px > x1 + m || py < y0 - m || py > y1 + m) return;
    b0.hay = true; b0.x = (x0 + x1) / 2; b0.y = (y0 + y1) / 2; b0.w = (x1 - x0) / 2; b0.h = (y1 - y0) / 2; b0.d = d; b0.amigo = amigo; b0.cabeza = Math.hypot(px - hx, py - hy) <= hr;
  };
  for (const e of Z.enemigos) if (!e.muerto && e.vis && !e.pacifico) cabe(e.hx, e.hy, e.hr, Math.min(e.bx0, e.hx - e.hr), e.hy - e.hr * 1.1, Math.max(e.bx1, e.hx + e.hr), e.sy, e.d, false);
  if (modo && modo.blancos) modo.blancos(cabe);
  return b0;
}

// ---------------------------------------------------------------- cada cuadro
/** Recibió un tiro o disparó: el marco se sacude un poco. */
export function sacudir(k) { est.golpe = Math.min(1, est.golpe + k); }
/** w: arma en la mano; o: { dt, dpr, x, y (centro de puntería), hp, lagX, lagY, marca, muerte, modo } */
export function dibujar(ctx, w, o) {
  medir(); preparar(o.dpr);
  const v = mira.v, R = f.r, ab = v * v * (3 - 2 * v), dt = o.dt;
  est.golpe *= Math.exp(-dt * 11); est.px += (o.lagX * 260 - est.px) * Math.min(1, dt * 9); est.py += (o.lagY * 260 - est.py) * Math.min(1, dt * 9);
  const lim = (x) => Math.max(-VUELA + 2, Math.min(VUELA - 2, x)), gx = settings.temblor === false ? 0 : est.golpe * (Math.random() - 0.5) * 5, gy = settings.temblor === false ? 0 : est.golpe * 9;
  const mx = lim(est.px * 0.5 + gx), my = lim(est.py * 0.5 + gy), sx = lim(-est.px), sy = lim(-est.py + gy);
  ctx.drawImage(sombra, -VUELA + sx, -VUELA + sy, f.W + VUELA * 2, f.H + VUELA * 2);
  ctx.save(); ctx.globalAlpha = ab;

  // blanco: las esquinas se cierran sobre él
  const b = o.quieto ? (b0.hay = false, b0) : buscar(o.modo, o.x, o.y), k = 1 - Math.exp(-dt * 16), L0 = R * 0.30;
  const tw = b.hay ? Math.max(15, Math.min(f.a * 0.80, b.w + 7)) : L0, th = b.hay ? Math.max(15, Math.min(f.b * 0.72, b.h + 7)) : L0, tx = b.hay ? b.x : o.x, ty = b.hay ? Math.max(f.cy - f.b * 0.9 + th, Math.min(f.cy + f.b * 0.9 - th, b.y)) : o.y;
  if (!est.w) { est.w = est.h = R * 0.7; est.x = o.x; est.y = o.y; }
  est.w += (tw - est.w) * k; est.h += (th - est.h) * k; est.x += (tx - est.x) * (b.hay ? k : 1 - Math.exp(-dt * 30)); est.y += (ty - est.y) * (b.hay ? k : 1 - Math.exp(-dt * 30)); est.cierre += ((b.hay ? 1 : 0) - est.cierre) * k;
  const col = !b.hay ? AMBAR : b.amigo ? AZUL : ROJO, ln = Math.max(7, Math.min(est.w, est.h) * 0.42), ww = est.w, hh = est.h, X = est.x, Y = est.y;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const esquinas = () => { ctx.beginPath(); for (let i = 0; i < 4; i++) { const u = i & 1 ? 1 : -1, z = i & 2 ? 1 : -1; ctx.moveTo(X + u * ww, Y + z * (hh - ln)); ctx.lineTo(X + u * ww, Y + z * (hh - 4)); ctx.lineTo(X + u * (ww - 4), Y + z * hh); ctx.lineTo(X + u * (ww - ln), Y + z * hh); } ctx.stroke(); };
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 4.2; esquinas(); ctx.strokeStyle = col; ctx.lineWidth = 2.1; esquinas();

  // retícula: cruz fina abierta en el centro, marcas cada 5 milésimas de radián y punto
  const cx = o.x, cy = o.y, mil = cam.focal * 0.005, corta = R * 0.80, hu = Math.max(9, R * 0.075);
  ctx.beginPath(); ctx.moveTo(cx - corta, cy); ctx.lineTo(cx - hu, cy); ctx.moveTo(cx + hu, cy); ctx.lineTo(cx + corta, cy); ctx.moveTo(cx, cy + hu); ctx.lineTo(cx, cy + corta); ctx.moveTo(cx, cy - hu); ctx.lineTo(cx, cy - corta * 0.5);
  const cada = Math.max(1, Math.ceil(7 / mil)); for (let i = cada; i * mil < corta; i += cada) { const l = (i / cada) % 5 ? 3 : 6, p = i * mil; if (p < hu + 3) continue; ctx.moveTo(cx - p, cy - l); ctx.lineTo(cx - p, cy + l); ctx.moveTo(cx + p, cy - l); ctx.lineTo(cx + p, cy + l); ctx.moveTo(cx - l, cy + p); ctx.lineTo(cx + l, cy + p); }
  ctx.strokeStyle = 'rgba(255,244,220,.26)'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.strokeStyle = 'rgba(8,8,8,.88)'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.arc(cx, cy, 3.6, 0, 6.2832); ctx.fill(); ctx.fillStyle = b.hay && b.cabeza && !b.amigo ? '#fff' : col; ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, 6.2832); ctx.fill();
  if (o.marca > 0) { const m1 = hu + 2, m2 = hu + 12; ctx.strokeStyle = o.muerte ? ROJO : '#fff'; ctx.lineWidth = 3; ctx.beginPath(); for (const [u, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(cx + u * m1, cy + z * m1); ctx.lineTo(cx + u * m2, cy + z * m2); } ctx.stroke(); }

  // datos, pegados al borde del lente: balas abajo, vida a la izquierda, distancia arriba, aumento a la derecha
  const libre = o.libre, tot = libre ? 30 : w.def.cargador, hay = libre ? 30 : w.cargador, arco = Math.min(f.a * 1.25, R * 1.55), pasoB = Math.min(8, arco / tot), bajo = !libre && hay <= Math.ceil(tot * 0.25), dentro = R * 0.075, alto = Math.max(8, R * 0.072);
  for (const lleno of [0, 1]) { ctx.beginPath(); for (let i = 0; i < tot; i++) { if ((i < hay ? 1 : 0) !== lleno) continue; borde(0, (i - (tot - 1) / 2) * pasoB, dentro); ctx.moveTo(q.x + mx, q.y + my); ctx.lineTo(q.x - q.nx * alto + mx, q.y - q.ny * alto + my); } ctx.lineCap = 'butt'; ctx.lineWidth = Math.max(1.6, pasoB * 0.52); ctx.strokeStyle = lleno ? (bajo ? ROJO : AMBAR) : 'rgba(255,240,210,.20)'; ctx.stroke(); }
  const lv = R * 0.62, hp = Math.max(0, Math.min(1, o.hp / 100)); ctx.lineCap = 'round';
  for (const [s1, c1, a1] of [[lv, 'rgba(0,0,0,.45)', 5.5], [lv, 'rgba(255,240,210,.20)', 3], [-lv + 2 * lv * hp, hp < 0.3 ? ROJO : '#f2f1ec', 3]]) { ctx.beginPath(); for (let s = -lv; s <= s1; s += 5) { borde(1, -s, dentro + 2); ctx.lineTo(q.x + mx, q.y + my); } if (s1 > -lv) { ctx.strokeStyle = c1; ctx.lineWidth = a1; ctx.stroke(); } }
  const tam = Math.max(15, R * 0.125), escribe = (tx2, x, y, px, color, al) => { ctx.font = `700 ${px.toFixed(1)}px ${LETRA}`; ctx.textAlign = al || 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(tx2, x, y); ctx.fillStyle = color; ctx.fillText(tx2, x, y); };
  borde(0, tot / 2 * pasoB + tam * 0.95, dentro + alto * 0.5); escribe(libre ? '∞' : String(hay), q.x + mx, q.y + my, tam, bajo ? ROJO : '#fff3da');
  if (b.hay) { // la distancia va colgada de la esquina del cerco, del lado que tenga sitio
    const der = X + ww + tam * 3.4 < f.cx + f.a * 0.9; est.dist = b.d;
    escribe(t(b.amigo ? 'mira.aliado' : 'mira.metros', { n: b.d < 10 ? b.d.toFixed(1).replace('.', ',') : Math.round(b.d) }), X + (der ? ww + 8 : -ww - 8), Y - hh + tam * 0.45, tam, col, der ? 'left' : 'right');
  }
  ctx.restore();

  if (v < 1) compuerta(ctx, ab);
  ctx.drawImage(marco, -VUELA + mx, -VUELA + my, f.W + VUELA * 2, f.H + VUELA * 2);
}
// Dos hojas que se abren por un corte en Z.
function compuerta(ctx, k) {
  const d = (f.b + 6) * k, z = R0(), a = f.a + 8;
  ctx.save(); ctx.beginPath(); capsula(ctx, 1); ctx.clip();
  for (const s of [-1, 1]) {
    ctx.beginPath(); const y = f.cy + s * d; ctx.moveTo(f.cx - a, y - z); ctx.lineTo(f.cx - z * 0.9, y - z); ctx.lineTo(f.cx + z * 0.9, y + z); ctx.lineTo(f.cx + a, y + z); ctx.lineTo(f.cx + a, f.cy + s * (f.b + 40)); ctx.lineTo(f.cx - a, f.cy + s * (f.b + 40)); ctx.closePath();
    ctx.fillStyle = s < 0 ? '#17191b' : '#121415'; ctx.fill(); ctx.strokeStyle = AMBAR; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.restore();
}
const R0 = () => f.r * 0.16;
