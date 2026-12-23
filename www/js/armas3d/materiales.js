// Lo que da el aspecto real y no se descarga: la trama de la tela y el poro de la piel (dos texturas pequeñas que se
// repiten, hechas aquí por código), la pelusa que aclara el borde de la ropa, el sol tapado en los pliegues y, en las
// figuras, la sombra que la cabeza, los brazos y el arma hacen sobre el cuerpo.
//
// Se engancha al material de siempre de Three. La tela se reconoce por su aspereza; el metal, por su mapa.
const LADO = 256;
let mapas = null;                 // { T, tela, grano }: una vez por WebGL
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
// alto -> textura: pendiente en R y G, alto en B
function textura(T, alto, fuerza) {
  const h = new Float32Array(LADO * LADO), d = new Uint8Array(LADO * LADO * 4), M = LADO - 1;
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) h[y * LADO + x] = alto(x / LADO, y / LADO);
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
    const o = (y * LADO + x) * 4, a = h[y * LADO + ((x - 1) & M)] - h[y * LADO + ((x + 1) & M)], b = h[((y - 1) & M) * LADO + x] - h[((y + 1) & M) * LADO + x];
    d[o] = 127.5 + 127.5 * Math.max(-1, Math.min(1, a * fuerza)); d[o + 1] = 127.5 + 127.5 * Math.max(-1, Math.min(1, b * fuerza)); d[o + 2] = 255 * Math.max(0, Math.min(1, h[y * LADO + x])); d[o + 3] = 255;
  }
  const t = new T.DataTexture(d, LADO, LADO, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export function preparar(T) {
  if (mapas && mapas.T === T) return mapas;
  const a = ruido(32, 7), b = ruido(64, 11), c = ruido(16, 5), P = Math.PI * 2;
  // sarga: hilos en diagonal, cada uno un poco distinto
  const tela = textura(T, (u, v) => {
    const k = 32, x = u * k, y = v * k, hilo = Math.abs(Math.sin(P / 2 * (x + y * 0.5))), cruce = 0.5 + 0.5 * Math.cos(P * (y * 1 - Math.floor(x + y * 0.5) * 0.5));
    return 0.18 + 0.42 * Math.sqrt(hilo) * (0.62 + 0.38 * cruce) + 0.22 * (b(u * 64, v * 64) - 0.5) + 0.36 * (a(u * 32, v * 32) - 0.5) * 0.6 + 0.24 * c(u * 16, v * 16);
  }, 2.2);
  // poro: celdas redondeadas de varios tamaños
  const celdas = (k, s) => { const px = ruido(k, s), py = ruido(k, s + 9); return (u, v) => { const x = u * k, y = v * k, X = Math.floor(x), Y = Math.floor(y); let m = 9, m2 = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const dx = X + i + px(X + i, Y + j) - x, dy = Y + j + py(X + i, Y + j) - y, q = dx * dx + dy * dy; if (q < m) { m2 = m; m = q; } else if (q < m2) m2 = q; } return Math.min(1, (Math.sqrt(m2) - Math.sqrt(m)) * 1.6); }; };
  const c1 = celdas(32, 21), c2 = celdas(64, 33);
  const grano = textura(T, (u, v) => 0.10 + 0.42 * Math.sqrt(c1(u, v)) + 0.20 * c2(u, v) + 0.22 * b(u * 64, v * 64) + 0.14 * a(u * 32, v * 32), 1.7);
  mapas = { T, tela, grano };
  return mapas;
}
export function soltar() { if (mapas) { mapas.tela.dispose(); mapas.grano.dispose(); } mapas = null; }

