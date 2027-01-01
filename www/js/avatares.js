// Otros jugadores en la arena virtual: soldados procedimentales (casco, chaleco con el color del equipo,
// fusil y etiqueta con nombre y vida). Se distinguen de los zombis por la postura erguida, el casco y el color.
// maquetar(av, a, d): a = ángulo relativo a la cámara (mismo marco que los zombis), d = distancia en metros.
// Deja en av las formas de impacto en pantalla: cabeza (hx, hy, hr) y cuerpo (bx0, by0, bx1, by1).
import { sombraPiso } from './enemies.js';
import { placas } from './cubrirse.js';
import { cam, proyectar, direccionPantalla, OJO } from './world.js';

export const ALTO = 1.8;
const tmp = { x: 0, y: 0, d: 0, s: 0 };
const tmp2 = { x: 0, y: 0, d: 0, s: 0 };
const dir = { r: 0, u: 0, d: 0 };

export function maquetar(av, a, d) {
  av.ca = a; av.d = d;
  const X = Math.sin(a) * d, Zc = Math.cos(a) * d;
  av.wx = X; av.wz = Zc;
  av.vis = false; av.on = false;
  av.prof = X * cam.fx - OJO * cam.fy + Zc * cam.fz;
  if (!proyectar(X, -OJO, Zc, tmp, 0.3)) return false;
  if (!proyectar(X, -OJO + ALTO, Zc, tmp2, 0.05)) return false;
  const u = Math.max(0.5, (tmp.y - tmp2.y) / ALTO); // píxeles por metro (vertical)
  av.sx = tmp.x; av.sy = tmp.y; av.u = u; av.s = tmp.s;
  av.hx = av.sx; av.hy = av.sy - 1.63 * u; av.hr = 0.16 * u;
  av.bx0 = av.sx - 0.27 * u; av.bx1 = av.sx + 0.27 * u;
  av.by0 = av.sy - 1.48 * u; av.by1 = av.sy;
  av.vis = true;
  av.on = av.bx1 > 0 && av.bx0 < cam.W && av.sy > 0 && av.hy - av.hr < cam.H;
  return true;
}

const PARAPETO = 1.12, ANCHO_PARAPETO = 0.62; // m: la barricada de quien se cubre (alto y media anchura)
/** ¿El punto de pantalla (px, py) da en el avatar? Devuelve 'cabeza', 'cuerpo', 'cubierta' (dio en su barricada) o ''. */
export function impacto(av, px, py) {
  if (!av.vis) return '';
  if (av.cub) return Math.abs(px - av.sx) <= ANCHO_PARAPETO * av.u && py <= av.sy && py >= av.sy - PARAPETO * av.u ? 'cubierta' : '';
  const dx = px - av.hx, dy = py - av.hy;
  if (dx * dx + dy * dy <= av.hr * av.hr) return 'cabeza';
  if (px >= av.bx0 && px <= av.bx1 && py >= av.by0 && py <= av.by1) return 'cuerpo';
  return '';
}

