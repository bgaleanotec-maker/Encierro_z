// Armas en 3D con materiales reales (metal, polímero, tela) sobre el lienzo del juego.
//
// gun.js sigue mandando: calcula la pose, el retroceso, la recarga y los efectos. Aquí solo se dibuja la
// malla con esa misma pose en un lienzo WebGL aparte y se copia al lienzo del juego, en el mismo orden de
// siempre (humo, fogonazo, arma, casquillos). Si falta algo (WebGL, memoria, el archivo), queda el dibujo 2D.
import { capa3d } from '../gun.js';
import { crearLuz } from './luz.js';

// Un renglón por arma. Agregar un arma = generar su .glb y sumar el renglón.
export const MODELOS = { pistola: { url: 'modelos/pistola/pistola.glb' } };
// índices de los grupos móviles de gun.js
const GRUPO = { base: 0, corredera: 1, cargador: 2, gatillo: 7 };
const PIXELES = 620000; // tope de píxeles del lienzo 3D (gama media); el gobernador lo puede bajar

let T = null, r = null, lienzo = null, escena = null, cam3 = null, luz = null, cargador3 = null;
let ajustes = { pixeles: PIXELES, opciones: null };
const listos = new Map(), pidiendo = new Map();
let actual = null;
export const medidas = { dibujos: 0, triangulos: 0, ms: 0 };

/** ¿Vale la pena en este equipo? Se decide una vez; el que no pueda sigue con el dibujo 2D. */
export function equipoApto() {
  const n = globalThis.navigator || {};
  if (n.deviceMemory && n.deviceMemory < 3) return false;
  if (n.connection && n.connection.saveData) return false;
  return typeof WebGL2RenderingContext !== 'undefined';
}

/** Prende la capa 3D. o.lienzo y o.contexto son para las pruebas sin navegador. */
export async function activar(o = {}) {
  if (r) { capa3d.dibujar = dibujar; return true; }
  if (!o.contexto && !equipoApto()) return false;
  try {
    const [three, gltf] = await Promise.all([import('../../vendor/three/three.module.min.js'), import('../../vendor/three/gltf.min.js')]);
    T = three;
    lienzo = o.lienzo || document.createElement('canvas');
    r = new T.WebGLRenderer({ canvas: lienzo, context: o.contexto, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setClearColor(0, 0);
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.35;
    if (lienzo.addEventListener) lienzo.addEventListener('webglcontextlost', (e) => { e.preventDefault(); capa3d.dibujar = null; });
    if (o.pixeles) ajustes.pixeles = o.pixeles;
    ajustes.opciones = o;
    escena = new T.Scene();
    cam3 = new T.PerspectiveCamera(50, 1, 0.02, 3);
    luz = crearLuz(T, r, escena);
    cargador3 = new gltf.GLTFLoader(); cargador3.setMeshoptDecoder(gltf.MeshoptDecoder);
  } catch (e) { r = null; return false; }
  capa3d.dibujar = dibujar;
  return true;
}
export function desactivar() { capa3d.dibujar = null; }
export function ponerPixeles(n) { ajustes.pixeles = n; }
export function luzDesde(fuente, w, h) { if (luz) luz.medir(fuente, w, h); }

/** Descarga un arma en segundo plano. Mientras llega, el juego sigue con el dibujo 2D. */
export function pedir(id) {
  if (!r || !MODELOS[id] || listos.has(id)) return Promise.resolve(listos.get(id) || null);
  if (pidiendo.has(id)) return pidiendo.get(id);
  const o = ajustes.opciones || {};
  const p = (o.leer ? o.leer(MODELOS[id].url).then((b) => cargador3.parseAsync(b, '')) : cargador3.loadAsync(MODELOS[id].url)).then(async (g) => {
    const m = preparar(g.scene);
    if (r.compileAsync && !o.contexto) await r.compileAsync(m.raiz, cam3, escena); // sin tirón al aparecer
    listos.set(id, m);
    return m;
  }).catch(() => { delete MODELOS[id]; return null; });
  pidiendo.set(id, p);
  return p;
}
/** Suelta la memoria de las armas que no están en uso (al volver al menú o si el sistema avisa). */
export function soltar(menos) {
  for (const [id, m] of listos) {
    if (id === menos) continue;
    m.raiz.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); const a = o.material; for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap']) if (a[k]) a[k].dispose(); a.dispose(); } });
    if (actual === m) { escena.remove(m.raiz); actual = null; }
    listos.delete(id); pidiendo.delete(id);
  }
}

function preparar(raiz) {
  const nodos = [];
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    // el nodo trae la escala de la cuantización: se guarda y se compone con la pose
    o.updateMatrixWorld(true);
    nodos.push({ o, propia: o.matrixWorld.clone(), grupo: GRUPO[o.userData.mueve] || 0, mejora: o.userData.mejora || '', nombre: o.name });
    o.matrixAutoUpdate = false; o.frustumCulled = false;
    const mt = o.material;
    if (mt.map) mt.map.anisotropy = Math.min(4, r.capabilities.getMaxAnisotropy());
    mt.envMapIntensity = 1;
  });
  for (const n of nodos) { n.o.removeFromParent(); }
  const g = new T.Group(); g.matrixAutoUpdate = false;
  for (const n of nodos) { g.add(n.o); n.o.matrixWorldAutoUpdate = true; }
  return { raiz: g, nodos };
}

