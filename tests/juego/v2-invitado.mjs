// Correcciones de las pruebas del 22 de diciembre de 2026 (pruebas/informe-pruebas-2026-12-22.md):
//   A2  invitado sin la app: solo la sala del enlace; sin enlace, presentación; al final, descarga
//       ("Muy pronto en Google Play" con playStoreUrl vacío); la app (Capacitor, TWA, ?origen=app) ve todo;
//       ar.html bloqueada para el invitado.
//   A3  cámara: "Activar cámara" en la pausa y en el aviso; se vuelve a pedir si Android la quita; se apaga en el menú.
//   B1  anfitrión congelado: 20 s de margen, "Reconectando con el anfitrión…" y pausa del invitado.
//   B2  el anfitrión confirma antes de salir.   B3  la partida no empieza con el permiso de cámara en pantalla.
//   B4  fin de partida / zonas solo del anfitrión; impactos imposibles rechazados en guerra.
//   C3  "2 de 4 listos" y confirmar para empezar.   C4  eliminado en pausa reaparece al seguir.
//   D1  vida en 0 al morir.   D2  temblor separado de "Sacudir para recargar".   D3  "Pedir otro enlace".
// Uso: node tests/juego/v2-invitado.mjs
import { Worker } from 'node:worker_threads';
import { readFileSync } from 'node:fs';

