// Planos del cuarto en el modo AR: lo que Chrome (147 en adelante) entrega en XRFrame.detectedPlanes se clasifica en piso,
// pared y mueble (una mesa, una cama, el asiento de un sofá), y se usa para que las balas peguen ahí y los zombis rodeen.
// Solo cuentas, sin WebXR ni three.js: se prueba en Node (tests/xr/planos.mjs). Metros, en el espacio local-floor.
import { mulVec4, punto } from './mat.js';

export const PISO = 'piso', PARED = 'pared', MUEBLE = 'mueble', TECHO = 'techo';
const AREA_MIN = { piso: 0.15, pared: 0.3, mueble: 0.09, techo: 0.5 }; // m²: lo más chico suele ser ruido del rastreo

/** Área de un polígono plano en 3D. */
export function area(p) { let x = 0, y = 0, z = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; x += a[1] * b[2] - a[2] * b[1]; y += a[2] * b[0] - a[0] * b[2]; z += a[0] * b[1] - a[1] * b[0]; } return Math.hypot(x, y, z) / 2; }

/** Un XRPlane con su pose, a datos propios: { id, puntos [[x,y,z]…], normal, centro, orientacion, etiqueta }. */
export function leerPlano(id, plano, matriz) {
  const puntos = []; for (const p of plano.polygon) { const v = mulVec4(matriz, [p.x, 0, p.z, 1]); puntos.push([v[0], v[1], v[2]]); }
  const l = Math.hypot(matriz[4], matriz[5], matriz[6]) || 1, normal = [matriz[4] / l, matriz[5] / l, matriz[6] / l];
  const c = [0, 0, 0]; for (const p of puntos) for (let k = 0; k < 3; k++) c[k] += p[k] / puntos.length;
  return { id, puntos, normal, centro: c, orientacion: plano.orientation || null, etiqueta: plano.semanticLabel || '', tipo: '', area: area(puntos) };
}

/**
 * Pone el tipo a cada plano. camY: altura del celular. El piso es el plano acostado más bajo que esté al menos a 0,9 m
 * por debajo del celular; otro acostado entre 0,2 y 1,5 m sobre él es un mueble. Devuelve { lista, pisoY }.
 */
export function clasificar(planos, camY) {
  let pisoY = null, mejor = 0;
  const acostado = (p) => (p.orientacion ? p.orientacion === 'horizontal' : Math.abs(p.normal[1]) > 0.85), dePie = (p) => (p.orientacion ? p.orientacion === 'vertical' : Math.abs(p.normal[1]) < 0.35);
  for (const p of planos) if (acostado(p) && camY - p.centro[1] >= 0.9 && p.area >= AREA_MIN.piso && (pisoY === null || p.centro[1] < pisoY - 0.12 || (p.centro[1] < pisoY + 0.12 && p.area > mejor))) { pisoY = p.centro[1]; mejor = p.area; }
  for (const p of planos) {
    p.tipo = '';
    if (dePie(p)) p.tipo = PARED;
    else if (acostado(p)) { const h = pisoY === null ? null : p.centro[1] - pisoY; if (h === null) p.tipo = p.centro[1] > camY ? TECHO : ''; else if (Math.abs(h) < 0.12) p.tipo = PISO; else if (h > 0.2 && h < 1.5) p.tipo = MUEBLE; else if (p.centro[1] > camY) p.tipo = TECHO; }
    if (p.tipo && p.area < AREA_MIN[p.tipo]) p.tipo = '';
  }
  return { lista: planos.filter((p) => p.tipo), pisoY };
}
/** Cuántas cosas de cada tipo. Las paredes casi en la misma línea cuentan una vez (el rastreo las parte en pedazos). */
export function contar(lista) {
  const r = { piso: 0, pared: 0, mueble: 0 }, P = [];
  for (const p of lista) { if (p.tipo === PISO) r.piso = 1; else if (p.tipo === MUEBLE) r.mueble++; else if (p.tipo === PARED) { const d = punto(p.normal, p.centro); if (!P.some((q) => punto(q.normal, p.normal) > 0.94 && Math.abs(punto(q.normal, p.centro) - q.d) < 0.3)) { P.push({ normal: p.normal, d }); r.pared++; } } }
  return r;
}

/** ¿El punto (ya sobre el plano) cae dentro del polígono? Se mira en el eje donde el plano se ve más de frente. */
export function dentro(p, q) {
  const n = p.normal, x = Math.abs(n[0]), y = Math.abs(n[1]), z = Math.abs(n[2]), [a, b] = y >= x && y >= z ? [0, 2] : x >= z ? [1, 2] : [0, 1]; let si = false;
  for (let i = 0, j = p.puntos.length - 1; i < p.puntos.length; j = i++) { const A = p.puntos[i], B = p.puntos[j]; if ((A[b] > q[b]) !== (B[b] > q[b]) && q[a] < (B[a] - A[a]) * (q[b] - A[b]) / (B[b] - A[b]) + A[a]) si = !si; }
  return si;
}
/** Lo primero que toca un rayo: { distancia, punto, plano } o null. */
export function choque(lista, o, d) {
  let m = null;
  for (const p of lista) { const c = punto(p.normal, d); if (Math.abs(c) < 1e-4) continue; const t = punto(p.normal, [p.centro[0] - o[0], p.centro[1] - o[1], p.centro[2] - o[2]]) / c; if (t < 0.15 || (m && t >= m.distancia)) continue; const q = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; if (dentro(p, q)) m = { distancia: t, punto: q, plano: p }; }
  return m;
}
/**
 * Un paso de un zombi de (x, z) hacia (nx, nz) sin meterse en un mueble: si el paso entra, se desliza por el lado.
 * lado: memoria del zombi (1 o -1) para que no dude. Devuelve [x, z, lado].
 */
export function rodear(lista, x, z, nx, nz, holgura = 0.25, lado = 0) {
  for (const p of lista) {
    if (p.tipo !== MUEBLE) continue;
    let cx = 0, cz = 0; for (const q of p.puntos) { cx += q[0] / p.puntos.length; cz += q[2] / p.puntos.length; }
    const inflar = (q) => { const dx = q[0] - cx, dz = q[2] - cz, l = Math.hypot(dx, dz) || 1, k = (l + holgura) / l; return [cx + dx * k, 0, cz + dz * k]; };
    const g = { normal: [0, 1, 0], puntos: p.puntos.map(inflar) }; if (!dentro(g, [nx, 0, nz])) continue;
    const paso = Math.hypot(nx - x, nz - z), ux = x - cx, uz = z - cz, l = Math.hypot(ux, uz) || 1;
    if (!lado) lado = (nx - x) * uz - (nz - z) * ux >= 0 ? 1 : -1; // el lado que menos desvía
    let px = x + (uz / l) * paso * lado, pz = z - (ux / l) * paso * lado;
    if (dentro(g, [px, 0, pz])) { px += (ux / l) * paso * 1.5; pz += (uz / l) * paso * 1.5; } // estaba adentro: sale
    return [px, pz, lado];
  }
  return [nx, nz, 0];
}
