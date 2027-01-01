// Armas en 3D con materiales reales (metal, polímero, tela) sobre el lienzo del juego.
//
// gun.js sigue mandando: calcula la pose, el retroceso, la recarga y los efectos. Aquí solo se dibuja la
// malla con esa misma pose en un lienzo WebGL aparte y se copia donde gun.js diga (la pantalla o la foto del
// arma), en el mismo orden de siempre. Cuándo se enciende y cuándo se apaga lo decide encender.js.
import { capa3d } from '../gun.js';
import { crearLuz } from './luz.js';

// Una por arma. Agregar un arma = generar su .glb (tools/armas3d) y sumarla aquí.
const de = (n) => ({ url: `modelos/${n}/${n}.glb` }), GUANTE = 'modelos/mano/mano.glb';
export const MODELOS = { pistola: de('pistola'), escopeta: de('escopeta'), rifle: de('rifle'), magnum: de('magnum'), garras: de('garras'), golpe: de('golpe') }; // golpe: puño y patada (armas/golpe-vista.js) · garras: las manos del zombi en Infección (modos/infeccion.js)
// índices de los grupos móviles de gun.js
const GRUPO = { base: 0, corredera: 1, cargador: 2, manoi: 3, bomba: 4, tambor: 5, martillo: 6, gatillo: 7 };
const PIXELES = 620000, PIXELES_LIGERA = 380000; // tope de píxeles por dibujo

let T = null, Mat = null, r = null, lienzo = null, escena = null, cam3 = null, luz = null, lector = null, op = {};
let ligera = false, tope = PIXELES, actual = null, alPerder = null;
const listos = new Map(), pidiendo = new Map();
export const medidas = { dibujos: 0, triangulos: 0, ms: 0, pintadas: 0, pixeles: 0 };

/** ¿Vale la pena en este equipo? El que no pueda sigue con el dibujo de siempre. */
function nativa(g) { try { return !!(g.Capacitor && g.Capacitor.isNativePlatform && g.Capacitor.isNativePlatform()); } catch (e) { return false; } }
export function equipoApto(g = globalThis) {
  const n = g.navigator || {}, c = n.connection || {};
  if (n.deviceMemory && n.deviceMemory < 2) return false; // deviceMemory redondea hacia abajo: un celular de 3 GB dice 2
  // Ahorro de datos o red lenta: solo cuenta en la web, donde hay que descargar los modelos. La app los trae adentro.
  if (!nativa(g) && (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || ''))) return false;
  return typeof g.WebGL2RenderingContext !== 'undefined';
}
/** Celular de gama media-baja: mismas descargas, pero en memoria las texturas van a la mitad y se pintan menos píxeles. */
export function esLigero(g = globalThis) { const n = g.navigator || {}; return !!(n.deviceMemory && n.deviceMemory <= 4); }

/**
 * Prepara WebGL. No enciende nada: eso lo hace prender(). false = este equipo no puede.
 * o.alPerder: el sistema se llevó la memoria gráfica. o.lienzo, o.contexto, o.imagen y o.leer: pruebas sin navegador.
 */
export async function preparar(o = {}) {
  if (r) return true;
  if (!o.contexto && !equipoApto()) return false;
  try {
    const [three, gltf, mat] = await Promise.all([import('../../vendor/three/three.module.min.js'), import('../../vendor/three/gltf.min.js'), import('./materiales.js')]);
    T = three; Mat = mat; op = o;
    ligera = o.ligera === undefined ? esLigero() : !!o.ligera;
    tope = o.pixeles || (ligera ? PIXELES_LIGERA : PIXELES);
    lienzo = o.lienzo || document.createElement('canvas');
    // sin GPU de verdad (dibujo por software) sería más lento que el 2D: que falle
    r = new T.WebGLRenderer({ canvas: lienzo, context: o.contexto, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    r.setPixelRatio(1); r.setClearColor(0, 0); r.setSize(64, 64, false);
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.35;
    alPerder = o.alPerder || null;
    const mio = r;
    if (lienzo.addEventListener) lienzo.addEventListener('webglcontextlost', () => { if (r !== mio) return; soltarTodo(); if (alPerder) alPerder(); });
    escena = new T.Scene();
    cam3 = new T.PerspectiveCamera(50, 1, 0.02, 3);
    luz = crearLuz(T, r, escena);
    lector = new gltf.GLTFLoader(); lector.setMeshoptDecoder(gltf.MeshoptDecoder);
    dentro = { T, Mat, r, escena, cam3, luz, lector, lienzo, op, ligera };
    return true;
  } catch (e) { soltarTodo(); return false; }
}
export function prender() { if (!r) return false; Object.assign(capa3d, { dibujar, medir, lista: (d) => listos.has(d.id), mano: (d) => { const m = listos.get(d.id); return !!(m && m.mano); }, luz: () => luz.version }); return true; }
export function apagar() { capa3d.dibujar = null; capa3d.activa = false; }

// ---------------------------------------------------------------- lo que comparte con las figuras (figuras.js)
let piso = 0, dentro = null;
/** Las piezas del WebGL abierto, o null si no hay. Es el mismo objeto mientras no se suelte la memoria. */
export function interno() { return dentro; }
/** Lado mínimo del lienzo mientras haya figuras (0 = el que pida el arma). Devuelve el alto actual. */
export function reservar(lado) { piso = lado; if (r && lado && (lienzo.width < lado || lienzo.height < lado)) r.setSize(Math.max(lado, lienzo.width), Math.max(lado, lienzo.height), false); return lienzo ? lienzo.height : 0; }
/** Aparta el arma de la escena mientras se pintan las figuras. */
export function entrar() { const m = actual; if (m) escena.remove(m.raiz); return m; }
export function salir(m) { if (m) escena.add(m.raiz); }

/** ¿Ya está cargada esta arma? */
export function lista(id) { return listos.has(id); }

const cuadro = () => new Promise((res) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => res()) : setTimeout(res, 0)));

