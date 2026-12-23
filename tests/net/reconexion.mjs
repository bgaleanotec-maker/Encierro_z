// Reconexión del invitado a la misma sala (www/js/net.js) y versiones distintas, con un PeerJS de mentira.
// Uso: node tests/net/reconexion.mjs
import assert from 'node:assert/strict';
import { red, instalarRed, cortar, PeerFalso } from './peer-falso.mjs';
instalarRed();
const net = await import(new URL('../../www/js/net.js', import.meta.url).href);
// mismos tiempos del juego divididos por 20
Object.assign(net._tiempos, { silencio: 1000, aviso: 200, latido: 100, paso: 50, reintento: 300, gracia: 450, intento: 350, pausa: 35 });

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
async function hasta(f, ms, que) { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) throw new Error('no pasó: ' + que); await espera(10); } }
function oir(s) {
  const l = [];
  for (const e of ['peer-join', 'peer-leave', 'message', 'error', 'host-left', 'host-silent', 'host-back', 'peer-back']) s.on(e, (d, from) => l.push({ e, d: d instanceof Error ? d.code : d, from }));
  l.de = (e) => l.filter((x) => x.e === e);
  l.juego = () => l.filter((x) => x.e === 'message').map((x) => x.d.n);
  return l;
}
async function sala(n, max) {
  const A = await net.createRoom({ name: 'Ana', max });
  const G = [];
  for (let i = 0; i < n; i++) G.push(await net.joinRoom(A.code, { name: 'G' + (i + 1) }));
  return { A, G, la: oir(A), lg: G.map(oir) };
}
// Invitado escrito a mano: habla el protocolo directo (para versiones viejas y saludos raros).
async function crudo(code) {
  const p = new PeerFalso({}); const l = [];
  await new Promise((r) => p.on('open', r));
  const c = p.connect('co-cumpliasoft-encierroz-' + code);
  c.on('data', (x) => l.push(JSON.parse(x))); c.on('close', () => l.push({ t: 'CERRADO' }));
  await new Promise((r) => c.on('open', r));
  return { p, c, l, put: (m) => c.send(typeof m === 'string' ? m : JSON.stringify(m)) };
}
// Mientras corre fn, nadie logra abrir un canal nuevo (como si el invitado ya no existiera).
class Nada { on() {} close() {} }
async function sinVolver(fn) {
  const con = PeerFalso.prototype.connect; PeerFalso.prototype.connect = () => new Nada();
  try { await fn(); } finally { PeerFalso.prototype.connect = con; }
}
const rango = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
let fallos = 0;
async function caso(nombre, fn) {
  try { await fn(); console.log('  ✓ ' + nombre); } catch (e) { fallos++; console.log('  ✗ ' + nombre + '\n    ' + (e.stack || e).split('\n').slice(0, 4).join('\n    ')); }
}
process.on('unhandledRejection', (e) => { fallos++; console.log('  ✗ promesa sin atender', e); });

