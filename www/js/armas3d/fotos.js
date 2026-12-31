// Respaldo cuando no hay 3D (el celular no puede, todavía está cargando o va lento): fotos sacadas de los mismos modelos,
// en vez de los dibujos planos. Zombis: una hoja con su caminar por cada ropa. Armas: una hoja por arma, con el celular de
// pie y de lado, apuntando y varios momentos de la recarga; se acomodan en pantalla con la misma pose que usa el 3D. Se
// hacen con tools/armas3d/fotos.mjs.
import { capaZombi } from '../enemies.js';
import { capa3d } from '../gun.js';

let D = null, hoja = null, armas = false, pide = null, hojaT = null, tono = '', luzC = null, version = 1;
const hojas = {}; // por arma: { im, l: la hoja con la luz del lugar, uso }
const BASE = 'modelos/fotos/';
/** Trae las fotos una sola vez. op.leer: para las pruebas sin navegador. */
export function cargar(op = {}) {
  if (pide) return pide;
  calentar = !op.imagen && typeof fetch === 'function';
  img = async (n) => { if (op.imagen) return op.imagen(BASE + n); const i = new Image(); i.decoding = 'async'; i.src = BASE + n; await i.decode(); return i; };
  pide = (async () => {
    try {
      D = op.leer ? JSON.parse(new TextDecoder().decode(await op.leer(BASE + 'fotos.json'))) : await (await fetch(BASE + 'fotos.json')).json();
      const [z] = await Promise.all([img('zombis.avif'), traer('pistola')]); hoja = hojaT = z; armas = true; capaZombi.foto = zombi; poner();
      return true;
    } catch (e) { D = null; pide = null; return false; }
  })();
  return pide;
}
// La pistola llega con los zombis. Las otras, cuando se sacan o, si pasa un rato y no hay 3D, de a una: a quien le abre el 3D no le gastan datos.
let img = null, calentar = false, seguidas = 0; const llegan = {}, tibias = {};
function traer(id) { return llegan[id] || (llegan[id] = img(`arma-${id}.avif`).then((im) => { hojas[id] = { im, l: null, uso: 0 }; return true; }).catch(() => { setTimeout(() => { delete llegan[id]; }, 9000); return false; })); }
/** Todas las hojas que falten, de a una. En el navegador solo se bajan (quedan en la caché, unos 50 KB cada una):
 * abrir la foto pide de 6 a 10 MB, y eso se hace al sacar el arma. */
