// Sonido: disparos generados (sin muestras de terceros) y voces con dirección, con un WebAudio simulado.
// Uso: node tests/armas/sonido.mjs
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
globalThis.localStorage = { getItem: () => null, setItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
const R = new URL('../../www/js/', import.meta.url).href;
const S = await import(R + 'armas/sintesis.js');

const t0 = performance.now(), T = {};
for (const c of S.CLAVES) T[c] = [0, 1, 2].map((v) => S.generarDisparo(c, v));
const ms = performance.now() - t0;
ok(S.CLAVES.every((c) => T[c].every((d) => d.every(Number.isFinite))), 'todas las muestras son números válidos');
const pico = (d) => d.reduce((m, x) => Math.max(m, Math.abs(x)), 0), energia = (d) => Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length);
ok(S.CLAVES.every((c) => T[c].every((d) => pico(d) <= 1 && pico(d) > 0.3)), 'ninguno satura el parlante');
ok(S.CLAVES.every((c) => Math.abs(T[c][0][T[c][0].length - 1]) < 1e-3), 'todos terminan en silencio (sin clic al final)');
ok(S.CLAVES.every((c) => T[c][0].some((x, i) => Math.abs(x - T[c][1][i]) > 0.05)), 'tres variantes por arma, no se repite el mismo tiro');
// brillo: cruces por cero en los primeros 60 ms. Grave: energía tras un pasa bajos simple.
const brillo = (d) => { let n = 0; for (let i = 1; i < 1920; i++) if (d[i] * d[i - 1] < 0) n++; return n; };
const dura = (d) => { const p = pico(d); for (let i = d.length - 1; i >= 0; i--) if (Math.abs(d[i]) > p * 0.05) return i / S.FREC; return 0; };
const b = Object.fromEntries(S.CLAVES.map((c) => [c, brillo(T[c][0])])), l = Object.fromEntries(S.CLAVES.map((c) => [c, dura(T[c][0])]));
console.log('  · brillo', JSON.stringify(b), '\n  · duración', JSON.stringify(Object.fromEntries(Object.entries(l).map(([k, v]) => [k, +v.toFixed(2)]))));
ok(b.rifle > b.pistola && b.pistola > b.escopeta, 'el rifle es el más seco y agudo; la escopeta, la más grave');
ok(l.magnum > l.escopeta * 0.9 && l.escopeta > l.pistola && l.pistola > l.rifle * 0.9, 'magnum y escopeta retumban más tiempo');
ok(energia(T['pistola:sil'][0]) < energia(T.pistola[0]) * 0.6 && b['pistola:sil'] < b.pistola * 1.05, 'con silenciador suena mucho más bajo y sin chasquido');
ok(S.recetaDe('nueva', false, { perdigones: 6 }) === 'escopeta' && S.recetaDe('nueva', false, { automatica: true, perdigones: 1 }) === 'rifle', 'un arma nueva sin receta usa la más parecida');
ok(ms < 1500, `generar los ${S.CLAVES.length * 3} sonidos tarda ${ms.toFixed(0)} ms aquí (de a uno por turno en el juego)`);

// ---------------------------------------------------------------- dirección
let creados = [];
const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; } });
const nodo = (x) => Object.assign({ conectado: 0, connect() { this.conectado++; }, disconnect() { this.conectado = -1; } }, x);
const ctx = { currentTime: 0, createPanner: () => { const p = nodo({ positionX: param(), positionY: param(), positionZ: param(), tipo: 'p' }); creados.push(p); return p; }, createBiquadFilter: () => nodo({ frequency: param() }), createGain: () => nodo({ gain: param() }) };
const A = await import(R + 'armas/audio3d.js'), Q = await import(R + 'armas/calidad.js'), { settings } = await import(R + 'settings.js');
Q.fijarCalidad(2); A.iniciar3D(ctx, nodo(), nodo());
const zombi = (a, d, id) => ({ a, d, fase: 1, T: { id: id || 'walker' }, muerto: false });
const der = zombi(Math.PI / 2, 3);
ok(!!A.voz3D(der, 0, 1, 0.2) && Math.abs(creados[0].positionX.value - 1) < 1e-6 && creados[0].panningModel === 'HRTF', 'un zombi a la derecha suena a la derecha');
A.tick3D([], Math.PI / 2, 0.016, () => {}, () => {});
ok(Math.abs(creados[0].positionX.value) < 1e-6 && creados[0].positionZ.value < -0.99, 'si giras hacia él, el sonido pasa al frente');
A.tick3D([], -Math.PI / 2, 0.016, () => {}, () => {});
ok(creados[0].positionZ.value > 0.99 && A.corteAtras(Math.PI) < A.corteAtras(0) / 3, 'a la espalda suena detrás y más opaco');
for (let i = 0; i < 30; i++) A.voz3D(der, 0, 1, 0);
ok(A.vocesActivas() === 8, 'máximo 8 voces a la vez'); ok(A.voz3D(der, 0, 1, 0) === null, 'si no hay cupo, usa el paneo simple');
ctx.currentTime = 5; A.tick3D([], 0, 0.016, () => {}, () => {});
ok(A.vocesActivas() === 0 && creados[0].conectado === -1, 'las voces terminadas se sueltan');
Q.fijarCalidad(0); creados = []; A.voz3D(der, 0, 1, 0); ok(creados[0].panningModel === 'equalpower', 'en un celular lento usa paneo liviano'); Q.fijarCalidad(2);
settings.audio3d = false; ok(A.voz3D(der, 0, 1, 0) === null, 'se puede apagar en ajustes'); settings.audio3d = true;
let pasos = [], aliento = 0; ctx.currentTime = 20;
const L = [zombi(0, 2), zombi(1, 4), zombi(3, 6), zombi(3.1, 2.5), zombi(0, 14), zombi(0, 3, 'brute')];
for (let i = 0; i < 300; i++) { for (const e of L) e.fase += 0.07; A.tick3D(L, 0, 0.016, (e) => pasos.push(e), () => aliento++); }
ok(pasos.length > 10 && pasos.length < 40 && !pasos.includes(L[4]) && !pasos.includes(L[5]), `pasos solo de los más cercanos (${pasos.length} en 5 s)`);
L[0].d = 9; aliento = 0; for (let i = 0; i < 300; i++) A.tick3D(L, 0, 0.016, () => {}, () => aliento++);
ok(aliento >= 2 && aliento <= 4, `un zombi pegado a la espalda respira para avisar (${aliento} en 5 s)`);
