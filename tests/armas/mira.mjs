// La mira con aumento («el cerco»), sin navegador: abre y cierra, amplía el mundo y la cámara lo mismo, usa el zoom de la
// cámara solo si existe, no borra la linterna, reconoce rival y compañero, y limpia la pantalla. Uso: node tests/armas/mira.mjs
import { instalar, el } from '../juego/dom.mjs';
instalar({ W: 390, H: 800, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }), 'sv.ambiente.v1': JSON.stringify({ escenario: 'casa' }) } });
await import('../../www/js/main.js');
const C = await import('../../www/js/camera.js'), W = await import('../../www/js/world.js'), Juego = await import('../../www/js/game.js');
const { G, aim, Z, paso } = globalThis.__juego;
let mal = 0; const ok = (c, t) => { console.log((c ? '  ✓ ' : '  ✗ ') + t); if (!c) mal++; };
const p = (n) => { for (let i = 0; i < n; i++) paso(1 / 60); }, espera = (ms) => new Promise((r) => setTimeout(r, ms));
const escala = () => +((/scale\(([\d.]+)\)/.exec(String(el('cam').style.transform || '')) || [0, 1])[1]);
el('btnSolo').click(); for (let i = 0; i < 40 && G.estado !== 'juego'; i++) await espera(30);
G.porGenerar = 0; G.oleadaActiva = false; Z.limpiar(); G.oleada = 6; await G.listaMira;
const M = await import('../../www/js/mira.js'), focal = () => W.cam.focal, normal = 400 / Math.tan(35 * Math.PI / 180);

// ---- qué armas la llevan
ok(M.tiene('rifle') && !M.tiene('pistola') && !M.tiene('escopeta') && !M.tiene('magnum'), 'solo el rifle lleva la mira con aumento');
G.cur = 0; G.cambioK = 1; G.apuntando = true; p(40); ok(!M.mira.abierta && focal() / normal > 1.4 && focal() / normal < 1.7, 'con la pistola se apunta como siempre'); G.apuntando = false; p(40);

// ---- abrir, cambiar de aumento y cerrar
G.cur = 2; G.cambioK = 1; p(10); ok(Math.abs(focal() - normal) < 1, 'sin apuntar, la vista de siempre');
G.apuntando = true; let abrio = 0; for (let i = 1; i <= 60 && !abrio; i++) { p(1); if (M.mira.v >= 1) abrio = i; }
ok(abrio > 8 && abrio < 26, `abre en ${(abrio / 60).toFixed(2)} s`);
ok(Math.abs(focal() / normal - 4) < 0.01, 'empieza en 4 aumentos: ' + (focal() / normal).toFixed(2));
const vistos = [4]; for (let i = 0; i < 3; i++) { Juego.cambiarAumento(); p(2); vistos.push(Math.round(focal() / normal)); }
ok(vistos.join() === '4,6,2,4', 'el botón recorre 2, 4 y 6: ' + vistos);
ok(document.body.classList.contains('en-mira') && el('btnAumento').textContent === '4×', 'la pantalla se limpia y el botón dice el aumento');
G.apuntando = false; let cerro = 0; for (let i = 1; i <= 60 && !cerro; i++) { p(1); if (!M.mira.abierta) cerro = i; }
ok(cerro > 0 && cerro < 15, `cierra en ${(cerro / 60).toFixed(2)} s`); p(30); ok(Math.abs(focal() - normal) < 1.5 && !document.body.classList.contains('en-mira'), 'al soltar, todo vuelve');

// ---- interrupciones: recargar, cambiar de arma, caer y pausar no la dejan pegada
for (const [n, f, des] of [['recargar', () => { G.inv[2].cargador = 3; G.recargaT = 0; }, () => { G.recargaT = -1; }], ['cambiar de arma', () => { G.cur = 0; G.cambioK = 0; }, () => { G.cur = 2; G.cambioK = 1; }], ['caer', () => { G.caido = true; }, () => { G.caido = false; }]]) {
  G.apuntando = true; p(60); const antes = M.mira.abierta; f(); p(30); const d = !M.mira.abierta || G.caido; ok(antes && d && !document.body.classList.contains('en-mira'), n + ' cierra la mira'); des(); G.apuntando = false; p(40);
}

