// Efectos: partículas en el mundo (sangre estilizada, polvo, chispas) y capas de pantalla
// (marcas de impacto, pulso de baja, viñeta e indicador de dirección del daño, textos flotantes).
// Todo con pools de tamaño fijo para no crear objetos en cada cuadro.
import { proyectar, cam, OJO } from './world.js';
import { wrap } from './aim.js';
import { vaciarHapticos } from './fx-haptics.js';
import { factorParticulas } from './rendimiento.js';
import { pedirDestello, destellosFuertes } from './armas/destello.js';

// La destrucción (destruccion/index.js) llega ya empezada la partida. Mientras m sea null, valen los efectos de aquí.
export const Des = { m: null };

// ------------------------------------------------------------------ partículas del mundo
const GOTA = 0, NIEBLA = 1, POLVO = 2, CHISPA = 3, FRAG = 4, FUEGO = 5, HUMO = 6, BRASA = 7;
const MAXP = 380;
const P = [];
for (let i = 0; i < MAXP; i++) P.push({ vivo: false, k: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, vida: 1, tam: 0.03, c: 0, op: 1 });
let cursor = 0;
const tmp = { x: 0, y: 0, d: 0, s: 0 };
const tmp2 = { x: 0, y: 0, d: 0, s: 0 };

// Con calidad baja (rendimiento.js) se crean menos partículas: las que sobran van a una de descarte.
const NULA = { vivo: false, k: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, vida: 1, tam: 0, c: 0, op: 1 };
function nueva(k, x, y, z, vida, tam) {
  const f = factorParticulas();
  if (f < 1 && Math.random() > f) return NULA;
  const p = P[cursor]; cursor = (cursor + 1) % MAXP;
  p.vivo = true; p.k = k; p.x = x; p.y = y; p.z = z; p.t = 0; p.vida = vida; p.tam = tam;
  p.vx = 0; p.vy = 0; p.vz = 0; p.c = Math.random(); p.op = 1;
  return p;
}

// ------------------------------------------------------------------ ráfaga sobre el mismo blanco
// El primer tiro levanta su nube entera. Si siguen cayendo en el mismo sitio, las nubes salen más chicas y por fuera del
// contorno: cada tiro se ve y a quién se le dispara también. Antes se juntaban una docena y le borraban la cabeza.
const SEGUIDO = [0, 1, 2, 3].map(() => ({ x: 0, z: 0, c: 0, antes: 0, en: -1, n: 0 })); let ahora = 0;
/** Cuánto viene de ráfaga este impacto: 0 = suelto, 1 = seguido. n: cuántos van en este mismo instante (perdigones). */
export const seguido = { k: 0, n: 0 };
export function contarImpacto(x, z) {
  let s = SEGUIDO[0]; for (const q of SEGUIDO) { if (q.c > 0.05 && (q.x - x) ** 2 + (q.z - z) ** 2 < 0.5) { s = q; break; } if (q.c < s.c) s = q; }
  if (s.c <= 0.05 || (s.x - x) ** 2 + (s.z - z) ** 2 >= 0.5) { s.c = 0; s.en = -1; }
  s.x = x; s.z = z; if (s.en === ahora) s.n++; else { s.en = ahora; s.n = 0; s.antes = s.c; s.c += 1; }
  seguido.k = Math.max(0, Math.min(1, (s.antes - 0.3) / 1.1)); seguido.n = s.n; return seguido;
}

// Sangre al impactar (x,y,z en el mundo; nx,nz dirección del disparo). cabeza = estallido mayor.
export function sangre(x, y, z, n, nx, nz, cabeza) {
  const k = cabeza ? 1.5 : 1;
  for (let i = 0; i < n; i++) {
    const p = nueva(GOTA, x, y, z, 0.35 + Math.random() * 0.45, 0.0018 + 0.0065 * Math.random() ** 3);
    const sp = (1 + Math.random() * 2.6) * k;
    p.vx = nx * sp * 0.7 + (Math.random() - 0.5) * 2.4 * k;
    p.vz = nz * sp * 0.7 + (Math.random() - 0.5) * 2.4 * k;
    p.vy = Math.random() * 2.6 * k - 0.3;
  }
  const s = contarImpacto(x, z), q = s.k, nn = s.n > 2 ? 0 : q > 0.5 ? 1 : cabeza ? 4 : 2;
  for (let i = 0; i < nn; i++) {
    const a = Math.random() * 6.2832, lado = Math.cos(a), alto = Math.sin(a), r = 0.05 * Math.random() + q * (0.15 + 0.06 * Math.random()), v = 0.25 * Math.random() + q * 0.5;
    const p = nueva(NIEBLA, x + nz * lado * r, y + alto * r, z - nx * lado * r, (0.22 + Math.random() * 0.2) * (1 - 0.2 * q), (0.10 + Math.random() * 0.09) * k * (1 - 0.3 * q));
    p.vx = nx * 0.6 + nz * lado * v; p.vz = nz * 0.6 - nx * lado * v; p.vy = 0.2 + Math.random() * 0.3 + alto * v; p.op = 1 - 0.1 * q;
  }
}

