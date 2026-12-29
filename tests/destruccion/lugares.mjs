// Las balas contra las paredes de los lugares sin cámara: dónde pegan, para dónde mira la superficie y de qué color es el polvo.
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { instalar } from '../juego/dom.mjs';
const W = new URL('../../www/', import.meta.url).pathname, { loadImage, createCanvas } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 400, H: 800, url: 'http://localhost:8080/' }); globalThis.__lienzoReal = true;
const nada = new Proxy({}, { get: (_, k) => (/^[A-Z_0-9]+$/.test(String(k)) ? 1 : () => (/^get.*Parameter/.test(String(k)) ? true : /^create|^getUni/.test(String(k)) ? {} : undefined)) }), ce = document.createElement;
document.createElement = (t) => { const c = ce.call(document, t); if (t === 'canvas') c.toBuffer = undefined; return c; };
globalThis.createImageBitmap = async (b) => { const i = await loadImage(Buffer.from(await b.arrayBuffer())), c = createCanvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); c.toBuffer = undefined; return c; };
const V = await import(W + 'js/mundo3d/vista.js'), Esc = await import(W + 'js/escenarios.js'), S = await import(W + 'js/destruccion/sitio.js'), { cam } = await import(W + 'js/world.js');
Object.assign(cam, { W: 400, H: 800, cx: 200, cy: 400, focal: 800, fx: 0, fy: 0, fz: 1, rx: 1, rz: 0, ux: 0, uy: 1, uz: 0 });
for (const id of Esc.ORDEN) {
  V.preparar({ contexto: nada, lienzo: { style: {}, width: 1, height: 1 }, leer: async (u) => { const b = fs.readFileSync(W + u); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); } });
  Esc.elegir(id); await V.pedir(id); V.dibujar(id, 1);
  let n = 0, frente = 0, pared = 0, piso = 0, pisoN = 0, alto = 0; const t0 = performance.now();
  for (let a = 0; a < 6.28; a += 0.05) for (const e of [-0.6, -0.1, 0.05, 0.2]) {
    const h = Math.cos(e), d = [Math.sin(a) * h, Math.sin(e), Math.cos(a) * h], s = S.superficie(...d); if (!s) continue; n++;
    if (s.nx * d[0] + s.ny * d[1] + s.nz * d[2] < 0 && Math.abs(Math.hypot(s.nx, s.ny, s.nz) - 1) < 1e-3) frente++;
    if (e === -0.6) { pisoN++; if (s.ny === 1) { piso++; if (Math.abs(s.y + 1.6) < 0.35) alto++; } } else if (s.ny === 0) pared++;
  }
  const ms = (performance.now() - t0) / n, c = S.colorEn(200, 700);
  ok(n > 100 && frente === n, `${id}: ${n} balas pegan en algo y la huella siempre mira hacia el jugador`);
  ok(piso / pisoN > 0.5 && alto / piso > 0.8, `${id}: al piso, la huella queda acostada y a la altura de los pies (${piso} de ${pisoN})`);
  ok(pared > 20 && ms < 0.5, `${id}: hay paredes que reciben balas (${pared}) y buscarlas cuesta poco`);
  ok(c && c.every((v) => v >= 0 && v <= 255) && S.luz() >= 0.3 && S.luz() <= 1, `${id}: el polvo toma el color del lugar (${c && c.map(Math.round)})`);
}
process.exit(process.exitCode || 0);
