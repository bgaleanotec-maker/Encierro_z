// Prueba en navegador real (Chromium vía Playwright global) del transporte local (?net=local):
// sirve www/ en http://127.0.0.1:8091, abre varias pestañas del mismo navegador y corre escenario.mjs.
//   node tests/net/test-local.mjs
// Requiere el navegador de Playwright: npx playwright install chromium
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { escenario } from './escenario.mjs';
import { escenarioSala } from './escenario-sala.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const www = fileURLToPath(new URL('../../www/', import.meta.url));
const PUERTO = 8091;
const tipos = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json' };

const servidor = createServer(async (req, res) => {
  const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (ruta === '/__prueba.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<!doctype html><title>prueba</title>'); }
  const archivo = normalize(join(www, ruta));
  if (!archivo.startsWith(www)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(archivo); res.writeHead(200, { 'content-type': tipos[extname(archivo)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(PUERTO, '127.0.0.1');

const ayudante = await readFile(new URL('./ayudante-pagina.js', import.meta.url), 'utf8');
let navegador;
try {
  navegador = await chromium.launch();
} catch (e) {
  console.error('No hay Chromium de Playwright disponible (npx playwright install chromium).\n' + e.message.split('\n')[0]);
  servidor.close(); process.exit(2);
}
const contexto = await navegador.newContext(); // mismo contexto = BroadcastChannel compartido
const abrir = async () => {
  const p = await contexto.newPage();
  p.on('pageerror', e => console.error('  [página]', e.message));
  await p.goto(`http://127.0.0.1:${PUERTO}/__prueba.html?net=local`);
  await p.evaluate(async (codigo) => { globalThis.net = await import('/js/net.js'); (0, eval)(codigo); }, ayudante);
  return {
    run: (fn, ...args) => p.evaluate(([f, a]) => T[f](...a), [fn, args]),
    close: () => p.close()
  };
};

let codigo = 0;
console.log('Navegador: transporte local (?net=local)');
try {
  await escenario(abrir, { modo: 'local' });
  console.log('Navegador: sala de 8');
  await escenarioSala(abrir, { n: 8, conRafaga: true });
  console.log('Todo bien');
}
catch (e) { codigo = 1; console.error('FALLÓ:', e.message); }
await navegador.close(); servidor.close();
process.exit(codigo);