// Impacto de una bala que no dio en nadie (en el suelo).
export function impactoSuelo(x, y, z) {
  for (let i = 0; i < 2; i++) {
    const p = nueva(POLVO, x, y + 0.02, z, 0.5 + Math.random() * 0.4, 0.12 + Math.random() * 0.1);
    p.vx = (Math.random() - 0.5) * 0.6; p.vz = (Math.random() - 0.5) * 0.6; p.vy = 0.5 + Math.random() * 0.6;
  }
  for (let i = 0; i < 4; i++) {
    const p = nueva(CHISPA, x, y + 0.01, z, 0.12 + Math.random() * 0.12, 0);
    p.vx = (Math.random() - 0.5) * 5; p.vz = (Math.random() - 0.5) * 5; p.vy = 1.5 + Math.random() * 3;
  }
  for (let i = 0; i < 3; i++) {
    const p = nueva(FRAG, x, y + 0.01, z, 0.45 + Math.random() * 0.3, 0.012 + Math.random() * 0.014);
    p.vx = (Math.random() - 0.5) * 2.4; p.vz = (Math.random() - 0.5) * 2.4; p.vy = 1.6 + Math.random() * 1.8;
  }
}

// Impacto en cartón o papel (polígono): polvo y astillas en el punto, sin chispas.
export function polvoImpacto(x, y, z) {
  for (let i = 0; i < 2; i++) {
    const p = nueva(POLVO, x, y, z, 0.35 + Math.random() * 0.3, 0.06 + Math.random() * 0.06);
    p.vx = (Math.random() - 0.5) * 0.5; p.vz = (Math.random() - 0.5) * 0.5; p.vy = 0.2 + Math.random() * 0.4;
  }
  for (let i = 0; i < 3; i++) {
    const p = nueva(FRAG, x, y, z, 0.5 + Math.random() * 0.3, 0.008 + Math.random() * 0.01);
    p.vx = (Math.random() - 0.5) * 2; p.vz = (Math.random() - 0.5) * 2; p.vy = 0.5 + Math.random() * 1.5;
  }
}

export function actualizarFx(dt) {
  ahora++; { const f = Math.exp(-dt * 4.5); for (const s of SEGUIDO) s.c *= f; }
  for (let i = 0; i < MAXP; i++) {
    const p = P[i];
    if (!p.vivo) continue;
    p.t += dt;
    if (p.t >= p.vida) { p.vivo = false; continue; }
    if (p.k === FUEGO || p.k === HUMO) {
      p.tam += dt * (p.k === FUEGO ? 2.2 : 0.9) * (1 - p.t / p.vida);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const fr = p.k === FUEGO ? 0.86 : 0.95;
      p.vx *= fr; p.vz *= fr; p.vy = p.vy * fr + (p.k === HUMO ? 0.5 : 0.8) * dt;
      continue;
    }
    if (p.k === NIEBLA || p.k === POLVO) {
      p.tam += dt * (p.k === POLVO ? 0.35 : 0.45);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vx *= 0.92; p.vy *= 0.92; p.vz *= 0.92;
      continue;
    }
    if (p.k === BRASA) { p.x += (p.vx + Math.sin(p.t * 5 + p.c * 9) * 0.25) * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy *= 1 - 0.5 * dt; continue; }
    if (p.k === CHISPA && p.tam) { const fr = 1 - 1.6 * dt; p.vx *= fr; p.vz *= fr; }
    p.vy -= 9.8 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < -OJO) { p.y = -OJO; p.vy *= -0.25; p.vx *= 0.4; p.vz *= 0.4; if (p.k === CHISPA && (!p.tam || p.t > 0.5)) p.vivo = false; }
  }
}

