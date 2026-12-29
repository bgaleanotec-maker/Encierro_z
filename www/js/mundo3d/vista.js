// Los lugares que se ven sin cámara: fotos en 360 grados hechas por computador (tools/mundo3d), con luz calculada de verdad.
//
// El jugador no camina, solo gira: por eso una foto alrededor se ve mejor que cualquier modelo y casi no cuesta (un solo
// dibujo por cuadro, sin triángulos). Cada lugar trae tres capas que aquí se suman en vivo: la luz fija, la que parpadea o
// gira, y la linterna del jugador, que sigue a la mira. También trae la distancia de cada punto: con ella la bruma se mueve,
// el fogonazo alumbra más lo cercano y los zombis quedan detrás de lo que tienen delante.
//
// Va en su propio lienzo, detrás del juego, donde iría la cámara. Sin WebGL se ve una franja de la misma foto en 2D.
import { cam } from '../world.js';
import { rend } from '../rendimiento.js';
import { aim } from '../aim.js';
import { luzDisparo, parpadeo } from '../armas/destello.js';

const CARAS = ['e', 'o', 'u', 'd', 'n', 's']; // el orden de WebGL: +x, -x, +y, -y, +z, -z
const VS = 'attribute vec2 a; varying vec2 p; uniform vec2 uT, uC; void main() { p = a * uT + uC; gl_Position = vec4(a, 0.0, 1.0); }';
// q y n, dentro: la bruma son dos capas que van despacio, más donde hay más aire de por medio.
const FS = `precision highp float; varying vec2 p;
uniform samplerCube uA, uB, uL, uZ; uniform sampler2D uR; uniform vec3 uFr, uDe, uAr, uMira; uniform vec4 uLuz, uBri; uniform float uT0, uTiro, uHayB, uCurva; uniform vec2 uCono;
void main() {
  vec3 r = normalize(uFr + uDe * p.x + uAr * p.y); vec3 a = textureCube(uA, r).rgb; a *= a * a * 4.0;
  float z = 0.5 * pow(160.0, textureCube(uZ, r).r); vec3 l = textureCube(uL, r).rgb; l *= l * l * 4.0;
  if (uHayB > 0.5) { vec3 b = textureCube(uB, r).rgb; a += b * b * b * 4.0 * uBri.rgb * (0.35 + 1.3 * pow(0.5 + 0.5 * cos(atan(r.x, r.z) - uBri.a), 2.0)); }
  float m = dot(r, uMira), c = smoothstep(uCono.x, uCono.y, m); c = c * (0.62 + 0.38 * smoothstep(uCono.y, 1.0, m));
  a += l * (uLuz.rgb * (c + 0.03) + uTiro * vec3(1.0, 0.72, 0.42) * (0.25 + 0.75 * max(0.0, m)));
  vec2 q = vec2(atan(r.x, r.z) * 1.6, r.y * 5.0);
  float n = texture2D(uR, q * vec2(0.31, 0.22) + vec2(uT0 * 0.006, uT0 * 0.0021)).r + texture2D(uR, q * vec2(0.74, 0.5) - vec2(uT0 * 0.0095, 0.0)).r - 1.0;
  a *= 1.0 + uLuz.a * n * smoothstep(3.0, 26.0, z) * smoothstep(0.55, 0.02, abs(r.y));
  a *= 0.72; a = clamp(a * (2.51 * a + 0.03) / (a * (2.43 * a + 0.59) + 0.14), 0.0, 1.0);
  float g = texture2D(uR, gl_FragCoord.xy / 64.0 + fract(uT0 * vec2(7.13, 3.71))).g - 0.5;
  a = pow(a, vec3(uCurva)); a += g * (0.030 - 0.018 * a.g); gl_FragColor = vec4(a, 1.0);
}`;

let gl = null, lienzo = null, pr = null, U = {}, op = {}, roto = false, turno = 0, pidiendo = '', plana = null, planaId = '', visible = false;
let lugar = null;                      // { id, f (ficha), A, B, L, Z, mini }
export const medidas = { px: 0, ms: 0, kb: 0 };
/** Para las pruebas sin navegador: { contexto, lienzo, leer }. */
export function preparar(o) { op = o || {}; roto = false; gl = null; lugar = null; }

