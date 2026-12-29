// Prueba en Node de orientación: vertical por defecto, giro a mitad de partida, puntería
// continua, toques que no quedan pegados, mano izquierda, aviso de girar y capturas en vertical.
// Uso: node tests/juego/rotacion.mjs   (capturas en docs/capturas/vertical-*.png)
import { instalar, el, errores } from './dom.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Celular típico: 1080×2400 px físicos ≈ 411×914 CSS px con devicePixelRatio 2.625 (el juego usa máx. 2).
const W = +(process.env.W || 411), H = +(process.env.H || 914);
const OUT = process.env.OUT || new URL('../../docs/capturas', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const { view } = instalar({ W, H, url: 'http://localhost:8080/' });
globalThis.devicePixelRatio = 2.625;
// screen.orientation simulado
const oyScreen = [];
globalThis.screen = { orientation: { angle: 0, type: 'portrait-primary', addEventListener: (t, f) => oyScreen.push(f), lock: () => Promise.reject(new Error('no fullscreen')), unlock() {} } };
process.on('unhandledRejection', (e) => { errores.push(e); console.error('RECHAZO', e); });

const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
await import(pathToFileURL(base + '/js/main.js').href);
const { G, aim, Z, paso } = globalThis.__juego;
const { settings } = await import(pathToFileURL(base + '/js/settings.js').href);
const O = await import(pathToFileURL(base + '/js/orientacion.js').href);
const log = [];
const ok = (c, m) => { log.push((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const pasos = (n) => { for (let i = 0; i < n; i++) paso(1 / 60); };
const png = (name, c = view) => writeFileSync(`${OUT}/${name}`, c.toBuffer('image/png'));
const body = globalThis.document.body;
const wl = (t) => (globalThis._wl && globalThis._wl[t]) || [];
const orientar = (al, be, ga) => wl('deviceorientation').forEach((f) => f({ alpha: al, beta: be, gamma: ga }));

function rotar(aHorizontal) {
  globalThis.innerWidth = aHorizontal ? H : W; globalThis.innerHeight = aHorizontal ? W : H;
  screen.orientation.angle = aHorizontal ? 90 : 0;
  oyScreen.forEach((f) => f());
  wl('orientationchange').forEach((f) => f());
  wl('resize').forEach((f) => f());
  O.revisarOrientacion();
}

// ---------------------------------------------------------------- por defecto: vertical
ok(settings.orientacion === 'vertical' && settings.mano === 'der', `por defecto: orientación ${settings.orientacion}, mano ${settings.mano}`);
pasos(30);
ok(body.classList.contains('vertical') && !body.classList.contains('orientacion-distinta'), 'pantalla vertical: clase .vertical y sin aviso de girar');
ok(G.W === W && G.H === H && view.width === Math.round(W * 2), `lienzo ${view.width}×${view.height} (DPR 2) para ${W}×${H}`);
png(`vertical-titulo-${W}x${H}.png`);

// tutorial vertical (3 tarjetas) con dibujo
el('btnSolo').click();
const tutC = el('tutDibujo');
const titulos = [];
for (let i = 0; i < 3; i++) {
  titulos.push(el('tutTitulo').textContent + ' — ' + el('tutTexto').textContent);
  png(`vertical-tutorial-${i + 1}.png`, tutC);
  el('tutSiguiente').click();
}
ok(/como un arma/.test(titulos[0]) && /derecha/.test(titulos[0]) && /recargar/.test(titulos[2]), 'tutorial vertical:\n      ' + titulos.join('\n      '));
ok(G.estado === 'juego', 'empieza la partida');
// la primera vez sale la guía con blanco antes de los zombis; aquí se salta
const Guia = await import(pathToFileURL(base + '/js/guia.js').href);
ok(Guia.guia.activa && G.oleada === 0, 'tras el tutorial sale la guía jugable (sin zombis aún)');
Guia.saltar();
ok(G.oleada === 1, 'Saltar la guía empieza la oleada 1');

// sin giroscopio (visor del navegador): arrastrar en la mitad izquierda gira, en vertical
pasos(60 * 6);
const toque = el('toque');
let y0 = aim.yaw;
toque.dispatch('pointerdown', { clientX: W * 0.25, clientY: H * 0.5, pointerId: 3 });
toque.dispatch('pointermove', { clientX: W * 0.25 + 80, clientY: H * 0.5, pointerId: 3 });
toque.dispatch('pointerup', { clientX: W * 0.25 + 80, clientY: H * 0.5, pointerId: 3 });
paso(1 / 60);
ok(Math.abs(aim.yaw - y0) > 0.2 && !aim.giro, `sin giroscopio, arrastrar en vertical gira la vista (${(aim.yaw - y0).toFixed(2)} rad)`);
aim.dragYaw = 0; aim.dragPitch = 0;
// deslizar hacia abajo en el lado de disparo (derecha) recarga
G.inv[G.cur].cargador = 3; G.recargaT = -1;
toque.dispatch('pointerdown', { clientX: W * 0.8, clientY: H * 0.4, pointerId: 4 });
toque.dispatch('pointermove', { clientX: W * 0.8, clientY: H * 0.6, pointerId: 4 });
toque.dispatch('pointerup', { clientX: W * 0.8, clientY: H * 0.6, pointerId: 4 });
ok(G.recargaT >= 0, 'vertical: deslizar hacia abajo con el pulgar derecho recarga');
pasos(90);
// doble toque = mira
toque.dispatch('pointerdown', { clientX: W * 0.7, clientY: H * 0.5, pointerId: 5 });
toque.dispatch('pointerup', { clientX: W * 0.7, clientY: H * 0.5, pointerId: 5 });
toque.dispatch('pointerdown', { clientX: W * 0.7, clientY: H * 0.5, pointerId: 6 });
toque.dispatch('pointerup', { clientX: W * 0.7, clientY: H * 0.5, pointerId: 6 });
ok(G.apuntando, 'doble toque activa la mira');
G.apuntando = false;

// captura vertical con zombis delante
function acomodar(ds) {
  const vis = Z.enemigos.filter((e) => !e.muerto);
  vis.forEach((e, i) => { e.a = (i - 1) * 0.12 + aim.yaw; e.d = ds[i % ds.length]; });
}
acomodar([3.4, 7, 12, 18]); paso(1 / 60);
png(`vertical-juego-${W}x${H}.png`);
G.apuntando = true; pasos(25); acomodar([4, 8, 13]); paso(1 / 60);
png(`vertical-mira-${W}x${H}.png`);
G.apuntando = false; pasos(20);

// ---------------------------------------------------------------- giroscopio y giro de pantalla
// Celular de pie mirando al norte: alpha 0, beta 90, gamma 0
orientar(0, 90, 0); pasos(40);
const yawV = aim.yaw, pitchV = aim.pitch;
ok(Math.abs(yawV) < 0.02 && Math.abs(pitchV) < 0.02 && Math.abs(aim.roll) < 0.02, `vertical con giroscopio: yaw ${yawV.toFixed(3)}, pitch ${pitchV.toFixed(3)}, giro ${aim.roll.toFixed(3)}`);
// inclinar el celular 20° en sentido horario (sobre el eje de la cámara), mismo rumbo.
// Matriz → ángulos W3C (ZXY): alpha -90, beta 70, gamma 90. El mundo debe compensar -20°.
orientar(-90, 70, 90); pasos(60);
ok(Math.abs(aim.yaw - yawV) < 0.02 && Math.abs(aim.pitch - pitchV) < 0.02, 'inclinar no cambia hacia dónde apunta');
ok(aim.roll < -0.25 && aim.roll > -0.45, `inclinar 20° → el mundo se gira ${(aim.roll * 57.3).toFixed(0)}° para quedar nivelado`);
orientar(0, 90, 0); pasos(40);

// mantener disparar presionado y rotar a mitad de partida
el('btnDisparar').dispatch('pointerdown', { pointerId: 31 });
toque.dispatch('pointerdown', { clientX: W * 0.2, clientY: H * 0.5, pointerId: 32 });
ok(G.gatillo, 'disparando con el dedo puesto');
// el aparato gira 90° a la izquierda (apaisado), mismo rumbo: alpha 90, beta 0, gamma -90
orientar(90, 0, -90);
paso(1 / 60);
rotar(true);
pasos(3);
ok(!G.gatillo && !G.apuntando, 'al rotar se sueltan los toques (no queda disparando)');
const yAntes = aim.dragYaw;
toque.dispatch('pointermove', { clientX: 500, clientY: 100, pointerId: 32 });
ok(aim.dragYaw === yAntes, 'un arrastre que venía de antes de rotar ya no mueve la vista');
el('btnDisparar').dispatch('pointerup', { pointerId: 31 });
ok(!G.gatillo, 'soltar después de rotar no deja estados raros');
pasos(40);
ok(G.W === H && G.H === W && view.width === Math.round(H * 2) && view.height === Math.round(W * 2), `lienzo reacomodado a ${view.width}×${view.height}`);
ok(Math.abs(aim.yaw - yawV) < 0.03 && Math.abs(aim.pitch - pitchV) < 0.03, `la puntería no salta al rotar (Δyaw ${(aim.yaw - yawV).toFixed(3)}, Δpitch ${(aim.pitch - pitchV).toFixed(3)})`);
ok(Math.abs(aim.roll) < 0.03, `horizonte nivelado en horizontal (giro ${aim.roll.toFixed(3)})`);
ok(body.classList.contains('horizontal') && body.classList.contains('orientacion-distinta'), 'eligió vertical y el celular quedó de lado: aviso "Gira el celular" (no bloquea)');
ok(el('girarTexto').textContent === 'Gira el celular a vertical', `texto del aviso: "${el('girarTexto').textContent}"`);
ok(G.estado === 'juego', 'la partida sigue');
acomodar([3.4, 7, 12, 18]); paso(1 / 60);
png(`horizontal-tras-rotar-${H}x${W}.png`);
// el juego sigue funcionando en horizontal: disparar mata
let b0 = G.bajas;
for (let i = 0; i < 600 && G.bajas === b0 && G.estado === 'juego'; i++) {
  const t = Z.enemigos.find((e) => !e.muerto && !e.pacifico);
  if (t) { aim.dragYaw = t.a - aim.yaw + aim.dragYaw; aim.dragPitch += Math.atan2(-1.6 + t.T.alto * 0.88, t.d) - aim.pitch; }
  G.gatillo = i % 2 === 0; paso(1 / 60);
}
G.gatillo = false; aim.dragYaw = 0; aim.dragPitch = 0;
ok(G.bajas > b0, 'en horizontal se sigue jugando (baja tras rotar)');

// Automática: sin aviso en ninguna orientación
O.cambiarOrientacion('auto');
ok(!body.classList.contains('orientacion-distinta'), 'Automática: sin aviso de girar');
O.cambiarOrientacion('horizontal');
ok(!body.classList.contains('orientacion-distinta'), 'Horizontal elegida y celular de lado: sin aviso');

// volver a vertical
O.cambiarOrientacion('vertical');
orientar(0, 90, 0); paso(1 / 60);
rotar(false); pasos(40);
ok(G.W === W && G.H === H && body.classList.contains('vertical') && !body.classList.contains('orientacion-distinta'), 'de vuelta a vertical: sin aviso y lienzo correcto');
ok(Math.abs(aim.yaw - yawV) < 0.03 && Math.abs(aim.roll) < 0.03, 'puntería y horizonte bien al volver');

// ---------------------------------------------------------------- mano izquierda
O.cambiarMano('izq');
ok(body.classList.contains('zurdo'), 'mano izquierda: clase .zurdo (controles en espejo)');
G.inv[G.cur].cargador = 3; G.recargaT = -1;
toque.dispatch('pointerdown', { clientX: W * 0.2, clientY: H * 0.4, pointerId: 41 });
toque.dispatch('pointermove', { clientX: W * 0.2, clientY: H * 0.6, pointerId: 41 });
toque.dispatch('pointerup', { clientX: W * 0.2, clientY: H * 0.6, pointerId: 41 });
ok(G.recargaT >= 0, 'zurdo: deslizar hacia abajo en la mitad izquierda recarga');
pasos(90);
acomodar([3.4, 7, 12, 18]); paso(1 / 60);
png(`vertical-zurdo-${W}x${H}.png`);
// tutorial zurdo
settings.tutorialVisto = false;
el('btnPausa').click(); el('btnSalir').click();
el('btnSolo').click();
png('vertical-tutorial-1-zurdo.png', tutC);
ok(/izquierda/.test(el('tutTexto').textContent), 'tutorial zurdo: "' + el('tutTexto').textContent.slice(0, 50) + '…"');
// tutorial adaptado en horizontal
O.cambiarMano('der');
settings.orientacion = 'horizontal';
rotar(true); pasos(2);
png('horizontal-tutorial-1.png', tutC);
ok(/de lado/.test(el('tutTitulo').textContent), 'tutorial en horizontal: "' + el('tutTitulo').textContent + '"');
for (let i = 0; i < 3; i++) el('tutSiguiente').click();
ok(G.estado === 'juego', 'termina el tutorial');

ok(errores.length === 0, `sin errores (${errores.length}) ${errores.slice(0, 2).map(String).join(' | ')}`);
console.log(log.join('\n'));
process.exit(process.exitCode || 0);
