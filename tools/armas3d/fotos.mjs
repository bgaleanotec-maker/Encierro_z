// Fotos de respaldo sacadas de los modelos 3D del juego. Con xvfb-run, desde la raíz del repo:
//   node tools/armas3d/fotos.mjs <x.js con gl instalado> <carpeta de @napi-rs/canvas> <salida>
// Con SOLO=armas no rehace los zombis. Deja zombis.png, arma-<arma>.png y fotos.json; se pasan a AVIF con tools/figuras/fotos.py.
import { createRequire } from 'node:module'; import fs from 'node:fs';
const [, , GL, NAPI, SAL] = process.argv, R = new URL('../..', import.meta.url).pathname.replace(/\/$/, ''), { createCanvas } = createRequire(import.meta.url)(NAPI);
const { instalar } = await import(R + '/tests/juego/dom.mjs'), W = 390, H = 844;
const oyen = []; instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, mano: 'der' }) } });
globalThis.devicePixelRatio = 1; { const a = globalThis.addEventListener; globalThis.addEventListener = (t, f, ...r) => { if (t === 'resize') oyen.push(f); return a && a(t, f, ...r); }; } globalThis.__lienzoReal = true;
const { lienzoGL } = await import(R + '/tools/armas3d/webgl-node.mjs'), g = await lienzoGL(GL, NAPI);
await import(R + '/www/js/main.js'); (await import(R + '/www/js/camera.js')).camara.error = 'x'; const { G, Z, paso } = globalThis.__juego, esp = (n) => new Promise((r) => setTimeout(r, n));
const { capa3d } = await import(R + '/www/js/gun.js'), { capaZombi, TIPOS } = await import(R + '/www/js/enemies.js'), { cam } = await import(R + '/www/js/world.js');
const V = await import(R + '/www/js/armas3d/visor.js'), Fi = await import(R + '/www/js/armas3d/figuras.js'), Bg = await import(R + '/www/js/bg.js');
await V.preparar({ ...g, leer: g.leer(R + '/www'), pixeles: 4e6, ligera: false }); const D = { zombis: null, armas: {} };
document.getElementById('btnSolo').click(); for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await esp(30);
G.porGenerar = 0; G.oleadaActiva = false; Z.limpiar();

