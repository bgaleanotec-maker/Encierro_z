// Prueba en Node del modo solo: título, tutorial, oleadas, disparo, recarga, armas, fin.
import { instalar, el, errores } from './dom.mjs';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const W = +(process.env.W || 1920), H = +(process.env.H || 1080);
const OUT = process.env.OUT || new URL('../../docs/capturas', import.meta.url).pathname;
const nativo = process.env.NATIVO === '1';
const { view } = instalar({ W, H, url: 'http://localhost:8080/', nativo });
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });

const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
await import(pathToFileURL(base + '/js/main.js').href);
const J = globalThis.__juego;
const { G, aim, Z, paso } = J;
const log = [];
const ok = (c, m) => { log.push((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const pasos = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) paso(dt); };
const png = (name) => writeFileSync(`${OUT}/${name}`, view.toBuffer('image/png'));

// título con zombis de ambiente
pasos(200);
ok(G.estado === 'titulo', 'arranca en la pantalla de título');
ok(el('tituloNombre').textContent.length > 0, `nombre desde CONFIG: "${el('tituloNombre').textContent}"`);
ok(Z.enemigos.length >= 3, `zombis de ambiente en el título (${Z.enemigos.length})`);
png(`titulo-lienzo-${W}x${H}.png`);

// Jugar solo -> tutorial 3 tarjetas
el('btnSolo').click();
ok(el('pTutorial').hidden === false, 'primer uso muestra el tutorial');
const titulos = [];
for (let i = 0; i < 3; i++) { titulos.push(el('tutTitulo').textContent); el('tutSiguiente').click(); }
ok(titulos.length === 3 && titulos[0].includes('como un arma'), 'tutorial de 3 tarjetas: ' + titulos.join(' / '));
// primera partida: guía con blanco antes de los zombis (guia.js)
const Guia = await import(pathToFileURL(base + '/js/guia.js').href);
const Gm = await import(pathToFileURL(base + '/js/game.js').href);
ok(G.estado === 'juego' && G.oleada === 0 && Guia.guia.activa && Z.enemigos.filter((e) => !e.muerto).length === 0, 'tras el tutorial, guía con blanco y sin zombis');
aim.dragYaw = Guia.guia.yaw; aim.dragPitch = Guia.guia.pitch; pasos(40);
G.fuegoCd = 0; G.latch = false; G.gatillo = true; pasos(3); G.gatillo = false; pasos(45);
Gm.recargar(); pasos(60 * 2.2);
ok(!Guia.guia.activa && Guia.guia.paso === 3, 'guía: apuntar, disparar y recargar');
aim.dragYaw = 0; aim.dragPitch = 0;
ok(G.estado === 'juego' && G.oleada === 1, 'empieza la oleada 1');
ok(el('hud').hidden === false, 'HUD visible');

// bot: apunta al zombi vivo más cercano visible y dispara
function apuntarA(e, cabeza) {
  const y = -1.6 + e.T.alto * (cabeza ? 0.88 : 0.6);
  aim.dragYaw = e.a;
  aim.dragPitch = Math.atan2(y, e.d);
}
function objetivo() {
  let mejor = null;
  for (const e of Z.enemigos) if (!e.muerto && !e.pacifico && (!mejor || e.d < mejor.d)) mejor = e;
  return mejor;
}
let disparos = 0, recargas = 0, maxVivos = 0;
const cargIni = () => G.inv[G.cur].cargador;
function jugar(segundos, opts = {}) {
  const n = Math.round(segundos * 60);
  for (let i = 0; i < n; i++) {
    const t = objetivo();
    if (t && !opts.pasivo) {
      apuntarA(t, opts.cabeza);
      if (G.inv[G.cur].def.automatica) G.gatillo = true; else G.gatillo = (i % 2 === 0);
    } else G.gatillo = false;
    const c0 = cargIni();
    const r0 = G.recargaT;
    paso(1 / 60);
    if (cargIni() < c0) disparos++;
    if (r0 < 0 && G.recargaT >= 0) recargas++;
    maxVivos = Math.max(maxVivos, Z.vivos());
    if (opts.hasta && opts.hasta()) return true;
    if (G.estado !== 'juego') return false;
  }
  return false;
}

// esperar a que haya varios zombis y tomar captura con arma
pasos(60 * 7);
aim.dragYaw = 0; aim.dragPitch = 0;
{
  const vis = Z.enemigos.filter((e) => !e.muerto);
  // acomodar para la captura: frente a la cámara a distintas distancias
  const ds = [3.2, 6, 9.5, 14, 19];
  vis.forEach((e, i) => { e.a = (i - 2) * 0.16 + aim.yaw; e.d = ds[i % ds.length]; });
  G.apuntando = false;
  paso(1 / 60);
  png(`juego-lienzo-${W}x${H}.png`);
}
ok(Z.vivos() >= 2, `los zombis salen juntos (${Z.vivos()})`);

// oleada 1 a mano: disparar a la cabeza
const vivos0 = G.bajas;
jugar(60, { cabeza: true, hasta: () => G.oleada >= 2 });
ok(G.oleada >= 2, `oleada 1 superada -> oleada ${G.oleada} (bajas ${G.bajas}, disparos ${disparos})`);
ok(G.puntos > 0, `puntaje ${G.puntos}`);
ok(recargas >= 1 || disparos < 12, `recarga automática (${recargas})`);

// recarga manual por gesto: deslizar hacia abajo en mitad derecha
G.gatillo = true; paso(1 / 60); G.gatillo = false; paso(1 / 60);
const toque = el('toque');
G.recargaT = -1;
toque.dispatch('pointerdown', { clientX: W * 0.8, clientY: H * 0.3, pointerId: 7 });
toque.dispatch('pointermove', { clientX: W * 0.8, clientY: H * 0.6, pointerId: 7 });
toque.dispatch('pointerup', { clientX: W * 0.8, clientY: H * 0.6, pointerId: 7 });
ok(G.recargaT >= 0 || G.inv[G.cur].cargador === G.inv[G.cur].def.cargador, 'deslizar hacia abajo recarga');
pasos(90);

// cambio de arma: escopeta disponible en oleada 2
el('barraArmas').dispatch('click', { target: { closest: () => ({ dataset: { i: '1' } }) } });
pasos(30);
ok(G.cur === 1, 'barra de armas cambia a la escopeta');
// deslizar de lado cambia de arma
toque.dispatch('pointerdown', { clientX: W * 0.85, clientY: H * 0.5, pointerId: 8 });
toque.dispatch('pointermove', { clientX: W * 0.6, clientY: H * 0.5, pointerId: 8 });
toque.dispatch('pointerup', { clientX: W * 0.6, clientY: H * 0.5, pointerId: 8 });
pasos(30);
ok(G.cur === 0, `deslizar de lado cicla arma (ahora ${G.inv[G.cur].def.nombre})`);
// rifle: en web debe pedir la app
let appMostrada = false;
const appOrig = G.ui.app;
G.ui.app = (d) => { appMostrada = d.id; appOrig(d); };
el('barraArmas').dispatch('click', { target: { closest: () => ({ dataset: { i: '2' } }) } });
if (!nativo) {
  ok(appMostrada === 'rifle' && el('pApp').hidden === false, 'web: rifle bloqueado -> "Disponible en la app"');
  // Con marca.json > playStoreUrl vacío (app aún no publicada) el botón dice "Muy pronto en Google Play" sin enlace.
  const { CONFIG } = await import(pathToFileURL(base + '/js/config.js').href);
  ok(CONFIG.playStoreUrl ? el('btnDescargar').href === CONFIG.playStoreUrl : (el('btnDescargar').textContent === 'Muy pronto en Google Play' && !el('btnDescargar').href),
    'botón Descargar la app: ' + (el('btnDescargar').href || el('btnDescargar').textContent));
  el('btnAppCerrar').click();
  ok(G.estado === 'juego', 'cerrar aviso de app retoma el juego');
}

// arrastre con pulgar izquierdo gira
const y0 = aim.yaw;
toque.dispatch('pointerdown', { clientX: W * 0.2, clientY: H * 0.5, pointerId: 9 });
toque.dispatch('pointermove', { clientX: W * 0.2 + 120, clientY: H * 0.5, pointerId: 9 });
toque.dispatch('pointerup', { clientX: W * 0.2 + 120, clientY: H * 0.5, pointerId: 9 });
paso(1 / 60);
ok(Math.abs(aim.yaw - y0) > 0.2, `arrastrar gira la vista (${(aim.yaw - y0).toFixed(2)} rad)`);

// botones de disparar / apuntar multitoque
el('btnDisparar').dispatch('pointerdown', { pointerId: 21 });
el('btnApuntar').dispatch('pointerdown', { pointerId: 22 });
ok(G.gatillo && G.apuntando, 'disparar y apuntar a la vez');
pasos(20);
ok(G.ads > 0.8, `apuntar con mira (ADS ${G.ads.toFixed(2)})`);
el('btnDisparar').dispatch('pointerup', { pointerId: 21 });
el('btnApuntar').dispatch('pointerup', { pointerId: 22 });
ok(!G.gatillo && !G.apuntando, 'soltar botones');

// oleadas 2..4 con bot (y ADS para captura)
G.cambioK = 1;
jugar(240, { cabeza: false, hasta: () => G.oleada >= 4 });
ok(G.oleada >= 4, `llega a la oleada ${G.oleada}`);
ok(Z.enemigos.some((e) => e.T.id === 'runner') || G.bajas > 10, 'aparecen corredores');
log.push(`  · bajas ${G.bajas}, puntos ${G.puntos}, disparos ${disparos}, recargas ${recargas}, máx. vivos ${maxVivos}`);

// captura en ADS con varios zombis y fogonazo
pasos(60 * 4);
{
  const vis = Z.enemigos.filter((e) => !e.muerto);
  const ds = [2.6, 5, 8, 12, 17, 22];
  vis.forEach((e, i) => { e.a = (i - 2.5) * 0.14 + aim.yaw; e.d = ds[i % ds.length]; });
  G.apuntando = true; pasos(20);
  G.flashT = 0.05; G.kick = 0.6;
  paso(1 / 60);
  png(`juego-mira-lienzo-${W}x${H}.png`);
  G.apuntando = false;
}

// pausa
el('btnPausa').click();
ok(G.estado === 'pausa' && el('pPausa').hidden === false, 'pausa');
el('btnSeguir').click();
ok(G.estado === 'juego', 'seguir');

// dejar que lo alcancen
G.gatillo = false;
jugar(200, { pasivo: true, hasta: () => G.estado === 'fin' });
ok(G.estado === 'fin', `game over (oleada ${G.oleada}, puntos ${G.puntos})`);
await new Promise((r) => setTimeout(r, 1000));
ok(el('pFin').hidden === false, `pantalla final: "${el('finTitulo').textContent}" puntos ${el('finPuntos').textContent}, récord ${el('finRecord').textContent}`);
el('btnOtraVez').click();
ok(G.estado === 'juego' && G.oleada === 1 && G.puntos === 0, 'Otra vez reinicia');

ok(errores.length === 0, `sin errores (${errores.length})`);
console.log(log.join('\n'));
process.exit(process.exitCode || 0);
