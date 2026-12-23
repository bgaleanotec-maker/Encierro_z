// Arranque: cuántos archivos pide la página, en cuántas idas a la red, y qué se crea de golpe al empezar a jugar.
// Cuenta archivos y lienzos, no milisegundos; los tiempos que imprime son una guía.
// Uso: node tests/rendimiento/arranque.mjs
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { instalar, el } from '../juego/dom.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const WWW = new URL('../../www/', import.meta.url).pathname;

// ---------------------------------------------------------------- red
let P = null;
try { P = await import('../../scripts/precarga.mjs'); } catch (e) { ok(false, 'falta scripts/precarga.mjs'); }
if (P) {
  const html = readFileSync(join(WWW, 'index.html'), 'utf8');
  const lista = P.lista(WWW), puestos = P.precargados(html), pisos = P.pisos(WWW);
  const faltan = lista.filter((x) => !puestos.includes(x)), sobran = puestos.filter((x) => !lista.includes(x));
  ok(!faltan.length && !sobran.length, `index.html precarga los ${lista.length} módulos que se importan al abrir${faltan.length || sobran.length ? ` (faltan: ${faltan.join(', ') || 'ninguno'}; sobran: ${sobran.join(', ') || 'ninguno'}). Corre: node scripts/precarga.mjs` : ''}`);
  const con = new Set([...pisos[0], ...puestos.map((x) => join(WWW, x))]);
  let idas = 1; // con la lista: lo que no esté en ella se descubre después
  for (let nuevos = [...con]; ;) { nuevos = nuevos.flatMap((f) => P.importaciones(f)).filter((f) => !con.has(f)); if (!nuevos.length) break; nuevos.forEach((f) => con.add(f)); idas++; }
  ok(idas === 1, `después de la página, todo el código llega en ${idas} ida${idas > 1 ? 's' : ''} a la red (sin la lista: ${pisos.length})`);
  const n = pisos.flat().length, kb = pisos.flat().reduce((s, f) => s + gzipSync(readFileSync(f), { level: 9 }).length, 0) / 1024;
  ok(n <= 84, `${n} módulos, ${kb.toFixed(0)} KB (gzip); el AR no se pide si el navegador no trae WebXR`);
  for (const [red, rtt, mbps] of [['4G buena', 60, 20], ['4G normal', 120, 6], ['3G o 4G con poca señal', 300, 1.5]]) {
    const baja = kb * 8 / 1024 / mbps * 1000;
    console.log(`  · ${red.padEnd(23)} (${rtt} ms, ${mbps} Mbps): código listo en ${(rtt * pisos.length + baja).toFixed(0)} ms sin la lista, ${(rtt * idas + baja).toFixed(0)} ms con ella (cuenta: idas × demora + peso ÷ velocidad)`);
  }
  ok(P.pisos(WWW).flat().every((f) => !/\/js\/xr\/(?!entrada)/.test(f)), 'ningún módulo del AR en la primera carga');
}

// ---------------------------------------------------------------- primeras veces
instalar({ W: 360, H: 800, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
let lienzos = 0;
const g0 = { addColorStop() {} };
const vacio = (canvas) => new Proxy({}, { get: (o, k) => k === 'canvas' ? canvas : /^create/.test(String(k)) ? () => g0 : k === 'measureText' ? () => ({ width: 9 }) : k === 'getTransform' ? () => ({ a: 2 }) : () => {}, set: () => true });
const crear = document.createElement;
document.createElement = (t) => { if (t !== 'canvas') return crear(t); lienzos++; const c = { width: 1, height: 1, style: {} }; const x = vacio(c); c.getContext = () => x; return c; };
const R = new URL('../../www/js/', import.meta.url).href;
const t0 = performance.now();
await import(R + 'main.js');
console.log(`  · leer y arrancar el código aquí: ${(performance.now() - t0).toFixed(0)} ms (un celular económico, 4 a 6 veces más)`);
const { G, aim, Z, paso } = globalThis.__juego, Gr = await import(R + 'granadas.js');
G.ctx = vacio({ width: 720, height: 1600 });
await new Promise((r) => setTimeout(r, 900)); // un momento en el menú
el('btnSolo').click();
for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 25));
const cuantos = (f) => { const a = lienzos; f(); return lienzos - a; };
const cuadros = (n) => { for (let i = 0; i < n; i++) { G.hp = 100; paso(1 / 60); } };
cuadros(60);
ok(cuantos(() => { G.gatillo = true; cuadros(1); G.gatillo = false; cuadros(20); }) === 0, 'el primer tiro no crea dibujos nuevos: estaban listos desde el menú');
ok(cuantos(() => { const e = Z.generar('walker', aim.yaw, 0, 6, 6); e.entra = 0; cuadros(2); Gr.colocar('granada', Math.sin(aim.yaw) * 6, Math.cos(aim.yaw) * 6, 0.02); cuadros(20); }) === 0, 'el primer zombi, la primera sangre y la primera explosión tampoco');
process.exit(process.exitCode || 0);
