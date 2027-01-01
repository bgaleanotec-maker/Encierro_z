// Destellos y flash del celular: máximo 3 por segundo, aviso, batería, celulares lentos o sin flash,
// Guerra, pausa y linterna del escenario Apagón. El LED es simulado.
// Uso: node tests/armas/luces.mjs
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
let t = 0, ev = [], retraso = 40, falla = false, caps = { torch: true }, estadoLedReal = false;
const espera = [];
globalThis.setTimeout = (f, ms) => { espera.push({ en: t + ms, f }); espera.sort((a, b) => a.en - b.en); return 1; };
const micro = async () => { for (let i = 0; i < 8; i++) await null; };
const avanzar = async (ms) => { const fin = t + ms; await micro(); while (espera.length && espera[0].en <= fin) { const x = espera.shift(); t = Math.max(t, x.en); x.f(); await micro(); } t = fin; await micro(); };
const nuevaPista = () => ({
  readyState: 'live', getCapabilities: () => caps,
  applyConstraints(c) {
    if (Object.keys(c).join() !== 'advanced' || Object.keys(c.advanced[0]).join() !== 'torch') throw new Error('mezcla restricciones');
    return new Promise((si, no) => setTimeout(() => { if (falla) return no(new Error('x')); if (c.advanced[0].torch !== estadoLedReal) { estadoLedReal = c.advanced[0].torch; ev.push([t, estadoLedReal]); } si(); }, retraso));
  },
});
let pista = nuevaPista(), bat = { level: 0.8, charging: false, l: {}, addEventListener(n, f) { this.l[n] = f; } };
const oyentes = {};
globalThis.document = { hidden: false, getElementById: (id) => (id === 'cam' && pista ? { srcObject: { getVideoTracks: () => [pista] } } : null), addEventListener: (n, f) => { oyentes[n] = f; } };
globalThis.localStorage = { getItem: () => null, setItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { getBattery: () => Promise.resolve(bat) }, configurable: true });
const R = new URL('../../www/js/', import.meta.url).href;
const D = await import(R + 'armas/destello.js');
const { settings } = await import(R + 'settings.js');
const nuevo = () => { ev = []; espera.length = 0; estadoLedReal = false; retraso = 40; falla = false; caps = { torch: true }; pista = nuevaPista(); bat.level = 0.8; bat.charging = false; settings.flash = settings.destellos = settings.avisoLuz = true; D.ponerReloj(() => t); };
const ventana = (L) => L.reduce((m, a) => Math.max(m, L.filter((b) => b >= a && b < a + 1000).length), 0);
const prendidas = () => ev.filter((e) => e[1]).map((e) => e[0]);

nuevo(); delete settings.avisoLuz;
D.destelloDisparo(1); await avanzar(500);
ok(ev.length === 0 && D.avisoPendiente(), 'antes de responder el aviso no se prende el flash');
D.destelloDisparo(1);
ok(D.luzDisparo() > 0 && D.luzDisparo() <= 0.25, 'antes de responder el aviso el destello en pantalla es suave');
D.responderAviso(false); await avanzar(400); D.destelloDisparo(1); await avanzar(400);
ok(ev.length === 0 && !settings.flash && !settings.destellos, '"sin destellos" apaga flash y destellos fuertes');

nuevo();
const grandes = [];
for (let i = 0; i < 110; i++) { if (D.destelloDisparo(0.6)) grandes.push(t); if (i % 7 === 0 && D.pedirDestello()) grandes.push(t); await avanzar(90); }
ok(grandes.length > 20 && ventana(grandes) <= D.MAX_POR_SEGUNDO, `ráfaga de rifle 10 s con explosiones: ${ventana(grandes)} destellos como máximo en cualquier segundo`);
ok(prendidas().length > 15 && ventana(prendidas()) <= 3, `el flash prende ${ventana(prendidas())} veces por segundo como máximo`);
await avanzar(500);
ok(estadoLedReal === false, 'al terminar la ráfaga queda apagado');

{ // la explosión no espera la separación entre tiros, pero tampoco pasa del tope
  nuevo(); await avanzar(2000); const g = []; let vistas = 0, total = 0;
  for (let i = 0; i < 300; i++) { if (i % 11 === 5) { total++; const e = D.destelloMayor(); if (e >= 0) { vistas++; if (!g.length || Math.abs(g[g.length - 1] - t) > 60) g.push(t + e); ok2(D.destelloMayor() === e); } } if (D.destelloDisparo(0.6)) g.push(t); await avanzar(61); }
  function ok2(c) { if (!c) ok(false, 'dos avisos de la misma explosión son uno'); }
  ok(ventana(g) <= D.MAX_POR_SEGUNDO && vistas / total > 0.9, `tiros y explosiones seguidas: ${ventana(g)} destellos como máximo por segundo; se ven ${vistas} de ${total} explosiones`);
  nuevo(); await avanzar(2000); D.destelloDisparo(1); await avanzar(120); ok(D.destelloMayor() === 0 && !D.pedirDestello(), 'una explosión justo después de un tiro sí alumbra, y el tiro que sigue espera'); await avanzar(400); ok(D.destelloDisparo(1), 'y luego los tiros vuelven a alumbrar'); await avanzar(3000);
}

