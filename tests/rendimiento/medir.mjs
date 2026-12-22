// Mediciones de rendimiento (ver docs/v2/rendimiento.md):
//  1. peso de la primera carga (gzip -9 de lo que importa index.html sin las cargas diferidas) y del resto;
//  2. tiempo de CPU por cuadro de actualizar + dibujar a 720 × 1600 con 8 zombis, explosiones, partículas,
//     casquillos y caídas con física: con un lienzo vacío (solo el JavaScript del juego) y con Skia en CPU
//     (@napi-rs/canvas, cota alta: en el teléfono Chrome dibuja con la GPU);
//  3. memoria del montón de JavaScript tras 20 s de juego intenso;
//  4. gobernador de calidad: baja tras 2 s lentos y sube cuando va fluido.
// Uso: node --expose-gc tests/rendimiento/medir.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname, resolve } from 'node:path';
import { instalar, el } from '../juego/dom.mjs';

const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const WWW = new URL('../../www/', import.meta.url).pathname;
const kb = (b) => (b / 1024).toFixed(1) + ' KB';
const gz = (f) => gzipSync(readFileSync(f), { level: 9 }).length;

// ---------------------------------------------------------------- 1. peso
console.log('\n1. Peso de descarga (gzip -9)');
const estaticos = new Set(), diferidos = new Set();
function recorrer(f) {
  if (estaticos.has(f)) return;
  estaticos.add(f);
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"`;]*?from\s*['"](\.[^'"]+)['"]/g)) recorrer(resolve(dirname(f), m[1]));
  for (const m of src.matchAll(/(?:^|\n)\s*import\s*['"](\.[^'"]+)['"]/g)) recorrer(resolve(dirname(f), m[1]));
  for (const m of src.matchAll(/import\(\s*['"](\.[^'"]+)['"]\s*\)/g)) diferidos.add(resolve(dirname(f), m[1]));
}
recorrer(join(WWW, 'js/main.js'));
const html = readFileSync(join(WWW, 'index.html'), 'utf8');
const css = [...html.matchAll(/href="(css\/[^"]+)"/g)].map((m) => join(WWW, m[1]));
let primera = gz(join(WWW, 'index.html')) + css.reduce((s, f) => s + gz(f), 0);
let jsEst = 0;
for (const f of estaticos) jsEst += gz(f);
primera += jsEst;
// i18n: la carga inicial trae todos los idiomas registrados (index.js los importa)
const todo = [];
(function listar(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) listar(p); else todo.push(p); } })(WWW);
const sum = (l) => l.reduce((s, f) => s + gz(f), 0);
const vendor = todo.filter((f) => f.includes('/vendor/'));
const iconos = todo.filter((f) => /\.(png|webp|svg|ico)$/.test(f));
const dif = [...diferidos].filter((f) => !estaticos.has(f));
console.log(`  primera carga (HTML + CSS + ${estaticos.size} módulos JS):  ${kb(primera)}   (JS ${kb(jsEst)})`);
console.log(`  diferido (import() al usarlo, ${dif.length} módulos):            ${kb(sum(dif))}`);
console.log(`  vendor (three.js para AR, QR…; solo si se usa):              ${kb(sum(vendor))}`);
console.log(`  íconos y manifiesto:                                          ${kb(sum(iconos))}`);
console.log(`  todo www/:                                                    ${kb(sum(todo))}`);
const propios = ['fisica.js', 'fisica-juego.js', 'armas-niveles.js', 'rendimiento.js', 'modos/poligono.js', 'modos/poligono-dibujo.js', 'modos/poligono-ui.js'];
console.log('  módulos nuevos de física, niveles, calidad y polígono: ' + propios.map((p) => `${p} ${kb(gz(join(WWW, 'js', p)))}`).join(' · '));
ok(primera < 3 * 1024 * 1024, `primera carga ${kb(primera)} ≤ 3 MB`);