const traer = (url) => (op.leer ? op.leer(url).then((b) => lector.parseAsync(b, '')) : lector.loadAsync(url));
// El guante y la manga son la misma imagen en todas las armas: se descarga una vez y en la memoria queda una sola copia.
let guante = null;
function guantes() {
  if (!guante) { const p = guante = traer(GUANTE).then((g) => { let m = null; g.scene.traverse((o) => { if (o.isMesh) { m = o.material; o.geometry.dispose(); } }); return m; }); p.catch(() => { if (guante === p) guante = null; }); }
  return guante;
}

/** Descarga un arma y la sube a la memoria gráfica de a poco, sin tirones. Mientras llega, sigue el dibujo de siempre. */
export function pedir(id) {
  if (!r || !MODELOS[id] || listos.has(id)) return Promise.resolve(listos.get(id) || null);
  if (pidiendo.has(id)) return pidiendo.get(id);
  const url = MODELOS[id].url, mio = r;
  const p = Promise.all([traer(url), id === 'garras' ? null : guantes()]).then(async ([g, gu]) => {
    if (r !== mio) return null;
    const m = armar(g.scene, gu); await achicar(m.texturas);
    if (r !== mio) return null;
    if (!op.contexto) {
      for (const t of m.texturas) { await cuadro(); if (r !== mio) return null; r.initTexture(t); }
      await r.compileAsync(m.raiz, cam3, escena);
      if (r !== mio) return null;
    }
    listos.set(id, m);
    return m;
  }).catch(() => null).then((m) => { pidiendo.delete(id); return m; });
  pidiendo.set(id, p);
  return p;
}
/** Suelta la memoria de las armas cargadas. */
export function soltar() {
  for (const m of listos.values()) {
    for (const t of m.texturas) t.dispose();
    for (const n of m.nodos) { n.o.geometry.dispose(); n.o.material.dispose(); }
    if (escena) escena.remove(m.raiz);
  }
  listos.clear(); guante = null; actual = null;
}
/** Suelta todo, WebGL incluido. preparar() empieza de nuevo. */
export function soltarTodo() {
  apagar(); if (Mat) Mat.soltar();
  try { soltar(); if (r) { r.dispose(); if (!op.contexto) r.forceContextLoss(); } } catch (e) { /* ya no estaba */ }
  r = null; dentro = null; piso = 0; actual = null; luz = null; escena = null; lector = null; lienzo = null; pidiendo.clear(); guante = null;
}

