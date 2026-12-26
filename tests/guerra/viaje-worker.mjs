// (no es una prueba) Un celular simulado que solo usa lo que tiene una persona: abre index.html de una carpeta (www/ o el
// juego construido, tal como se publica), toca botones, arrastra y dispara, y lee la pantalla. No mira el estado del juego.
import { parentPort, workerData as D } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { instalar, el, errores } from '../juego/dom.mjs';
const corrido = D.reloj, pn = performance.now.bind(performance), dn = Date.now.bind(Date);
Object.defineProperty(performance, 'now', { value: () => pn() + corrido, configurable: true, writable: true }); Date.now = () => dn() + corrido;
instalar({ W: 411, H: 914, url: D.url, nativo: !!D.nativo, sesion: D.sesion, storage: Object.assign({ 'sv.idioma.v1': 'es' }, D.storage) });
const guardado = Object.assign({}, D.storage), si = localStorage.setItem; localStorage.setItem = (k, v) => { guardado[k] = String(v); si(k, v); };
process.on('unhandledRejection', (e) => errores.push(String(e && e.stack || e)));
const ce = console.error; console.error = (...a) => { errores.push(a.map((x) => String(x && x.stack || x)).join(' ')); ce(...a); };
const grad = { addColorStop() {} }, lienzo = el('view');
const ctx = new Proxy({}, { get: (t, k) => (k === 'canvas' ? lienzo : /^create/.test(String(k)) ? () => grad : k === 'measureText' ? () => ({ width: 10 }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : () => {}), set: () => true });
lienzo.getContext = () => ctx;
const creados = [], crear = document.createElement; document.createElement = (t) => { const e = crear(t); creados.push(e); return e; };
let abierto = ''; globalThis.open = (u) => { abierto = String(u); return {}; };
if (D.nativo) { const fijo = String(globalThis.location.href); Object.defineProperty(globalThis.location, 'href', { get: () => fijo, set: (u) => { abierto = String(u); } }); } // la app abre WhatsApp y sigue donde estaba
let tapado = false; // la página oculta no pide cuadros
setInterval(() => { if (!tapado) for (const f of globalThis.raf.splice(0)) f(performance.now()); }, 16);
for (const m of readFileSync(join(D.carpeta, 'index.html'), 'utf8').matchAll(/<script type="module" src="([^"]+)"/g)) await import(pathToFileURL(join(D.carpeta, m[1])).href);

// dónde estoy y hacia dónde miro: se lee de lo que esta página les manda a los demás, para que el que apunta «vea» al rival
let pose = null; const manda = BroadcastChannel.prototype.postMessage;
BroadcastChannel.prototype.postMessage = function (m) { if (m && typeof m.d === 'string' && m.d.includes('"t":"ps"')) try { const q = JSON.parse(m.d); if (q.d && q.d.t === 'ps' && (!q.f || q.f === 'host')) pose = q.d; /* con otra f es la del invitado, reenviada */ } catch (e) { /* otro mensaje */ } return manda.call(this, m); };

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const PANT = ['pTitulo', 'pTutorial', 'pNombre', 'pSala', 'pFin', 'pPausa', 'pPresenta', 'pApp'];
const EN = { btnWhatsapp: 'pSala', btnEmpezar: 'pSala', btnSeguir: 'pPausa', btnSalir: 'pPausa', btnOtraVez: 'pFin', btnMenuFin: 'pFin', btnPausa: 'juego' }; // en qué pantalla está cada botón
const c = {
  el, espera, errores, pantalla: () => PANT.filter((p) => !el(p).hidden).join('+') || (el('hud').hidden ? 'nada' : 'juego'),
  toca: (id) => { const b = el(id); if (b.hidden || b.disabled || (EN[id] && c.pantalla() !== EN[id])) throw new Error(`${id} no se puede tocar en ${c.pantalla()}`); b.click(); return 1; },
  modo: (m, con) => { const s = creados.find((e) => e.id === 'modosSel'); s.dispatch('click', { target: { closest: () => ({ getAttribute: (a) => (a === 'data-modo' ? m : con) }) } }); return 1; },
  escribe: (id, v) => { el(id).value = v; return 1; },
  dispara: (v) => { el('btnDisparar').dispatch(v ? 'pointerdown' : 'pointerup', { pointerId: 5 }); return 1; },
  arrastra: async (dx, dy) => { const q = el('toque'), n = 6; q.dispatch('pointerdown', { pointerId: 9, clientX: 80, clientY: 400 }); for (let i = 1; i <= n; i++) { await espera(16); q.dispatch('pointermove', { pointerId: 9, clientX: 80 + dx * i / n, clientY: 400 + dy * i / n }); } q.dispatch('pointerup', { pointerId: 9 }); return 1; },
  dentro: (id) => { const e = creados.filter((x) => x.id === id).pop(); return e && !e.hidden ? String(e.innerHTML || '') : ''; }, // lo pintado en un panel que crea el juego
  donde: () => pose, enlace: () => abierto, vida: () => Number(el('vidaTexto').textContent),
  cierra: async () => { for (const f of globalThis._wl.pagehide || []) f({}); await espera(5); return { sesion: Object.fromEntries(globalThis._sesion), storage: guardado, url: String(location.href) }; },
};
const AF = Object.getPrototypeOf(async () => {}).constructor;
parentPort.on('message', async (m) => { let r; try { r = await new AF('c', `const { ${Object.keys(c).join(', ')} } = c; ${m.js}`)(c); } catch (e) { r = { error: String(e && e.stack || e) }; } parentPort.postMessage({ id: m.id, r }); });
parentPort.postMessage({ listo: true });