const CAB = `
uniform sampler2D uTela, uGrano; uniform vec4 uDet; uniform vec3 uBorde;
#ifdef CAPSULAS
uniform vec4 uCapA[CAPSULAS]; uniform vec3 uCapB[CAPSULAS]; uniform vec3 uSol;
float tapado(vec3 p) { // de aquí al sol, ¿pasa cerca de una cápsula?
  float l = 1.0;
  for (int i = 0; i < CAPSULAS; i++) {
    vec3 a = uCapA[i].xyz, e = uCapB[i], w = a - p; float ee = dot(e, e) + 1e-5, es = dot(e, uSol), we = dot(w, e), ws = dot(w, uSol);
    float s = clamp((es * ws - we) / (ee - es * es + 1e-5), 0.0, 1.0); vec3 q = w + e * s; float t = min(dot(q, uSol), 0.9), d = length(q - uSol * t), r = uCapA[i].w;
    l *= 1.0 - smoothstep(r * 1.35 + t * 0.16, r * 0.45, d) * smoothstep(r * 0.7, r * 1.5, t);
  }
  return l;
}
#endif
float esTela = 0.0;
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
/**
 * m: MeshStandardMaterial con normalMap, aoMap y roughnessMap. o: { tela, grano: repeticiones; fuerza, tono; capsulas }.
 * Devuelve sus valores (uniforms); capA, capB y sol solo con cápsulas.
 */
export function vestir(T, m, o, comun) {
  const M = preparar(T), u = { uTela: { value: M.tela }, uGrano: { value: M.grano }, uDet: { value: new T.Vector4(o.tela, o.grano, o.fuerza, o.tono) }, uBorde: comun.borde };
  if (o.capsulas) { u.uCapA = { value: Array.from({ length: CAPSULAS }, () => new T.Vector4(0, -99, 0, 0.001)) }; u.uCapB = { value: Array.from({ length: CAPSULAS }, () => new T.Vector3()) }; u.uSol = comun.sol; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    const cambia = (a, b) => { if (!s.fragmentShader.includes(a)) throw new Error('material: falta ' + a); s.fragmentShader = s.fragmentShader.replace(a, b); };
    cambia('#include <common>', '#include <common>\n' + (o.capsulas ? `#define CAPSULAS ${CAPSULAS}\n` : '') + CAB);
    cambia('#include <normal_fragment_maps>', `
      vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; mapN.xy *= normalScale;
      esTela = smoothstep(0.70, 0.82, roughnessFactor) * (1.0 - metalnessFactor);
      vec4 dA = texture2D(uTela, vNormalMapUv * uDet.x), dB = texture2D(uGrano, vNormalMapUv * uDet.y);
      vec3 dt = mix(dB.xyz, dA.xyz, esTela); float fu = uDet.z * (1.0 - 0.8 * metalnessFactor);
      mapN.xy += (dt.xy * 2.0 - 1.0) * fu; normal = normalize(tbn * mapN);
      diffuseColor.rgb *= 1.0 + (dt.z - 0.45) * uDet.w * (1.0 - metalnessFactor);
      roughnessFactor = clamp(roughnessFactor + (0.45 - dt.z) * 0.22 * (1.0 - esTela), 0.05, 1.0);`);
    cambia('#include <aomap_fragment>', `
      float oc = texture2D(aoMap, vAoMapUv).r, sm = mix(1.0, oc * (2.0 - oc) * oc, 0.80);
      #ifdef CAPSULAS
      sm *= mix(0.55, 1.0, tapado(-vViewPosition));
      #endif
      reflectedLight.directDiffuse *= sm; reflectedLight.directSpecular *= sm;
      #include <aomap_fragment>`);
    cambia('#include <opaque_fragment>', `
      float bo = 1.0 - saturate(dot(normal, normalize(vViewPosition))); bo *= bo * bo;
      outgoingLight += (diffuseColor.rgb * 0.75 + 0.025) * uBorde * bo * (0.25 + 0.75 * esTela) * oc;
      #include <opaque_fragment>`);
  };
  const clave = 'encierro' + (o.capsulas ? 1 : 0); m.customProgramCacheKey = () => clave;
  return u;
}