/** Gama media-baja: texturas a la mitad, para que ocupen la cuarta parte de la memoria gráfica. */
export async function achicar(texturas) {
  if (!ligera || typeof createImageBitmap !== 'function') return;
  for (const t of texturas) {
    const i = t.image; if (!i || !(i.width > 300) || t.isDataTexture || t.chica) continue;
    t.chica = true; // las del guante las comparten todas las armas: se achican una vez
    const n = await createImageBitmap(i, { resizeWidth: i.width >> 1, resizeHeight: i.height >> 1, resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => null);
    if (!n) continue; // sin recorte: se queda la grande
    t.image = n; t.source.needsUpdate = true; t.needsUpdate = true; if (i.close) i.close();
  }
}

function armar(raiz, gu) {
  const nodos = [], texturas = new Set();
  raiz.updateMatrixWorld(true);
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingBox();
    // el nodo trae la escala de la cuantización: se guarda y se compone con la pose
    const propia = o.matrixWorld.clone(), c = o.geometry.boundingBox.clone().applyMatrix4(propia);
    nodos.push({ o, propia, caja: [c.min.x, c.min.y, c.min.z, c.max.x, c.max.y, c.max.z], grupo: GRUPO[o.userData.mueve] || 0, mejora: o.userData.mejora || '', sin: o.userData.sin || '', apoyo: !!o.userData.apoyo, tela: o.material.name === 'mano' });
    o.matrixAutoUpdate = false; o.frustumCulled = false;
    const mt = o.material;
    const arma = mt.name !== 'mano' && mt.name !== 'garra';
    if (!mt.vestido) { mt.vestido = true; mt.piel = Mat.vestir(T, mt, mt.name === 'mano' ? { trama: 15, fuerza: 0.46, tono: 0.15, filo: 0.35 } : mt.name === 'garra' ? { trama: 15, fuerza: 0.30, tono: 0.10 } : { trama: 36, fuerza: 0.16, tono: 0.05, piel: true }, luz); }
    if (arma) o.onBeforeRender = () => { if (mt.piel.uPiel.value) { mt.piel.uPropia.value.copy(propia); mt.uniformsNeedUpdate = true; } }; // solo con un aspecto de la tienda
    if (mt.name === 'mano' && gu) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) mt[k] = gu[k];
    if (mt.map) mt.map.anisotropy = Math.min(4, r.capabilities.getMaxAnisotropy());
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (mt[k]) texturas.add(mt[k]);
  });
  const g = new T.Group(); g.matrixAutoUpdate = false;
  for (const n of nodos) { n.o.removeFromParent(); g.add(n.o); }
  return { raiz: g, nodos, texturas, tono: -1, mano: nodos.some((n) => n.grupo === GRUPO.manoi) };
}

let A = null, B = null;
// gun.js usa z hacia adelante y Three z hacia atrás: M3 = S·M·S con S = diag(1, 1, -1)
function pasar(m, R, px, py, pz, tx, ty, tz) {
  const x = px + tx - (R[0] * px + R[1] * py + R[2] * pz), y = py + ty - (R[3] * px + R[4] * py + R[5] * pz), z = pz + tz - (R[6] * px + R[7] * py + R[8] * pz);
  return m.set(R[0], R[1], -R[2], x, R[3], R[4], -R[5], y, -R[6], -R[7], R[8], -z, 0, 0, 0, 1);
}

// Lo que se ve depende del nivel (mejoras de armas-niveles.js) y de la recarga: la mano de apoyo suelta el arma
// y aparece la que trae la munición.
// Mientras la mano trae la munición no se ve la del arma, y cuando ya entró la mano se va vacía: si no, habría dos cargadores.
// d.rec: por dónde va la recarga, con los tiempos de poseRecarga.
const metida = (d) => d.rec >= 0 && (d.id === 'escopeta' ? d.rec >= 0.15 && ((d.rec - 0.15) % 0.18) / 0.17 > 0.56 : d.rec > 0.565);
function visible(n, d) {
  if (n.grupo === GRUPO.manoi && !n.tela && metida(d)) return false;
  if (n.grupo === GRUPO.cargador && d.rec >= 0.36 && !metida(d) && !d.sinMano) return false;
  const mj = d.mejoras;
  if (n.mejora && !(mj && mj[n.mejora])) return false;
  if (n.sin && mj && mj[n.sin]) return false;
  if (n.apoyo && d.sinApoyo) return false;
  return n.grupo !== GRUPO.manoi || !d.sinMano;
}

/** Rectángulo que ocupa el arma en la pantalla, por las esquinas de la caja de cada pieza. */
export function medir(d, c) {
  const m = listos.get(d.id);
  if (!m) return false;
  if (!A) { A = new T.Matrix4(); B = new T.Matrix4(); }
  pasar(A, d.GM, d.GP[0], d.GP[1], d.GP[2], d.GO[0], d.GO[1], d.GO[2]);
  c.x0 = c.y0 = 1e9; c.x1 = c.y1 = -1e9;
  for (const n of m.nodos) {
    const g = d.grupos[n.grupo];
    if (!g.vis || !visible(n, d)) continue;
    const s = n.apoyo ? d.suelta || 0 : 0, e = pasar(B, g.m, g.p[0], g.p[1], g.p[2], g.t[0] - 0.07 * s, g.t[1] - 0.24 * s, g.t[2] - 0.10 * s).premultiply(A).elements, q = n.caja;
    for (let i = 0; i < 8; i++) {
      const x = q[i & 1 ? 3 : 0], y = q[i & 2 ? 4 : 1], z = q[i & 4 ? 5 : 2];
      const w = Math.max(0.02, -(e[2] * x + e[6] * y + e[10] * z + e[14]));
      const sx = d.W / 2 + (e[0] * x + e[4] * y + e[8] * z + e[12]) / w * d.F, sy = d.H / 2 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / w * d.F;
      if (sx < c.x0) c.x0 = sx; if (sx > c.x1) c.x1 = sx;
      if (sy < c.y0) c.y0 = sy; if (sy > c.y1) c.y1 = sy;
    }
  }
  return c.x1 > c.x0;
}

