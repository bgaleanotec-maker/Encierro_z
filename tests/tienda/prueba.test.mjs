// Prueba gratis de 3 días (www/js/prueba.js). Uso: node tests/tienda/prueba.test.mjs
import assert from 'node:assert/strict';

const datos = new Map();
const storage = {
  getItem: (k) => (datos.has(k) ? datos.get(k) : null),
  setItem: (k, v) => { datos.set(k, String(v)); },
  removeItem: (k) => { datos.delete(k); },
};
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
Object.defineProperty(globalThis, 'navigator', { value: { language: 'es-CO' }, configurable: true });

// IndexedDB mínimo (solo lo que usa prueba.js: open, transaction, objectStore, get, put).
const idbDatos = new Map();
function pedido(valor) { const r = { result: valor }; setTimeout(() => r.onsuccess && r.onsuccess(), 0); return r; }
const indexedDB = {
  open() {
    const db = {
      createObjectStore() {},
      transaction() { return { objectStore() { return { get: (k) => pedido(idbDatos.get(k)), put: (v, k) => { idbDatos.set(k, v); return pedido(); } }; } }; },
    };
    const r = { result: db };
    setTimeout(() => { if (r.onupgradeneeded) r.onupgradeneeded(); if (r.onsuccess) r.onsuccess(); }, 0);
    return r;
  },
};

const P = await import(new URL('../../www/js/prueba.js', import.meta.url).href);
const I = await import(new URL('../../www/js/i18n.js', import.meta.url).href);
const espera = () => new Promise((r) => setTimeout(r, 5));

let pasadas = 0;
async function prueba(nombre, fn) {
  datos.clear(); idbDatos.clear(); delete globalThis.indexedDB;
  P._reiniciarParaPruebas(); I.setLang('es', { guardar: false });
  await fn(); pasadas++; console.log('ok -', nombre);
}

const H = 3600e3, DIA = 24 * H;
const T0 = Date.parse('2026-01-10T12:00:00Z'); // en el pasado: sincronizar() usa el reloj real

await prueba('no empieza hasta la primera partida', () => {
  assert.equal(P.estado(T0), 'no-iniciada');
  assert.equal(P.restante(T0), 3 * DIA);
  assert.equal(P.finEn(), null);
  assert.equal(P.textoRestante(T0), 'Prueba gratis: tu primera partida activa 3 días con todo desbloqueado. Sin tarjeta.');
  assert.equal(datos.has('sv.prueba.v1'), false, 'abrir el juego no gasta la prueba');
});

await prueba('empieza en la primera partida y dura exactamente 3 días', () => {
  const vistos = [];
  P.alCambiar((s) => vistos.push(s));
  assert.equal(P.alEmpezarPartida(T0), 'activa');
  assert.equal(P.alEmpezarPartida(T0 + DIA), 'activa', 'la segunda partida no reinicia la cuenta');
  assert.equal(P.finEn(), T0 + 3 * DIA);
  assert.equal(P.estado(T0 + 3 * DIA - 1), 'activa');
  assert.equal(P.estado(T0 + 3 * DIA), 'terminada');
  assert.equal(P.restante(T0 + 5 * DIA), 0);
  assert.deepEqual(vistos, ['activa'], 'avisa una vez al empezar');
});

await prueba('texto del tiempo que queda (es y en)', () => {
  P.alEmpezarPartida(T0);
  assert.equal(P.textoRestante(T0 + 19 * H), 'Te quedan 2 días y 5 h de prueba completa');
  assert.equal(P.textoRestante(T0 + 2 * DIA - 3 * H), 'Te queda 1 día y 3 h de prueba completa');
  assert.equal(P.textoRestante(T0 + 3 * DIA - 2 * H - 20 * 60e3), 'Te quedan 2 h y 20 min de prueba completa');
  assert.equal(P.textoRestante(T0 + 3 * DIA - 30e3), 'Te quedan 1 min de prueba completa');
  assert.match(P.textoRestante(T0 + 3 * DIA), /^Terminó tu prueba de 3 días/);
  I.setLang('en', { guardar: false });
  assert.equal(P.textoRestante(T0 + 19 * H), '2 days and 5 h left in your full trial');
  assert.match(P.textoRestante(T0 + 4 * DIA), /^Your 3-day trial ended/);
});

await prueba('atrasar el reloj no devuelve días', () => {
  P.alEmpezarPartida(T0);
  P.alEmpezarPartida(T0 + 2 * DIA); // último momento visto
  assert.equal(P.estado(T0 + 1000), 'activa');
  assert.equal(P.restante(T0 + 1000), DIA, 'cuenta desde el último momento visto');
  P.alEmpezarPartida(T0 + 3 * DIA + 1);
  assert.equal(P.estado(T0), 'terminada', 'reloj atrasado: sigue terminada');
});

await prueba('pantalla de fin: una sola vez', () => {
  P.alEmpezarPartida(T0);
  assert.equal(P.debeAvisarFin(T0 + DIA), false);
  assert.equal(P.debeAvisarFin(T0 + 3 * DIA), true);
  P.marcarFinAvisado();
  P._reiniciarParaPruebas();
  assert.equal(P.debeAvisarFin(T0 + 4 * DIA), false, 'persiste');
});

await prueba('datos rotos no dan ni quitan prueba', () => {
  storage.setItem('sv.prueba.v1', '{basura');
  assert.equal(P.estado(T0), 'no-iniciada');
  storage.setItem('sv.prueba.v1', '{"inicio":"ayer"}');
  P._reiniciarParaPruebas();
  assert.equal(P.estado(T0), 'no-iniciada');
  assert.deepEqual(P.juntar(null, { inicio: T0, visto: 5 }), { inicio: T0, visto: 5, finAvisado: false });
  assert.deepEqual(P.juntar({ inicio: T0, finAvisado: true }, { inicio: T0 - DIA, visto: 9 }), { inicio: T0 - DIA, visto: 9, finAvisado: true }, 'gana el inicio más antiguo');
});

await prueba('copia en IndexedDB: borrar solo el localStorage no reinicia la prueba', async () => {
  globalThis.indexedDB = indexedDB;
  P.alEmpezarPartida(T0);
  await espera();
  assert.ok(idbDatos.has('sv.prueba.v1'), 'se guardó la copia');
  datos.clear(); // el jugador borra el localStorage
  P._reiniciarParaPruebas();
  assert.equal(P.estado(T0 + DIA), 'no-iniciada', 'antes de sincronizar solo ve el localStorage');
  assert.equal(await P.sincronizar(), 'terminada', 'al juntar con IndexedDB recupera el inicio (y ya pasó el tiempo real)');
  assert.equal(JSON.parse(datos.get('sv.prueba.v1')).inicio, T0, 'reescribe el localStorage');
});

await prueba('sin IndexedDB ni localStorage: no falla', async () => {
  const s = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('bloqueado'); }, configurable: true });
  try {
    assert.equal(P.alEmpezarPartida(T0), 'activa');
    assert.equal(await P.sincronizar(), 'terminada', 'en memoria; reloj real ya pasó T0 + 3 días');
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { value: s, configurable: true, writable: true });
  }
});

console.log(`\n${pasadas} pruebas pasaron`);
