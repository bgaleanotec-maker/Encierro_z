// Prueba de los modos multijugador con 4 páginas aisladas (hilos) sobre ?net=local (BroadcastChannel):
// sala de espera, inicio, bajas y avance de zonas, caída y regreso, impacto y baja entre jugadores,
// fuego amigo, mixto, desconexión de un invitado y salida del anfitrión. Guarda capturas en docs/capturas/modo-*.png.
// Uso: node tests/juego/modos.mjs [zonas|todos|equipos]
import { Worker } from 'node:worker_threads';
import { mkdirSync } from 'node:fs';

const OUT = process.env.OUT ? process.env.OUT.replace(/\/?$/, '/') : new URL('../../docs/capturas/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const solo = process.argv[2] || '';
const log = [];
const ok = (c, m) => { const l = (c ? '  ✓ ' : '  ✗ ') + m; log.push(l); console.log(l); if (!c) process.exitCode = 1; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const W = 1280, H = 720;

function lanzar(url) {
  const w = new Worker(new URL('./modos-worker.mjs', import.meta.url), { workerData: { url, W, H }, resourceLimits: { maxOldGenerationSizeMb: 512 } });
  let n = 0; const pend = new Map();
  const listo = new Promise((r) => w.on('message', (m) => { if (m.listo) r(); else { const f = pend.get(m.id); pend.delete(m.id); if (f) f(m.r); } }));
  w.on('error', (e) => { console.error('WORKER', e); process.exitCode = 1; });
  w.on('exit', (c) => { if (c && !w.cerrando) console.error('WORKER salió', c); });
  const cmd = (c, extra) => new Promise((r) => { const id = ++n; pend.set(id, r); w.postMessage(Object.assign({ cmd: c, id }, extra)); });
  return { listo, cmd, w, vivo: true };
}
async function esperarQue(paginas, cond, ms) {
  const t0 = Date.now();
  let st = null;
  while (Date.now() - t0 < ms) {
    st = await Promise.all(paginas.map((p) => p.cmd('estado')));
    if (cond(st)) return st;
    await espera(250);
  }
  return st;
}
const NOMBRES = ['Brian', 'Ana', 'Caro', 'Dani'];

/** Crea una sala con 4 jugadores; devuelve las páginas [A (anfitrión), B, C, D]. */
async function sala(modo, mixto) {
  const A = lanzar('http://localhost:8080/?net=local');
  await A.listo;
  const a = await A.cmd('crear', { nombre: NOMBRES[0], modo, max: 4, mixto });
  ok(a.pantallaSala && a.salaCodigo.length >= 4 && a.modoSala === modo && a.maxSala === 4, `[${modo}] anfitrión crea sala ${a.salaCodigo} (modo ${a.modoSala}, máx. ${a.maxSala}${mixto ? ', mixto' : ''})`);
  ok(a.empezarDeshabilitado, `[${modo}] "Empezar" deshabilitado mientras está solo`);
  const P = [A];
  for (let i = 1; i < 4; i++) {
    const X = lanzar(`http://localhost:8080/?sala=${a.salaCodigo}&net=local`);
    await X.listo;
    const x = await X.cmd('unirse', { nombre: NOMBRES[i] });
    ok(x.pantallaSala && !x.nombreError, `[${modo}] ${NOMBRES[i]} entra por el enlace ?sala= ${x.nombreError || ''}`);
    P.push(X);
  }
  await P[1].cmd('listo');
  const st = await esperarQue(P, (s) => s.every((x) => x.sala && x.sala.jugadores.length === 4) && s[0].sala.listos >= 2 && s[3].modoSala === modo, 4000);
  ok(st.every((x) => x.sala && x.sala.jugadores.length === 4), `[${modo}] los 4 ven la lista completa: ${st[3].sala.jugadores.map((p) => p.nombre + (p.listo ? '✓' : '')).join(', ')}`);
  ok(st[3].modoSala === modo && st[3].mixtoSala === !!mixto, `[${modo}] los invitados ven el modo elegido (${st[3].modoSala}${st[3].mixtoSala ? ' + mixto' : ''})`);
  ok(!st[0].empezarDeshabilitado, `[${modo}] "Empezar" habilitado con gente en la sala`);
  return P;
}
async function cerrarTodo(P) { for (const p of P) { try { p.w.cerrando = true; await p.w.terminate(); } catch (e) { /* nada */ } } }
function sinErrores(st, modo) {
  const e = st.filter(Boolean).flatMap((x) => x.errores || []);
  ok(e.length === 0, `[${modo}] sin errores en las páginas ${e.length ? JSON.stringify(e.slice(0, 3)) : ''}`);
}

// ---------------------------------------------------------------- Liberar zonas
async function zonas() {
  const P = await sala('zonas');
  const [A, B, C, D] = P;
  await A.cmd('empezar');
  let st = await esperarQue(P, (s) => s.every((x) => x.estado === 'juego' && x.modo === 'zonas'), 4000);
  ok(st.every((x) => x.estado === 'juego' && x.modo === 'zonas'), '[zonas] los 4 empiezan "Liberar zonas"');
  ok(st.every((x) => x.zona.n === 1 && x.zona.q === st[0].zona.q && x.zona.q > 0), `[zonas] zona 1 con cupo de equipo ${st[0].zona.q} (4 jugadores) · HUD "${st[2].oleadaTexto}" / "${st[2].quedanTexto}"`);
  await espera(600);
  st = await Promise.all(P.map((p) => p.cmd('estado')));
  ok(/Brian/.test(st[0].tarjeta) && /Ana/.test(st[0].tarjeta) && /Caro/.test(st[0].tarjeta) && /Dani/.test(st[0].tarjeta), '[zonas] tarjeta de equipo con los 4 jugadores');
  for (const p of P) await p.cmd('bot', { on: true });
  st = await esperarQue(P, (s) => s.every((x) => x.zona.n >= 2), 45000);
  ok(st.every((x) => x.zona.n >= 2), `[zonas] el equipo libera la zona 1 y todos pasan a la 2 (bajas ${st.map((x) => x.bajas).join('+')}, HUD "${st[1].oleadaTexto}")`);
  await A.cmd('png', { ruta: OUT + 'modo-zonas.png' });
  // C cae; vuelve cuando el equipo suma 5 bajas
  const zc = st[2].zona.n;
  for (const p of P) await p.cmd('bot', { on: false }); // con 5 bajas seguidas la levantarían antes de poder mirar
  await C.cmd('rendirse');
  st = await esperarQue(P, (s) => s[2].caido && s[0].otros.find((o) => o.nombre === 'Caro').caido, 8000);
  ok(st[2].caido && st[2].estado === 'juego', '[zonas] Caro queda caída y sigue mirando');
  ok(st[0].otros.find((o) => o.nombre === 'Caro').caido, '[zonas] el anfitrión ve a Caro caída');
  for (const p of [A, B, D]) await p.cmd('bot', { on: true });
  st = await esperarQue(P, (s) => !s[2].caido, 30000);
  ok(!st[2].caido && st[2].hp > 0, `[zonas] Caro vuelve (vida ${st[2].hp}, zona ${st[2].zona.n}, antes ${zc}): ${st[2].aviso}`);
  // un invitado sale
  await D.cmd('salir'); D.vivo = false;
  st = await esperarQue([A, B, C], (s) => s.every((x) => x.otros.length === 2), 5000);
  ok(st.every((x) => x.otros.length === 2 && x.estado === 'juego' && x.coop), '[zonas] Dani sale: queda fuera de la lista y los demás siguen en equipo');
  // el anfitrión sale: la partida termina para todos
  await A.cmd('salir');
  st = await esperarQue([B, C], (s) => s.every((x) => x.estado === 'fin'), 6000);
  ok(st.every((x) => x.estado === 'fin' && /anfitrión salió/.test(x.finTitulo)), `[zonas] el anfitrión sale: fin para todos ("${st[0].finTitulo}")`);
  await espera(1200);
  st = await Promise.all([B, C].map((p) => p.cmd('estado')));
  ok(st.every((x) => x.pantallaFin), '[zonas] pantalla final con botón para volver');
  sinErrores(st, 'zonas');
  await cerrarTodo(P);
}

// ---------------------------------------------------------------- Todos contra todos
async function todos() {
  const P = await sala('todos');
  const [A, B, C, D] = P;
  await A.cmd('empezar');
  let st = await esperarQue(P, (s) => s.every((x) => x.estado === 'juego' && x.modo === 'versus' && x.otros.every((o) => o.conPos)), 5000);
  ok(st.every((x) => x.estado === 'juego' && x.modo === 'versus'), '[todos] los 4 empiezan "Todos contra todos"');
  ok(st.every((x) => x.otros.length === 3 && x.otros.every((o) => o.conPos)), '[todos] cada uno conoce la posición de los otros 3');
  const r = st.map((x) => Math.hypot(x.vs.yo.x, x.vs.yo.z));
  ok(r.every((d) => d > 8 && d < 12.5), `[todos] salen en un círculo de ~10 m (${r.map((d) => d.toFixed(1)).join(', ')})`);
  ok(st.every((x) => x.vivosZ === 0), '[todos] sin zombis (no es mixto)');
  // moverse de lado: los demás ven el cambio
  const antes = st[0].otros.find((o) => o.nombre === 'Ana');
  await B.cmd('mover', { dir: 1, ms: 700 });
  st = await esperarQue([A], (s) => { const o = s[0].otros.find((x) => x.nombre === 'Ana'); return Math.hypot(o.x - antes.x, o.z - antes.z) > 0.5; }, 3000);
  const desp = st[0].otros.find((o) => o.nombre === 'Ana');
  ok(Math.hypot(desp.x - antes.x, desp.z - antes.z) > 0.5, `[todos] Ana se mueve de lado y Brian la ve moverse (${antes.x},${antes.z} → ${desp.x},${desp.z})`);
  const esq = await B.cmd('esquivar', { dir: -1 });
  ok(esq.ok, '[todos] esquivar (paso rápido) disponible');
  await A.cmd('png', { ruta: OUT + 'modo-todos.png', mirar: st[0].otros.find((o) => o.nombre === 'Ana').id, desvio: 0.12 });
  // Brian dispara a Ana hasta eliminarla
  const idAna = st[0].otros.find((o) => o.nombre === 'Ana').id;
  await A.cmd('blanco', { objetivo: idAna });
  st = await esperarQue(P, (s) => s[1].vs.yo.muertes >= 1 && s.every((x) => x.myId === s[0].myId ? x.vs.yo.frags >= 1 : (x.otros.find((o) => o.id === s[0].myId) || {}).frags >= 1), 15000);
  await A.cmd('blanco', { objetivo: null });
  ok(st[1].vs.yo.muertes === 1, `[todos] los impactos de Brian bajan la vida de Ana hasta eliminarla (${st[0].tiros} tiros)`);
  ok(st.every((x, i) => i === 0 ? x.vs.yo.frags === 1 : x.otros.find((o) => o.nombre === 'Brian').frags === 1), '[todos] los 4 cuentan la baja de Brian');
  ok(st.every((x, i) => i === 1 ? true : x.otros.find((o) => o.nombre === 'Ana').muertes === 1), '[todos] los 4 cuentan la muerte de Ana');
  st = await esperarQue([B], (s) => s[0].vs.yo.vivo && s[0].hp === 100, 6000);
  ok(st[0].vs.yo.vivo && st[0].hp === 100 && !st[0].caido, '[todos] Ana reaparece a los 3 s con vida completa');
  // un invitado sale
  await D.cmd('salir'); D.vivo = false;
  st = await esperarQue([A, B, C], (s) => s.every((x) => x.otros.length === 2), 5000);
  ok(st.every((x) => x.otros.length === 2 && x.estado === 'juego'), '[todos] Dani sale y la partida sigue');
  // límite de bajas: el anfitrión decide el fin
  await A.cmd('limite', { n: 2 });
  await A.cmd('blanco', { objetivo: idAna });
  st = await esperarQue([A, B, C], (s) => s.every((x) => x.estado === 'fin'), 15000);
  await A.cmd('blanco', { objetivo: null });
  ok(st.every((x) => x.estado === 'fin' && x.vs.terminado && x.vs.razon === 'limite'), '[todos] al llegar al límite termina para todos');
  await espera(1100);
  st = await Promise.all([A, B, C].map((p) => p.cmd('estado')));
  ok(st[0].finTitulo === '¡Ganaste!' && st[1].finTitulo === 'Ganó Brian', `[todos] marcador final: "${st[0].finTitulo}" / "${st[1].finTitulo}" · ${st[1].vs.tabla.map((x) => `${x.nombre} ${x.frags}/${x.muertes}`).join(', ')}`);
  ok(st.every((x) => x.pantallaFin), '[todos] pantalla final en todos');
  sinErrores(st, 'todos');
  await cerrarTodo(P);
}

// ---------------------------------------------------------------- Equipos + mixto
async function equipos() {
  const P = await sala('equipos', true);
  const [A, B, C, D] = P;
  await A.cmd('empezar');
  let st = await esperarQue(P, (s) => s.every((x) => x.estado === 'juego' && x.modo === 'versus' && x.otros.every((o) => o.conPos)), 5000);
  ok(st.every((x) => x.estado === 'juego' && x.vs.modo === 'equipos'), '[equipos] los 4 empiezan "Equipos"');
  const eq = st.map((x) => x.vs.yo.equipo);
  ok(eq.filter((e) => e === 0).length === 2 && eq.filter((e) => e === 1).length === 2, `[equipos] equipos equilibrados automáticamente (${eq.join(', ')})`);
  ok(st.every((x) => x.otros.every((o) => o.equipo === st[P.findIndex((p, i) => st[i].myId === o.id)].vs.yo.equipo)), '[equipos] todos ven los mismos equipos');
  st = await esperarQue(P, (s) => s.some((x) => x.vivosZ > 0), 8000);
  ok(st.some((x) => x.vivosZ > 0), `[equipos] mixto: aparecen zombis (${st.map((x) => x.vivosZ).join(', ')})`);
  const comp = st[0].otros.find((o) => o.equipo === st[0].vs.yo.equipo);
  const rival = st[0].otros.find((o) => o.equipo !== st[0].vs.yo.equipo);
  await A.cmd('png', { ruta: OUT + 'modo-equipos.png', mirar: rival.id, desvio: -0.1 });
  // fuego amigo apagado
  const iComp = st.findIndex((x) => x.myId === comp.id);
  await A.cmd('blanco', { objetivo: comp.id });
  await espera(1500);
  await A.cmd('blanco', { objetivo: null });
  st = await Promise.all(P.map((p) => p.cmd('estado')));
  ok(st[iComp].vs.yo.muertes === 0 && st[0].tiros > 3, `[equipos] sin fuego amigo: ${comp.nombre} no recibe daño (${st[0].tiros} tiros)`);
  // a un rival sí
  const iRiv = st.findIndex((x) => x.myId === rival.id);
  for (const p of P) await p.cmd('bot', { on: false });
  await A.cmd('blanco', { objetivo: rival.id });
  st = await esperarQue(P, (s) => s[iRiv].vs.yo.muertes >= 1, 15000);
  await A.cmd('blanco', { objetivo: null });
  ok(st[iRiv].vs.yo.muertes >= 1, `[equipos] Brian elimina a ${rival.nombre} (equipo rival)`);
  st = await esperarQue(P, (s) => s.every((x) => /Azul 1/.test(x.oleadaTexto) || /Rojo 1/.test(x.oleadaTexto)), 3000);
  ok(st.every((x) => /Azul 1 · Rojo 0|Azul 0 · Rojo 1/.test(x.oleadaTexto)), `[equipos] marcador por equipos en el HUD: "${st[3].oleadaTexto}"`);
  // el anfitrión se va sin avisar (se cierra la página): fin para todos por silencio
  A.w.cerrando = true; await A.w.terminate(); A.vivo = false;
  // el anfitrión se da por ido a los 20 s sin noticias (net.js SILENCIO_MS; antes 8 s)
  st = await esperarQue([B, C, D], (s) => s.every((x) => x.estado === 'fin'), 30000);
  ok(st.every((x) => x.estado === 'fin' && x.vs.razon === 'anfitrion'), '[equipos] el anfitrión desaparece: la partida termina para todos');
  await espera(1100);
  st = await Promise.all([B, C, D].map((p) => p.cmd('estado')));
  ok(st.every((x) => /anfitrión salió/.test(x.finTitulo)), `[equipos] mensaje claro: "${st[0].finTitulo}"`);
  sinErrores(st, 'equipos');
  await cerrarTodo([B, C, D]);
}

// ---------------------------------------------------------------- 8 jugadores (pesada: solo con el argumento 'ocho')
async function ocho() {
  const A = lanzar('http://localhost:8080/?net=local');
  await A.listo;
  const a = await A.cmd('crear', { nombre: 'J1', modo: 'zonas', max: 8 });
  const P = [A];
  for (let i = 2; i <= 9; i++) {
    const X = lanzar(`http://localhost:8080/?sala=${a.salaCodigo}&net=local`);
    await X.listo;
    const x = await X.cmd('unirse', { nombre: 'J' + i });
    if (i <= 8) { ok(x.pantallaSala, `[8] J${i} entra`); P.push(X); }
    else { ok(!x.pantallaSala && /llena/.test(x.nombreError), `[8] el noveno no entra: "${x.nombreError}"`); X.w.cerrando = true; await X.w.terminate(); }
  }
  await A.cmd('empezar');
  let st = await esperarQue(P, (s) => s.every((x) => x.estado === 'juego' && x.modo === 'zonas'), 6000);
  ok(st.every((x) => x.estado === 'juego'), `[8] los 8 empiezan; cupo zona 1: ${st[0].zona.q}`);
  for (const p of P) await p.cmd('bot', { on: true });
  st = await esperarQue(P, (s) => s.every((x) => x.zona.n >= 2), 60000);
  ok(st.every((x) => x.zona.n >= 2), `[8] los 8 liberan la zona 1 (bajas ${st.map((x) => x.bajas).join('+')})`);
  ok((st[0].tarjeta.match(/md-fila/g) || []).length === 8, '[8] la tarjeta muestra a los 8');
  sinErrores(st, '8');
  await cerrarTodo(P);
}
if (solo === 'ocho') await ocho();
if (!solo || solo === 'zonas') await zonas();
if (!solo || solo === 'todos') await todos();
if (!solo || solo === 'equipos') await equipos();
console.log(process.exitCode ? '\nFALLÓ' : '\nTODO BIEN');
process.exit(process.exitCode || 0);
