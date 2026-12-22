// Los topes contra trampas nunca descartan un golpe legítimo. Los disparos salen del juego de verdad (gatillo a fondo,
// cada arma y nivel, a 15, 30 y 60 cuadros por segundo, cambiando de arma) y llegan al celular del herido como los
// puede entregar la red: al instante, con temblor, o retenidos hasta casi 20 s y todos de golpe (a los 20 s sin
// noticias la sala da por ido al otro: net.js SILENCIO_MS). Y siguen frenando a quien dispara más rápido de lo posible.
// Uso: node tests/guerra/topes.mjs
import { ok, lanzar, fin } from './sala-worker.mjs';

const P = lanzar('http://localhost:8080/?net=local&app=1'); await P.listo;
// Lo común de las dos partes: disparar 60 s y repartir los golpes.
const COMUN = `
  c.detener(true);
  const { WEAPONS } = await imp('weapons.js'), Niv = await imp('armas-niveles.js');
  function tiros(guion, fps, seg) { // guion(t) -> índice del arma. Devuelve [{ t (ms), w }]
    g.nuevaPartida(false); const r = [];
    G.modo = { id: 'versus', invulnerable: () => true, disparo: () => true, finDisparo: (def) => r.push({ t: G.t * 1000, w: def.id }) };
    g.armasPara('guerra'); G.oleada = 5; G.app = true;
    const t0 = G.t;
    for (const w of G.inv) { w.reserva = Infinity; w.cargador = 1e6; } // sin recargas: lo más rápido que puede salir
    for (let n = 0; G.t - t0 < seg; n++) {
      const i = guion(G.t - t0); if (i !== G.cur) g.cambiarArma(i);
      G.gatillo = true; G.latch = false; // semiautomáticas: el dedo perfecto
      g.avanzar(1 / fps);
    }
    G.gatillo = false; return r;
  }
  const maximo = (id) => { const d = WEAPONS.find((w) => w.id === id), base = d.dano * d.perdigones * 0.8; return { t: 'hit', w: id, z: 'cabeza', d: Math.round(base * 1.8), b: Math.round(base * 10) / 10 }; };
  let quien = 0;
  function rechazos(l, entrega) { // entrega(ms) -> ms de llegada (en orden)
    const yo = 'p' + (++quien), f = { vivo: true, tm: 0 }, r = {}; let ult = 0;
    for (const s of l) { ult = Math.max(ult, entrega(s.t)); const x = V.impactoValido(yo, f, maximo(s.w), ult + 1e6); if (x) r[s.w + ':' + x] = (r[s.w + ':' + x] || 0) + 1; }
    return r;
  }
  const ENTREGAS = { 'al instante': (t) => t, 'temblor de 0,4 s': (t) => t + Math.random() * 400 };
  for (const s of [1, 3, 6, 19.5]) ENTREGAS['retenidos ' + s + ' s y de golpe'] = (t) => Math.ceil(t / (s * 1000)) * s * 1000;
  ENTREGAS['un solo corte de 19,5 s y luego normal'] = (t) => (t % 60000 < 19500 ? Math.floor(t / 60000) * 60000 + 19500 : t);
`;
let r = await P.js(COMUN + `
  const malos = {}; let n = 0; const cuenta = {};
  for (let nivel = 0; nivel <= 5; nivel++) {
    WEAPONS.forEach((w) => Niv.ponerXp(w.id, Niv.UMBRALES[nivel]));
    WEAPONS.forEach((w, i) => { for (const fps of nivel ? [60] : [15, 30, 60]) {
      const l = tiros(() => i, fps, 40); cuenta[w.id] = (l.length / 40).toFixed(1);
      for (const e in ENTREGAS) { const x = rechazos(l, ENTREGAS[e]); n += l.length; for (const k in x) { const kk = k + ' (' + e + ')'; malos[kk] = (malos[kk] || 0) + x[k]; } }
    } });
  }
  return { malos, n, cuenta };`);
