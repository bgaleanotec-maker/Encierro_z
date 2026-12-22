// Mensajes de un invitado con el navegador modificado contra www/js/net.js (con un PeerJS de mentira): tipos raros,
// textos enormes, ids falsos, __proto__, inundación y saludos que ocupan la sala. Uso: node tests/net/mensajes.mjs
import assert from 'node:assert/strict';
import { red, instalarRed, PeerFalso } from './peer-falso.mjs';
instalarRed();
const net = await import(new URL('../../www/js/net.js', import.meta.url).href);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let fallos = 0;
async function caso(nombre, fn) { try { await fn(); console.log('  ✓ ' + nombre); } catch (e) { fallos++; console.log('  ✗ ' + nombre + '\n    ' + (e.stack || e).split('\n').slice(0, 5).join('\n    ')); } }
process.on('unhandledRejection', (e) => { fallos++; console.log('  ✗ promesa sin atender', e); });
process.on('uncaughtException', (e) => { fallos++; console.log('  ✗ error sin atender', e); });
async function crudo(code, saluda = true) {
  const p = new PeerFalso({}); const l = [];
  await new Promise((r) => p.on('open', r));
  const c = p.connect('co-cumpliasoft-encierroz-' + code);
  c.on('data', (x) => l.push(JSON.parse(x))); c.on('close', () => l.push({ t: 'CERRADO' }));
  await new Promise((r) => c.on('open', r));
  const put = (m) => c.send(typeof m === 'string' || m instanceof ArrayBuffer ? m : JSON.stringify(m));
  if (saluda) { put({ t: 'h', name: 'Malo', v: 1 }); await espera(30); }
  return { p, c, l, put };
}
const A = await net.createRoom({ name: 'Ana', max: 4 });
const msg = [], sale = []; A.on('message', (m, from) => msg.push([m, from])); A.on('peer-leave', (p) => sale.push(p.name)); A.on('error', () => {});
const B = await net.joinRoom(A.code, { name: 'Beto' });
const mb = []; B.on('message', (m, from) => mb.push([m, from]));
const M = await crudo(A.code);

await caso('basura (no JSON, números, listas, null, binario, objetos con t raro) no rompe nada ni se reparte', async () => {
  for (const x of ['{', 'null', '5', '[]', '"d"', '{}', '{"t":5}', '{"t":{"a":1}}', '{"t":"toString"}', '{"t":"__proto__"}', '{"t":"x","k":-5}', '{"t":"a","n":"x"}', '{"t":"a","n":1e999}', '', new ArrayBuffer(8)]) M.put(x);
  M.c.send({ t: 'd', d: { t: 'objeto' } }); // PeerJS puede entregar objetos si el otro lado elige otro formato
  await espera(40);
  assert.equal(msg.length, 0); assert.equal(mb.length, 0); assert.equal(A.players().length, 3);
});
await caso('no puede hacerse pasar por el anfitrión ni por otro: el remitente lo pone el anfitrión', async () => {
  M.put({ t: 'd', f: 'host', id: 'host', d: { t: 'end' } }); M.put({ t: 'j', id: 'j9', name: 'Fantasma' }); M.put({ t: 'l', id: 'j1' }); M.put({ t: 'w', id: 'host' });
  await espera(40);
  assert.deepEqual(msg.pop(), [{ t: 'end' }, 'j2']); assert.deepEqual(mb.pop(), [{ t: 'end' }, 'j2']);
  assert.deepEqual(B.players().map((p) => p.name).sort(), ['Ana', 'Beto', 'Malo']);
});
await caso('destinos falsos (__proto__, constructor, números, objetos) no llegan a nadie', async () => {
  msg.length = mb.length = 0;
  for (const to of ['__proto__', 'constructor', 'j99', 7, {}, [], true, 'j2']) M.put({ t: 'd', to, d: { t: 'z' } });
  await espera(40); assert.equal(msg.length + mb.length, 0);
  M.put('{"t":"d","d":{"t":"z","__proto__":{"malo":1},"constructor":{"prototype":{"malo":1}}}}'); await espera(40);
  assert.equal({}.malo, undefined); assert.equal(msg.length, 1);
});
await caso('un texto enorme se descarta antes de leerlo; el siguiente mensaje normal pasa', async () => {
  msg.length = mb.length = 0;
  M.put({ t: 'd', d: { t: 'z', x: 'a'.repeat(500000) } }); M.put({ t: 'd', d: { t: 'ok' } });
  await espera(60); assert.deepEqual(msg.map((x) => x[0].t), ['ok']); assert.deepEqual(mb.map((x) => x[0].t), ['ok']);
});
await caso('saludo doble: no duplica jugadores', async () => { M.put({ t: 'h', name: 'Otro', v: 1 }); await espera(30); assert.equal(A.players().length, 3); });
await caso('inundación: a los demás les llega una cantidad limitada y el que insiste sale de la sala', async () => {
  msg.length = mb.length = 0;
  for (let i = 0; i < 1500; i++) M.put({ t: 'd', d: { t: 'ps' } });
  await espera(150); assert.ok(mb.length <= 450 && mb.length >= 300, 'pasaron ' + mb.length); assert.equal(sale.length, 0);
  for (let i = 0; i < 4000; i++) M.put({ t: 'd', d: { t: 'ps' } });
  await espera(200); assert.deepEqual(sale, ['Malo']); assert.equal(A.players().length, 2);
  B.send({ t: 'sigo' }); await espera(40); assert.equal(msg.at(-1)[0].t, 'sigo');
});
await caso('conexiones que no saludan no ocupan puestos', async () => {
  const mudos = []; for (let i = 0; i < 8; i++) mudos.push(await crudo(A.code, false));
  const C = await net.joinRoom(A.code, { name: 'Caro' }), D = await net.joinRoom(A.code, { name: 'Dani' });
  await assert.rejects(net.joinRoom(A.code, { name: 'Eva' }), { code: 'sala-llena' });
  C.close(); D.close(); for (const m of mudos) m.p.destroy(); await espera(260);
});
await caso('nombres: sin caracteres de más, texto aunque manden otra cosa', async () => {
  const x = await crudo(A.code, false); x.put({ t: 'h', v: 1, name: { a: 1 } }); await espera(30);
  const y = await crudo(A.code, false); y.put({ t: 'h', v: 1, name: 'n'.repeat(5000) }); await espera(30);
  assert.ok(A.players().every((p) => typeof p.name === 'string' && p.name.length <= 24));
  x.p.destroy(); y.p.destroy(); await espera(50); assert.equal(A.players().length, 2);
});
A.close(); await espera(260); void red;
console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
