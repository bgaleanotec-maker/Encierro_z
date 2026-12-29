// La sala de espera entre celulares (dos y tres jugadores, red local simulada), con lo que encontró la revisión del 29 de diciembre:
//   1 el anfitrión se va 26 s a WhatsApp y los que ya entraron no se caen
//   2 el anfitrión juega sin cámara y no se la quita a los demás
//   3 la partida empieza con la tarjeta de la cámara abierta: se cierra y el invitado juega
//   4 el invitado abre otra vez el enlace en un duelo de 2: recupera su puesto
//   5 cambian las reglas: «Estoy listo» se pide otra vez y el invitado sabe qué le toca
//   7 practicar mientras llega el amigo o empieza la partida, sin cerrar la sala
//   6 cerrar la sala con amigos adentro pide un segundo toque
// Uso: node tests/net/sala-espera.mjs
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';

const WEB = 'https://encierro-z.onrender.com', APP = 'http://localhost:8080/?net=local', EDAD = { 'sv.edad.v1': 'si' };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const IMP = `const Co = await c.imp('coop.js'), S = await c.imp('screens.js'), Esc = await c.imp('escenarios.js'), Pm = await c.imp('crecimiento/permisos.js'), L = await c.imp('lobby.js'); `;
async function celular(datos) {
  const w = new Worker(new URL('../juego/v2-invitado-worker.mjs', import.meta.url), { workerData: Object.assign({ storage: EDAD }, datos), resourceLimits: { maxOldGenerationSizeMb: 512 }, stderr: true, stdout: true });
  w.stderr.resume(); w.stdout.resume();
  let n = 0; const pend = new Map();
  const js = (x) => new Promise((r) => { const id = ++n; pend.set(id, r); w.postMessage({ id, js: IMP + x }); }).then((r) => { if (r && r.error) throw new Error(r.error); return r; });
  await new Promise((r, mal) => { w.on('error', mal); w.on('message', (m) => { if (m.listo) r(); else { pend.get(m.id)(m.r); pend.delete(m.id); } }); });
  return { js, fin: () => w.terminate() };
}
const crear = (n, modo, max) => `L.elegir({ modo: '${modo}', max: ${max} }); c.el('btnCoop').click(); c.el('inNombre').value = '${n}'; c.el('formNombre').dispatch('submit'); for (let i = 0; i < 80 && c.el('pSala').hidden; i++) await c.espera(50); return c.el('salaCodigo').textContent;`;
const entrar = (n) => `c.el('inNombre').value = '${n}'; c.el('formNombre').dispatch('submit'); for (let i = 0; i < 60 && c.el('pSala').hidden; i++) await c.espera(50); await c.espera(150); return S.pantallaActual();`;
const lista = `return Co.lista().map((p) => p.nombre + (p.listo ? '+' : ''));`;
const estado = `return [c.el('salaEstado')._txt, !!c.el('btnEmpezar').disabled];`;
let fallos = 0;
async function caso(nombre, fn) {
  const cs = [], abrir = async (d) => { const x = await celular(d); cs.push(x); return x; };
  try { await fn(abrir); console.log('  ✓ ' + nombre); } catch (e) { fallos++; console.log('  ✗ ' + nombre + '\n    ' + String(e.stack || e).split('\n').slice(0, 6).join('\n    ')); }
  await Promise.all(cs.map((x) => x.fin()));
}
const dos = async (abrir, modo, max, o) => {
  const A = await abrir(Object.assign({ url: APP }, o && o.A)), cod = await A.js(crear('Ana', modo, max));
  const url = `${WEB}/?sala=${cod}&net=local`, B = await abrir(Object.assign({ url }, o && o.B));
  assert.equal(await B.js(entrar('Beto')), 'pSala');
  return { A, B, cod, url };
};

