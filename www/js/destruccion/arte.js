// Las dos hojas de imágenes de la destrucción (modelos/destruccion/*.webp, hechas con tools/destruccion/) y cómo
// copiar una pieza. Mientras llegan, listo() es false y el juego usa sus efectos de siempre.
import { SITIOS } from './sitios.js';

const hojas = { efectos: null, cosas: null };
const donde = {}; // nombre -> [hoja, x, y, w, h]
for (const h in SITIOS) for (const n in SITIOS[h]) donde[n] = [h, ...SITIOS[h][n]];

export function traer() {
  if (typeof Image === 'undefined') return;
  for (const h in hojas) if (!hojas[h]) { const f = new Image(); f.decoding = 'async'; f.src = `modelos/destruccion/${h}.webp`; hojas[h] = f; }
}
/** Pone una hoja ya leída (pruebas y capturas sin navegador). */
export function poner(h, img) { hojas[h] = img; }
const buena = (f) => !!f && (f.complete === undefined || f.complete) && (f.naturalWidth || f.width) > 0;
export function listo() { return buena(hojas.efectos) && buena(hojas.cosas); }
export const sitio = (n) => donde[n];
export const hoja = (h) => hojas[h];
/** Copia la pieza n centrada en (0, 0) del contexto, con ese ancho y alto. */
export function pieza(ctx, n, w, h) { const s = donde[n]; ctx.drawImage(hojas[s[0]], s[1], s[2], s[3], s[4], -w / 2, -h / 2, w, h); }
/** Copia la pieza n con una esquina en (x, y). */
export function piezaEn(ctx, n, x, y, w, h) { const s = donde[n]; ctx.drawImage(hojas[s[0]], s[1], s[2], s[3], s[4], x, y, w, h); }
/** Un lienzo aparte con la pieza pintada de un color (multiplica): polvo de yeso, de concreto o de madera. */
export function tenida(n, r, g, b) {
  const s = donde[n], c = document.createElement('canvas'); c.width = s[3]; c.height = s[4];
  const x = c.getContext('2d'); x.drawImage(hojas[s[0]], s[1], s[2], s[3], s[4], 0, 0, s[3], s[4]);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`; x.fillRect(0, 0, s[3], s[4]);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(hojas[s[0]], s[1], s[2], s[3], s[4], 0, 0, s[3], s[4]);
  return c;
}
