// Proceso aparte de video.mjs: pinta el lugar sin cámara con su propio WebGL (headless-gl no deja abrir dos en el mismo proceso).
import { createRequire } from 'node:module';
const [, , R, GL, id, W, H, Q] = process.argv, NAPI = '/opt/node-tools/node_modules/@napi-rs/canvas';
const { instalar } = await import(R + '/tests/juego/dom.mjs'); instalar({ W: +W, H: +H, url: 'http://localhost:8080/', storage: { 'sv.ajustes.v1': JSON.stringify({ avisoLuz: true }) } }); globalThis.__lienzoReal = true;
const { lienzoGL } = await import(R + '/tools/armas3d/webgl-node.mjs'), g = await lienzoGL(GL, NAPI), J = (f) => import(R + '/www/js/' + f);
{ // los lienzos de dom.mjs no pintan fotos: aquí van de verdad, como en tests/juego/lugares.mjs
  const { createCanvas, loadImage } = createRequire(import.meta.url)(NAPI), ce = document.createElement; document.createElement = (t) => { if (t !== 'canvas') return ce.call(document, t); const c = createCanvas(1, 1); c.style = {}; c.toBuffer = undefined; return c; };
  globalThis.createImageBitmap = async (b) => { const i = await loadImage(Buffer.from(await b.arrayBuffer())), c = createCanvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); c.toBuffer = undefined; return c; };
}
const Lu = await J('mundo3d/vista.js'), { cam } = await J('world.js'), De = await J('armas/destello.js'), { aim } = await J('aim.js');
Lu.preparar({ contexto: g.gl, lienzo: g.lienzo, leer: g.leer(R + '/www'), dpr: +Q }); await Lu.pedir(id); if (!Lu.lista(id)) { console.error('no cargó', id); process.exit(1); }
let r = 0; De.ponerReloj(() => r);
process.on('message', (m) => {
  Object.assign(cam, m.cam); if (Lu.est) Lu.est.fijo = m.ex || null; r += 1000; De.destelloDisparo(m.tiro); for (const k of ['deltaYaw', 'deltaPitch']) try { aim[k] = m[k]; } catch (e) { /* de solo lectura */ }
  Lu.dibujar(id, m.t); const w = g.lienzo.width, h = g.lienzo.height, p = new Uint8Array(w * h * 4); g.gl.readPixels(0, 0, w, h, g.gl.RGBA, g.gl.UNSIGNED_BYTE, p); process.send({ w, h, p });
});
process.on('disconnect', () => process.exit(0)); process.send('listo');