export async function completar() {
  for (const id in D && D.armas) {
    if (!calentar) await traer(id);
    else if (!hojas[id] && !tibias[id]) tibias[id] = await fetch(`${BASE}arma-${id}.avif`).then((r) => r.ok && r.arrayBuffer()).then(() => true, () => false);
  }
}
/** Pone las fotos donde falte el arma 3D. Se llama cada segundo de juego y cada vez que el 3D se apaga. */
export function poner() { if (!armas) return; if (!capa3d.dibujar) Object.assign(capa3d, arma); if (!puestas()) seguidas = 0; else if (++seguidas === 15) completar(); }
let junta = null;
/** Con el 3D encendido: el arma que todavía no ha llegado en 3D sale en foto, y no en el dibujo plano. Se llama después de prenderlo. */
export function juntar() {
  if (!armas || !capa3d.dibujar || capa3d.dibujar === junta || puestas()) return;
  const v = { ...capa3d }; let es = null, n = 0;
  const cual = (d) => { const c = v.lista(d) ? v : arma; if (c !== es) { es = c; n++; } return c; };
  junta = (c, d, e) => cual(d).dibujar(c, d, e);
  Object.assign(capa3d, { dibujar: junta, medir: (d, c) => cual(d).medir(d, c), lista: (d) => cual(d) === v || arma.lista(d), mano: (d) => cual(d).mano(d), luz: () => v.luz() + version * 1e4 + n * 1e7 }); // la luz cambia si cambia quién la pinta: así no se copia la foto vieja
}
/** Cuántas hojas de armas hay abiertas en memoria. */
export function abiertas() { return Object.keys(hojas).length; }
/** ¿El arma que se ve es una foto? */
export function puestas() { return !!armas && capa3d.dibujar === arma.dibujar; }
/** El color del lugar que está puesto, como 'r,g,b' de 0 a 1 ('' = ninguno). */
export function tinte() { return tono; }
/** Pone esa luz sobre lo que ya hay en un lienzo, sin tocar lo transparente: oscurece y deja un velo suave del color. */
export function alumbrar(g, c, w, h) {
  const m = Math.max(...c); g.globalCompositeOperation = 'source-atop';
  g.fillStyle = `rgba(0,0,0,${(1 - m).toFixed(2)})`; g.fillRect(0, 0, w, h);
  g.fillStyle = `rgba(${c.map((v) => Math.round(110 * (v / m) ** 2)).join()},0.2)`; g.fillRect(0, 0, w, h);
}
/** Color del lugar sobre las fotos (null = el de siempre). c: [r, g, b] de 0 a 1. */
export function tenir(c) {
  const k = c ? c.map((v) => Math.round(v * 20) / 20).join() : ''; if (k === tono || !D) return; tono = k; version++;
  luzC = c; for (const id in hojas) hojas[id].l = null;
  try { if (c) { hojaT = copia(hoja); alumbrar(hojaT.getContext('2d'), c, hojaT.width, hojaT.height); } else hojaT = hoja; } catch (e) { hojaT = hoja; }
}
const copia = (im) => { const l = document.createElement('canvas'); l.width = im.width; l.height = im.height; l.getContext('2d').drawImage(im, 0, 0); return l; };
let turno = 0;
/** La hoja de un arma con la luz del lugar, hecha al sacarla. Quedan dos a la vez: son las que más memoria piden. */
function hojaDe(id) {
  const h = hojas[id]; h.uso = ++turno; soltarViejas(); if (h.l || !luzC) return h.l || h.im;
  try {
    const m = Math.max(...luzC), l = copia(h.im), g = l.getContext('2d');
    // multiplicar deja el negro del metal en negro; con un velo encima el arma quedaba gris
    g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${luzC.map((v) => Math.round(255 * (0.6 * v + 0.4 * m))).join()})`; g.fillRect(0, 0, l.width, l.height);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(h.im, 0, 0); h.l = l;
    const con = Object.values(hojas).filter((q) => q.l).sort((a, b) => b.uso - a.uso); for (const q of con.slice(2)) { q.l.width = q.l.height = 1; q.l = null; }
    return l;
  } catch (e) { return h.im; }
}
/** Abiertas quedan solo las dos últimas armas en la mano; las otras se vuelven a abrir desde la caché si se sacan de nuevo. */
function soltarViejas() {
  const usadas = Object.keys(hojas).filter((k) => hojas[k].uso > 0).sort((a, b) => hojas[b].uso - hojas[a].uso);
  for (const k of usadas.slice(2)) { const q = hojas[k]; if (q.l) { q.l.width = q.l.height = 1; q.l = null; } delete hojas[k]; delete llegan[k]; }
}

// ---------------------------------------------------------------- zombis
const num = (s) => { const x = Math.sin((s + 3) * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** Dentro del cuadro del zombi (metros, pies en 0, hacia arriba es negativo). true = lo pintó. */
function zombi(ctx, e) {
  const z = D && D.zombis; if (!z || !hojaT) return false;
  const id = e.T.id, l = id === 'brute' ? z.brute : id === 'runner' ? z.runner : e.bata ? z.bata : z.walker, fila = l[(num(e.seed) * l.length) | 0], n = z.pasos;
  let c = ((Math.floor(e.fase / 6.2832 * n) % n) + n) % n; if (e.golpe > 0 || e.muerto) c = n + 1; else if (e.lunge > 0) c = n;
  const k = e.T.alto / z.alto[id]; ctx.drawImage(hojaT, c * z.w, fila * z.h, z.w, z.h, -z.cx * k, -z.arriba * k, z.wm * k, z.hm * k); return true;
}

// ---------------------------------------------------------------- armas
// Lo que se ve de un arma depende de dónde queda el ojo respecto a ella: manda la foto tomada desde más cerca de ahí y,
// recargando, en ese momento. Luego se mueve, se gira y se escala entera. Nunca se estira más de un lado que del otro:
// así se deformaba el guante hasta tapar media pantalla.
export const PUNTOS = [[0, 0, 0], [0, -0.08, 0], [0, 0, 0.14], [0.04, -0.03, 0.04]]; // mira, empuñadura, cañón y costado, en metros del arma
const PESO = [2, 1, 1, 1], R = { m: [1, 0, 0, 1, 0, 0], f: null }, SX = [0, 0, 0, 0], SY = [0, 0, 0, 0];
/** Dónde está el ojo, en el arma, y dónde caen los puntos (en focales, desde el centro de la pantalla). Lo usa también tools/armas3d/fotos.mjs. */
export function mirarArma(d) {
  const M = d.GM, P = d.GP, O = d.GO, t = [0, 1, 2].map((i) => P[i] + O[i] - (M[i * 3] * P[0] + M[i * 3 + 1] * P[1] + M[i * 3 + 2] * P[2])); // el origen del arma, visto por el jugador
  return { ojo: [0, 1, 2].map((j) => -(M[j] * t[0] + M[3 + j] * t[1] + M[6 + j] * t[2])), p: PUNTOS.map(([x, y, z]) => { const e = (i) => M[i] * x + M[i + 1] * y + M[i + 2] * z, Z = Math.max(0.05, e(6) + t[2]); return [(e(0) + t[0]) / Z, -(e(3) + t[1]) / Z]; }) };
}
function calzar(d) {
  const a = D && D.armas[d.id], l = a && hojas[d.id] && a.fotos; if (!l) return false;
  const { ojo, p } = mirarArma(d), rec = d.rec === undefined ? -1 : d.rec; let f = null, md = 1e9;
  for (const x of l) {
    let q = Math.hypot(ojo[0] - x.ojo[0], ojo[1] - x.ojo[1], (ojo[2] - x.ojo[2]) * 0.3);
    if (x.rec >= 0) q += rec < 0 ? 9 : Math.abs(rec - x.rec) * 0.4 + (!!x.pie === d.H > d.W ? 0 : 1); else if (rec > 0.12 && rec < 0.9) q += 9;
    if (q < md) { md = q; f = x; }
  }
  let sw = 0, ax = 0, ay = 0, bx = 0, by = 0, re = 0, im = 0, n = 0;
  for (let i = 0; i < 4; i++) { SX[i] = d.W / 2 + p[i][0] * d.F; SY[i] = d.H / 2 + p[i][1] * d.F; const w = f.mira ? (i ? 0 : 1) : PESO[i]; sw += w; ax += f.p[i][0] * w; ay += f.p[i][1] * w; bx += SX[i] * w; by += SY[i] * w; } // apuntando, la mira cae exacta
  ax /= sw; ay /= sw; bx /= sw; by /= sw;
  for (let i = 0; i < 4; i++) { const u = f.p[i][0] - ax, v = f.p[i][1] - ay, x = SX[i] - bx, y = SY[i] - by, w = PESO[i]; re += w * (u * x + v * y); im += w * (u * y - v * x); n += w * (u * u + v * v); }
  if (!(n > 1e-9)) return false; re /= n; im /= n;
  const m = R.m; m[0] = m[3] = re; m[1] = im; m[2] = -im; m[4] = bx - re * ax + im * ay; m[5] = by - im * ax - re * ay; R.f = f; return true;
}
const arma = {
  lista(d) { if (!D || !D.armas[d.id]) return false; if (hojas[d.id]) return true; traer(d.id); return false; }, mano: () => true, luz: () => version,
  medir(d, c) {
    if (!calzar(d)) return false; const [x, y, w, h] = R.f.r, m = R.m; c.x0 = c.y0 = 1e9; c.x1 = c.y1 = -1e9;
    for (let i = 0; i < 4; i++) { const X = x + (i & 1 ? w : 0), Y = y + (i & 2 ? h : 0), a = m[0] * X + m[2] * Y + m[4], b = m[1] * X + m[3] * Y + m[5]; c.x0 = Math.min(c.x0, a); c.x1 = Math.max(c.x1, a); c.y0 = Math.min(c.y0, b); c.y1 = Math.max(c.y1, b); }
    return true;
  },
  dibujar(ctx, d) { if (!calzar(d)) return false; const im = hojaDe(d.id), f = R.f, s = f.s, r = f.r; ctx.save(); ctx.transform(...R.m); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, s[0], s[1], s[2], s[3], r[0], r[1], r[2], r[3]); ctx.restore(); return true; },
};