// Combatientes en 3D (armas3d/figuras.js), apagados si nadie los pone. cuadro(lista, escala) los pinta todos de una
// vez (cada uno con sus datos en av.o3); pintar(ctx, av) copia uno y dice si pudo; boca(av): punta del rifle en pantalla.
const PISO = { T: { ancho: 0.55 }, wx: 0, wz: 0, a: 0 };
// foto(ctx, av): lo que sale sin 3D (guerra/foto-rival.js); devuelve la boca del rifle, o null si no pudo.
// seVen: en Guerra el lugar no tapa a nadie. Cada celular tiene el lugar girado a su manera: lo que a uno le escondía medio rival, al
// otro no, y los tiros pasaban igual (a 20 m, entre la mitad y el 80 % de los rumbos quedaban tapados en Cuarentena y Hospital).
export const capaAvatar = { seVen: false, cuadro: null, pintar: null, boca: null, punto: null, apoyo: null, foto: null, n: 0 }; // n: cuántos se ven
/** Antes de dibujar los avatares de un cuadro. */
export function preparar(ctx, lista) {
  capaAvatar.n = lista.length;
  if (!capaAvatar.cuadro) return;
  try { capaAvatar.cuadro(lista, ctx.canvas ? ctx.canvas.width / cam.W : 1); } catch (err) { capaAvatar.cuadro = capaAvatar.pintar = null; }
}
// fogonazo del rival: núcleo, lenguas que cambian en cada tiro y resplandor
function fogonazo(ctx, p, n) {
  const R = 0.25 * p.s, g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R); let s = (n * 7919) % 2147483647 || 1; const az = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.addColorStop(0, 'rgba(255,214,130,0.75)'); g.addColorStop(0.35, 'rgba(255,170,70,0.28)'); g.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, 6.2832); ctx.fill();
  const giro = az() * 6.28;
  for (const [k, c] of [[1, 'rgba(255,150,50,0.5)'], [0.62, 'rgba(255,238,190,0.95)']]) {
    ctx.fillStyle = c; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = giro + i * 1.0472 + (az() - 0.5) * 0.5, l = R * k * (0.42 + 0.5 * az()), b = 0.17 + 0.08 * az(); ctx.lineTo(p.x + Math.cos(a - b) * l * 0.32, p.y + Math.sin(a - b) * l * 0.32); ctx.lineTo(p.x + Math.cos(a) * l, p.y + Math.sin(a) * l); ctx.lineTo(p.x + Math.cos(a + b) * l * 0.32, p.y + Math.sin(a + b) * l * 0.32); }
    ctx.closePath(); ctx.fill();
  }
}

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/**
 * o: { color, nombre, hp (0-100), frente (true: me mira), lado (-1/1: hacia dónde apunta el arma),
 *      golpe (acaba de confirmar un impacto), senal (texto: '' o "sin señal"),
 *      cub (0-1: agachado detrás de su barricada),
 *      rel (rumbo respecto a mirarme), vx, vz (m/s, a su derecha y hacia su frente), flash, muerto, tm (0-1 caída), inv (invulnerable), t (tiempo), enemigo, paso (0-1 animación) }
 */
