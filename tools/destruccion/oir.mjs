// Guarda en .wav lo que se oye: node tools/destruccion/oir.mjs salida.wav [carpeta www/js]
// Guion: tiro suelto de cada arma, ráfaga de rifle, impactos, recargas y una explosión.
import { writeFileSync } from 'node:fs';
import { AudioNode } from './audio-node.mjs';
globalThis.localStorage = { getItem: () => JSON.stringify({ audio3d: false }), setItem() { } }; globalThis.window = globalThis; Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true }); globalThis.document = { addEventListener() { }, getElementById: () => null, body: { classList: { contains: () => false } }, createElement: () => ({ getContext: () => null }) };
let c = null; globalThis.AudioContext = class extends AudioNode { constructor() { super(); c = this; } };
const R = process.argv[3] || new URL('../../www/js/', import.meta.url).href, S = await import(R + 'audio.js'), { WEAPONS } = await import(R + 'weapons.js'); let So = null; try { So = await import(R + 'destruccion/sonidos.js'); } catch (e) { /* versión sin destrucción */ }
S.initAudio(); if (So) So.preparar(); await new Promise((r) => setTimeout(r, 2600));
const arma = (id) => WEAPONS.find((w) => w.id === id), G = []; let t = 0.2; const en = (d, f) => { G.push([t, f]); t += d; };
for (const a of ['pistola', 'rifle', 'escopeta', 'magnum']) en(2.4, () => S.sfxDisparo(arma(a)));
for (let i = 0; i < 14; i++) en(i === 13 ? 3 : arma('rifle').cadencia, () => S.sfxDisparo(arma('rifle')));
for (const m of ['cargadorFuera', 'cargadorDentro', 'cerrojo']) en(0.7, () => S.sfxMecanica(m)); if (So) for (const m of ['yeso', 'concreto', 'lata', 'madera', 'astillas', 'derrumbe']) en(m === 'derrumbe' ? 1.8 : 0.8, () => So.tocar(m, 0, 3)); if (S.sfxCasco) en(0.8, () => S.sfxCasco(0, 5));
en(3.6, () => { if (!(So && (So.estallar ? So.estallar(0, +process.env.DIST || 4, !!process.env.ADENTRO) : So.tocar('explosion', 0, 1.5, 1, 0.5)))) S.sfxExplosion(0, 4); });
let i = 0; for (let k = 0; k < t * 60; k++) { while (i < G.length && G[i][0] <= k / 60) G[i++][1](); c.hasta(k / 60); }
writeFileSync(process.argv[2], c.wav()); console.log('listo', t.toFixed(1), 's; momentos', G.map((g) => g[0].toFixed(2)).join(' ')); process.exit(0);
