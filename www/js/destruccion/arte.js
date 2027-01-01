// Las tres hojas de imágenes de la destrucción (modelos/destruccion/*.webp, hechas con tools/destruccion/) y cómo
// copiar una pieza. Mientras llegan, listo() es false y el juego usa sus efectos de siempre.
import { cam, OJO, proyectar } from '../world.js';
import { SITIOS } from './sitios.js';

const hojas = { efectos: null, cosas: null, fuego: null };
const donde = {}; // nombre -> [hoja, x, y, w, h]
for (const h in SITIOS) for (const n in SITIOS[h]) donde[n] = [h, ...SITIOS[h][n]];

export const alLlegar = { f: null }; // qué hacer cuando ya están todas
export function traer() {
  if (typeof Image === 'undefined') return;
  for (const h in hojas) if (!hojas[h]) { const f = new Image(); f.decoding = 'async'; f.onload = () => { if (listo() && alLlegar.f) alLlegar.f(); }; f.src = `modelos/destruccion/${h}.webp`; hojas[h] = f; }
}
/** Pone una hoja ya leída (pruebas y capturas sin navegador). */
export function poner(h, img) { hojas[h] = img; }
const buena = (f) => !!f && (f.complete === undefined || f.complete) && (f.naturalWidth || f.width) > 0;
export function listo() { return buena(hojas.efectos) && buena(hojas.cosas) && buena(hojas.fuego); }
export const sitio = (n) => donde[n];
export const hoja = (h) => hojas[h];
/** Copia la pieza n centrada en (0, 0) del contexto, con ese ancho y alto. */
export function pieza(ctx, n, w, h) { const s = donde[n]; ctx.drawImage(hojas[s[0]], s[1], s[2], s[3], s[4], -w / 2, -h / 2, w, h); }
/** Copia la pieza n con una esquina en (x, y). */
export function piezaEn(ctx, n, x, y, w, h) { const s = donde[n]; ctx.drawImage(hojas[s[0]], s[1], s[2], s[3], s[4], x, y, w, h); }
// Las astillas vienen rosadas y las piedras lilas, hechas a plena luz: al teñirlas bajan al tono de la caja y del muro en 3D.
const REVELA = { astilla: [0.61, 0.57, 0.50], piedra: [0.86, 0.88, 0.80] };
/** Un lienzo aparte con la pieza pintada de un color (multiplica): polvo de yeso, de concreto o de madera. */
export function tenida(n, r, g, b) {
  const R = REVELA[n.slice(0, -1)]; if (R) { r *= R[0]; g *= R[1]; b *= R[2]; }
  const s = donde[n], c = document.createElement('canvas'); c.width = s[3]; c.height = s[4];
  const x = c.getContext('2d'); x.drawImage(hojas[s[0]], s[1], s[2], s[3], s[4], 0, 0, s[3], s[4]);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`; x.fillRect(0, 0, s[3], s[4]);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(hojas[s[0]], s[1], s[2], s[3], s[4], 0, 0, s[3], s[4]);
  return c;
}
/** Copia de la pieza n con las rendijas tapadas: donde es transparente pero hay imagen arriba y abajo, queda madera casi negra. */
export function rellena(n) {
  const s = donde[n], c = tenida(n, 255, 255, 255), a = document.createElement('canvas'); a.width = s[3]; a.height = s[4]; const x = a.getContext('2d');
  x.drawImage(c, 0, -5); x.globalCompositeOperation = 'source-in'; x.drawImage(c, 0, 5); x.fillStyle = '#120b06'; x.fillRect(0, 0, s[3], s[4]);
  const y = c.getContext('2d'); y.globalCompositeOperation = 'destination-over'; y.drawImage(a, 0, 0); y.globalCompositeOperation = 'source-over'; return c;
}
// Sombra de la base de una cosa sobre el piso, en perspectiva: [de caja, redonda], con el centro parejo y el borde suave.
const sombras = [null, null], A = { x: 0, y: 0, d: 0, s: 0 }, B = { x: 0, y: 0, d: 0, s: 0 }, C = { x: 0, y: 0, d: 0, s: 0 };
function sombra(redonda) {
  if (sombras[redonda]) return sombras[redonda]; const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,0.056)';
  for (let i = 0; i < 30; i++) { const r = 47 - i * 0.88; x.beginPath(); if (redonda) x.arc(48, 48, r, 0, 6.3); else { const k = 18 - i * 0.5; x.moveTo(48 - r + k, 48 - r); x.arcTo(48 + r, 48 - r, 48 + r, 48 + r, k); x.arcTo(48 + r, 48 + r, 48 - r, 48 + r, k); x.arcTo(48 - r, 48 + r, 48 - r, 48 - r, k); x.arcTo(48 - r, 48 - r, 48 + r, 48 - r, k); } x.fill(); }
  return sombras[redonda] = c;
}
/** (x, z): centro, alrededor del jugador; (ux, uz): hacia dónde va su lado a (medio, en metros); b: el otro medio lado. */
export function sombraPiso(ctx, x, z, ux, uz, a, b, redonda, k) {
  const y = -OJO, ax = ux * a * 1.3, az = uz * a * 1.3, bx = -uz * b * 1.3, bz = ux * b * 1.3; if (!proyectar(x, y, z, A, 0.3) || !proyectar(x + ax, y, z + az, B, 0.2) || !proyectar(x + bx, y, z + bz, C, 0.2)) return;
  ctx.save(); ctx.globalAlpha = k; ctx.transform((B.x - A.x) / 48, (B.y - A.y) / 48, (C.x - A.x) / 48, (C.y - A.y) / 48, A.x, A.y); ctx.drawImage(sombra(redonda ? 1 : 0), -48, -48); ctx.restore();
}
export function soltarSombras() { sombras[0] = sombras[1] = null; }