export function dibujar(ctx, av, o) {
  if (!av.vis) return;
  if (!(o.cub > 0.02) || o.muerto) { figura(ctx, av, o); if (!o.muerto && o.nombre) etiqueta(ctx, av, o); return; }
  const u = av.u, w = ANCHO_PARAPETO * 2 * u, h = PARAPETO * u * o.cub;
  ctx.save(); // se agacha: baja y el piso lo tapa
  ctx.beginPath(); ctx.rect(av.sx - 3 * u, av.sy - 4 * u, 6 * u, 4 * u); ctx.clip();
  ctx.translate(0, 0.72 * u * o.cub);
  figura(ctx, av, o);
  ctx.restore();
  placas(ctx, av.sx - w / 2, av.sy - h, w, h, u / 260, 1, 1);
  if (o.nombre) etiqueta(ctx, av, o);
}
function figura(ctx, av, o) {
  const u = av.u, x = av.sx, y = av.sy;
  const color = o.color || '#3b82f6';
  ctx.save();
  let alpha = 1;
  if (o.inv) alpha = 0.45 + 0.25 * Math.sin((o.t || 0) * 18);
  if (o.muerto) alpha = capaAvatar.cuadro ? Math.max(0, 1 - Math.max(0, (o.tm || 0) - 1.7) * 1.6) : Math.max(0, 1 - Math.max(0, (o.tm || 0) - 0.6) * 2.5);
  if (alpha <= 0.01) { ctx.restore(); return; }
  ctx.globalAlpha = alpha;
  if (capaAvatar.cuadro && !o.rem) { const A = capaAvatar.apoyo ? capaAvatar.apoyo(av) : null; if (A || !o.muerto) { PISO.wx = av.wx; PISO.wz = av.wz; PISO.a = av.ca; sombraPiso(ctx, PISO, alpha, 0.85, A); ctx.globalAlpha = alpha; } }
  if (capaAvatar.pintar && capaAvatar.pintar(ctx, av)) { // la figura 3D trae su propia sombra
    const b = o.flash && !o.muerto && capaAvatar.boca ? capaAvatar.boca(av) : null; if (b) fogonazo(ctx, b, Math.round((o.t || 0) * 30) + 1);
    ctx.restore();
    return;
  }
  if (capaAvatar.foto) {
    let b = null; try { b = capaAvatar.foto(ctx, av); } catch (err) { capaAvatar.foto = null; }
    if (b) { if (o.flash && !o.muerto) fogonazo(ctx, b, Math.round((o.t || 0) * 30) + 1); ctx.restore(); return; }
  }
  // sombra
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y, 0.42 * u, 0.09 * u, 0, 0, 6.2832); ctx.fill();
  ctx.translate(x, y);
  if (o.muerto) { // cae de lado
    const k = Math.min(1, (o.tm || 0) * 2.2);
    ctx.rotate((o.lado || 1) * k * 1.45);
  }
  const lado = o.lado || 1, frente = o.frente !== false;
  const sw = Math.sin((o.paso || 0) * 6.2832) * 0.06 * u;
  const oscuro = '#20262b', tela = '#3b444b', chaleco = '#2e3a33', piel = '#c49a76';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // piernas y botas
  ctx.fillStyle = tela;
  rr(ctx, -0.2 * u, -0.86 * u, 0.17 * u, 0.82 * u + sw, 0.05 * u); ctx.fill();
  rr(ctx, 0.03 * u, -0.86 * u, 0.17 * u, 0.82 * u - sw, 0.05 * u); ctx.fill();
  ctx.fillStyle = '#121518';
  rr(ctx, -0.22 * u, -0.1 * u + sw, 0.21 * u, 0.1 * u, 0.03 * u); ctx.fill();
  rr(ctx, 0.01 * u, -0.1 * u - sw, 0.21 * u, 0.1 * u, 0.03 * u); ctx.fill();
  // cinturón
  ctx.fillStyle = oscuro; ctx.fillRect(-0.23 * u, -0.92 * u, 0.46 * u, 0.09 * u);
  // torso con chaleco
  ctx.fillStyle = tela;
  rr(ctx, -0.25 * u, -1.47 * u, 0.5 * u, 0.6 * u, 0.09 * u); ctx.fill();
  ctx.fillStyle = chaleco;
  rr(ctx, -0.21 * u, -1.42 * u, 0.42 * u, 0.5 * u, 0.06 * u); ctx.fill();
  // franja del equipo en el pecho y hombros (se ve de lejos)
  ctx.fillStyle = color;
  ctx.fillRect(-0.21 * u, -1.27 * u, 0.42 * u, 0.08 * u);
  rr(ctx, -0.3 * u, -1.47 * u, 0.12 * u, 0.1 * u, 0.03 * u); ctx.fill();
  rr(ctx, 0.18 * u, -1.47 * u, 0.12 * u, 0.1 * u, 0.03 * u); ctx.fill();
  if (frente) { // bolsillos del chaleco
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-0.17 * u, -1.12 * u, 0.13 * u, 0.12 * u);
    ctx.fillRect(0.04 * u, -1.12 * u, 0.13 * u, 0.12 * u);
  }
  // brazos y fusil cruzado
  ctx.strokeStyle = tela; ctx.lineWidth = 0.1 * u;
  ctx.beginPath();
  ctx.moveTo(-0.24 * u * lado, -1.4 * u); ctx.lineTo(-0.1 * u * lado, -1.12 * u); ctx.lineTo(0.18 * u * lado, -1.2 * u);
  ctx.moveTo(0.24 * u * lado, -1.4 * u); ctx.lineTo(0.3 * u * lado, -1.18 * u);
  ctx.stroke();
  ctx.save();
  ctx.translate(0.05 * u * lado, -1.2 * u);
  ctx.rotate(-0.28 * lado);
  ctx.fillStyle = '#15181b';
  ctx.fillRect(lado > 0 ? -0.28 * u : -0.42 * u, -0.045 * u, 0.7 * u, 0.09 * u); // cuerpo del arma
  ctx.fillRect(lado > 0 ? -0.05 * u : -0.02 * u, 0.03 * u, 0.07 * u, 0.13 * u); // cargador
  if (o.flash) {
    const mx = lado > 0 ? 0.44 * u : -0.44 * u;
    ctx.fillStyle = 'rgba(255,210,120,0.95)';
    ctx.beginPath(); ctx.arc(mx, 0, 0.09 * u, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,230,0.95)';
    ctx.beginPath(); ctx.arc(mx, 0, 0.045 * u, 0, 6.2832); ctx.fill();
  }
  ctx.restore();
  // guantes
  ctx.fillStyle = '#1a1d20';
  ctx.beginPath(); ctx.arc(0.18 * u * lado, -1.2 * u, 0.05 * u, 0, 6.2832); ctx.fill();
  // cuello y cabeza
  ctx.fillStyle = piel;
  ctx.fillRect(-0.05 * u, -1.55 * u, 0.1 * u, 0.1 * u);
  ctx.beginPath(); ctx.ellipse(0, -1.63 * u, 0.11 * u, 0.13 * u, 0, 0, 6.2832); ctx.fill();
  if (frente) { // gafas tácticas
    ctx.fillStyle = '#0f1214';
    rr(ctx, -0.1 * u, -1.67 * u, 0.2 * u, 0.06 * u, 0.025 * u); ctx.fill();
    ctx.fillStyle = 'rgba(120,200,255,0.55)';
    ctx.fillRect(-0.08 * u, -1.66 * u, 0.06 * u, 0.025 * u);
    ctx.fillRect(0.02 * u, -1.66 * u, 0.06 * u, 0.025 * u);
  }
  // casco
  ctx.fillStyle = '#3f4a43';
  ctx.beginPath(); ctx.ellipse(0, -1.7 * u, 0.15 * u, 0.12 * u, 0, Math.PI, 0); ctx.fill();
  ctx.fillRect(-0.16 * u, -1.71 * u, 0.32 * u, 0.035 * u);
  ctx.fillStyle = color; // banda del equipo en el casco
  ctx.fillRect(-0.15 * u, -1.75 * u, 0.3 * u, 0.03 * u);
  // contorno del color del equipo (se distingue en la cámara)
  ctx.globalAlpha = alpha * 0.55;
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, 0.02 * u);
  rr(ctx, -0.27 * u, -1.49 * u, 0.54 * u, 0.64 * u, 0.1 * u); ctx.stroke();
  ctx.restore();
}

