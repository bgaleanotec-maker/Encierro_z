// Armas, soldados y zombis en 3D para las capturas, sin navegador, como los ve un celular que puede con ellos.
// GL = ruta de un archivo junto a node_modules/gl (headless-gl u otro WebGL2 para Node); correr con xvfb-run.
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const NAPI = '/opt/node-tools/node_modules/@napi-rs/canvas';

// sin toBuffer, dom.mjs dibuja la imagen directo; con él la deja para después y sale negra
function directo() { const cib = globalThis.createImageBitmap; globalThis.createImageBitmap = async (...a) => { const k = await cib(...a); k.toBuffer = undefined; return k; }; }

/** Carga los modelos y los deja encendidos. raiz: carpeta del repositorio. Devuelve luz(imagen): alumbra con el color del cuarto. */
export async function encender3d(raiz) {
  if (!process.env.GL) throw new Error('Falta GL: las capturas de la ficha van con las figuras 3D');
  const imp = (p) => import(pathToFileURL(raiz + p).href);
  const { lienzoGL } = await imp('/tools/armas3d/webgl-node.mjs');
  const g3 = await lienzoGL(process.env.GL, NAPI); directo();
  const V = await imp('/www/js/armas3d/visor.js'), F = await imp('/www/js/armas3d/figuras.js');
  if (!await V.preparar({ ...g3, leer: g3.leer(raiz + '/www'), pixeles: 3e6, ligera: false })) throw new Error('No abrió WebGL');
  for (const a of ['pistola', 'escopeta', 'rifle']) if (!await V.pedir(a)) throw new Error('No cargó ' + a);
  for (const f of ['soldado', 'zombi']) if (!await F.pedir(f)) throw new Error('No cargó ' + f);
  V.prender(); F.prender();
  globalThis.__lienzoReal = true; // dom.mjs copia el lienzo de verdad en vez de saltárselo
  const { createCanvas } = createRequire(import.meta.url)(NAPI);
  return {
    medidas: F.medidas,
    luz(im) {
      if (!im) { V.ponerLuz(null); return; }
      const m = createCanvas(32, 18), x = m.getContext('2d'); x.drawImage(im, 0, 0, 32, 18);
      V.ponerLuz({ d: x.getImageData(0, 0, 32, 18).data, w: 32, h: 18, n: Math.random() });
    },
  };
}

/** Los lugares en 3D que se ven sin cámara. Se llama ANTES de importar main.js. Devuelve listo(id), tomar(sí o no) y fondo(). */
export async function mundo3d(raiz, W, H, N) {
  const imp = (p) => import(pathToFileURL(raiz + p).href);
  const { lienzoGL } = await imp('/tools/armas3d/webgl-node.mjs');
  const g = await lienzoGL(process.env.GL, NAPI), M = await imp('/www/js/mundo3d/vista.js'); let imagen = null, tomar = false;
  directo();
  M.preparar({ contexto: g.gl, lienzo: g.lienzo, leer: g.leer(raiz + '/www'), pixeles: W * H * N * N, dpr: N, alDibujar: () => { if (tomar) imagen = g.imagen(); } });
  return {
    async listo(id) { await M.pedir(id); for (let i = 0; i < 400 && !M.lista(id); i++) await new Promise((r) => setTimeout(r, 50)); if (!M.lista(id)) throw new Error('No cargó el lugar ' + id); },
    /** Desde aquí guarda cada cuadro del lugar (leerlo es lento: se prende solo antes de la foto). */
    tomar(si) { tomar = si; imagen = null; },
    fondo: () => imagen,
  };
}
