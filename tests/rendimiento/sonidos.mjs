// Cuántas fuentes de sonido suenan a la vez en lo más pesado (WebAudio simulado), y que el sonido vuelve si el
// sistema lo interrumpe. Uso: node tests/rendimiento/sonidos.mjs
import { instalar } from '../juego/dom.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 360, H: 800, nativo: true });
const activas = []; let cx = null, reanudadas = 0;
const param = () => new Proxy({ value: 0 }, { get: (o, k) => (k === 'value' ? o.value : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
const nodo = (fuente) => new Proxy({}, { get: (o, k) => {
  if (k in o) return o[k];
  if (k === 'start') return (t) => { o.t0 = Math.max(cx.currentTime, t || cx.currentTime); o.fin = o.t0 + (o.buffer && !o.loop ? 1 : 2); if (fuente) activas.push(o); };
  if (k === 'stop') return (t) => { o.fin = Math.min(o.fin, t || cx.currentTime); };
  if (k === 'connect' || k === 'disconnect' || k === 'setPosition') return () => {};
  return (o[k] = param());
}, set: (o, k, v) => { o[k] = v; return true; } });
window.AudioContext = function () {
  cx = { currentTime: 0, sampleRate: 8000, state: 'running', destination: {}, resume: async () => { reanudadas++; cx.state = 'running'; }, suspend: async () => { cx.state = 'suspended'; },
    createBuffer: (c, n) => { const d = new Float32Array(n); return { duration: n / 8000, getChannelData: () => d }; } };
  for (const k of ['Gain', 'BiquadFilter', 'Convolver', 'Delay', 'DynamicsCompressor', 'StereoPanner', 'WaveShaper', 'Panner']) cx['create' + k] = () => nodo(false);
  cx.createOscillator = () => nodo(true); cx.createBufferSource = () => nodo(true);
  return cx;
};
const A = await import('../../www/js/audio.js'), W = await import('../../www/js/weapons.js');
const arma = (id) => W.WEAPONS.find((w) => w.id === id);
A.initAudio();
const correr = (seg, f) => {
  let max = 0; activas.length = 0;
  for (let i = 0; i < seg * 60; i++) {
    cx.currentTime += 1 / 60; f(i);
    for (let k = activas.length - 1; k >= 0; k--) if (activas[k].fin <= cx.currentTime) activas.splice(k, 1);
    max = Math.max(max, activas.length);
  }
  return max;
};
const rifle = correr(4, (i) => { if (i % 6 === 0) { A.sfxDisparo(arma('rifle'), {}); A.sfxImpacto(false, 0, 4); } if (i % 3 === 0) A.sfxCasquillo('metal', 0, 0.3, 0.8); });
ok(rifle <= 60, `ráfaga de rifle con casquillos: ${rifle} fuentes a la vez como máximo`);
cx.currentTime += 5;
const esc = correr(1, (i) => { if (i === 5) { A.sfxDisparo(arma('escopeta'), {}); for (let k = 0; k < 8; k++) A.sfxImpacto(k === 3, 0, 2); } });
ok(esc <= 22, `escopetazo de 8 perdigones: ${esc} fuentes`);
cx.currentTime += 5; activas.length = 0; A.sfxExplosion(0, 3);
ok(activas.length >= 9, `una explosión sola suena completa (${activas.length} fuentes)`);
cx.state = 'interrupted'; A.reanudar();
ok(reanudadas === 1, 'si el sistema interrumpe el sonido (llamada en iPhone), vuelve al seguir');
process.exit(process.exitCode || 0);