await caso('corte total (wifi a datos) con la partida empezada: vuelve con el mismo id, sin perder ni repetir mensajes', async () => {
  const { A, G: [g, h], la, lg: [lg, lh] } = await sala(2);
  A.setLocked(true);
  const id = g.myId;
  A.send({ t: 'k', n: 1 }); g.send({ t: 'k', n: 1 }); await espera(40);
  cortar(); // nadie se entera: solo hay silencio
  for (const n of rango(2, 6)) { A.send({ t: 'k', n }); g.send({ t: 'k', n }); g.send({ t: 'ps', n: 100 + n }); A.send({ t: 'ps', n: 100 + n }); await espera(10); }
  await hasta(() => lg.de('host-silent').length, 500, 'aviso de reconexión');
  await hasta(() => lg.de('host-back').length && lh.de('host-back').length, 1500, 'los dos vuelven');
  A.send({ t: 'k', n: 7 }); g.send({ t: 'k', n: 7 });
  await espera(80);
  assert.deepEqual(lg.juego().filter((n) => n < 100), rango(1, 7).flatMap((n) => [n, n]).filter((x, i) => i % 2 === 0));
  assert.deepEqual(la.juego().filter((n) => n < 100), rango(1, 7));
  assert.ok(!la.juego().some((n) => n > 100) && !lg.juego().some((n) => n > 100), 'las posiciones viejas no se reenvían');
  assert.deepEqual(lh.de('message').filter((x) => x.from === id).map((x) => x.d.n), rango(1, 7), 'el otro invitado también recibe todo');
  assert.equal(g.myId, id); assert.equal(la.de('peer-leave').length, 0); assert.equal(la.de('peer-join').length, 2);
  assert.equal(lg.de('host-left').length, 0); assert.equal(A.players().length, 3);
  A.close(); await espera(300);
  assert.equal(lg.de('host-left').length, 1); assert.equal(lh.de('host-left').length, 1);
});
await caso('varios cortes seguidos, uno en pleno regreso', async () => {
  const { A, G: [g], la, lg: [lg] } = await sala(1);
  let n = 0;
  const reloj = setInterval(() => { n++; A.send({ t: 'k', n }); g.send({ t: 'k', n }); }, 8);
  for (const ms of [350, 330, 340, 500]) { await espera(ms); cortar(30); }
  await espera(700); clearInterval(reloj); await espera(150);
  assert.deepEqual(lg.juego(), rango(1, n)); assert.deepEqual(la.juego(), rango(1, n));
  assert.equal(la.de('peer-leave').length, 0); assert.equal(lg.de('host-left').length, 0);
  A.close(); await espera(260);
});
await caso('40 cortes al azar con tres invitados hablando a la vez: cada mensaje llega una vez y en orden', async () => {
  const { A, G, la, lg } = await sala(3);
  A.setLocked(true);
  let x = 7; const azar = (k) => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x % k; };
  let n = 0;
  const reloj = setInterval(() => { n++; A.send({ t: 'k', n }); for (const g of G) g.send({ t: 'k', n }); }, 5);
  for (let i = 0; i < 40; i++) { await espera(20 + azar(90)); cortar(azar(3) ? azar(25) : undefined); }
  await espera(900); clearInterval(reloj); await espera(400);
  for (const [i, l] of [la, ...lg].entries()) {
    const de = {}; for (const m of l.de('message')) (de[m.from] = de[m.from] || []).push(m.d.n);
    assert.equal(Object.keys(de).length, 3, 'remitentes en ' + i);
    for (const k in de) assert.deepEqual(de[k], rango(1, n), `de ${k} a ${i}`);
    assert.equal(l.de('peer-leave').length, 0); assert.equal(l.de('host-left').length, 0);
  }
  A.close(); await espera(260);
});
await caso('canal cerrado con aviso de WebRTC: reintenta de inmediato', async () => {
  const { A, G: [g], la, lg: [lg] } = await sala(1);
  cortar(0); const t = Date.now();
  await hasta(() => lg.de('host-back').length, 400, 'vuelve'); assert.ok(Date.now() - t < 300);
  g.send({ t: 'k', n: 1 }); await espera(40); assert.deepEqual(la.juego(), [1]);
  A.close(); await espera(260);
});
await caso('el invitado cerró la pestaña sin despedirse: sale solo de la sala tras la gracia, una vez', async () => {
  const { A, G: [g, h], la, lg } = await sala(2);
  void h;
  const mio = [...red.canales].filter((c) => c.provider.id.startsWith('inv-'))[0];
  await sinVolver(async () => {
    const t = Date.now(); mio.close();
    await hasta(() => la.de('peer-leave').length, 900, 'peer-leave');
    assert.ok(Date.now() - t >= 400 && Date.now() - t < 700, 'tardó ' + (Date.now() - t));
    await espera(40);
    assert.equal(la.de('peer-leave').length, 1); assert.equal(A.players().length, 2);
    assert.equal(lg[1].de('peer-leave').length, 1);
  });
  void g;
  A.close(); await espera(500);
});
await caso('el anfitrión desaparece: el invitado avisa el corte y termina a los 20 s (o antes), nunca se queda colgado', async () => {
  const { A, lg: [lg] } = await sala(1);
  const canal = [...red.canales][0]; void canal; void A;
  red.servidor = false; for (const p of [...red.salas.values()]) red.salas.delete(p.id);
  const t = Date.now(); cortar();
  await hasta(() => lg.de('host-left').length, 1500, 'host-left');
  const ms = Date.now() - t; assert.ok(ms > 850 && ms < 1300, 'tardó ' + ms);
  assert.equal(lg.de('host-silent').length, 1);
  red.servidor = true; await espera(400);
  assert.equal(lg.de('host-left').length, 1);
  A.close(); await espera(260);
});
await caso('despedida normal: sale al instante, sin gracia', async () => {
  const { A, G: [g], la } = await sala(1);
  const t = Date.now(); g.close(); await hasta(() => la.de('peer-leave').length, 100, 'peer-leave'); assert.ok(Date.now() - t < 80);
  A.close(); await espera(260);
});
await caso('volver tarde (ya lo sacaron): la partida termina para él, no entra a medias', async () => {
  const { A, G: [g], lg: [lg], la } = await sala(1);
  void g; net._tiempos.gracia = 40; net._tiempos.pausa = 200;
  const con = PeerFalso.prototype.connect; let demora = true;
  PeerFalso.prototype.connect = function (id) { if (demora) { demora = false; return con.call(this, 'nadie'); } return con.call(this, id); };
  cortar(0); await hasta(() => la.de('peer-leave').length, 400, 'sale');
  await hasta(() => lg.de('host-left').length, 1200, 'host-left');
  PeerFalso.prototype.connect = con; Object.assign(net._tiempos, { gracia: 450, pausa: 35 });
  A.close(); await espera(260);
});
await caso('con la llave de otro o inventada no se entra a una partida empezada', async () => {
  const { A, G: [g], la } = await sala(1);
  A.setLocked(true); void g;
  for (const m of [{ t: 'h', re: 1, n: 0, tk: 'f'.repeat(32) }, { t: 'h', re: 1, n: 0 }, { t: 'h', re: 1, n: 0, tk: ['x'] }, { t: 'h', re: 1, tk: '__proto__', n: 'a' }, { t: 'h', name: 'x' }]) {
    const c = await crudo(A.code); c.put(m); await espera(40);
    assert.equal(c.l[0].t, 'lock', JSON.stringify(m)); c.p.destroy();
  }
  assert.equal(la.de('peer-join').length, 1); assert.equal(A.players().length, 2);
  A.close(); await espera(260);
});
await caso('la llave nunca viaja a los demás jugadores', async () => {
  const { A, G } = await sala(2);
  const tks = [...red.canales].flatMap((c) => c.enviados).map((x) => JSON.parse(x)).filter((m) => m.tk).map((m) => m.tk);
  assert.equal(new Set(tks).size, 2);
  const delAnfitrion = [...red.canales].filter((c) => !c.provider.id.startsWith('inv-')).flatMap((c) => c.enviados).join('');
  for (const k of tks) assert.ok(!delAnfitrion.includes(k));
  void G; A.close(); await espera(260);
});
await caso('sala de espera llena: el puesto de quien se cortó es para quien llega', async () => {
  const { A, G: [g], la } = await sala(1, 2); void g;
  await sinVolver(async () => { cortar(0); await espera(40); });
  const h = await net.joinRoom(A.code, { name: 'Nuevo' });
  assert.equal(A.players().map((p) => p.name).join(), 'Ana,Nuevo'); assert.equal(la.de('peer-leave').length, 1);
  void h; A.close(); await espera(500);
});
// ------------------------------------------------------------ versiones
await caso('invitado anterior (sin número ni llave): entra, y un corte lo saca al instante como antes', async () => {
  const A = await net.createRoom({ name: 'Ana' }); const la = oir(A);
  const c = await crudo(A.code); c.put({ t: 'h', name: 'Vieja' }); await espera(40);
  assert.equal(c.l[0].t, 'w'); assert.equal(c.l[0].r, 0); assert.equal(A.players().length, 2);
  c.put({ t: 'd', d: { t: 'k', n: 1 } }); await espera(120); assert.deepEqual(la.juego(), [1]);
  assert.ok(!c.l.some((m) => m.t === 'a'));
  c.c.close(); await espera(30); assert.equal(la.de('peer-leave').length, 1);
  A.close(); await espera(260);
});
await caso('anfitrión anterior (bienvenida sin número): el invitado entra', async () => {
  const p = new PeerFalso('co-cumpliasoft-encierroz-VIEJA'); await new Promise((r) => p.on('open', r));
  p.on('connection', (c) => c.on('data', (x) => { if (JSON.parse(x).t === 'h') c.send(JSON.stringify({ t: 'w', id: 'j1', name: 'Ana', max: 8, roster: [{ id: 'host', name: 'Ana', isHost: true }] })); }));
  const s = await net.joinRoom('vieja', { name: 'B' }); assert.equal(s.myId, 'j1'); const l = oir(s);
  cortar(0); await hasta(() => l.de('host-left').length, 100, 'sin reconexión, termina de una vez');
  p.destroy(); await espera(50);
});
await caso('versión distinta: mensaje claro según quién esté atrasado', async () => {
  const A = await net.createRoom({ name: 'Ana' }); const la = oir(A);
  const c = await crudo(A.code); c.put({ t: 'h', name: 'Nueva', v: net.PROTOCOLO + 1 }); await espera(40);
  assert.deepEqual(c.l[0], { t: 'ver', v: net.PROTOCOLO }); assert.deepEqual(la.de('error').map((x) => x.d), ['version-anfitrion']); assert.equal(A.players().length, 1);
  A.close(); await espera(260);
  for (const [resp, code] of [[{ t: 'ver', v: net.PROTOCOLO + 1 }, 'version-vieja'], [{ t: 'ver', v: 0 }, 'version-sala'], [{ t: 'w', id: 'j1', name: 'A', v: net.PROTOCOLO + 1 }, 'version-vieja']]) {
    const p = new PeerFalso('co-cumpliasoft-encierroz-OTRAV'); await new Promise((r) => p.on('open', r));
    p.on('connection', (k) => k.on('data', () => k.send(JSON.stringify(resp))));
    await assert.rejects(net.joinRoom('OTRAV', { name: 'B' }), (e) => e.code === code && /distintas/.test(e.message));
    p.destroy(); await espera(20);
  }
});
await caso('servidor de salas caído con la partida andando: la sala sigue y avisa una sola vez', async () => {
  const { A, G: [g], la } = await sala(1);
  const p = red.salas.get('co-cumpliasoft-encierroz-' + A.code);
  red.servidor = false; p.emit('error', { type: 'network' }); p.soltar();
  await espera(2300); p.emit('error', { type: 'network' });
  g.send({ t: 'k', n: 1 }); await espera(40);
  assert.deepEqual(la.juego(), [1]); assert.deepEqual(la.de('error').map((x) => x.d), ['sin-servidor']);
  red.servidor = true; A.close(); await espera(260);
});