function abrir() {
  if (gl || roto) return !!gl;
  try {
    lienzo = op.lienzo || document.createElement('canvas'); lienzo.id = 'mundo';
    const o = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
    gl = op.contexto || lienzo.getContext('webgl2', o) || lienzo.getContext('webgl', o);
    if (!gl) throw new Error('sin WebGL');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; };
    pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('enlace');
    U = {}; for (const n of ['uA', 'uB', 'uL', 'uZ', 'uR', 'uFr', 'uDe', 'uAr', 'uMira', 'uLuz', 'uBri', 'uT', 'uC', 'uT0', 'uTiro', 'uHayB', 'uCurva', 'uCono']) U[n] = gl.getUniformLocation(pr, n);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    ruido();
    if (lienzo.addEventListener) lienzo.addEventListener('webglcontextlost', (e) => { if (e.preventDefault) e.preventDefault(); gl = null; lugar = null; pidiendo = ''; mostrar(false); if (lienzo.remove) lienzo.remove(); });
    const v = !op.contexto && document.getElementById('view'); if (v && v.before) v.before(lienzo);
    return true;
  } catch (e) { try { console.warn('[mundo 3D] sin WebGL:', e && e.message); } catch (x) { /* nada */ } gl = null; roto = true; return false; }
}
// una textura chica hecha aquí: R = nubes que se repiten; G = grano de la imagen
function ruido() {
  const n = 128, d = new Uint8Array(n * n * 4); let s = 9; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, g = [8, 16, 32, 64].map((k) => ({ k, v: Array.from({ length: k * k }, az) }));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let r = 0, a = 0.5;
    for (const { k, v } of g) { const X = x / n * k, Y = y / n * k, i = X | 0, j = Y | 0; let u = X - i, w = Y - j; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); const q = (p, o) => v[((j + o) % k) * k + (i + p) % k]; r += a * ((q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - w) + (q(0, 1) * (1 - u) + q(1, 1) * u) * w); a *= 0.5; }
    const o = (y * n + x) * 4; d[o] = 255 * Math.min(1, Math.max(0, (r / 0.9375 - 0.5) * 1.7 + 0.5)); d[o + 1] = az() * 255; d[o + 3] = 255;
  }
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
}

const leer = async (u) => { if (op.leer) return new Blob([await op.leer(u)]); const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.blob(); };
async function imagen(u, lado) {
  const b = await leer(u); medidas.kb += b.size / 1024;
  if (typeof createImageBitmap === 'function') try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { /* navegador viejo: con <img> */ }
  const i = new Image(), o = URL.createObjectURL(b); i.src = o; await i.decode(); URL.revokeObjectURL(o); return i;
}
const cuadro = () => new Promise((r) => (op.contexto || typeof requestAnimationFrame !== 'function' ? r() : requestAnimationFrame(() => r())));
const chica = () => { try { return !!(navigator.deviceMemory && navigator.deviceMemory <= 4); } catch (e) { return false; } };