export function etiqueta(ctx, av, o) {
  const x = av.sx, y = av.sy - 1.95 * av.u - 6;
  const fs = Math.round(Math.max(11, Math.min(16, 9 + av.u * 0.035)));
  ctx.save();
  ctx.font = `700 ${fs}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const nombre = o.senal ? `${o.nombre} · ${o.senal}` : o.nombre;
  const mt = ctx.measureText(nombre);
  const w = Math.max(48, ((mt && mt.width) || nombre.length * fs * 0.6) + 14), h = fs + 10;
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = o.senal ? 'rgba(120,80,0,0.75)' : 'rgba(0,0,0,0.55)';
  rr(ctx, x - w / 2, y - h, w, h, 6); ctx.fill();
  ctx.strokeStyle = o.color || '#fff'; ctx.lineWidth = 2;
  rr(ctx, x - w / 2, y - h, w, h, 6); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fillText(nombre, x, y - h / 2 - 1);
  const v = Math.max(0, Math.min(1, (o.hp == null ? 100 : o.hp) / 100));
  const g = o.golpe ? 6 : 3; // golpe confirmado: la barra se engorda un momento, para ver cuánto le queda
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(x - w / 2 + 4, y - 4, w - 8, g);
  ctx.fillStyle = v > 0.3 ? '#35c46a' : '#e23b2e'; ctx.fillRect(x - w / 2 + 4, y - 4, (w - 8) * v, g);
  ctx.restore();
}

/** Flecha en el borde de la pantalla hacia un avatar que no se ve. */
export function indicador(ctx, av, color) {
  if (av.on) return;
  const W = cam.W, H = cam.H, m = 52;
  direccionPantalla(av.wx, -0.4, av.wz, dir);
  let vx = dir.r, vy = -dir.u;
  if (dir.d < 0.3) { vx = vx >= 0 ? Math.max(1, Math.abs(vx)) : -Math.max(1, Math.abs(vx)); vy = 0.2; }
  const len = Math.hypot(vx, vy) || 1;
  vx /= len; vy /= len;
  const k = Math.min((W / 2 - m) / (Math.abs(vx) || 1e-6), (H / 2 - m) / (Math.abs(vy) || 1e-6));
  const px = W / 2 + vx * k, py = H / 2 + vy * k;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.atan2(vy, vx));
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = color || '#fff';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.2832); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(9, -6); ctx.lineTo(9, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
}
