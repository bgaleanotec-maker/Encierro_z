// WebGL2 que no dibuja: cuenta lo que se le pide (dibujos, triángulos, píxeles de los recuadros, memoria de texturas, mallas y lienzo). Sirve para
// correr el visor y las figuras de verdad (Three.js incluido) sin navegador ni tarjeta gráfica. No dice cuánto tarda un celular.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { createCanvas, loadImage } = createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas');
const C = { ARRAY_BUFFER: 34962, ELEMENT_ARRAY_BUFFER: 34963, COMPILE_STATUS: 35713, LINK_STATUS: 35714, ACTIVE_UNIFORMS: 35718, ACTIVE_ATTRIBUTES: 35721, FRAMEBUFFER_COMPLETE: 36053, UNSIGNED_INT: 5125, FLOAT: 5126, HALF_FLOAT: 5131, UNSIGNED_BYTE: 5121, TRIANGLES: 4, RGBA: 6408, TEXTURE_2D: 3553, SAMPLER_2D: 35678, FRAMEBUFFER: 36160, VERSION: 7938, SHADING_LANGUAGE_VERSION: 35724, SCISSOR_BOX: 3088, VIEWPORT: 2978, VERTEX_SHADER: 35633, FRAGMENT_SHADER: 35632, HIGH_FLOAT: 36338, MEDIUM_FLOAT: 36337 };
const BYTES = { 33321: 1, 33323: 2, 32849: 3, 35907: 3, 32856: 4, 35907.5: 4, 35908: 4, 34842: 8, 34836: 16, 33325: 2, 33327: 4, 33326: 4, 33328: 8 }; // por píxel: R8, RG8, RGB8, SRGB8, RGBA8, SRGB8_A8, RGBA16F, RGBA32F...
const MUESTRAS = { map: 'USE_MAP', normalMap: 'USE_NORMALMAP', roughnessMap: 'USE_ROUGHNESSMAP', metalnessMap: 'USE_METALNESSMAP', aoMap: 'USE_AOMAP', envMap: 'USE_ENVMAP', boneTexture: 'USE_SKINNING' };

