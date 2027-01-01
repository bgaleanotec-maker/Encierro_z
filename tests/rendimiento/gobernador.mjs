// Gobernador de calidad con celulares simulados: cada cuadro dura lo que ese celular tardaría en el escalón
// vigente, redondeado a la pantalla (60, 90 o 120 Hz). Se mira que no se quede feo, que vuelva a subir, que no
// suba y baje a cada rato y que no recorte la resolución cuando eso no ayuda.
// Uso: node tests/rendimiento/gobernador.mjs
const g = globalThis; g.window = g;
const R = await import('../../www/js/rendimiento.js');
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const { rend } = R;

/** coste(escalon, dpr) en ms; hz de la pantalla. Devuelve { segundos por escalón, cambios, tiempo lento }. */
function correr(seg, hz, coste) {
  const vs = 1000 / hz, uso = [0, 0, 0, 0, 0], c0 = rend.cambios;
  let t = 0, lento = 0;
  while (t < seg * 1000) {
    const ms = Math.max(1, Math.ceil(coste(rend.escalon, R.dpr(2.75), t / 1000) / vs - 1e-6)) * vs;
    uso[rend.escalon] += ms / 1000; if (ms > 20) lento += ms / 1000;
    R.medirCuadro(ms); t += ms;
  }
  return { uso, cambios: rend.cambios - c0, lento };
}
const nuevo = () => { R.ponerModo('alta'); R.ponerModo('auto'); };

nuevo();
let r = correr(8, 60, () => 30);
ok(rend.escalon > 0, `arranque pesado (8 s): baja a ${rend.escalon}`);
r = correr(90, 60, () => 9);
ok(rend.escalon === 0, `pantalla de 60 Hz: cuando ya va fluido, vuelve a la calidad completa (escalón ${rend.escalon}; antes se quedaba abajo para siempre)`);

nuevo();
r = correr(180, 60, () => 33);
ok(R.dpr(2.75) === 2 && r.uso[3] + r.uso[4] < 12, `celular que limita a 30 cuadros: no se queda pixelado (densidad ${R.dpr(2.75)}; ${(r.uso[3] + r.uso[4]).toFixed(0)} s de 180 con menos resolución)`);

nuevo();
r = correr(120, 60, (e, d) => 4 + 6.5 * d * d / 2);     // lo lento es pintar píxeles: 17 ms a densidad 2, 11 a 1,5
ok(rend.escalon >= 2 && r.lento < 15, `celular lento por la resolución: baja y queda a 60 (escalón ${rend.escalon}, ${r.lento.toFixed(0)} s lentos de 120)`);

nuevo();
r = correr(600, 60, (e) => (e <= 1 ? 22 : 12));          // el escalón 1 no alcanza y el 2 sí: tentación de subir y bajar
ok(r.cambios <= 14 && r.lento < 45, `celular justo en el límite, 10 minutos: ${r.cambios} cambios y ${r.lento.toFixed(0)} s lentos (las pruebas de subir se espacian)`);

nuevo();
r = correr(120, 60, (e, d) => 30 * d);                   // muy lento siempre
ok(R.dpr(3) >= 1.25 && R.dpr(3) < 2, `muy lento: en automático la densidad no baja de 1,25 (queda ${R.dpr(3)})`);
R.ponerModo('ahorro'); ok(R.dpr(3) === 1, '"Ahorro de batería" sí usa 1');

for (const hz of [60, 90, 120]) { nuevo(); r = correr(60, hz, () => 7); ok(r.cambios === 0, `${hz} Hz y sobrado: no toca nada`); }

nuevo();
r = correr(20, 60, (e, d, t) => (Math.floor(t * 2) % 2 && t * 2 % 1 < 0.03 ? 60 : 8)); // tirones sueltos
ok(r.cambios === 0, 'tirones sueltos de 60 ms no bajan la calidad');

// Lo que se ve en Ajustes: promedio, peor 1 % y cuadros lentos (50 ms o más, como los cuenta Android).
R.reiniciarMedida(); for (let i = 0; i < 200; i++) R.anotarCuadro(16.7);
ok(R.medida() === null, 'con menos de 10 s jugados no dice nada');
R.reiniciarMedida(); for (let i = 0; i < 1000; i++) R.anotarCuadro(i % 50 === 0 ? 66 : 16.7);
R.anotarCuadro(4000); // otra app encima
let q = R.medida(); ok(q.fps >= 55 && q.peor1 === 15 && q.lentos === 2, `60 por segundo con tirones: ${q.fps} de promedio, ${q.peor1} en el peor 1 %, ${q.lentos} % lentos`);
R.reiniciarMedida(); for (let i = 0; i < 400; i++) R.anotarCuadro(i % 2 ? 60 : 40);
q = R.medida(); ok(q.fps === 20 && q.lentos === 50, `un celular que va a 20: ${q.lentos} % lentos (Google cuenta la sesión como lenta desde 25 %)`);
process.exit(process.exitCode || 0);
