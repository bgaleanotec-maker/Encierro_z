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
await A.cmd('bot', { on: true }); await B.cmd('bot', { on: true });
// esperar oleada 2 en ambos
let t0 = Date.now();
while (Date.now() - t0 < 40000) { a = await A.cmd('estado'); b = await B.cmd('estado'); if (a.oleada >= 2 && b.oleada >= 2) break; await espera(300); }
ok(a.oleada >= 2 && b.oleada >= 2, `el anfitrión inicia la oleada 2 cuando ambos limpian (A ${a.oleada}, B ${b.oleada}; bajas A ${a.bajas}, B ${b.bajas})`);
await espera(2500);
await B.cmd('png', { ruta: `/tmp/coop-juego-lienzo-${W}x${H}.png` });
// ayuda
await B.cmd('ayuda'); await espera(300);
a = await A.cmd('estado');
ok(/Ana necesita ayuda/.test(a.alerta), 'botón ¡Ayuda! muestra alerta al compañero: ' + a.alerta);
// B cae, A sigue (el bot de A se detiene un momento: con 5 bajas seguidas lo levantaría antes de poder mirar)
await A.cmd('bot', { on: false });
b = await B.cmd('rendirse');
ok(b.caido && b.estado === 'juego', 'invitado queda "caído" y mira');
await espera(400);
a = await A.cmd('estado');
ok(a.compEstado === 'Caído' && a.estado === 'juego', 'anfitrión ve al compañero caído y sigue');
// A sigue peleando -> B vuelve (con 5 bajas del equipo o al liberar la zona)
t0 = Date.now();
const ol = a.oleada;
await A.cmd('bot', { on: true });
while (Date.now() - t0 < 40000) { b = await B.cmd('estado'); if (!b.caido) break; await espera(50); }
ok(!b.caido && b.estado === 'juego' && b.hp >= 50, `el equipo lo levanta con ${b.hp} de vida`);
await B.cmd('bot', { on: true });
while (Date.now() - t0 < 60000) { b = await B.cmd('estado'); if (b.oleada > ol) break; await espera(300); }
ok(b.oleada > ol && b.estado === 'juego', `y juega la zona siguiente (oleada ${b.oleada})`);
// ambos caen -> fin
await A.cmd('bot', { on: false }); await B.cmd('bot', { on: false });
await B.cmd('rendirse'); await A.cmd('rendirse');
t0 = Date.now();
while (Date.now() - t0 < 10000) { a = await A.cmd('estado'); b = await B.cmd('estado'); if (a.estado === 'fin' && b.estado === 'fin') break; await espera(250); }
ok(a.estado === 'fin' && b.estado === 'fin', `fin cuando caen los dos ("${a.finTitulo}")`);
// desconexión: invitado vuelve a la sala, luego se cierra el invitado
await espera(1200);
ok([a, b].every((x) => x.errores.length === 0), 'sin errores en ninguna de las dos páginas ' + JSON.stringify([a.errores, b.errores]));
console.log(log.join('\n'));
await A.w.terminate(); await B.w.terminate();
process.exit(process.exitCode || 0);
