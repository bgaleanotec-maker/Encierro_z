// Guerra entre el juego construido (dist/, lo que se publica) de anfitrión y el código de www/ de invitado: disparos,
// granada, bajas, final y otra partida en la misma sala. Es el caso de una app publicada con un amigo en la web.
// Uso: ESBUILD=/ruta/a/node_modules/esbuild node tests/guerra/construido.mjs   (ESBUILD solo si no está instalado)
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { construir } from '../../scripts/construir.mjs';
import { ok, espera, hasta, lanzar, fin } from './sala-worker.mjs';
import { instalar, el, errores } from '../juego/dom.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'guerra-dist-')), D = join(tmp, 'dist');
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
await construir({ destino: D, pruebas: true });
instalar({ W: 411, H: 914, url: 'http://localhost:8080/?net=local', nativo: true, storage: {
  'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }), 'sv.sala.v1': JSON.stringify({ modo: 'todos', max: 4, vidas: 2, reglas: 'todos', tiempo: 180 }) } });
process.on('unhandledRejection', (e) => errores.push(e));
const cons = []; const ce = console.error; console.error = (...a) => { cons.push(a.map(String).join(' ')); ce(...a); };
for (const m of readFileSync(join(D, 'index.html'), 'utf8').matchAll(/<script type="module" src="([^"]+)"/g)) await import(pathToFileURL(join(D, m[1])).href);
const { G, aim } = globalThis.__juego;
const grad = { addColorStop() {} };
G.ctx = new Proxy({}, { get: (t, k) => (/^create/.test(String(k)) ? () => grad : k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: () => true });
let tirar = false, n = 0;
setInterval(() => { G.gatillo = tirar && ++n % 2 === 0; for (const f of globalThis.raf.splice(0)) f(performance.now()); }, 16);
const cuando = async (f, ms) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await espera(30); return !!f(); };

el('btnCoop').click(); el('inNombre').value = 'Ana'; el('formNombre').dispatch('submit');
await cuando(() => /^[A-Z2-9]{5}$/.test(el('salaCodigo').textContent), 5000);
const cod = el('salaCodigo').textContent;
const B = lanzar(`http://localhost:8080/?sala=${cod}&net=local`); await B.listo;
ok(await B.js(`await Co.unirse('${cod}', 'Beto'); await espera(200); return coop.modo + coop.vidas;`) === 'todos2', `Beto (www/) entra a la sala ${cod} de Ana (construido) y ve Guerra con 2 vidas`);
const empezar = async () => { await cuando(() => !el('btnEmpezar').disabled, 2000); el('btnEmpezar').click(); if (G.estado !== 'juego') el('btnEmpezar').click(); return (await cuando(() => G.estado === 'juego', 4000)) && hasta(B, `G.estado === 'juego'`, 3000); };
ok(await empezar(), 'empieza la partida en los dos');

// Ana queda mirando al centro, y Beto está enfrente, a 20 m
await espera(1900); aim.dragPitch = Math.atan2(-0.45, 20); tirar = true;
ok(await hasta(B, `v.yo.muertes === 1`, 9000), 'Ana elimina a Beto a tiros');
tirar = false;
await hasta(B, 'v.yo.vivo', 5000);
await B.js(`v.yo.invulT = 0; apuntar(coop.jugadores.get('host'), 1.1); bot.on = true; bot.quieto = true; return 1;`);
ok(await cuando(() => G.caido, 15000), 'Beto elimina a Ana');
await B.js('bot.on = false; return 1;');
ok(await cuando(() => !G.caido && G.hp === G.max, 5000), 'Ana reaparece con la vida completa');
await B.js(`await espera(1700); bot.on = true; return 1;`);
ok(await cuando(() => G.estado === 'fin', 15000) && await hasta(B, `G.estado === 'fin'`, 2000), 'la segunda caída de Ana termina la partida en los dos');
await B.js('bot.on = false; return 1;'); await espera(1100);
const t = await B.js(`return { t: el('finTitulo').textContent, m: JSON.stringify(v.tabla.map((x) => [x.nombre, x.frags, x.muertes])) };`);
ok(el('finTitulo').textContent === 'Ganó Beto' && t.t === '¡Ganaste!' && t.m === '[["Beto",2,1],["Ana",1,2]]', `mismo resultado: «${el('finTitulo').textContent}» y «${t.t}», ${t.m}`);

el('btnOtraVez').click(); await B.js('Co.volverASala(); g.salir(); return 1;'); await espera(200);
ok(await empezar(), 'otra partida en la misma sala');
await B.js(`bot.on = true; return 1;`);
ok(await cuando(() => G.estado === 'fin', 30000) && await hasta(B, `v.razon === 'ultimo'`, 2000), 'y también termina');
const eb = await B.js('return errores.map(String);');
ok(!errores.length && !cons.length && !eb.length, 'sin errores en los dos ' + [...errores, ...cons, ...eb].slice(0, 2));
await fin();
