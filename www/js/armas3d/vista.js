// Lo que comparten las partes del cuerpo que ve el jugador (las garras del zombi, el puño y la patada): cómo se orienta
// cada pieza y la foto que las reemplaza en un celular sin 3D. No depende de Three: se puede usar sin él.
export const id3 = [1, 0, 0, 0, 1, 0, 0, 0, 1], cero = [0, 0, 0];
/** Un grupo del visor: giro (m), posición en metros desde el ojo (t) y dedos (cierra). giro y alza son para la foto. */
export const mano = () => ({ m: new Float64Array(9), p: cero, t: [0, 0, 0], vis: true, cierra: 0, giro: 0, alza: 1 });
/** a: sube la punta; b: gira hacia la izquierda; c: rueda. s = -1: lo mismo en espejo. */
export function orienta(o, s, a, b, c) {
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c), m = o.m;
  // giro·subida·rueda; en espejo cambian de signo la primera fila y la primera columna, menos la esquina
  m[0] = cb * cc + sb * sa * sc; m[1] = -s * (cb * sc - sb * sa * cc); m[2] = -s * sb * ca;
  m[3] = s * ca * sc; m[4] = ca * cc; m[5] = sa;
  m[6] = s * (sb * cc - cb * sa * sc); m[7] = -(sb * sc + cb * sa * cc); m[8] = cb * ca;
}
export function traerFoto(url) {
  if (typeof Image === 'undefined') return null;
  const f = new Image(); f.decoding = 'async'; f.src = url; return f;
}
/** F: cómo se tomó la foto { lado, alto, mx, my, F, z }. o.t dice dónde va. e: { W, H, F } de la pantalla. */
export function porFoto(ctx, foto, F, o, s, e) {
  const k = e.F / F.F * F.z / o.t[2];
  ctx.save(); ctx.translate(e.W / 2 + o.t[0] / o.t[2] * e.F, e.H / 2 - o.t[1] / o.t[2] * e.F); ctx.rotate(o.giro); ctx.scale(s * k, k * o.alza);
  ctx.drawImage(foto, -F.mx, -F.my, F.lado, F.alto); ctx.restore();
}
