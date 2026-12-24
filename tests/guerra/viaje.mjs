// El viaje completo de una Guerra a distancia entre dos páginas, solo con toques: invitar por WhatsApp, entrar con el enlace,
// jugar, recargar la página del invitado a mitad de la partida, ganar, revancha, marcador de la serie y salir.
// Se corre dos veces: con www/ y con el juego construido tal como se publica (sin window.__juego).
// La red es la local de las pruebas (?net=local): la de verdad (WebRTC) solo se prueba con dos celulares.
// Uso: ESBUILD=/ruta/a/node_modules/esbuild node tests/guerra/viaje.mjs [www|dist]
import { Worker } from 'node:worker_threads';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { construir } from '../../scripts/construir.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; return !!c; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms)), abiertas = [];
async function abrir(datos) {
  const reloj = datos.reloj || Math.floor(Math.random() * 4e6), w = new Worker(new URL('./viaje-worker.mjs', import.meta.url), { workerData: { ...datos, reloj }, execArgv: ['--no-warnings'], resourceLimits: { maxOldGenerationSizeMb: 512 } });
  abiertas.push(w); let n = 0; const pend = new Map();
  const listo = new Promise((r) => w.on('message', (m) => { if (m.listo) r(); else { pend.get(m.id)(m.r); pend.delete(m.id); } }));
  w.on('error', (e) => { ok(false, 'página: ' + (e.stack || e)); process.exit(1); });
  await listo;
  const js = (s) => new Promise((r) => { pend.set(++n, r); w.postMessage({ id: n, js: s }); }).then((x) => { if (x && x.error) ok(false, x.error.split('\n').slice(0, 2).join(' ')); return x; });
  return { js, w, reloj, ve: (x) => js(`return ${x};`), hasta: async (x, ms) => { const t = Date.now(); for (;;) { const r = await js(`return ${x};`); if (r || Date.now() - t > ms) return r; await espera(40); } } };
}
/** A arrastra hasta tener a B en la mira y dispara, hasta que se cumpla 'final' en B. */
async function cazar(A, B, final, ms = 30000) {
  const t = Date.now(), vuelta = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  while (Date.now() - t < ms) {
    const [yo, el] = await Promise.all([A.ve('donde()'), B.ve('donde()')]);
    if (yo && el) {
      const dx = el.x - yo.x, dz = el.z - yo.z, gx = vuelta(Math.atan2(dx, dz) - yo.a) / 0.0042, gy = -(Math.atan2(1.1 - 1.6, Math.hypot(dx, dz)) - yo.p) / 0.0042;
      if (Math.abs(gx) > 4 || Math.abs(gy) > 4) await A.js(`await arrastra(${gx.toFixed(1)}, ${gy.toFixed(1)}); await espera(180); return 1;`);
    }
    await A.js('dispara(true); await espera(70); dispara(false); await espera(150); if (Number(el("cargadorTexto").textContent) === 0) { el("btnRecargar").dispatch("pointerdown"); await espera(2200); } return 1;');
    if (await B.ve(final)) return true;
  }
  return false;
}
async function viaje(nombre, carpeta) {
  console.log(`\n${nombre}`);
  const A = await abrir({ carpeta, url: 'https://localhost/?net=local', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }), 'sv.sala.v1': JSON.stringify({ modo: 'todos', vidas: 2 }) } });
  ok(await A.hasta("pantalla() === 'pTitulo'", 4000), 'Ana abre la app en el menú');
  await A.js("modo('guerra', 'remoto'); return 1;"); await A.hasta("pantalla() === 'pNombre'", 2000);
  await A.js("escribe('inNombre', 'Ana'); el('formNombre').dispatch('submit'); return 1;");
  ok(await A.hasta("pantalla() === 'pSala' && /^[A-Z2-9]{8}$/.test(el('salaCodigo').textContent)", 5000), 'elige Guerra, a distancia, y se abre la sala');
  await A.js("toca('btnWhatsapp'); return 1;");
  const texto = decodeURIComponent((await A.ve('enlace()')).split('text=')[1] || ''), url = (/https:\/\/\S+/.exec(texto) || [''])[0];
  ok(/[?&]sala=[A-Z2-9]{8}/.test(url), `el mensaje de WhatsApp lleva el enlace (${url})`); if (!url) return;
  // el invitado abre ese enlace en su navegador, por primera vez
  let B = await abrir({ carpeta, url: url + '&net=local' });
  ok(await B.hasta("pantalla() === 'pNombre'", 4000), 'Beto lo abre y solo ve dónde poner su nombre');
  await B.js("escribe('inNombre', 'Beto'); el('formNombre').dispatch('submit'); return 1;");
  ok(await B.hasta("pantalla() === 'pSala'", 6000), 'y entra a la sala');
  ok(await A.hasta("!el('btnEmpezar').disabled", 3000), 'Ana lo ve llegar');
  await A.js("toca('btnEmpezar'); await espera(60); if (pantalla() === 'pSala') toca('btnEmpezar'); return 1;");
  ok(await A.hasta("pantalla() === 'juego'", 4000) && await B.hasta("pantalla() === 'juego' || pantalla() === 'pTutorial'", 4000), `empieza en los dos (Beto ve ${await B.ve('pantalla()')})`);
  if (await B.ve("pantalla() === 'pTutorial'")) { await B.js("toca('tutSaltar'); return 1;"); await B.hasta("pantalla() === 'juego'", 3000); }
  // primera caída
  await espera(1800);
  ok(await cazar(A, B, "!el('reaparicion').hidden || !el('caido').hidden"), 'Ana elimina a Beto una vez');
  ok(await B.hasta("el('reaparicion').hidden && el('caido').hidden && vida() === 100", 6000), 'Beto reaparece');
  // recarga la página
  await espera(2300); const nota = await B.js('return cierra();'); await B.w.terminate(); await espera(600);
  ok(await A.ve("pantalla() === 'juego'"), 'Beto recarga la página: para Ana la partida sigue');
  B = await abrir({ carpeta, url: nota.url, sesion: nota.sesion, storage: nota.storage, reloj: B.reloj });
  ok(await B.hasta("pantalla() === 'pPausa'", 9000), 'Beto vuelve solo a la partida y espera su toque');
  await B.js("toca('btnSeguir'); return 1;"); ok(await B.hasta("pantalla() === 'juego'", 2000), 'toca Seguir y juega');
  ok(await cazar(A, B, "pantalla() === 'pFin'"), 'Ana lo encuentra donde reapareció, lo elimina otra vez y termina la partida');
  ok(await B.hasta("pantalla() === 'pFin'", 4000), `en los dos: «${await A.ve("el('finTitulo').textContent")}» y «${await B.ve("el('finTitulo').textContent")}»`);
  // revancha
  await espera(1100);
  await B.js("toca('btnOtraVez'); return 1;"); await espera(300); const fA = await A.ve('pantalla()'); await A.js("toca('btnOtraVez'); return 1;");
  ok(fA === 'pFin' && await A.hasta("pantalla() === 'juego'", 5000) && await B.hasta("pantalla() === 'juego'", 5000), 'los dos tocan Revancha y empieza sin volver a la sala');
  await espera(1800);
  ok(await cazar(A, B, "!el('reaparicion').hidden || !el('caido').hidden"), 'y se juega de verdad: Ana vuelve a acertar');
  // salida: el invitado sale con el botón y la partida se le acaba a Ana
  await B.hasta("el('reaparicion').hidden && el('caido').hidden", 6000);
  await B.js("toca('btnPausa'); return 1;"); await B.hasta("pantalla() === 'pPausa'", 2000); await B.js("toca('btnSalir'); return 1;"); await espera(300);
  const sale = await B.ve('pantalla()'); ok(sale === 'pPresenta' || sale === 'pFin', `Beto sale desde la pausa (queda en ${sale})`);
  ok(await A.hasta("pantalla() === 'pFin'", 5000), `Ana no se queda sola en la arena: «${await A.ve("el('finTitulo').textContent")}»`);
  await A.js("toca('btnMenuFin'); return 1;"); ok(await A.hasta("pantalla() === 'pTitulo'", 3000), 'y vuelve al menú');
  const e = [...await A.ve('errores.map(String)'), ...await B.ve('errores.map(String)')]; ok(!e.length, 'sin errores en las páginas ' + e.slice(0, 2).join(' | '));
}
const que = process.argv[2] || '', tmp = mkdtempSync(join(tmpdir(), 'viaje-')); process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
try {
  if (que !== 'dist') await viaje('Con www/', new URL('../../www', import.meta.url).pathname);
  if (que !== 'www') { await construir({ destino: join(tmp, 'dist') }); await viaje('Con el juego construido, como se publica', join(tmp, 'dist')); }
} catch (e) { ok(false, e.stack); }
await Promise.all(abiertas.map((w) => w.terminate()));
process.exit(process.exitCode || 0);
