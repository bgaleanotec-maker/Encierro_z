// Los golpes, caídas y roturas de los remates y de la escena de Guerra: sintetizados, no se descarga nada.
import { salidaAmbiente } from '../audio.js';

function sonido(k = 1) {
  const A = salidaAmbiente(); if (!A) return null;
  const { ctx, salida, ruido } = A, t0 = ctx.currentTime + 0.01;
  return {
    tono(en, dura, tipo, f0, f1, vol) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f0, t0 + en); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + en + dura); g.gain.setValueAtTime(0.0001, t0 + en); g.gain.exponentialRampToValueAtTime(vol * k, t0 + en + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + en + dura); o.connect(g); g.connect(salida); o.start(t0 + en); o.stop(t0 + en + dura + 0.02); },
    soplo(en, dura, f0, f1, q, vol, sube) { if (!ruido) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruido; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t0 + en); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + en + dura); g.gain.setValueAtTime(0.0001, t0 + en); g.gain.exponentialRampToValueAtTime(vol * k, t0 + en + (sube ? dura * 0.9 : 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + en + dura); s.connect(f); f.connect(g); g.connect(salida); s.start(t0 + en); s.stop(t0 + en + dura + 0.02); },
  };
}
const SON = {
  placa(a) { a.tono(0, 0.5, 'sine', 110, 38, 0.6); a.soplo(0, 0.12, 1800, 500, 1.2, 0.5); },
  choque(a) { a.tono(0, 0.9, 'sine', 90, 30, 0.9); a.tono(0, 0.35, 'triangle', 220, 70, 0.4); a.soplo(0, 0.25, 3000, 400, 0.8, 0.7); },
  tic(a) { a.tono(0, 0.09, 'triangle', 620, 560, 0.25); a.tono(0, 0.22, 'sine', 130, 70, 0.5); },
  ya(a) { a.tono(0, 0.7, 'sine', 120, 40, 0.9); a.tono(0, 0.4, 'sawtooth', 196, 196, 0.12); a.tono(0, 0.4, 'sawtooth', 294, 294, 0.1); a.soplo(0, 0.4, 700, 3200, 0.9, 0.5); },
  cierra(a) { a.tono(0, 0.05, 'square', 300, 180, 0.12); a.tono(0.05, 0.28, 'sine', 170, 62, 0.6); a.tono(0.05, 0.16, 'triangle', 1320, 1760, 0.1); },
  cabeza(a) { SON.cierra(a); a.tono(0.05, 0.5, 'sine', 2093, 2080, 0.09); a.tono(0.05, 0.36, 'sine', 3140, 3120, 0.05); },
  racha(a) { a.tono(0.14, 0.16, 'triangle', 660, 660, 0.12); a.tono(0.26, 0.3, 'triangle', 990, 990, 0.12); },
  bala(a) { a.soplo(0, 0.6, 2600, 700, 1.4, 0.28); a.tono(0, 0.62, 'sine', 180, 60, 0.35); a.tono(0.62, 0.3, 'sine', 58, 52, 0.5); },
  impacto(a) { a.tono(0, 0.9, 'sine', 84, 26, 1); a.soplo(0, 0.10, 5200, 1800, 0.9, 0.7); [2210, 3120, 4370].forEach((f, i) => a.tono(0.02 + i * 0.05, 0.7, 'sine', f, f * 0.97, 0.07)); a.soplo(0.12, 0.9, 3400, 900, 2.2, 0.16); },
  remate(a) { a.soplo(0, 0.62, 240, 2600, 0.8, 0.4, true); a.tono(0.62, 1.2, 'sine', 66, 24, 1); a.soplo(0.62, 0.8, 1600, 5200, 0.7, 0.3); },
  // remates (remates.js)
  casco(a) { a.tono(0, 0.5, 'sine', 96, 30, 1); a.soplo(0, 0.07, 6200, 2400, 0.8, 0.8); [1870, 2790, 4180].forEach((f, i) => a.tono(0.006 * i, 0.55 - 0.1 * i, 'sine', f, f * 0.985, 0.10 - 0.02 * i)); a.soplo(0.05, 0.5, 5200, 2600, 3, 0.08); },
  placa3(a) { a.tono(0, 0.7, 'sine', 88, 26, 1); a.tono(0, 0.16, 'triangle', 240, 80, 0.5); a.soplo(0, 0.16, 2600, 500, 0.7, 0.85); a.soplo(0.05, 0.6, 3800, 1500, 2.5, 0.10); a.tono(0.01, 0.3, 'sine', 640, 600, 0.10); },
  metal(a) { a.tono(0, 0.4, 'sine', 120, 40, 0.8); a.soplo(0, 0.08, 5000, 1600, 0.9, 0.7); [980, 1530, 2470].forEach((f) => a.tono(0, 0.4, 'triangle', f, f * 0.96, 0.07)); },
  silencio(a) { a.tono(0, 1.0, 'sine', 3900, 3860, 0.035); a.tono(0.1, 1.1, 'sine', 48, 40, 0.5); },
  gira(a) { for (let i = 0; i < 4; i++) a.soplo(i * 0.17, 0.2, 380 + 60 * i, 900 - 90 * i, 1.6, 0.32 - 0.05 * i, true); },
  vuela(a) { a.soplo(0, 0.62, 260, 1100, 1.2, 0.34, true); a.tono(0, 0.6, 'sine', 70, 52, 0.4); },
  cae(a) { a.tono(0, 0.45, 'sine', 78, 28, 1); a.soplo(0, 0.14, 700, 160, 0.7, 0.9); a.soplo(0.03, 0.5, 2400, 700, 1.2, 0.16); a.tono(0.05, 0.14, 'triangle', 310, 190, 0.16); a.soplo(0.17, 0.12, 500, 160, 0.8, 0.35); },
  rodillas(a) { a.tono(0, 0.22, 'sine', 96, 40, 0.8); a.soplo(0, 0.08, 900, 240, 0.8, 0.6); a.tono(0.09, 0.22, 'sine', 88, 38, 0.6); a.soplo(0.09, 0.1, 800, 200, 0.8, 0.45); },
  arrastra(a) { a.soplo(0, 0.55, 1900, 520, 0.9, 0.34); a.soplo(0.04, 0.45, 420, 140, 0.8, 0.4); },
  rifle(a) { [[0, 1], [0.13, 0.5], [0.21, 0.25]].forEach(([e, k]) => { a.soplo(e, 0.06, 3200, 1200, 1.5, 0.5 * k); a.tono(e, 0.12, 'triangle', 760, 520, 0.2 * k); a.tono(e, 0.1, 'sine', 190, 90, 0.4 * k); }); },
  piedra(a) { a.soplo(0, 0.85, 320, 2100, 1.8, 0.26, true); for (let i = 0; i < 9; i++) a.soplo(0.05 + i * 0.09 + 0.02 * (i % 3), 0.03, 2600 + 300 * (i % 4), 1400, 3, 0.22); },
  grieta(a) { [0, 0.05, 0.08, 0.13].forEach((e, i) => { a.soplo(e, 0.05, 4200 - 500 * i, 900, 1.2, 0.6); a.tono(e, 0.07, 'square', 420 - 60 * i, 120, 0.10); }); },
  derrumbe(a) { a.tono(0, 0.9, 'sine', 66, 24, 1); a.soplo(0, 1.1, 1300, 180, 0.6, 0.75); for (let i = 0; i < 12; i++) a.soplo(0.10 + i * 0.065, 0.05, 1500 - 80 * i, 420, 1.4, 0.42 - 0.03 * i); },
  campana(a) { a.tono(0, 0.9, 'sine', 82, 27, 1); a.soplo(0, 0.1, 3600, 900, 0.8, 0.8); [[196, 0.34], [392, 0.16], [523, 0.13], [706, 0.10], [1061, 0.07], [1470, 0.04]].forEach(([f, v]) => a.tono(0, 1.9, 'sine', f, f * 0.996, v)); },
  estalla(a) { a.tono(0, 1.3, 'sine', 74, 20, 1); a.tono(0, 0.35, 'triangle', 160, 40, 0.6); a.soplo(0, 0.3, 4200, 700, 0.6, 1); a.soplo(0.05, 1.3, 900, 120, 0.5, 0.7); },
  final(a) { a.soplo(0, 0.7, 300, 2400, 0.8, 0.35, true); a.tono(0.1, 1.4, 'sine', 70, 28, 0.9); },
  gana(a) { [[0, 294], [0.14, 370], [0.28, 440], [0.46, 587]].forEach(([e, f]) => { a.tono(e, 0.5, 'triangle', f, f, 0.16); a.tono(e, 0.5, 'sawtooth', f / 2, f / 2, 0.05); }); a.tono(0.46, 1.1, 'sine', 73, 73, 0.4); },
  pierde(a) { [[0, 220], [0.22, 196], [0.44, 147]].forEach(([e, f]) => a.tono(e, 0.6, 'triangle', f, f * 0.98, 0.14)); },
};
/** Suena ahora. fuerte: 0 a 1. */
export function tocar(id, fuerte) { try { const a = sonido(fuerte); if (a) SON[id](a); } catch (e) { /* sin sonido */ } }
