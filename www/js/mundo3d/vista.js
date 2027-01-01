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
import { luzDisparo, parpadeo, destelloMayor, destellosFuertes } from '../armas/destello.js';

const CARAS = ['e', 'o', 'u', 'd', 'n', 's']; // el orden de WebGL: +x, -x, +y, -y, +z, -z
// Todo lo que cambia parejo en la pantalla (el rayo, el grano, el rumbo) lo calculan los tres vértices y no cada punto.
const VS = `attribute vec2 a; uniform vec2 uT, uC; uniform vec3 uFr, uDe, uAr; uniform vec4 uRu; varying vec3 v; varying vec2 gr, k;
void main() { vec2 p = a * uT + uC; v = uFr + uDe * p.x + uAr * p.y; k = vec2(p.x, v.z * uDe.x - v.x * uDe.z); gr = (a * 0.5 + 0.5) * uRu.zw + uRu.xy; gl_Position = vec4(a, 0.0, 1.0); }`;
// Se compila una variante por cada combinación que el lugar puede necesitar (claveDe()), al cargarlo: HAYB 0 sin luz que cambia, 1 tubo, 2 baliza;
// GRANO piso con piedritas; EX explosión. Así el celular no paga lo que no se ve, y en la partida solo se cambia de una a otra ya lista.
// uZ trae horneado al cargar lo que no cambia (horno()): r = distancia, g = cuánta bruma se mueve ahí, b = es piso y a = cuánto grano.
// La bruma son dos capas que van despacio. La capa de la linterna (l), sin su velo y por la distancia al cuadrado, dice de qué color es cada cosa (alb):
// con eso la explosión alumbra de verdad. nr = para dónde mira cada piedrita: cada luz la alumbra por su lado (1 + nr · hacia la luz / alto de la luz).
// Notas del sombreador, en el orden de su código (van aquí porque el texto del sombreador se publica tal cual):
// · el cielo viene comprimido y se le ven bandas: se revuelven los vecinos
// · z² / (z² + cerca)
// · f a la 14: el resplandor en la bruma
// · de lejos la linterna ya no dice el color: sale del brillo de la foto
// · cae más rápido que el cuadrado: lo cercano se enciende y el techo del fondo casi no
// · el rumbo de r, sin atan
// · la curva de película y la de la pantalla, juntas: a 0,2 de 255 de las exactas
const FS = `precision highp float; varying vec3 v; varying vec2 gr, k;
uniform samplerCube uA, uB, uL, uZ; uniform sampler2D uR, uP; uniform vec3 uMira, uAz, uLin, uTiro, uFue; uniform vec4 uBri, uGiro, uPiso, uEx, uCono, uNu; uniform float uRumbo, uVelo, uBruma; uniform vec2 uCorre, uTm;
void main() {
  vec3 r = v * inversesqrt(dot(v, v)); mediump vec4 az = texture2D(uR, gr) - 0.5, Z = textureCube(uZ, r); float m = dot(r, uMira);
#if HAYB == 2 || defined(EX)
  float z = exp2(Z.r * 7.321928 - 1.0), zz = z * z;
#endif
  vec3 a = textureCube(uA, r).rgb;
  if (Z.r > 0.96) { mediump vec3 j = textureCube(uA, r + az.gba * 0.014).rgb - a; a += j * step(max(abs(j.r), max(abs(j.g), abs(j.b))), 0.0105); }
  a *= a * a * 4.0;
  vec3 l = textureCube(uL, r).rgb; l *= l * l * 4.0;
  float tono = 1.0, aqui = 1.0; vec2 nr = vec2(0.0);
#ifdef GRANO
  if (Z.a > 0.02) {
    float t = -1.6 / r.y; vec2 w = r.xz * (t * uPiso.y); mediump vec3 u = texture2D(uP, w, -0.5).rgb - 0.5, q = texture2D(uP, w.yx * 0.34 + 0.31).rgb - 0.5;
    nr = (u.rg + q.gr * 0.5) * (uPiso.x * Z.a); tono = 1.0 + (u.b + q.b * 0.7) * (uPiso.z * Z.a);
    aqui = max(0.0, tono * (1.0 - dot(nr, r.xz) * min(t * 0.8125, 2.1125 + r.y * r.y * 1.2))); a *= max(0.0, tono * (1.0 - dot(nr, uCorre)));
  }
#endif
#if HAYB == 1
  vec3 b = textureCube(uB, r).rgb; a += b * b * b * uBri.rgb * tono;
#elif HAYB == 2
  vec3 b = textureCube(uB, r).rgb; vec2 h = r.xz * z - uGiro.xy; float d = inversesqrt(dot(h, h) + 0.002), e = dot(h, uGiro.zw) * (d - 0.05 * d * d); bool rojo = e > 0.0; e *= e; e *= e * e;
  b *= b * b * 4.0 * ((rojo ? uBri.rgb : uAz) * e + 0.03);
  #ifdef GRANO
  b *= max(0.0, 0.55 + 0.45 * tono - dot(nr, h) * min(0.36, 1.56 * d));
  #endif
  a += b / (1.0 + dot(b, vec3(0.1667)));
#endif
  mediump vec2 c = clamp(m * uCono.xz + uCono.yw, 0.0, 1.0); c *= c * (3.0 - 2.0 * c); vec3 luz = uLin * (c.x * (0.62 + 0.38 * c.y) + 0.03);
  if (uTiro.x > 0.0) { m = max(0.0, m); luz += uTiro * ((uTm.x + (1.0 - uTm.x) * m * m) / (1.0 + uTm.y * 4.0 * exp2(Z.r * -14.643856))); }
  a += l * (luz * aqui);
#ifdef EX
  float i = inversesqrt(dot(uEx.xyz, uEx.xyz)), f = max(0.0, dot(r, uEx.xyz) * i), D = f * f; D *= D * D; D *= D * f * f; D *= min(1.0, z * i) * uBruma; vec3 halo = uFue * D;
  if (Z.r < 0.96) {
    float pi = Z.b, lejos = min(6.0 - 6.25 * Z.r, 1.0); vec3 L = uEx.xyz - r * z, alb = max(l - uVelo, 0.0) * (zz + zz * (z * 0.625 - 1.0) * pi); D = dot(L, L); i = inversesqrt(D); vec2 s = clamp(z * vec2(0.2857, 0.25) - vec2(0.7143, 1.25), 0.0, 1.0); s *= s * (3.0 - 2.0 * s);
    f = mix(0.5 - 0.5 * dot(r, L) * i, max(0.0, L.y * i + dot(nr, L.xz) * min(0.5, 1.3 * i)), pi);
    alb = min(mix(vec3(dot(alb, vec3(0.333))), alb, 0.75 - 0.6 * s.x), uPiso.w * 3.0); alb = mix(alb, uPiso.w * (0.15 + min(a * 5.0, 1.2)), s.y);
    a += uFue * alb * (f * lejos * lejos * (3.0 - 2.0 * lejos) / (D * (1.0 + D * 0.055) + 1.6));
  }
  a += halo;
#endif
  if (Z.g > 0.03) {
    float g = uRumbo + k.x * k.y / (k.y * k.y + 0.28125 * k.x * k.x + 0.0001); g -= 6.283185 * floor(g * 0.1591549 + 0.5);
    vec4 n = vec4(g, r.y, g, r.y) * vec4(0.496, 1.1, 1.184, 2.5) + uNu; a *= 1.0 + (texture2D(uR, n.xy).r + texture2D(uR, n.zw).r - 1.0) * Z.g;
  }
  a = sqrt(a); a = min(a * (0.578027 + a * (0.808987 + 10.306726 * a)) / (1.0 + a * (1.502504 + a * (0.873484 + 10.16424 * a))), 1.0);
  a += az.g * (0.030 - 0.018 * a.g) + az.gba * (0.009 * clamp(Z.r * 4.0 - 2.63, 0.0, 1.0) * clamp(1.714 - 2.857 * a.g, 0.0, 1.0)); gl_FragColor = vec4(a, 1.0);
}`;
const UNI = ['uFr', 'uDe', 'uAr', 'uT', 'uC', 'uRu', 'uMira', 'uAz', 'uLin', 'uTiro', 'uFue', 'uBri', 'uGiro', 'uPiso', 'uEx', 'uCono', 'uNu', 'uRumbo', 'uVelo', 'uBruma', 'uCorre', 'uTm'];

