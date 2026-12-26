// Las insignias de los demás: anfitrión, invitado de la web e invitado con la app, en la sala y en la tabla del final.
// Son páginas completas que solo se tocan y se leen (tests/guerra/viaje-worker.mjs), con la red local de las pruebas.
// Uso: node tests/crecimiento/insignias-sala.mjs
import { Worker } from 'node:worker_threads';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; return !!c; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms)), abiertas = [], carpeta = process.env.WWW || new URL('../../www', import.meta.url).pathname;
async function abrir(datos) {
  const w = new Worker(new URL('../guerra/viaje-worker.mjs', import.meta.url), { workerData: { carpeta, reloj: Math.floor(Math.random() * 4e6), ...datos }, execArgv: ['--no-warnings'], resourceLimits: { maxOldGenerationSizeMb: 512 } });
  abiertas.push(w); let n = 0; const pend = new Map();
  const listo = new Promise((r) => w.on('message', (m) => { if (m.listo) r(); else { pend.get(m.id)(m.r); pend.delete(m.id); } }));
  w.on('error', (e) => { ok(false, 'página: ' + (e.stack || e)); process.exit(1); });
  await listo;
  const js = (s) => new Promise((r) => { pend.set(++n, r); w.postMessage({ id: n, js: s }); }).then((x) => { if (x && x.error) ok(false, x.error.split('\n').slice(0, 2).join(' ')); return x; });
  return { js, ve: (x) => js(`return ${x};`), hasta: async (x, ms) => { const t = Date.now(); for (;;) { const r = await js(`return ${x};`); if (r || Date.now() - t > ms) return r; await espera(40); } } };
}
// Méritos que dan cada rango: modos/rango.js. Ana queda a 50 de subir, para que la partida la suba.
const { default: es } = await import('../../www/i18n/es.js');
const mes = new Date().toISOString().slice(0, 7), ajustes = JSON.stringify({ tutorialVisto: true, avisoLuz: true });
const guarda = (x, metal) => ({ 'sv.ajustes.v1': ajustes, 'sv.rango.v1': JSON.stringify({ x, j: 5, g: 3 }), 'sv.carrera.v1': JSON.stringify({ mes, prog: {}, medallas: metal ? { [mes]: metal } : {}, luce: metal ? mes : '' }) });
const RANGO = { ana: es['rango.3'], caro: es['rango.2'] };
/** Lo que se ve junto a un nombre: { rango, medalla } de la fila que lo contiene. */
const fila = (id, nombre, corte) => `(() => { const f = dentro('${id}').split('${corte}').map((x) => x.split(/<\\/li>|<\\/tr>/)[0]).find((x) => />${nombre}[ <]/.test(x)) || ''; return { esta: !!f, rango: (/aria-label="([^"]+)"/.exec(f) || [])[1] || '', medalla: /url\\(#cm[123]\\)/.test(f) }; })()`;
const enSala = (p, nombre) => p.ve(fila('mdSala', nombre, '<li ')), enFin = (p, nombre) => p.ve(fila('mdTabla', nombre, '<tr'));
async function llega(p, donde, nombre, rango, ms = 3000) { const t = Date.now(); let r; do { r = await donde(p, nombre); if (r.esta && r.rango === rango) return r; await espera(60); } while (Date.now() - t < ms); return r; }