/** Todas las caras de un cubo miden lo mismo: el cielo y el piso, que vienen más chicos, se agrandan aquí. */
async function cubo(id, letra, lado, mini) {
  const im = await Promise.all(CARAS.map((c) => imagen(`mundo/${id}/${letra}${c}.avif`)));
  const t = gl.createTexture(), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: false }); c.width = c.height = lado;
  for (let i = 0; i < 6; i++) {
    await cuadro(); if (!gl) throw new Error('perdido');
    const q = im[i]; let s = q; if (q.width !== lado) { x.imageSmoothingQuality = 'high'; x.drawImage(q, 0, 0, lado, lado); s = c; }
    subir(t, i, s); if (mini) mini[i] = resumen(q); if (q.close) q.close();
  }
  c.width = c.height = 1; filtro(gl.TEXTURE_CUBE_MAP); return t;
}
function subir(t, i, s) {
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  const d = gl.TEXTURE_CUBE_MAP_POSITIVE_X + i;
  if (op.contexto) { const w = s.width, k = document.createElement('canvas'); k.width = k.height = w; const g = k.getContext('2d'); g.drawImage(s, 0, 0); gl.texImage2D(d, 0, gl.RGBA, w, w, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(g.getImageData(0, 0, w, w).data)); } else gl.texImage2D(d, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, s);
}
function filtro(k) { gl.texParameteri(k, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(k, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(k, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(k, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
/** 16 × 16 colores de una cara: de ahí sale la luz del arma y de los zombis. */
function resumen(q) { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(q, 0, 0, 16, 16); return x.getImageData(0, 0, 16, 16).data; }
async function distancia(id) {
  const q = await imagen(`mundo/${id}/z.avif`), n = q.height, t = gl.createTexture(), c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true });
  const orden = 'nesoud', px = []; for (let i = 0; i < 6; i++) { x.drawImage(q, orden.indexOf(CARAS[i]) * n, 0, n, n, 0, 0, n, n); subir(t, i, c); const d = x.getImageData(0, 0, n, n).data, k = new Uint8Array(n * n); for (let j = 0; j < k.length; j++) k[j] = d[j * 4]; px.push(k); }
  filtro(gl.TEXTURE_CUBE_MAP); if (q.close) q.close(); return { t, n, px, libre: caminos(px, n) };
}

/** Para la foto de la jugada: vuelve a pintar el último cuadro y lo entrega. null = no hay lugar a la vista. */
export function foto() { if (!visible || !lugar || !lugar.A || !gl) return null; dibujar(lugar.id, ultT); return lienzo; }
let ultT = 0;

/** Trae un lugar. Mientras llega se ve la franja en 2D. */
export async function pedir(id) {
  if ((lugar && lugar.id === id) || pidiendo === id) return;
  const mio = ++turno; pidiendo = id;
  franja(id);
  try {
    const f = JSON.parse(await (await leer(`mundo/${id}/ficha.json`)).text()); if (mio !== turno) return;
    if (!abrir()) { lugar = { id, f }; pidiendo = ''; return; }
    soltarLugar(); const mini = [], l = chica() ? f.lado / 2 : f.lado, nuevo = { id, f, mini };
    const z = await distancia(id); nuevo.Z = z.t; nuevo.z = z; nuevo.L = await cubo(id, 'c', f.ladoC); if (f.parpadeo) nuevo.B = await cubo(id, 'b', f.ladoC, nuevo.miniB = []); nuevo.A = await cubo(id, 'a', l, mini);
    if (mio !== turno || !gl) { if (gl) for (const k of 'ZLBA') if (nuevo[k]) gl.deleteTexture(nuevo[k]); return; }
    lugar = nuevo; pidiendo = ''; const c = [0, 0, 0]; let p = 0; for (let i = 0; i < 24; i++) { const a = i * 0.2618; luzHacia(Math.sin(a), i & 1 ? -0.25 : -0.5, Math.cos(a), c); p += (c[0] + c[1] + c[2]) / 72; } nuevo.piso = p;
  } catch (e) { if (mio === turno) { pidiendo = ''; roto = roto || !!lugar; fallas++; otraVez = performance.now() + Math.min(60000, 1000 * 2 ** fallas); try { console.warn('[mundo 3D]', id, e && e.message); } catch (x) { /* nada */ } } }
}
let fallas = 0, otraVez = 0; // un corte de internet de unos segundos dejaba el lugar plano toda la sesión: ahora vuelve a pedirlo, cada vez más espaciado
function soltarLugar() { if (lugar && gl) for (const k of 'ZLBA') if (lugar[k]) gl.deleteTexture(lugar[k]); lugar = null; }
export function ficha() { return lugar && lugar.f; }
export function lista(id) { return !!(lugar && lugar.A && lugar.id === id); }

function mostrar(v) { if (visible === v) return; visible = v; if (lienzo && lienzo.style) lienzo.style.display = v ? 'block' : 'none'; }
export function esconder() { mostrar(false); }

/** Pinta el lugar. true = quedó en su lienzo (el del juego va transparente encima). false = no está listo. */
export function dibujar(id, t) {
  if (!lista(id)) { if (!pidiendo && fallas < 10 && performance.now() >= otraVez && !(lugar && lugar.id === id)) pedir(id); mostrar(false); return false; }
  ultT = t; const t0 = performance.now(), f = lugar.f, W = cam.W, H = cam.H, e = rend.escalon, tope = op.pixeles || (e < 2 ? 1500000 : e < 4 ? 850000 : 420000);
  const k = Math.min(Math.min(2, op.dpr || globalThis.devicePixelRatio || 1), Math.sqrt(tope / (W * H))), w = Math.round(W * k), h = Math.round(H * k);
  if (Math.abs(lienzo.width - w) > 2 || Math.abs(lienzo.height - h) > 2) { lienzo.width = w; lienzo.height = h; }
  medidas.px = w * h;
  gl.viewport(0, 0, w, h); gl.useProgram(pr);
  [['uA', lugar.A], ['uB', lugar.B || lugar.L], ['uL', lugar.L], ['uZ', lugar.Z]].forEach(([n, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_CUBE_MAP, x); gl.uniform1i(U[n], i); });
  gl.uniform1i(U.uR, 4);
  gl.uniform2f(U.uT, W / 2 / cam.focal, H / 2 / cam.focal); gl.uniform2f(U.uC, (W / 2 - cam.cx) / cam.focal, (cam.cy - H / 2) / cam.focal);
  gl.uniform3f(U.uFr, cam.fx, cam.fy, cam.fz); gl.uniform3f(U.uDe, cam.rx, 0, cam.rz); gl.uniform3f(U.uAr, cam.ux, cam.uy, cam.uz);
  // la linterna va con la mano: llega un instante después que la vista
  mx += (Math.max(-0.10, Math.min(0.10, -aim.deltaYaw * 2.5)) - mx) * 0.18; my += (Math.max(-0.08, Math.min(0.08, -aim.deltaPitch * 2.5)) - my) * 0.18;
  const a = mx + 0.012 * Math.sin(t * 0.9), b = my - 0.035 + 0.008 * Math.sin(t * 1.3), n = Math.hypot(1, a, b);
  gl.uniform3f(U.uMira, (cam.fx + cam.rx * a + cam.ux * b) / n, (cam.fy + cam.uy * b) / n, (cam.fz + cam.rz * a + cam.uz * b) / n);
  luces(f, t); const c = f.linterna; gl.uniform4f(U.uLuz, c.color[0] * est.lint, c.color[1] * est.lint, c.color[2] * est.lint, f.bruma); gl.uniform2f(U.uCono, Math.cos(c.ancho), Math.cos(c.ancho * 0.45));
  gl.uniform4f(U.uBri, est.b[0], est.b[1], est.b[2], est.giro); gl.uniform1f(U.uHayB, lugar.B ? 1 : 0); gl.uniform1f(U.uTiro, est.tiro * f.tiro); gl.uniform1f(U.uT0, t % 1000); gl.uniform1f(U.uCurva, 1 / 2.2);
  gl.drawArrays(gl.TRIANGLES, 0, 3); mostrar(true); if (op.alDibujar) op.alDibujar();
  medidas.ms += (performance.now() - t0 - medidas.ms) * 0.05; return true;
}
let mx = 0, my = 0;
/** Cómo está la luz en este instante. b: la luz que parpadea; giro: hacia dónde apunta la baliza; lint: linterna; tiro: fogonazo. */
export const est = { b: [0, 0, 0], giro: 0, lint: 1, tiro: 0 };
const az = (x) => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); };
function luces(f, t) {
  est.tiro = Math.min(1.2, luzDisparo());
  const fa = f.linterna.falla ? parpadeo(t + 7.3, 0.35) : 1; est.lint = f.linterna.fuerza * fa;
  const p = f.parpadeo; if (!p) return;
  if (p.tipo === 'baliza') { est.giro = t * p.vel; const k = 0.5 + 0.5 * Math.sin(t * p.vel * 0.5); for (let i = 0; i < 3; i++) est.b[i] = p.color[i] * (1 - k) + p.color2[i] * k; } // roja y azul, girando
  else { const k = parpadeo(t); est.giro = 0; for (let i = 0; i < 3; i++) est.b[i] = p.color[i] * k / 0.97; } // tubo que falla
}

// ---------------------------------------------------------------- luz del lugar para el arma y los zombis
const M = { d: new Uint8ClampedArray(32 * 18 * 4), w: 32, h: 18, n: 0 }; let ultM = 0;
/** Color (luz lineal) hacia una dirección del mundo. */
export function luzHacia(x, y, z, o) {
  mira(lugar.mini, x, y, z, o); if (lugar.miniB && lugar.miniB[0]) { mira(lugar.miniB, x, y, z, colB); for (let k = 0; k < 3; k++) o[k] += colB[k] * est.b[k]; } return o;
}
function mira(mini, x, y, z, o) {
  const X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z); let c, s, t;
  if (Z >= X && Z >= Y) { c = z > 0 ? 4 : 5; s = (z > 0 ? x : -x) / Z; t = -y / Z; } else if (X >= Y) { c = x > 0 ? 0 : 1; s = (x > 0 ? -z : z) / X; t = -y / X; } else { c = y > 0 ? 2 : 3; s = x / Y; t = (y > 0 ? z : -z) / Y; }
  const d = mini[c], i = (Math.min(15, ((t + 1) * 8) | 0) * 16 + Math.min(15, ((s + 1) * 8) | 0)) * 4; for (let k = 0; k < 3; k++) { const v = d[i + k] / 255; o[k] = v * v * v * 4; } return o;
}
const col = [0, 0, 0], colB = [0, 0, 0];
/** Lo mismo que camera.js > muestraColor, pero del lugar: así el arma toma la luz de donde está. null si no hay lugar. */
export function muestra() {
  if (!visible || !lugar || !lugar.mini) return null;
  const ah = performance.now(); if (ah - ultM < 200 && M.n) return M; ultM = ah;
  const tx = cam.W / 2 / cam.focal, ty = cam.H / 2 / cam.focal, g = lugar.f.brazo || 1.6;
  for (let j = 0; j < 18; j++) for (let i = 0; i < 32; i++) {
    const a = ((i + 0.5) / 16 - 1) * tx * 1.3, b = (1 - (j + 0.5) / 9) * ty * 1.3; luzHacia(cam.fx + cam.rx * a + cam.ux * b, cam.fy + cam.uy * b, cam.fz + cam.rz * a + cam.uz * b, col);
    const o = (j * 32 + i) * 4; for (let k = 0; k < 3; k++) M.d[o + k] = 255 * Math.pow(Math.min(1, col[k] * g), 1 / 2.2); M.d[o + 3] = 255;
  }
  M.n++; return M;
}
const aces = (a) => { a *= 0.72; return Math.pow(Math.max(0, Math.min(1, a * (2.51 * a + 0.03) / (a * (2.43 * a + 0.59) + 0.14))), 1 / 2.2); };
/**
 * Lo que el lugar le hace a una figura parada en (x, z): n = color de la bruma en pantalla, a = cuánta; l = luz que le
 * llega ahí (1 = la de siempre), con el color del farol más cercano y la linterna si le está apuntando. false = no hay lugar.
 */
