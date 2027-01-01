// Lo que da el aspecto real y no se descarga: la trama de la tela y el poro de la piel (una textura pequeña que se
// repite, hecha aquí por código), la pelusa que aclara el borde de la ropa, el sol tapado en los pliegues y, en las
// figuras, la sombra que la cabeza, los brazos y el arma hacen sobre el cuerpo.
//
// Three lee tres veces la misma textura de sombra, aspereza y metal; aquí se lee una, y ese ahorro paga la trama.
// Se engancha al material de siempre de Three. La tela se reconoce por su aspereza; el metal, por su mapa.
const LADO = 256;
let mapas = null;                 // { T, trama }: una vez por WebGL
export const CAPSULAS = 4;

// ruido que se repite en los bordes
function ruido(n, semilla) {
  const g = new Float32Array(n * n); let s = semilla;
  for (let i = 0; i < n * n; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
  return (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y); let a = x - X, b = y - Y; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
    const v = (i, j) => g[(((Y + j) % n + n) % n) * n + ((X + i) % n + n) % n];
    return (v(0, 0) * (1 - a) + v(1, 0) * a) * (1 - b) + (v(0, 1) * (1 - a) + v(1, 1) * a) * b;
  };
}
function pendientes(alto, fuerza) {
  const h = new Float32Array(LADO * LADO), d = new Uint8Array(LADO * LADO * 2), M = LADO - 1, c = (v) => 127.5 + 127.5 * Math.max(-1, Math.min(1, v * fuerza));
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) h[y * LADO + x] = alto(x / LADO, y / LADO);
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) { const o = (y * LADO + x) * 2; d[o] = c(h[y * LADO + ((x - 1) & M)] - h[y * LADO + ((x + 1) & M)]); d[o + 1] = c(h[((y - 1) & M) * LADO + x] - h[((y + 1) & M) * LADO + x]); }
  return d;
}
export function preparar(T) {
  if (mapas && mapas.T === T) return mapas;
  const a = ruido(32, 7), b = ruido(64, 11), c = ruido(16, 5), P = Math.PI * 2;
  // sarga: hilos en diagonal, cada uno un poco distinto
  const tela = pendientes((u, v) => {
    const k = 32, x = u * k, y = v * k, hilo = Math.abs(Math.sin(P / 2 * (x + y * 0.5))), cruce = 0.5 + 0.5 * Math.cos(P * (y * 1 - Math.floor(x + y * 0.5) * 0.5));
    return 0.18 + 0.42 * Math.sqrt(hilo) * (0.62 + 0.38 * cruce) + 0.22 * (b(u * 64, v * 64) - 0.5) + 0.36 * (a(u * 32, v * 32) - 0.5) * 0.6 + 0.24 * c(u * 16, v * 16);
  }, 2.2);
  // poro: celdas redondeadas de varios tamaños
  const celdas = (k, s) => { const px = ruido(k, s), py = ruido(k, s + 9); return (u, v) => { const x = u * k, y = v * k, X = Math.floor(x), Y = Math.floor(y); let m = 9, m2 = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const dx = X + i + px(X + i, Y + j) - x, dy = Y + j + py(X + i, Y + j) - y, q = dx * dx + dy * dy; if (q < m) { m2 = m; m = q; } else if (q < m2) m2 = q; } return Math.min(1, (Math.sqrt(m2) - Math.sqrt(m)) * 1.6); }; };
  const c1 = celdas(32, 21), c2 = celdas(64, 33);
  const grano = pendientes((u, v) => 0.10 + 0.42 * Math.sqrt(c1(u, v)) + 0.20 * c2(u, v) + 0.22 * b(u * 64, v * 64) + 0.14 * a(u * 32, v * 32), 1.7);
  const d = new Uint8Array(LADO * LADO * 4); for (let i = 0; i < LADO * LADO; i++) { d[i * 4] = tela[i * 2]; d[i * 4 + 1] = tela[i * 2 + 1]; d[i * 4 + 2] = grano[i * 2]; d[i * 4 + 3] = grano[i * 2 + 1]; } // R y G: tela; B y A: poro
  const t = new T.DataTexture(d, LADO, LADO, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  mapas = { T, trama: t };
  return mapas;
}
export function soltar() { if (mapas) mapas.trama.dispose(); mapas = null; }

