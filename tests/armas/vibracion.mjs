// Vibración: patrón propio por arma, prioridad entre patrones e interruptor de ajustes.
// Uso: node tests/armas/vibracion.mjs
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
let V = [], t = 0;
Object.defineProperty(globalThis, 'navigator', { value: { vibrate: (p) => { V.push(p); return true; } }, configurable: true });
Object.defineProperty(globalThis, 'performance', { value: { now: () => t }, configurable: true });
globalThis.localStorage = { getItem: () => null, setItem() {} };
const R = new URL('../../www/js/', import.meta.url).href;
const H = await import(R + 'fx-haptics.js');
const { settings } = await import(R + 'settings.js');
const manda = (...x) => { V = []; x.forEach(H.haptico); H.vaciarHapticos(); return JSON.stringify(V[0]); };
const solo = (...x) => { H.reiniciarHapticos(); return manda(...x); };
const armas = ['pistola', 'escopeta', 'rifle', 'magnum', 'silenciada'].map((a) => solo(a));
ok(new Set(armas.slice(0, 4)).size === 4, 'las cuatro armas vibran distinto: ' + armas.slice(0, 4).join('  '));
ok(['explosion', 'golpe', 'latido', 'cuerpo', 'nivel', 'herida'].map((a) => solo(a)).every((x, i, L) => x && L.indexOf(x) === i), 'granada, daño, poca vida, golpe, nivel y herida tienen patrón propio');
ok(H.duracion('escopeta') < 700 && H.duracion('rifle') < 90, 'el rifle termina de vibrar antes del tiro siguiente');
solo('explosion'); t += 100;
ok(manda('rifle') === undefined, 'un tiro no corta la vibración de una explosión');
t += 1000; ok(manda('rifle') !== undefined, 'cuando la explosión termina, el tiro se siente');
H.reiniciarHapticos(); manda('rifle'); ok(manda('explosion') !== undefined, 'la explosión sí corta la de un tiro');
ok(solo('pistola', 'recarga') === armas[0], 'un detalle menor no alarga el tiro');
ok(JSON.parse(solo('pistola', 'cabeza')).length > 3, 'tiro a la cabeza: tiro más confirmación');
settings.vibracion = false; ok(solo('explosion') === undefined, 'con la vibración apagada no vibra nada');