// ---- armas: se atrapa la pose que manda el juego y se pinta más grande que la pantalla, hasta donde el retroceso la pueda correr
// De pie, de lado, apuntando y en varios momentos de la recarga. [nombre, de pie, caja en focales (x0 y0 x1 y1), píxeles por focal]
const { mirarArma } = await import(R + '/www/js/armas3d/fotos.js'), { capaTiro } = await import(R + '/www/js/gun.js'), Des = await import(R + '/www/js/destruccion/index.js'), Arte = await import(R + '/www/js/destruccion/arte.js'), { loadImage } = createRequire(import.meta.url)(NAPI);
for (const h of ['efectos', 'cosas', 'fuego']) Arte.poner(h, await loadImage(`${R}/www/modelos/destruccion/${h}.webp`)); Des.enganchar(); if (!capaTiro.m.listo()) throw new Error('sin la recarga de cerca'); // acerca el arma al recargar
const REC = { pistola: [0.17, 0.33, 0.5, 0.75], escopeta: [0.13, 0.215, 0.395, 0.8], rifle: [0.17, 0.35, 0.52, 0.78], magnum: [0.17, 0.3, 0.5, 0.78] }, REC_L = { pistola: [0.33, 0.5, 0.75], escopeta: [0.13, 0.395, 0.8], rifle: [0.35, 0.52, 0.78], magnum: [0.25, 0.5, 0.78] };
const TOMAS = [['pie', true, [-0.52, -0.1, 0.52, 1], 640], ['mira', true, [-0.62, -0.08, 0.62, 0.98], 560], ['lado', false, [-0.7, -0.1, 0.7, 0.42], 560]], CAJA_R = [-0.5, -0.35, 0.5, 0.98], DENS_R = 440, CAJA_L = [-0.66, -0.4, 0.66, 0.4], DENS_L = 400;
const NOM = ['pistola', 'escopeta', 'rifle', 'magnum'];
for (const id of NOM) await V.pedir(id); V.prender(); const clara = { d: new Uint8ClampedArray(32 * 18 * 4).fill(168), w: 32, h: 18, n: 1 }; for (let i = 0; i < 8; i++) V.ponerLuz(clara); let d0 = null; const real = capa3d.dibujar; capa3d.dibujar = (c, d, e) => { d0 = d; return real(c, d, e); };
const gira = async (pie) => { globalThis.innerWidth = pie ? 390 : 844; globalThis.innerHeight = pie ? 844 : 390; for (const f of oyen) f({ type: 'resize' }); };
function toma(caja, dens) { // pinta la caja y la recorta a lo que no es transparente
  const [x0, y0, x1, y1] = caja, k = 2 * dens / d0.F, w = Math.ceil((x1 - x0) * dens), h = Math.ceil((y1 - y0) * dens), g = createCanvas(w * 2, h * 2), z = g.getContext('2d'), l = createCanvas(w, h), x = l.getContext('2d'), M = 1400, d = { ...d0, W: d0.W + M, H: d0.H + M, flash: 0 };
  z.scale(k, k); z.translate(-(d.W / 2 + x0 * d.F), -(d.H / 2 + y0 * d.F)); real(z, d, k); x.imageSmoothingQuality = 'high'; x.drawImage(g, 0, 0, w, h); // al doble y reducida: borde liso
  const p = x.getImageData(0, 0, w, h).data; let a = w, b = h, c = -1, e = -1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (p[(j * w + i) * 4 + 3] > 8) { if (i < a) a = i; if (i > c) c = i; if (j < b) b = j; if (j > e) e = j; }
  const W2 = c - a + 1, H2 = e - b + 1, q = createCanvas(W2, H2); q.getContext('2d').drawImage(l, a, b, W2, H2, 0, 0, W2, H2);
  return { l: q, e: { ...mirarArma(d0), r: [x0 + a / dens, y0 + b / dens, W2 / dens, H2 / dens] } };
}
fs.mkdirSync(SAL, { recursive: true });
for (const [i, id] of NOM.entries()) {
  const fotos = [], corre = async (n) => { for (let k = 0; k < n; k++) { Z.limpiar(); paso(1 / 60); if (k % 5 === 4) await esp(0); } };
  for (const o of Object.values(G.inv)) if (o && o.def) { o.cargador = 6; o.reserva = 50; } G.cur = i; G.cambioK = 1; G.recargaT = -1; await corre(150);
  for (const [n, pie, caja, dens] of TOMAS) { await gira(pie); G.apuntando = n === 'mira'; await corre(90); if (!d0 || d0.id !== id || (d0.W < d0.H) !== pie || d0.rec >= 0) throw new Error(`sin pose: ${id} ${n} ${d0 && [d0.id, d0.W, d0.H]}`); const f = toma(caja, dens); if (n === 'mira') f.e.mira = 1; fotos.push(f); }
  for (const pie of [true, false]) {
    await gira(pie); G.apuntando = false; await corre(60); for (const o of Object.values(G.inv)) if (o && o.def) { o.cargador = 0; o.reserva = 50; } G.recargaT = 0;
    for (const q of (pie ? REC : REC_L)[id]) { for (let k = 0; k < 400 && G.recargaT >= 0 && d0.rec < q; k++) await corre(1); if (!(d0.rec >= q)) throw new Error(`sin recarga: ${id} ${q} ${d0.rec}`); const f = toma(pie ? CAJA_R : CAJA_L, pie ? DENS_R : DENS_L); f.e.rec = d0.rec; f.e.pie = pie ? 1 : 0; fotos.push(f); }
    await corre(200); G.recargaT = -1;
  }
  // de la más alta a la más baja, en filas
  const AN = 1400; let X = 0, Y = 0, F = 0, an = 0; for (const f of [...fotos].sort((a, b) => b.l.height - a.l.height)) { if (X + f.l.width > AN) { X = 0; Y += F + 2; F = 0; } f.e.s = [X, Y, f.l.width, f.l.height]; X += f.l.width + 2; an = Math.max(an, X - 2); F = Math.max(F, f.l.height); }
  const ha = createCanvas(an + (an & 1), Y + F + ((Y + F) & 1)); for (const f of fotos) ha.getContext('2d').drawImage(f.l, f.e.s[0], f.e.s[1]); fs.writeFileSync(`${SAL}/arma-${id}.png`, ha.toBuffer('image/png'));
  D.armas[id] = { fotos: fotos.map((f) => f.e) }; console.log(id, ha.width, ha.height, fotos.length);
}
capa3d.dibujar = null; Des.soltar(); await gira(true);
const red = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v)));
if (process.env.SOLO === 'armas') { D.zombis = JSON.parse(fs.readFileSync(R + '/www/modelos/fotos/fotos.json', 'utf8')).zombis; fs.writeFileSync(SAL + '/fotos.json', JSON.stringify(red(D))); process.exit(0); }

