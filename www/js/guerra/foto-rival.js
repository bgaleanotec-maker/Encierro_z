// El rival en el combate cuando no hay 3D (el celular no puede, todavía carga, va lento o ya no caben más figuras): fotos
// del mismo soldado, de pie, caminando, golpeado y cayendo, en vez del muñeco dibujado. Solo cambia cómo se ve: dónde
// está y dónde se le puede dar lo sigue diciendo avatares.js. Las fotos se hacen con tools/guerra/fotos-combate.mjs.
import { capaAvatar } from '../avatares.js';
import { tinte } from '../armas3d/fotos.js';

const BASE = 'modelos/fotos/', GOLPE = 0.2, CABEN = 32; // s que dura el gesto al recibir un tiro; cuadros ya coloreados que se guardan
const NOCHE = { k: 'noche', css: 'rgba(10,14,22,0.30)' }; // sin WebGL no se sabe la luz del lugar: todos son de noche
let D = null, hoja = null, marca = null, pide = null; const hechos = new Map(), B = { x: 0, y: 0, s: 0 };
/** Trae las fotos (una vez) y las deja puestas. op: { imagen(url), texto(url) } para las pruebas sin navegador. */
export function cargar(op = {}) {
  if (pide) return pide;
  const img = async (n) => { if (op.imagen) return op.imagen(BASE + n); const i = new Image(); i.decoding = 'async'; i.src = BASE + n; await i.decode(); return i; };
  pide = (async () => {
    try {
      const [d, a, b] = await Promise.all([op.texto ? op.texto(BASE + 'combate.json').then(JSON.parse) : fetch(BASE + 'combate.json').then((r) => r.json()), img('combate.avif'), img('combate-color.webp')]);
      const M = d.m, r = Math.round; Object.assign(d, { pw: r(d.pie.w * M), ph: r(d.pie.h * M), cw: r(d.cae.w * M), ch: r(d.cae.h * M) });
      D = d; hoja = a; marca = b; hechos.clear(); capaAvatar.foto = pintar; return true;
    } catch (e) { pide = null; return false; } // sin fotos sigue el dibujo de siempre
  })();
  return pide;
}

/** Un cuadro de la hoja con el color del equipo y la luz del lugar. */
function vestido(x, y, w, h, color) {
  const l = tinte() || NOCHE, k = x + ',' + y + color + l.k; let c = hechos.get(k);
  if (c) { hechos.delete(k); hechos.set(k, c); return c; } // el usado de último se queda
  if (hechos.size >= CABEN) { const v = hechos.keys().next().value; c = hechos.get(v); hechos.delete(v); } else c = document.createElement('canvas');
  c.width = w; c.height = h; const g = c.getContext('2d'), m = marca.width / hoja.width;
  g.drawImage(marca, x * m, y * m, w * m, h * m, 0, 0, w, h); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter'; g.drawImage(hoja, x, y, w, h, 0, 0, w, h);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = l.css; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  hechos.set(k, c); return c;
}
/** El lado que mejor calza con su rumbo. Cambia solo si el otro calza claramente mejor: así no parpadea entre dos. */
function lado(l, a, antes) {
  let m = 0; for (let i = 1; i < l.length; i++) if (Math.abs(l[i] - a) < Math.abs(l[m] - a)) m = i;
  return antes >= 0 && antes < l.length && Math.abs(l[antes] - a) < Math.abs(l[m] - a) + 0.1 ? antes : m;
}
/** Pinta al rival. Devuelve la boca de su rifle en pantalla (se reusa el mismo objeto), o null si no pudo. */
export function pintar(ctx, av) {
  const o = av.o3; if (!D || !o) return null;
  const e = av.fr || (av.fr = { hp: o.hp, golpe: -9, l: -1, c: -1, z: 1 }), rel = o.rel || 0, a = Math.abs(rel), u = av.u, t = o.t || 0;
  if (o.hp < e.hp && !o.muerto) e.golpe = t; e.hp = o.hp;
  if (a > 0.12 && a < 3.02) e.z = rel < 0 ? -1 : 1; // hacia dónde apunta; de frente o de espaldas se queda como venía
  let x, y, w, h, q; B.x = av.sx; B.y = av.sy - 1.43 * u; B.s = av.s || u;
  if (o.muerto) {
    if (e.c < 0) e.c = lado(D.caidas, a, -1);
    let i = 0; while (i < D.tm.length - 1 && (o.tm || 0) > (D.tm[i] + D.tm[i + 1]) / 2) i++;
    q = D.cae; w = D.cw; h = D.ch; x = i * w; y = D.lados.length * D.ph + e.c * h;
  } else {
    e.c = -1; e.l = lado(D.lados, a, e.l); const n = D.pasos, anda = Math.hypot(o.vx || 0, o.vz || 0) > 0.35, dt = t - e.golpe;
    const i = dt >= 0 && dt < GOLPE ? n + 1 : anda ? 1 + (Math.floor((((o.paso || 0) % 1) + 1) * n) % n) : 0, b = D.boca[e.l][i];
    q = D.pie; w = D.pw; h = D.ph; x = i * w; y = e.l * h; B.x += b[0] * u * e.z; B.y = av.sy + b[1] * u;
  }
  const c = vestido(x, y, w, h, o.color || '#3b82f6'), W = q.w * u, H = q.h * u;
  ctx.save(); ctx.translate(av.sx, av.sy + q.piso * u - H); ctx.scale(e.z, 1); ctx.drawImage(c, -W / 2, 0, W, H); ctx.restore();
  return B;
}
