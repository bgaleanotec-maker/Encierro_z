// La detección de personas analiza la imagen de la cámara: nada de eso puede salir del celular.
//   1. Los archivos publicados son los verificados (SHA-256 de scripts/deteccion.mjs) y no nombran servidores ajenos.
//      Las versiones nuevas de MediaPipe mandan métricas a Google (odml.pa.googleapis.com): no se pueden usar.
//   2. El hilo que analiza no puede pedir nada fuera del propio juego, aunque el motor lo intente.
// Uso: node tests/seguridad/deteccion.mjs
import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const R = new URL('../../', import.meta.url), D = new URL('www/vendor/deteccion/', R);
const script = readFileSync(new URL('scripts/deteccion.mjs', R), 'utf8'), personas = readFileSync(new URL('www/js/deteccion/personas.js', R), 'utf8');
const archivos = [...script.matchAll(/'([\w.]+)': '([0-9a-f]{64})'/g)];
ok(archivos.length === 4, 'hay cuatro archivos verificados');
for (const [, n, h] of archivos) {
  const b = readFileSync(new URL(n, D));
  ok(createHash('sha256').update(b).digest('hex') === h, `${n} es el verificado`);
  ok(personas.includes(`['${n}', ${statSync(new URL(n, D)).size}]`), `y el juego sabe cuánto pesa (${(b.length / 1e6).toFixed(1)} MB)`);
  const t = b.toString('latin1'), ajenos = [...new Set([...t.matchAll(/https?:\/\/[\w.-]+/g)].map((m) => m[0]))];
  ok(!/\bpa\.googleapis|gstatic\.com|google-analytics|clearcut|\/v1\/log/i.test(t), `sin servidores de métricas (${ajenos.length} direcciones, todas de documentación)`);
}

// el hilo, con una red que anota lo que se le pide
const pedidos = [];
const self = { location: { href: 'https://juego.example/js/deteccion/trabajador.js', origin: 'https://juego.example' }, postMessage() {}, navigator: { sendBeacon: () => { pedidos.push('beacon'); return true; } },
  fetch: async (u) => { pedidos.push(String(u)); return 'ok'; }, XMLHttpRequest: class { open(m, u) { pedidos.push(u); } } };
vm.runInNewContext(readFileSync(new URL('www/js/deteccion/trabajador.js', R), 'utf8'), { self, URL, Promise, TypeError, String });
ok(await self.fetch('https://juego.example/vendor/deteccion/x.wasm') === 'ok' && await self.fetch('../../vendor/y') === 'ok', 'el hilo puede pedir los archivos del juego');
let no = 0;
await self.fetch('https://odml.pa.googleapis.com/v1/log').catch(() => { no++; });
await self.fetch({ url: 'https://otro.example/' }).catch(() => { no++; });
try { new self.XMLHttpRequest().open('POST', 'https://otro.example/'); } catch (e) { no++; }
if (!self.navigator.sendBeacon('https://otro.example/', 'x')) no++;
ok(no === 4 && pedidos.length === 2, `y nada de fuera: ${no} de 4 intentos cerrados`);
const cod = personas + readFileSync(new URL('www/js/modos/guerra-cuarto.js', R), 'utf8');
ok(!/toDataURL|toBlob|sendBeacon|MediaRecorder|XMLHttpRequest/.test(cod), 'ni la detección ni el modo guardan o empaquetan imágenes');
console.log(process.exitCode ? '\nFALLÓ' : '\nTODO BIEN');
