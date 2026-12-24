// Las fotos para celulares sin 3D (manos del zombi, puño y patada): salen del mismo modelo, con la luz del juego sin cámara.
// GL=/carpeta/con/node_modules/x.js xvfb-run -a node tools/armas3d/foto-vista.mjs garra|puno|patada salida.png    (luego: a WebP con avif.py o Pillow)
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const NAPI = '/opt/node-tools/node_modules/@napi-rs/canvas', { createCanvas } = createRequire(import.meta.url)(NAPI), R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { instalar } = await import(R + '/tests/juego/dom.mjs'); instalar({ W: 360, H: 640, url: 'http://localhost:8080/?app=1' });
const { lienzoGL } = await import(R + '/tools/armas3d/webgl-node.mjs'), g3 = await lienzoGL(process.env.GL, NAPI);
await import(R + '/www/js/main.js');
const V = await import(R + '/www/js/armas3d/visor.js'), [, , QUE, SAL] = process.argv, zombi = QUE === 'garra';
const M = await import(R + (zombi ? '/www/js/modos/garras.js' : '/www/js/armas/golpe-vista.js')), F = zombi ? M.FOTO : M.FOTOS[QUE];
await V.preparar({ ...g3, leer: g3.leer(R + '/www'), pixeles: 1.2e6 }); await V.pedir(zombi ? 'garras' : 'golpe'); V.ponerLuz(null);
const c = createCanvas(F.lado, F.alto), x = (F.mx - F.lado / 2) / F.F * F.z, y = (F.alto / 2 - F.my) / F.F * F.z, d = zombi ? M._fija({ x, y }) : M._fija(QUE, x, y);
if (!V.dibujar(c.getContext('2d'), d, 1)) throw new Error('no dibujó');
writeFileSync(SAL, c.toBuffer('image/png')); process.exit(0);
