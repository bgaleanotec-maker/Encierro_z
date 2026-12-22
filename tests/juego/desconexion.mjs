import { Worker } from 'node:worker_threads';
const log = [];
const ok = (c, m) => { log.push((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
function lanzar(url, W, H) {
  const w = new Worker(new URL('./coop-worker.mjs', import.meta.url), { workerData: { url, W, H }, resourceLimits: { maxOldGenerationSizeMb: 768 } });
  let n = 0; const pend = new Map();
  const listo = new Promise((r) => w.on('message', (m) => { if (m.listo) r(); else { pend.get(m.id)(m.r); pend.delete(m.id); } }));
  w.on('error', (e) => { console.error('WORKER', e); process.exitCode = 1; });
  return { listo, cmd: (cmd, extra) => new Promise((r) => { const id = ++n; pend.set(id, r); w.postMessage(Object.assign({ cmd, id }, extra)); }), w };
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const W = +(process.env.W || 1920), H = +(process.env.H || 1080);
const A = lanzar('http://localhost:8080/?net=local', W, H);
await A.listo;
let a = await A.cmd('crear', { nombre: 'Brian' });
ok(a.pantallaSala && a.salaCodigo.length >= 4, `anfitrión crea sala ${a.salaCodigo}`);
ok(a.empezarDeshabilitado, '"Empezar" deshabilitado hasta que entre alguien');
await A.cmd('png', { ruta: `/tmp/sala-lienzo-${W}x${H}.png` });
const B = lanzar(`http://localhost:8080/?sala=${a.salaCodigo}&net=local`, W, H);
await B.listo;
let b = await B.cmd('estado');
ok(b.pantallaNombre && b.nombreTitulo === 'Te invitaron a jugar', 'enlace ?sala= abre "Te invitaron a jugar"');
b = await B.cmd('unirse', { nombre: 'Ana' });
ok(b.pantallaSala && !b.nombreError, 'invitado entra a la sala ' + (b.nombreError || ''));
await espera(300);
a = await A.cmd('estado');
ok(!a.empezarDeshabilitado, `anfitrión ve al compañero: ${a.salaEstado.replace(/<[^>]+>/g, '')}`);
await A.cmd('empezar');
await espera(400);
a = await A.cmd('estado'); b = await B.cmd('estado');
ok(a.estado === 'juego' && b.estado === 'juego' && a.oleada === 1 && b.oleada === 1, 'ambos empiezan la oleada 1');
await espera(800);
a = await A.cmd('estado');
ok(a.compVisible && a.compNombre === 'Ana', `tarjeta del compañero: ${a.compNombre} · ${a.compEstado} · ${a.equipo}`);
await A.cmd('bot', { on: true });
await espera(1500);
await B.w.terminate();
let t1 = Date.now();
while (Date.now() - t1 < 30000) { a = await A.cmd('estado'); if (!a.coop) break; await espera(300); } // 20 s de margen (net.js SILENCIO_MS)
ok(!a.coop && a.estado === 'juego', `desconexión: sigue solo (${((Date.now() - t1) / 1000).toFixed(1)} s) · aviso: "${a.aviso}"`);
t1 = Date.now(); const o = a.oleada;
while (Date.now() - t1 < 40000) { a = await A.cmd('estado'); if (a.oleada > o) break; await espera(300); }
ok(a.oleada > o, `después de la desconexión las oleadas siguen solas (oleada ${a.oleada})`);
ok(a.errores.length === 0, 'sin errores');
console.log(log.join('\n'));
await A.w.terminate();
process.exit(process.exitCode || 0);
