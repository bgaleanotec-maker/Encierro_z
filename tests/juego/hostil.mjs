// Prueba hostil con semilla fija: un "mono" que toca todo, a destiempo y con varios dedos, sobre el árbol real de
// www/index.html (dom-real.mjs). Después de cada acción revisa que no haya estados imposibles.
//   1. mono: Solo y Polígono en cada escenario, con y sin cámara, en la app y en la web;
//   2. doble toque en cada botón de cada pantalla; 3. 50 partidas seguidas buscando fugas.
// Uso: node tests/juego/hostil.mjs            (semillas fijas, menos de 60 s)
//      SEMILLA=77 node tests/juego/hostil.mjs (otra semilla)   PASOS=4000 (más largo)   VER=1 (errores con detalle)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

if (isMainThread) {
  const S = +(process.env.SEMILLA || 20261222), PASOS = +(process.env.PASOS || 500);
  const tareas = [
    ...['casa', 'apagon', 'cuarentena', 'hospital', 'niebla'].map((esc, i) => ({ que: 'mono', esc, semilla: S + i, pasos: PASOS, camara: i % 2 ? 'si' : 'lenta', nativo: i % 2 === 1, W: 360, H: 640 })),
    { que: 'mono', esc: '', semilla: S + 10, pasos: PASOS, camara: 'no', W: 640, H: 360 },
    { que: 'mono', esc: 'casa', semilla: S + 11, pasos: PASOS, camara: 'negada', W: 320, H: 568 },
    { que: 'mono', esc: 'apagon', semilla: S + 12, pasos: PASOS, camara: 'lenta', nativo: true, W: 412, H: 915, idioma: 'en-US' },
    { que: 'dobles', semilla: S + 20, camara: 'lenta', W: 360, H: 640 },
    { que: 'fugas', semilla: S + 30, camara: 'si', W: 360, H: 640 },
  ];
  if (process.env.UNA) tareas.splice(0, tareas.length, tareas[+process.env.UNA]); // solo una tarea (0…9)
  const t0 = Date.now();
  let mal = 0;
  const correr = (d) => new Promise((res) => {
    const w = new Worker(new URL(import.meta.url), { workerData: d });
    let r = null;
    const tope = setTimeout(() => { r = { fallos: [`no terminó en ${d.que === 'mono' ? 30 + PASOS / 20 : 60} s (¿bucle sin fin?)`], nota: '' }; w.terminate(); }, d.que === 'mono' ? 30000 + PASOS * 50 : 60000);
    w.on('message', (m) => { r = m; });
    w.on('error', (e) => { r = { fallos: ['se cayó: ' + (e.stack || e)], nota: '' }; });
    w.on('exit', () => { clearTimeout(tope); res(r || { fallos: ['terminó sin informe'], nota: '' }); });
  });
  for (let i = 0; i < tareas.length; i += 2) { // de a dos: el equipo es compartido
    const l = tareas.slice(i, i + 2);
    const rs = await Promise.all(l.map(correr));
    rs.forEach((r, k) => {
      const d = l[k], n = `${d.que} ${d.esc || ''} ${d.W}×${d.H} cámara ${d.camara}${d.nativo ? ' app' : ''} (semilla ${d.semilla})`;
      console.log((r.fallos.length ? '  ✗ ' : '  ✓ ') + n + ' · ' + r.nota);
      for (const f of r.fallos.slice(0, 12)) console.log('      ' + f);
      mal += r.fallos.length;
    });
  }
  console.log(mal ? `\n${mal} fallo(s)` : `\nTodo bien (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  process.exit(mal ? 1 : 0);
}

// ------------------------------------------------------------------ un hilo = un celular
const d = workerData;
const D = await import('./dom-real.mjs');
const { $, tocar, despachar, avanzar, reloj, errores, lienzo } = D;

const cam = { pista: null };
function camaraFalsa(modo) {
  if (modo === 'no') return null;
  const nuevaPista = () => { const oy = []; return { stop() {}, addEventListener: (t, f) => oy.push(f), _fin: () => oy.forEach((f) => f()), getSettings: () => ({ deviceId: 'a' }), getCapabilities: () => ({}), applyConstraints: async () => {}, label: 'camera2 0, facing back' }; };
  return {
    getUserMedia: () => new Promise((ok, no) => {
      const fin = () => {
        if (modo === 'negada') { const e = new Error('x'); e.name = 'NotAllowedError'; no(e); return; }
        const p = nuevaPista(); cam.pista = p; ok({ getTracks: () => [p], getVideoTracks: () => [p] });
      };
      if (modo === 'si') fin(); else setTimeout(fin, 900); // lenta: el permiso o la apertura tarda
    }),
    enumerateDevices: async () => [],
  };
}
const storage = { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: d.que === 'fugas', avisoLuz: d.que === 'fugas' }) };
if (d.esc) storage['sv.ambiente.v1'] = JSON.stringify({ escenario: d.esc });
D.instalar({ W: d.W, H: d.H, semilla: d.semilla, nativo: d.nativo, idioma: d.idioma, camara: camaraFalsa(d.camara), storage });
const video = $('cam');
Object.defineProperty(video, 'currentTime', { get: () => reloj.t / 1000 });
video.videoWidth = 1280; video.videoHeight = 720;
await import('../../www/js/main.js');
await avanzar(200);
const { G, Z, aim } = globalThis.__juego;
const Cb = await import('../../www/js/combate.js');
const Gr = await import('../../www/js/granadas.js');
const Cal = await import('../../www/js/calibracion.js');
const Cuenta = await import('../../www/js/cuenta.js');
const doc = globalThis.document;

const fallos = [], vistos = new Set();
let ultima = '', paso = 0;
const historia = []; // últimas acciones, para reproducir (HISTORIA=1)
function falla(m) { const k = m.replace(/[\d.]+/g, '#'); if (vistos.has(k)) return; vistos.add(k); fallos.push(`paso ${paso}, tras "${ultima}": ${m}${process.env.HISTORIA ? '\n        ' + historia.join('\n        ') : ''}`); }

// capas de arriba abajo: la primera visible recibe los toques
const CAPAS = ['.aviso-luces', '.tnd-dlg', '.crec-capa', '.cal-capa', '.tnd-capa', '.pol-caja', '.pantalla', '#hud'];
function capaArriba() { for (const s of CAPAS) for (const e of doc.querySelectorAll(s)) if (e.visible) return e; return null; }
const TOCABLE = 'button, a, summary, select, input, [role="radio"]';
function tocables() { const c = capaArriba(); return c ? c.querySelectorAll(TOCABLE).filter((b) => b.visible && !b.disabled) : []; }
const nombre = (b) => (b.id ? '#' + b.id : b.localName + '.' + b.className.replace(/ /g, '.')) + (b.textContent ? ` "${b.textContent.trim().slice(0, 24)}"` : '');

// ------------------------------------------------------------------ reglas que siempre se cumplen
const manejados = new Set();
function conManejador(b) {
  if (b.localName === 'a' || b.localName === 'summary' || b.id === 'inNombre') return true;
  if (b.closest('form') && b.type === 'submit') return true;
  for (let n = b; n && n !== doc; n = n.parentNode) if (['click', 'pointerdown', 'change', 'input'].some((t) => (n._oy[t] || []).length || typeof n['on' + t] === 'function')) return true;
  return false;
}
function revisar() {
  for (const e of errores.splice(0)) falla('error: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ').replace(/file:\S*www\/js\//g, ''));
  for (const [k, n] of lienzo.nan) falla(`dibujo con un valor imposible (${n} veces): ${k}`);
  lienzo.nan.clear();
  const pant = doc.querySelectorAll('.pantalla').filter((p) => p.visible);
  if (pant.length > 1) falla('dos pantallas a la vez: ' + pant.map((p) => p.id));
  for (const k of ['hp', 'puntos', 'oleada', 'ads', 'kick', 'shake', 'retroP', 'retroY', 'mult', 'dolor', 'cambioK']) if (!Number.isFinite(G[k])) falla(`G.${k} = ${G[k]}`);
  for (const k of ['yaw', 'pitch', 'roll', 'dragYaw', 'dragPitch']) if (!Number.isFinite(aim[k])) falla(`aim.${k} = ${aim[k]}`);
  if (G.hp < 0 || G.hp > G.max) falla(`vida ${G.hp}`);
  if (G.puntos < 0 || G.porGenerar < 0) falla(`puntos ${G.puntos}, por generar ${G.porGenerar}`);
  for (const w of G.inv) if (!(w.cargador >= 0 && w.cargador <= w.def.cargador) || !(w.reserva >= 0)) falla(`${w.def.id}: cargador ${w.cargador}/${w.def.cargador}, reserva ${w.reserva}`);
  const C = Cb.C;
  if (C.vidas < 0 || C.vendas < 0 || C.botiquines < 0 || Gr.inv.granadas < 0 || Gr.inv.bengalas < 0) falla(`contadores negativos: ${[C.vidas, C.vendas, C.botiquines, Gr.inv.granadas, Gr.inv.bengalas]}`);
  for (const e of Z.enemigos) if (!Number.isFinite(e.d) || !Number.isFinite(e.a) || !Number.isFinite(e.hp)) falla('zombi con posición o vida que no es un número');
  if (Z.enemigos.length > 80) falla(`${Z.enemigos.length} zombis en la lista`);
  const capa = capaArriba();
  if (G.estado === 'juego') {
    if (pant.length) falla('jugando con una pantalla encima: ' + pant[0].id);
    if (Cal.cal.activa) falla('jugando con la calibración encima');
    if (!$('hud').visible) falla('jugando sin HUD');
    if ($('pTienda') && $('pTienda').visible) falla('jugando con la tienda encima');
  } else if (!capa || capa.id === 'hud') {
    // en "fin" hay 0,9 s de espera antes de la pantalla final
    if (G.estado !== 'fin') { sinSalida++; if (sinSalida > 25) falla(`estado "${G.estado}" sin ninguna pantalla que tocar`); return; }
  }
  sinSalida = 0;
  for (const e of doc._todos()) { // textos rotos a la vista
    if (e.childNodes.length === 1 && e.childNodes[0].nodeType === 3 && /\bNaN\b|undefined|\[object|\{\w+\}/.test(e.childNodes[0].data) && !['script', 'style'].includes(e.localName) && e.visible) falla(`texto roto en ${nombre(e)}`);
  }
  if (capa) for (const b of tocables()) { if (manejados.has(b)) continue; manejados.add(b); if (!conManejador(b)) falla('botón sin manejador: ' + nombre(b)); if (!(b.textContent.trim() || b.getAttribute('aria-label') || b.closest('label') || doc.querySelector(`label[for="${b.id}"]`))) falla('botón sin nombre accesible: ' + nombre(b)); }
}
let sinSalida = 0;

// ------------------------------------------------------------------ dedos
const dedos = new Map(); let sigDedo = 10;
const r = D.azar(d.semilla ^ 0x5bd1e995);
const de = (l) => l[Math.floor(r() * l.length)];
function soltarDedos() { for (const [id, el] of dedos) despachar(el, 'pointerup', { pointerId: id, clientX: r() * innerWidth, clientY: r() * innerHeight }); dedos.clear(); }

const ACC = {
  boton() { const b = de(tocables()); if (!b) return 'nada'; const t = nombre(b); // casi nunca se sale de la partida por la pausa
    if (/btnSalir|btnMenuFin|btnPausa/.test(b.id) && r() < 0.6) return 'nada';
    if (b.localName === 'select') { const o = b.querySelectorAll('option'); b.value = de(o).value; despachar(b, 'change'); return 'elegir ' + t; }
    if (b.localName === 'input' && b.type === 'range') { b.value = String(+b.getAttribute('min') + r() * (b.getAttribute('max') - b.getAttribute('min'))); despachar(b, 'input'); despachar(b, 'change'); return 'mover ' + t; }
    tocar(b); if (r() < 0.25) { tocar(b); return 'doble toque ' + t; } return 'tocar ' + t; },
  dedoBaja() { const h = ['btnDisparar', 'btnApuntar', 'btnGranada', 'btnVendar', 'btnBotiquin', 'btnRecargar', 'btnBengala', 'btnGolpe', 'toque', 'toque'];
    if (capaArriba() !== $('hud')) return 'nada'; const el = $(de(h)); if (!el || !el.visible) return 'nada'; const id = sigDedo++; dedos.set(id, el);
    despachar(el, 'pointerdown', { pointerId: id, clientX: r() * innerWidth, clientY: r() * innerHeight }); return 'dedo en ' + el.id; },
  dedoMueve() { const l = [...dedos]; if (!l.length) return 'nada'; const [id, el] = de(l); for (let i = 0; i < 3; i++) despachar(el, 'pointermove', { pointerId: id, clientX: r() * innerWidth, clientY: r() * innerHeight }); return 'mover dedo'; },
  dedoSube() { const l = [...dedos]; if (!l.length) return 'nada'; const [id, el] = de(l); dedos.delete(id); const t = de(['pointerup', 'pointerup', 'pointercancel', 'lostpointercapture']); despachar(el, t, { pointerId: id, clientX: r() * innerWidth, clientY: r() * innerHeight }); return t + ' en ' + el.id; },
  arma() { const b = de(doc.querySelectorAll('.arma')); if (capaArriba() !== $('hud') || !b.visible) return 'nada'; tocar($('btnRecargar')); tocar(b); return 'cambiar de arma recargando'; },
  pausas() { if (G.estado !== 'juego') return 'nada'; for (let i = 0; i < 3; i++) { tocar($('btnPausa')); tocar($('btnSeguir')); } return 'pausar y seguir rápido'; },
  rotar() { D.rotar(); return 'rotar'; },
  esconder() { D.esconder(true); if (r() < 0.5) soltarDedos(); D.esconder(false); return 'ir a otra app y volver'; },
  tecla() { const c = de(['Escape', 'KeyR', 'KeyQ', 'KeyE', 'Digit2', 'Digit4', 'KeyG', 'KeyB', 'KeyV', 'KeyX']); despachar(doc.body, 'keydown', { code: c, key: c }); despachar(doc.body, 'keyup', { code: c, key: c }); return 'tecla ' + c; },
  giro() { D.ventana._llamar(D.evento('deviceorientation', { alpha: r() * 360, beta: r() * 360 - 180, gamma: r() * 180 - 90 })); return 'girar el celular'; },
  sacudir() { D.ventana._llamar(D.evento('devicemotion', { accelerationIncludingGravity: { x: 40, y: 0, z: 0 } })); D.ventana._llamar(D.evento('devicemotion', { accelerationIncludingGravity: { x: 1, y: 1, z: 1 } })); return 'sacudir'; },
  golpe() { if (G.estado !== 'juego') return 'nada'; G.hp = Math.min(G.hp, 1 + r() * 30); for (const e of Z.enemigos.slice(0, 3)) e.d = 1.2; return 'zombis encima'; },
  perderCamara() { if (cam.pista) cam.pista._fin(); return 'Android quita la cámara'; },
  esperar() { return 'esperar'; },
};
const PESOS = [['boton', 9], ['dedoBaja', 8], ['dedoMueve', 4], ['dedoSube', 7], ['arma', 3], ['pausas', 1], ['rotar', 1], ['esconder', 1], ['tecla', 2], ['giro', 3], ['sacudir', 1], ['golpe', 2], ['perderCamara', 0.3], ['esperar', 3]];
const TOTAL = PESOS.reduce((s, x) => s + x[1], 0);
function accion() { let k = r() * TOTAL; for (const [n, p] of PESOS) { if ((k -= p) < 0) return ACC[n]; } return ACC.esperar; }

const cuenta = { partidas: 0, fines: 0, poligono: 0 };
async function mono(n) {
  await alJuego(); cuenta.partidas++; // cada escenario empieza con una partida sola y a la mitad pasa al Polígono
  let antes = G.estado;
  for (paso = 1; paso <= n; paso++) {
    if (paso === n >> 1) {
      await alTitulo(); ultima = 'entrar al Polígono';
      tocar(doc.querySelectorAll('button').find((x) => x.dataset.modo === 'poligono')); await avanzar(100, 34);
      for (let i = 0; i < 6 && capaArriba() && capaArriba().classList.contains('crec-capa'); i++) { tocar(capaArriba().querySelector('.btn.primario')); await avanzar(1200, 50); }
      tocar(doc.querySelector('.pol-nivel')); await avanzar(200, 34); revisar(); antes = 'titulo';
    }
    ultima = accion()();
    historia.push(`${paso} ${ultima} → ${G.estado}`); if (historia.length > 30) historia.shift();
    const espera = r();
    await avanzar(espera < 0.5 ? 17 : espera < 0.85 ? 150 : 1300, 34);
    if (G.estado === 'juego' && antes !== 'juego' && antes !== 'pausa') { cuenta.partidas++; if (G.modo && G.modo.id === 'poligono') cuenta.poligono++; }
    if (G.estado === 'fin' && antes !== 'fin') cuenta.fines++;
    antes = G.estado;
    revisar();
    if (paso % 40 === 0) { soltarDedos(); await avanzar(100, 34); ultima = 'soltar todos los dedos'; if (G.gatillo) falla('quedó disparando sin ningún dedo en la pantalla'); if (Gr.mano.activo) falla('quedó la granada en la mano sin ningún dedo'); if (Cb.C.curando) falla('quedó curándose sin ningún dedo'); }
    // que las pantallas sin salida rápida no se coman la prueba
    if (G.estado === 'titulo' && r() < 0.5) { const b = tocables().filter((x) => x.dataset.con === 'solo' || x.dataset.pol === 'nivel'); if (b.length) { ultima = 'entrar a jugar'; tocar(de(b)); await avanzar(200, 34); revisar(); } }
  }
  return `${n} acciones, ${cuenta.partidas} partidas (${cuenta.poligono} de Polígono), ${cuenta.fines} terminadas`;
}

// ------------------------------------------------------------------ camino corto a una partida sola
async function cerrarCapas() { // tarjetas de permiso, calibración y tutorial: la respuesta más corta
  for (let i = 0; i < 40 && G.estado !== 'juego'; i++) {
    const c = capaArriba();
    if (c && c.classList.contains('crec-capa')) tocar(c.querySelector(i > 5 ? '.btn.texto' : '.btn.primario')); // con la cámara negada: Seguir sin cámara
    else if (c && c.classList.contains('cal-capa')) tocar($('calSaltar'));
    else if (c && c.id === 'pTutorial') tocar($('tutSaltar'));
    await avanzar(300, 50);
  }
}

async function dobles() {
  let n = 0;
  const edad = doc.querySelector('.edad-capa'); if (edad) { tocar(edad.querySelectorAll('button')[0]); await avanzar(100, 34); } // «Sí, tengo 18 o más»
  const luces = doc.querySelector('.aviso-luces:not(.edad-capa)'); if (luces) { tocar(luces.querySelectorAll('button')[1]); }
  // Un toque rápido después de otro no puede perderse (disparar a toques y tocar Pausa, por ejemplo).
  const uno = async (b, donde) => {
    const oy = []; const q = () => oy.push(1);
    b.addEventListener('click', q); ultima = `doble toque ${nombre(b)} en ${donde}`; paso++;
    if (!b.visible) return;
    despachar($('toque'), 'touchend', { pointerId: 99 }); // toque reciente en otra parte
    tocar(b); b.removeEventListener('click', q);
    if (!oy.length && b.localName !== 'select' && b.localName !== 'input') falla('el toque rápido se pierde: ' + nombre(b));
    if (b.visible) tocar(b);
    await avanzar(250, 34); revisar(); n++;
  };
  const pantallas = {
    'el título': async () => { await alTitulo(); },
    'la pausa': async () => { await alJuego(); tocar($('btnPausa')); await avanzar(50, 34); },
    'el fin': async () => { await alJuego(); G.hp = 0.5; Cb.C.vidas = 1; for (const e of Z.enemigos) e.d = 1; for (let i = 0; i < 200 && !$('pFin').visible; i++) { if (G.estado === 'juego') { G.hp = 1; Cb.C.vidas = Math.min(1, Cb.C.vidas); Cb.C.sangrado = true; } await avanzar(200, 50); } },
    'el juego': async () => { await alJuego(); },
    'crear sala': async () => { await alTitulo(); const b = doc.querySelectorAll('button').find((x) => x.dataset.con === 'amigos'); tocar(b); await avanzar(50, 34); },
    'el polígono': async () => { await alTitulo(); tocar(doc.querySelectorAll('button').find((x) => x.dataset.modo === 'poligono')); await avanzar(50, 34); for (let i = 0; i < 6 && capaArriba() && capaArriba().classList.contains('crec-capa'); i++) { tocar(capaArriba().querySelector('.btn.primario')); await avanzar(1200, 50); } },
    'el tutorial': async () => { await alTitulo(); const s = (await import('../../www/js/settings.js')).settings; s.tutorialVisto = false; tocar(doc.querySelectorAll('button').find((x) => x.dataset.con === 'solo')); await avanzar(1500, 50); },
  };
  for (const [donde, ir] of Object.entries(pantallas)) {
    await ir();
    const capa = capaArriba(), lista = tocables().length;
    if (!capa || !lista) { falla(`no se llegó a ${donde}`); continue; }
    for (let i = 0; i < lista; i++) {
      await ir();
      const b = tocables()[i];
      if (b && !(b.localName === 'a')) await uno(b, donde);
    }
  }
  return `${n} botones con doble toque en ${Object.keys(pantallas).length} pantallas`;
}
async function alTitulo() {
  soltarDedos();
  for (let i = 0; i < 60; i++) {
    const c = capaArriba();
    if (c && c.id === 'pTitulo') { const a = $('ajustesTitulo'); if (a) a.open = false; return; }
    if (c) {
      const b = c.querySelector('[data-pol="menu"]') || c.querySelector('[data-pol="volver"]') || c.querySelector('[data-acc="dlg-no"]') || c.querySelector('[data-acc="fin-gratis"]') || c.querySelector('[data-acc="cerrar"]') || c.querySelector('[data-carr="cerrar"]')
        || (c.classList.contains('crec-capa') || c.classList.contains('aviso-luces') ? c.querySelector('.btn.primario') : null) || (c.classList.contains('cal-capa') ? $('calSaltar') : null)
        || { pTutorial: $('tutSaltar'), pPausa: $('btnSalir'), pFin: $('btnMenuFin'), pNombre: $('btnNombreVolver'), pSala: $('btnSalaCancelar'), pApp: $('btnAppCerrar'), pReto: c.querySelector('.btn.texto'), hud: $('btnPausa') }[c.id];
      if (b) tocar(b);
    }
    await avanzar(300, 50);
  }
  falla('no se puede volver al título');
}
async function alJuego() {
  await alTitulo();
  tocar(doc.querySelectorAll('button').find((x) => x.dataset.con === 'solo'));
  await avanzar(100, 34); await cerrarCapas();
  if (G.estado !== 'juego') falla('no arrancó la partida sola');
}

async function fugas() {
  const foto = () => ({ oy: D.cuentaOyentes.n, ...D.temporizadores(), nodos: [...doc._todos()].length });
  let base = null;
  for (let i = 0; i < 50; i++) {
    paso = i; ultima = `partida ${i + 1}`;
    if (G.estado === 'fin') tocar($('btnOtraVez')); else await alJuego();
    await avanzar(200, 50); await cerrarCapas();
    if (G.puntos !== 0 || G.bajas !== 0 || G.hp !== 100 || G.oleada !== 1 || Cb.C.vidas !== Cb.C.vidasMax || G.recargaT >= 0 || G.gatillo || Gr.inv.granadas < 2 || Cb.C.brazo || Cb.C.pierna || Cb.C.sangrado) falla(`la partida ${i + 1} empezó con restos de la anterior: ${JSON.stringify({ p: G.puntos, b: G.bajas, hp: G.hp, o: G.oleada, v: Cb.C.vidas, r: G.recargaT })}`);
    // ensuciar: herir, recargar, granada en la mano, dedo puesto y morir así
    Cb.C.brazo = Cb.C.sangrado = true; G.inv[0].cargador = 3; tocar($('btnRecargar')); despachar($('btnDisparar'), 'pointerdown', { pointerId: 5 }); despachar($('btnGranada'), 'pointerdown', { pointerId: 6 });
    G.puntos = 500; await avanzar(400, 50); Cb.C.vidas = 1; G.hp = 0.2;
    for (let k = 0; k < 60 && G.estado !== 'fin'; k++) { G.hp = Math.min(G.hp, 0.2); Cb.C.sangrado = true; await avanzar(100, 50); }
    if (G.estado !== 'fin') falla('la partida no terminó');
    despachar($('btnDisparar'), 'pointerup', { pointerId: 5 }); despachar($('btnGranada'), 'pointercancel', { pointerId: 6 });
    await avanzar(1200, 50); revisar();
    if (i % 5 === 4) { tocar($('btnMenuFin')); await avanzar(300, 50); }
    if (i === 9) { await avanzar(7000, 100); base = foto(); }
  }
  if (G.estado === 'titulo') { await alJuego(); }
  await avanzar(100, 50);
  tocar($('btnPausa')); tocar($('btnSalir')); await avanzar(7000, 100);
  const fin = foto();
  if (fin.oy > base.oy + 2) falla(`oyentes: ${base.oy} tras 10 partidas y ${fin.oy} tras 50`);
  if (fin.sueltos + fin.intervalos > base.sueltos + base.intervalos + 2) falla(`temporizadores vivos: ${JSON.stringify(base)} y luego ${JSON.stringify(fin)}`);
  if (fin.nodos > base.nodos + 30) falla(`elementos en la página: ${base.nodos} y luego ${fin.nodos}`);
  return `50 partidas; oyentes ${base.oy} → ${fin.oy}, temporizadores ${base.sueltos + base.intervalos} → ${fin.sueltos + fin.intervalos}, elementos ${base.nodos} → ${fin.nodos}`;
}

let nota = '';
try { nota = d.que === 'mono' ? await mono(d.pasos) : d.que === 'dobles' ? await dobles() : await fugas(); } catch (e) { falla('se cayó la prueba: ' + e.stack); }
revisar();
parentPort.postMessage({ fallos, nota });
process.exit(0);
