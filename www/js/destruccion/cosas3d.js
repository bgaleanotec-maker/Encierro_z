// El barril, la caja y el muro en 3D, en el mismo WebGL de las armas (armas3d/visor.js).
//
// No se pintan en cada cuadro: a cada cosa se le toma una foto con la cámara de ese momento, y la foto se copia con la
// inclinación que le toca mientras no cambien de forma visible el ángulo, la distancia, la luz o los daños. Así un cuadro
// normal cuesta una copia por cosa, como la lámina de antes, y se ordena igual con zombis y rivales. Las fotos viven en
// un solo lienzo 2D (album) y se toman antes de que las figuras usen el lienzo compartido.
import { cam, OJO } from '../world.js';
import * as Visor from '../armas3d/visor.js';
import * as Lugar from '../mundo3d/vista.js';
import { luzDisparo } from '../armas/destello.js';
import { calidad } from '../armas/calidad.js';
import * as Sitio from './sitio.js';
import * as He from './hechuras.js';

export const DANOS = 24;              // balazos que se ven a la vez en una cosa
const LADO = 1024, MARGEN = 60;       // álbum; cuánto más allá de la pantalla llega una foto (px)
let CORRE = Lugar.corre();            // hacia dónde cae la sombra, como en armas3d/figuras.js
let I = null, T = null, paso = 0, espera = 0, R = null, album = null, actx = null, listas = false;
export const medidas = { fotos: 0, ms: 0, triangulos: 0 };