// sprites (degradados pre-renderizados)
let sprNiebla = null, sprPolvo = null, sprVineta = null, sprFuego = null, sprHumo = null, sprEscudo = null;
function sprite(r, g, b, a0) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const rg = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, `rgba(${r},${g},${b},${a0})`);
  rg.addColorStop(0.5, `rgba(${r},${g},${b},${a0 * 0.45})`);
  rg.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = rg; x.fillRect(0, 0, 64, 64);
  return c;
}
// Salpicadura: un centro roto, gotas que salen disparadas unidas por hilos y una bruma fina. Tres distintas.
function salpicon(semilla) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); let s = semilla; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const rg = x.createRadialGradient(64, 64, 0, 64, 64, 60); rg.addColorStop(0, 'rgba(74,6,7,0.75)'); rg.addColorStop(0.4, 'rgba(62,5,6,0.28)'); rg.addColorStop(1, 'rgba(50,4,5,0)'); x.fillStyle = rg; x.fillRect(0, 0, 128, 128);
  x.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const a = az() * 6.2832, l = 6 + 54 * az() ** 1.6, r = (0.5 + 2.6 * az() ** 3) * (1.2 - l / 70), v = 52 + az() * 46, t = 0.35 + 0.6 * az(), X = 64 + Math.cos(a) * l, Y = 64 + Math.sin(a) * l;
    x.fillStyle = x.strokeStyle = `rgba(${v | 0},${4 + az() * 6 | 0},${5 + az() * 6 | 0},${t})`; x.beginPath(); x.ellipse(X, Y, r * (1 + az() * 1.8), r, a, 0, 6.2832); x.fill();
    if (az() < 0.35) { x.lineWidth = Math.max(0.4, r * 0.5); x.beginPath(); x.moveTo(X, Y); x.lineTo(64 + Math.cos(a + 0.05) * l * 0.55, 64 + Math.sin(a + 0.05) * l * 0.55); x.stroke(); }
  }
  return c;
}
/** La memoria gráfica pudo perderse (segundo plano): se rehacen los dibujos guardados. */
export function rehacerDibujos() { sprNiebla = sprPolvo = sprVineta = sprFuego = sprHumo = sprEscudo = null; }
function sprites() {
  sprNiebla = [salpicon(11), salpicon(37), salpicon(91)];
  sprPolvo = sprite(120, 112, 98, 0.75);
  sprFuego = sprite(255, 150, 50, 1);
  sprHumo = sprite(34, 32, 30, 0.85);
  sprEscudo = document.createElement('canvas');
  sprEscudo.width = sprEscudo.height = 256;
  const xe = sprEscudo.getContext('2d');
  const re = xe.createRadialGradient(128, 128, 80, 128, 128, 182);
  re.addColorStop(0, 'rgba(120,200,255,0)'); re.addColorStop(0.7, 'rgba(120,200,255,0.18)'); re.addColorStop(1, 'rgba(150,220,255,0.55)');
  xe.fillStyle = re; xe.fillRect(0, 0, 256, 256);
  sprVineta = document.createElement('canvas');
  sprVineta.width = sprVineta.height = 256;
  const x = sprVineta.getContext('2d');
  const rg = x.createRadialGradient(128, 128, 60, 128, 128, 182);
  rg.addColorStop(0, 'rgba(160,0,0,0)'); rg.addColorStop(0.55, 'rgba(150,0,0,0.35)'); rg.addColorStop(1, 'rgba(110,0,0,0.9)');
  x.fillStyle = rg; x.fillRect(0, 0, 256, 256);
}

/** Hace ya los dibujos de sangre, humo y fuego (si no, en el primer impacto). */
export function precalentar() { if (!sprNiebla) sprites(); }

