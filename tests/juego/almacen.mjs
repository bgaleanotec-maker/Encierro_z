// El juego arranca y se puede jugar aunque el almacenamiento del celular esté bloqueado, lleno, dañado o con datos
// de otra versión. Cada caso es un arranque nuevo (hilo) y juega una partida corta. Uso: node tests/juego/almacen.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const CLAVES = ['sv.ajustes.v1', 'sv.record.v1', 'sv.idioma.v1', 'sv.modo.v1', 'sv.ambiente.v1', 'sv.cuarto.v1', 'sv.sala.v1', 'sv.poligono.v1', 'sv.armas.v1', 'sv.prueba.v1',
  'sv.crec.reto.v1', 'sv.crec.amigos.v1', 'sv.crec.metricas.v1', 'sv.crec.invitaciones.v1', 'sv.cuenta.v1', 'sv.pase.v1', 'sv.tienda.v1', 'sv.sesion.v1', 'sv.origen.v1'];
const todas = (v) => Object.fromEntries(CLAVES.map((k) => [k, v]));
const RARO = { // tipos cambiados, como si otra versión los hubiera escrito
  'sv.ajustes.v1': { sonido: 'si', sens: 'mucha', brillo: null, nombre: { a: 1 }, orientacion: 'diagonal', mano: 7, tutorialVisto: true, avisoLuz: true, calidad: [] },
  'sv.modo.v1': { id: 'supervivencia', con: 'nadie' }, 'sv.ambiente.v1': { escenario: 'luna', altura: 'alta' },
  'sv.sala.v1': { modo: 3, max: 'x', vidas: {}, tiempo: -1, radio: 'NaN' }, 'sv.poligono.v1': { 1: 'x', 2: null, 3: [] },
  'sv.armas.v1': { pistola: 5, escopeta: { xp: 'mucha' }, rifle: null, magnum: { xp: -50 } }, 'sv.prueba.v1': { inicio: 'ayer', visto: {} },
  'sv.crec.reto.v1': { valor: 'dos', racha: null, fecha: 5 }, 'sv.crec.amigos.v1': { amigos: null, yo: 3 }, 'sv.crec.metricas.v1': { ttfs: 'x', partidas: 'x' },
  'sv.record.v1': 'mucho', 'sv.idioma.v1': 'klingon', 'sv.cuenta.v1': { id: 3, nombre: [] }, 'sv.pase.v1': { expira: 'x', fuente: 4 },
  'sv.tienda.v1': { activos: 4, aspectos: 'x', consumibles: null, comprados: {} }, 'sv.crec.invitaciones.v1': { total: 'x', premiados: 4 }, 'sv.cuarto.v1': { medidas: [null, { yaw: 'x', d: 'y' }], t: 'ayer' },
};
const CASOS = {
  'almacenamiento bloqueado': 'bloqueado', 'almacenamiento lleno': 'lleno',
  'texto que no es JSON': todas('{roto'), null: todas('null'), 'lista vacía': todas('[]'), número: todas('5'), texto: todas('"x"'),
  'tipos de otra versión': Object.fromEntries(Object.entries(RARO).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])),
};
if (isMainThread) {
  let mal = 0;
  for (const [n, storage] of Object.entries(CASOS)) for (const nativo of [false, true]) {
    const f = await new Promise((res) => { const w = new Worker(new URL(import.meta.url), { workerData: { storage, nativo } }); let l = null; w.on('message', (m) => { l = m; }); w.on('error', (e) => res([String(e.stack)])); w.on('exit', () => res(l || ['terminó sin informe'])); });
    console.log((f.length ? '  ✗ ' : '  ✓ ') + n + (nativo ? ' (app)' : ' (web)')); for (const x of f) console.log('      ' + x); mal += f.length;
  }
  console.log(mal ? `${mal} fallo(s)` : 'Todo bien');
  process.exit(mal ? 1 : 0);
}
const D = await import('./dom-real.mjs');
const { $, tocar, despachar, avanzar } = D;
const fallos = [], ok = (c, m) => { if (!c) fallos.push(m); };
D.instalar({ W: 360, H: 640, storage: workerData.storage, nativo: workerData.nativo });
try {
  await import('../../www/js/main.js');
  await avanzar(500);
  const { G, aim } = globalThis.__juego;
  const luces = document.querySelector('.aviso-luces button'); if (luces) tocar(luces);
  ok(document.querySelectorAll('#modosSel .btn.primario').length === 1, `hay ${document.querySelectorAll('#modosSel .btn.primario').length} botones principales en el título (debe ser 1)`);
  tocar(document.querySelectorAll('button').find((b) => b.dataset.con === 'solo' && b.dataset.modo === 'zombis')); await avanzar(300);
  if ($('pTutorial').visible) tocar($('tutSaltar'));
  await avanzar(300);
  ok(G.estado === 'juego', 'no arrancó la partida: ' + G.estado);
  despachar($('toque'), 'pointerdown', { pointerId: 2, clientX: 40, clientY: 300 }); despachar($('toque'), 'pointermove', { pointerId: 2, clientX: 90, clientY: 310 }); despachar($('toque'), 'pointerup', { pointerId: 2, clientX: 90, clientY: 310 });
  await avanzar(300);
  ok(Number.isFinite(aim.yaw) && Number.isFinite(aim.pitch) && Math.abs(aim.yaw) > 0.05, `apuntar arrastrando da ${aim.yaw}`);
  despachar($('btnDisparar'), 'pointerdown', { pointerId: 3 }); await avanzar(3000, 34); despachar($('btnDisparar'), 'pointerup', { pointerId: 3 });
  const Cb = await import('../../www/js/combate.js');
  Cb.C.vidas = 1; Cb.C.sangrado = true; G.hp = 0.1; await avanzar(2000, 34);
  ok($('pFin').visible, 'no llegó a la pantalla de fin');
  ok($('crecFin') && $('crecFin').textContent.length > 20, 'el panel del reto del día no salió');
  const roto = document.querySelectorAll('*').find((e) => e.childNodes.length === 1 && e.childNodes[0].nodeType === 3 && !['script', 'style'].includes(e.localName) && /NaN|undefined|\[object/.test(e.textContent));
  ok(!roto, 'texto roto: ' + (roto && roto.textContent));
  tocar($('btnMenuFin')); await avanzar(200);
  tocar(document.querySelectorAll('button').find((b) => b.dataset.modo === 'poligono')); await avanzar(300);
  ok(document.querySelectorAll('.pol-nivel').length === 3, 'no abrió el Polígono');
  tocar(document.querySelector('.pol-nivel')); await avanzar(500);
  ok(G.modo && G.modo.id === 'poligono', 'no arrancó el Polígono');
} catch (e) { fallos.push('se cayó: ' + e.stack); }
for (const e of D.errores) fallos.push('error: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '));
parentPort.postMessage([...new Set(fallos)]);
process.exit(0);