let A = null, B = null;
// gun.js usa z hacia adelante y Three z hacia atrás: M3 = S·M·S con S = diag(1, 1, -1)
function pasar(m, R, px, py, pz, tx, ty, tz) {
  const x = px + tx - (R[0] * px + R[1] * py + R[2] * pz), y = py + ty - (R[3] * px + R[4] * py + R[5] * pz), z = pz + tz - (R[6] * px + R[7] * py + R[8] * pz);
  return m.set(R[0], R[1], -R[2], x, R[3], R[4], -R[5], y, -R[6], -R[7], R[8], -z, 0, 0, 0, 1);
}

function visible(n, mj) {
  if (n.mejora === 'mira') return !!(mj && mj.mira);
  if (n.mejora === 'silenciador') return !!(mj && mj.silenciador);
  if (n.mejora === 'contrapeso') return !!(mj && mj.empunadura);
  if (n.mejora === 'cargador_largo') return !!(mj && mj.cargador);
  if (n.nombre === 'cargador') return !(mj && mj.cargador);
  return true;
}

/** Devuelve true si dibujó. d: datos3d de gun.js */
export function dibujar(ctx, d) {
  const m = listos.get(d.id);
  if (!m) { pedir(d.id); return false; }
  const t0 = performance.now();
  if (actual !== m) { if (actual) escena.remove(actual.raiz); escena.add(m.raiz); actual = m; }
  if (!A) { A = new T.Matrix4(); B = new T.Matrix4(); }
  // solo se pinta la franja donde está el arma: menos píxeles
  const y0 = Math.floor(d.H * 0.26), h = d.H - y0, w = d.W;
  const dpr = globalThis.devicePixelRatio || 1;
  const k = Math.min(dpr, Math.sqrt(ajustes.pixeles / (w * h)));
  const cw = Math.round(w * k), ch = Math.round(h * k);
  if (lienzo.width !== cw || lienzo.height !== ch) r.setSize(cw, ch, false);
  cam3.fov = 2 * Math.atan(d.H / 2 / d.F) * 180 / Math.PI; cam3.aspect = d.W / d.H;
  cam3.setViewOffset(d.W, d.H, 0, y0, w, h);
  pasar(A, d.GM, d.GP[0], d.GP[1], d.GP[2], d.GO[0], d.GO[1], d.GO[2]);
  m.raiz.matrix.copy(A); m.raiz.matrixWorldNeedsUpdate = true;
  for (const n of m.nodos) {
    const g = d.grupos[n.grupo];
    n.o.visible = g.vis && visible(n, d.mejoras);
    if (n.o.visible) n.o.matrix.copy(pasar(B, g.m, g.p[0], g.p[1], g.p[2], g.t[0], g.t[1], g.t[2])).multiply(n.propia);
  }
  const ac = d.mejoras && d.mejoras.acabado, tono = !ac ? 0xffffff : ac === 'veterano' ? 0xffd9a0 : 0xffffff; // nivel 5: acero bronceado
  if (m.tono !== tono) { m.tono = tono; for (const n of m.nodos) if (n.nombre !== 'mano') n.o.material.color.setHex(tono); }
  luz.fogonazo(d.flash, d.flX, d.flY, -d.flZ);
  luz.paso(ctx);
  r.render(escena, cam3);
  const o = ajustes.opciones;
  ctx.drawImage(o && o.imagen ? o.imagen() : lienzo, 0, y0, w, h);
  medidas.dibujos = r.info.render.calls; medidas.triangulos = r.info.render.triangles;
  medidas.ms += (performance.now() - t0 - medidas.ms) * 0.05;
  return true;
}