await Promise.all([
  caso('el anfitrión se va 26 s a WhatsApp: los que ya entraron siguen en la sala', async (abrir) => {
    const { A, B } = await dos(abrir, 'todos', 8);
    const z = A.js('c.congelar(26000); return 1;');
    await espera(25000); assert.deepEqual(await B.js(lista), ['Ana', 'Beto'].map((x, i) => (i ? x : x + '+')));
    await z; await espera(2500);
    assert.deepEqual(await A.js(lista), ['Ana+', 'Beto']); assert.equal(await B.js('return S.pantallaActual() + Co.coop.anfitrionSalio;'), 'pSalafalse');
  }),
  caso('el anfitrión juega sin cámara y el invitado conserva la suya', async (abrir) => {
    const { A, B } = await dos(abrir, 'todos', 8, { A: { camara: 'NotAllowedError' }, B: { camara: 'ok' } });
    await B.js('if (Pm.abierta()) Pm._ui().si.click(); await c.espera(300); return 1;');
    await A.js('if (Pm.abierta()) Pm._ui().no.click(); await c.espera(300); return 1;');
    assert.deepEqual(await B.js('return [Esc.idActual(), Esc.verCamara()];'), ['casa', true]);
    await A.js(`c.el('btnEmpezar').click(); c.el('btnEmpezar').click(); await c.espera(900); return 1;`);
    assert.deepEqual(await B.js('return [Esc.idActual(), Esc.verCamara(), c.G.estado];'), ['casa', true, 'juego']);
    assert.equal(await A.js('return Esc.idActual();'), 'niebla'); // quien no tiene cámara ve su lugar dibujado
    await A.js('Co.volverASala && Co.volverASala(); return 1;');
  }),
  caso('empieza con la tarjeta de la cámara abierta: se cierra y el invitado juega', async (abrir) => {
    const { A, B } = await dos(abrir, 'todos', 2, { B: { camara: 'ok' } });
    assert.equal(await B.js('return Pm.abierta();'), true);
    await A.js(`if (Pm.abierta()) Pm._ui().no.click(); await c.espera(200); c.el('btnEmpezar').click(); c.el('btnEmpezar').click(); await c.espera(900); return 1;`);
    assert.deepEqual(await B.js('await c.espera(300); return [Pm.abierta(), c.G.estado];'), [false, 'juego']);
  }),
  caso('el invitado abre otra vez el enlace en un duelo de 2: recupera su puesto', async (abrir) => {
    const { A, B, url } = await dos(abrir, 'todos', 2);
    const llave = await B.js(`return localStorage.getItem('sv.llaveSala.v1');`); assert.ok(llave, 'la llave queda anotada');
    const B2 = await abrir({ url, storage: Object.assign({ 'sv.llaveSala.v1': llave }, EDAD) });
    assert.equal(await B2.js(entrar('Beto')), 'pSala');
    assert.deepEqual(await A.js(lista), ['Ana+', 'Beto']);
    assert.deepEqual(await A.js(estado), ['Beto ya está en la sala. Puedes empezar.', false]); // y no «Beto salió»
    const C = await abrir({ url }); // otra persona, sin esa llave: ahí sí está llena
    assert.notEqual(await C.js(entrar('Caro')), 'pSala');
    assert.deepEqual(await A.js(lista), ['Ana+', 'Beto']);
    await B2.js(`c.el('btnSalaCancelar').click(); return 1;`); await espera(500); // si de verdad se va, sí se dice
    assert.deepEqual(await A.js(estado), ['Beto salió. Esperando a alguien más…', true]);
  }),
  caso('«Estoy listo»: se dice, y si cambian las reglas se pide otra vez', async (abrir) => {
    const { A, B } = await dos(abrir, 'todos', 8);
    await B.js('Co.ponerListo(true); return 1;'); await espera(150);
    assert.deepEqual(await A.js(lista), ['Ana+', 'Beto+']);
    await A.js('L.elegir({ vidas: 1 }); return 1;'); await espera(150);
    assert.deepEqual(await A.js(lista), ['Ana+', 'Beto']); assert.deepEqual(await B.js('return [Co.coop.listo, Co.coop.reglasNuevas];'), [false, true]);
    await B.js('Co.ponerListo(true); return 1;'); await espera(150);
    await A.js('L.elegir({ vidas: 1 }); return 1;'); await espera(150); // lo mismo que ya había: no se le vuelve a preguntar
    assert.deepEqual(await A.js(lista), ['Ana+', 'Beto+']);
  }),
  caso('practicar mientras llega el amigo: la sala sigue abierta y se vuelve sola cuando entra', async (abrir) => {
    const A = await abrir({ url: APP }), cod = await A.js(crear('Ana', 'todos', 2));
    await A.js('if (Pm.abierta()) Pm._ui().no.click(); await c.espera(200); L.permisos.practicar(); await c.espera(700); return 1;');
    assert.deepEqual(await A.js('return [c.G.estado, c.G.modo && c.G.modo.id, S.pantallaActual(), !!Co.coop.s];'), ['juego', 'poligono', null, true]);
    const B = await abrir({ url: `${WEB}/?sala=${cod}&net=local` });
    assert.equal(await B.js(entrar('Beto')), 'pSala');
    await espera(2200);
    assert.deepEqual(await A.js('return [c.G.estado, S.pantallaActual(), Co.lista().length, c.el("btnEmpezar").disabled];'), ['titulo', 'pSala', 2, false]);
    // el invitado practica y el anfitrión empieza: pasa derecho a la partida
    await B.js('if (Pm.abierta()) Pm._ui().no.click(); await c.espera(200); Co.ponerListo(true); L.permisos.practicar(); await c.espera(600); return 1;');
    assert.equal(await B.js('return c.G.modo && c.G.modo.id;'), 'poligono');
    await A.js(`c.el('btnEmpezar').click(); await c.espera(900); return 1;`);
    assert.deepEqual(await B.js('await c.espera(300); return [c.G.estado, Co.coop.enPartida, c.G.modo.id !== "poligono", S.pantallaActual()];'), ['juego', true, true, null]);
  }),
  caso('el invitado practica y el anfitrión cierra la sala: se entera', async (abrir) => {
    const { A, B } = await dos(abrir, 'todos', 8);
    await B.js('if (Pm.abierta()) Pm._ui().no.click(); await c.espera(200); L.permisos.practicar(); await c.espera(600); return 1;');
    await A.js(`c.el('btnSalaCancelar').click(); c.el('btnSalaCancelar').click(); return 1;`); await espera(700);
    assert.deepEqual(await B.js('return [c.G.estado, S.pantallaActual()];'), ['titulo', 'pPresenta']);
  }),
  caso('cerrar la sala con un amigo adentro pide un segundo toque', async (abrir) => {
    const { A, B } = await dos(abrir, 'todos', 8);
    assert.equal(await A.js(`c.el('btnSalaCancelar').click(); return S.pantallaActual();`), 'pSala');
    assert.equal(await A.js(`c.el('btnSalaCancelar').click(); return S.pantallaActual();`), 'pTitulo');
    await espera(400); assert.equal(await B.js('return Co.coop.anfitrionSalio || !Co.coop.s;'), true);
  }),
]);
console.log(fallos ? `\n${fallos} con fallos` : '\nSala de espera: todo bien');
process.exit(fallos ? 1 : 0);
