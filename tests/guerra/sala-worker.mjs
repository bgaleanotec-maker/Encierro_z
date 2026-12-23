// (no es una prueba) Salas de Guerra con varios celulares simulados: lo usan las pruebas de tests/guerra/.
import { Worker } from 'node:worker_threads';

let fallos = 0;
export const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fallos++; return !!c; };
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ws = [];
export function lanzar(url, extra) {
  const reloj = extra && extra.reloj || Math.floor(Math.random() * 4e6); // para simular una recarga: el mismo del celular que recarga
  const w = new Worker(new URL('./jugador-worker.mjs', import.meta.url), { workerData: { url, ...extra, reloj }, resourceLimits: { maxOldGenerationSizeMb: 512 }, execArgv: ['--no-warnings'] });
  ws.push(w);
  let n = 0; const pend = new Map();
  const listo = new Promise((r) => w.on('message', (m) => { if (m.listo) r(); else { pend.get(m.id)(m.r); pend.delete(m.id); } }));
  w.on('error', (e) => { console.error('hilo', e); fallos++; });
  const js = (codigo) => new Promise((r) => { const id = ++n; pend.set(id, r); w.postMessage({ id, js: codigo }); })
    .then((x) => { if (x && x.error) ok(false, 'error en la página: ' + x.error.split('\n').slice(0, 3).join(' ')); return x; });
  return { listo, js, w, reloj };
}
export async function hasta(p, expr, ms) {
  const t = Date.now(); let r;
  for (;;) { r = await p.js(`return ${expr};`); if (r || Date.now() - t > ms) return r; await espera(50); }
}
export const todos = (P, js) => Promise.all(P.map((p) => p.js(js)));
/** Sala con n jugadores ya dentro. app: también tienen la app los invitados (rifle y magnum). */
export async function sala(n, op = {}) {
  const A = lanzar('http://localhost:8080/?net=local&app=1', op.extra); await A.listo;
  const cod = await A.js(`return Co.crear('J0', ${JSON.stringify(Object.assign({ modo: 'todos', max: 8 }, op.sala))});`);
  const P = [A];
  for (let i = 1; i < n; i++) {
    const X = lanzar(`http://localhost:8080/?sala=${cod}&net=local${op.app ? '&app=1' : ''}`, op.extra); await X.listo;
    await X.js(`await Co.unirse('${cod}', 'J${i}'); return 1;`);
    P.push(X);
  }
  await Promise.all(P.map((p) => hasta(p, `Co.lista().length === ${n}`, 3000)));
  P.codigo = cod;
  return P;
}
export async function empezar(P, op) {
  if (op) await P[0].js(`Co.configurar(${JSON.stringify(op)}); return 1;`);
  await P[0].js('return Co.empezar();');
  return (await Promise.all(P.map((p) => hasta(p, `G.estado === 'juego' && Array.from(coop.jugadores.values()).every((f) => f.conPos)`, 4000)))).every(Boolean);
}
/** Vuelven todos a la sala. */
export async function aLaSala(P) { for (const p of P) await p.js('Co.volverASala(); g.salir(); bot.on = false; return 1;'); await espera(100); }
/** Corta el canal de un invitado como un cambio de wifi a datos (sin despedida). */
export async function cortar(P, i) {
  const { CONFIG } = await import('../../www/js/config.js');
  const pre = CONFIG.appId.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const ch = new BroadcastChannel(`${pre}-${P.codigo}`);
  const id = await P[i].js('return coop.myId;');
  // se escucha hasta reconocer el canal de ese invitado: manda sus poses con su dirección
  const marca = `corte${Date.now()}`;
  const dir = new Promise((r) => { ch.onmessage = ({ data }) => { if (data && data.to === 'host' && typeof data.d === 'string' && data.d.includes(marca)) r(data.from); }; });
  await P[i].js(`Co.enviar({ t: '${marca}' }); return 1;`);
  const de = await dir;
  ch.postMessage({ from: de, to: 'host', x: 'close' }); ch.postMessage({ from: 'host', to: de, x: 'close' });
  await espera(20); ch.close();
  return id;
}
export async function sinErrores(P) { const e = (await todos(P, 'return errores.map(String);')).flat(); ok(!e.length, 'sin errores en las páginas ' + (e[0] || '')); }
export async function fin() {
  console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
  await Promise.all(ws.map((w) => w.terminate()));
  process.exit(fallos ? 1 : 0);
}
