// Respaldo cuando no hay 3D (el celular no puede, todavía está cargando o va lento): fotos sacadas de los mismos modelos,
// en vez de los dibujos planos. Zombis: una hoja con su caminar por cada ropa. Armas: de cadera y apuntando; se acomodan
// en pantalla con la misma pose que usa el 3D. Se hacen con tools/armas3d/fotos.mjs.
import { capaZombi } from '../enemies.js';
import { capa3d } from '../gun.js';

let D = null, hoja = null, armas = null, pide = null, hojaT = null, armasT = null, tono = '', version = 1;
const BASE = 'modelos/fotos/';
/** Trae las fotos una sola vez. op.leer: para las pruebas sin navegador. */
export function cargar(op = {}) {
  if (pide) return pide;
  const img = async (n) => { if (op.imagen) return op.imagen(BASE + n); const i = new Image(); i.decoding = 'async'; i.src = BASE + n; await i.decode(); return i; };
  pide = (async () => {
    try {
      D = op.leer ? JSON.parse(new TextDecoder().decode(await op.leer(BASE + 'fotos.json'))) : await (await fetch(BASE + 'fotos.json')).json();
      [hoja, armas] = await Promise.all([img('zombis.avif'), img('armas.avif')]); hojaT = hoja; armasT = armas; capaZombi.foto = zombi; poner(); return true;
    } catch (e) { D = null; pide = null; return false; }
  })();
  return pide;
}
/** Pone las fotos donde falte el arma 3D. Se llama cada vez que el 3D se apaga. */
export function poner() { if (armas && !capa3d.dibujar) Object.assign(capa3d, arma); }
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
  const uno = (im) => {
    if (!c) return im; const l = document.createElement('canvas'); l.width = im.width; l.height = im.height; const g = l.getContext('2d'); g.drawImage(im, 0, 0);
    alumbrar(g, c, l.width, l.height); return l;
  };
  try { hojaT = uno(hoja); armasT = uno(armas); } catch (e) { hojaT = hoja; armasT = armas; }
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
const R = { m: [1, 0, 0, 1, 0, 0], f: null };
/** La foto que mejor calza con la pose, y la transformación que la lleva a su sitio: tres puntos del arma mandan. */
function calzar(d) {
  const l = D && D.armas[d.id]; if (!l) return false; const M = d.GM, P = d.GP, O = d.GO;
  const t = [0, 1, 2].map((i) => P[i] + O[i] - (M[i * 3] * P[0] + M[i * 3 + 1] * P[1] + M[i * 3 + 2] * P[2])); // el origen del arma, visto por el jugador
  const ojo = [0, 1, 2].map((j) => -(M[j] * t[0] + M[3 + j] * t[1] + M[6 + j] * t[2])); let f = null, md = 1e9;
  for (const x of l) { const q = Math.hypot(ojo[0] - x.ojo[0], ojo[1] - x.ojo[1], (ojo[2] - x.ojo[2]) * 0.3); if (q < md) { md = q; f = x; } }
  const pr = (x, y) => { const X = M[0] * x + M[1] * y + t[0], Y = M[3] * x + M[4] * y + t[1], Z = Math.max(0.05, M[6] * x + M[7] * y + t[2]); return [d.W / 2 + X / Z * d.F, d.H / 2 - Y / Z * d.F]; };
  const a = pr(0, 0), b = pr(0.1, 0), c = pr(0, 0.1), [A, B, C] = f.p, u1 = B[0] - A[0], v1 = B[1] - A[1], u2 = C[0] - A[0], v2 = C[1] - A[1], de = u1 * v2 - u2 * v1; if (Math.abs(de) < 1e-9) return false;
  const bx = b[0] - a[0], by = b[1] - a[1], cx = c[0] - a[0], cy = c[1] - a[1], m = R.m;
  m[0] = (bx * v2 - cx * v1) / de; m[1] = (by * v2 - cy * v1) / de; m[2] = (cx * u1 - bx * u2) / de; m[3] = (cy * u1 - by * u2) / de; m[4] = a[0] - m[0] * A[0] - m[2] * A[1]; m[5] = a[1] - m[1] * A[0] - m[3] * A[1];
  R.f = f; return true;
}
const arma = {
  lista: (d) => !!(D && D.armas[d.id]), mano: () => true, luz: () => version,
  medir(d, c) {
    if (!calzar(d)) return false; const [x, y, w, h] = R.f.r, m = R.m; c.x0 = c.y0 = 1e9; c.x1 = c.y1 = -1e9;
    for (let i = 0; i < 4; i++) { const X = x + (i & 1 ? w : 0), Y = y + (i & 2 ? h : 0), a = m[0] * X + m[2] * Y + m[4], b = m[1] * X + m[3] * Y + m[5]; c.x0 = Math.min(c.x0, a); c.x1 = Math.max(c.x1, a); c.y0 = Math.min(c.y0, b); c.y1 = Math.max(c.y1, b); }
    return true;
  },
  dibujar(ctx, d) { if (!calzar(d)) return false; const f = R.f, s = f.s, r = f.r; ctx.save(); ctx.transform(...R.m); ctx.drawImage(armasT, s[0], s[1], s[2], s[3], r[0], r[1], r[2], r[3]); ctx.restore(); return true; },
};
