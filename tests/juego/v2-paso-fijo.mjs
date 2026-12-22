// Velocidad real del juego con pocos cuadros por segundo (informe del dueño: "es lento").
// Antes: dt limitado a 0,05 s → por debajo de 20 fps todo iba en cámara lenta. Ahora: pasos fijos de 1/60 s con
// acumulador (hasta 4 por cuadro). Se comprueba que a 60, 30 y 15 fps el juego avanza lo mismo en 2 s de reloj,
// y se miden los milisegundos de cálculo + dibujo por cuadro en este servidor (Node + Skia en CPU, sin GPU):
// NO son cifras de un celular.
// Uso: node tests/juego/v2-paso-fijo.mjs
import { instalar, errores } from './dom.mjs';

const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 412, H: 860, url: 'http://localhost:8080/', nativo: true, storage: { 'sv.ajustes.v1': JSON.stringify({ tutorialVisto: true, avisoLuz: true }) } });
const R = new URL('../../www/js/', import.meta.url).href;
await import(R + 'main.js');
const { G, Z, paso } = globalThis.__juego;
const Gm = await import(R + 'game.js');

// azar repetible: las tres corridas ven exactamente los mismos números
let semilla = 1;
Math.random = () => { semilla = (semilla * 16807) % 2147483647; return (semilla - 1) / 2147483646; };

function preparar() {
  semilla = 1;
  Gm.nuevaPartida(false);
  Z.limpiar(); G.porGenerar = 0; G.oleadaActiva = false; G.entreT = -1;
  G.estado = 'juego'; G.cambioK = 1;
  const e = Z.generar('walker', 0, 0, 12, 12); e.a = 0; e.d = 12; e.entra = 0;
  const w = G.inv[0]; w.cargador = 0; w.reserva = 50; G.recargaT = -1; Gm.recargar();
  Gm.relojJuego.acumulado = 0; Gm.relojJuego.descartado = 0;
  return e;
}
function correr(fps, seg, viejo) {
  const e = preparar(), t0 = G.t, d0 = e.d, dt = 1 / fps;
  const n = Math.round(seg * fps);
  let ms = 0;
  for (let i = 0; i < n; i++) {
    const a = performance.now();
    if (viejo) paso(Math.min(dt, 0.05)); // como era antes
    else Gm.avanzar(dt);
    ms += performance.now() - a;
  }
  return { sim: G.t - t0, camino: d0 - e.d, recargado: G.inv[0].cargador > 0, msCuadro: ms / n };
}

const r60 = correr(60, 2), r30 = correr(30, 2), r15 = correr(15, 2), v15 = correr(15, 2, true), r10 = correr(10, 2);
const cerca = (a, b, tol) => Math.abs(a - b) <= tol;
console.log(`  · 60 fps: ${r60.sim.toFixed(3)} s simulados, zombi avanzó ${r60.camino.toFixed(3)} m`);
console.log(`  · 30 fps: ${r30.sim.toFixed(3)} s, ${r30.camino.toFixed(3)} m · 15 fps: ${r15.sim.toFixed(3)} s, ${r15.camino.toFixed(3)} m`);
console.log(`  · antes, a 15 fps: ${v15.sim.toFixed(3)} s, ${v15.camino.toFixed(3)} m (cámara lenta ×${(v15.sim / 2).toFixed(2)})`);
ok(cerca(r60.sim, 2, 0.02) && cerca(r30.sim, 2, 0.02) && cerca(r15.sim, 2, 0.02), '2 s de reloj = 2 s de juego a 60, 30 y 15 fps');
ok(cerca(r30.camino, r60.camino, 0.02) && cerca(r15.camino, r60.camino, 0.02), 'el zombi recorre la misma distancia a 60, 30 y 15 fps (mismos pasos de 1/60 s)');
ok(r60.recargado && r30.recargado && r15.recargado, 'la recarga termina a tiempo en los tres casos');
ok(v15.sim < 1.6, `antes, a 15 fps el juego iba a ${Math.round(v15.sim / 2 * 100)} % de la velocidad`);
ok(r10.sim < 1.45 && Gm.relojJuego.descartado > 0, `por debajo de 15 fps (4 pasos por cuadro como máximo) se descarta tiempo en vez de acumular atraso (10 fps → ${(r10.sim / 2 * 100).toFixed(0)} %)`);
ok(Gm.avanzar(3) <= 1, 'al volver de segundo plano (3 s dormido) no simula el tiempo perdido');

console.log('\n  Milisegundos por cuadro (cálculo + dibujo en lienzo Skia por CPU, 412×860, 1 zombi), en ESTE servidor.');
console.log('  No son cifras de un celular: allí el dibujo va por GPU y la CPU es otra. Medir en el equipo con Ajustes > Mostrar FPS.');
console.log(`  · 60 fps (1 paso por cuadro): ${r60.msCuadro.toFixed(2)} ms · 30 fps (2 pasos): ${r30.msCuadro.toFixed(2)} ms · 15 fps (4 pasos): ${r15.msCuadro.toFixed(2)} ms`);
ok(errores.length === 0, `sin errores (${errores.length})`);
process.exit(process.exitCode || 0);