const caja = { x0: 0, y0: 0, x1: 0, y1: 0 };
/** Dibuja en ctx (coordenadas de pantalla). escala: píxeles del destino por px. d: datos3d de gun.js. true si dibujó. */
export function dibujar(ctx, d, escala) {
  const m = listos.get(d.id);
  if (!m || !r || !medir(d, caja)) return false;
  const t0 = performance.now();
  if (actual !== m) { if (actual) escena.remove(actual.raiz); escena.add(m.raiz); actual = m; }
  // solo se pinta el rectángulo del arma (con el margen de la foto), a lo sumo a la nitidez de la pantalla
  const x0 = Math.floor(Math.max(-48, caja.x0 - 3)), y0 = Math.floor(Math.max(-48, caja.y0 - 3));
  const w = Math.ceil(Math.min(d.W + 48, caja.x1 + 3)) - x0, h = Math.ceil(Math.min(d.H + 48, caja.y1 + 3)) - y0;
  if (!(w > 0 && h > 0)) return true; // fuera de la pantalla: no hay nada que pintar
  const k = Math.min(escala || 1, Math.sqrt(tope / (w * h))), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
  // el lienzo crece de a bloques y no se achica en cada cuadro: cambiar de tamaño vuelve a pedir memoria
  const sobra = lienzo.width * lienzo.height > Math.max(cw * ch * 3, piso * piso * 1.5);
  if (lienzo.width < cw || lienzo.height < ch || sobra) r.setSize(Math.max(sobra ? piso : lienzo.width, Math.ceil(cw / 64) * 64), Math.max(sobra ? piso : lienzo.height, Math.ceil(ch / 64) * 64), false);
  r.setViewport(0, 0, cw, ch); r.setScissor(0, 0, cw, ch); r.setScissorTest(true);
  cam3.near = 0.02; cam3.far = 3; cam3.fov = 2 * Math.atan(d.H / 2 / d.F) * 180 / Math.PI; cam3.aspect = d.W / d.H;
  cam3.setViewOffset(d.W, d.H, x0, y0, w, h);
  m.raiz.matrix.copy(A); m.raiz.matrixWorldNeedsUpdate = true;
  for (const n of m.nodos) {
    const g = d.grupos[n.grupo];
    n.o.visible = g.vis && visible(n, d);
    if (n.o.visible && n.o.morphTargetInfluences) n.o.morphTargetInfluences[0] = g.cierra || 0; // dedos: 0 abiertos, 1 cerrados
    const s = n.apoyo ? d.suelta || 0 : 0; // la mano de apoyo baja y se va, no desaparece de golpe
    if (n.o.visible) n.o.matrix.copy(pasar(B, g.m, g.p[0], g.p[1], g.p[2], g.t[0] - 0.07 * s, g.t[1] - 0.24 * s, g.t[2] - 0.10 * s)).multiply(n.propia);
  }
  // nivel 5: acero bronceado. Aspecto comprado en la tienda: óxido, camuflaje u oro (materiales.js)
  const ac = d.mejoras && d.mejoras.acabado, tono = ac && ac.cuerpo ? ac.cuerpo : ac === 'veterano' ? '#ffd9a0' : '#ffffff';
  if (m.tono !== tono) {
    m.tono = tono; const piel = (ac && Mat.PIELES[ac.id]) || 0;
    for (const n of m.nodos) if (!n.tela) {
      const c = n.o.material.color.set(piel ? '#ffffff' : tono), u = n.o.material.piel; if (u && u.uPiel) { u.uPiel.value = piel; n.o.material.uniformsNeedUpdate = true; }
      if (ac && ac.cuerpo && !piel) c.setRGB(Math.min(2, c.r / 0.56), Math.min(2, c.g / 0.515), Math.min(2, c.b / 0.425)); // un aspecto sin dibujo propio: solo su color
    }
  }
  luz.fogonazo(d.flash, d.flX, d.flY, -d.flZ);
  r.render(escena, cam3);
  // WebGL cuenta desde abajo: el rectángulo pintado queda al pie del lienzo
  ctx.drawImage(op.imagen ? op.imagen() : lienzo, 0, lienzo.height - ch, cw, ch, x0, y0, w, h);
  medidas.dibujos = r.info.render.calls; medidas.triangulos = r.info.render.triangles; medidas.pintadas++; medidas.pixeles = cw * ch;
  medidas.ms += (performance.now() - t0 - medidas.ms) * 0.05;
  return true;
}
/** Una vez por segundo: la luz sigue a la cámara (muestra de camera.js) o a la del escenario sin cámara (null). */
export function ponerLuz(muestra) { if (luz) luz.medir(muestra); }