console.log('  · golpes por segundo que puede dar cada arma: ' + JSON.stringify(r.cuenta));
ok(!Object.keys(r.malos).length, `cada arma y nivel, sin soltar el gatillo: ${r.n} golpes al máximo daño y ninguno descartado ${JSON.stringify(r.malos).slice(0, 400)}`);

r = await P.js(COMUN + `
  const malos = {}; let n = 0;
  const rnd = (k) => { let arma = 0, hasta = 0; return (t) => { if (t >= hasta) { hasta = t + 0.33 + Math.random() * k; arma = Math.floor(Math.random() * 4); } return arma; }; };
  const GUIONES = { 'rifle y remate con magnum': (t) => (t % 2 < 0.85 ? 2 : 3), 'pistola y remate con escopeta': (t) => (t % 2.4 < 1.2 ? 0 : 1), 'rifle y escopeta': (t) => (t % 2 < 0.85 ? 2 : 1) };
  for (const q in GUIONES) for (const fps of [60]) { const l = tiros(GUIONES[q], fps, 60); for (const e in ENTREGAS) { const x = rechazos(l, ENTREGAS[e]); n += l.length; for (const k in x) { const kk = q + ' ' + k + ' (' + e + ')'; malos[kk] = (malos[kk] || 0) + x[k]; } } }
  for (let i = 0; i < 6; i++) { const l = tiros(rnd(1.2), 60, 60); for (const e in ENTREGAS) { const x = rechazos(l, ENTREGAS[e]); n += l.length; for (const k in x) { const kk = 'al azar ' + k; malos[kk] = (malos[kk] || 0) + x[k]; } } }
  return { malos, n };`);
ok(!Object.keys(r.malos).length, `cambiando de arma en plena pelea: ${r.n} golpes y ninguno descartado ${JSON.stringify(r.malos).slice(0, 500)}`);

// Granadas: 2 por vida, y una vida dura al menos 3 s de espera + 1,6 s de protección.
r = await P.js(`c.detener(true); const real = performance.now; let t = 1e6; performance.now = () => t;
  const res = {};
  for (const [nombre, entrega] of [['al instante', (x) => x], ['retenidas 6 s y de golpe', (x) => Math.ceil(x / 6000) * 6000]]) {
    const f = { vivo: true }, base = t; let mal = 0;
    for (let vida = 0; vida < 60; vida++) for (let k = 0; k < 2; k++) { t = Math.max(t, base + entrega(vida * 4600 + k * 60)); if (V.impactoValido('g', f, { t: 'hit', d: 110, w: 'granada', z: 'granada' }, t)) mal++; }
    res[nombre] = mal; t += 1e6;
  }
  performance.now = real; return res;`);
ok(Object.values(r).every((x) => x === 0), `granadas: 2 por vida durante 60 vidas seguidas, ninguna descartada (${JSON.stringify(r)})`);

// Y a un tramposo sí lo frena: 100 disparos por segundo durante un minuto.
r = await P.js(COMUN + `
  const f = { vivo: true, tm: 0 }, r = {};
  for (const w of WEAPONS) { let si = 0; for (let t = 0; t < 60000; t += 10) if (!V.impactoValido('malo' + w.id, f, maximo(w.id), t + 1e6)) si++; r[w.id] = Math.round(si / (60 / w.cadencia) * 100) / 100; }
  const mas = V.impactoValido('x', f, { d: 60, w: 'pistola' }, 1), muerto = V.impactoValido('y', { vivo: false, tm: 1 }, maximo('pistola'), 1), fuera = V.impactoValido('z', { vivo: false, eliminado: true, tm: 1.5 }, maximo('rifle'), 1);
  return { r, mas, muerto, fuera };`);
ok(Object.values(r.r).every((x) => x <= 1.4), `ametralladora de 100 tiros por segundo: en un minuto entran ${JSON.stringify(r.r)} veces lo que permite el arma`);
ok(r.mas === 'dano' && r.muerto === 'no-vivo' && r.fuera === 'no-vivo', 'y siguen rechazados el daño imposible y los disparos de alguien caído o eliminado');
await fin();