let gl = null, lienzo = null, progs = {}, op = {}, roto = false, turno = 0, pidiendo = '', plana = null, planaId = '', visible = false;
let lugar = null;                      // { id, f (ficha), A, B, L, Z, mini }
export const medidas = { px: 0, ms: 0, kb: 0 };
/** Para las pruebas sin navegador: { contexto, lienzo, leer }. */
export function preparar(o) { op = o || {}; roto = false; gl = null; lugar = null; grano = null; progs = {}; }

function abrir() {
  if (gl || roto) return !!gl;
  try {
    lienzo = op.lienzo || document.createElement('canvas'); lienzo.id = 'mundo';
    const o = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
    gl = op.contexto || lienzo.getContext('webgl2', o) || lienzo.getContext('webgl', o);
    if (!gl) throw new Error('sin WebGL');
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    ruido();
    if (lienzo.addEventListener) lienzo.addEventListener('webglcontextlost', (e) => { if (e.preventDefault) e.preventDefault(); gl = null; grano = null; progs = {}; lugar = null; pidiendo = ''; mostrar(false); if (lienzo.remove) lienzo.remove(); });
    const v = !op.contexto && document.getElementById('view'); if (v && v.before) v.before(lienzo);
    return true;
  } catch (e) { try { console.warn('[mundo 3D] sin WebGL:', e && e.message); } catch (x) { /* nada */ } gl = null; roto = true; return false; }
}
/** Qué variantes puede necesitar un lugar: HAYB (0 a 2) + 3 si hay grano + 6 si hay explosión. */
const claveDe = (f, g, ex) => (f.parpadeo ? (f.parpadeo.tipo === 'baliza' ? 2 : 1) : 0) + (g ? 3 : 0) + (ex ? 6 : 0);
/**
 * Compila las variantes de un lugar mientras bajan sus fotos. Se piden todas y se espera a que el celular las tenga (si sabe hacerlo aparte, sin
 * trabar la pantalla; si no, una por cuadro). false = ni la más simple sirve. Un contexto perdido no cuenta como falla: lo vuelve a pedir dibujar().
 */