export function figura(x, z, o) {
  if (!visible || !lugar || !lugar.mini) return false;
  const d = Math.max(0.5, Math.hypot(x, z)); x /= d; z /= d; luzHacia(x, 0.03, z, col); for (let k = 0; k < 3; k++) o.n[k] = aces(col[k]);
  o.a = 1 - Math.exp(-lugar.f.niebla.dens * Math.max(0, d - 1.5));
  luzHacia(x, -1.6 / d, z, col); const l = (col[0] + col[1] + col[2]) / 3 + 1e-5, m = Math.max(0.55, Math.min(1.9, Math.pow(l / (lugar.piso + 1e-5), 0.55)));
  const q = Math.max(0, Math.min(1, (x * cam.fx + z * cam.fz - 0.90) / 0.08)), t = est.lint * q * 1.5 / (1 + d * d / 60), c = lugar.f.linterna.color;
  for (let k = 0; k < 3; k++) o.l[k] = m * (0.45 + 0.55 * Math.min(2.2, col[k] / l)) + t * c[k];
  return true;
}
/** Distancias del lugar para el WebGL de los zombis, abiertas como un mapamundi de 1024 × 512: { d, w, h }. */
export function distancias() {
  if (!visible || !lugar || !lugar.z) return null; const z = lugar.z; if (z.mapa) return z.mapa;
  const w = 1024, h = 512, d = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) { const e = (0.5 - (j + 0.5) / h) * Math.PI, y = Math.sin(e), c = Math.cos(e); for (let i = 0; i < w; i++) { const a = (i + 0.5) / w * Math.PI * 2; d[(j * w + i) * 4] = en(z.px, z.n, Math.sin(a) * c, y, Math.cos(a) * c); } }
  z.mapa = { d, w, h }; z.px = null; return z.mapa;
}
function en(px, n, x, y, z) {
  const X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z); let c, s, t;
  if (Z >= X && Z >= Y) { c = z > 0 ? 4 : 5; s = (z > 0 ? x : -x) / Z; t = -y / Z; } else if (X >= Y) { c = x > 0 ? 0 : 1; s = (x > 0 ? -z : z) / X; t = -y / X; } else { c = y > 0 ? 2 : 3; s = x / Y; t = (y > 0 ? z : -z) / Y; }
  return px[c][Math.min(n - 1, ((t + 1) / 2 * n) | 0) * n + Math.min(n - 1, ((s + 1) / 2 * n) | 0)];
}
// Por dónde puede llegar un zombi: hasta qué distancia está despejado cada rumbo (180, de a 2 grados), con espacio para el cuerpo.
function caminos(px, n) {
  const N = 180, r = new Float32Array(N).fill(60), cubo = (x, y, z) => 0.5 * Math.pow(160, en(px, n, x, y, z) / 255);
  for (let i = 0; i < N * 2; i++) {
    const a = i * Math.PI / N, sx = Math.sin(a), cz = Math.cos(a);
    for (let p = -44; p <= 5; p += 0.75) {
      const e = p * Math.PI / 180, y = Math.sin(e), h = Math.cos(e), d = cubo(sx * h, y, cz * h), al = 1.6 + d * y, k = d * h; if (al < 0.72 || al > 2 || k > 40) continue;
      const g = Math.ceil(Math.asin(Math.min(1, 0.42 / Math.max(0.6, k))) * N / Math.PI / 2 * 1); for (let j = -g; j <= g; j++) { const b = (((i >> 1) + j) % N + N) % N; if (k - 0.35 < r[b]) r[b] = k - 0.35; }
    }
  }
  return r;
}
/** Pone a un zombi que va a salir en un rumbo despejado cerca del que le tocó; si el lugar es más chico, sale más cerca. */
export function acomodar(e, cabe) {
  if (!visible || !lugar || !lugar.z) return; const L = lugar.z.libre, N = L.length, b0 = Math.round(e.a / Math.PI / 2 * N); let mejor = -1, md = 0;
  for (let j = 0; j <= 16; j++) for (const s of j ? [j, -j] : [0]) { const a = (b0 + s) * Math.PI * 2 / N; if (cabe && !cabe(a)) continue; const l = L[((b0 + s) % N + N) % N]; if (l >= e.d) { if (j) e.a = a; return; } if (l > md) { md = l; mejor = a; } }
  if (md > 0) { e.a = mejor; e.d = Math.max(6, Math.min(e.d, md - 0.3)); }
}
/** Color del lugar para las fotos de respaldo. null = no hay lugar. */
export function tinte() { return lugar && lugar.f ? lugar.f.tinte || null : null; }
export function lugarActual() { return visible && lugar && lugar.A ? lugar : null; }

