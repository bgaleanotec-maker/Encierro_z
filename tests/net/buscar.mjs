// El amigo que abre el enlace no se rinde a la primera, cada falla dice su causa y el anfitrión vuelve a quedar a la vista
// (www/js/net.js), con el PeerJS de mentira. Uso: node tests/net/buscar.mjs
import assert from 'node:assert/strict';
import { red, instalarRed, PeerFalso } from './peer-falso.mjs';
instalarRed();
const oyentes = {}; let oculto = false;
globalThis.document = { get hidden() { return oculto; }, addEventListener: (e, f) => (oyentes[e] = oyentes[e] || []).push(f), removeEventListener: (e, f) => { oyentes[e] = (oyentes[e] || []).filter((x) => x !== f); } };
const net = await import(new URL('../../www/js/net.js', import.meta.url).href);
Object.assign(net._tiempos, { silencio: 1000, aviso: 200, latido: 100, paso: 50, reintento: 300, gracia: 450, intento: 350, pausa: 35, buscar: 40, volver: 10, volverMax: 80, ausencia: 60 });
PeerFalso.prototype.disconnect = PeerFalso.prototype.disconnect || function () { if (!this.disconnected) this.soltar(); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ver = (h) => { oculto = h; for (const f of (oyentes.visibilitychange || []).slice()) f(); };
let fallos = 0;
async function caso(nombre, fn) { try { await fn(); console.log('  ✓ ' + nombre); } catch (e) { fallos++; console.log('  ✗ ' + nombre + '\n    ' + (e.stack || e).split('\n').slice(0, 4).join('\n    ')); } }
const codigoDe = (p) => p.then(() => 'entró', (e) => e.code);

await caso('sin insistir, la sala que no está se dice de una vez (como siempre)', async () => {
  assert.equal(await codigoDe(net.joinRoom('ABCDEFGH', {})), 'sala-no-existe');
});
await caso('insistiendo: avisa que quien invitó no está y entra solo cuando vuelve', async () => {
  const A = await net.createRoom({ name: 'Ana' }), peer = red.salas.get('com-encierroz-juego-' + A.code);
  peer.reconnect = () => {}; ver(true); peer.soltar(); // en WhatsApp: su línea se cortó y congelado no puede volver
  const e = []; const p = net.joinRoom(A.code, { name: 'Beto', insistir: 3000, alEstado: (x) => e.push(x) });
  await espera(200); assert.deepEqual([...new Set(e)], ['buscando', 'ausente']);
  delete peer.reconnect; ver(false);
  const g = await p; assert.equal(g.players().length, 2); g.close(); A.close(); await espera(250);
});
await caso('insiste con tope: si nadie vuelve, lo dice', async () => {
  const t = Date.now(); assert.equal(await codigoDe(net.joinRoom('ABCDEFGH', { insistir: 200 })), 'sala-no-existe'); assert.ok(Date.now() - t >= 190);
});
await caso('tocó Volver: deja de buscar', async () => {
  let sigue = true; const p = codigoDe(net.joinRoom('ABCDEFGH', { insistir: 5000, sigue: () => sigue })); await espera(80); sigue = false;
  const t = Date.now(); assert.equal(await p, 'cancelado'); assert.ok(Date.now() - t < 500);
});
await caso('una sala llena o empezada no se insiste', async () => {
  const A = await net.createRoom({ max: 2 }), g = await net.joinRoom(A.code, {}); const t = Date.now();
  assert.equal(await codigoDe(net.joinRoom(A.code, { insistir: 5000 })), 'sala-llena'); assert.ok(Date.now() - t < 1000); g.close(); A.close(); await espera(250);
});
await caso('el anfitrión vuelve después de un rato fuera: abre otra línea; si estuvo poco, no', async () => {
  const A = await net.createRoom({}), id = 'com-encierroz-juego-' + A.code, peer = red.salas.get(id), l = []; A.on('red', (x) => l.push(x.ok));
  let n = 0; const d = peer.disconnect; peer.disconnect = function () { n++; return d.call(this); };
  ver(true); await espera(10); ver(false); await espera(80); assert.equal(n, 0, 'poco rato');
  ver(true); await espera(90); ver(false); await espera(120); assert.equal(n, 1, 'mucho rato'); assert.equal(red.salas.get(id), peer); assert.deepEqual(l, [false, true]);
  A.close(); await espera(250); ver(true); ver(false); assert.equal((oyentes.visibilitychange || []).length, 0, 'al cerrar no queda nada escuchando');
});
await caso('volver a abrir la misma sala con su código', async () => {
  const A = await net.createRoom({}), c = A.code; A.close(); await espera(250);
  const B = await net.createRoom({ code: c }); assert.equal(B.code, c); B.close(); await espera(250);
  const C = await net.createRoom({ code: 'corto' }); assert.equal(C.code.length, 8); C.close();
});
await caso('la bitácora no lleva códigos de sala', async () => { assert.ok(net.bitacora().length > 3); assert.ok(!/encierroz|ABCDEFGH/.test(JSON.stringify(net.bitacora()))); });

// ---------- veredicto de la prueba de conexión
const R = await import(new URL('../../www/js/red-prueba.js', import.meta.url).href).catch((e) => ({ error: e }));
await caso('clase de red y veredicto', async () => {
  assert.ok(!R.error, R.error);
  const s = (dir, puerto) => ({ tipo: 'srflx', proto: 'udp', dir, puerto });
  assert.equal(R.claseDeRed([]), 'bloqueada'); assert.equal(R.claseDeRed([s('190.1.1.1', 5000)]), 'abierta');
  assert.equal(R.claseDeRed([s('190.1.1.1', 5000), s('190.1.1.1', 5001)]), 'estricta'); assert.equal(R.claseDeRed([s('190.1.1.1', 5000), s('190.1.1.1', 5000)]), 'abierta');
  const r = { webrtc: true, servidor: true, red: 'estricta', relevo: false };
  assert.equal(R.veredicto(r), 'estricta'); assert.equal(R.veredicto({ ...r, relevo: true }), 'bien'); assert.equal(R.veredicto({ ...r, servidor: false }), 'servidor'); assert.equal(R.veredicto({ webrtc: false }), 'navegador');
});
console.log(fallos ? `\n${fallos} con fallos` : '\nTodo bien'); process.exit(fallos ? 1 : 0);