async function compilar(f) {
  const g = gl, hay = progs, sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); return x; }, nuevas = [], ext = g.getExtension && g.getExtension('KHR_parallel_shader_compile');
  for (const gra of f.piso && f.piso.fuerza && (grano || rend.escalon < 2) ? [0, 1] : [0]) for (const ex of [0, 1]) {
    const k = claveDe(f, gra, ex); if (hay[k]) continue; const p = g.createProgram(), s = [sh(g.VERTEX_SHADER, VS), sh(g.FRAGMENT_SHADER, `#define HAYB ${k % 3}\n${gra ? '#define GRANO\n' : ''}${ex ? '#define EX\n' : ''}` + FS)];
    for (const x of s) g.attachShader(p, x); g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); nuevas.push({ k, p, s }); if (!ext) { await cuadro(); if (gl !== g) return true; }
  }
  for (const { k, p, s } of nuevas) {
    for (let i = 0; ext && i < 600 && !g.getProgramParameter(p, ext.COMPLETION_STATUS_KHR); i++) { await cuadro(); if (gl !== g) return true; }
    if (g.getProgramParameter(p, g.LINK_STATUS)) {
      const U = {}; for (const n of UNI) U[n] = g.getUniformLocation(p, n); g.useProgram(p);
      ['uA', 'uB', 'uL', 'uZ', 'uR', '', 'uP'].forEach((n, i) => { const u = n && g.getUniformLocation(p, n); if (u) g.uniform1i(u, i); }); hay[k] = { p, U };
    } else if (!g.isContextLost()) try { console.warn('[mundo 3D] variante', k, g.getProgramInfoLog(p), g.getShaderInfoLog(s[1])); } catch (e) { /* nada */ }
    for (const x of s) g.deleteShader(x); await cuadro(); if (gl !== g) return true;
  }
  return !!hay[claveDe(f, 0, 0)] || g.isContextLost();
}
/** Muchos celulares terminan de compilar en el primer dibujo: se hace aquí, en un cuadrito de 1 × 1 que no se ve, y no cuando suena la primera explosión. */
async function estrenar(l) {
  const g = gl, t = g.createTexture(), b = g.createFramebuffer(); g.activeTexture(g.TEXTURE5); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, null);
  for (const gra of [0, 1]) for (const ex of [0, 1]) {
    const q = progs[claveDe(l.f, gra, ex)]; if (!q || q.ya) continue; q.ya = true; atar(l); g.bindFramebuffer(g.FRAMEBUFFER, b); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    g.viewport(0, 0, 1, 1); g.useProgram(q.p); g.drawArrays(g.TRIANGLES, 0, 3); g.bindFramebuffer(g.FRAMEBUFFER, null); await cuadro(); if (gl !== g) return;
  }
  g.deleteFramebuffer(b); g.deleteTexture(t);
}
function atar(l) { for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_CUBE_MAP, l['ABLZ'[i]] || l.L); } }
// una textura chica hecha aquí: R = nubes que se repiten; G, B y A = grano de la imagen
function ruido() {
  const n = 128, d = new Uint8Array(n * n * 4); let s = 9; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, g = [8, 16, 32, 64].map((k) => ({ k, v: Array.from({ length: k * k }, az) }));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let r = 0, a = 0.5;
    for (const { k, v } of g) { const X = x / n * k, Y = y / n * k, i = X | 0, j = Y | 0; let u = X - i, w = Y - j; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); const q = (p, o) => v[((j + o) % k) * k + (i + p) % k]; r += a * ((q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - w) + (q(0, 1) * (1 - u) + q(1, 1) * u) * w); a *= 0.5; }
    const o = (y * n + x) * 4; d[o] = 255 * Math.min(1, Math.max(0, (r / 0.9375 - 0.5) * 1.7 + 0.5)); for (let k = 1; k < 4; k++) d[o + k] = az() * 255;
  }
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
}

