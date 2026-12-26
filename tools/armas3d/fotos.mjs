// Fotos de respaldo sacadas de los modelos 3D del juego. Con xvfb-run, desde la raíz del repo:
//   node tools/armas3d/fotos.mjs <x.js con gl instalado> <carpeta de @napi-rs/canvas> <salida>
// Deja zombis.png, armas.png y fotos.json; se pasan a AVIF con tools/figuras/fotos.py.
import { createRequire } from 'node:module'; import fs from 'node:fs';
const [, , GL, NAPI, SAL] = process.argv, R = new URL('../..', import.meta.url).pathname.replace(/\/$/, ''), { createCanvas } = createRequire(import.meta.url)(NAPI);
const { instalar } = await import(R + '/tests/juego/dom.mjs'), W = 844, H = 844;
instalar({ W, H, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, mano: 'der' }) } });
globalThis.devicePixelRatio = 1; globalThis.__lienzoReal = true;
const { lienzoGL } = await import(R + '/tools/armas3d/webgl-node.mjs'), g = await lienzoGL(GL, NAPI);
await import(R + '/www/js/main.js'); (await import(R + '/www/js/camera.js')).camara.error = 'x'; const { G, Z, paso } = globalThis.__juego, esp = (n) => new Promise((r) => setTimeout(r, n));
const { capa3d } = await import(R + '/www/js/gun.js'), { capaZombi, TIPOS } = await import(R + '/www/js/enemies.js'), { cam } = await import(R + '/www/js/world.js');
const V = await import(R + '/www/js/armas3d/visor.js'), Fi = await import(R + '/www/js/armas3d/figuras.js'), Bg = await import(R + '/www/js/bg.js');
await V.preparar({ ...g, leer: g.leer(R + '/www'), pixeles: 4e6, ligera: false }); const D = { zombis: null, armas: {} };
document.getElementById('btnSolo').click(); for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await esp(30);
G.porGenerar = 0; G.oleadaActiva = false; Z.limpiar();

// ---- armas: se atrapa la pose que manda el juego y se pinta entera, más grande que la pantalla
const NOM = ['pistola', 'escopeta', 'rifle', 'magnum'], AL = 620, fotos = [];
for (const id of NOM) await V.pedir(id); V.prender(); const clara = { d: new Uint8ClampedArray(32 * 18 * 4).fill(168), w: 32, h: 18, n: 1 }; for (let i = 0; i < 8; i++) V.ponerLuz(clara); let d0 = null; const real = capa3d.dibujar; capa3d.dibujar = (c, d, e) => { d0 = d; return real(c, d, e); };
const mul = (M, x, y, z) => [M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z, M[6] * x + M[7] * y + M[8] * z];
for (const [i, id] of NOM.entries()) {
  if (!G.inv[i]) G.inv[i] = Object.assign({}, G.inv[0], { def: Object.values((await import(R + '/www/js/arma-def.js').catch(() => ({ ARMAS: {} }))).ARMAS || {}).find((a) => a.id === id) || G.inv[0].def });
  D.armas[id] = [];
  for (const mira of [false, true]) {
    G.cur = i; G.cambioK = 1; G.recargaT = -1; G.apuntando = mira; for (let k = 0; k < 90; k++) { paso(1 / 60); if (k % 5 === 4) await esp(0); }
    if (!d0 || d0.id !== id) { console.log('sin pose', id, d0 && d0.id); continue; }
    const d = { ...d0, W: d0.W + 1400, H: d0.H + 1400, flash: 0 }, c = {}; V.medir(d, c); const T = d.GP.map((p, j) => p + d.GO[j] - mul(d.GM, ...d.GP)[j]), ojo = [0, 1, 2].map((j) => -(d.GM[j] * T[0] + d.GM[3 + j] * T[1] + d.GM[6 + j] * T[2]));
    // la manga sigue hacia abajo sin fin: basta con lo que puede asomar
    const x0 = Math.max(c.x0, d.W / 2 - 1.1 * d.F) - 4, x1 = Math.min(c.x1, d.W / 2 + 1.1 * d.F) + 4, y0 = c.y0 - 4, y1 = Math.min(c.y1, d.H / 2 + 1.15 * d.F) + 4, k = Math.min(1.6, AL / Math.max(y1 - y0, x1 - x0)), w = Math.ceil((x1 - x0) * k), h = Math.ceil((y1 - y0) * k), l = createCanvas(w, h), x = l.getContext('2d');
    x.scale(k, k); x.translate(-x0, -y0); real(x, d, k); const u = (X, Y) => [(X - d.W / 2) / d.F, (Y - d.H / 2) / d.F], pr = (a, b) => { const v = mul(d.GM, a, b, 0).map((q, j) => q + T[j]); return [v[0] / v[2], -v[1] / v[2]]; };
    const e = { ojo, p: [pr(0, 0), pr(0.1, 0), pr(0, 0.1)], r: [...u(x0, y0), (x1 - x0) / d.F, (y1 - y0) / d.F] }; D.armas[id].push(e); fotos.push({ l, e });
  }
}
let X = 0, Y = 0, F = 0, AN = 1400; for (const f of fotos) { if (X + f.l.width > AN) { X = 0; Y += F + 2; F = 0; } f.e.s = [X, Y, f.l.width, f.l.height]; X += f.l.width + 2; F = Math.max(F, f.l.height); }
const ha = createCanvas(AN, Y + F); for (const f of fotos) ha.getContext('2d').drawImage(f.l, f.e.s[0], f.e.s[1]); fs.mkdirSync(SAL, { recursive: true }); fs.writeFileSync(SAL + '/armas.png', ha.toBuffer('image/png'));
capa3d.dibujar = null;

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
fs.writeFileSync(SAL + '/zombis.png', hz.toBuffer('image/png')); const red = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v)));
fs.writeFileSync(SAL + '/fotos.json', JSON.stringify(red(D))); console.log('listo', hz.width, hz.height, ha.width, ha.height, Object.entries(D.armas).map(([a, b]) => a + b.length).join()); process.exit(0);
