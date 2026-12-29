// El duelo que espera: el enlace (empacar, cortar, dañar), grabar, enviar, aceptar sin la app, pelear contra la partida
// grabada, y que moverse y cubrirse sirvan. Cada caso es un "celular" aparte (hilo) con la página real.
// Uso: node tests/juego/reto.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const CASOS = ['codigo', 'crear', 'invitado', 'danado', 'otroEnlace', 'justicia'];
if (isMainThread) {
  let mal = 0;
  const uno = (c, extra) => new Promise((res) => { const w = new Worker(new URL(import.meta.url), { workerData: { c, extra }, execArgv: ['--no-warnings'] }); let l = null; w.on('message', (m) => { l = m; }); w.on('error', (e) => res({ log: [[false, c + ': ' + e.stack]] })); w.on('exit', () => res(l || { log: [[false, c + ': terminó sin informe']] })); });
  let enlace = '';
  for (const c of CASOS) {
    const r = await uno(c, enlace);
    if (r.enlace) enlace = r.enlace; // el que grabó 'crear' lo abre 'invitado', como en la vida real
    console.log(c); for (const [ok, m] of r.log) { console.log((ok ? '  ✓ ' : '  ✗ ') + m); if (!ok) mal++; }
  }
  console.log(mal ? `${mal} fallo(s)` : 'Todo bien');
  process.exit(mal ? 1 : 0);
}

const { c: CASO, extra } = workerData;
const D = await import('./dom-real.mjs');
const { $, tocar, avanzar, errores } = D;
const log = []; let enlaceSale = '';
const ok = (c, m) => log.push([!!c, m]);
const Cod = await import('../../www/js/modos/reto-codigo.js');
async function abrir(o = {}) {
  D.instalar({ W: 360, H: 640, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true, nombre: 'Ana' }), 'sv.idioma.v1': 'es', ...(o.storage || {}) }, url: o.url });
  await import('../../www/js/main.js');
  await avanzar(300);
  return globalThis.__juego;
}
const visible = () => document.querySelectorAll('.pantalla').filter((p) => p.visible).map((p) => p.id).join();
const r = (acc) => document.querySelector(`#pReto [data-r="${acc}"]`);
const cuadro = () => $('retoCaja').textContent;
const hasta = async (f, ms = 3000) => { for (let i = 0; i < ms / 50 && !f(); i++) await avanzar(50); return f(); };
/** Juega 'seg' segundos apuntando al rival. falla: m de error de puntería; moverse: camina de lado; cubrir: 'siempre' abajo, o 'ratos' (2,5 s abajo y 4 arriba). */
async function pelear(J, seg, { falla = 0.15, moverse = true, disparar = true, cubrir = '' } = {}) {
  const { G, aim, paso } = J, { _estado: R } = await import('../../www/js/modos/reto.js'), V = await import('../../www/js/modos/versus.js');
  for (let i = 0; i < seg * 60 && G.estado === 'juego'; i++) {
    const f = R.rival, dx = f.x - R.yo.x, dz = f.z - R.yo.z, d = Math.hypot(dx, dz);
    aim.dragYaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - R.yo.off - aim.yaw), Math.cos(Math.atan2(dx, dz) - R.yo.off - aim.yaw)) + (Math.random() - 0.5) * 2 * falla / d;
    aim.dragPitch = cubrir === 'siempre' || (cubrir && i % 390 < 150) ? -1.1 : Math.atan2(1.15 - 1.6 + (Math.random() - 0.5) * falla, d);
    if (i % 45 === 0) V.mover(moverse ? [-1, 1][Math.floor(Math.random() * 2)] : 0);
    G.gatillo = disparar && i % 24 < 3;
    paso(1 / 60);
  }
  G.gatillo = false; V.mover(0);
  return R;
}