/**
 * El grano del piso, hecho aquí: piedritas apretadas que se repiten. R y G = para dónde mira cada punto; B = qué tan clara es cada una.
 * Con mipmaps: de lejos se promedian y queda el piso liso de la foto, sin titilar al girar.
 */
let grano = null;
async function piedras() {
  if (grano || rend.escalon > 1) return; const n = 256, H = new Float32Array(n * n), T = new Float32Array(n * n); let s = 77; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [c, al, to, hay] of [[30, 1, 1, 0.62], [64, 0.45, 0.6, 1]]) { // las grandes, salteadas, y entre ellas las chicas
    const e = n / c, g = []; for (let i = 0; i < c * c; i++) g.push([az(), az(), az() < hay ? 0.4 + 0.6 * az() : 0, az() ** 3 - 0.3, 0.8 + 0.9 * az(), az() * 0.9 - 0.45]);
    for (let y = 0; y < n; y++) { if (y % 16 === 15) { await cuadro(); if (!gl) return; } for (let x = 0; x < n; x++) {
      const X = x / e, Y = y / e, i = X | 0, j = Y | 0, k = y * n + x; let m = 9, q = null; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const w = g[((j + v + c) % c) * c + (i + u + c) % c], a = i + u + w[0] - X, b = j + v + w[1] - Y, d = (a * a + b * b + 2 * w[5] * a * b) * w[4]; if (w[2] && d < m) { m = d; q = w; } }
      const f = q ? Math.max(0, 1 - m * 1.9) : 0, h = al * (q ? q[2] : 0) * Math.sqrt(f); if (h > H[k]) { H[k] = h; T[k] = to * q[3] * Math.min(1, f * 3); }
    } }
  }
  for (let k = 0; k < n * n; k++) { H[k] += 0.14 * az(); T[k] += (az() - 0.5) * 0.5; }
  const d = new Uint8Array(n * n * 4), r = (x, y) => H[((y + n) % n) * n + (x + n) % n], b = (v) => Math.max(0, Math.min(255, 127.5 + 127.5 * v));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; d[o] = b((r(x - 1, y) - r(x + 1, y)) * 0.9); d[o + 1] = b((r(x, y - 1) - r(x, y + 1)) * 0.9); d[o + 2] = b(T[y * n + x]); d[o + 3] = 255; }
  grano = gl.createTexture(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, grano); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); // un solo nivel por lectura: con dos, o con filtro para mirar de lado, se ve casi igual y cuesta 10 a 20 % más; lo nítido de lejos lo da el -0.5 del dibujo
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
async function cubo(id, letra, lado, mini, cada) {
  const im = await Promise.all(CARAS.map((c) => imagen(`mundo/${id}/${letra}${c}.avif`)));
  const t = gl.createTexture(), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: false }); c.width = c.height = lado;
  for (let i = 0; i < 6; i++) {
    await cuadro(); if (!gl) throw new Error('perdido');
    const q = im[i]; let s = q; if (q.width !== lado) { x.imageSmoothingQuality = 'high'; x.drawImage(q, 0, 0, lado, lado); s = c; }
    subir(t, i, s); if (mini) mini[i] = resumen(q); if (cada) await cada(i, q); if (q.close) q.close();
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
/** La distancia de cada uno de esos 16 × 16 cuadros, en metros. */
function cerca(k, n) { const r = new Float32Array(256), e = n / 16; for (let j = 0; j < 256; j++) { let s = 0; for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) s += k[(((j >> 4) + (v + 0.5) / 4) * e | 0) * n + (((j & 15) + (u + 0.5) / 4) * e | 0)]; r[j] = 0.5 * Math.pow(160, s / 4080); } return r; }
async function distancia(id) {
  const q = await imagen(`mundo/${id}/z.avif`), n = q.height, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true });
  const orden = 'nesoud', px = []; for (let i = 0; i < 6; i++) { x.drawImage(q, orden.indexOf(CARAS[i]) * n, 0, n, n, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data, k = new Uint8Array(n * n); for (let j = 0; j < k.length; j++) k[j] = d[j * 4]; px.push(k); }
  if (q.close) q.close(); return { n, px, libre: caminos(px, n) };
}
const suave = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/**
 * Lo que no cambia en todo el juego se calcula una vez, al cargar, y va en la misma textura de la distancia: cuánta bruma se mueve en cada punto, qué es
 * piso y qué piso lleva grano (los charcos no: los delata la capa de la linterna).
 */
