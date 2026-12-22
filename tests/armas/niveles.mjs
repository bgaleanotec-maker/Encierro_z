// Niveles de armas: umbrales, mejoras, regla de Guerra, silenciador y progreso guardado.
// Uso: node tests/armas/niveles.mjs
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
const R = new URL('../../www/js/', import.meta.url).href;
const N = await import(R + 'armas/niveles.js');
const { WEAPONS, crearInventario, equiparNiveles } = await import(R + 'weapons.js');
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const con = (uso, sin) => { store.set('sv.armas.v1', JSON.stringify({ uso, sinSilenciador: sin || {} })); N.recargarProgreso(); };
const CIFRAS = ['cargador', 'dano', 'perdigones', 'dispersion', 'cadencia', 'recarga', 'crece', 'dispersionMax', 'perfora', 'retroceso', 'sacudida', 'empuje', 'reservaMax', 'reservaInicial'];

ok(WEAPONS.every((w) => N.MEJORAS[w.id] && N.MEJORAS[w.id].length === 4), 'cada arma tiene cinco niveles (cuatro mejoras)');
ok(crearInventario().every((w, i) => w.def === WEAPONS[i]), 'nivel 1: el arma de siempre, sin cambios');
ok([0, 59, 60, 199, 200, 500, 1099, 1100, 1e6].map(N.nivelPorUso).join() === '1,1,2,2,3,4,4,5,5', 'umbrales de nivel');

let bajas = 0, sube = null;
while (!sube) { N.sumarUso('pistola', false, false); sube = N.sumarUso('pistola', false, true); bajas++; }
ok(sube.nivel === 2 && sube.mejora === 'miraReflex' && bajas >= 6 && bajas <= 12, `la pistola sube a nivel 2 con ${bajas} bajas`);
N.recargarProgreso();
ok(N.nivel('pistola') === 2 && N.nivel('rifle') === 1, 'el progreso queda guardado y es por arma');

const todo = { pistola: 1100, escopeta: 1100, rifle: 1100, magnum: 1100 };
con(todo);
const z = crearInventario('zombis'), g = crearInventario('guerra');
ok(z[0].def.cargador === 17 && z[1].def.cargador === 8 && z[2].def.cargador === 40, 'Zombis nivel 5: cargadores 17, 8 y 40');
ok(z.every((w, i) => w.def.dano > WEAPONS[i].dano && w.def.retroceso < WEAPONS[i].retroceso), 'Zombis nivel 5: más daño y menos retroceso');
ok(z[3].def.perfora === 3 && z[3].def.recarga < WEAPONS[3].recarga, 'Zombis: la magnum atraviesa 3 y recarga más rápido');
ok(g.every((w, i) => CIFRAS.every((c) => w.def[c] === WEAPONS[i][c])), 'Guerra nivel 5: todas las cifras son las del nivel 1');
ok(g.every((w, i) => w.def.modelo.startsWith(WEAPONS[i].modelo + '@5')), 'Guerra: el aspecto sí cambia');
equiparNiveles(z, 'guerra', true);
ok(z.every((w, i) => w.def.dano === WEAPONS[i].dano && w.cargador === WEAPONS[i].cargador), 'pasar a Guerra quita las ventajas y ajusta el cargador');
for (let n = 1; n < 5; n++) for (const w of WEAPONS) { const a = N.armaConNivel(w, 'zombis', n), b = N.armaConNivel(w, 'zombis', n + 1); if (b.dano < a.dano || b.cargador < a.cargador || b.retroceso > a.retroceso || b.dispersion > a.dispersion || b.recarga > a.recarga) ok(false, `${w.id}: el nivel ${n + 1} no debe empeorar nada`); }
ok(N.armaConNivel(WEAPONS[1], 'zombis', 5).perdigones === 8 && N.armaConNivel(WEAPONS[0], 'zombis', 5).nombre === WEAPONS[0].nombre, 'lo que no se mejora se hereda');

ok(N.alternarSilenciador('escopeta') === null, 'la escopeta no lleva silenciador');
ok(N.silenciadorPuesto('pistola') && N.alternarSilenciador('pistola') === false, 'el silenciador se puede quitar');
const sin = N.armaConNivel(WEAPONS[0], 'zombis');
ok(!sin.silenciador && sin.modelo === 'pistola@5' && sin.dano > WEAPONS[0].dano, 'sin silenciador vuelve el fogonazo y conserva el daño');
N.recargarProgreso();
ok(!N.silenciadorPuesto('pistola'), 'la elección queda guardada');

for (const malo of ['{', 'null', '[]', '{"uso":{"pistola":"x","rifle":-5,"magnum":1e12}}']) { store.set('sv.armas.v1', malo); N.recargarProgreso(); if (WEAPONS.some((w) => N.nivel(w.id) !== 1)) ok(false, 'dato dañado: ' + malo); }
ok(true, 'datos dañados en el celular: empieza en nivel 1 sin error');
