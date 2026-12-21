// Pruebas de www/js/net.js sin navegador: cada "página" es un worker o un proceso de Node.
//   node test-node.mjs           -> transporte local (BroadcastChannel) + PeerJS con servidor propio en 127.0.0.1
//   node test-node.mjs --local   -> solo el transporte local
// El modo PeerJS levanta server/index.js (requiere `npm install` en server/ y en tests/net/).
import { Worker } from 'node:worker_threads';
import { spawn, fork } from 'node:child_process';
import { mkdtempSync, copyFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { escenario } from './escenario.mjs';
import { escenarioSala } from './escenario-sala.mjs';

const raiz = fileURLToPath(new URL('../../', import.meta.url));
const PUERTO = 9012;

function abridor(base) {
  return () => new Promise((res, rej) => {
    const archivo = new URL('./pagina-worker.mjs', import.meta.url);
    const w = base.peer
      ? fork(fileURLToPath(archivo), { env: { ...process.env, PAGINA_DATOS: JSON.stringify(base) } })
      : new Worker(archivo, { workerData: base });
    const enviar = (m) => base.peer ? w.send(m) : w.postMessage(m);
    const pend = new Map(); let n = 0;
    w.on('error', rej);
    w.on('message', m => {
      if (m.listo) return res({
        run: (fn, ...args) => new Promise((ok, ko) => { pend.set(++n, { ok, ko }); enviar({ id: n, fn, args }); }),
        // Celular congelado: el proceso deja de correr sin avisar (en workers se silencia el canal).
        congelar: () => base.peer ? w.kill('SIGSTOP') : null,
        close: async () => { base.peer ? w.kill('SIGKILL') : await w.terminate(); }
      });
      const p = pend.get(m.id); pend.delete(m.id);
      m.ok ? p.ok(m.v) : p.ko(new Error(m.err));
    });
  });
}

async function servidorSenal() {
  const p = spawn(process.execPath, [join(raiz, 'server/index.js')], { env: { ...process.env, HOST: '127.0.0.1', PORT: String(PUERTO) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((res, rej) => {
    p.stdout.on('data', d => String(d).includes('Señalización') && res());
    p.on('exit', c => rej(new Error('El servidor de señalización terminó: ' + c)));
    setTimeout(() => rej(new Error('El servidor de señalización no arrancó')), 8000);
  });
  return p;
}

let fallos = 0;
async function caso(nombre, fn) {
  console.log(nombre);
  const t = Date.now();
  try { await fn(); console.log(`  OK (${((Date.now() - t) / 1000).toFixed(1)} s)`); }
  catch (e) { fallos++; console.error('  FALLÓ:', e.message); }
}

const baseLocal = { url: 'https://prueba.local/?net=local', netUrl: pathToFileURL(join(raiz, 'www/js/net.js')).href };
await caso('Local: pareja (máximo 2, latido, reingreso)', () => escenario(abridor(baseLocal), { modo: 'local' }));
await caso('Local: sala de 4', () => escenarioSala(abridor(baseLocal), { n: 4 }));
await caso('Local: sala de 8 (+ noveno rechazado, ráfaga a 10 Hz)', () => escenarioSala(abridor(baseLocal), { n: 8, conRafaga: true }));

if (!process.argv.includes('--local')) {
  let srv;
  try {
    srv = await servidorSenal();
    // Copia de net.js con un config.js que apunta al servidor local (lo mismo que cambiar CONFIG.peer).
    const dir = mkdtempSync(join(tmpdir(), 'net-peer-'));
    copyFileSync(join(raiz, 'www/js/net.js'), join(dir, 'net.js'));
    writeFileSync(join(dir, 'config.js'),
      `import { CONFIG as C } from ${JSON.stringify(pathToFileURL(join(raiz, 'www/js/config.js')).href)};\n` +
      `export const CONFIG = { ...C, peer: { host: '127.0.0.1', port: ${PUERTO}, path: '/', secure: false, key: 'peerjs', iceServers: [] } };\n`);
    const basePeer = { url: 'https://prueba.local/', netUrl: pathToFileURL(join(dir, 'net.js')).href, peer: true, polyfillFrom: fileURLToPath(import.meta.url) };
    await caso('PeerJS (WebRTC real, servidor propio en 127.0.0.1): pareja', () =>
      escenario(abridor(basePeer), { modo: 'peer', esperaInexistente: 10000 })); // el servidor avisa "no existe" a los ~5 s
    await caso('PeerJS: sala de 4', () => escenarioSala(abridor(basePeer), { n: 4 }));
    await caso('PeerJS: sala de 8 (+ noveno rechazado, ráfaga a 10 Hz)', () => escenarioSala(abridor(basePeer), { n: 8, conRafaga: true }));
  } catch (e) { fallos++; console.error('PeerJS: ' + e.message); }
  if (srv) srv.kill();
}

console.log(fallos ? `\n${fallos} caso(s) fallaron` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