function horno(z, f) {
  const n = z.n, D = new Float32Array(256), N = new Float32Array(256), lz = new Float32Array(256), b = [], g = [], c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < 256; i++) { D[i] = 0.5 * Math.pow(160, i / 255); N[i] = 255 * (f.bruma || 0) * suave(3, 26, D[i]); lz[i] = (i / 255) ** 3 * 4; }
  const alto = (i, u, v) => { const s = (u + 0.5) * 2 / n - 1, t = (v + 0.5) * 2 / n - 1; return (i === 2 ? 1 : i === 3 ? -1 : -t) / Math.sqrt(1 + s * s + t * t); }, leerCara = (q) => { x.imageSmoothingQuality = 'high'; x.drawImage(q, 0, 0, n, n); return x.getImageData(0, 0, n, n).data; }, piso = f.piso || NADA, S = piso.seco || SECO, ve = f.velo || 0;
  return {
    linterna: async (i, q) => { // piso y grano
      const B = b[i] = new Uint8Array(n * n), G = g[i] = new Uint8Array(n * n); if (i === 2) return; const d = leerCara(q), P = z.px[i]; await cuadro();
      for (let v = i === 3 ? 0 : n >> 1; v < n; v++) for (let u = 0; u < n; u++) {
        const k = v * n + u, y = alto(i, u, v), m = D[P[k]], t = 1.6 / Math.max(-y, 0.03), pi = suave(0.25, 0.08, Math.abs(t - m) / t); if (!pi) continue; B[k] = 255 * pi + 0.5;
        const s = (Math.max(lz[d[k * 4]] - ve, 0) + Math.max(lz[d[k * 4 + 1]] - ve, 0) + Math.max(lz[d[k * 4 + 2]] - ve, 0)) * 0.333 * m * m * (1 - pi + pi * m / 1.6); G[k] = 255 * pi * suave(0.05, 0.09, -y) * suave(S[0], S[1], s) * (1 - suave(S[2], S[3], s)) + 0.5;
      }
    },
    sacar: async () => {
      const t = gl.createTexture(), o = new Uint8Array(n * n * 4);
      for (let i = 0; i < 6; i++) {
        const P = z.px[i], B = b[i], G = g[i]; for (let k = 0, v = 0; v < n; v++) for (let u = 0; u < n; u++, k++) { const y = N[P[k]] && Math.abs(alto(i, u, v)); o[k * 4] = P[k]; o[k * 4 + 1] = y && y < 0.55 ? N[P[k]] * suave(0.55, 0.02, y) + 0.5 : 0; o[k * 4 + 2] = B[k]; o[k * 4 + 3] = G[k]; }
        gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0); gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, o); await cuadro(); if (!gl) throw new Error('perdido');
      }
      c.width = c.height = 1; filtro(gl.TEXTURE_CUBE_MAP); return t;
    },
  };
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
    const pg = compilar(f).catch(() => !gl), z = await distancia(id), ho = horno(z, f); nuevo.z = z; nuevo.zm = z.px.map((k) => cerca(k, z.n)); const gr = piedras().catch(() => { /* sin grano */ }); nuevo.L = await cubo(id, 'c', f.ladoC, null, ho.linterna); if (f.parpadeo) nuevo.B = await cubo(id, 'b', f.ladoC, nuevo.miniB = []); nuevo.A = await cubo(id, 'a', l, mini); nuevo.Z = await ho.sacar(); await gr;
    if (!await pg) { roto = true; gl = null; progs = {}; if (mio === turno) { lugar = { id, f }; pidiendo = ''; } return; } if (gl && mio === turno) await estrenar(nuevo);
    if (mio !== turno || !gl) { if (gl) for (const k of 'ZLBA') if (nuevo[k]) gl.deleteTexture(nuevo[k]); return; }
    lugar = nuevo; pidiendo = ''; const c = [0, 0, 0]; let p = 0; for (let i = 0; i < 24; i++) { const a = i * 0.2618; mira(lugar.mini, Math.sin(a), i & 1 ? -0.25 : -0.5, Math.cos(a), c); p += (c[0] + c[1] + c[2]) / 72; } nuevo.piso = p;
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
  luces(f, t); const x = est.ex, g = f.piso || NADA, gra = grano && e < 2 && g.fuerza, q = progs[claveDe(f, gra, x.k > 0)] || progs[claveDe(f, 0, x.k > 0)] || progs[claveDe(f, 0, 0)], U = q && q.U; if (!q) { mostrar(false); return false; } // nunca se compila aquí; sin ninguna es que se acaba de perder el contexto
  gl.viewport(0, 0, w, h); gl.useProgram(q.p); atar(lugar);
  gl.uniform2f(U.uT, W / 2 / cam.focal, H / 2 / cam.focal); gl.uniform2f(U.uC, (W / 2 - cam.cx) / cam.focal, (cam.cy - H / 2) / cam.focal);
  gl.uniform3f(U.uFr, cam.fx, cam.fy, cam.fz); gl.uniform3f(U.uDe, cam.rx, 0, cam.rz); gl.uniform3f(U.uAr, cam.ux, cam.uy, cam.uz); gl.uniform1f(U.uRumbo, Math.atan2(-cam.rz, cam.rx));
  // la linterna va con la mano: llega un instante después que la vista
  mx += (Math.max(-0.10, Math.min(0.10, -aim.deltaYaw * 2.5)) - mx) * 0.18; my += (Math.max(-0.08, Math.min(0.08, -aim.deltaPitch * 2.5)) - my) * 0.18;
  const a = mx + 0.012 * Math.sin(t * 0.9), b = my - 0.035 + 0.008 * Math.sin(t * 1.3), n = Math.hypot(1, a, b), T = t % 1000, c = f.linterna, c0 = Math.cos(c.ancho), c1 = Math.cos(c.ancho * 0.45), v = est.tiro * f.tiro;
  gl.uniform3f(U.uMira, (cam.fx + cam.rx * a + cam.ux * b) / n, (cam.fy + cam.uy * b) / n, (cam.fz + cam.rz * a + cam.uz * b) / n);
  gl.uniform4f(U.uRu, T * 7.13 % 1, T * 3.71 % 1, w / 128, h / 128); gl.uniform4f(U.uNu, T * 0.006 % 1, T * 0.0021 % 1, -T * 0.0095 % 1, 0);
  gl.uniform3f(U.uLin, c.color[0] * est.lint, c.color[1] * est.lint, c.color[2] * est.lint); gl.uniform4f(U.uCono, 1 / (c1 - c0), -c0 / (c1 - c0), 1 / (1 - c1), -c1 / (1 - c1)); gl.uniform3f(U.uTiro, v, v * 0.8, v * 0.55); gl.uniform2f(U.uTm, f.lados ?? 0.1, f.cerca ?? 6);
  if (lugar.B) { const s = est.gira ? 1 : 4; gl.uniform4f(U.uBri, est.b[0] * s, est.b[1] * s, est.b[2] * s, 0); if (est.gira) { gl.uniform3f(U.uAz, est.b2[0], est.b2[1], est.b2[2]); gl.uniform4f(U.uGiro, est.en[0], est.en[1], est.en[2], est.en[3]); } }
  if (gra) { const o = corre(); gl.uniform2f(U.uCorre, o[0] * 1.8, o[1] * 1.8); } gl.uniform4f(U.uPiso, gra || 0, g.escala || 2, g.tono || 0, f.claro || 1);
  if (x.k > 0) { const s = x.k * 8 / (0.6 + (f.claro || 1)); gl.uniform4f(U.uEx, x.x, x.y, x.z, 0); gl.uniform3f(U.uFue, x.c[0] * s, x.c[1] * s, x.c[2] * s); gl.uniform1f(U.uVelo, f.velo || 0); gl.uniform1f(U.uBruma, f.bruma * 0.02); }
  gl.drawArrays(gl.TRIANGLES, 0, 3); mostrar(true); if (op.alDibujar) op.alDibujar();
  medidas.ms += (performance.now() - t0 - medidas.ms) * 0.05; return true;
}
let mx = 0, my = 0;
const NADA = {}, SECO = [-2, -1, 900, 999], SIN_CORRE = [0.22, -0.16];
/** Hacia dónde cae la sombra de una figura en este lugar: [x, z], metros por metro de alto. Sin lugar, la de siempre. */
export function corre() { return (visible && lugar && lugar.f.corre) || SIN_CORRE; }
/**
 * Cómo está la luz en este instante. b: la luz que parpadea; gira: es una baliza, y entonces b = su lado rojo, b2 = el azul y
 * en = dónde está (x, z) y hacia dónde apunta; lint: linterna; tiro: fogonazo; ex: la explosión (sitio, fuerza y color).
 */