const casos = {
  async codigo() {
    const pos = [], tiros = []; let x = 0, v = 1;
    for (let i = 0; i < Cod.MUESTRAS; i++) { if (i % 9 === 0) v = -v; x += v * 0.65; pos.push([x, -6 + Math.sin(i / 7), i % 40 < 4 ? 1 : 0]); }
    for (let t = 0.3; t < 44.5; t += 0.31) tiros.push([t, tiros.length % 5 ? 0 : 1, Math.sin(t) * 1.2, tiros.length % 5 ? 1.1 + Math.cos(t) * 0.7 : tiros.length % 9]);
    const c = Cod.codificar({ id: 4321, nombre: 'Peña 🧟<b>', esc: 4, pen: 6, sello: 3, pos, tiros }), q = Cod.descodificar(c);
    ok(q && q.nombre === 'Peña 🧟b' && q.esc === 4 && q.pen === 6 && q.sello === 3 && q.pos.length === pos.length && q.tiros.length === tiros.length, `45 s con ${tiros.length} disparos caben en ${c.length} letras y salen iguales`);
    const dp = Math.max(...q.pos.map((p, i) => Math.hypot(p[0] - pos[i][0], p[1] - pos[i][1]))), dt = Math.max(...q.tiros.map((p, i) => Math.abs(p[2] - tiros[i][2])));
    ok(dp < 0.12 && dt < 0.06, `error de posición ${(dp * 100).toFixed(0)} cm, de puntería ${(dt * 100).toFixed(0)} cm`);
    ok(c.length < 1000 && /^[A-Za-z0-9_-]+z$/.test(c), 'solo letras, números, - y _; termina en letra (WhatsApp no corta el enlace)');
    let pasa = 0, igual = 0; const J0 = JSON.stringify(q);
    for (let i = 0; i < c.length - 1; i++) for (const m of [c.slice(0, i) + 'z', c.slice(0, i) + (c[i] === 'Q' ? 'R' : 'Q') + c.slice(i + 1)]) { const s = Cod.descodificar(m); if (s) { if (JSON.stringify(s) === J0) igual++; else pasa++; } }
    ok(!pasa, `cortado o con una letra cambiada no abre (${pasa} colados${igual ? `; ${igual} sin efecto` : ''})`);
    ok([null, '', 'x', 'A'.repeat(5000), 'z'.repeat(200), '__proto__'].every((s) => Cod.descodificar(s) === null), 'basura: no abre');
    const net = await import('../../www/js/net.js');
    ok(net.retoDeLaUrl(new URL(Cod.enlaceReto('https://sitio.co/', c))) === c && net.retoDeLaUrl(new URL('https://sitio.co/?reto=' + c)) === c && net.retoDeLaUrl(new URL('https://sitio.co/?sala=ABCDE')) === '', 'se lee de #reto= y de ?reto=');
  },
  async crear() {
    const J = await abrir({ url: 'http://localhost:8080/?app=1' }), { G } = J;
    const b = document.querySelectorAll('button').find((x) => x.dataset.con === 'reto');
    ok(b && b.textContent === 'Dejar un reto', 'Guerra tiene el botón «Dejar un reto»');
    tocar(b); await hasta(() => visible() === 'pReto');
    ok(visible() === 'pReto' && r('grabar'), 'abre la pantalla para crear el reto');
    const s = $('retoPen'); s.value = 'chiste';
    tocar(r('grabar')); await hasta(() => G.estado === 'juego');
    ok(G.modo && G.modo.id === 'guerra-reto', 'graba: 45 s contra el soldado de práctica');
    const g = await import('../../www/js/game.js');
    for (let i = 0; i < 6; i++) { g.cambiarArma(i % 4); J.paso(0.4); }
    ok(['pistola', 'escopeta'].includes(G.inv[G.cur].def.id), 'solo pistola y escopeta, también con la app');
    const R = await pelear(J, 46);
    ok(G.estado === 'fin' && R.tiros.length > 20 && R.pos.length > 100, `terminó sola: ${R.yo.frags} bajas, ${R.tiros.length} disparos y ${R.pos.length} posiciones anotadas`);
    await avanzar(1200);
    ok(visible() === 'pReto' && r('whatsapp') && /cuenta un chiste/.test(cuadro()), 'queda listo para WhatsApp, con la penitencia a la vista');
    const U = await import('../../www/js/modos/reto-ui.js');
    let url = ''; globalThis.open = (u) => { url = u; return {}; };
    tocar(r('whatsapp'));
    const txt = decodeURIComponent(url.split('text=')[1] || '');
    const q = Cod.descodificar(U._estado.enlace.split('#reto=')[1]);
    ok(/^https:\/\/wa\.me\/\?text=/.test(url) && txt.includes(U._estado.enlace) && /chiste/.test(txt) && q && q.nombre === 'Ana', `WhatsApp lleva el reto y el enlace (${U._estado.enlace.length} letras)`);
    enlaceSale = U._estado.enlace;
    tocar(r('menu')); await avanzar(100);
    ok(visible() === 'pTitulo' && G.estado === 'titulo', 'vuelve al menú');
  },
  async invitado() {
    const J = await abrir({ url: extra, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } }), { G } = J;
    await hasta(() => visible() === 'pReto');
    ok(visible() === 'pReto' && /Ana te reta/.test(cuadro()) && /cuenta un chiste/.test(cuadro()), 'sin la app, el enlace abre el reto: quién reta y qué paga el que pierde');
    ok(!r('grabar') && !r('menu') && !r('crear'), 'el invitado no puede crear retos');
    $('retoNombre').value = 'Beto';
    tocar(r('aceptar')); await hasta(() => G.estado === 'juego');
    const R0 = (await import('../../www/js/modos/reto.js'))._estado;
    ok(G.modo.id === 'guerra-reto' && R0.papel === 'juega' && R0.rival.nombre === 'Ana', 'pelea contra la partida de Ana');
    const x0 = R0.rival.x; await pelear(J, 6); ok(R0.rival.x !== x0, 'el rival repite sus movimientos');
    G.estado === 'juego' && await pelear(J, 41);
    ok(G.estado === 'fin', `terminó: Beto ${R0.yo.frags}, Ana ${R0.frags}`);
    await avanzar(1200);
    const U = await import('../../www/js/modos/reto-ui.js'), st = U._estado.st;
    ok(visible() === 'pReto' && r('resultado') && cuadro().includes(st.empate ? 'Empate' : st.gane ? 'Le ganaste a Ana' : 'Te ganó Ana'), 'muestra el resultado');
    ok(st.empate || cuadro().includes('Paga ' + (st.gane ? 'Ana' : 'Beto')), 'y quién paga la penitencia');
    ok(U.textoResultado().includes('Ana') && !/reto=/.test(U.textoResultado()), 'el resultado sale en texto para WhatsApp');
    ok(!r('devolver') && !r('menu') && $('retoPlay'), 'para devolver el reto se le ofrece la app');
    ok(/reto=/.test(location.href), 'si el celular cierra la pestaña, el reto sigue en la dirección');
    tocar(r('aceptar')); await hasta(() => G.estado === 'juego'); ok(G.estado === 'juego', 'puede intentarlo otra vez');
  },
  async danado() {
    await abrir({ url: extra.slice(0, -30) }); await hasta(() => visible() === 'pReto');
    ok(/no abre/.test(cuadro()), 'enlace cortado: lo dice y pide que lo envíen de nuevo');
    tocar(r('menu')); await avanzar(100);
    ok(visible() === 'pPresenta', 'y el invitado queda en la descarga, no en un menú vacío');
  },
  async otroEnlace() {
    const J = await abrir({ url: 'http://localhost:8080/?app=1' }), S = await import('../../www/js/screens.js');
    tocar(document.querySelectorAll('button').find((x) => x.dataset.con === 'solo' && x.dataset.modo === 'zombis')); await hasta(() => J.G.estado === 'juego');
    S.entrarConReto(extra.split('#reto=')[1]); await avanzar(200);
    ok(J.G.estado === 'juego' && visible() === '', 'un reto que llega en plena partida no la corta');
    tocar($('btnPausa')); tocar($('btnSalir')); await hasta(() => visible() === 'pReto');
    ok(visible() === 'pReto' && /Ana te reta/.test(cuadro()), 'y se abre al volver al menú');
    tocar(r('aceptar')); await hasta(() => J.G.estado === 'juego'); await pelear(J, 46); await avanzar(1200);
    ok(r('devolver'), 'con la app se puede devolver el reto'); tocar(r('devolver')); await avanzar(50);
    ok(r('grabar') && J.G.estado === 'titulo', 'devolver abre un reto nuevo');
  },
  async justicia() {
    const J = await abrir({ url: 'http://localhost:8080/?app=1' }), Reto = await import('../../www/js/modos/reto.js');
    // un rival con puntería perfecta: un tiro al pecho cada 0,6 s
    const pos = Array.from({ length: Cod.MUESTRAS }, () => [0, -6, 0]), tiros = Array.from({ length: 73 }, (_, i) => [0.5 + i * 0.6, 0, 0, 1.1]);
    const reto = Cod.descodificar(Cod.codificar({ id: 1, nombre: 'Tino', esc: 0, pen: 0, sello: 0, pos, tiros }));
    const probar = async (o) => { Reto.jugar(reto); const R = await pelear(J, 46, o); const n = R.frags; globalThis.__juego.G.estado = 'juego'; (await import('../../www/js/game.js')).salir(); return n; };
    const quieto = await probar({ moverse: false, disparar: false }), movido = await probar({ moverse: true, disparar: false }), ratos = await probar({ moverse: false, disparar: false, cubrir: 'ratos' }), abajo = await probar({ moverse: false, disparar: false, cubrir: 'siempre' });
    ok(quieto >= 6, `quieto te tumba ${quieto} veces`);
    ok(movido < quieto * 0.6, `moviéndote de lado, ${movido}`);
    ok(ratos < quieto, `cubriéndote a ratos, ${ratos}`);
    ok(abajo >= quieto * 0.5, `quedarte siempre abajo no salva: ${abajo} (la barricada se rompe)`);
  },
};
try { await casos[CASO](); } catch (e) { ok(false, CASO + ': ' + e.stack); }
for (const e of errores) ok(false, CASO + ': error ' + (e.stack || e));
parentPort.postMessage({ log, enlace: enlaceSale });
setTimeout(() => process.exit(0), 50);