// ---------------------------------------------------------------- sin WebGL, o mientras llega: una franja de la foto
function franja(id) {
  if (planaId === id) return; planaId = id; plana = null;
  imagen(`mundo/${id}/franja.avif`).then((i) => { if (planaId === id) plana = i; }).catch(() => { /* queda el fondo de siempre */ });
}
/** La franja da la vuelta completa y cubre de -45 a 45 grados de alto. */
export function dibujarPlana(ctx, id) {
  franja(id); if (!plana) return false;
  const W = cam.W, H = cam.H, an = plana.width, al = plana.height, esc = cam.focal * Math.PI * 2 / an, w = an * esc, h = 2 * cam.focal, y = cam.cy + Math.tan(cam.pitch) * cam.focal - h / 2; let x = cam.cx - ((((cam.yaw / (Math.PI * 2)) % 1) + 1) % 1) * w; // la vista plana estira un poco los lados; sin WebGL no hay con qué corregirlo
  ctx.fillStyle = plana.arriba || '#0b0f14'; ctx.fillRect(0, 0, W, H); while (x > 0) x -= w;
  for (; x < W; x += w) ctx.drawImage(plana, 0, 0, an, al, x, y, w + 0.5, h);
  if (y > 0) ctx.drawImage(plana, 0, 0, an, 2, ((cam.cx - cam.yaw / 6.2832 * w) % w) - w, 0, w * 3, y + 1); if (y + h < H) ctx.drawImage(plana, 0, al - 2, an, 2, 0, y + h - 1, W, H - y - h + 1);
  return true;
}
