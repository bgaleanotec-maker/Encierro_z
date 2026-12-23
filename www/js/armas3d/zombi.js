// Zombi de muestra en 3D. Apagado: solo se ve con ?zombi3d=si, para compararlo con el dibujo de siempre.
//
// enemies.js sigue mandando: dónde está, hacia dónde va, cuándo ataca, cuándo lo hieren y cómo cae. Aquí se mueven
// los huesos con esos mismos datos. Todos los zombis del cuadro se pintan de una vez en un lienzo WebGL (cada uno en
// su recuadro) y enemies.js copia cada recuadro en el orden de siempre, de lejos a cerca, con su sombra en el piso.
import { cam, OJO } from '../world.js';
import { capaZombi } from '../enemies.js';
import * as FJ from '../fisica-juego.js';
import { muestraColor } from '../camera.js';
import { verCamara } from '../escenarios.js';
import { crearLuz } from './luz.js';

export const MODELO = 'modelos/zombi/zombi.glb';
const LADO = 1024, MAX = 10;            // lienzo compartido y zombis por cuadro
const REPOSO = {};                      // dirección de cada hueso largo en la pose del modelo
let T = null, r = null, lienzo = null, escena = null, cam3 = null, luz = null, op = {}, base = null;
const libres = [], enUso = new Map();
export const medidas = { triangulos: 0, dibujos: 0, zombis: 0, ms: 0 };