// Remates (coreografia.js): lo que le pasa a la armadura. uRem = [grietas (m desde el golpe), piedra (m), brasas 0..1,
// segundos desde que se rompió]; uGol = [dónde pegó, calor de las grietas]. Todo en cero = no cuesta casi nada.
// Las grietas y los pedazos salen de la misma rejilla (TROZO): se parte por donde se vio agrietar.
export const TROZO = 0.19;
const AZAR = `
vec3 rz3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`;
// la misma cuenta que rz3 y raja, para saber a qué trozo va cada triángulo
const fr = (x) => x - Math.floor(x);
function rz(a, b, c) { let x = fr(a * 0.1031), y = fr(b * 0.1030), z = fr(c * 0.0973); const d = x * (y + 33.33) + y * (x + 33.33) + z * (z + 33.33); x += d; y += d; z += d; return [fr((x + y) * z), fr((x + x) * y), fr((y + x) * x)]; }
export function trozo(x, y, z) {
  const X = Math.floor(x - 0.5), Y = Math.floor(y - 0.5), Z = Math.floor(z - 0.5); let m = 9, r = null;
  for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const h = rz(X + i + 40, Y + j + 40, Z + k + 40), a = X + i + 0.5 + 0.5 * (h[0] - 0.5), b = Y + j + 0.5 + 0.5 * (h[1] - 0.5), c = Z + k + 0.5 + 0.5 * (h[2] - 0.5), d = (a - x) ** 2 + (b - y) ** 2 + (c - z) ** 2; if (d < m) { m = d; r = [a, b, c]; } }
  return r;
}
const REM_V = `
uniform vec4 uRem; uniform vec3 uGolM, uArr; uniform float uFuerza; attribute vec4 aCentro; varying float vDentro; varying vec3 vQuieto;
${AZAR}
vec3 rota(vec3 v, vec3 e, float a) { float c = cos(a), s = sin(a); return v * c + cross(e, v) * s + e * dot(e, v) * (1.0 - c); }`;
const REM_F = `
uniform vec4 uRem, uGol; varying float vDentro;
#ifndef HERIDAS
varying vec3 vQuieto;
#endif
${AZAR}
float rn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rz3(i).x, rz3(i + vec3(1, 0, 0)).x, f.x), mix(rz3(i + vec3(0, 1, 0)).x, rz3(i + vec3(1, 1, 0)).x, f.x), f.y), mix(mix(rz3(i + vec3(0, 0, 1)).x, rz3(i + vec3(1, 0, 1)).x, f.x), mix(rz3(i + vec3(0, 1, 1)).x, rz3(i + vec3(1, 1, 1)).x, f.x), f.y), f.z); }
float raja(vec3 p) {${'' /* qué tan cerca está del borde entre dos trozos */}
  p += 0.30 * (rn(p * 3.0) - 0.5); vec3 b = floor(p - 0.5); float m = 9.0, n = 9.0;
  for (int k = 0; k < 2; k++) for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { vec3 c = b + vec3(i, j, k), q = c + 0.5 + 0.5 * (rz3(c + 40.0) - 0.5) - p; float d = dot(q, q); if (d < m) { n = m; m = d; } else if (d < n) n = d; }
  return sqrt(n) - sqrt(m);
}
float rEm = 0.0, rPi = 0.0;
void remate(inout vec3 c, vec2 uv) {
  float d = distance(vQuieto, uGol.xyz), n = rn(vQuieto * 11.0) * 0.6 + rn(vQuieto * 31.0) * 0.4;
  if (uRem.z > 0.0) { float f = clamp((1.75 - vQuieto.y) / 1.75, 0.0, 1.0); f = abs(f - (1.75 - uGol.y) / 1.75) * 0.62 + n * 0.46; float b = uRem.z * 1.12 - f; if (b > 0.0) discard; rEm += 1.9 * smoothstep(-0.045, -0.002, b) + 0.5 * smoothstep(-0.20, -0.03, b) * n; c *= 1.0 - 0.9 * smoothstep(-0.22, -0.03, b); }
  if (uRem.y > 0.0) { float b = uRem.y - d - 0.16 * n; rPi = smoothstep(0.0, 0.05, b); float g = rn(vQuieto * 90.0); vec3 p = vec3(0.098, 0.094, 0.086) * (0.45 + 0.95 * n + 0.36 * g); c = mix(c, p, rPi); rEm += 1.3 * smoothstep(-0.05, 0.0, b) * (1.0 - smoothstep(0.0, 0.045, b)); }
  if (uRem.x > 0.0) { float l = raja(vQuieto / ${TROZO}), a = smoothstep(uRem.x, uRem.x * 0.55, d + 0.1 * n), h = (1.0 - smoothstep(0.012, 0.085, l)) * a; c *= 1.0 - 0.92 * h; rEm += uGol.w * a * (1.7 * (1.0 - smoothstep(0.0, 0.026, l)) + 0.09 * (1.0 - smoothstep(0.0, 0.30, l))); }
}`;