const log = [];
const ok = (c, m) => { log.push((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const WEB = 'https://encierro-z.onrender.com';
const workers = [];
function lanzar(datos) {
  const w = new Worker(new URL('./v2-invitado-worker.mjs', import.meta.url), { workerData: datos, resourceLimits: { maxOldGenerationSizeMb: 512 } });
  workers.push(w);
  let n = 0; const pend = new Map();
  const listo = new Promise((r) => w.on('message', (m) => { if (m.listo) r(); else { pend.get(m.id)(m.r); pend.delete(m.id); } }));
  w.on('error', (e) => { console.error('WORKER', e); process.exitCode = 1; });
  const js = (codigo) => new Promise((r) => { const id = ++n; pend.set(id, r); w.postMessage({ id, js: codigo }); }).then((x) => { if (x && x.error) { console.error(x.error); ok(false, 'error en el worker: ' + x.error.split('\n')[0]); } return x; });
  return { listo, js, w };
}
const PANT = `const P = ['pTitulo','pNombre','pSala','pFin','pPausa','pPresenta','pApp'].filter((id) => c.visible(id));`;

// ---------------------------------------------------------------- 1. B1 (unidad): margen del enlace
{
  const { instalar } = await import('./dom.mjs');
  instalar({ W: 400, H: 800, url: 'http://localhost:8080/' });
  const net = await import(new URL('../../www/js/net.js', import.meta.url).href);
  ok(net.SILENCIO_MS === 20000 && net.AVISO_MS === 4000, `B1: el anfitrión se da por ido a los ${net.SILENCIO_MS / 1000} s (antes 8) y se avisa a los ${net.AVISO_MS / 1000} s`);
  const ev = [];
  let onData = null, onClose = null, cerrado = false;
  const conn = { send() {}, onData(f) { onData = f; }, onClose(f) { onClose = f; }, close() { cerrado = true; } };
  net._enlace(conn, () => {}, () => ev.push('fin'), { silencio: 400, aviso: 90, paso: 20, alCallar: () => ev.push('callado'), alVolver: () => ev.push('volvio') });
  await espera(160);
  ok(ev.join() === 'callado', 'B1: tras el aviso sin noticias, avisa una vez ("Reconectando…")');
  onData('{"t":"p"}');
  ok(ev.join() === 'callado,volvio' && !cerrado, 'B1: si vuelve a llegar algo antes del límite, sigue la misma sesión');
  await espera(560);
  ok(ev.includes('fin') && cerrado, 'B1: si no vuelve, se cierra al cumplirse el límite');
  void onClose;
}

// ---------------------------------------------------------------- 2. A2: web pública
const ANF = lanzar({ url: 'http://localhost:8080/?net=local', W: 411, H: 914 });
const LAND = lanzar({ url: WEB + '/', W: 360, H: 640 });
const VENC = lanzar({ url: WEB + '/?sala=ZZZZZ&net=local' });
const TWA = lanzar({ url: WEB + '/?origen=app' });
const REF = lanzar({ url: WEB + '/', referrer: 'android-app://co.cumpliasoft.encierroz/' });
const NAT = lanzar({ url: 'https://localhost/', nativo: true });
const D3 = lanzar({ url: 'http://localhost:8080/?sala=ZZZZZ&net=local' });
await Promise.all([ANF.listo, LAND.listo, VENC.listo, TWA.listo, REF.listo, NAT.listo, D3.listo]);
// las dos salas vencidas tardan ~10 s en fallar: se piden ya
VENC.js(`c.el('inNombre').value = 'Eva'; c.el('formNombre').dispatch('submit'); return 1;`);
D3.js(`c.el('inNombre').value = 'Leo'; c.el('formNombre').dispatch('submit'); return 1;`);

let r = await LAND.js(`${PANT} const S = await c.imp('screens.js'); const I = await c.imp('invitado.js'); const A = await c.imp('acceso.js');
  return { P, inv: S.esInvitado(), app: A.esAppInstalada(), v: I._vista(), G: c.G.app };`);
ok(r.inv && !r.app && !r.G, 'web pública sin la app: es invitado');
ok(r.P.join() === 'pPresenta' && r.v.modo === 'landing', `sin ?sala: solo la presentación (${r.P.join()})`);
ok(r.v.fotos && r.v.play === 'Muy pronto en Google Play' && !r.v.playHref, `presentación: dibujos y "${r.v.play}" sin enlace roto (playStoreUrl vacío)`);
ok(r.v.privacidad === 'privacidad.html', 'presentación: enlace a la política de privacidad');
r = await LAND.js(`const M = await c.imp('modos-ui.js'); c.el('btnSolo').click(); M.jugar('zombis', 'solo'); M.jugar('guerra', 'remoto'); c.el('btnCoop').click();
  await c.espera(300); ${PANT} return { P, e: c.G.estado };`);
ok(r.e === 'titulo' && r.P.join() === 'pPresenta', `invitado sin sala: no juega solo ni crea salas (sigue en ${r.P.join()})`);

for (const [W, nombre] of [[TWA, 'TWA con ?origen=app'], [REF, 'TWA por referrer android-app://'], [NAT, 'app Capacitor']]) {
  r = await W.js(`${PANT} const S = await c.imp('screens.js'); const T = await c.imp('tienda-ui.js'); return { P, inv: S.esInvitado(), app: c.G.app, tienda: !!T._capas().capa };`);
  ok(!r.inv && r.app && r.P.join() === 'pTitulo' && r.tienda, `${nombre}: menú completo y tienda (${r.P.join()})`);
}
r = await TWA.js(`const A = await c.imp('acceso.js'); history.replaceState(null, '', '/'); return { app: A.esAppInstalada(), ref: A.referrerDeApp('android-app://co.cumpliasoft.encierroz'), otro: A.referrerDeApp('android-app://com.otra.app') };`);
ok(r.app && r.ref && !r.otro, 'TWA: la marca queda en la sesión aunque se limpie la dirección; otro paquete no cuenta');

// ar.html: sin la app, vuelve a la presentación
const ar = readFileSync(new URL('../../www/ar.html', import.meta.url), 'utf8');
ok(/import \{ esInvitadoWeb \} from '\.\/js\/acceso\.js'/.test(ar) && /if \(esInvitadoWeb\(\)\) \{\s*location\.replace\('\.\/'\)/.test(ar) && ar.indexOf('esInvitadoWeb()') < ar.indexOf('arSoportado()'),
  'ar.html: el invitado sin la app vuelve a la presentación antes de abrir el modo AR');
r = await LAND.js(`const A = await c.imp('acceso.js'); return A.esInvitadoWeb();`);
const r2 = await TWA.js(`const A = await c.imp('acceso.js'); return A.esInvitadoWeb();`);
ok(r === true && r2 === false, 'ar.html: bloqueada para la web pública, abierta para la app');

// ---------------------------------------------------------------- 3. invitado con enlace: solo esa sala
r = await ANF.js(`c.el('btnCoop').click(); c.el('inNombre').value = 'Brian'; c.el('formNombre').dispatch('submit');
  for (let i = 0; i < 50 && c.el('pSala').hidden; i++) await c.espera(100); return c.el('salaCodigo').textContent;`);
const CODIGO = r;
ok(/^[A-Z0-9]{5}$/.test(CODIGO), 'la app crea la sala ' + CODIGO);
const INV = lanzar({ url: `${WEB}/?sala=${CODIGO}&net=local` });
await INV.listo;
r = await INV.js(`${PANT} return { P, volver: c.el('btnNombreVolver').hidden, titulo: c.el('nombreTitulo').textContent };`);
ok(r.P.join() === 'pNombre' && r.volver, `con ?sala: solo "${r.titulo}" con nombre y Entrar, sin Volver al menú`);
r = await INV.js(`c.el('inNombre').value = 'Ana'; c.el('formNombre').dispatch('submit');
  for (let i = 0; i < 60 && c.el('pSala').hidden; i++) await c.espera(100); ${PANT} return { P };`);
ok(r.P.join() === 'pSala', 'el invitado entra a la sala');
await espera(300);

// C3: no todos listos
r = await ANF.js(`c.el('btnEmpezar').click(); await c.espera(50); return { e: c.G.estado, txt: c.el('salaEstado')._txt, b: c.el('btnEmpezar').textContent };`);
ok(r.e === 'titulo' && /Solo 1 de 2 están listos/.test(r.txt) && r.b === 'Empezar igual', `C3: "${r.txt}" y el botón pide confirmar ("${r.b}")`);
r = await ANF.js(`c.el('btnEmpezar').click(); await c.espera(400); return c.G.estado;`);
await espera(400);
const ri = await INV.js(`return { e: c.G.estado, coop: c.G.coop };`);
ok(r === 'juego' && ri.e === 'juego', 'C3: al tocar otra vez empieza para todos');

// B4: un invitado modificado manda "fin" y progreso falso de la zona
await INV.js(`const Co = await c.imp('coop.js'); Co.enviar({ t: 'end' }); Co.enviar({ t: 'zona', n: 1, k: 999, q: 1 }); return 1;`);
await espera(500);
r = await ANF.js(`return c.G.estado;`);
ok(r === 'juego', 'B4: el mensaje de fin de un invitado no termina la partida del anfitrión');

// B1: el celular del anfitrión se congela 6,5 s
ANF.js(`c.congelar(6500); return 1;`);
await espera(5600);
r = await INV.js(`return { e: c.G.estado, rec: !c.el('reconectando').hidden, txt: c.el('reconectandoTexto').textContent, coop: c.G.coop };`);
ok(r.rec && r.txt === 'Reconectando con el anfitrión…' && r.e === 'pausa' && r.coop, `B1: a los 5 s el invitado ve "${r.txt}" y su partida queda en pausa`);
await espera(2500);
r = await INV.js(`return { e: c.G.estado, rec: !c.el('reconectando').hidden, coop: c.G.coop };`);
ok(!r.rec && r.e === 'juego' && r.coop, 'B1: el anfitrión vuelve y la partida sigue para todos (antes se acababa a los 8 s)');

// C4: el invitado cae con vidas, pausa 3,5 s y al seguir reaparece en el acto
r = await INV.js(`const Cb = await c.imp('combate.js'); const g = await c.imp('game.js'); Cb.C.vidas = 3; c.G.hp = 1;
  for (let i = 0; i < 100 && (c.G.caido || Cb.C.respawnT > 0); i++) await c.espera(50);
  Cb.C.vidas = 3; Cb.C.invulT = 0; c.G.hp = 1; const hizo = g.danarJugador(50, { fuente: 'zombi', tipo: 'walker' }); const t0 = Cb.C.respawnT;
  const S = await c.imp('screens.js'); S.alternarPausa(); await c.espera(3600); c.el('btnSeguir').click(); await c.espera(250);
  return { t0, hizo, caido: c.G.caido, e: c.G.estado };`);
ok(r.hizo && r.t0 > 2 && !r.caido && r.e === 'juego', `C4: tras ${r.t0.toFixed(1)} s en pausa reaparece al tocar Seguir (caído: ${r.caido})`);

// fin de la partida: el invitado ve "Volver a la sala" y "Descargar la app"
await ANF.js(`(await c.imp('game.js')).finPartida(); return 1;`);
await espera(1500);
r = await INV.js(`${PANT} return { P, otra: c.el('btnOtraVez').hidden ? '' : c.el('btnOtraVez').textContent, invitar: c.el('btnInvitarFin').hidden, menu: c.el('btnMenuFin').textContent };`);
ok(r.P.join() === 'pFin' && r.otra === 'Volver a la sala' && r.invitar && r.menu === 'Descargar la app', `fin del invitado: "${r.otra}" y "${r.menu}", sin "Invitar a alguien"`);
r = await INV.js(`c.el('btnMenuFin').click(); await c.espera(50); ${PANT} const I = await c.imp('invitado.js'); return { P, v: I._vista() };`);
ok(r.P.join() === 'pPresenta' && r.v.modo === 'descarga' && /^Descarga Encierro Z para jugar cuando quieras, crear salas y tener todas las armas/.test(r.v.mensaje),
  `descarga: "${r.v.mensaje}"`);
ok(r.v.play === 'Muy pronto en Google Play' && !r.v.playHref && r.v.volverSala && !r.v.fotos, 'descarga: "Muy pronto en Google Play" y "Volver a la sala" mientras la sala sigue');
await ANF.js(`c.el('btnOtraVez').click(); return 1;`);
r = await INV.js(`c.el('btnPresSala').click(); await c.espera(100); ${PANT} return { P };`);
ok(r.P.join() === 'pSala', '"Otra vez" del invitado = volver al lobby de la misma sala');

// B2: el anfitrión confirma antes de salir
await espera(300);
await ANF.js(`c.el('btnEmpezar').click(); c.el('btnEmpezar').click(); await c.espera(400); return 1;`);
await espera(400);
r = await ANF.js(`const S = await c.imp('screens.js'); S.alternarPausa(); c.el('btnSalir').click(); const p = S._pausa();
  return { e: c.G.estado, conf: !p.confirma.hidden, txt: p.confirma.querySelector ? '' : '', pausa: c.visible('pPausa') };`);
ok(r.e === 'pausa' && r.conf && r.pausa, 'B2: el anfitrión toca Salir y aparece la confirmación; la partida sigue');
r = await ANF.js(`const S = await c.imp('screens.js'); const p = S._pausa(); p.confirma._no.click(); const oculto = p.confirma.hidden;
  c.el('btnSalir').click(); p.confirma._si.click(); await c.espera(50); ${PANT} return { oculto, P, e: c.G.estado };`);
ok(r.oculto && r.P.join() === 'pTitulo' && r.e === 'titulo', 'B2: "Seguir en la partida" cancela; "Salir" sale al menú');
const tx = await INV.js(`const i18n = await c.imp('i18n.js'); return i18n.t('pausa.confirmarSalir');`);
ok(tx === 'Si sales, termina la partida de todos. ¿Salir?', `B2: texto "${tx}"`);
await espera(1500);
r = await INV.js(`${PANT} return { P, otra: c.el('btnOtraVez').hidden, menu: c.el('btnMenuFin').textContent };`);
ok(r.P.join() === 'pFin' && r.otra && r.menu === 'Descargar la app', 'el anfitrión se fue: el invitado solo ve "Descargar la app"');
r = await INV.js(`c.el('btnMenuFin').click(); await c.espera(50); ${PANT} const I = await c.imp('invitado.js'); return { P, v: I._vista() };`);
ok(r.P.join() === 'pPresenta' && r.v.modo === 'descarga' && !r.v.volverSala, 'sala cerrada: descarga sin "Volver a la sala"');
r = await INV.js(`const M = await c.imp('modos-ui.js'); const T = await c.imp('tienda-ui.js'); const Pr = await c.imp('prueba.js');
  c.el('btnSolo').click(); M.jugar('zombis', 'solo'); M.jugar('guerra', 'cuarto'); c.el('btnOtraVez').click(); c.el('btnInvitarFin').click();
  await c.espera(300); ${PANT} return { P, e: c.G.estado, tienda: !!T._capas().capa, prueba: Pr.estado() };`);
ok(r.e !== 'juego' && r.P.join() === 'pPresenta', `invitado: no juega solo ni crea salas al terminar (${r.P.join()}, ${r.e})`);
ok(!r.tienda && r.prueba === 'no-iniciada', `invitado: sin tienda y sin empezar la prueba de 3 días (prueba: ${r.prueba})`);

// ---------------------------------------------------------------- 4. sala vencida (D3)
for (let i = 0; i < 140; i++) { const x = await VENC.js(`return c.visible('pPresenta');`); if (x) break; await espera(100); }
r = await VENC.js(`${PANT} const I = await c.imp('invitado.js'); return { P, v: I._vista(), b: c.el('btnPresEnlace').textContent };`);
ok(r.P.join() === 'pPresenta' && r.v.modo === 'landing' && /No encontramos esa sala/.test(r.v.aviso) && r.v.pedirEnlace && r.b === 'Pedir otro enlace',
  `invitado con sala vencida: presentación con "${r.v.aviso}" y "${r.b}"`);
for (let i = 0; i < 140; i++) { const x = await D3.js(`return c.el('nombreError').textContent;`); if (x) break; await espera(100); }
r = await D3.js(`let abierto = ''; window.open = (u) => { abierto = u; return {}; };
  const b = c.el('btnNombreOk').textContent; c.el('formNombre').dispatch('submit'); return { b, abierto, err: c.el('nombreError').textContent };`);
ok(r.b === 'Pedir otro enlace' && /^https:\/\/wa\.me\/\?text=/.test(r.abierto), `D3: sala vencida en la app → "${r.b}" abre WhatsApp (no reintenta)`);

// ---------------------------------------------------------------- 5. D1, D2, B4 versus (app)
r = await NAT.js(`c.el('btnSolo').click(); for (let i = 0; i < 40 && c.G.estado !== 'juego'; i++) await c.espera(50);
  await c.espera(200); const Cb = await c.imp('combate.js'); const g = await c.imp('game.js'); Cb.C.vidas = 1; c.G.hp = 20; await c.espera(150);
  const antes = c.el('vidaTexto').textContent; g.danarJugador(60, { fuente: 'zombi', tipo: 'brute' }); return { antes, despues: c.el('vidaTexto').textContent, e: c.G.estado };`);
ok(r.e === 'fin' && r.antes === '20' && r.despues === '0', `D1: al morir la vida pasa de ${r.antes} a ${r.despues}`);
const enem = readFileSync(new URL('../../www/js/enemies.js', import.meta.url), 'utf8');
r = await NAT.js(`const s = await c.imp('settings.js'); return { t: s.settings.temblor, s: s.settings.sacudir };`);
ok(/settings\.temblor/.test(enem) && !/temblor[^\n]*settings\.sacudir/.test(enem) && r.t === true, 'D2: el temblor de los zombis grandes tiene su propio ajuste (no depende de "Sacudir para recargar")');
r = await NAT.js(`const V = await c.imp('modos/versus.js'); const f = { vivo: true }; const res = [];
  for (let i = 0; i < 400; i++) res.push(V.impactoValido('j1', f, { t: 'hit', d: 27, w: 'pistola', z: 'cuerpo' }, 1000));
  return { ok: res.filter((x) => !x).length, rech: res[res.length - 1],
    muerto: V.impactoValido('j2', { vivo: false, tm: 1 }, { d: 27, w: 'pistola' }, 1000),
    elim: V.impactoValido('j3', { vivo: true, eliminado: true }, { d: 27, w: 'pistola' }, 1000),
    dano: V.impactoValido('j4', { vivo: true }, { d: 240, w: 'pistola' }, 1000),
    gr: V.impactoValido('j5', { vivo: false, tm: 2 }, { d: 100, w: 'granada', z: 'granada' }, 1000),
    luego: V.impactoValido('j1', f, { d: 27, w: 'pistola' }, 2100) };`);
ok(r.ok === 117 && r.rech === 'cadencia' && r.luego === '', `B4: pistola: ${r.ok} impactos juntos como mucho (los que la red puede retener en 20 s), el resto rechazado; tests/guerra/topes.mjs`);
ok(r.muerto === 'no-vivo' && r.elim === 'no-vivo' && r.dano === 'dano' && r.gr === '', 'B4: se rechazan tiros de jugadores caídos o eliminados y daño imposible; la granada ya lanzada vale');

// ---------------------------------------------------------------- 6. A3 / B3 / C5 / C6: cámara
const CAM = lanzar({ url: 'http://localhost:8080/', camara: 'NotAllowedError' });
await CAM.listo;
r = await CAM.js(`const P = await c.imp('crecimiento/permisos.js'); c.el('btnSolo').click(); await c.espera(400);
  return { abierta: P.abierta(), e: c.G.estado, pedidas: c.cam.pedidas };`);
ok(r.abierta && r.e === 'titulo' && r.pedidas === 0, 'B3: con la explicación de la cámara en pantalla la partida no empieza');
r = await CAM.js(`const P = await c.imp('crecimiento/permisos.js'); c.cam.demora = 300; P._ui().si.click(); await c.espera(150);
  const pendiente = c.G.estado; await c.espera(400); return { pendiente, abierta: P.abierta(), titulo: P._ui().titulo.textContent, e: c.G.estado };`);
ok(r.pendiente === 'titulo' && r.abierta && r.titulo === 'La cámara está bloqueada' && r.e === 'titulo', 'B3: mientras el sistema pregunta y con la cámara negada, la partida espera la respuesta');
r = await CAM.js(`const P = await c.imp('crecimiento/permisos.js'); P._ui().no.click(); await c.espera(400);
  const a = P._aviso(); return { e: c.G.estado, aviso: P.avisoVisible(), boton: a && a._b.textContent };`);
ok(r.e === 'juego' && r.aviso && r.boton === 'Activar cámara', `A3: "Seguir sin cámara" empieza la partida y deja el aviso con "${r.boton}"`);
r = await CAM.js(`const S = await c.imp('screens.js'); const cm = await c.imp('camera.js'); S.alternarPausa(); const p = S._pausa();
  const ver = !p.camara.hidden && p.camara.textContent; c.cam.respuesta = 'ok'; c.cam.demora = 0; p.camara.click(); await c.espera(100);
  return { ver, activa: cm.camara.activa, pedidas: c.cam.pedidas, oculto: p.camara.hidden };`);
ok(r.ver === 'Activar cámara' && r.activa && r.pedidas === 2 && r.oculto, 'A3: tras negarla, "Activar cámara" en la pausa la vuelve a pedir y arranca (sin reiniciar el juego)');
r = await CAM.js(`const cm = await c.imp('camera.js'); c.el('btnSeguir').click(); c.cam.pistas[c.cam.pistas.length - 1].terminar();
  const perdida = cm.camara.perdida; await c.espera(1400); return { perdida, activa: cm.camara.activa, pedidas: c.cam.pedidas };`);
ok(r.perdida && r.activa && r.pedidas === 3, 'A3: si Android le quita la cámara al juego (llamada), se vuelve a pedir sola');
r = await CAM.js(`const cm = await c.imp('camera.js'); c.el('btnSalir').click(); await c.espera(50);
  return { activa: cm.camara.activa, paradas: c.cam.paradas, titulo: c.visible('pTitulo') };`);
ok(r.titulo && !r.activa && r.paradas >= 1, 'C6: al volver al menú la cámara se apaga (batería)');
r = await CAM.js(`const S = await c.imp('screens.js'); S.comoJugar(); const tut = c.visible('pTutorial'); const t1 = c.el('tutTitulo').textContent;
  for (let i = 0; i < 3; i++) c.el('tutSiguiente').click(); return { tut, t1, titulo: c.visible('pTitulo'), e: c.G.estado };`);
ok(r.tut && r.t1 === 'Sostén el celular como un arma' && r.titulo && r.e === 'titulo', 'C5: "Cómo jugar" repite el tutorial y vuelve a Ajustes sin empezar partida');

// ---------------------------------------------------------------- errores
const todos = [ANF, LAND, VENC, TWA, REF, NAT, D3, INV, CAM];
let errs = [];
for (const W of todos) { const e = await W.js(`return c.errores.map(String);`); errs = errs.concat(e || []); }
ok(errs.length === 0, `sin errores en los ${todos.length} navegadores simulados${errs.length ? ': ' + errs[0].slice(0, 300) : ''}`);

console.log(log.join('\n'));
for (const w of workers) await w.terminate();
process.exit(process.exitCode || 0);