/** o.contexto, o.lienzo, o.imagen, o.leer: pruebas sin navegador (igual que visor.js). */
export async function preparar(o = {}) {
  if (base) return true;
  try {
    const [three, gltf] = await Promise.all([import('../../vendor/three/three.module.min.js'), import('../../vendor/three/gltf.min.js')]);
    T = three; op = o;
    lienzo = o.lienzo || document.createElement('canvas');
    r = new T.WebGLRenderer({ canvas: lienzo, context: o.contexto, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    r.setPixelRatio(1); r.setClearColor(0, 0); r.setSize(LADO, LADO, false); r.autoClear = false;
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.35;
    escena = new T.Scene(); cam3 = new T.PerspectiveCamera(50, 1, 0.05, 60); luz = crearLuz(T, r, escena);
    const lector = new gltf.GLTFLoader(); lector.setMeshoptDecoder(gltf.MeshoptDecoder);
    const g = o.leer ? await lector.parseAsync(await o.leer(MODELO), '') : await lector.loadAsync(MODELO);
    base = g.scene;
    hacer(); // el primero se arma ya, no a mitad de una oleada
    if (!o.contexto) await r.compileAsync(libres[0].raiz, cam3, escena);
    return true;
  } catch (e) { soltar(); if (o.contexto) throw e; return false; }
}
export function prender() { if (!base) return false; Object.assign(capaZombi, { cuadro, pintar }); return true; }
/** La muestra completa: carga, prende y sigue la luz de la cámara. */
export async function muestra() { if (await preparar()) { prender(); setInterval(() => ponerLuz(verCamara() ? muestraColor : null), 1000); } }
export function apagar() { capaZombi.cuadro = capaZombi.pintar = null; }
export function soltar() { apagar(); try { if (r) { r.dispose(); if (!op.contexto) r.forceContextLoss(); } } catch (e) { /* ya no estaba */ } r = null; base = null; escena = null; libres.length = 0; enUso.clear(); }
export function ponerLuz(m) { if (luz) luz.medir(m); }

// Una copia por zombi visible: comparten malla y texturas, cada uno con sus huesos.
function hacer() {
  const raiz = base.clone(true), h = {};
  let malla = null; const viejo = [];
  base.traverse((n) => { if (n.isSkinnedMesh) malla = n; });
  raiz.traverse((n) => { if (n.name) h[n.name] = n; });
  let mia = null; raiz.traverse((n) => { if (n.isSkinnedMesh) mia = n; });
  for (const b of malla.skeleton.bones) viejo.push(h[b.name]);
  mia.material = malla.material.clone();
  mia.bind(new T.Skeleton(viejo, malla.skeleton.boneInverses), malla.bindMatrix); mia.frustumCulled = false;
  if (!REPOSO.listo) {
    const p = {}; base.updateMatrixWorld(true); for (const b of malla.skeleton.bones) p[b.name] = new T.Vector3().setFromMatrixPosition(b.matrixWorld);
    for (const l of ['D', 'I']) {
      for (const [a, b] of [['brazo', 'antebrazo'], ['antebrazo', 'mano'], ['muslo', 'pierna'], ['pierna', 'pie']]) REPOSO[a + l] = p[b + l].clone().sub(p[a + l]).normalize();
      REPOSO['mano' + l] = REPOSO['antebrazo' + l].clone();
    }
    REPOSO.listo = true; medidas.triangulos = mia.geometry.index.count / 3;
  }
  libres.push({ raiz, h, piel: mia, q: {} });
}

// ---------------------------------------------------------------- pose
let Q0, Q1, V0, E0;
const vec = (x, y, z) => V0.set(x, y, z).normalize();
/** Gira un hueso para que apunte hacia (x, y, z) del cuerpo; torsión sobre su eje. Guarda el giro total en z.q. */
function apuntar(z, n, padre, x, y, zz, giro) {
  const q = z.q[n] || (z.q[n] = new T.Quaternion());
  q.setFromUnitVectors(REPOSO[n], vec(x, y, zz));
  if (giro) q.multiply(Q1.setFromAxisAngle(REPOSO[n], giro));
  z.h[n].quaternion.copy(Q0.copy(z.q[padre]).invert().multiply(q));
}
function girar(z, n, padre, x, y, zz) {
  const q = z.q[n] || (z.q[n] = new T.Quaternion()), l = z.h[n].quaternion.setFromEuler(E0.set(x, y, zz, 'YXZ'));
  if (padre) q.copy(z.q[padre]).multiply(l); else q.copy(l);
}
const s1 = (x) => Math.max(0, Math.min(1, x)), suave = (x) => { x = s1(x); return x * x * (3 - 2 * x); };

/** Postura del caminante. En el modelo, el frente es -z. */
export function posar(z, e) {
  if (!Q0) { Q0 = new T.Quaternion(); Q1 = new T.Quaternion(); V0 = new T.Vector3(); E0 = new T.Euler(); }
  const ph = e.fase, sm = e.seed * 6.28, sn = Math.sin(ph), cs = Math.cos(ph);
  const cae = e.muerto ? suave(e.tm / 0.5) : 0, vivo = 1 - cae;
  const go = e.golpe > 0 && !e.muerto ? Math.sin((1 - e.golpe / 0.22) * Math.PI) * (e.golpe / 0.22) : 0;
  const at = e.lunge > 0 ? Math.sin(s1(e.lunge / 0.35) * Math.PI) : 0;
  const cerca = suave((3.2 - e.d) / 2);                       // de cerca estira los brazos hacia el jugador
  const cojo = e.pierna ? 1.5 : 1;
  // cadera: se hunde en cada paso y carga el peso en la pierna buena
  z.h.pelvis.position.y = 0.960 - 0.028 - 0.016 * Math.cos(ph * 2) - (e.pierna ? 0.03 : 0) - at * 0.04 - cae * 0.10;
  z.h.pelvis.position.x = 0.022 * sn; z.h.pelvis.position.z = 0;
  girar(z, 'pelvis', '', -0.05 * vivo, 0.10 * cs, 0.045 * sn * cojo);
  girar(z, 'vientre', 'pelvis', -0.17 - 0.10 * at + 0.18 * go, -0.08 * cs, -0.05 * sn + 0.05 * e.tilt);
  girar(z, 'pecho', 'vientre', -0.27 - 0.03 * Math.sin(ph * 2 + 0.6) - 0.24 * at + (e.golpeCab ? 0.1 : 0.3) * go, -0.14 * cs + go * 0.3 * e.golpeLado, 0.05 * sn + 0.25 * e.tilt);
  girar(z, 'cuello', 'pecho', -0.06 + 0.10 * Math.sin(ph * 0.5 + sm), 0.06 * Math.sin(ph * 0.31 + sm), 0.5 * e.tilt + (e.golpeCab ? go * 0.4 * e.golpeLado : 0));
  girar(z, 'cabeza', 'cuello', 0.46 + 0.05 * Math.sin(ph * 1.0 + 1) + (e.golpeCab ? go * 0.7 : -go * 0.2) + cae * (e.muerteCab ? 0.7 : 0.35), 0.10 * Math.sin(ph * 0.43 + sm), 0.8 * e.tilt + 0.07 * Math.sin(ph * 0.7) + cae * 0.3 * e.lado);
  girar(z, 'quijada', 'cabeza', -(0.03 + 0.07 * Math.abs(Math.sin(ph * 0.45 + e.seed * 5)) + 0.18 * at + 0.1 * go), 0, 0.02 * Math.sin(ph * 1.7));
  // brazos: el derecho busca, el izquierdo cuelga más; los dos suben al acercarse
  for (let s = 1; s >= -1; s -= 2) {
    const l = s > 0 ? 'D' : 'I', b = Math.sin(ph * 0.6 + (s > 0 ? 0 : 1.5) + sm) * 0.10, sube = s > 0 ? 0.62 + 0.3 * cerca : 0.30 + 0.55 * cerca;
    const h = (e.brazo && s < 0 ? 0.15 : sube) * vivo + at * 0.35 + 0.05 * s * sn;
    const y1 = -1 + h * 0.85 + b * 0.5, z1 = -(0.25 + h * 0.75) + go * 0.4;
    apuntar(z, 'brazo' + l, 'pecho', s * (0.30 + 0.12 * go + 0.4 * cae), y1, z1, -s * 0.5 * h);
    apuntar(z, 'antebrazo' + l, 'brazo' + l, s * (0.02 - 0.10 * at + 0.2 * cae), -0.55 + h * 0.72 + b, -(0.45 + h * 0.65), -s * (0.4 + 0.9 * h));
    apuntar(z, 'mano' + l, 'antebrazo' + l, s * (0.05 + 0.15 * b), -0.62 + h * 0.35 - b - at * 0.4, -0.7, -s * (0.4 + 0.9 * h));
  }
  // piernas: una da el paso y la otra arrastra
  for (let s = 1; s >= -1; s -= 2) {
    const l = s > 0 ? 'D' : 'I', p = ph + (s > 0 ? Math.PI : 0), arr = s > 0 ? 0.55 : 1;
    const av = -Math.cos(p) * 0.30 * (0.7 + 0.3 * arr) * vivo, lev = Math.max(0, Math.sin(p)) * arr * vivo;
    const do1 = 0.10 + 0.55 * lev + 0.7 * cae * (s === e.lado ? 1 : 0.5), a1 = av + 0.35 * lev + 0.45 * cae;
    apuntar(z, 'muslo' + l, 'pelvis', s * (0.075 + 0.1 * cae), -Math.cos(a1), -Math.sin(a1), -s * (s > 0 ? 0.22 : 0.05));
    const a2 = a1 - do1 - 0.10;
    apuntar(z, 'pierna' + l, 'muslo' + l, s * 0.03, -Math.cos(a2), -Math.sin(a2), -s * (s > 0 ? 0.25 : 0.05));
    // el pie se queda plano en el piso y se despega de talón
    girar(z, 'pie' + l, 'pierna' + l, 0, 0, 0);
    z.h['pie' + l].quaternion.copy(Q0.copy(z.q['pierna' + l]).invert().multiply(Q1.setFromEuler(E0.set(-0.35 * lev - 0.25 * Math.max(0, -av) * 1.6, -s * (s > 0 ? 0.30 : 0.06), 0, 'YXZ'))));
  }
}

// ---------------------------------------------------------------- cuadro
/** Pone al zombi en el mundo (ojo en el origen). false = no se ve. */
function ubicar(z, e) {
  const g = z.raiz, k = e.T.alto / 1.78 * (e.lunge > 0 ? 1.04 : 1);
  g.position.set(e.wx, -OJO, -e.wz); g.scale.setScalar(k);
  // mira hacia el jugador; la caída lo tumba alrededor de los pies hacia donde diga la física
  Q0.setFromAxisAngle(V0.set(0, 1, 0), Math.atan2(e.wx, -e.wz) + (e.muerto ? 0 : 0.18 * Math.sin(e.fase * 0.5 + e.seed * 6)));
  if (e.muerto) {
    let dx = Math.sin(e.a) * 0.9 + Math.cos(e.a) * 0.4 * e.lado, dz = Math.cos(e.a) * 0.9 - Math.sin(e.a) * 0.4 * e.lado, ang = suave(e.tm / 0.75) * 1.5;
    if (e.rag) { const c = FJ.leerCaida(e.rag); dx = c.dx; dz = c.dz; ang = c.ang; }
    const n = Math.hypot(dx, dz) || 1;
    Q0.premultiply(Q1.setFromAxisAngle(V0.set(-dz / n, 0, -dx / n), Math.min(1.5, ang)));
    g.position.y += 0.10 * Math.sin(Math.min(1.5, ang)); // el grosor del cuerpo contra el piso
  }
  g.quaternion.copy(Q0);
}
const E = { x: 0, y: 0, w: 0, h: 0, k: 1, x0: 0, y0: 0 };
/** Antes de dibujar los zombis: pinta de una vez todos los que se ven. escala: píxeles del lienzo del juego por px. */
function cuadro(lista, escala) {
  if (!base) return;
  const t0 = performance.now();
  if (!Q0) { Q0 = new T.Quaternion(); Q1 = new T.Quaternion(); V0 = new T.Vector3(); E0 = new T.Euler(); }
  for (const [e, u] of enUso) if (!u.sirve || lista.indexOf(e) < 0) { escena.remove(u.z.raiz); libres.push(u.z); enUso.delete(e); } else u.sirve = false;
  // recuadro de cada uno en la pantalla, recortado a lo que se ve
  const v = [];
  for (let i = lista.length - 1; i >= 0 && v.length < MAX; i--) { // de cerca a lejos: si sobran, los lejanos van como siempre
    const e = lista[i];
    if (!e.vis || e.T.id !== 'walker' || e.bata) continue;
    const a = e.T.alto * e.s, tumba = e.muerto ? 1.1 : 0.62, x0 = Math.max(-8, e.sx - a * tumba), x1 = Math.min(cam.W + 8, e.sx + a * tumba), y0 = Math.max(-8, e.sy - a * 1.12), y1 = Math.min(cam.H + 8, e.sy + a * (e.muerto ? 0.9 : 0.30));
    if (x1 - x0 < 4 || y1 - y0 < 4) continue;
    v.push({ e, x0, y0, w: x1 - x0, h: y1 - y0 });
  }
  medidas.zombis = v.length;
  if (!v.length) return;
  // se acomodan por estantes; si no caben, baja la nitidez de todos por igual
  v.sort((a, b) => b.h - a.h);
  let k = Math.min(escala || 1, 2), cabe = false;
  for (let n = 0; n < 12 && !cabe; n++, k *= cabe ? 1 : 0.86) {
    let x = 0, y = 0, fila = 0; cabe = true;
    for (const u of v) {
      const w = Math.ceil(u.w * k) + 2, h = Math.ceil(u.h * k) + 2;
      if (w > LADO || h > LADO) { cabe = false; break; }
      if (x + w > LADO) { x = 0; y += fila; fila = 0; }
      if (y + h > LADO) { cabe = false; break; }
      u.x = x; u.y = y; u.cw = w - 2; u.ch = h - 2; u.k = k; x += w; fila = Math.max(fila, h);
    }
    if (cabe) break;
  }
  if (!cabe) return;
  cam3.fov = 2 * Math.atan(cam.H / 2 / cam.focal) * 180 / Math.PI; cam3.aspect = cam.W / cam.H;
  cam3.matrixAutoUpdate = false;
  cam3.matrix.set(cam.rx, cam.ux, -cam.fx, 0, 0, cam.uy, -cam.fy, 0, -cam.rz, -cam.uz, cam.fz, 0, 0, 0, 0, 1); cam3.matrixWorldNeedsUpdate = true;
  r.setScissorTest(false); r.setViewport(0, 0, LADO, LADO); r.clear(); r.setScissorTest(true);
  for (const u of enUso.values()) u.z.raiz.visible = false;
  for (const u of v) {
    let m = enUso.get(u.e);
    if (!m) { if (!libres.length) hacer(); m = { z: libres.pop() }; enUso.set(u.e, m); escena.add(m.z.raiz); m.z.raiz.visible = false; }
    const z = m.z; m.sirve = true; m.x = u.x; m.y = u.y; m.cw = u.cw; m.ch = u.ch; m.x0 = u.x0; m.y0 = u.y0; m.w = u.w; m.h = u.h;
    posar(z, u.e); ubicar(z, u.e);
    const f = u.e.flash > 0 ? 0.5 : 0; z.piel.material.emissive.setRGB(f, f * 0.9, f * 0.8);
    z.raiz.visible = true;
    r.setViewport(u.x, LADO - u.y - u.ch, u.cw, u.ch); r.setScissor(u.x, LADO - u.y - u.ch, u.cw, u.ch);
    cam3.setViewOffset(cam.W, cam.H, u.x0 - (cam.cx - cam.W / 2), u.y0 - (cam.cy - cam.H / 2), u.w, u.h);
    r.render(escena, cam3);
    z.raiz.visible = false;
  }
  medidas.dibujos = v.length; medidas.ms += (performance.now() - t0 - medidas.ms) * 0.05;
}
/** Punto de la cabeza en el mundo (ojo en el origen), para comprobar que coincide con la zona de impacto. */
export function cabezaDe(e) { const m = enUso.get(e); if (!m) return null; m.z.raiz.updateMatrixWorld(true); const v = new T.Vector3(0, 0.075, -0.03).applyMatrix4(m.z.h.cabeza.matrixWorld); return { x: v.x, y: v.y, z: -v.z }; }
/** Copia un zombi ya pintado. false = no está: enemies.js usa el dibujo de siempre. */
function pintar(ctx, e) {
  const m = enUso.get(e);
  if (!m || !m.sirve) return false;
  ctx.drawImage(op.imagen ? op.imagen() : lienzo, m.x, m.y, m.cw, m.ch, m.x0, m.y0, m.w, m.h);
  return true;
}
