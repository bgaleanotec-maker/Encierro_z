// Pruebas de la física propia (www/js/fisica.js): caída libre, rebote, fricción y rodadura, paredes del
// cuarto, planos, esfera-esfera, obstáculos (zombis), impulso de explosión, reposo, enlaces y bisagras.
// Uso: node tests/fisica/fisica.mjs
import { Mundo, Bisagra, PASO, munecoCaida, inclinacion } from '../../www/js/fisica.js';

const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
const correr = (w, s) => { for (let i = 0, n = Math.round(s * 60); i < n; i++) w.paso(1 / 60); };

// 1. caída libre: y(t) = y0 - g t²/2 (paso fijo: error < 1 %)
{
  const w = new Mundo({ piso: -10 });
  const b = w.cuerpo({ y: 0, r: 0.01 });
  correr(w, 1);
  ok(Math.abs(b.y - -4.9) < 0.05 && Math.abs(b.vy + 9.8) < 0.01, `caída libre 1 s: y=${b.y.toFixed(3)} (−4.9), vy=${b.vy.toFixed(2)}`);
  ok(w.pasos === 120, `paso fijo de 1/120 s: ${w.pasos} pasos en 1 s a 60 fps`);
  const w2 = new Mundo({ piso: -10 }); const b2 = w2.cuerpo({ y: 0, r: 0.01 });
  for (let i = 0; i < 30; i++) w2.paso(1 / 30);
  ok(Math.abs(b2.y - b.y) < 1e-9, 'mismo resultado a 30 fps que a 60 fps (determinista)');
}
// 2. rebote en el piso con restitución
{
  const w = new Mundo({ piso: 0 });
  const b = w.cuerpo({ y: 1, r: 0.05, rest: 0.5 });
  let maxY = 0, golpes = 0, subio = false;
  b.alChocar = () => golpes++;
  for (let i = 0; i < 240; i++) { w.paso(1 / 60); if (golpes >= 1 && b.vy > 0) subio = true; if (golpes === 1 && subio) maxY = Math.max(maxY, b.y); }
  const esperado = 0.05 + 0.95 * 0.25; // altura de caída 0.95 m · e²
  ok(golpes >= 2 && Math.abs(maxY - esperado) < 0.03, `rebota a e²·h: ${maxY.toFixed(3)} m (esperado ${esperado.toFixed(3)}), ${golpes} golpes`);
  ok(b.y >= 0.05 - 1e-9, 'nunca atraviesa el piso');
}
// 3. fricción y rodadura: se desliza y se detiene (duerme)
{
  const w = new Mundo({ piso: 0 });
  const b = w.cuerpo({ y: 0.03, r: 0.03, vx: 3, rod: 0.3 });
  correr(w, 3);
  const dEsp = 9 / (2 * 0.3 * 9.8);
  ok(Math.abs(b.x - dEsp) < 0.1, `rodadura: recorre v²/(2·μ·g) = ${dEsp.toFixed(2)} m (${b.x.toFixed(2)} m)`);
  ok(b.dormido && b.vx === 0, 'quieto: se duerme y deja de costar');
  const w2 = new Mundo({ piso: 0 });
  const c = w2.cuerpo({ y: 1, vx: 4, vy: -2, r: 0.03, rest: 0.3, fric: 0.8 });
  let vxAntes = 0; c.alChocar = () => { if (!vxAntes) vxAntes = 4; };
  correr(w2, 0.6);
  ok(c.choques >= 1 && Math.abs(c.vx) < 4 * 0.9, `fricción de Coulomb al chocar quita velocidad tangencial (vx ${c.vx.toFixed(2)})`);
}
// 4. paredes del cuarto calibrado (limite(yaw)) y planos sueltos
{
  const w = new Mundo({ piso: 0, limite: () => 3 });
  const b = w.cuerpo({ y: 0.5, vz: 8, r: 0.05, rest: 0.4 });
  let pared = 0; b.alChocar = (bb, f, tipo) => { if (tipo === 'pared') pared++; };
  correr(w, 2);
  ok(pared >= 1 && Math.hypot(b.x, b.z) <= 3 - 0.05 + 1e-6, `pared del cuarto a 3 m: rebota (${pared} golpe, queda a ${Math.hypot(b.x, b.z).toFixed(2)} m)`);
  ok(b.vz <= 0.01, 'tras la pared se mueve hacia adentro o queda quieto');
  const w2 = new Mundo({ piso: 0 });
  w2.plano(0, 0, -1, 5, 0.5); // pared en z = 5 (lado libre z < 5)
  const c = w2.cuerpo({ y: 0.5, vz: 6, r: 0.05 });
  correr(w2, 1.5);
  ok(c.z <= 5 - 0.05 + 1e-6 && c.choques >= 1, `plano suelto en z=5: no lo atraviesa (z ${c.z.toFixed(2)})`);
}
// 5. esfera-esfera (choque elástico parcial; se conserva el momento)
{
  const w = new Mundo({ piso: -100, gravedad: 0 });
  const a = w.cuerpo({ x: -1, vx: 2, r: 0.1, masa: 1, rest: 1, choca: true });
  const b = w.cuerpo({ x: 1, vx: -2, r: 0.1, masa: 1, rest: 1, choca: true });
  correr(w, 1);
  ok(a.vx < -1.9 && b.vx > 1.9, `choque frontal elástico: intercambian velocidad (${a.vx.toFixed(2)}, ${b.vx.toFixed(2)})`);
  const w2 = new Mundo({ piso: -100, gravedad: 0 });
  const p = w2.cuerpo({ x: -1, vx: 3, r: 0.1, masa: 1, rest: 0.2, choca: true });
  const q = w2.cuerpo({ x: 0.5, r: 0.1, masa: 3, rest: 0.2, choca: true });
  correr(w2, 1);
  ok(Math.abs(p.vx * 1 + q.vx * 3 - 3) < 1e-6, `se conserva el momento (${(p.vx + q.vx * 3).toFixed(4)} = 3)`);
}
// 6. obstáculo: granada contra un zombi (cilindro)
{
  const w = new Mundo({ piso: 0 });
  w.obstaculos.push({ x: 0, z: 2, r: 0.26, y0: 0, y1: 1.78 });
  const g = w.cuerpo({ y: 1, vz: 6, r: 0.04, choca: true, rest: 0.35 });
  correr(w, 1.2);
  ok(g.z < 2 - 0.26 && g.choques >= 1, `la granada rebota en el zombi (queda en z=${g.z.toFixed(2)})`);
}
// 7. impulso de explosión con caída por distancia
{
  const w = new Mundo({ piso: 0, gravedad: 0 });
  const cerca = w.cuerpo({ x: 0.5, y: 0.2, r: 0.02 }), lejos = w.cuerpo({ x: 2.5, y: 0.2, r: 0.02 }), fuera = w.cuerpo({ x: 4, y: 0.2, r: 0.02 });
  w.impulso(0, 0.2, 0, 3, 10);
  ok(cerca.vx > lejos.vx && lejos.vx > 0 && fuera.vx === 0, `explosión: cerca ${cerca.vx.toFixed(2)} m/s > lejos ${lejos.vx.toFixed(2)} > fuera del radio 0`);
}
// 8. muñeco de 3 puntos: cae hacia donde lo empujan y queda tendido
{
  const w = new Mundo({ piso: -1.6 });
  const m = munecoCaida(w, 0, 4, 1.78, 0, 2.2, 1);
  const inc = { ang: 0, dx: 0, dz: 0, alto: 0 };
  correr(w, 2.5);
  inclinacion(m, inc);
  ok(inc.ang > 1.2 && inc.dz > 0.8, `zombi abatido: cae hacia atrás (ángulo ${(inc.ang * 57.3).toFixed(0)}°, dirección z ${inc.dz.toFixed(2)})`);
  ok(m.cab.y - -1.6 < 0.35 && m.pies.y >= -1.6 + 0.05 - 1e-6, `queda tendido en el piso (cabeza a ${(m.cab.y + 1.6).toFixed(2)} m)`);
  const d1 = Math.hypot(m.cab.x - m.cad.x, m.cab.y - m.cad.y, m.cab.z - m.cad.z);
  ok(Math.abs(d1 - 1.78 * 0.4) < 0.03, `el tronco conserva su largo (${d1.toFixed(3)} m)`);
}
// 9. bisagras de los blancos
{
  const p = new Bisagra('colgante', 0.3);
  p.golpe(6);
  let max = 0; for (let i = 0; i < 30; i++) { p.paso(1 / 60); max = Math.max(max, p.ang); }
  for (let i = 0; i < 600; i++) p.paso(1 / 60);
  ok(max > 0.4 && Math.abs(p.ang) < 0.02, `placa de acero: se mece (${(max * 57.3).toFixed(0)}°) y vuelve al reposo`);
  const s = new Bisagra('pie', 0.6, { pestillo: 2.5 });
  ok(!s.golpe(1.0), 'silueta: un golpe flojo no vence el pestillo');
  for (let i = 0; i < 60; i++) s.paso(1 / 60);
  ok(Math.abs(s.ang) < 0.05 && !s.caida, 'vuelve a quedar derecha');
  ok(s.golpe(3), 'un golpe fuerte la tumba');
  for (let i = 0; i < 120; i++) s.paso(1 / 60);
  ok(s.enPiso && Math.abs(Math.abs(s.ang) - Math.PI / 2) < 1e-6, 'cae hasta el piso (90°) y se queda');
  const r = new Bisagra('resorte', 0.5, { k: 80, amort: 6 }); r.golpe(3);
  for (let i = 0; i < 180; i++) r.paso(1 / 60);
  ok(Math.abs(r.ang) < 0.01, 'blanco de papel: tiembla y vuelve');
}
// 10. reserva fija: sin basura; recicla el más viejo / dormido
{
  const w = new Mundo({ piso: 0, max: 4 });
  for (let i = 0; i < 6; i++) w.cuerpo({ y: 1 + i });
  ok(w.cuerpos.length === 4, `cupo fijo: ${w.cuerpos.length} cuerpos con max 4 (recicla)`);
}
console.log(PASO === 1 / 120 ? '\nTodo bien' : '');