nuevo(); D.destelloDisparo(1); await avanzar(1000);
ok(ev.length === 2 && ev[1][0] - ev[0][0] >= 70 && ev[1][0] - ev[0][0] < 200, `un tiro = un destello de ${ev[1][0] - ev[0][0]} ms`);
ok(D.retrasoLed() === 40, `mide el retraso del celular (${D.retrasoLed()} ms)`);
nuevo(); D.destelloDisparo(1, true); await avanzar(500);
ok(ev.length === 0 && D.luzDisparo() === 0, 'con silenciador no hay flash ni destello');

nuevo(); retraso = 400;
for (let i = 0; i < 6; i++) { D.destelloDisparo(1); await avanzar(1500); }
ok(prendidas().length === 1 && D.estadoLed() === 'lento', 'celular lento: deja de usar el flash al disparar (queda la pantalla)');
D.linterna(true); await avanzar(1000);
ok(estadoLedReal === true, 'celular lento: la linterna fija sí sirve');

nuevo(); caps = {}; D.destelloDisparo(1); await avanzar(500);
ok(ev.length === 0 && D.estadoLed() === 'no' && D.luzDisparo() === 0, 'celular sin flash: solo pantalla, sin error');
nuevo(); pista = null; D.destelloDisparo(1); D.linterna(true); await avanzar(500); ok(D.estadoLed() === 'no', 'sin cámara no pasa nada');
nuevo(); falla = true; for (let i = 0; i < 6; i++) { D.destelloDisparo(1); await avanzar(1000); }
ok(D.estadoLed() === 'no', 'si la cámara rechaza la orden tres veces, no insiste');

nuevo(); D.linterna(true); D.linterna(true); await avanzar(300);
ok(estadoLedReal && ev.length === 1, 'Apagón: linterna fija, una sola orden');
D.destelloDisparo(1); await avanzar(500); ok(estadoLedReal && ev.length === 1, 'disparar no apaga la linterna');
document.hidden = true; oyentes.visibilitychange(); await avanzar(300); document.hidden = false;
ok(!estadoLedReal, 'al salir de la app se apaga');
nuevo(); D.linterna(true); await avanzar(200); D.linterna(false); await avanzar(200); ok(!estadoLedReal, 'en pausa o al salir de Apagón se apaga');
nuevo(); D.linterna(true); D.linterna(false); await avanzar(300); ok(!estadoLedReal, 'prender y apagar enseguida no la deja prendida');

nuevo(); D.linterna(true); await avanzar(300); bat.level = 0.15; bat.l.levelchange(); await avanzar(300);
ok(!estadoLedReal && !D.flashPermitido(), 'batería al 15 %: se apaga y no vuelve a prender');
bat.charging = true; bat.l.chargingchange(); ok(D.flashPermitido(), 'cargando: se puede usar otra vez');
nuevo(); D.bloquearLed(true); D.destelloDisparo(1); D.linterna(true); await avanzar(500);
ok(ev.length === 0, 'en Guerra no se usa el flash (se apunta a la cara)');

// ---------------------------------------------------------------- unión con v2: gobernador, WebXR y linterna manual
const Rend = await import(R + 'rendimiento.js');
nuevo(); Rend.ponerModo('ahorro'); D.destelloDisparo(1); D.linterna(true); await avanzar(500);
ok(ev.length === 0 && !D.flashPermitido(), 'calidad en el escalón más bajo: sin flash (ahorra batería)');
Rend.ponerModo('auto'); Rend.rend.escalon = 0;
nuevo(); D.marcarXR(true); D.destelloDisparo(1); const luzXR = D.luzDisparo(); await avanzar(500);
ok(ev.length === 0 && luzXR > 0, 'en una sesión WebXR no se usa el LED; queda la luz en pantalla');
D.marcarXR(false);
nuevo(); settings.flash = false; D.linternaManual(true); await avanzar(300);
ok(estadoLedReal === true, '"Usar linterna" (poca luz) prende el LED aunque el flash al disparar esté apagado');
D.linterna(false); await avanzar(300); ok(estadoLedReal === true, 'la linterna pedida no se apaga sola en el cuadro siguiente');
D.linternaManual(false); await avanzar(300); ok(estadoLedReal === false, 'y se apaga al quitarla');
