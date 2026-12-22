// Oclusión con la Depth API de WebXR: que los muebles y paredes reales tapen a los zombis.
// - Profundidad en GPU: un trozo de shader descarta los píxeles del zombi que quedan detrás de la escena real.
// - Profundidad en CPU: se mira la profundidad real en el punto de pantalla de cada zombi (oclusión gruesa).
// - Sin profundidad: no hay oclusión.
// Este archivo no usa three.js: lo que es lógica se prueba en Node.
import { proyectar } from './mat.js';

/** Qué tipo de profundidad entregó la sesión: 'gpu', 'cpu' o null. */
export function tipoProfundidad(session) {
  const activas = session.enabledFeatures;
  const pedida = Array.isArray(activas) ? activas.includes('depth-sensing') : !!session.depthUsage;
  if (!pedida) return null;
  if (session.depthUsage === 'gpu-optimized') return 'gpu';
  if (session.depthUsage === 'cpu-optimized') return 'cpu';
  return null;
}

/**
 * ¿La escena real tapa este punto? depth: XRCPUDepthInformation; view: XRView de este cuadro.
 * margen: metros de tolerancia (la profundidad de ARCore es ruidosa).
 */
export function puntoTapado(p, view, depth, margen = 0.15) {
  const pr = proyectar(p, view.transform.inverse.matrix, view.projectionMatrix);
  if (!pr || pr.u < 0 || pr.u > 1 || pr.v < 0 || pr.v > 1) return false;
  let real = 0;
  try { real = depth.getDepthInMeters(pr.u, pr.v); } catch (e) { return false; }
  return real > 0 && real < pr.prof - margen;
}

/** Un zombi está oculto si la escena tapa su cabeza y su torso (muestreo grueso, 2 puntos). */
export function zombiTapado(esferas, view, depth) {
  const cab = esferas.find((e) => e.parte === 'cabeza');
  const tor = esferas.find((e) => e.parte === 'torso');
  return !!(cab && tor && puntoTapado(cab.centro, view, depth) && puntoTapado(tor.centro, view, depth));
}

/** Profundidad real en el centro de la pantalla (para que las balas peguen en la pared). 0 = desconocida. */
export function profundidadCentro(depth) {
  try { return depth ? depth.getDepthInMeters(0.5, 0.5) || 0 : 0; } catch (e) { return 0; }
}

// ------------------------------------------------------------ shader (GPU)
// Se inyecta en los materiales del zombi con onBeforeCompile (ver vista3d.js).
export const UNIFORMES_GLSL = `
uniform sampler2D uProfTex;
uniform mat4 uProfUv;
uniform float uProfAMetros;
uniform float uProfActiva;
uniform float uProfLA;
uniform vec2 uProfVista;
varying float vProfZ;
`;

export const VERTEX_GLSL = `
vProfZ = -mvPosition.z;
`;

// gl_FragCoord tiene el origen abajo; las coordenadas normalizadas de la vista lo tienen arriba.
export const FRAGMENT_GLSL = `
if (uProfActiva > 0.5) {
  vec2 nv = vec2(gl_FragCoord.x / uProfVista.x, 1.0 - gl_FragCoord.y / uProfVista.y);
  vec2 duv = (uProfUv * vec4(nv, 0.0, 1.0)).xy;
  float real;
  if (uProfLA > 0.5) {
    vec2 la = texture2D(uProfTex, duv).ra;
    real = dot(la, vec2(255.0, 256.0 * 255.0)) * uProfAMetros;
  } else {
    real = texture2D(uProfTex, duv).r * uProfAMetros;
  }
  if (real > 0.0 && vProfZ > real + 0.04) discard;
}
`;
