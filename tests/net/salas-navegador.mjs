// Salas de verdad en un navegador de verdad: Chromium con WebRTC, el sitio (www/) y el servidor propio (servidor-salas/) corriendo
// en esta máquina. No usa internet. Comprueba lo que PeerJS de mentira no puede: congelar el juego del anfitrión como hace
// Android, un camino que no existe entre los celulares y las claves del relevo.
//
// Necesita, en cualquier carpeta fuera del proyecto: npm i miniflare@4 playwright-core @sparticuz/chromium
//   HERRAMIENTAS=/esa/carpeta node tests/net/salas-navegador.mjs        WWW=/otra/www para probar otra versión del juego
//   OUT=/carpeta guarda las capturas
import { createServer } from 'node:http';
import { createSocket } from 'node:dgram';
import { createServer as tcp, connect } from 'node:net';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const WWW = resolve(process.env.WWW || join(RAIZ, 'www')), OUT = process.env.OUT || '';
const req = createRequire(join(resolve(process.env.HERRAMIENTAS || '.'), 'x.js'));
const traer = async (n) => import(pathToFileURL(req.resolve(n)).href);
const { Miniflare } = await traer('miniflare');
const P = await traer('playwright-core'), pw = P.chromium || P.default.chromium;
const chromium = (await traer('@sparticuz/chromium')).default;