// ---------------------------------------------------------------- 2. tiempo por cuadro
console.log('\n2. CPU por cuadro (actualizar + dibujar), 720 × 1600, 8 zombis + 2 explosiones/s + partículas + física');
const W = 720, H = 1600;
const { view } = instalar({ W, H, url: 'http://localhost:8080/', storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true }) } });
globalThis.devicePixelRatio = 1;
const raiz = new URL('../../www/js/', import.meta.url).href;
await import(raiz + 'main.js');
const { G, aim, Z, paso } = globalThis.__juego;
const Gr = await import(raiz + 'granadas.js');
const FJ = await import(raiz + 'fisica-juego.js');
const Rend = await import(raiz + 'rendimiento.js');
el('btnSolo').click();
for (let i = 0; i < 30 && G.estado !== 'juego'; i++) await new Promise((r) => setTimeout(r, 50));
for (let i = 0; i < 30; i++) paso(1 / 60);
G.porGenerar = 0; G.oleadaActiva = false; G.entreT = -1;
G.hp = 1e9; G.max = 1e9;
function escena() {
  // mantiene 8 zombis vivos delante, dispara seguido y lanza granadas
  let vivos = Z.enemigos.filter((e) => !e.muerto).length;
  while (vivos < 8) { const e = Z.generar(['walker', 'runner', 'brute'][vivos % 3], aim.yaw, 0.6, 4, 12); if (!e) break; e.entra = 0; vivos++; }
  for (const e of Z.enemigos) if (!e.muerto && e.d < 3) e.d = 6 + Math.random() * 6;
}
function medir(nombre, cuadros, conGranadas) {
  const t = [];
  for (let i = 0; i < cuadros; i++) {
    escena();
    aim.dragYaw = Math.sin(i * 0.02) * 0.5; aim.dragPitch = -0.08;
    G.gatillo = i % 12 < 2; G.cur = 0; G.inv[0].cargador = 12; G.inv[0].reserva = Infinity;
    if (conGranadas && i % 30 === 0) Gr.colocar('granada', Math.sin(aim.yaw) * 7, Math.cos(aim.yaw) * 7, 0.05);
    const t0 = performance.now(); paso(1 / 60); t.push(performance.now() - t0);
  }
  t.sort((a, b) => a - b);
  const med = t[t.length >> 1], p95 = t[Math.floor(t.length * 0.95)];
  console.log(`  ${nombre.padEnd(52)} mediana ${med.toFixed(2)} ms · p95 ${p95.toFixed(2)} ms`);
  return { med, p95 };
}
const ctxReal = G.ctx;
// a) solo el JavaScript del juego (lienzo que no dibuja)
const grad = { addColorStop() {} };
const nada = new Proxy({}, { get: (o, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') ? () => grad : (k === 'getTransform' ? () => ({ a: 1 }) : (k === 'measureText' ? () => ({ width: 10 }) : () => {})), set: () => true });
G.ctx = nada;
medir('calentar', 240, true);
const js = medir('JS del juego (lienzo vacío)', 1200, true);
console.log(`  cuerpos con física activos al final: ${JSON.stringify(FJ.cuenta())}`);
// b) con Skia en CPU (cota alta del dibujo)
G.ctx = ctxReal;
medir('calentar', 60, true);
const skia = medir('JS + dibujo con Skia en CPU (sin GPU)', 600, true);
ok(js.p95 < 8, `JS del juego p95 ${js.p95.toFixed(2)} ms < 8 ms en este equipo (deja margen x2 para un celular de gama baja a 60 fps)`);

// ---------------------------------------------------------------- 3. memoria
console.log('\n3. Memoria (montón de JavaScript)');
G.ctx = nada;
if (global.gc) global.gc();
const m0 = process.memoryUsage().heapUsed;
for (let i = 0; i < 60 * 20; i++) { escena(); G.gatillo = i % 12 < 2; G.inv[0].cargador = 12; if (i % 30 === 0) Gr.colocar('granada', 0, 7, 0.05); paso(1 / 60); }
if (global.gc) global.gc();
const m1 = process.memoryUsage().heapUsed;
console.log(`  tras 20 s de juego intenso: ${(m1 / 1048576).toFixed(1)} MB en uso (Node + juego + DOM de prueba); crecimiento ${((m1 - m0) / 1048576).toFixed(2)} MB`);
ok(!global.gc || m1 - m0 < 8 * 1048576, 'sin fugas: el montón no crece más de 8 MB en 20 s (pools de tamaño fijo)');
ok(m1 < 150 * 1048576, `montón ${(m1 / 1048576).toFixed(1)} MB < 150 MB`);

// ---------------------------------------------------------------- 4. gobernador
console.log('\n4. Gobernador de calidad');
Rend.ponerModo('auto'); Rend.rend.escalon = 0; Rend.rend.media = 16.7; Rend.rend.esperaT = 0;
let cambios = [];
const off = Rend.alCambiar((q) => cambios.push(q.dpr));
for (let i = 0; i < 100; i++) Rend.medirCuadro(25);       // 2,5 s a 40 fps
ok(Rend.rend.escalon === 1 && Rend.dpr(3) === 2 && Rend.factorParticulas() < 1, `40 fps durante 2 s → baja un escalón: primero los efectos, la resolución sigue igual (DPR ${Rend.dpr(3)}, partículas ×${Rend.factorParticulas()})`);
for (let i = 0; i < 75; i++) Rend.medirCuadro(30);        // ~2,2 s más
ok(Rend.rend.escalon === 2 && Rend.dpr(3) === 2 && !Rend.sombras(), `sigue lento: sin sombras ni sombreado suave, todavía DPR ${Rend.dpr(3)}`);
for (let i = 0; i < 400; i++) Rend.medirCuadro(30);
ok(Rend.rend.escalon === Rend.MINIMO && Rend.dpr(3) === 1 && !Rend.sombras() && Rend.factorParticulas() === 0.4 && Rend.efectos() === 0, 'solo al final baja la resolución: DPR 1, menos partículas, sin sombras');
for (let i = 0; i < 1000; i++) Rend.medirCuadro(11);    // 11 s fluido: tras bajar espera 10 s antes de subir
ok(Rend.rend.escalon === Rend.MINIMO - 1, `fluido 11 s → sube un escalón (ahora ${Rend.rend.escalon})`);
for (let i = 0; i < 560; i++) Rend.medirCuadro(11);     // +6 s
ok(Rend.rend.escalon === Rend.MINIMO - 2, `y de a uno cada ~6 s (ahora ${Rend.rend.escalon}): no sube y baja a cada rato`);
Rend.ponerModo('ahorro');
ok(Rend.rend.escalon === Rend.MINIMO && Rend.dpr(3) === 1 && Rend.enMinimo(), '"Ahorro de batería": escalón mínimo fijo');
for (let i = 0; i < 600; i++) Rend.medirCuadro(8);
ok(Rend.rend.escalon === Rend.MINIMO, 'en Ahorro no sube aunque vaya fluido');
Rend.ponerModo('alta');
ok(Rend.rend.escalon === 0 && Rend.dpr(3) === 2, '"Alta": DPR 2 fijo');
Rend.ponerModo('auto');
off();
console.log(`  cambios avisados: ${cambios.length}`);
process.exit();