// ---------------------------------------------------------------- cómo se ven
const VERT = `attribute vec2 aE; varying vec3 vL, vW, vN, vNl; varying vec2 vU, vE; uniform mat4 uMu;
void main() { vL = position; vNl = normal; vE = aE; vU = uv; vec4 w = uMu * vec4(position, 1.0); vW = w.xyz; vN = mat3(uMu) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// uH: daños [x, y, z, radio] en la cosa. En el muro z = 99 es un hueco que lo atraviesa, inclinado como iba la bala (uD).
// Notas del sombreador, en el orden de su código (van aquí porque el texto del sombreador se publica tal cual):
// · cuánto falta para tocar concreto: > 0 dentro de un hueco
// · se entra por el hueco siguiendo la mirada hasta tocar concreto o salir al otro lado
// · el filo queda descascarado
// · varilla oxidada
// · por dentro: cemento áspero con la grava a la vista
// · piedras de 1 a 3 cm
// · pintura saltada, hundido y el hueco
// · la madera se abre a lo largo
// · el filo del rasgón, mordido con ruido: lámina pelada y tiznada
// · la pintura brilla; el óxido no
// · madera recién abierta: clara y con fibras
// · relieve
// · el revelado del sitio: su color, su contraste y su brillo
// · uTe: cuánto tapa de la luz que viene de todo el techo
const FRAG = `precision highp float; varying vec3 vL, vW, vN, vNl; varying vec2 vU, vE;
uniform sampler2D uT; uniform vec4 uSit; uniform vec3 uTin, uAmb[6], uL, uSol, uFu, uFuP, uOjo; uniform vec4 uN, uH[${DANOS}]; uniform vec2 uD[${DANOS}]; uniform int uNH; uniform float uQ, uRel, uEsc;
float az(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ru(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(az(i), az(i + vec3(1, 0, 0)), f.x), mix(az(i + vec3(0, 1, 0)), az(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(az(i + vec3(0, 0, 1)), az(i + vec3(1, 0, 1)), f.x), mix(az(i + vec3(0, 1, 1)), az(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec3 amb(vec3 n) { vec3 q = n * n; return q.x * (n.x > 0.0 ? uAmb[0] : uAmb[1]) + q.y * (n.y > 0.0 ? uAmb[2] : uAmb[3]) + q.z * (n.z > 0.0 ? uAmb[4] : uAmb[5]); }
#ifdef MURO
vec3 haciaC; 
float vacio(vec3 p) {
  float n = 0.62 + 0.48 * ru(p * 21.0) + 0.24 * ru(p * 57.0), m = -1.0;
  for (int i = 0; i < ${DANOS}; i++) { if (i >= uNH) break; vec3 q = p - uH[i].xyz; if (uH[i].z > 50.0) q = vec3(p.xy - uH[i].xy - uD[i] * p.z, 0.0); float d = uH[i].w * n - length(q); if (d > m) { m = d; haciaC = q; } }
  return m;
}
#endif
float curva(float a) { a *= 0.72; return pow(clamp(a * (2.51 * a + 0.03) / (a * (2.43 * a + 0.59) + 0.14), 0.0, 1.0), 0.4545); }
void main() {
  vec4 t = texture2D(uT, vU, uSit.z); vec3 c = t.rgb * t.rgb, n = normalize(vN), v = normalize(uOjo - vW); float oc = vE.x, gl = 0.0, rug = 1.0, roto = vE.y; bool dentro = !gl_FrontFacing; if (dentro) n = -n;
  vec3 px = dFdx(vW), py = dFdy(vW); vec2 ux = dFdx(vU), uy = dFdy(vU); float dist = length(uOjo - vW), fino = clamp(2.6 / dist, 0.25, 1.0);
  vec2 dh = vec2(texture2D(uT, vU + ux, uSit.z).a - t.a, texture2D(uT, vU + uy, uSit.z).a - t.a) * uRel * fino;
#ifdef MURO
  vec3 p = vL; bool hondo = false;
  if (roto < 0.5) { float g = vacio(p);
    if (g > 0.0) {
      vec3 d = transpose(mat3(vEje0, vEje1, vEje2)) * -v; vec3 p0 = p; float q = 0.0, w = g;
      for (int i = 0; i < 18; i++) { p = p0 + d * q; if (abs(p.x) > 0.66 || p.y > 0.95 || p.y < 0.0 || abs(p.z) > mix(0.15, 0.105, p.y / 0.95) + 0.001) discard; w = vacio(p); if (w < 0.0025) break; q += max(w * 0.6, 0.004); }
      hondo = true; roto = 1.0; n = normalize(mat3(vEje0, vEje1, vEje2) * -normalize(haciaC + vec3(0.0, 0.0, 1e-4))); float ho = mix(0.15, 0.105, p.y / 0.95) - abs(p.z); oc *= 0.40 + 0.60 * exp(-max(0.0, ho) * 11.0);
    } else c = mix(c, c * 1.5 + 0.05, smoothstep(-0.022, -0.002, g) * 0.8);
  }
  if (roto > 1.5) { float a = ru(p * 60.0); c = mix(vec3(0.060, 0.034, 0.022), vec3(0.17, 0.080, 0.040), a); n = normalize(n + 0.5 * (a - 0.5)); dh = vec2(0.0); }
  else if (roto > 0.5) {
    vec3 g = p * 27.0 + 0.5 * (ru(p * 9.0) - 0.5), b = floor(g - 0.5), q = vec3(0.0), id = q; float m = 9.0, e = ru(p * 15.0 + 3.0), fi = ru(p * 120.0);
    for (int k = 0; k < 2; k++) for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { vec3 o = b + vec3(i, j, k), h = vec3(az(o), az(o + 19.0), az(o + 41.0)), w = g - o - 0.5 - 0.55 * (h - 0.5); w *= 1.0 + 0.9 * (h.zxy - 0.5); float d = length(w) / (h.y < 0.35 ? 0.06 : 0.20 + 0.40 * h.x * h.x); if (d < m) { m = d; q = w; id = h; } }
    float pi = 1.0 - smoothstep(0.86, 1.0, m + 0.45 * (fi - 0.5)), ju = smoothstep(1.35, 1.0, m) * (1.0 - pi);
    c = mix(vec3(0.27, 0.255, 0.235) * (0.62 + 0.45 * e + 0.35 * fi), mix(vec3(0.15, 0.145, 0.14), vec3(0.40, 0.36, 0.30), id.y) * (0.85 + 0.3 * fi), pi) * (1.0 - 0.45 * ju);
    vec3 h = vec3(fi - 0.5, ru(p * 40.0 + 19.0) - 0.5, e - 0.5); n = normalize(n + mat3(vEje0, vEje1, vEje2) * (h * 1.3 * (1.0 - pi) + normalize(q + 1e-4) * pi * 0.42) * fino); dh = vec2(0.0);
  }
#else
  for (int i = 0; i < ${DANOS}; i++) { if (i >= uNH) break; vec3 q = vL - uH[i].xyz; float r = uH[i].w, d, k;
  #ifdef LATA
    float an = ru(vec3(normalize(q + 1e-4) * 3.1 + float(i))); d = length(q) / r; k = 1.0 - smoothstep(2.4 + 2.2 * an, 2.9 + 2.2 * an, d);
    c = mix(c, vec3(0.21, 0.20, 0.19), k); c = mix(c, vec3(0.44, 0.43, 0.42), (1.0 - smoothstep(1.15, 1.9, d)) * 0.8); c *= 1.0 - 0.97 * (1.0 - smoothstep(0.85, 1.05, d)); n = normalize(n - mat3(vEje0, vEje1, vEje2) * (q / (length(q) + 1e-4)) * 0.9 * smoothstep(5.5, 1.2, d) * step(1.0, d)); rug = mix(rug, 0.6, k);
  #else
    float fu = dot(q, vNl); if (abs(fu) > 0.045) continue; q -= vNl * fu; vec3 m = q; if (abs(vNl.x) > 0.7) m.z *= 0.34; else m.x *= 0.34; d = length(m) / r; float an = ru(vL * vec3(60.0, 190.0, 60.0)); k = 1.0 - smoothstep(0.9 + 1.5 * an, 1.3 + 1.7 * an, d);
    c = mix(c, vec3(0.50, 0.35, 0.20) * (0.55 + 0.6 * an), k * 0.9); c *= 1.0 - 0.96 * (1.0 - smoothstep(0.75, 1.15, length(q) / r)); dh += k * (an - 0.5) * 0.004;
  #endif
  }
  float mx = max(c.r, max(c.g, c.b)), sat = (mx - min(c.r, min(c.g, c.b))) / (mx + 0.01);
  #ifdef LATA
    if (roto > 0.0) {
      float ra = roto + (ru(vL * 15.0) - 0.5) * 0.40 + (ru(vL * 48.0) - 0.5) * 0.22; if (ra > 1.0) discard;
      c = mix(c, mix(vec3(0.030, 0.026, 0.024), vec3(0.34, 0.31, 0.28), smoothstep(0.45, 0.8, ru(vL * 70.0))), smoothstep(0.66, 0.95, ra) * 0.9); }
    gl = smoothstep(0.55, 0.85, sat) * smoothstep(0.06, 0.15, mx) * 0.85 + 0.15;
  #else
    if (roto > 0.0) { float fi = ru(vL * vec3(38.0, 210.0, 210.0)), k = smoothstep(0.45, 0.95, roto + (fi - 0.5) * 0.7); c = mix(c, vec3(0.46, 0.32, 0.19) * (0.45 + 0.85 * fi), k * 0.85); dh += k * (fi - 0.5) * 0.006; }
    gl = (1.0 - smoothstep(0.10, 0.22, sat)) * 0.5;
  #endif
  if (dentro) { c = mix(vec3(0.055, 0.043, 0.036), c, 0.15); oc *= 0.45; gl = 0.05; }
  if (uQ > 0.0) { float q = smoothstep(0.30, 0.62, ru(vL * 7.0) * 0.6 + ru(vL * 23.0) * 0.4 + uQ * 0.5 - 0.25); c = mix(c, vec3(0.020, 0.018, 0.017) + 0.05 * ru(vL * 60.0) * vec3(1.0, 0.72, 0.55), q * 0.90); gl *= 1.0 - q * 0.8; }
#endif
  { vec3 a = cross(py, n), b = cross(n, px); float de = dot(px, a); n = normalize(abs(de) * n - sign(de) * (dh.x * a + dh.y * b)); }
  if (dot(n, v) < 0.0) n = normalize(n - v * dot(n, v) * 1.02);
  float nv = max(dot(n, v), 0.0), s = max(dot(n, uSol), 0.0); vec3 rf = reflect(-v, n), h = normalize(uSol + v);
  vec3 luz = amb(n) * oc + uAmb[2] * 1.45 * s * (0.35 + 0.65 * oc) + (uAmb[0] + uAmb[1] + uAmb[4] + uAmb[5]) * 0.115 * nv * oc; luz *= uL;
  vec3 f = uFuP - vW; float df = length(f); luz += uFu * max(dot(n, f / df), 0.0) / (1.0 + df * df * 0.35);
  float fre = 0.030 + 0.5 * pow(1.0 - nv, 4.5), es = pow(max(dot(n, h), 0.0), 36.0) * 2.4 + pow(max(dot(n.xz, normalize(v.xz + uSol.xz)), 0.0), 60.0) * 0.9 * (1.0 - n.y * n.y);
  c = c * luz * uEsc + gl * rug * uL * (amb(rf) * fre + uAmb[2] * es * 0.085) * (0.4 + 0.6 * oc);
  c = vec3(curva(c.r), curva(c.g), curva(c.b)); { float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(g * uTin, c, uSit.x); c = (0.24 + (c - 0.24) * uSit.y) * uSit.w; }
  gl_FragColor = vec4(mix(c, uN.rgb, uN.a), 1.0);
}`;
// La sombra va en la misma foto, calculada con la huella de la base: línea oscura de contacto, corrimiento y borde que se
// abre con la altura. uB = [medio ancho, medio fondo, redondez, alto].
const SOMBRA = `precision highp float; varying vec3 vW; uniform vec4 uB; uniform vec2 uC; uniform float uF, uGiro;
float caja(vec2 p) { vec2 q = abs(p) - uB.xy + uB.z; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uB.z; }
uniform vec3 uO; uniform float uTe;
void main() { vec2 p = vW.xz - uO.xz, c = uC; float a = cos(uGiro), b = sin(uGiro); mat2 m = mat2(a, b, -b, a); p = m * p; c = m * c; float s = 0.0;
  for (int i = 0; i < 7; i++) { float h = uB.w * float(i) / 6.0, bl = 0.020 + h * 0.13; s = max(s, (1.0 - smoothstep(-bl, bl, caja(p - c * h))) * (1.0 - 0.30 * h)); }
  float d = max(0.0, caja(p)), k = 1.0 - (1.0 - 0.58 * s) * (1.0 - 0.80 * exp(-d * 30.0)) * (1.0 - uTe * pow(max(0.0, 1.0 - d * 3.3), 2.0)); gl_FragColor = vec4(0.0, 0.0, 0.0, k * uF); }`;

function materiales() {
  const V = (x, y, z) => ({ value: new T.Vector3(x || 0, y || 0, z || 0) }), comun = { uTin: V(1, 1, 1), uAmb: { value: Array.from({ length: 6 }, () => new T.Vector3(1, 1, 1)) }, uSol: V(-0.52, 0.74, 0.38), uOjo: V() }; comun.uSol.value.normalize();
  const ejes = (s) => s.replace('uniform mat4 uMu;', 'uniform mat4 uMu; varying vec3 vEje0, vEje1, vEje2;').replace('vL = position;', 'vL = position; vEje0 = uMu[0].xyz; vEje1 = uMu[1].xyz; vEje2 = uMu[2].xyz;');
  const de = (tipo, def, rel, lado) => new T.ShaderMaterial({ defines: def, side: lado, vertexShader: ejes(VERT), fragmentShader: FRAG.replace('varying vec2 vU, vE;', 'varying vec2 vU, vE; varying vec3 vEje0, vEje1, vEje2;'),
    uniforms: { ...comun, uMu: { value: new T.Matrix4() }, uT: { value: R[tipo].pintura }, uL: V(1, 1, 1), uFu: V(), uFuP: V(), uN: { value: new T.Vector4() }, uH: { value: Array.from({ length: DANOS }, () => new T.Vector4()) }, uD: { value: Array.from({ length: DANOS }, () => new T.Vector2()) }, uNH: { value: 0 }, uQ: { value: 0 }, uSit: { value: new T.Vector4(1, 1, 0, 1) }, uRel: { value: rel }, uEsc: { value: 1 } } });
  R.caja.mat = de('caja', {}, 0.006, T.FrontSide); R.barril.mat = de('barril', { LATA: '' }, 0.0035, T.DoubleSide); R.muro.mat = de('muro', { MURO: '' }, 0.010, T.FrontSide);
  R.som = new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.NoBlending, side: T.DoubleSide, vertexShader: 'varying vec3 vW; uniform mat4 uMu; void main() { vW = (uMu * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SOMBRA,
    uniforms: { uMu: { value: new T.Matrix4() }, uB: { value: new T.Vector4() }, uC: { value: new T.Vector2(CORRE[0], CORRE[1]) }, uO: V(), uF: { value: 1 }, uGiro: { value: 0 }, uTe: { value: 0.4 } } });
  R.comun = comun; R.escena = new T.Scene(); R.cam = new T.PerspectiveCamera(50, 1, 0.05, 60); R.cam.matrixAutoUpdate = false;
  R.piso = new T.Mesh(new T.PlaneGeometry(1, 1), R.som); R.piso.renderOrder = -1; R.cuerpo = new T.Mesh(R.caja.entera.g, R.caja.mat);
  for (const m of [R.piso, R.cuerpo]) { m.matrixAutoUpdate = false; m.frustumCulled = false; R.escena.add(m); }
}
/** Un paso de la preparación por cuadro: malla y pintura de una cosa, luego los materiales. true = ya se pueden usar. */
export function abrir() {
  const v = Visor.interno(); if (v !== I) { soltar(); I = v; }
  if (!I) return false; if (listas) return true;
  try {
    if (!I.op.contexto && paso < 7 && ++espera % 3) return false; // de a poco, con cuadros de descanso entre un paso y otro
    T = I.T; R = R || {}; const tipos = ['caja', 'barril', 'muro'];
    do {
      const t = tipos[paso >> 1]; if (paso > 6) break;
      const A = paso & 1 && R[t].trozos, k = A ? A.findIndex((x) => typeof x === 'function') : -1; if (k >= 0) { A[k] = A[k](); continue; }
      if (paso === 6) {
        materiales(); He.soltar(); album = document.createElement('canvas'); album.width = album.height = LADO; actx = album.getContext('2d'); paso++; if (I.op.contexto) { listas = true; break; }
        const mio = I; compilar().then(() => { if (I === mio) listas = true; }, () => { paso = 9; });
      } else if (paso & 1) { R[t].pintura = He.PINTURAS[t](T, I.ligera ? 256 : 512); if (!I.op.contexto) I.r.initTexture(R[t].pintura); paso++; } else { R[t] = He.mallas[t](T, I.ligera); paso++; }
    } while (I.op.contexto);
  } catch (e) { paso = 9; if (I.op.contexto) throw e; } // no se pudo: queda la lámina
  return listas;
}
async function compilar() { const r = I.r; for (const t of ['caja', 'barril', 'muro']) { R.cuerpo.material = R[t].mat; await r.compileAsync(R.escena, R.cam); } }
export const activa = () => listas && Visor.interno() === I;
export function soltar() {
  if (R) try { for (const t of ['caja', 'barril', 'muro']) if (R[t]) { if (R[t].pintura) R[t].pintura.dispose(); for (const g of [R[t].entera, ...R[t].trozos]) if (g.g) g.g.dispose(); if (R[t].mat) R[t].mat.dispose(); } if (R.som) { R.som.dispose(); R.piso.geometry.dispose(); } } catch (e) { /* ya no estaba */ }
  if (album) album.width = album.height = 1; album = actx = R = I = null; listas = false; paso = 0; He.soltar();
}
/** Los trozos de una cosa: [{ c: su centro en la cosa, e: medio tamaño }]. null = no hay 3D. */
export const trozos = (tipo) => (activa() ? R[tipo].trozos : null);

// ---------------------------------------------------------------- luz del sitio
const FL = { n: [0, 0, 0], a: 0, l: [1, 1, 1] }, col = [0, 0, 0], AM = { t: -9, id: '', v: Array.from({ length: 6 }, () => [1, 1, 1]), e: 1, p: [1, 1, 1], s: [1, 1, 0, 1] }, boom = { t: 9, x: 0, z: 0 };
let reloj = 0;
/** Una explosión en (x, z), alrededor del jugador: alumbra lo que tiene cerca medio segundo. */
export function estallido(x, z) { const q = Sitio.alla(x, z); boom.t = 0; boom.x = q.x; boom.z = q.z; }
export function pasar(dt) { reloj += dt; boom.t += dt; }
/** Color y fuerza de la luz por cada lado, de la foto del lugar (o pareja, con la cámara). */
function ambiente() {
  const L = Lugar.lugarActual(), id = L ? L.id : Sitio.enCasa() ? 'camara' : 'nada'; if (AM.id === id && reloj - AM.t < 0.5) return; AM.t = reloj; AM.id = id;
  if (!L) { const c = Sitio.tono(); [0.66, 0.60, 1.0, 0.34, 0.60, 0.68].forEach((k, i) => { for (let j = 0; j < 3; j++) AM.v[i][j] = k * c[j]; }); AM.e = 1; AM.p = c; AM.s = [0.92, 1, 0.2, 1]; } else {
    let m = 0; for (let i = 0; i < 6; i++) { const e = i >> 1, s = i & 1 ? -1 : 1, o = AM.v[i]; o[0] = o[1] = o[2] = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const u = a * 0.75, w = b * 0.75; Lugar.luzHacia(e ? u : s, e === 1 ? s : e ? w : u, -(e === 2 ? s : w), col); for (let k = 0; k < 3; k++) o[k] += Math.min(3, col[k]) / 9; } m += (o[0] + o[1] + o[2]) / 18; }
    // lo que llega a un sitio es la mezcla de todo: se suaviza, y de arriba siempre llega más que de abajo
    const P = [0, 0, 0]; for (const o of AM.v) for (let k = 0; k < 3; k++) P[k] += o[k] / 6 / m; for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) AM.v[i][k] = (Math.min(2.2, AM.v[i][k] / m) * 0.30 + P[k] * 0.12 + 0.58) * [0.50, 0.60, 1.0, 0.34, 0.56, 0.52][i];
    AM.e = Math.max(0.15, Math.pow((L.piso || 0.1) / 0.30, 0.8) * 1.25);
    // como un solo revelado para toda la foto: color del sitio, negros levantados y el mismo detalle que su imagen (14 px por grado: bajo techo, más suave)
    const Q = P.map((v) => Math.pow(v, 0.45)), g = Q[0] * 0.3 + Q[1] * 0.59 + Q[2] * 0.11; AM.p = Q.map((v) => v / g); AM.s = [0.64, 0.84, L.f.claro > 2 ? 1.3 : 0.9, Math.min(1, 0.70 + 0.10 * (L.f.claro || 1))]; // bajo techo hay más luz de relleno que en la noche
  }
  R.som.uniforms.uTe.value = L && L.f.claro > 2 ? 0.66 : 0.42; R.comun.uTin.value.set(AM.p[0], AM.p[1], AM.p[2]); for (const t of ['caja', 'barril', 'muro']) R[t].mat.uniforms.uSit.value.set(t === 'barril' ? (1 + AM.s[0]) / 2 : AM.s[0], AM.s[1], AM.s[2], AM.s[3]); // el barril guarda más rojo: hay que reconocerlo de lejos
  R.comun.uAmb.value.forEach((v, i) => v.set(AM.v[i][0], AM.v[i][1], AM.v[i][2]));
}
/** Llena L con la luz en (x, z): { l: [r, g, b], n, a, fu: [r, g, b], fp: [x, y, z] }. */
function luzEn(x, z, L) {
  const si = Lugar.figura(x, z, FL); if (si) { for (let k = 0; k < 3; k++) { L.l[k] = (FL.l[k] * 0.28 + (FL.l[0] + FL.l[1] + FL.l[2]) * 0.24) * AM.e; /* el color del piso no es todo luz: se toma la mitad */ L.n[k] = FL.n[k]; } L.a = FL.a; } else { const k = Math.pow(0.25 + 0.75 * Sitio.luzCasa(), 2.2) * 1.2; L.l[0] = L.l[1] = L.l[2] = k; L.a = 0; }
  let f = luzDisparo() * (si ? 0.5 : 1.1); L.fp[0] = 0; L.fp[1] = -0.15; L.fp[2] = 0; L.c = f;
  if (boom.t < 0.5) { const q = Sitio.aqui(boom.x, boom.z), d = Math.hypot(q.x - x, q.z - z), b = (1 - boom.t / 0.5) ** 2 * (si && Lugar.estallido ? 3.5 : 9); /* el lugar ya suma la explosión: aquí va lo que le falta, de qué lado viene */ if (b / (1 + d * d * 0.35) > f / (1 + (x * x + z * z) * 0.35)) { f = b; L.fp[0] = q.x; L.fp[1] = -OJO + 0.7; L.fp[2] = -q.z; } }
  L.fu[0] = f; L.fu[1] = f * 0.66; L.fu[2] = f * 0.34; const e = Math.hypot(L.fp[0] - x, L.fp[2] + z); L.b = (L.l[0] + L.l[1] + L.l[2]) / 3 + f * 0.6 / (1 + e * e * 0.35) + L.a * 0.5; return L;
}
const nuevaLuz = () => ({ l: [0, 0, 0], n: [0, 0, 0], a: 0, fu: [0, 0, 0], fp: [0, 0, 0], b: 0 });

// ---------------------------------------------------------------- fotos
// Un cuerpo: { tipo, n (-1 entera, o el trozo), x, z (arena), y (sobre el piso), q (giro en la arena, [x, y, z, w] en los ejes de Three), danos: [{ x, y, z, r, dx, dy }],
//              ver (sube cuando cambia), mueve, quema, som: [a, b, redondez, alto] o null, giro, foto }
let M0 = null, M1, MV, P0, Q0, Q1, S0, V0, luz0 = null;
const pz = { x: 0, y: 0 }, E = { x0: 0, y0: 0, x1: 0, y1: 0 };
const casi = (x, y, z) => { const d = x * cam.fx + y * cam.fy + z * cam.fz, r = x * cam.rx + z * cam.rz, u = x * cam.ux + y * cam.uy + z * cam.uz, e = cam.focal / Math.max(0.12, d); pz.x = cam.cx + r * e; pz.y = cam.cy - u * e; return d; };
const cabe = (x, y, z) => { casi(x, y, z); if (pz.x < E.x0) E.x0 = pz.x; if (pz.x > E.x1) E.x1 = pz.x; if (pz.y < E.y0) E.y0 = pz.y; if (pz.y > E.y1) E.y1 = pz.y; };
const giroMarco = () => Math.atan2(Sitio.marco.s, Sitio.marco.c);
/** Matriz de la cosa alrededor del jugador, en los ejes de Three (z al revés). Reusa M0. */
function matriz(c) { const q = Sitio.aqui(c.x, c.z); P0.set(q.x, -OJO + c.y, -q.z); Q1.setFromAxisAngle(V0.set(0, 1, 0), giroMarco()); Q0.set(c.q[0], c.q[1], c.q[2], c.q[3]).premultiply(Q1); return M0.compose(P0, Q0, S0); }
function marcoDe(c, g) { // recuadro en la pantalla
  E.x0 = E.y0 = 1e9; E.x1 = E.y1 = -1e9; matriz(c);
  const a = g.ver[0], b = g.ver[1]; for (let i = 0; i < 8; i++) { V0.set((i & 1 ? b : a)[0], (i & 2 ? b : a)[1], (i & 4 ? b : a)[2]).applyMatrix4(M0); cabe(V0.x, V0.y, -V0.z); if (c.som) { const h = V0.y + OJO, x = V0.x + CORRE[0] * h, z = -V0.z - CORRE[1] * h; if (h > 0.3) cabe(x, -OJO, z); else for (let j = 0; j < 4; j++) cabe(x + (j & 1 ? 0.28 : -0.28), -OJO, z + (j & 2 ? 0.28 : -0.28)); } }
  E.x0 = Math.max(-MARGEN, E.x0 - 2); E.y0 = Math.max(-MARGEN, E.y0 - 2); E.x1 = Math.min(cam.W + MARGEN, E.x1 + 2); E.y1 = Math.min(cam.H + MARGEN, E.y1 + 2); return E.x1 - E.x0 > 2 && E.y1 - E.y0 > 2;
}
let fila = { x: 0, y: 0, h: 0 }, grande = 1;
function celda(w, h) { if (fila.x + w > LADO) { fila.x = 0; fila.y += fila.h; fila.h = 0; } if (w > LADO || fila.y + h > LADO) return null; const r = { x: fila.x, y: fila.y, w, h }; fila.x += w; fila.h = Math.max(fila.h, h); return r; }
const pend = [];
/** Antes de las figuras: toma las fotos que hagan falta. lista: cuerpos a la vista. escala: píxeles del lienzo por px. */
export function fotografiar(lista, escala) {
  if (!activa() || !lista.length) return; const t0 = performance.now(), q = calidad();
  if (!M0) { M0 = new T.Matrix4(); M1 = new T.Matrix4(); MV = new T.Matrix4(); P0 = new T.Vector3(); Q0 = new T.Quaternion(); Q1 = new T.Quaternion(); S0 = new T.Vector3(1, 1, 1); V0 = new T.Vector3(); luz0 = nuevaLuz(); }
  if (R.som && CORRE !== Lugar.corre()) { CORRE = Lugar.corre(); R.som.uniforms.uC.value.set(CORRE[0], CORRE[1]); for (const c of lista) if (c.foto) c.foto.ok = false; }
  ambiente(); pend.length = 0; let otra = false; const k = Math.min(escala || 1, Lugar.lugarActual() ? 1.35 : I.ligera ? 1.4 : 2) * (q ? 1 : 0.8), gira0 = [0.035, 0.05, 0.08][2 - q], om = giroMarco();
  for (const c of lista) {
    const g = c.n < 0 ? R[c.tipo].entera : R[c.tipo].trozos[c.n], f = c.foto || (c.foto = { celda: null, ok: false, album: null, x0: 0, y0: 0, w: 0, h: 0, pw: 0, ph: 0, yaw: 0, pitch: 0, dx: 0, dy: 0, dz: 0, b: 0, ver: -1, e: [0, 0, 0, 0, 0, 0, 0, 0, 0], luz: nuevaLuz(), nx: 0, ny: 0, nw: 0, nh: 0, err: 0 });
    if (f.album !== album) { f.celda = null; f.ok = false; f.album = album; }
    f.ve = marcoDe(c, g); if (!f.ve) continue;
    f.nx = E.x0; f.ny = E.y0; f.nw = E.x1 - E.x0; f.nh = E.y1 - E.y0; const v = c.mueve && c.n >= 0 ? 0.72 : 1 /* volando no se alcanza a ver el detalle: la mitad de los puntos */, w = f.nw * k * grande * v, h = f.nh * k * grande * v;
    // ¿qué tanto cambió desde la foto? De cerca se nota antes: el límite deja un corrimiento de 1 o 2 px
    const d = Math.hypot(P0.x, P0.y + 0.4, P0.z), m = Sitio.marco, dx = (P0.x * m.c - P0.z * m.s) / d, dz = (-P0.z * m.c - P0.x * m.s) / d; const cerca = Math.min(1, Math.pow(d / 5, 1.3)), gira = gira0 * cerca; luzEn(P0.x, -P0.z, luz0);
    const giro = Math.max(Math.abs(Math.atan2(Math.sin(cam.yaw + om - f.yaw), Math.cos(cam.yaw + om - f.yaw))), Math.abs(cam.pitch - f.pitch)) / gira, lado = Math.hypot(dx - f.dx, dz - f.dz) / (gira * 0.45), lejos = Math.abs(d / (f.d || 1) - 1) / (0.03 * cerca), br = Math.abs(luz0.b - f.b) / (f.b + 0.02) / 0.07;
    f.err = !f.ok || c.ver !== f.ver ? 99 : Math.max(giro, lado, lejos, br, c.mueve ? 50 : 0); if (f.err > 1 && f.err < 60 && (giro > 3 || lado > 3)) f.err = 60 + giro;
    f.dxn = dx; f.dzn = dz; f.dn = d; if (!f.celda || w > f.celda.w - 2 || h > f.celda.h - 2) { f.celda = null; const n = celda(Math.ceil(w * 1.12) + 4, Math.ceil(h * 1.12) + 4); if (n) { f.celda = n; f.ok = false; f.err = 99; } else otra = true; } else if (f.celda.w > w * 2.2 + 40 && f.err > 1) otra = true;
    if (f.err > 1) pend.push(c);
  }
  if (otra) { // no cupo: se reparte el álbum de nuevo entre lo que se ve, con menos nitidez si hace falta
    const v = lista.filter((c) => c.foto.ve).sort((a, b) => b.foto.nh - a.foto.nh); grande = 1;
    for (let n = 0; n < 16; n++) { fila.x = fila.y = fila.h = 0; let bien = true; for (const c of v) { const f = c.foto; f.celda = celda(Math.ceil(f.nw * k * grande * 1.1) + 4, Math.ceil(f.nh * k * grande * 1.1) + 4); if (!f.celda) { bien = false; break; } } if (bien) break; grande *= 0.88; }
    for (const c of lista) if (!c.foto.ve) c.foto.celda = null; pend.length = 0; for (const c of v) { c.foto.ok = false; if (c.foto.celda) pend.push(c); }
  } else if (pend.length > 2 + q) { pend.sort((a, b) => b.foto.err - a.foto.err); let n = 0; while (n < pend.length && (n < 2 + q || pend[n].foto.err >= 50)) n++; pend.length = n; }
  if (pend.length) tomar(k);
  medidas.ms += (performance.now() - t0 - medidas.ms) * 0.05;
}
function tomar(k) {
  const r = I.r, alto = Visor.reservar(LADO), C = R.cam, u0 = R.comun; medidas.triangulos = 0;
  C.fov = 2 * Math.atan(cam.H / 2 / cam.focal) * 180 / Math.PI; C.aspect = cam.W / cam.H;
  MV.set(cam.rx, 0, -cam.rz, 0, cam.ux, cam.uy, -cam.uz, 0, -cam.fx, -cam.fy, cam.fz, 0, 0, 0, 0, 1); C.matrix.copy(MV).invert(); C.matrixWorldNeedsUpdate = true; u0.uOjo.value.set(0, 0, 0);
  r.autoClear = false; r.setScissorTest(true);
  try {
    for (const c of pend) {
      const f = c.foto, q = f.celda, e = Math.min(k * grande * (c.mueve && c.n >= 0 ? 0.72 : 1), (q.w - 2) / f.nw, (q.h - 2) / f.nh), g = c.n < 0 ? R[c.tipo].entera : R[c.tipo].trozos[c.n], m = R[c.tipo].mat, u = m.uniforms, pw = Math.max(1, Math.round(f.nw * e)), ph = Math.max(1, Math.round(f.nh * e));
      Object.assign(f, { x0: f.nx, y0: f.ny, w: f.nw, h: f.nh, pw, ph, yaw: cam.yaw + giroMarco(), pitch: cam.pitch, dx: f.dxn, dz: f.dzn, d: f.dn, ver: c.ver, ok: true });
      matriz(c); const L = luzEn(P0.x, -P0.z, f.luz); f.b = L.b; u.uL.value.set(L.l[0], L.l[1], L.l[2]); u.uN.value.set(L.n[0], L.n[1], L.n[2], L.a); u.uFu.value.set(L.fu[0], L.fu[1], L.fu[2]); u.uFuP.value.set(L.fp[0], L.fp[1], L.fp[2]);
      u.uMu.value.copy(M0); R.cuerpo.matrix.copy(M0); R.cuerpo.matrixWorldNeedsUpdate = R.piso.matrixWorldNeedsUpdate = true; R.cuerpo.geometry = g.g; R.cuerpo.material = m; u.uQ.value = c.quema || 0; const D = c.danos; u.uNH.value = D ? Math.min(DANOS, D.length) : 0;
      for (let i = 0; i < u.uNH.value; i++) { const h = D[i]; u.uH.value[i].set(h.x, h.y, h.z, h.r); u.uD.value[i].set(h.dx || 0, h.dy || 0); }
      R.piso.visible = !!c.som; if (c.som) { const s = R.som.uniforms, z = 2.2 * (Math.hypot(c.som[0], c.som[1]) + c.som[3] * 0.3 + 0.3); V0.set(c.cx || 0, 0, c.cz || 0).applyQuaternion(Q0); M1.set(z, 0, 0, P0.x + V0.x, 0, 0, z, -OJO + 0.002, 0, -z, 0, P0.z + V0.z, 0, 0, 0, 1); R.piso.matrix.copy(M1); s.uMu.value.copy(M1); s.uB.value.set(c.som[0], c.som[1], c.som[2], c.som[3]); s.uO.value.set(P0.x + V0.x, 0, P0.z + V0.z); s.uGiro.value = c.giro + giroMarco(); s.uF.value = 1 - L.a; R.som.uniformsNeedUpdate = true; }
      m.uniformsNeedUpdate = true; const y = alto - q.y - ph; r.setViewport(q.x, y, pw, ph); r.setScissor(q.x, y, pw, ph); r.clear();
      C.setViewOffset(cam.W, cam.H, f.x0 - (cam.cx - cam.W / 2), f.y0 - (cam.cy - cam.H / 2), f.w, f.h); r.render(R.escena, C); medidas.triangulos += r.info.render.triangles; medidas.fotos++;
      esquinas(c, f);
    }
  } finally { r.autoClear = true; }
  const im = I.op.imagen ? I.op.imagen() : I.lienzo; for (const c of pend) { const f = c.foto, q = f.celda; actx.clearRect(q.x, q.y, q.w, q.h); actx.drawImage(im, q.x, q.y, f.pw, f.ph, q.x, q.y, f.pw, f.ph); }
}
// La foto es un plano que pasa por el centro de la cosa, de frente a la cámara que la tomó. Se guardan tres esquinas, en
// la arena y desde la cosa: así sigue pegada a su sitio aunque el jugador gire o camine un poco.
function esquinas(c, f) {
  const d = Math.max(0.3, P0.x * cam.fx + (P0.y + (c.n < 0 ? 0.35 : 0)) * cam.fy - P0.z * cam.fz), o = [[0, 0], [1, 0], [0, 1]], m = Sitio.marco;
  for (let i = 0; i < 3; i++) { const a = (f.x0 + o[i][0] * f.w - cam.cx) / cam.focal, b = -(f.y0 + o[i][1] * f.h - cam.cy) / cam.focal, x = (cam.fx + cam.rx * a + cam.ux * b) * d - P0.x, y = (cam.fy + cam.uy * b) * d - P0.y, z = (cam.fz + cam.rz * a + cam.uz * b) * d + P0.z; f.e[i * 3] = x * m.c + z * m.s; f.e[i * 3 + 1] = y; f.e[i * 3 + 2] = z * m.c - x * m.s; }
}
const ES = [0, 0, 0, 0, 0, 0];
/** Copia la foto en su sitio. false = no hay foto. */
export function pintar(ctx, c, a) {
  const f = c.foto; if (!f || !f.ok || !f.ve || f.album !== album || !album) return false; const q = Sitio.aqui(c.x, c.z), m = Sitio.marco, X = q.x, Zz = q.z, y = -OJO + c.y;
  for (let i = 0; i < 3; i++) { const x = f.e[i * 3], z = f.e[i * 3 + 2]; if (casi(X + x * m.c - z * m.s, y + f.e[i * 3 + 1], Zz + z * m.c + x * m.s) < 0.12) return true; ES[i * 2] = pz.x; ES[i * 2 + 1] = pz.y; }
  ctx.save(); if (a < 1) ctx.globalAlpha = a; ctx.transform((ES[2] - ES[0]) / f.pw, (ES[3] - ES[1]) / f.pw, (ES[4] - ES[0]) / f.ph, (ES[5] - ES[1]) / f.ph, ES[0], ES[1]); ctx.drawImage(album, f.celda.x, f.celda.y, f.pw, f.ph, 0, 0, f.pw, f.ph); ctx.restore(); return true;
}
