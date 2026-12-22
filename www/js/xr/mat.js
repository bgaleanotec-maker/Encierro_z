// Matemática mínima para el modo AR (sin three.js, se puede probar en Node).
// Vectores: arreglos [x, y, z]. Matrices 4x4: Float32Array/arreglo de 16 en orden de columnas (como WebXR).

export const sumar = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const restar = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const escalar = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const largo = (a) => Math.hypot(a[0], a[1], a[2]);
export const normalizar = (a) => { const l = largo(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Distancia en el plano del piso (ignora la altura). */
export const distPiso = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** Posición (traslación) de una matriz de pose. */
export const posicionDe = (m) => [m[12], m[13], m[14]];
/** Eje Y local (en una pose de hit-test es la normal de la superficie). */
export const ejeYDe = (m) => normalizar([m[4], m[5], m[6]]);
/** Hacia dónde mira la cámara: -Z local. */
export const frenteDe = (m) => normalizar([-m[8], -m[9], -m[10]]);

/** m (4x4) * [x, y, z, w] */
export function mulVec4(m, v) {
  const [x, y, z, w] = v;
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12] * w,
    m[1] * x + m[5] * y + m[9] * z + m[13] * w,
    m[2] * x + m[6] * y + m[10] * z + m[14] * w,
    m[3] * x + m[7] * y + m[11] * z + m[15] * w,
  ];
}

/**
 * Proyecta un punto del mundo a coordenadas normalizadas de la vista (0..1, origen arriba a la izquierda,
 * como las usa getDepthInMeters) y devuelve también la profundidad respecto al plano de la cámara.
 * vista: matriz de vista (view.transform.inverse.matrix); proy: view.projectionMatrix.
 */
export function proyectar(p, vista, proy) {
  const v = mulVec4(vista, [p[0], p[1], p[2], 1]);
  const prof = -v[2];
  if (prof <= 0.01) return null;
  const c = mulVec4(proy, v);
  if (!c[3]) return null;
  const nx = c[0] / c[3], ny = c[1] / c[3];
  return { u: (nx + 1) / 2, v: (1 - ny) / 2, prof };
}

/** Rayo contra esfera. Devuelve la distancia a lo largo del rayo o null. dir debe estar normalizado. */
export function rayoEsfera(origen, dir, centro, r) {
  const oc = restar(origen, centro);
  const b = punto(oc, dir);
  const c = punto(oc, oc) - r * r;
  const h = b * b - c;
  if (h < 0) return null;
  const s = Math.sqrt(h);
  let t = -b - s;
  if (t < 0) t = -b + s;
  return t >= 0 ? t : null;
}
