// Ayudante de dist.mjs: corre una carpeta del juego (www/ o construida) en el DOM simulado, en su propio proceso.
//   node jugar-dist.mjs publicado|partida|tiempo <carpeta>
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { instalar, el, errores } from '../juego/dom.mjs';

const [, , que, carpeta] = process.argv;
const ok = (c, m) => { console.log((c ? '    ✓ ' : '    ✗ ') + m); if (!c) process.exitCode = 1; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
process.on('unhandledRejection', (e) => { errores.push(e); console.log('    ✗ promesa', e && e.stack); process.exitCode = 1; });
const errCons = []; const ce = console.error; console.error = (...a) => { errCons.push(a.map(String).join(' ')); ce(...a); };
const html = readFileSync(join(carpeta, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script type="module" src="([^"]+)"/g)].map((m) => m[1]);
const abrir = async () => { for (const s of scripts) await import(pathToFileURL(join(carpeta, s)).href); };
const cuadros = async (n) => { let t = performance.now(); for (let i = 0; i < n; i++) { const l = globalThis.raf.splice(0); t += 16.7; for (const f of l) f(t); if (i % 30 === 0) await espera(0); } };
const { view } = instalar({ W: 720, H: 1600, url: 'http://localhost:8080/?net=local&premium=1', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });

if (que === 'publicado') { // tal como se publica: sin window.__juego, solo lo que ve y toca una persona
  await abrir(); await espera(50); await cuadros(30);
  ok(globalThis.__juego === undefined, 'el estado del juego no queda a la vista (window.__juego)');
  ok(globalThis.__arranco === true, 'avisa que arrancó (window.__arranco): nadie debe esperar a __juego');
  ok(el('tituloNombre').textContent === 'Encierro Z', 'pantalla de título');
  const g = view.getContext('2d');
  const suma = () => { const d = g.getImageData(0, 0, 720, 1600).data; let s = 0; for (let i = 0; i < d.length; i += 997) s += d[i]; return s; };
  const t0 = suma();
  el('btnSolo').click();
  for (let i = 0; i < 40 && el('hud').hidden !== false; i++) { await espera(25); await cuadros(2); }
  el('calListo').click(); await cuadros(120);
  ok(el('hud').hidden === false && Number(el('vidaTexto').textContent) > 0, `partida en marcha (vida ${el('vidaTexto').textContent}, ${el('oleadaTexto').textContent})`);
  ok(suma() !== t0, 'el juego dibuja');
} else if (que === 'partida') {
  await abrir(); await espera(50);
  const { G, aim, Z, paso } = globalThis.__juego;
  const pasos = (n) => { for (let i = 0; i < n; i++) paso(1 / 60); };
  el('btnSolo').click();
  for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await espera(25);
  await espera(0);
  ok(G.estado === 'juego', 'empieza la partida');
  for (let i = 0; i < 60 * 90 && G.oleada < 2; i++) {
    let z = null; for (const e of Z.enemigos) if (!e.muerto && !e.pacifico && (!z || e.d < z.d)) z = e;
    if (z) { aim.dragYaw = z.a; aim.dragPitch = Math.atan2(-1.6 + z.T.alto * 0.88, z.d); }
    G.gatillo = !!z && i % 2 === 0; G.hp = G.max; paso(1 / 60);
  }
  ok(G.oleada >= 2 && G.puntos > 0, `pasa a la oleada ${G.oleada} con ${G.bajas} bajas y ${G.puntos} puntos`);
  G.gatillo = false;
  el('btnPausa').click(); ok(G.estado === 'pausa', 'pausa');
  el('btnSalir').click(); pasos(5);
  ok(G.estado === 'titulo', 'vuelve al menú');
  // tienda: en el juego construido, ni en localhost, hay compras de mentira ni ?premium=1
  const guardado = JSON.parse(localStorage.getItem('sv.prueba.v1') || '{}');
  // con el cobro simulado y abiertoSinCobro (cobro-config.js) no se cuenta la prueba: todo está abierto
  const cfg = (await import('node:fs')).readFileSync(new URL('../../www/js/cobro-config.js', import.meta.url), 'utf8');
  const sinCobro = /proveedor:\s*'simulado'/.test(cfg) && /abiertoSinCobro:\s*true/.test(cfg);
  if (sinCobro) ok(!(guardado.inicio > 0), 'cobro simulado con todo abierto: la prueba de 3 días no empieza a contar');
  else ok(guardado.inicio > 0, 'la prueba de 3 días empezó y quedó guardada con la misma clave');
  // sala local (BroadcastChannel) con el formulario de verdad
  el('btnCoop').click(); el('inNombre').value = 'Ana';
  el('formNombre').dispatch('submit');
  for (let i = 0; i < 80 && !el('salaCodigo').textContent; i++) await espera(25);
  ok(/^[A-Z2-9]{8}$/.test(el('salaCodigo').textContent), `abre una sala (${el('salaCodigo').textContent})`);
  // otro jugador con el código SIN construir entra: la app y la web se entienden
  const { Worker } = await import('node:worker_threads');
  const w = new Worker(new URL('./invitado-dist.mjs', import.meta.url), { workerData: { codigo: el('salaCodigo').textContent }, execArgv: ['--no-warnings'] });
  const dicho = await Promise.race([new Promise((r) => w.on('message', r)), espera(8000).then(() => 'sin respuesta')]);
  ok(dicho === 'dentro:Ana', `un invitado con el código sin construir entra y ve al anfitrión (${dicho})`);
  await espera(200);
  ok(el('btnEmpezar').disabled === false, 'el anfitrión ve al invitado y puede empezar');
  await w.terminate();
} else {
  // mismo azar en las dos versiones: se compara el código, no la partida que tocó
  let semilla = 7; Math.random = () => { semilla = (semilla * 1103515245 + 12345) & 0x7fffffff; return semilla / 0x7fffffff; };
  await abrir();
  if (!globalThis.__juego) throw new Error('sin __juego');
  const { G, aim, Z, paso } = globalThis.__juego;
  el('btnSolo').click();
  for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await espera(25);
  G.porGenerar = 0; G.oleadaActiva = false; G.entreT = -1;
  const grad = { addColorStop() {} };
  G.ctx = new Proxy({}, { get: (o, k) => (/^create.*(Gradient|Pattern)$/.test(k) ? () => grad : k === 'getTransform' ? () => ({ a: 1 }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: () => true });
  const t = [];
  for (let i = 0; i < 6600; i++) {
    let vivos = 0; for (const e of Z.enemigos) if (!e.muerto) { vivos++; if (e.d < 3) e.d = 6 + (i % 6); }
    while (vivos < 8) { const e = Z.generar(['walker', 'runner', 'brute'][vivos % 3], aim.yaw, 0.6, 4, 12); if (!e) break; e.entra = 0; vivos++; }
    aim.dragYaw = Math.sin(i * 0.02) * 0.5; aim.dragPitch = -0.08; G.hp = G.max;
    G.gatillo = i % 12 < 2; G.inv[0].cargador = 12;
    const t0 = performance.now(); paso(1 / 60); if (i >= 600) t.push(performance.now() - t0);
  }
  t.sort((a, b) => a - b);
  console.log(`    mediana ${t[t.length >> 1].toFixed(3)} ms · 95 %: ${t[Math.floor(t.length * 0.95)].toFixed(3)} ms`);
}
if (que !== 'tiempo') ok(!errores.length && !errCons.length, `sin errores (${errores.length + errCons.length})`);
process.exit();