// tapado(): de cada punto al sol, ¿pasa cerca de una cápsula?
const CAB = `
#ifdef HERIDAS
uniform vec4 uHer[4]; varying vec3 vQuieto;
#endif
#ifdef LUGAR
uniform mat3 uGiro; uniform sampler2D uLejos; uniform vec4 uNiebla, uFilo; uniform vec3 uLuzF, uTono; uniform vec2 uMugre; uniform vec4 uPielZ; uniform float uLiso; uniform float uTapa, uDentro;
#endif
uniform sampler2D uTrama; uniform vec3 uDet; uniform vec3 uBorde;
#ifdef CAPSULAS
uniform vec4 uCapA[CAPSULAS]; uniform vec3 uCapB[CAPSULAS]; uniform vec3 uSol; uniform float uCerca;
float tapado(vec3 p) {
  float l = 1.0;
  for (int i = 0; i < CAPSULAS; i++) {
    vec3 a = uCapA[i].xyz, e = uCapB[i], w = a - p; float ee = dot(e, e) + 1e-5, es = dot(e, uSol), we = dot(w, e), ws = dot(w, uSol);
    float s = clamp((es * ws - we) / (ee - es * es + 1e-5), 0.0, 1.0); vec3 q = w + e * s; float t = min(dot(q, uSol), 0.9), d = length(q - uSol * t), r = uCapA[i].w;
    l *= 1.0 - (1.0 - smoothstep(r * 0.45, r * 1.35 + max(t, 0.0) * 0.16, d)) * smoothstep(r * 0.7, r * 1.5, t);
  }
  return l;
}
#endif
float esTela = 0.0, liso = 0.0; vec4 orm;
`;
// Sombra en el piso: la misma figura con menos triángulos, aplastada sobre el suelo. Se desvanece al alejarse de los
// pies, como una sombra real. Va toda a la misma profundidad: donde dos partes se tapan, solo cuenta la primera.
export function sombra(T) {
  const u = { uArriba: { value: new T.Vector3(0, 1, 0) }, uSuelo: { value: new T.Vector3() }, uCorre: { value: new T.Vector3() }, uFuerza: { value: 0.5 } };
  const m = new T.ShaderMaterial({ uniforms: u, depthFunc: T.LessDepth, blending: T.NoBlending,
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
uniform vec3 uArriba, uSuelo, uCorre; varying vec3 vPiso;
void main() {
  #include <begin_vertex>
  #include <skinbase_vertex>
  #include <skinning_vertex>
  vec4 p = modelMatrix * vec4(transformed, 1.0); float h = max(0.0, dot(p.xyz - uSuelo, uArriba));
  p.xyz += h * uCorre - uArriba * dot(p.xyz - uSuelo, uArriba);
  vPiso = p.xyz - uSuelo; gl_Position = projectionMatrix * viewMatrix * p; gl_Position.z = 0.999 * gl_Position.w;
}`,
    fragmentShader: `uniform float uFuerza; varying vec3 vPiso; void main() { float d = length(vPiso); gl_FragColor = vec4(0.0, 0.0, 0.0, uFuerza * exp(-d * d * 4.5)); }` });
  return { m, u };
}
// Aspectos de la tienda sobre el arma: óxido, camuflaje y oro. Se calculan aquí, sin descargar nada, en metros del arma
// (uPropia deshace la cuantización de cada pieza): el dibujo no se corta entre piezas ni se mueve al apuntar.
export const PIELES = { aspecto_oxido: 1, aspecto_camuflaje: 2, aspecto_oro: 3 };
const PIEL = `
uniform float uPiel; varying vec3 vArma;
float pz(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float pn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(pz(i), pz(i + vec3(1, 0, 0)), f.x), mix(pz(i + vec3(0, 1, 0)), pz(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(pz(i + vec3(0, 0, 1)), pz(i + vec3(1, 0, 1)), f.x), mix(pz(i + vec3(0, 1, 1)), pz(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float pMet = -1.0, pRug = -1.0;
void piel(inout vec3 c) {
  float l = dot(c, vec3(0.3, 0.6, 0.1)), sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)); if (sat > 0.30) return;${'' /* el vidrio de la mira se queda como es */}
  vec3 p = vArma; float a = pn(p * 46.0), b = pn(p * 118.0 + 7.0);
  if (uPiel < 1.5) {${'' /* óxido: manchas que se comen el pavón, con el metal pelado en medio */}
    float m = a * 0.66 + b * 0.34 + 0.10 * pn(p * 420.0), k = smoothstep(0.44, 0.60, m); vec3 h = mix(vec3(0.16, 0.045, 0.014), vec3(0.56, 0.19, 0.045), smoothstep(0.50, 0.86, m + 0.25 * (pn(p * 300.0) - 0.5)));
    c = mix(c * vec3(1.05, 0.92, 0.80) + 0.01, h * (0.75 + 0.9 * min(l, 0.5)), k * 0.95); pMet = mix(0.75, 0.05, k); pRug = mix(0.42, 0.92, k);
  } else if (uPiel < 2.5) {${'' /* camuflaje: cuatro tonos de monte, en manchas */}
    float m = pn(p * vec3(38.0, 44.0, 24.0)) * 0.78 + b * 0.22, n = pn(p * vec3(44.0, 34.0, 30.0) + 19.0) * 0.8 + pn(p * 140.0) * 0.2;
    vec3 t = vec3(0.150, 0.185, 0.070); t = mix(t, vec3(0.330, 0.285, 0.150), smoothstep(0.53, 0.56, m)); t = mix(t, vec3(0.062, 0.088, 0.036), smoothstep(0.55, 0.58, n)); t = mix(t, vec3(0.030, 0.026, 0.020), smoothstep(0.66, 0.69, m * 0.5 + n * 0.5 + 0.06));
    c = t * (0.62 + 2.1 * min(l, 0.55)); pMet = 0.0; pRug = 0.66;
  } else {${'' /* oro: metal pulido con un grabado fino en las caras */}
    vec2 q = vec2(p.z * 150.0, (p.y + p.x) * 150.0); float g = abs(sin(q.x + 1.3 * sin(q.y * 0.5)) * sin(q.y + 1.3 * sin(q.x * 0.5))), zona = smoothstep(0.42, 0.56, a);
    c = vec3(0.98, 0.60, 0.16) * (0.60 + 0.9 * min(l, 0.5)); float s = (1.0 - smoothstep(0.02, 0.10, g)) * zona; c *= 1.0 - 0.72 * s; pMet = 1.0; pRug = 0.24 + 0.16 * b + 0.3 * s;
  }
}
`;
/**
 * m: MeshStandardMaterial con normalMap, aoMap y roughnessMap. o: { trama: repeticiones; fuerza, tono; filo: brillo del contorno en la tela; capsulas }.
 * Devuelve sus valores (uniforms); capA, capB y sol solo con cápsulas.
 */
export function vestir(T, m, o, comun) {
  const M = preparar(T), u = { uTrama: { value: M.trama }, uDet: { value: new T.Vector3(o.trama, o.fuerza, o.tono) }, uBorde: comun.borde };
  if (o.capsulas) { u.uCapA = { value: Array.from({ length: CAPSULAS }, () => new T.Vector4(0, -99, 0, 0.001)) }; u.uCapB = { value: Array.from({ length: CAPSULAS }, () => new T.Vector3()) }; u.uSol = comun.sol; u.uCerca = { value: 1 }; }
  if (o.piel) { u.uPiel = { value: 0 }; u.uPropia = { value: new T.Matrix4() }; }
  if (o.heridas) u.uHer = { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 0, 0)) };
  if (o.lugar) Object.assign(u, { uGiro: comun.giro, uLejos: comun.lejos, uTapa: comun.tapa, uNiebla: { value: new T.Vector4(0, 0, 0, 0) }, uLuzF: { value: new T.Vector3(1, 1, 1) }, uDentro: { value: 1 }, uTono: { value: new T.Vector3(1, 1, 1) }, uMugre: { value: new T.Vector2(0, 0) }, uPielZ: { value: new T.Vector4(1, 1, 1, 0) }, uLiso: { value: 0 }, uFilo: { value: new T.Vector4(0, 0, 0, 0) } });
  if (o.heridas || o.remate) u.uMide = { value: new T.Vector4(0, 0, 0, 1) }; // de las unidades de la malla (viene cuantizada) a metros del cuerpo de pie: lo pone figuras.js
  if (o.remate) Object.assign(u, { uRem: { value: new T.Vector4(0, 0, 0, 0) }, uGol: { value: new T.Vector4(0, 1.3, -0.14, 0) }, uGolM: { value: new T.Vector3() }, uArr: { value: new T.Vector3(0, 1, 0) }, uFuerza: { value: 1 }, uPisoM: { value: new T.Vector3() } });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    const cambia = (a, b) => { if (!s.fragmentShader.includes(a)) throw new Error('material: falta ' + a); s.fragmentShader = s.fragmentShader.replace(a, b); };
    cambia('#include <common>', '#include <common>\n' + (o.capsulas ? `#define CAPSULAS ${CAPSULAS}\n` : '') + (o.lugar ? '#define LUGAR\n' : '') + (o.heridas ? '#define HERIDAS\n' : '') + CAB + (o.piel ? PIEL : '') + (o.remate ? REM_F : ''));
    cambia('#include <roughnessmap_fragment>', (o.lugar ? 'orm = texture2D(roughnessMap, vRoughnessMapUv, liso);' : 'orm = texture2D(roughnessMap, vRoughnessMapUv);') + ' float roughnessFactor = roughness * orm.g;');
    cambia('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * orm.b;');
    cambia('#include <normal_fragment_maps>', `
      vec3 mapN = texture2D(normalMap, vNormalMapUv${o.lugar ? ', liso' : ''}).xyz * 2.0 - 1.0; mapN.xy *= normalScale;
      esTela = smoothstep(0.70, 0.82, roughnessFactor) * (1.0 - metalnessFactor);
      vec4 tr = texture2D(uTrama, vNormalMapUv * uDet.x); vec2 dt = mix(tr.ba, tr.rg, esTela) * 2.0 - 1.0; float ma = 1.0 - metalnessFactor;
      mapN.xy += dt * uDet.y * (0.2 + 0.8 * ma); normal = normalize(tbn * mapN);
      diffuseColor.rgb *= 1.0 + (dt.x + dt.y) * uDet.z * ma;`);
    cambia('#include <aomap_fragment>', `
      float oc = max(orm.r, 0.12), sm = mix(1.0, oc * (2.0 - oc) * oc, 0.80);
      #ifdef CAPSULAS
      if (uCerca > 0.5) sm *= mix(0.55, 1.0, tapado(-vViewPosition));
      #endif
      reflectedLight.directDiffuse *= sm; reflectedLight.directSpecular *= sm;
      reflectedLight.indirectDiffuse *= oc;
      reflectedLight.indirectSpecular *= computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), oc, material.roughness);`);
    // en un lugar en 3D la silueta la da su luz: con todo el brillo del borde, los dobladillos salían como hilos blancos
    cambia('#include <opaque_fragment>', `
      float bo = 1.0 - saturate(dot(normal, normalize(vViewPosition))); bo *= bo * bo;
      #ifdef LUGAR
      bo *= 0.4;
      #endif
      outgoingLight += (diffuseColor.rgb * 0.75 + 0.025) * uBorde * bo * (0.25 + ${o.filo ? o.filo.toFixed(2) : '0.75'} * esTela) * oc;
      #include <opaque_fragment>`);
    if (o.piel) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uPropia; varying vec3 vArma;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvArma = (uPropia * vec4(position, 1.0)).xyz;');
      cambia('#include <map_fragment>', '#include <map_fragment>\nif (uPiel > 0.5) piel(diffuseColor.rgb);');
      cambia('float metalnessFactor = metalness * orm.b;', 'float metalnessFactor = metalness * orm.b; if (pMet >= 0.0) { metalnessFactor = pMet; roughnessFactor = pRug; }');
    }
    if (o.heridas) { // balazos: un hueco oscuro y mojado con sangre alrededor, pegado al cuerpo aunque se mueva
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uMide; varying vec3 vQuieto;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQuieto = (bindMatrix * vec4(position, 1.0)).xyz * uMide.w + uMide.xyz;');
      cambia('#include <map_fragment>', `#include <map_fragment>
      float hu = 0.0, hc = 0.0; if (uHer[0].w > 0.0) {${'' /* por capas: hueco casi negro, carne granate en el borde y la sangre que empapó alrededor; el borde, roto */}
        float ru = rn(vQuieto * 70.0) - 0.5, rf = rn(vQuieto * 190.0) - 0.5, hm = 0.0, hh = 0.0;
        for (int i = 0; i < 4; i++) { if (uHer[i].w <= 0.0) continue; vec3 q = vQuieto - uHer[i].xyz; q.z *= 0.22; q.y *= q.y < 0.0 ? 0.42 + 0.45 * abs(ru) : 1.0; float d = length(q) / uHer[i].w + ru * 0.95 + rf * 0.50; hm = max(hm, smoothstep(2.5, 1.5, d)); hc = max(hc, smoothstep(1.45, 1.10, d)); hh = max(hh, smoothstep(0.98, 0.66, d)); }
        vec3 c0 = diffuseColor.rgb; diffuseColor.rgb = mix(c0, c0 * 0.20 + vec3(0.0075, 0.0005, 0.0007), 0.90 * hm); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.034, 0.0022, 0.0030) * (0.55 + 1.5 * (rf + 0.5)), hc); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0022, 0.0006, 0.0006), hh); hu = hm; hc = max(hc, hh); }`);
      cambia('float metalnessFactor', 'roughnessFactor = mix(mix(roughnessFactor, 0.55, hu * 0.7), 0.16, hc); float metalnessFactor');
    }
    if (o.remate) {
      const v = (a, b) => { if (!s.vertexShader.includes(a)) throw new Error('material: falta ' + a); s.vertexShader = s.vertexShader.replace(a, b); };
      v('#include <common>', '#include <common>\nuniform vec3 uPisoM;\n' + (o.heridas ? REM_V.replace(' varying vec3 vQuieto;', '') : 'uniform vec4 uMide;\n' + REM_V));
      if (!o.heridas) v('#include <begin_vertex>', '#include <begin_vertex>\nvQuieto = (bindMatrix * vec4(position, 1.0)).xyz * uMide.w + uMide.xyz;');
      v('#include <skinning_vertex>', `#include <skinning_vertex>
      vDentro = 0.0;
      if (uRem.w > 0.0) { vDentro = aCentro.w;${'' /* cada trozo se va entero, girando, y se queda en el piso */}
        vec4 c4 = vec4((aCentro.xyz - uMide.xyz) / uMide.w, 1.0); vec3 c = (boneMatX * c4 * skinWeight.x + boneMatY * c4 * skinWeight.y + boneMatZ * c4 * skinWeight.z + boneMatW * c4 * skinWeight.w).xyz, h = rz3(aCentro.xyz * 97.0), g = rz3(aCentro.xyz * 61.0 + 5.0);
        vec3 fu = c - uGolM; float lf = length(fu); fu /= lf + 1e-4; float q = max(0.0, uRem.w - lf * (uFuerza < 1.0 ? 0.32 : 0.05) - 0.08 * h.x);
        vec3 ve = fu * uFuerza * (0.55 + 1.3 * h.y) + uArr * uFuerza * 0.7 * h.z + (g - 0.5) * 0.7; float vy = dot(ve, uArr), alto = max(0.0, dot(c - uPisoM, uArr) - 0.03), tl = (vy + sqrt(vy * vy + 19.6 * alto)) / 9.8, tq = min(q, tl);
        float an = tq * (2.0 + 7.0 * g.x); vec3 e = normalize(g - 0.5 + 0.001), r = rota(skinned.xyz - c, e, an); c += ve * tq - uArr * 4.9 * tq * tq;
        skinned = vec4(c + r, 1.0); transformed = (bindMatrixInverse * skinned).xyz; vNormal = rota(vNormal, e, an);
      }`);
      cambia('#include <map_fragment>', `#include <map_fragment>
      if (uRem.x + uRem.y + uRem.z + uRem.w > 0.0) { remate(diffuseColor.rgb, vMapUv); if (!gl_FrontFacing || vDentro > 0.5) { diffuseColor.rgb = mix(vec3(0.03, 0.026, 0.022), vec3(0.17, 0.16, 0.145) * (0.6 + 0.6 * rn(vQuieto * 40.0)), rPi); rEm *= 0.4; } }`);
      cambia('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= (1.0 - rPi) * (1.0 - smoothstep(0.0, 0.6, uRem.z));');
      cambia('float metalnessFactor', 'roughnessFactor = mix(roughnessFactor, 0.93, rPi); orm.b *= 1.0 - rPi; float metalnessFactor');
      cambia('#include <opaque_fragment>', 'outgoingLight += vec3(1.0, 0.34, 0.07) * rEm;\n#include <opaque_fragment>');
    }
    // el pliegue que la camisa trae bajo el pecho: engordada, al bruto le quedaba como un cinturón. Ahí se leen las texturas más borrosas
    if (o.lugar) cambia('#include <map_fragment>', `#include <map_fragment>
      if (uLiso > 0.0) { liso = uLiso * smoothstep(1.02, 1.09, vQuieto.y) * (1.0 - smoothstep(1.34, 1.42, vQuieto.y)) * (1.0 - smoothstep(0.17, 0.22, abs(vQuieto.x))); if (liso > 0.0) diffuseColor.rgb = diffuse * texture2D(map, vMapUv, liso).rgb; }`);
    if (o.lugar) { // figuras: el tono de la ropa de cada una, su mugre a escala grande, la cara de adentro casi a oscuras y el filo de luz del rival
      // solo lo casi negro: el pasamontañas deja de ser un hueco
      cambia('diffuseColor.rgb *= 1.0 + (dt.x + dt.y) * uDet.z * ma;', `diffuseColor.rgb *= 1.0 + (dt.x + dt.y) * uDet.z * ma; diffuseColor.rgb *= mix(vec3(1.0), uTono, esTela);
      if (uPielZ.a > 0.0) {${'' /* la piel del zombi: gris verdosa y húmeda a parches; la sangre seca se queda granate; la ropa no brilla */}
        float pz = (1.0 - esTela) * (1.0 - metalnessFactor)${o.heridas ? ' * (1.0 - hc)' : ''}, lz = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), ve = smoothstep(0.12, 0.24, roughnessFactor), ro = smoothstep(1.7, 3.2, diffuseColor.r / (diffuseColor.g + 0.004));
        float pc0 = pz * ve; pz *= max(max(smoothstep(0.24, 0.27, abs(vQuieto.x)), smoothstep(1.36, 1.44, vQuieto.y)), max(0.10, 0.45 * smoothstep(0.16, 0.10, vQuieto.y)));${'' /* solo lo destapado: las manchas de la ropa tienen la misma aspereza que la piel */}
        diffuseColor.rgb *= mix(0.55, 1.0, max(ve, esTela)); pz *= ve;${'' /* el ojo: apagado, y su punto de luz lo pone la lámpara */}
        vec3 pc = mix(vec3(lz), diffuseColor.rgb, 0.42) * uPielZ.rgb; diffuseColor.rgb = mix(diffuseColor.rgb, mix(pc, diffuseColor.rgb * vec3(0.62, 0.45, 0.50), ro), pc0);
        float hz = ${o.heridas ? 'pz < 0.05 ? 0.0 : smoothstep(0.34, 0.66, rn(vQuieto * vec3(26.0, 17.0, 26.0) + uMugre.x))' : '0.5'}; roughnessFactor = mix(roughnessFactor, mix(0.62, 0.36, max(hz, ro * 0.8)) + 0.10 * abs(dt.x), pz * uPielZ.a); roughnessFactor = max(roughnessFactor, 0.80 * esTela${o.heridas ? ' * (1.0 - hu)' : ''}); }${o.heridas ? `
      if (uMugre.y > 0.0) { float mu = rn(vQuieto * vec3(7.0, 4.5, 7.0) + uMugre.x + 0.6 * dt.x), ba = smoothstep(0.55, 0.05, vQuieto.y), su = smoothstep(0.50, 0.72, mu + 0.22 * ba) * uMugre.y * esTela;
        diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 + 0.55 * (mu - 0.5) * esTela), diffuseColor.rgb * 0.30 + vec3(0.016, 0.012, 0.008), su * 0.75); roughnessFactor = clamp(roughnessFactor + (0.5 - mu) * 0.30 * esTela, 0.35, 1.0); }` : ''}
      diffuseColor.rgb += uFilo.a * smoothstep(0.050, 0.004, dot(diffuseColor.rgb, vec3(0.333)));`);
    }
    if (o.lugar) { // el lugar sin cámara: lo que está más cerca que la figura la tapa (en Guerra no: se ve a través, un poco más clara), y la bruma y la luz de ese punto le caen encima
      // la cara de adentro (cuello, ruedo, rotos, pelo): casi a oscuras y sin calcular luces, que sale antes: con todo el cálculo las figuras costaban un tercio más
      cambia('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float tras = 0.0; if (uTapa > 0.5) { vec3 dm = uGiro * vViewPosition; float df = length(vViewPosition); vec2 du = vec2(atan(-dm.x, dm.z) * 0.1591549, 0.5 - asin(clamp(-dm.y / df, -1.0, 1.0)) * 0.3183099); if (0.5 * pow(160.0, texture2D(uLejos, du).r) < df * 0.95 - 0.45) { if (uTapa < 1.5) discard; tras = 1.0; } }
      if (!gl_FrontFacing${o.remate ? ' && uRem.x + uRem.y + uRem.z + uRem.w <= 0.0' : ''}) { vec4 td = texture2D(map, vMapUv);
        if (uDentro < 0.0 && vQuieto.y > 1.50) discard;
        #ifdef USE_ALPHATEST
        if (td.a * opacity < alphaTest) discard;
        #endif
        gl_FragColor = linearToOutputTexel(vec4((td.rgb * diffuse + 0.003) * uBorde * abs(uDentro) * uLuzF, 1.0)); gl_FragColor.rgb = mix(gl_FragColor.rgb, uNiebla.rgb, uNiebla.a * (1.0 - 0.6 * tras)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.60, 0.57, 0.50), 0.22 * tras); return; }`);
      cambia('#include <opaque_fragment>', `outgoingLight *= uLuzF;
      if (uFilo.g > 0.0 && gl_FrontFacing) { vec3 nl = normalize(vNormal); float fi = 1.0 - saturate(dot(nl, normalize(vViewPosition))); fi *= fi; fi *= fi; outgoingLight += uFilo.rgb * fi * (0.35 + 0.65 * saturate(nl.y * 0.8 + 0.4)) * oc; }
      #include <opaque_fragment>`);
      cambia('#include <colorspace_fragment>', '#include <colorspace_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uNiebla.rgb, uNiebla.a * (1.0 - 0.6 * tras)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.60, 0.57, 0.50), 0.22 * tras);');
    }
  };
  const clave = 'encierro' + (o.capsulas ? 1 : 0) + (o.lugar ? 'L' : '') + (o.heridas ? 'H' : '') + (o.piel ? 'P' : '') + (o.remate ? 'R' : '') + (o.filo || ''); m.customProgramCacheKey = () => clave;
  return u;
}
