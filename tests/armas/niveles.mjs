// Niveles de armas tras unir la rama de armas: un solo sistema (www/js/armas-niveles.js).
// Comprueba umbrales, mejoras, regla de Guerra, silenciador que se quita y se guarda, datos dañados, y los
// cruces con el cobro: el progreso sobrevive al fin de la prueba, al Pase y al modo gratis; y un aspecto
// comprado se ve sobre un arma de nivel 5 sin perder sus accesorios.
// Uso: node tests/armas/niveles.mjs
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
Object.defineProperty(globalThis, 'navigator', { value: { language: 'es-CO', languages: ['es-CO'] }, configurable: true });
const R = new URL('../../www/js/', import.meta.url).href;
const N = await import(R + 'armas-niveles.js');
const { WEAPONS, crearInventario } = await import(R + 'weapons.js');
const Cuenta = await import(R + 'cuenta.js');
Cuenta._sinCobroParaPruebas(false); // modo gratis tras la prueba: como si ya se cobrara (abiertoSinCobro aparte)
const Prueba = await import(R + 'prueba.js');
const Gun = await import(R + 'gun.js');
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const CIFRAS = ['dano', 'perdigones', 'dispersion', 'cadencia', 'recarga', 'retroceso', 'sacudida', 'reservaMax', 'reservaInicial'];

N.reiniciarNiveles();
ok(N.MAX_NIVEL === 5 && N.MEJORAS.length === 5, 'un solo sistema: cinco niveles por arma');
ok(crearInventario().every((w, i) => w.def.cargador === WEAPONS[i].cargador && Object.getPrototypeOf(w.def) === WEAPONS[i]), 'nivel 0: el arma de siempre');
let sube = null, bajas = 0;
while (!sube && bajas < 50) { N.sumar('pistola', 'impacto'); sube = N.sumar('pistola', 'baja'); bajas++; }
ok(sube && sube.nivel === 1 && sube.mejora === 'mira', `la pistola sube a nivel 1 con ${bajas} bajas`);
N.guardarYa(); N.recargarDatos();
ok(N.nivel('pistola') === 1 && N.nivel('rifle') === 0, 'el progreso queda guardado y es por arma');

// ---------------------------------------------------------------- Zombis vs Guerra
for (const w of WEAPONS) N.ponerXp(w.id, N.UMBRALES[5]);
const z = crearInventario();
ok(z[0].def.cargador === 18 && z[1].def.cargador === 8 && z[2].def.cargador === 40, 'Zombis nivel 5: cargadores 18, 8 y 40');
ok(WEAPONS.every((w) => N.factorRetroceso(w.id) < 1), 'Zombis nivel 5: menos retroceso');
N.contexto.guerra = () => true;
ok(z.every((w, i) => w.def.cargador === WEAPONS[i].cargador && CIFRAS.every((c) => w.def[c] === WEAPONS[i][c])) && WEAPONS.every((w) => N.factorRetroceso(w.id) === 1), 'Guerra nivel 5: todas las cifras son las del nivel 0');
const aG = N.aspecto('pistola');
ok(aG.mira && aG.silenciador && aG.empunadura && aG.acabado === 'veterano', 'Guerra: el aspecto sí cambia');
N.contexto.guerra = () => false;

// ---------------------------------------------------------------- silenciador
N.ponerXp('escopeta', N.UMBRALES[2]);
ok(N.alternarSilenciador('escopeta') === null, 'antes del nivel 3 no hay silenciador que quitar');
ok(N.silenciadorPuesto('pistola') && N.alternarSilenciador('pistola') === false, 'el silenciador se puede quitar');
ok(!N.aspecto('pistola').silenciador && N.aspecto('pistola').mira && N.aspecto('pistola').acabado, 'sin silenciador conserva mira y acabado');
N.recargarDatos();
ok(!N.silenciadorPuesto('pistola') && N.nivel('pistola') === 5, 'la elección queda guardada');
N.sumar('pistola', 'baja'); N.guardarYa(); N.recargarDatos();
ok(!N.silenciadorPuesto('pistola'), 'ganar XP no vuelve a poner el silenciador');
N.alternarSilenciador('pistola');
ok(N.silenciadorPuesto('pistola'), 'y se vuelve a poner');

// ---------------------------------------------------------------- aspecto comprado sobre nivel 5
const sk = { id: 'aspecto_oxido', cuerpo: '#7a4a2a', detalle: '#c46a2e' };
const conSkin = N.aspecto('rifle', sk);
ok(conSkin.mira && conSkin.silenciador && conSkin.empunadura && conSkin.acabado === sk, 'aspecto comprado + nivel 5: accesorios del nivel y colores de la tienda');
const d5 = Gun.datosModelo('rifle', N.aspecto('rifle')), dSk = Gun.datosModelo('rifle', conSkin), d0 = Gun.datosModelo('rifle', null);
ok(dSk.piezas === d5.piezas && dSk.piezas > d0.piezas && dSk.silenciado, `el modelo con aspecto tiene las mismas piezas que el de nivel 5 (${dSk.piezas} vs ${d0.piezas} sin mejoras)`);

// ---------------------------------------------------------------- cobro: el progreso no depende del Pase ni de la prueba
const foto = () => JSON.stringify(WEAPONS.map((w) => [N.nivel(w.id), N.xp(w.id), N.silenciadorPuesto(w.id)]));
const antes = foto();
const T0 = Date.now();
Cuenta.aplicarPase({ activo: true, plan: 'pase_encierro', expira: T0 + 90 * 864e5, fuente: 'prueba' });
N.recargarDatos(); const conPase = foto();
Cuenta.aplicarPase(null); // vence el Pase
N.recargarDatos(); const sinPase = foto();
// fin de la prueba de 3 días (modo gratis): solo cambia qué armas se pueden usar, no su nivel
store.set('sv.prueba.v1', JSON.stringify({ inicio: T0 - 4 * 864e5, visto: T0, finAvisado: false }));
Prueba._reiniciarParaPruebas();
const terminada = Prueba.estado(T0) === 'terminada' && !Cuenta.todoDesbloqueado(T0);
N.recargarDatos(); const gratis = foto();
ok(terminada, 'la prueba de 3 días figura terminada y sin Pase (modo gratis)');
ok(antes === conPase && conPase === sinPase && sinPase === gratis, 'nivel, XP y silenciador siguen iguales con Pase, al vencer el Pase y en modo gratis');

for (const malo of ['{', 'null', '[]', '{"pistola":{"xp":"x"},"rifle":{"xp":-5}}']) { store.set('sv.armas.v1', malo); N.recargarDatos(); if (WEAPONS.some((w) => N.nivel(w.id) !== 0)) ok(false, 'dato dañado: ' + malo); }
ok(true, 'datos dañados en el celular: empieza en nivel 0 sin error');
process.exit(process.exitCode || 0);
