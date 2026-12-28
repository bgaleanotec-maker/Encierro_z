// Un cuerpo de pie, de frente, en los 33 puntos de postura del detector. Metros: x a la derecha de la imagen, y desde el piso.
const P = { 0: [0, 1.6], 7: [0.075, 1.62], 8: [-0.075, 1.62], 11: [0.18, 1.42], 12: [-0.18, 1.42], 13: [0.33, 1.16], 14: [-0.33, 1.16], 15: [0.38, 0.92], 16: [-0.38, 0.92],
  19: [0.39, 0.84], 20: [-0.39, 0.84], 23: [0.11, 0.92], 24: [-0.11, 0.92], 25: [0.13, 0.5], 26: [-0.13, 0.5], 27: [0.13, 0.09], 28: [-0.13, 0.09], 31: [0.15, 0.03], 32: [-0.15, 0.03] };
/** [{ x, y (m), v }] x 33; lo que no se usa queda sin confianza. */
export const CUERPO = Array.from({ length: 33 }, (_, i) => (P[i] ? { x: P[i][0], y: P[i][1], v: 0.95 } : { x: 0, y: 1.2, v: 0 }));
/** En pantalla: parado en (x, piso) px con u px por metro. */
export const enPx = (x, piso, u) => CUERPO.map((p) => ({ x: x + p.x * u, y: piso - p.y * u, v: p.v }));