export function dibujarFx(ctx) {
  if (!sprNiebla) sprites();
  for (let i = 0; i < MAXP; i++) {
    const p = P[i];
    if (!p.vivo || p.k === CHISPA || p.k === FUEGO || p.k === BRASA) continue;
    if (!proyectar(p.x, p.y, p.z, tmp, 0.3)) continue;
    const k = 1 - p.t / p.vida;
    if (p.k === HUMO) {
      const r = Math.max(3, p.tam * tmp.s);
      ctx.globalAlpha = 0.7 * Math.min(1, k * 1.5) * Math.min(1, p.t * 6);
      ctx.drawImage(sprHumo, tmp.x - r, tmp.y - r, r * 2, r * 2);
    } else if (p.k === NIEBLA || p.k === POLVO) {
      const r = Math.max(2, p.tam * tmp.s);
      ctx.globalAlpha = (p.k === NIEBLA ? Math.min(1, k * 1.5) : 0.4 * k) * p.op;
      ctx.drawImage(p.k === NIEBLA ? sprNiebla[(p.c * 3) | 0] : sprPolvo, tmp.x - r, tmp.y - r, r * 2, r * 2);
    } else if (p.k === GOTA) {
      const r = Math.max(0.6, p.tam * tmp.s);
      ctx.globalAlpha = Math.min(1, k * 1.6);
      const col = p.c < 0.5 ? '#3f0506' : '#5e080a';
      if (proyectar(p.x - p.vx * 0.025, p.y - p.vy * 0.025, p.z - p.vz * 0.025, tmp2, 0.3)) {
        ctx.strokeStyle = col; ctx.lineWidth = r * 1.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tmp2.x, tmp2.y); ctx.lineTo(tmp.x, tmp.y); ctx.stroke();
      } else {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(tmp.x, tmp.y, r, 0, 6.2832); ctx.fill();
      }
    } else {
      const r = Math.max(1, p.tam * tmp.s);
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.fillStyle = '#2a2620';
      ctx.fillRect(tmp.x - r, tmp.y - r, r * 2, r * 2);
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < MAXP; i++) {
    const p = P[i];
    if (!p.vivo || p.k !== FUEGO) continue;
    if (!proyectar(p.x, p.y, p.z, tmp, 0.3)) continue;
    const k = 1 - p.t / p.vida;
    const r = Math.max(3, p.tam * tmp.s);
    ctx.globalAlpha = Math.min(1, k * k * 1.4);
    ctx.drawImage(sprFuego, tmp.x - r, tmp.y - r, r * 2, r * 2);
  }
  for (let i = 0; i < MAXP; i++) {
    const p = P[i];
    if (!p.vivo || (p.k !== CHISPA && p.k !== BRASA) || p.t < 0) continue;
    if (!proyectar(p.x, p.y, p.z, tmp, 0.3)) continue;
    if (p.k === BRASA) { const r = Math.max(0.8, p.tam * tmp.s), k = p.t / p.vida; ctx.globalAlpha = (1 - k) * (0.7 + 0.3 * Math.sin(p.t * 9 + p.c * 20)); ctx.fillStyle = ENFRIA[k < 0.4 ? 2 : 3]; ctx.beginPath(); ctx.arc(tmp.x, tmp.y, r, 0, 6.2832); ctx.fill(); continue; }
    if (!proyectar(p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.z - p.vz * 0.03, tmp2, 0.3)) continue;
    ctx.globalAlpha = 1 - p.t / p.vida;
    if (p.tam) { const k = p.t / p.vida; ctx.globalAlpha = Math.min(1, 1.5 * (1 - k)); ctx.strokeStyle = ENFRIA[k < 0.14 ? 0 : k < 0.4 ? 1 : k < 0.72 ? 2 : 3]; ctx.lineWidth = Math.max(0.6, Math.min(4, p.tam * (1 - 0.6 * k) * tmp.s)); } // adelgaza y se pone roja al enfriarse
    else { ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = Math.max(1, Math.min(3, 0.012 * tmp.s)); } // pegada a los ojos no se vuelve una barra
   
    ctx.beginPath(); ctx.moveTo(tmp2.x, tmp2.y); ctx.lineTo(tmp.x, tmp.y); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

export function limpiarFx() {
  for (let i = 0; i < MAXP; i++) P[i].vivo = false;
  for (const s of SEGUIDO) s.c = 0;
  for (let i = 0; i < MAXT; i++) T[i].vivo = false;
  for (let i = 0; i < MAXD; i++) DIR[i].t = 9;
  marca.t = 9; pulso = 0; destello = 0; sangrado = 0; escudo = 0;
  for (let i = 0; i < MAXQ; i++) Q[i].t = 99;
  for (let i = 0; i < MAXG; i++) GOT[i].vivo = false;
}

// ------------------------------------------------------------------ explosión (granadas)
// Bola de fuego, humo, escombros y chispas en (x, y, z). k: 1 = granada normal.
export function explosion(x, y, z, k) {
  if (Des.m && Des.m.explosion(x, y, z, k)) return;
  const f = k || 1;
  for (let i = 0; i < 14 * f; i++) {
    const p = nueva(FUEGO, x + (Math.random() - 0.5) * 0.4, y + 0.15 + Math.random() * 0.3, z + (Math.random() - 0.5) * 0.4, 0.28 + Math.random() * 0.3, 0.25 + Math.random() * 0.3);
    const a = Math.random() * 6.2832, sp = 1.5 + Math.random() * 4;
    p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.vy = 0.8 + Math.random() * 3;
  }
  for (let i = 0; i < 10 * f; i++) {
    const p = nueva(HUMO, x + (Math.random() - 0.5) * 0.8, y + 0.3 + Math.random() * 0.5, z + (Math.random() - 0.5) * 0.8, 1.6 + Math.random() * 1.4, 0.35 + Math.random() * 0.35);
    const a = Math.random() * 6.2832, sp = 0.4 + Math.random() * 1.6;
    p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.vy = 0.4 + Math.random() * 1.2;
  }
  for (let i = 0; i < 26 * f; i++) {
    const p = nueva(FRAG, x, y + 0.05, z, 0.7 + Math.random() * 0.7, 0.015 + Math.random() * 0.03);
    const a = Math.random() * 6.2832, sp = 2 + Math.random() * 7;
    p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.vy = 2 + Math.random() * 6;
  }
  for (let i = 0; i < 30 * f; i++) {
    const p = nueva(CHISPA, x, y + 0.1, z, 0.25 + Math.random() * 0.35, 0);
    const a = Math.random() * 6.2832, sp = 4 + Math.random() * 9;
    p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.vy = 1 + Math.random() * 7;
  }
  quemadura(x, z);
}

// Chispas sueltas. limpias: las de una bala, sin el humo oscuro de la bengala (se junta encima de a quién se le dispara).
export function chispas(x, y, z, n, limpias) {
  for (let i = 0; i < n; i++) {
    const p = nueva(CHISPA, x, y + 0.05, z, 0.2 + Math.random() * 0.3, 0);
    p.vx = (Math.random() - 0.5) * 2.4; p.vz = (Math.random() - 0.5) * 2.4; p.vy = 1 + Math.random() * 2.5;
  }
  if (!limpias && Math.random() < 0.35) {
    const p = nueva(HUMO, x, y + 0.2, z, 1.4 + Math.random(), 0.12 + Math.random() * 0.1);
    p.vx = (Math.random() - 0.5) * 0.3; p.vz = (Math.random() - 0.5) * 0.3; p.vy = 0.5 + Math.random() * 0.4;
  }
}

/** Esquirlas encendidas de una explosión: unas gruesas y lentas, muchas finas y rápidas. brasas: las que se quedan flotando. */
export function esquirlas(x, y, z, n, brasas) {
  for (let i = 0; i < n; i++) {
    const g = Math.random() ** 3, p = nueva(CHISPA, x, y, z, 0.3 + Math.random() * 0.55 + g * 0.5, 0.004 + 0.015 * g), a = Math.random() * 6.2832, v = (3 + Math.random() * 8.5) * (1 - 0.4 * g);
    p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = 0.8 + Math.random() * 6;
  }
  for (let i = 0; i < brasas; i++) {
    const p = nueva(BRASA, x + (Math.random() - 0.5) * 1.4, y + Math.random() * 0.9, z + (Math.random() - 0.5) * 1.4, 1.1 + Math.random() * 1.7, 0.006 + 0.008 * Math.random());
    p.t = -0.25 - Math.random() * 0.3; p.vx = (Math.random() - 0.5) * 1.1; p.vz = (Math.random() - 0.5) * 1.1; p.vy = 0.5 + Math.random() * 1.1;
  }
}
// Color de una chispa al enfriarse: blanco, amarillo, naranja, rojo.
const ENFRIA = ['#fff3d2', '#ffd07a', '#ff9434', '#d8481a'];
/** Tiro en el chaleco o el casco de una persona mientras llegan las imágenes de destruccion/: polvo gris. Nunca sangre. */
export function polvoChaleco(x, y, z, nx, nz, cabeza) {
  const s = contarImpacto(x, z), q = s.k;
  for (let i = s.n > 2 ? 9 : q > 0.5 ? 2 : 0; i < 3; i++) {
    const lado = i & 1 ? 1 : -1, r = q * (0.16 + 0.10 * Math.random()), e = Math.random() < 0.5 ? lado : -lado;
    const p = nueva(POLVO, x + nz * e * r, y, z - nx * e * r, 0.35 + Math.random() * 0.3, 0.06 + Math.random() * 0.06);
    p.vx = -nx * 0.5 + nz * e * q * 0.8 + (Math.random() - 0.5) * 0.9 * (1 - q); p.vz = -nz * 0.5 - nx * e * q * 0.8 + (Math.random() - 0.5) * 0.9 * (1 - q); p.vy = 0.3 + Math.random() * 0.5;
  }
  if (cabeza) chispas(x, y, z, 5, true);
}

// Marcas de quemado en el piso (se dibujan antes que los zombis).
const MAXQ = 5;
const Q = [];
for (let i = 0; i < MAXQ; i++) Q.push({ x: 0, z: 0, t: 99, r: 1 });
let qc = 0;
export function quemadura(x, z) {
  const q = Q[qc]; qc = (qc + 1) % MAXQ;
  q.x = x; q.z = z; q.t = 0; q.r = 0.9 + Math.random() * 0.3;
}
export function dibujarSuelo(ctx, dt) {
  for (let i = 0; i < MAXQ; i++) {
    const q = Q[i];
    if (q.t > 12) continue;
    q.t += dt;
    const a = Math.min(1, (12 - q.t) / 3) * 0.6;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#0d0a08';
    ctx.beginPath();
    let n = 0;
    for (let j = 0; j < 14; j++) {
      const ang = (j / 14) * 6.2832;
      const rr = q.r * (0.8 + 0.25 * Math.sin(j * 2.7 + i));
      if (!proyectar(q.x + Math.cos(ang) * rr, -OJO, q.z + Math.sin(ang) * rr, tmp, 0.3)) continue;
      if (n++ === 0) ctx.moveTo(tmp.x, tmp.y); else ctx.lineTo(tmp.x, tmp.y);
    }
    if (n > 2) { ctx.closePath(); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ capas de pantalla del combate
/** La última explosión (marco del jugador) y cuándo fue: armas3d/luz.js alumbra con ella a las figuras cuando no hay lugar 3D. */
export const estallo = { x: 0, y: 0, z: 0, k: 0, en: -1e9 };
let destello = 0, sangrado = 0, escudo = 0;
/** Destello de explosión en pantalla (0..1). Devuelve si fue uno grande: lo demás que alumbre la explosión sigue el mismo límite. */
export function destelloPantalla(v, cabe) { // cabe: el permiso, si quien llama ya lo pidió
  // entra en el límite de 3 destellos por segundo; sin destellos fuertes, solo un velo leve
  const fuerte = (cabe === undefined ? pedirDestello() : cabe) && destellosFuertes();
  destello = Math.min(1, Math.max(destello, fuerte ? v : v * 0.12)); return fuerte;
}
/** Intensidad del goteo de sangrado en los bordes (0 = nada). Llamar cada cuadro. */
export function ponerSangrado(v) { sangrado = v; }
/** Brillo del escudo al reaparecer (0..1). Llamar cada cuadro. */
export function ponerEscudo(v) { escudo = v; }

// Gotas que bajan por los bordes de la pantalla mientras se sangra.
const MAXG = 12;
const GOT = [];
for (let i = 0; i < MAXG; i++) GOT.push({ vivo: false, x: 0, y: 0, v: 0, l: 0, w: 0 });
let gotaT = 0, sangradoVis = 0;
function dibujarSangrado(ctx, dt) {
  const W = cam.W, H = cam.H;
  // visibilidad suavizada: al vendarse, las gotas se desvanecen en ~1 s
  sangradoVis += ((sangrado > 0.01 ? 1 : 0) - sangradoVis) * Math.min(1, dt * (sangrado > 0.01 ? 4 : 1.5));
  if (sangrado > 0.01) {
    gotaT -= dt;
    if (gotaT <= 0) {
      gotaT = 0.35 + Math.random() * 0.5;
      for (let i = 0; i < MAXG; i++) {
        const g = GOT[i];
        if (g.vivo) continue;
        g.vivo = true;
        const lado = Math.random();
        g.x = lado < 0.4 ? Math.random() * W * 0.12 : lado < 0.8 ? W - Math.random() * W * 0.12 : Math.random() * W;
        g.y = -10; g.v = H * (0.05 + Math.random() * 0.08); g.l = 0; g.w = 2.5 + Math.random() * 3.5;
        break;
      }
    }
    // bordes rojos que laten
    if (!sprVineta) sprites();
    ctx.globalAlpha = sangrado * (0.28 + 0.12 * Math.sin(performance.now() / 260));
    ctx.drawImage(sprVineta, 0, 0, W, H);
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < MAXG; i++) {
    const g = GOT[i];
    if (!g.vivo) continue;
    g.l = Math.min(H * 0.22, g.l + g.v * dt * 0.8);
    g.y += g.v * dt;
    if (g.y > H * 0.5 || sangradoVis < 0.02) { g.vivo = false; continue; }
    const a = Math.max(0, 1 - g.y / (H * 0.5)) * sangradoVis;
    ctx.globalAlpha = a * 0.85;
    ctx.strokeStyle = '#6e050a'; ctx.lineWidth = g.w;
    ctx.beginPath(); ctx.moveTo(g.x, Math.max(0, g.y - g.l)); ctx.lineTo(g.x, g.y); ctx.stroke();
    ctx.fillStyle = '#8c0b12';
    ctx.beginPath(); ctx.arc(g.x, g.y, g.w * 0.95, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function dibujarCapasCombate(ctx, dt) {
  const W = cam.W, H = cam.H;
  if (escudo > 0.01) {
    if (!sprEscudo) sprites();
    ctx.globalAlpha = escudo * (0.55 + 0.25 * Math.sin(performance.now() / 120));
    ctx.drawImage(sprEscudo, 0, 0, W, H);
  }
  dibujarSangrado(ctx, dt);
  if (destello > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, destello);
    ctx.fillStyle = 'rgb(255,200,140)';
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    destello = Math.max(0, destello - dt * 2.6);
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ capas de pantalla
// Marca de impacto en la mira: cabeza = dorado; baja = rojo con anillo que se expande.
const marca = { t: 9, cabeza: false, murio: false };
export function marcaImpacto(cabeza, murio) {
  // una baja o un tiro a la cabeza no se pisan con un impacto normal del mismo disparo
  if (marca.t < 0.03 && (marca.murio || marca.cabeza) && !murio && !cabeza) return;
  marca.t = 0; marca.cabeza = cabeza; marca.murio = murio;
}

// Daño recibido desde una dirección del mundo (yaw del atacante) y viñeta roja.
const MAXD = 4;
const DIR = [];
for (let i = 0; i < MAXD; i++) DIR.push({ yaw: 0, t: 9, f: 1 });
let dc = 0, pulso = 0;
export function danoDesde(yawMundo, fuerza) {
  const d = DIR[dc]; dc = (dc + 1) % MAXD;
  d.yaw = yawMundo; d.t = 0; d.f = fuerza || 1;
  pulsoDano(0.8 * (fuerza || 1));
}
/** Un tiro que pasó cerca sin dar: arco ámbar en la misma rueda del daño, sin enrojecer la pantalla. */
export function disparoDesde(yaw) {
  for (let i = 0; i < MAXD; i++) if (DIR[i].t < 0.6 && Math.abs(wrap(DIR[i].yaw - yaw)) < 0.3) return; // ya hay una marca hacia allá
  const d = DIR[dc]; dc = (dc + 1) % MAXD;
  d.yaw = yaw; d.t = 0.4; d.f = 0;
}
/** Para pruebas: marcas de dirección a la vista (f = 0: pasó cerca). */
export function _marcas() { return DIR.filter((d) => d.t < 1.3).map((d) => ({ yaw: d.yaw, f: d.f })); }
export function pulsoDano(v) { pulso = Math.min(1, Math.max(pulso, v)); }

// Textos flotantes "+150"
const MAXT = 10;
const T = [];
for (let i = 0; i < MAXT; i++) T.push({ vivo: false, x: 0, y: 0, t: 0, txt: '', color: '#fff', vx: 0 });
let tc = 0;

export function textoFlotante(x, y, txt, color) {
  const t = T[tc]; tc = (tc + 1) % MAXT;
  t.vivo = true; t.x = x; t.y = y; t.t = 0; t.txt = txt; t.color = color || '#fff'; t.vx = (Math.random() - 0.5) * 40;
}

function trazarX(ctx, cx, cy, a1, a2) {
  ctx.beginPath();
  ctx.moveTo(cx - a1, cy - a1); ctx.lineTo(cx - a2, cy - a2);
  ctx.moveTo(cx + a1, cy - a1); ctx.lineTo(cx + a2, cy - a2);
  ctx.moveTo(cx - a1, cy + a1); ctx.lineTo(cx - a2, cy + a2);
  ctx.moveTo(cx + a1, cy + a1); ctx.lineTo(cx + a2, cy + a2);
  ctx.stroke();
}

function dibujarMarca(ctx, dt, escala) {
  if (marca.t > 0.5) return;
  marca.t += dt;
  const k = marca.t;
  const cx = cam.W / 2, cy = cam.H / 2;
  const color = marca.cabeza ? '255,207,74' : marca.murio ? '255,59,48' : '255,255,255';
  const vida = marca.murio ? 0.32 : 0.18;
  if (k < vida) {
    const s = (1 + (1 - k / vida) * 0.5) * escala;
    const a1 = 8 * s, a2 = (marca.cabeza ? 20 : 16) * s;
    ctx.globalAlpha = 1 - k / vida;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4.5 * escala;
    trazarX(ctx, cx, cy, a1, a2);
    ctx.strokeStyle = `rgb(${color})`; ctx.lineWidth = 2.5 * escala;
    trazarX(ctx, cx, cy, a1, a2);
  }
  if (marca.murio || marca.cabeza) {
    const q = Math.min(1, k / 0.35);
    ctx.globalAlpha = (1 - q) * 0.9;
    ctx.strokeStyle = `rgb(${color})`;
    ctx.lineWidth = (3 - q * 2) * escala;
    ctx.beginPath(); ctx.arc(cx, cy, (14 + q * 34) * escala, 0, 6.2832); ctx.stroke();
    if (marca.cabeza) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.2832 + 0.39;
        const r0 = (22 + q * 30) * escala, r1 = r0 + 9 * escala * (1 - q);
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      }
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function dibujarDano(ctx, dt) {
  const W = cam.W, H = cam.H;
  if (pulso > 0.01) {
    if (!sprVineta) sprites();
    ctx.globalAlpha = Math.min(1, pulso);
    ctx.drawImage(sprVineta, 0, 0, W, H);
    ctx.globalAlpha = 1;
    pulso = Math.max(0, pulso - dt * 1.8);
  }
  const R = Math.min(W, H) * 0.3;
  for (let i = 0; i < MAXD; i++) {
    const d = DIR[i];
    if (d.t > 1.3) continue;
    d.t += dt;
    const k = 1 - d.t / 1.3;
    const ang = wrap(d.yaw - cam.yaw) - Math.PI / 2;
    ctx.globalAlpha = Math.min(1, k * 1.6) * 0.85;
    ctx.lineCap = 'butt';
    if (d.f === 0) { // pasó cerca (disparoDesde)
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, R, ang - 0.17, ang + 0.17); ctx.stroke();
      ctx.strokeStyle = '#ffc861'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, R, ang - 0.15, ang + 0.15); ctx.stroke();
      continue;
    }
    ctx.strokeStyle = 'rgba(120,0,0,0.6)'; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, R, ang - 0.28, ang + 0.28); ctx.stroke();
    ctx.strokeStyle = '#ff2a22'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, R, ang - 0.24, ang + 0.24); ctx.stroke();
    const px = W / 2 + Math.cos(ang) * (R + 14), py = H / 2 + Math.sin(ang) * (R + 14);
    ctx.fillStyle = '#ff2a22';
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(ang) * 12, py + Math.sin(ang) * 12);
    ctx.lineTo(px + Math.cos(ang + 1.57) * 9, py + Math.sin(ang + 1.57) * 9);
    ctx.lineTo(px - Math.cos(ang + 1.57) * 9, py - Math.sin(ang + 1.57) * 9);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Dibuja textos y capas de pantalla (al final del cuadro, encima de todo) y manda la vibración del cuadro.
export function dibujarTextos(ctx, dt, escala) {
  dibujarCapasCombate(ctx, dt);
  dibujarDano(ctx, dt);
  dibujarMarca(ctx, dt, escala);
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  for (let i = 0; i < MAXT; i++) {
    const t = T[i];
    if (!t.vivo) continue;
    t.t += dt;
    if (t.t > 1.0) { t.vivo = false; continue; }
    const pop = t.t < 0.12 ? 0.6 + (t.t / 0.12) * 0.6 : 1.2 - Math.min(0.2, (t.t - 0.12) * 1.2);
    const y = t.y - (t.t * 70 - t.t * t.t * 20) * escala;
    const x = t.x + t.vx * t.t * escala;
    ctx.font = `800 ${Math.round(24 * escala * pop)}px system-ui, sans-serif`;
    ctx.globalAlpha = t.t < 0.7 ? 1 : 1 - (t.t - 0.7) / 0.3;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 4 * escala;
    ctx.strokeText(t.txt, x, y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.txt, x, y);
  }
  ctx.globalAlpha = 1;
  vaciarHapticos();
}