// ---- zombis: seis ropas, el paso completo, el ataque y el golpe; vistos desde los ojos del jugador a 6 m
for (let i = 0; i < 8; i++) V.ponerLuz(clara); await Fi.pedir('zombi'); Fi.prender(); Bg.esconderLugar(); const PASOS = 8, w = 208, h = 336, hm = 2.10, wm = hm * w / h, FIL = [['walker', 0], ['walker', 1], ['walker', 2], ['walker', 5], ['runner', 0], ['brute', 0], ['bata', 0]], hz = createCanvas(w * (PASOS + 2), h * FIL.length), z = hz.getContext('2d');
const num = (s) => { const q = Math.sin((s + 3) * 127.1 + 311.7) * 43758.5453; return q - Math.floor(q); }, N = Fi.VARIOS || 7;
const d6 = 6, foc = h / hm * d6; Object.assign(cam, { W: 400, H: 460, cx: 200, cy: 150, focal: foc });
for (const [j, [tp, v]] of FIL.entries()) for (let c = 0; c < PASOS + 2; c++) {
  Z.limpiar(); const e = Z.generar(tp === 'bata' ? 'walker' : tp, 0, 0, 5, 5), T = e.T; let s = 0.11; if (tp === 'walker') while (((num(s) * N) | 0) !== v || s < 0.1) s += 0.013; if (tp === 'runner') s = 0.2;
  Object.assign(e, { a: 0, d: d6, seed: s, bata: tp === 'bata', fase: (c < PASOS ? c : 1.5) / PASOS * Math.PI * 2, tilt: 0.04, golpe: c === PASOS + 1 ? 0.12 : 0, golpeLado: 1, golpeCab: false, lunge: c === PASOS ? 0.17 : 0, vis: true, entra: 0, muerto: false });
  Object.assign(cam, { fx: 0, fy: 0, fz: 1, rx: 1, rz: 0, ux: 0, uy: 1, uz: 0, yaw: 0, pitch: 0 }); const esc = foc / d6; Object.assign(e, { wx: 0, wz: d6, s: esc, sv: esc, sx: 200, sy: 150 + 1.6 / d6 * foc, prof: d6 });
  capaZombi.cuadro([e], 2); const l = createCanvas(w, h), x = l.getContext('2d'), k = T.alto / { walker: 1.78, runner: 1.70, brute: 1.83 }[T.id]; // todos a su tamaño de modelo
  x.translate(w / 2, h * (1.98 / hm)); x.scale(1 / k, 1 / k); x.translate(-e.sx, -e.sy); capaZombi.pintar(x, e); z.drawImage(l, c * w, j * h); if (globalThis.gc) globalThis.gc(); await esp(0);
}
D.zombis = { w, h, wm, hm, cx: wm / 2, arriba: 1.98, pasos: PASOS, alto: { walker: 1.78, runner: 1.70, brute: 1.83 }, walker: [0, 1, 2, 3], runner: [4], brute: [5], bata: [6] };
fs.writeFileSync(SAL + '/zombis.png', hz.toBuffer('image/png'));
fs.writeFileSync(SAL + '/fotos.json', JSON.stringify(red(D))); console.log('listo', hz.width, hz.height); process.exit(0);
