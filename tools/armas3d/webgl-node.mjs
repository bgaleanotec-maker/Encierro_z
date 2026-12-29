// WebGL2 sin navegador para las capturas y pruebas (headless-gl). Necesita: npm i gl, y correr con xvfb-run.
import { createRequire } from 'node:module';
import fs from 'node:fs';
export async function lienzoGL(nodo, raizNapi) {
  const createGL = createRequire(nodo)('gl');
  const { createCanvas, loadImage } = createRequire(import.meta.url)(raizNapi);
  globalThis.self = globalThis;
  let W = 64, H = 64;
  const gl = createGL(W, H, { createWebGL2Context: true, preserveDrawingBuffer: true, antialias: false, alpha: true });
  const rs = gl.getExtension('STACKGL_resize_drawingbuffer');
  // headless-gl no recibe imágenes en texSubImage2D: se le pasan los píxeles
  const sub = gl.texSubImage2D.bind(gl);
  gl.texSubImage2D = (...a) => { const c = a[6]; return a.length === 7 && c && c.getContext ? sub(a[0], a[1], a[2], a[3], c.width, c.height, a[4], a[5], new Uint8Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer)) : sub(...a); };
  const lienzo = { style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl, get width() { return W; }, set width(v) { W = v; rs.resize(W, H); }, get height() { return H; }, set height(v) { H = v; rs.resize(W, H); } };
  globalThis.createImageBitmap = async (b, o) => { if (b.width) { const c = createCanvas(o.resizeWidth, o.resizeHeight); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return c; } const i = await loadImage(Buffer.from(await b.arrayBuffer())); const c = createCanvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); return c; };
  let sal = null;
  const imagen = () => {
    const p = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, p);
    sal = createCanvas(W, H);
    const x = sal.getContext('2d'), d = x.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = ((H - 1 - j) * W + i) * 4, b = (j * W + i) * 4, al = p[a + 3]; if (!al) continue; const q = 255 / al; d.data[b] = p[a] * q; d.data[b + 1] = p[a + 1] * q; d.data[b + 2] = p[a + 2] * q; d.data[b + 3] = al; }
    x.putImageData(d, 0, 0); sal.toBuffer = undefined; return sal; // sin toBuffer dom.mjs lo dibuja directo
  };
  return { gl, lienzo, contexto: gl, imagen, leer: (raiz) => async (u) => { const b = fs.readFileSync(raiz + '/' + u); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); } };
}
