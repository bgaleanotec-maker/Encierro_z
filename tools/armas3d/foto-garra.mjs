// La foto de las manos del zombi para celulares sin 3D: la saca del mismo modelo, con la luz del juego sin cámara.
// GL=/carpeta/con/node_modules/x.js xvfb-run -a node tools/armas3d/foto-garra.mjs garra.png    (luego: a WebP con avif.py o Pillow)
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const NAPI = '/opt/node-tools/node_modules/@napi-rs/canvas', { createCanvas } = createRequire(import.meta.url)(NAPI), R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { instalar } = await import(R + '/tests/juego/dom.mjs'); instalar({ W: 360, H: 640, url: 'http://localhost:8080/?app=1' });
const { lienzoGL } = await import(R + '/tools/armas3d/webgl-node.mjs'), g3 = await lienzoGL(process.env.GL, NAPI);
await import(R + '/www/js/main.js');
const V = await import(R + '/www/js/armas3d/visor.js'), M = await import(R + '/www/js/modos/garras.js'), F = M.FOTO;
await V.preparar({ ...g3, leer: g3.leer(R + '/www'), pixeles: 1.2e6 }); await V.pedir('garras'); V.ponerLuz(null);
const c = createCanvas(F.lado, F.alto), d = M._fija({ x: (F.mx - F.lado / 2) / F.F * F.z, y: (F.alto / 2 - F.my) / F.F * F.z });
d.grupos = d.grupos.map((g, i) => (i ? { ...g, vis: false } : g));
if (!V.dibujar(c.getContext('2d'), d, 1)) throw new Error('no dibujó');
writeFileSync(process.argv[2], c.toBuffer('image/png')); process.exit(0);
