// Guerra en el mismo cuarto con WebXR (Chrome Android + ARCore): la sesión 'immersive-ar' se usa solo como
// fuente de pose (posición en metros con deriva de ~cm, rumbo e inclinación). No usa three.js: un WebGL mínimo
// transparente (la sesión lo exige) y la capa 2D del juego encima con dom-overlay.
// Convención: WebXR mira a -Z; el juego mira a +z. Se pasa x igual, z = -z.
import { marcarXR } from '../armas/destello.js';
import { poseExterna, soltarXR } from './guerra-cuarto.js';
import { rumboDeCuaternion } from './guerra-cuarto-calculo.js';

let sesion = null;

/** ¿Hay WebXR AR en este navegador? */
export async function disponible(xr = (typeof navigator !== 'undefined' ? navigator.xr : undefined)) {
  if (!xr || typeof xr.isSessionSupported !== 'function') return false;
  try { return !!(await xr.isSessionSupported('immersive-ar')); } catch (e) { return false; }
}

/**
 * Abre la sesión (dentro de un toque). raiz: elemento que queda visible encima de la cámara (dom-overlay).
 * Devuelve { terminar() }. Cada cuadro llama a poseExterna({x, z, a, p, h}).
 */
export async function iniciar(o) {
  const op = o || {};
  const xr = op.xr || navigator.xr;
  const raiz = op.raiz || (typeof document !== 'undefined' ? document.body : null);
  const init = { requiredFeatures: ['local-floor'], optionalFeatures: ['dom-overlay'] };
  if (raiz) init.domOverlay = { root: raiz };
  sesion = await xr.requestSession('immersive-ar', init);
  const s = sesion;
  marcarXR(true);
  try { s.addEventListener('end', () => marcarXR(false)); } catch (e) { /* simulada */ }
  let gl = null, capa = null;
  try {
    const c = op.canvas || document.createElement('canvas');
    gl = c.getContext('webgl', { xrCompatible: true, alpha: true, antialias: false });
    if (gl && typeof XRWebGLLayer !== 'undefined') {
      capa = new XRWebGLLayer(s, gl, { alpha: true });
      s.updateRenderState({ baseLayer: capa });
    }
  } catch (e) { /* sin capa: algunos navegadores igual entregan cuadros */ }
  const ref = await s.requestReferenceSpace('local-floor');
  const cuadro = (t, frame) => {
    if (sesion !== s) return;
    s.requestAnimationFrame(cuadro);
    const pose = frame.getViewerPose(ref);
    if (pose) {
      const p = pose.transform.position, q = pose.transform.orientation;
      const r = rumboDeCuaternion(q);
      poseExterna({ x: p.x, z: -p.z, a: r.a, p: r.p, h: p.y });
    }
    if (gl && capa) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, capa.framebuffer);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  };
  s.requestAnimationFrame(cuadro);
  s.addEventListener('end', () => { if (sesion === s) sesion = null; soltarXR(); });
  return { terminar };
}

export function terminar() {
  const s = sesion;
  sesion = null;
  if (s) { try { s.end(); } catch (e) { /* ya cerrada */ } }
  soltarXR();
}
export function activa() { return !!sesion; }
