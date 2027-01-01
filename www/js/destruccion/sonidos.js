// Sonidos de lo que se rompe: hechos con cuentas, sin grabaciones. Se generan una vez, de a uno, cuando ya llegó este
// módulo, y audio.js los toca como cualquier otro. Tres versiones de cada golpe, para que una ráfaga no suene a copia.
import * as S from '../audio.js';
import { azar, ruidoFiltrado } from '../armas/sintesis.js';

const FR = 24000;
const nuevo = (s) => new Float32Array(Math.round(s * FR));
function normal(o, pico) { let p = 0; for (const x of o) p = Math.max(p, Math.abs(x)); const n = o.length, f = 0.03 * FR; for (let i = 0; i < n; i++) o[i] *= pico / (p || 1) * Math.min(1, (n - 1 - i) / f); return o; }
function golpe(o, i0, f0, f1, cae, vol) { let fase = 0; for (let i = 0; i + i0 < o.length && i < cae * 7 * FR; i++) { fase += 6.2832 * (f1 + (f0 - f1) * Math.exp(-i / (FR * cae * 0.4))) / FR; o[i0 + i] += Math.tanh(Math.sin(fase) * 2) * vol * Math.exp(-i / (FR * cae)) * Math.min(1, i / 20); } }
function granos(o, r, desde, hasta, n, f0, f1, vol) { // piedritas o astillas que caen: muchos golpes chiquitos
  for (let j = 0; j < n; j++) {
    const k = Math.abs(r()), t = desde + (hasta - desde) * k * k, i0 = Math.round(t * FR), f = f0 + (f1 - f0) * Math.abs(r()), v = vol * (0.3 + 0.7 * Math.abs(r())) * (1 - 0.6 * k), c = 0.0025 + 0.004 * Math.abs(r());
    for (let i = 0; i < c * 7 * FR && i0 + i < o.length; i++) o[i0 + i] += Math.sin(6.2832 * f * i / FR) * v * Math.exp(-i / (FR * c)) * (0.6 + 0.4 * r());
  }
}
function modos(o, i0, L, vol) { for (const [f, a, c] of L) for (let i = 0; i < c * 7 * FR && i0 + i < o.length; i++) o[i0 + i] += Math.sin(6.2832 * f * i / FR) * a * vol * Math.exp(-i / (FR * c)); }

