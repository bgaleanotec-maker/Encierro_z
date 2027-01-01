// ¿Se mueven parejo los zombis y los rivales? El juego calcula 60 pasos por segundo, pero la pantalla pide cuadros a
// su ritmo: a 90 Hz, uno de cada tres cuadros salía sin que nada se moviera; a 60 Hz, cuando el reloj tiembla un
// poco, salían cuadros con 0 o 2 pasos. Aquí se imita el reloj de la pantalla y se mide cuánto avanzó lo DIBUJADO en
// cada cuadro contra lo que tenía que avanzar en ese tiempo (Gaffer on Games, «Fix Your Timestep»).
// Uso: node tests/rendimiento/suavidad.mjs
import { instalar, errores } from '../juego/dom.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 412, H: 860, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
const R = new URL('../../www/js/', import.meta.url).href;
await import(R + 'main.js');
const { G, Z } = globalThis.__juego;
const Gm = await import(R + 'game.js'), { intercalar } = await import(R + 'enemies.js');
let semilla = 7;
Math.random = () => { semilla = (semilla * 16807) % 2147483647; return (semilla - 1) / 2147483646; };

/** Duración de cada cuadro (s). tiembla: ± ms del reloj. falla: uno de cada tantos cuadros dura el doble. */
function* reloj(hz, n, tiembla, falla) {
  let antes = 0;
  for (let i = 0, k = 0; i < n; i++) { k += falla && i % falla === falla - 1 ? 2 : 1; const t = k / hz + (Math.random() - 0.5) * 2 * tiembla / 1000; yield t - antes; antes = t; }
}
/** Error típico (raíz del cuadrado medio) de lo que avanza cada cuadro, en % de lo que debía avanzar; y cuadros quietos. */
function irregular(hz, { tiembla = 0.3, falla = 0 } = {}) {
  Gm.nuevaPartida(false); Z.limpiar(); G.porGenerar = 0; G.oleadaActiva = false; G.entreT = -1; G.estado = 'juego'; G.cambioK = 1;
  const e = Z.generar('runner', 0, 0, 24, 24); e.a = 0; e.d = 24; e.entra = 0; e.seed = 0.5;
  Gm.relojJuego.acumulado = 0;
  // lo que ve el jugador: la distancia que tiene el zombi en el momento de pintarlo
  let visto = e.d; const rest = intercalar.pintar;
  intercalar.lista = [{ prof: 1e9 }]; intercalar.pintar = () => { visto = e.d; };
  let antes = visto, suma = 0, n = 0, quietos = 0, v = 0, dist = 0, tiempo = 0; const pasos = [];
  for (const dt of reloj(hz, hz * 3, tiembla, falla)) { Gm.avanzar(dt); intercalar.lista = [{ prof: 1e9 }]; pasos.push([antes - visto, dt]); antes = visto; }
  intercalar.lista = null; intercalar.pintar = rest;
  for (const [d, dt] of pasos.slice(5)) { dist += d; tiempo += dt; }
  v = dist / tiempo;
  for (const [d, dt] of pasos.slice(5)) { const r = d / (v * dt) - 1; suma += r * r; n++; if (Math.abs(d) < 1e-6) quietos++; }
  return { error: Math.sqrt(suma / n) * 100, quietos: quietos / n * 100, v, fin: e.d };
}
const casos = [['60 Hz, reloj que tiembla 0,3 ms', 60, {}], ['60 Hz con un cuadro perdido de cada 10', 60, { falla: 10 }], ['90 Hz', 90, {}], ['50 cuadros por segundo', 50, {}]];
for (const [nombre, hz, o] of casos) {
  const r = irregular(hz, o);
  ok(r.error < 12 && r.quietos < 1, `${nombre}: cada cuadro se aparta ${r.error.toFixed(1)} % de lo que debía avanzar; ${r.quietos.toFixed(1)} % de los cuadros sin moverse`);
}

// Guerra: si camino de lado, todo el lugar se mueve conmigo. Se mira mi posición en el momento de pintar.
const Reto = await import(R + 'modos/reto.js'), V = await import(R + 'modos/versus.js');
function deLado(hz) {
  Reto.grabar(); V.mover(1);
  const yo = Reto._estado.yo, m = G.modo, pinta = m.dibujar; let visto = [yo.x, yo.z], antes = null; const pasos = [];
  m.dibujar = (...a) => { visto = [yo.x, yo.z]; pinta(...a); };
  for (const dt of reloj(hz, hz * 2, 0.3, 0)) { Gm.avanzar(dt); if (antes) pasos.push([Math.hypot(visto[0] - antes[0], visto[1] - antes[1]), dt]); antes = visto; }
  m.dibujar = pinta; V.mover(0);
  const u = pasos.slice(5), v = u.reduce((s, p) => s + p[0], 0) / u.reduce((s, p) => s + p[1], 0);
  return { error: Math.sqrt(u.reduce((s, [d, dt]) => s + (d / (v * dt) - 1) ** 2, 0) / u.length) * 100, quietos: u.filter((p) => p[0] < 1e-6).length / u.length * 100, v };
}
for (const hz of [60, 90]) { const r = deLado(hz); ok(r.v > 0.5 && r.error < 12 && r.quietos < 1, `Guerra a ${hz} Hz, caminando de lado a ${r.v.toFixed(1)} m/s: cada cuadro se aparta ${r.error.toFixed(1)} %; ${r.quietos.toFixed(1)} % quietos`); }
Gm.salir();

// Solo cambia lo pintado: después de dibujar, cada valor vuelve a ser exactamente el que calculó el paso.
const Su = await import(R + 'suave.js');
const zs = Array.from({ length: 5 }, (_, i) => ({ a: 3.1 - i * 0.01, d: 9 + i * 1.37, fase: i, seed: i / 7, muerto: false }));
Su.antesDelPaso(zs, null);
zs[0].a = -3.12; zs[0].d -= 0.0537;           // cruza de +180 a -180 grados
zs[1].d -= 0.01; zs[1].muerto = true;          // cae en este paso
zs[2].d = 25;                                  // reaparece lejos: no se ve viajar
zs[3].seed = 0.99; zs[3].d = 9.5;              // la casilla ahora es de otro zombi
zs[4].d -= 0.02;
const real = zs.map((e) => [e.a, e.d, e.fase]);
Su.mezclar(0.5);
const medio = Math.abs(Math.abs(zs[0].a) - Math.PI) < 0.05 && Math.abs(zs[4].d - (real[4][1] + 0.01)) < 1e-12;
ok(medio, 'a mitad de camino se pinta a mitad de camino, también al pasar por detrás');
ok(zs[1].d === real[1][1] && zs[2].d === 25 && zs[3].d === 9.5, 'el que cae, el que reaparece y el que es otro no se pintan a medias');
Su.soltar();
ok(zs.every((e, i) => e.a === real[i][0] && e.d === real[i][1] && e.fase === real[i][2]), 'después de pintar, todo queda en su valor exacto: las reglas no cambian');
ok(errores.length === 0, `sin errores (${errores.length}${errores.length ? ': ' + errores[0] : ''})`);
process.exit(process.exitCode || 0);
