// El puente (servidor-salas/) con www/js/net.js y sin camino directo: salas de 2 y de 8 en el motor de Cloudflare, en esta máquina.
// Mide cuántos envíos recibe el servidor, que es lo que Cloudflare cuenta. Necesita: npm i miniflare@4 en otra carpeta.
//   HERRAMIENTAS=/esa/carpeta node tests/net/puente.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { red, instalarRed } from './peer-falso.mjs';
const req = createRequire(join(resolve(process.env.HERRAMIENTAS || '.'), 'x.js'));
const { Miniflare } = await import(pathToFileURL(req.resolve('miniflare')).href);
const mf = new Miniflare({ modules: true, script: readFileSync(new URL('../../servidor-salas/src/index.js', import.meta.url), 'utf8'), compatibilityDate: '2026-06-01', durableObjects: { SALAS: { className: 'Salas', useSQLite: true }, PUENTES: { className: 'Puentes', useSQLite: true } } });
const url = String(await mf.ready).replace(/\/$/, '');
instalarRed(); red.servidor = false; // sin servidor de PeerJS ni camino directo: todo tiene que salir por el puente
const { CONFIG } = await import(new URL('../../www/js/config.js', import.meta.url).href); CONFIG.servidor = url;
let envios = 0, bytes = 0; const S = WebSocket.prototype.send; WebSocket.prototype.send = function (x) { envios++; bytes += x.length; return S.call(this, x); };
const net = await import(new URL('../../www/js/net.js', import.meta.url).href);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let fallos = 0;
async function caso(nombre, fn) { try { const x = await fn(); console.log('  ✓ ' + nombre + (x ? ': ' + x : '')); } catch (e) { fallos++; console.log('  ✗ ' + nombre + '\n    ' + (e.stack || e).split('\n').slice(0, 4).join('\n    ')); } }
async function sala(n) { const A = await net.createRoom({ name: 'Ana' }), G = []; for (let i = 1; i < n; i++) G.push(await net.joinRoom(A.code, { name: 'G' + i })); return [A, ...G]; }
// Una persona jugando: 8 poses por segundo y, disparando sin parar, 3 impactos con su respuesta.
const pose = () => ({ t: 'ps', x: +(Math.random() * 9).toFixed(2), z: +(Math.random() * 9).toFixed(2), a: +(Math.random() * 3).toFixed(2), p: 0.1, hp: 100, v: 1, i: 0, s: 3 });
async function jugar(P, s) {
  const rec = P.map(() => 0), orden = P.map(() => new Map()); let mal = 0, k = 0;
  P.forEach((p, i) => p.on('message', (m, de) => { rec[i]++; if (m.n) { const o = orden[i]; if (m.n !== (o.get(de) || 0) + 1) mal++; o.set(de, m.n); } }));
  const e0 = envios, b0 = bytes, relojes = P.map((p, i) => { let n = 0; return [setInterval(() => p.send(pose()), 125), setInterval(() => { n++; p.send({ t: 'k', n }); }, 333), setInterval(() => { const o = P[(i + 1) % P.length]; p.sendTo(o.myId, { t: 'hit', d: 27, h: 0, z: 'cuerpo', w: 'pistola' }); }, 333)]; });
  await espera(s * 1000); relojes.flat().forEach(clearInterval); await espera(300);
  return { porS: (envios - e0) / s, kB: (bytes - b0) / s / 1024, rec, mal };
}
const LIM = 100000, MIN = 5;
const cuenta = (porS) => Math.floor(LIM / (porS * 60 * MIN / 20));
await caso('sala de 2: entra por el puente, sin perder ni desordenar nada', async () => {
  const P = await sala(2); assert.equal(P[1].via('host'), 'puente'); assert.equal(P[0].via('j1'), 'puente');
  const r = await jugar(P, 10); assert.equal(r.mal, 0); P.reverse().forEach((p) => p.close()); await espera(400);
  return `${r.porS.toFixed(0)} envíos/s, ${r.kB.toFixed(1)} kB/s → ${cuenta(r.porS)} partidas de ${MIN} min al día gratis`;
});
await caso('sala de 8', async () => {
  const P = await sala(8); assert.equal(P[7].players().length, 8);
  const r = await jugar(P, 10); assert.equal(r.mal, 0); P.reverse().forEach((p) => p.close()); await espera(400);
  return `${r.porS.toFixed(0)} envíos/s, ${r.kB.toFixed(1)} kB/s → ${cuenta(r.porS)} partidas de ${MIN} min al día gratis`;
});
await caso('demora de ida y vuelta añadida por juntar mensajes', async () => {
  const [A, G] = await sala(2); const l = []; A.on('message', (m) => { if (m.t === 'eco') A.send(m); }); let r; G.on('message', (m) => { if (m.t === 'eco') r(Date.now() - m.h); });
  for (let i = 0; i < 20; i++) { await espera(60); l.push(await new Promise((x) => { r = x; G.send({ t: 'eco', h: Date.now() }); })); }
  G.close(); A.close(); await espera(300); l.sort((a, b) => a - b); assert.ok(l[10] < 120); return `${l[10]} ms la mitad de las veces, máximo ${l[19]} ms`;
});
await caso('un amigo se va: sale de la lista; el anfitrión cierra: todos salen; la sala ya no existe', async () => {
  const [A, G, H] = await sala(3); const sal = []; A.on('peer-leave', (p) => sal.push(p.name)); let fuera = 0; H.on('host-left', () => fuera++);
  G.close(); await espera(500); assert.deepEqual(sal, ['G1']); A.close(); await espera(700); assert.equal(fuera, 1);
  assert.equal(await net.joinRoom(A.code, {}).then(() => 'entró', (e) => e.code), 'sala-no-existe');
});
await caso('nadie más puede quedarse con el código de una sala abierta, ni entrar con datos raros', async () => {
  const A = await net.createRoom({}); const sala = 'com-encierroz-juego-' + A.code;
  const abre = (q) => new Promise((r) => { const w = new WebSocket(url.replace('http', 'ws') + '/puente?sala=' + sala + q); w.onclose = (e) => r(e.code); w.onmessage = () => { r('entró'); w.close(); }; });
  assert.equal(await abre('&rol=a&llave=' + '0'.repeat(32)), 4409); assert.equal(await abre('&rol=i&id=a|b'), 1008); assert.equal(await abre('&rol=x'), 1008);
  const g = await net.joinRoom(A.code, {}); g.close(); A.close(); await espera(300);
});
await caso('la prueba de conexión reconoce el puente', async () => { assert.deepEqual(await net.probarPuente(), { hay: true, ok: true }); CONFIG.servidor = ''; assert.deepEqual(await net.probarPuente(), { hay: false, ok: false }); });
await mf.dispose(); console.log(fallos ? `\n${fallos} con fallos` : '\nTodo bien'); process.exit(fallos ? 1 : 0);