let fallos = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fallos++; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- el relevo de mentira: cuenta quién le toca la puerta
let toques = 0;
const udp = createSocket('udp4'); udp.on('message', () => { toques++; }); await new Promise((r) => udp.bind(0, '127.0.0.1', r));
const TURN = `turn:127.0.0.1:${udp.address().port}?transport=udp`;
// ---------- la API de Cloudflare de mentira
let pedidos = [];
const api = createServer((q, s) => {
  pedidos.push([q.method, q.url, q.headers.authorization]);
  s.writeHead(201, { 'Content-Type': 'application/json' });
  s.end(JSON.stringify({ iceServers: [{ urls: ['stun:stun.cloudflare.com:3478'] }, { urls: [TURN, 'turn:127.0.0.1:53?transport=udp'], username: 'temporal', credential: 'clave' }] }));
});
await new Promise((r) => api.listen(0, '127.0.0.1', r));
// ---------- el sitio
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
const sitio = createServer((q, s) => {
  const p = join(WWW, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(WWW) || !existsSync(p) || !statSync(p).isFile()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': TIPOS[extname(p)] || 'application/octet-stream' }); s.end(readFileSync(p));
});
await new Promise((r) => sitio.listen(0, '127.0.0.1', r));
const SITIO = `http://localhost:${sitio.address().port}`;
// ---------- servidor-salas/ en el mismo motor que usa Cloudflare
const mf = new Miniflare({
  modules: true, script: readFileSync(join(RAIZ, 'servidor-salas/src/index.js'), 'utf8'), compatibilityDate: '2026-06-01',
  durableObjects: { SALAS: { className: 'Salas', useSQLite: true } },
  bindings: { ORIGENES: SITIO, TURN_ID: 'id-prueba', TURN_CLAVE: 'secreto-prueba', TURN_API: `http://127.0.0.1:${api.address().port}` },
});
const salas = await mf.ready; // http://127.0.0.1:puerto/
// La línea del anfitrión con el servidor pasa por aquí para poder cortarla como la corta Android, o dejarla muda.
const pares = new Set();
const linea = tcp((a) => {
  const b = connect(+salas.port, '127.0.0.1'), x = { a, b }; pares.add(x);
  a.pipe(b); b.pipe(a, { end: false }); b.on('close', () => { if (!x.muda) a.destroy(); pares.delete(x); }); a.on('close', () => b.destroy()); a.on('error', () => {}); b.on('error', () => {});
});
await new Promise((r) => linea.listen(0, '127.0.0.1', r));
const cortar = (muda) => { for (const x of pares) { x.muda = muda; x.b.destroy(); if (!muda) x.a.destroy(); } };
// Cada celular es un navegador aparte: congelarlo (SIGSTOP a todos sus procesos) es lo que hace Android con una app en segundo plano.
const args = [...chromium.args.filter((x) => x !== '--disable-web-security'), '--disable-features=WebRtcHideLocalIpsWithMdns'];
const ejecutable = await chromium.executablePath();
const vivos = [];
async function navegador() {
  const srv = await pw.launchServer({ executablePath: ejecutable, args, headless: true }), b = await pw.connect(srv.wsEndpoint());
  const n = { srv, b, congelar: () => process.kill(-srv.process().pid, 'SIGSTOP'), seguir: () => process.kill(-srv.process().pid, 'SIGCONT') };
  vivos.push(n); return n;
}

async function celular({ relevo = true, antes, puerto = +salas.port } = {}) {
  const nav = await navegador();
  const c = await nav.b.newContext({ viewport: { width: 412, height: 915 }, locale: 'es-CO', isMobile: true, hasTouch: true });
  await c.route('**/js/config.js', async (r) => {
    const t = readFileSync(join(WWW, 'js/config.js'), 'utf8').replace(/peer: null/, `peer: ${JSON.stringify({ host: '127.0.0.1', port: puerto, path: '/', secure: false })}`)
      .replace(/relevo: ""/, `relevo: ${JSON.stringify(relevo ? new URL('/relevo', salas).href : '')}`);
    await r.fulfill({ contentType: 'text/javascript', body: t });
  });
  await c.addInitScript(() => {
    if (!localStorage.getItem('sv.ajustes.v1')) localStorage.setItem('sv.ajustes.v1', JSON.stringify({ nombre: 'Ana' }));
    const P = RTCPeerConnection; window.__pcs = [];
    window.RTCPeerConnection = class extends P { constructor(o) { super(window.__solo ? Object.assign({}, o, { iceTransportPolicy: 'relay' }) : o); window.__pcs.push(o); } };
  });
  if (antes) await c.addInitScript(antes);
  const p = await c.newPage(); p.nav = nav;
  p.on('pageerror', (e) => console.log('    [página] ' + e.message));
  return p;
}
const visible = (p, id) => p.evaluate((i) => { const e = document.getElementById(i); return !!e && !e.hidden && e.getClientRects().length > 0; }, id);
const hasta = async (f, ms) => { const t = Date.now(); for (;;) { if (await f()) return Date.now() - t; if (Date.now() - t > ms) return -1; await espera(100); } };
const letras = (p, id) => p.evaluate((i) => (document.getElementById(i) || {}).textContent || '', id);
async function mayor(p) { await p.evaluate(() => { for (const b of document.querySelectorAll('button')) if (/tengo 18|Sí, soy|18 años o más|Jugar con destellos/i.test(b.textContent)) b.click(); }); await espera(250); await p.evaluate(() => { for (const b of document.querySelectorAll('button')) if (/Jugar con destellos/i.test(b.textContent)) b.click(); }); }
const foto = async (p, n) => { if (!OUT) return; await p.bringToFront(); await p.screenshot({ path: join(OUT, n + '.png'), timeout: 15000 }).catch((e) => console.log('    sin captura: ' + e.message.split('\n')[0])); };
async function anfitrion(op) {
  const p = await celular(Object.assign({ puerto: linea.address().port }, op));
  await p.goto(`${SITIO}/?app=1`); await espera(700); await mayor(p);
  await p.evaluate(() => document.getElementById('btnCoop').click()); await espera(200);
  await p.evaluate(() => { document.getElementById('inNombre').value = 'Ana'; document.getElementById('formNombre').requestSubmit(); });
  const ms = await hasta(() => visible(p, 'pSala'), 12000);
  return { p, codigo: await letras(p, 'salaCodigo'), ms };
}
async function invitado(codigo, op) {
  const p = await celular(op);
  await p.goto(`${SITIO}/?sala=${codigo}&invitado=1`); await espera(700); await mayor(p);
  await p.evaluate(() => { document.getElementById('inNombre').value = 'Beto'; document.getElementById('formNombre').requestSubmit(); });
  return p;
}
const cual = (process.argv[2] || '').split(',').filter(Boolean);
async function caso(n, nombre, fn) { if (cual.length && !cual.includes(n)) return; console.log(`${n}. ${nombre}`); try { await fn(); } catch (e) { ok(false, String(e.stack || e).split('\n').slice(0, 3).join(' | ')); } for (const n of vivos.splice(0)) { try { n.seguir(); } catch (e) { /* ya cerrado */ } await n.srv.kill(); } }

await caso('entrar', 'dos celulares se unen por el enlace', async () => {
  const a = await anfitrion(); ok(a.ms >= 0 && /^[A-Z0-9]{8}$/.test(a.codigo), `la sala se crea en ${a.ms} ms`);
  const b = await invitado(a.codigo);
  const ms = await hasta(() => visible(b, 'pSala'), 15000); ok(ms >= 0, `el amigo entra en ${ms} ms`);
  ok((await letras(a.p, 'mdSala')).includes('Beto'), 'el anfitrión lo ve en la lista');
  await mayor(a.p); await espera(300); await foto(a.p, 'sala-entro');
});
await caso('guerra', 'la sala de Guerra: dice primero que falta un amigo y no salen zombis detrás', async () => {
  const p = await celular(); await p.goto(`${SITIO}/?app=1`); await espera(700); await mayor(p);
  await p.evaluate(async () => { (await import('/js/lobby.js')).elegir({ modo: 'cuarto' }); document.getElementById('btnCoop').click(); });
  await espera(400); await p.evaluate(() => document.getElementById('formNombre').requestSubmit());
  ok(await hasta(() => visible(p, 'pSala'), 12000) >= 0, 'sala de Guerra creada'); await espera(1500);
  ok(await p.evaluate(async () => (await import('/js/enemies.js')).enemigos.length) === 0, 'sin zombis detrás');
  const y = await p.evaluate(() => ['salaEstado', 'btnWhatsapp', 'salaCodigo', 'mdSala'].map((i) => document.getElementById(i).getBoundingClientRect().top));
  ok(y.every((v, i) => !i || v > y[i - 1]), 'orden: qué falta, invitar, código, opciones'); ok(!(await visible(p, 'btnEmpezar')), 'Empezar aparece solo cuando hay con quién');
  await mayor(p); await espera(300); await foto(p, 'sala-guerra');
  await p.evaluate(() => document.getElementById('btnSalaCancelar').click()); await espera(1500);
  ok(await p.evaluate(async () => (await import('/js/enemies.js')).enemigos.length) > 0, 'en el menú siguen los de adorno');
});
const queDice = async (p) => (await letras(p, 'nombreEstado')) + ' | ' + (await letras(p, 'nombreError')) + ' | ' + (await letras(p, 'presAviso'));
for (const [n, nombre, corta] of [
  ['whatsapp', 'el amigo toca el enlace con el juego del anfitrión congelado (está en WhatsApp)', false],
  ['linea', 'lo mismo, y además Android le cortó la línea con el servidor (Android 14 en adelante)', true]]) await caso(n, nombre, async () => {
  const a = await anfitrion(); a.p.nav.congelar(); if (corta) cortar(false);
  const b = await invitado(a.codigo), t0 = Date.now();
  const aviso = await hasta(async () => /no está en el juego/.test(await queDice(b)), 20000);
  ok(aviso >= 0, `le dice que quien invitó no está en el juego (a los ${aviso} ms)`); if (corta) { await mayor(b); await espera(300); await foto(b, 'invitado-esperando'); }
  await espera(3000); ok(!(await visible(b, 'pPresenta')), 'no se rinde ni pide otro enlace' + ((await visible(b, 'pPresenta')) ? ': ' + await queDice(b) : ''));
  a.p.nav.seguir();
  const ms = await hasta(() => visible(b, 'pSala'), 20000); ok(ms >= 0, `al volver el anfitrión, entra solo en ${ms} ms (llevaba ${Math.round((Date.now() - t0 - Math.max(0, ms)) / 1000)} s)`);
});
await caso('muda', 'la línea del anfitrión murió sin que su celular se entere: al volver al juego, la sala se renueva', async () => {
  const a = await anfitrion();
  const ver = (h) => a.p.evaluate((v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  await ver(true); cortar(true); await espera(8500); await ver(false); await espera(1500);
  const b = await invitado(a.codigo);
  const ms = await hasta(() => visible(b, 'pSala'), 20000); ok(ms >= 0, `el amigo entra en ${ms} ms`);
});
await caso('ruta', 'las dos redes no se dejan unir: se dice esa causa, no «No encontramos esa sala»', async () => {
  const a = await anfitrion({ relevo: false });
  const b = await invitado(a.codigo, { relevo: false, antes: () => { window.__solo = true; } });
  const ms = await hasta(async () => /no se dejan unir/.test(await letras(b, 'nombreError')), 70000);
  ok(ms >= 0, `el amigo lee la causa a los ${Math.round(ms / 1000)} s`); ok(await visible(b, 'btnNombreRed'), 'y tiene el botón para ver por qué'); await foto(b, 'invitado-sin-ruta');
});
await caso('relevo', 'las claves del relevo llegan al juego sin que la clave de verdad salga del servidor', async () => {
  const antes = toques; pedidos = [];
  const a = await anfitrion(); const b = await invitado(a.codigo);
  ok(await hasta(() => visible(b, 'pSala'), 15000) >= 0, 'se unen igual con el relevo puesto');
  const ice = await b.evaluate(() => window.__pcs.at(-1).iceServers);
  const urls = ice.flatMap((s) => [].concat(s.urls));
  ok(urls.includes(TURN) && ice.some((s) => s.username === 'temporal'), 'el juego usa las claves temporales'); ok(!urls.some((u) => /:53\b/.test(u)), 'sin el puerto 53, que el navegador bloquea');
  ok(toques > antes, `el celular le tocó la puerta al relevo (${toques - antes} veces)`);
  ok(pedidos.length === 2 && pedidos.every((x) => x[2] === 'Bearer secreto-prueba' && x[0] === 'POST'), 'el servidor pidió una clave por celular');
  ok(!(await b.evaluate(() => JSON.stringify(window.__pcs))).includes('secreto-prueba'), 'la clave de verdad no llega al celular');
  const r = await mf.dispatchFetch(new URL('/relevo', salas), { headers: { Origin: 'https://otro.example' } }); ok(r.status === 403, 'desde otra página no se entregan claves');
});
await caso('cierre', 'Android cerró el juego del anfitrión: al abrirlo vuelve la misma sala y el enlace enviado sirve', async () => {
  const a = await anfitrion(); const c = a.p.context();
  await a.p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await a.p.close({ runBeforeUnload: false });
  const p = await c.newPage(); await p.goto(`${SITIO}/?app=1`); await espera(500); await mayor(p);
  const ms = await hasta(async () => (await visible(p, 'pSala')) && (await letras(p, 'salaCodigo')) === a.codigo, 20000); ok(ms >= 0, `misma sala en ${ms} ms`);
  const b = await invitado(a.codigo); ok(await hasta(() => visible(b, 'pSala'), 15000) >= 0, 'el amigo entra con el enlace de antes');
  await p.evaluate(() => document.getElementById('btnSalaCancelar').click()); await espera(300); await p.reload(); await espera(1500);
  ok(!(await visible(p, 'pSala')), 'si la canceló, no vuelve sola');
});
await caso('prueba', 'la pantalla «¿Por qué no conecta?»', async () => {
  const p = await celular({ relevo: false }); await p.goto(`${SITIO}/?red=1`);
  ok(await hasta(() => p.evaluate(() => { const e = document.getElementById('redInforme'); return !!e && !e.hidden; }), 25000) >= 0, 'da un resultado'); await foto(p, 'prueba-conexion');
  const x = await letras(p, 'redInforme'); console.log(x.replace(/^/gm, '      ')); ok(/salas: sí/.test(x), 've el servidor de salas'); ok(!/\d+\.\d+\.\d+\.\d+/.test(x.replace(/Chrome\S*/g, '')), 'sin direcciones IP');
});
linea.close(); await mf.dispose(); udp.close(); api.close(); sitio.close();
console.log(fallos ? `\n${fallos} con fallos` : '\nTodo bien'); process.exit(fallos ? 1 : 0);