export const HACER = {
  concreto(r) { const o = nuevo(0.6); ruidoFiltrado(o, r, FR, 7000, 900, 0.016, 1.5, false, 0.8); golpe(o, 0, 240, 90, 0.03, 0.8); granos(o, r, 0.03, 0.5, 26, 900, 4200, 0.34); return normal(o, 0.75); },
  yeso(r) { const o = nuevo(0.55); ruidoFiltrado(o, r, FR, 4200, 500, 0.022, 1.4, false, 0.8); golpe(o, 0, 180, 70, 0.045, 1); granos(o, r, 0.04, 0.45, 18, 500, 2400, 0.26); return normal(o, 0.72); },
  madera(r) { const o = nuevo(0.45); ruidoFiltrado(o, r, FR, 5200, 1100, 0.012, 1.3, false, 0.9); modos(o, 0, [[410, 0.8, 0.035], [735, 0.6, 0.026], [1290, 0.45, 0.016], [2300, 0.3, 0.009]], 1); golpe(o, 0, 210, 110, 0.03, 0.6); granos(o, r, 0.02, 0.3, 10, 1500, 3800, 0.3); return normal(o, 0.75); },
  lata(r) { const o = nuevo(0.8), f = 520 * (1 + r() * 0.12); ruidoFiltrado(o, r, FR, 9000, 2500, 0.007, 1.5, false, 0.8); modos(o, 0, [[f, 0.8, 0.16], [f * 1.83, 0.6, 0.12], [f * 2.71, 0.5, 0.085], [f * 4.3, 0.36, 0.05], [f * 6.1, 0.24, 0.03]], 0.8); golpe(o, 0, 200, 95, 0.05, 0.7); return normal(o, 0.75); },
  rebote(r) { const o = nuevo(0.7), f = 2600 * (1 + r() * 0.25); let fase = 0; for (let i = 0; i < o.length; i++) { const t = i / FR; fase += 6.2832 * f * Math.exp(-t * 1.5) / FR; o[i] = (Math.sin(fase) + 0.45 * Math.sin(fase * 2.02) + 0.25 * r()) * Math.exp(-t * 6) * Math.min(1, i / 60) * (0.7 + 0.3 * Math.sin(6.28 * 27 * t)); } return normal(o, 0.42); },
  astillas(r) { const o = nuevo(0.9); ruidoFiltrado(o, r, FR, 6000, 700, 0.05, 1.6, false, 0.8); golpe(o, 0, 190, 70, 0.07, 1); modos(o, 0, [[330, 0.7, 0.05], [610, 0.6, 0.04], [1100, 0.5, 0.025]], 1); granos(o, r, 0.02, 0.75, 70, 700, 4200, 0.6); return normal(o, 0.9); },
  derrumbe(r) { const o = nuevo(1.5); ruidoFiltrado(o, r, FR, 3000, 200, 0.24, 1.6, false, 0.8); golpe(o, 0, 120, 42, 0.16, 1.2); granos(o, r, 0.05, 1.35, 110, 350, 2600, 0.7); return normal(o, 0.92); },
  cae(r) { const o = nuevo(0.22); golpe(o, 0, 260, 120, 0.02, 0.8); granos(o, r, 0, 0.12, 6, 700, 2200, 0.7); return normal(o, 0.5); },
  explosion(r) { // golpe seco, cuerpo y retumbo. El cuerpo vive entre 150 y 300 Hz, lo más grave que un parlante de celular alcanza a dar; el eco y los restos van aparte (audio.js: estallido)
    const o = nuevo(2.2), v = 1 + r() * 0.06; ruidoFiltrado(o, r, FR, 10000, 1400, 0.014, 2.0, false, 0.8); ruidoFiltrado(o, r, FR, 3000, 320, 0.26, 2.2, false, 0.75);
    ruidoFiltrado(o, r, FR, 360 * v, 210 * v, 0.36, 3.6, true, 1.3); ruidoFiltrado(o, r, FR, 420, 90, 0.5, 1.3, false, 0.7); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 1.6);
    golpe(o, 0, 330 * v, 185 * v, 0.22, 1); golpe(o, 0, 170 * v, 56, 0.26, 0.95); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 2.3) * Math.min(1, (i + 20) / 110); return normal(o, 0.98);
  },
  restos(r) { const o = nuevo(1.9); granos(o, r, 0, 1.7, 120, 450, 3600, 0.5); for (let j = 0; j < 7; j++) golpe(o, Math.round(1.1 * Math.abs(r()) * FR), 250 + 90 * r(), 120, 0.022, 0.5 * Math.abs(r())); return normal(o, 0.6); },
};
const VERSIONES = { concreto: 3, yeso: 3, madera: 3, lata: 3, rebote: 2, cae: 2, explosion: 2, restos: 2 };
let n = 0;
/** Los deja hechos de a uno por turno. */
export function preparar() {
  const cola = []; for (const k in HACER) for (let v = 0; v < (VERSIONES[k] || 1); v++) cola.push([k, v]);
  const paso = () => { const x = cola.shift(); if (!x) return; S.guardarSonido(`d:${x[0]}${x[1]}`, () => [HACER[x[0]](azar(3301 * (x[1] + 1) + x[0].length * 577 + x[0].charCodeAt(0)))], FR); setTimeout(paso, 25); };
  S.conAudio(() => setTimeout(paso, 300));
}
let tU = -1;
let tE = -1e9;
/** Una explosión completa. adentro: el lugar tiene techo y paredes cerca. */
export function estallar(pan, dist, adentro) { const t = performance.now(), menor = t - tE < 350; tE = t; n++; return S.estallido(`d:explosion${n & 1}`, `d:restos${n & 1}`, { pan, dist, adentro, menor }); }
/** mat: concreto, yeso, madera, lata, astillas, derrumbe, cae o rebote. */
export function tocar(mat, pan, dist, vol = 1, rev = 0.22) {
  const t = performance.now(); if (mat !== 'derrumbe' && mat !== 'astillas') { if (t - tU < 28 && t >= tU) return false; tU = t; }
  n++; const ok = S.tocar(`d:${mat}${n % (VERSIONES[mat] || 1)}`, { pan, dist, vol, rev, tono: 0.92 + Math.random() * 0.17 });
  if (ok && (mat === 'concreto' || mat === 'lata') && Math.random() < 0.14) S.tocar(`d:rebote${n % 2}`, { pan: -pan * 0.6 + (Math.random() - 0.5) * 0.8, dist, vol: 0.5, rev: 0.4, tono: 0.8 + Math.random() * 0.5 });
  return ok;
}