export const est = { b: [0, 0, 0], b2: [0, 0, 0], en: [0, 0, 0, 1], gira: false, lint: 1, tiro: 0, ex: { x: 0, y: -0.7, z: 1, k: 0, c: [1, 0.72, 0.42] }, fijo: null };
const DURA = 550; let boomT = -1e9, boomK = 0; // si tiene que esperar turno (destelloMayor), mientras tanto alumbra poco
/**
 * Una explosión en (x, z), en metros: alumbra el lugar, las figuras y el arma durante medio segundo. Entra en el límite de 3 destellos por
 * segundo (armas/destello.js) y manda sobre los tiros: el fogonazo que sigue se queda sin destello. Sin destellos, un resplandor leve y lento.
 */
export const avisos = { estallido: null }; // lo pone armas3d/encender.js: el arma mide su luz una vez por segundo y se perdería la explosión
export function estallido(x, z, k) {
  const t = performance.now(), e = destelloMayor(), v = Math.max(0, Math.min(1.5, k === undefined ? 1 : k)) * (e < 0 || !destellosFuertes() ? 0.15 : 1);
  if (!(v > 0) || (boomK * caida(t) / (est.ex.x * est.ex.x + est.ex.z * est.ex.z + 9) > v / (x * x + z * z + 9))) return; // sigue viéndose la más fuerte de las dos
  boomT = t + Math.max(0, e); boomK = v; est.ex.x = x; est.ex.z = z;
  if (avisos.estallido) avisos.estallido(Math.max(0, e) + DURA);
}
function caida(t) { const u = (t - boomT) / DURA; return u < 0 && boomK > 0 && u > -1 ? 0.12 : u < 0 || u >= 1 ? 0 : (boomK <= 0.3 ? Math.min(1, u * 5) : 1) * (1 - u) * (1 - u); }
function luces(f, t) {
  const x = est.ex, q = caida(performance.now()); if (est.fijo) Object.assign(x, est.fijo); else { x.k = boomK * q; x.c[1] = 0.46 + 0.20 * q; x.c[2] = 0.17 + 0.23 * q; } // de blanco cálido a naranja
  est.tiro = Math.min(1.2, luzDisparo()) * (1 - 0.7 * Math.min(1, x.k));
  const fa = f.linterna.falla ? parpadeo(t + 7.3, 0.35) : 1; est.lint = f.linterna.fuerza * fa;
  const p = f.parpadeo; est.gira = !!p && p.tipo === 'baliza'; if (!p) return;
  if (est.gira) { const a = t * p.vel * (destellosFuertes() ? 1 : 0.5); est.en[0] = p.en[0]; est.en[1] = p.en[1]; est.en[2] = Math.sin(a); est.en[3] = Math.cos(a); for (let i = 0; i < 3; i++) { est.b[i] = p.color[i]; est.b2[i] = p.color2[i]; } } // roja por un lado y azul por el otro, sin mezclarse; cada punto ve 1,3 cambios por segundo
  else { const k = parpadeo(t); for (let i = 0; i < 3; i++) est.b[i] = p.color[i] * k / 0.97; } // tubo que falla
}