await caso('recarga la página en plena partida: con el puesto guardado vuelve con su mismo id y una sesión limpia', async () => {
  const { A, G: [g, h], la, lg: [, lh] } = await sala(2);
  A.setLocked(true); A.guardarPuesto(600);
  const id = g.myId, tk = g.llave;
  for (const n of rango(1, 5)) { A.send({ t: 'k', n }); g.send({ t: 'k', n }); }
  await espera(40); g.close(true); await espera(200);
  assert.equal(la.de('peer-leave').length, 0, 'no se le da por ido');
  A.send({ t: 'k', n: 6 }); // mientras no está
  const g2 = await net.joinRoom(A.code, { name: 'G1', vuelta: tk }), l2 = oir(g2);
  assert.equal(g2.myId, id); assert.equal(g2.volvio, true);
  assert.deepEqual(la.de('peer-back').map((x) => x.d.id), [id]);
  assert.deepEqual(g2.players().map((p) => p.id).sort(), A.players().map((p) => p.id).sort());
  A.send({ t: 'k', n: 7 }); g2.send({ t: 'k', n: 8 }); h.send({ t: 'k', n: 9 }); await espera(60);
  assert.deepEqual(l2.juego(), [7, 9], 'recibe desde que volvió');
  assert.deepEqual(la.juego(), [1, 2, 3, 4, 5, 8, 9]); assert.ok(lh.juego().includes(8));
  assert.equal(lh.de('peer-leave').length + lh.de('peer-join').filter((x) => x.d.id === id).length, 1, 'el otro invitado no lo ve salir ni entrar');
  // y un corte normal después de volver también se recupera
  cortar(); g2.send({ t: 'k', n: 10 }); await hasta(() => l2.de('host-back').length, 1500, 'vuelve del corte');
  await espera(60); assert.ok(la.juego().includes(10));
  // sale con el botón: de una vez. Y si no vuelve a tiempo, sale
  g2.close(); await espera(60); assert.equal(la.de('peer-leave').length, 1);
  h.close(true); await espera(350); assert.equal(la.de('peer-leave').length, 1); await espera(400); assert.equal(la.de('peer-leave').length, 2);
  await assert.rejects(net.joinRoom(A.code, { name: 'G1', vuelta: tk }), (e) => e.code === 'partida-empezada');
  A.close(); await espera(260);
});
await caso('canal atascado: las posiciones no se encolan, lo demás llega completo y en orden', async () => {
  const { A, G: [g], la } = await sala(1);
  const dc = [...red.canales].filter((c) => c.peer && c.provider.id.startsWith('inv-')).pop();
  dc.dataChannel = { bufferedAmount: 50000 };
  for (const n of rango(1, 5)) { g.send({ t: 'ps', n: 100 + n }); g.send({ t: 'k', n }); }
  g.send({ c: 1, t: 'ps', n: 6 }); // cayó o reapareció: esa no se salta
  await espera(40); assert.deepEqual(la.juego(), rango(1, 6));
  dc.dataChannel.bufferedAmount = 0; g.send({ t: 'ps', n: 200 }); await espera(40); assert.deepEqual(la.juego(), [...rango(1, 6), 200]);
  cortar(); g.send({ t: 'k', n: 7 }); await espera(700); assert.deepEqual(la.juego(), [...rango(1, 6), 200, 7], 'y la cuenta para reconectar sigue bien');
  A.close(); await espera(260);
});

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