console.log('en la sala');
const A = await abrir({ url: 'https://localhost/?net=local', nativo: true, storage: { ...guarda(2350, 3), 'sv.sala.v1': JSON.stringify({ modo: 'todos', vidas: 1, tiempo: 180 }) } });
await A.hasta("pantalla() === 'pTitulo'", 4000); await espera(500);
await A.js("modo('guerra', 'remoto'); return 1;"); await A.hasta("pantalla() === 'pNombre'", 2000);
await A.js("escribe('inNombre', 'Ana'); el('formNombre').dispatch('submit'); return 1;");
ok(await A.hasta("pantalla() === 'pSala' && /^[A-Z2-9]{8}$/.test(el('salaCodigo').textContent)", 5000), 'Ana crea la sala');
const cod = await A.ve("el('salaCodigo').textContent");
async function entra(nombre, url, storage, nativo) {
  const p = await abrir({ url, storage, nativo });
  await p.hasta("pantalla() === 'pNombre'", 4000);
  await p.js(`escribe('inNombre', '${nombre}'); el('formNombre').dispatch('submit'); return 1;`);
  ok(await p.hasta("pantalla() === 'pSala'", 6000), `entra ${nombre}`);
  return p;
}
const B = await entra('Beto', `https://encierro-z.onrender.com/?sala=${cod}&net=local`, { 'sv.ajustes.v1': ajustes }, false);
let r = await llega(B, enSala, 'Ana', RANGO.ana);
ok(r.rango === RANGO.ana && r.medalla, `el invitado de la web ve el rango y la medalla de la anfitriona (${JSON.stringify(r)})`);
r = await enSala(B, 'Beto'); ok(r.esta && !r.rango, 'él no lleva insignia: no tiene la app');
const C = await entra('Caro', `https://localhost/?sala=${cod}&net=local`, guarda(700, 1), true);
r = await llega(C, enSala, 'Ana', RANGO.ana); ok(r.rango === RANGO.ana && r.medalla, `la invitada con la app ve a la anfitriona (${JSON.stringify(r)})`);
r = await llega(A, enSala, 'Caro', RANGO.caro); ok(r.rango === RANGO.caro && r.medalla, `la anfitriona la ve a ella (${JSON.stringify(r)})`);
r = await llega(B, enSala, 'Caro', RANGO.caro); ok(r.rango === RANGO.caro, `y los dos invitados se ven entre sí (${JSON.stringify(r)})`);
r = await llega(C, enSala, 'Caro', RANGO.caro); ok(r.rango === RANGO.caro, 'cada quien ve la propia');
await C.js("toca('btnSalaCancelar'); return 1;"); await espera(400);

console.log('en la tabla del final');
await A.js("toca('btnEmpezar'); await espera(60); if (pantalla() === 'pSala') toca('btnEmpezar'); return 1;");
ok(await A.hasta("pantalla() === 'juego'", 4000) && await B.hasta("pantalla() === 'juego' || pantalla() === 'pTutorial'", 4000), 'empieza la Guerra');
if (await B.ve("pantalla() === 'pTutorial'")) await B.js("toca('tutSaltar'); return 1;");
await espera(2500);
const vuelta = (x) => Math.atan2(Math.sin(x), Math.cos(x)); // igual que en tests/guerra/viaje.mjs: arrastrar hasta tenerlo en la mira
for (const t = Date.now(); Date.now() - t < 40000 && !(await B.ve("pantalla() === 'pFin'"));) {
  const [yo, el] = await Promise.all([A.ve('donde()'), B.ve('donde()')]);
  if (yo && el) {
    const dx = el.x - yo.x, dz = el.z - yo.z, gx = vuelta(Math.atan2(dx, dz) - yo.a) / 0.0042, gy = -(Math.atan2(1.1 - 1.6, Math.hypot(dx, dz)) - yo.p) / 0.0042;
    if (Math.abs(gx) > 4 || Math.abs(gy) > 4) await A.js(`await arrastra(${gx.toFixed(1)}, ${gy.toFixed(1)}); await espera(180); return 1;`);
  }
  await A.js('dispara(true); await espera(70); dispara(false); await espera(150); if (Number(el("cargadorTexto").textContent) === 0) { el("btnRecargar").dispatch("pointerdown"); await espera(2200); } return 1;');
}
ok(await A.hasta("pantalla() === 'pFin'", 4000) && await B.hasta("pantalla() === 'pFin'", 4000), 'termina en los dos');
const mia = (await enFin(A, 'Ana')).rango;
ok(mia === es['rango.4'], `Ana sube de rango con la victoria (${mia})`);
r = await llega(B, enFin, 'Ana', mia); ok(r.rango && r.rango === mia && r.medalla, `el invitado ve en la tabla la insignia de la anfitriona, con el rango de ahora (${JSON.stringify(r)})`);
const e = [...await A.ve('errores.map(String)'), ...await B.ve('errores.map(String)'), ...await C.ve('errores.map(String)')]; ok(!e.length, 'sin errores en las páginas ' + e.slice(0, 2).join(' | '));
await Promise.all(abiertas.map((w) => w.terminate()));
process.exit(process.exitCode || 0);