// ---- a qué se le apunta
const zombi = (a, d) => { const e = Z.generar('walker', 0, 0, 5, 5); Object.assign(e, { a, d, atk: 99, entra: 0 }); return e; };
aim.dragYaw = 0; aim.dragPitch = -0.05; const z = zombi(0, 12); let ctx = G.ctx; const textos = []; const ft = ctx.fillText; ctx.fillText = function (t, ...a) { textos.push(String(t)); return ft && ft.call(this, t, ...a); };
G.apuntando = true; p(50); textos.length = 0; p(1); ok(textos.some((t) => /^1[12] m$/.test(t)), 'dice la distancia del zombi: ' + textos.join(' | '));
aim.dragYaw = 1; p(4); textos.length = 0; p(1); ok(!textos.some((t) => / m$/.test(t)), 'sin blanco no hay distancia'); aim.dragYaw = 0;
Z.limpiar(); G.modo = { id: 'prueba', blancos: (f) => f(195, 380, 20, 170, 370, 220, 520, 17, true) }; textos.length = 0; p(2); ok(textos.some((t) => /ALIADO · 17 m|ALLY · 17 m/.test(t)), 'al compañero lo marca como aliado');
G.modo = null; G.apuntando = false; p(40);

// ---- la cámara: sin zoom se estira; con zoom, la imagen y el mundo crecen lo mismo
C.camara.activa = true; C.salud.virtual = false;
G.apuntando = true; p(60); ok(Math.abs(escala() - 4) < 0.01, 'cámara sin zoom: se estira ' + escala()); G.apuntando = false; p(40); ok(escala() === 1, 'al bajar la mira la imagen queda como estaba');
const pedidos = []; let zoom = 1, tarda = 60, falla = false;
const pista = { readyState: 'live', getCapabilities: () => ({ zoom: { min: 1, max: 5, step: 0.1 }, torch: true }), getSettings: () => ({ zoom }), applyConstraints: async (c) => { const a = c.advanced[0]; pedidos.push(a); await espera(tarda); if (falla) throw new Error('no'); if (a.zoom) zoom = a.zoom; } };
C.camara.stream = { getVideoTracks: () => [pista] }; el('cam').requestVideoFrameCallback = (f) => setTimeout(f, 20); C.revisarZoom();
ok(C.zoomCamara.max === 5, 'lee el zoom que ofrece la cámara');
await C.ajustarPista(pista, { torch: true });
const corre = async (n, mira = () => {}) => { for (let i = 0; i < n; i++) { p(1); mira(); await espera(6); } };
G.apuntando = true; await corre(12); ok(!pedidos.some((a) => a.zoom), 'una mirada rápida no molesta a la cámara');
let salto = 0; await corre(80, () => { if (M.mira.v >= 1) salto = Math.max(salto, Math.abs(escala() * C.zoomCamara.puesto - 4)); });
ok(zoom === 4 && escala() === 1, `al quedarse apuntando, la cámara hace el aumento (zoom ${zoom}, estirada ${escala()})`);
ok(salto < 0.02, 'imagen y mundo crecen siempre lo mismo');
ok(pedidos[pedidos.length - 1].torch === true, 'pedir zoom no apaga la linterna');
Juego.cambiarAumento(); await corre(60); ok(zoom === 5 && Math.abs(escala() - 1.2) < 0.01, `6 aumentos con una cámara de 5: la cámara pone 5 y se estira ${escala()}`); Juego.cambiarAumento(); Juego.cambiarAumento();
await corre(60); G.apuntando = false; let peor = 1; await corre(70, () => { if (!M.mira.abierta) peor = Math.max(peor, C.zoomCamara.puesto); });
ok(zoom === 1 && peor === 1, 'al bajar, la compuerta espera a que la cámara vuelva a 1'); ok(C.zoomCamara.ms > 40, 'mide cuánto tarda: ' + C.zoomCamara.ms.toFixed(0) + ' ms');
falla = true; G.apuntando = true; await corre(70); ok(C.zoomCamara.max === 1 && Math.abs(escala() - 4) < 0.01, 'si la cámara rechaza el zoom, se estira y no se insiste'); const cuantos = pedidos.length; await corre(40); ok(pedidos.length === cuantos, 'no vuelve a pedirlo'); G.apuntando = false; p(40);
console.log(mal ? `${mal} con problemas` : 'Todo bien'); process.exit(mal ? 1 : 0);