// ---------------------------------------------------------------- luz del lugar para el arma y los zombis
const M = { d: new Uint8ClampedArray(32 * 18 * 4), w: 32, h: 18, n: 0 }; let ultM = 0, vivo = true; // vivo = false: a quien pide la luz una vez por segundo se le da el promedio de la baliza y sin explosión; si no, se le quedaba pegado un color
/** Color (luz lineal) hacia una dirección del mundo (de largo 1), con lo que parpadea y la explosión. */
export function luzHacia(x, y, z, o) {
  const k = mira(lugar.mini, x, y, z, o), x1 = est.ex, hay = lugar.miniB && lugar.miniB[0], d = lugar.zm ? lugar.zm[k >> 8][k & 255] : 8;
  if (hay) { mira(lugar.miniB, x, y, z, colB); if (est.gira) { if (vivo) baliza(x * d, z * d, cB); else for (let i = 0; i < 3; i++) cB[i] = (est.b[i] + est.b2[i]) * 0.16; for (let i = 0; i < 3; i++) o[i] += colB[i] * cB[i]; } else for (let i = 0; i < 3; i++) o[i] += colB[i] * est.b[i]; }
  if (vivo && x1.k > 0.01) { // lo que alumbra alrededor y, mirando hacia ella, la bola misma
    const a = x1.x - x * d, b = x1.y - y * d, c = x1.z - z * d, D = a * a + b * b + c * c, h = x1.x * x1.x + x1.y * x1.y + x1.z * x1.z, m = Math.max(0, (x * x1.x + y * x1.y + z * x1.z) / Math.sqrt(h)), v = x1.k * (d < 60 ? 5 * (0.5 - 0.5 * (x * a + y * b + z * c) / Math.sqrt(D)) / (D * (1 + D * 0.055) + 1.6) : 0) + x1.k * 9 * m * m * m * m / (h + 4);
    for (let i = 0; i < 3; i++) o[i] += v * x1.c[i];
  }
  return o;
}
/** Qué le llega de la baliza a un punto del piso: el mismo giro del dibujo. */
function baliza(x, z, o) { x -= est.en[0]; z -= est.en[1]; const c = (x * est.en[2] + z * est.en[3]) / (Math.hypot(x, z) + 0.05), d = c * c * c * c * c * c, b = c > 0 ? est.b : est.b2; for (let i = 0; i < 3; i++) o[i] = b[i] * d + 0.03; return o; }
function mira(mini, x, y, z, o) {
  const X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z); let c, s, t;
  if (Z >= X && Z >= Y) { c = z > 0 ? 4 : 5; s = (z > 0 ? x : -x) / Z; t = -y / Z; } else if (X >= Y) { c = x > 0 ? 0 : 1; s = (x > 0 ? -z : z) / X; t = -y / X; } else { c = y > 0 ? 2 : 3; s = x / Y; t = (y > 0 ? z : -z) / Y; }
  const d = mini[c], i = (Math.min(15, ((t + 1) * 8) | 0) * 16 + Math.min(15, ((s + 1) * 8) | 0)) * 4; for (let k = 0; k < 3; k++) { const v = d[i + k] / 255; o[k] = v * v * v * 4; } return c * 256 + i / 4; // qué cara y qué cuadrito
}
const col = [0, 0, 0], colB = [0, 0, 0], cB = [0, 0, 0];
/** Lo mismo que camera.js > muestraColor, pero del lugar: así el arma toma la luz de donde está. null si no hay lugar. */
export function muestra() {
  if (!visible || !lugar || !lugar.mini) return null;
  const ah = performance.now(), va = ah - ultM; if (va < (est.ex.k > 0.02 ? 50 : est.gira ? 110 : 200) && M.n) return M; ultM = ah; vivo = va < 350;
  const tx = cam.W / 2 / cam.focal, ty = cam.H / 2 / cam.focal, g = lugar.f.brazo || 1.6;
  for (let j = 0; j < 18; j++) for (let i = 0; i < 32; i++) {
    const a = ((i + 0.5) / 16 - 1) * tx * 1.3, b = (1 - (j + 0.5) / 9) * ty * 1.3; luzHacia(cam.fx + cam.rx * a + cam.ux * b, cam.fy + cam.uy * b, cam.fz + cam.rz * a + cam.uz * b, col);
    const o = (j * 32 + i) * 4; for (let k = 0; k < 3; k++) M.d[o + k] = 255 * Math.pow(Math.min(1, col[k] * g), 1 / 2.2); M.d[o + 3] = 255;
  }
  vivo = true; M.n++; return M;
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
  vivo = false; luzHacia(x, -1.6 / d, z, col); vivo = true; const l = (col[0] + col[1] + col[2]) / 3 + 1e-5, m = Math.max(0.55, Math.min(1.9, Math.pow(l / (lugar.piso + 1e-5), 0.55)));
  const q = Math.max(0, Math.min(1, (x * cam.fx + z * cam.fz - 0.90) / 0.08)), t = est.lint * q * 1.5 / (1 + d * d / 60) / (1 + 0.16 * Math.max(0, d - 4)), c = lugar.f.linterna.color; // desde 4 m la linterna alumbra menos: de lejos manda el color del sitio
  for (let k = 0; k < 3; k++) o.l[k] = m * (0.2 + 0.8 * Math.min(2.2, col[k] / l)) + t * c[k];
  const X = x * d, Z = z * d, e = est.ex;
  if (est.gira) { baliza(X, Z, cB); const g = 1.1 / (1 + ((X - est.en[0]) ** 2 + (Z - est.en[1]) ** 2) / 45); for (let k = 0; k < 3; k++) o.l[k] += g * (cB[k] - 0.03); }
  if (e.k > 0) { const g = e.k * 9 / ((X - e.x) ** 2 + (Z - e.z) ** 2 + 2.5); for (let k = 0; k < 3; k++) o.l[k] += g * e.c[k]; }
  if (est.tiro > 0) { const g = est.tiro * 0.15 / (1 + d * d / 16); o.l[0] += g; o.l[1] += g * 0.8; o.l[2] += g * 0.55; } // el resto del fogonazo ya se lo pone armas3d/luz.js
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