export function contador(raiz) {
  const cu = { dibujos: 0, triangulos: 0, pixeles: 0, subido: 0, limpiezas: 0, tamanos: 0, programas: 0 };
  const vivos = { textura: new Map(), malla: new Map(), programa: new Set() }; let W = 64, H = 64, fb = null;
  const atadas = new Map(), buf = {}; let unidad = 0, perdido = false;
  const tex = (o) => { const k = unidad + ':' + o; return atadas.get(k); };
  const pesar = (t, b) => { if (t) vivos.textura.set(t, (vivos.textura.get(t) || 0) + b); };
  const f = {
    getContextAttributes: () => ({ alpha: true, antialias: true, premultipliedAlpha: true }), isContextLost: () => perdido,
    getExtension: (n) => (/anisotropic/.test(n) ? { TEXTURE_MAX_ANISOTROPY_EXT: 34046, MAX_TEXTURE_MAX_ANISOTROPY_EXT: 34047 } : /lose_context/.test(n) ? { loseContext() { perdido = true; }, restoreContext() {} } : /color_buffer|float_linear/.test(n) ? {} : null),
    getSupportedExtensions: () => [], getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getParameter: (p) => (p === C.VERSION ? 'WebGL 2.0' : p === C.SHADING_LANGUAGE_VERSION ? 'WebGL GLSL ES 3.00' : p === C.SCISSOR_BOX || p === C.VIEWPORT ? [0, 0, W, H] : p === 34047 ? 16 : p === 34930 ? 16 : 4096),
    createTexture: () => ({}), createBuffer: () => ({}), createProgram: () => { cu.programas++; const p = { s: [] }; vivos.programa.add(p); return p; }, createShader: (t) => ({ t }), createFramebuffer: () => ({}), createRenderbuffer: () => ({}), createVertexArray: () => ({}),
    shaderSource: (s, x) => { s.x = x; }, attachShader: (p, s) => { p.s.push(s); }, getShaderParameter: () => true, getShaderInfoLog: () => '', getProgramInfoLog: () => '', deleteProgram: (p) => vivos.programa.delete(p),
    getProgramParameter: (p, q) => { if (q === C.ACTIVE_UNIFORMS) { const x = p.s.map((s) => s.x).join('\n'); p.u = Object.keys(MUESTRAS).filter((k) => new RegExp('#define ' + MUESTRAS[k] + '\\b').test(x)); return p.u.length; } return q === C.ACTIVE_ATTRIBUTES ? 0 : true; },
    getActiveUniform: (p, i) => ({ name: p.u[i], type: C.SAMPLER_2D, size: 1 }), getUniformLocation: (p, n) => ({ n }), getAttribLocation: () => 0, checkFramebufferStatus: () => C.FRAMEBUFFER_COMPLETE, getError: () => 0,
    activeTexture: (u) => { unidad = u; }, bindTexture: (o, t) => { atadas.set(unidad + ':' + o, t); }, deleteTexture: (t) => vivos.textura.delete(t),
    texStorage2D: (o, niv, fmt, w, h) => { let b = 0; for (let i = 0; i < niv; i++) b += Math.max(1, w >> i) * Math.max(1, h >> i); pesar(tex(o), b * (BYTES[fmt] || 4)); },
    texImage2D: (o, niv, fmt, w, h) => { if (typeof h === 'number') pesar(tex(o > 34068 ? 34067 : o), w * h * (BYTES[fmt] || 4)); },
    texSubImage2D: (...a) => { const d = a[a.length - 1]; cu.subido += d && d.byteLength ? d.byteLength : 0; },
    bindBuffer: (o, b) => { buf[o] = b; }, bufferData: (o, d) => { const n = typeof d === 'number' ? d : d.byteLength; vivos.malla.set(buf[o], n); cu.subido += n; }, bufferSubData: (o, i, d) => { cu.subido += d.byteLength; }, deleteBuffer: (b) => vivos.malla.delete(b),
    viewport: (...a) => { if (!fb) cu.pixeles += a[2] * a[3]; }, bindFramebuffer: (o, x) => { fb = x; }, clear: () => { cu.limpiezas++; },
    drawElements: (m, n) => { cu.dibujos++; cu.triangulos += n / 3; }, drawArrays: (m, i, n) => { cu.dibujos++; cu.triangulos += n / 3; },
  };
  const nada = () => {}, gl = new Proxy(f, { get: (o, k) => (k in o ? o[k] : k in C ? C[k] : typeof k === 'string' && /^[A-Z][A-Z0-9_]+$/.test(k) ? (o[k] = num(k)) : nada), has: () => true });
  let sig = 90000; const num = (k) => (/^TEXTURE(\d+)$/.test(k) ? 33984 + +k.slice(7) : sig++);
  const FIJAS = { TEXTURE_CUBE_MAP: 34067, TEXTURE_CUBE_MAP_POSITIVE_X: 34069, RGBA8: 32856, SRGB8_ALPHA8: 35908, RGBA16F: 34842, RGBA32F: 34836, RG8: 33323, R8: 33321, RGB8: 32849, SRGB8: 35907, DEPTH_COMPONENT: 6402, UNSIGNED_SHORT: 5123, SHORT: 5122, BYTE: 5120, INT: 5124, MAX_TEXTURE_IMAGE_UNITS: 34930 }; Object.assign(f, FIJAS);
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async (b, o) => { if (b.width) return { width: o.resizeWidth, height: o.resizeHeight, close() {} }; const i = await loadImage(Buffer.from(await b.arrayBuffer())); return { width: i.width, height: i.height, close() {} }; };
  const oy = {}, lienzo = { style: {}, addEventListener: (t, g) => { (oy[t] = oy[t] || []).push(g); }, removeEventListener() {}, getContext: () => gl, get width() { return W; }, set width(v) { if (v !== W) cu.tamanos++; W = v; }, get height() { return H; }, set height(v) { if (v !== H) cu.tamanos++; H = v; } };
  const foto = createCanvas(8, 8), suma = (m) => [...m.values()].reduce((a, b) => a + b, 0);
  return {
    cu, vivos, gl, lienzo, cero: () => { for (const k in cu) cu[k] = 0; },
    perder: () => (oy.webglcontextlost || []).forEach((g) => g({ preventDefault() {} })),
    memoria: () => ({ texturas: suma(vivos.textura), mallas: suma(vivos.malla), lienzo: W * H * (4 + 4 * 8) }), // lienzo: lo que se ve (4 B) y su versión suavizada ×4 con profundidad (8 B por muestra)
    opciones: { contexto: gl, lienzo, imagen: () => foto, leer: async (u) => { const b = fs.readFileSync(raiz + '/' + u); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); } },
  };
}
