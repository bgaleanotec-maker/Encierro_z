// Contorno del cuarto: con un trazo de pulso real (tembloroso) se hallan paredes, muebles y el paso de la puerta.
// Uso: node tests/cuarto/contorno.mjs
import { pathToFileURL } from 'node:url';
const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const K = await import(pathToFileURL(base + '/js/cuarto/contorno.js').href);
let mal = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) { mal++; process.exitCode = 1; } };
const R = Math.PI / 180, H = 1.35;
let sem = 7; const azar = () => (sem = (sem * 48271) % 2147483647) / 2147483647, gauss = () => (azar() + azar() + azar() + azar() - 2) * 1.0;

// Cuarto de prueba: rectángulo girado, con cajas adentro y un hueco de puerta. Devuelve dónde se acaba el piso y qué es.
function cuarto(o) {
  const g = (o.giro || 0) * R;
  return (yaw) => {
    const dx = Math.sin(yaw - g), dz = Math.cos(yaw - g); let t = Infinity, que = K.PARED;
    const lado = (v, l) => { if (v > 1e-6) t = Math.min(t, l / v); };
    lado(dz, o.frente); lado(-dz, o.atras); lado(dx, o.der); lado(-dx, o.izq); const pared = t;
    if (o.puerta && dz > 0 && Math.abs(t * dz - o.frente) < 1e-6 && t * dx > o.puerta[0] && t * dx < o.puerta[1]) { t += 2.5; que = K.PASILLO; }
    for (const [x0, z0, x1, z1] of o.cajas || []) { // rayo contra caja
      let a = 0, b = Infinity; for (const [p0, p1, v] of [[x0, x1, dx], [z0, z1, dz]]) { if (Math.abs(v) < 1e-9) { if (p0 > 0 || p1 < 0) b = -1; continue; } const q0 = p0 / v, q1 = p1 / v; a = Math.max(a, Math.min(q0, q1)); b = Math.min(b, Math.max(q0, q1)); }
      if (b > a && a > 0 && a < t) { t = a; que = K.MUEBLE; }
    }
    return { d: t, pared, que };
  };
}
/** Repasa el borde con pulso: la mano se desvía e grados (desviación típica), y cambia despacio. */
function trazar(c, f, a0, a1, e = 0.7, vel = 22) {
  K.empezarTrazo(c); let er = 0;
  for (let a = a0 * R; a <= a1 * R; a += vel * R / 30) { er += (gauss() * e - er) * 0.25; const p = -Math.atan(H / f(a).d) + er * 4.58 * R;  K.anotar(c, a, H / Math.tan(-Math.min(-0.06, p))); }
  K.soltarTrazo(c);
}
function aciertos(c, f) { let b = 0, n = 0; for (let i = 0; i < K.SECTORES; i++) { if (!c.que[i]) continue; n++; if (c.que[i] === f(K.rumboDe(i)).que) b++; } return b / n; }

console.log('Cuarto vacío, girado 17°, vuelta entera');
{
  const f = cuarto({ giro: 17, frente: 3, atras: 2.2, izq: 1.8, der: 2.4 }), c = K.nuevo(); trazar(c, f, -180, 180); K.analizar(c);
  ok(c.lados.length === 4, `halla los 4 lados (${c.lados.map((l) => l.d.toFixed(2)).join(', ')} m)`);
  const g = ((c.giro / R % 90) + 90) % 90; ok(Math.abs(g - 17) < 4, `el cuarto está girado ${g.toFixed(1)}° (17°)`);
  ok(c.muebles.length === 0 && c.pasos.length === 0, 'no inventa muebles ni puertas');
  let e = 0; for (let a = -180; a < 180; a += 2) e = Math.max(e, Math.abs(K.pared(c, a * R) - f(a * R).d) / f(a * R).d); ok(e < 0.13, `la pared queda a menos del 13 % en todo el giro (peor: ${(e * 100).toFixed(0)} %)`);
}
console.log('Sala con sofá, mesa y puerta');
const sala = cuarto({ giro: -8, frente: 3.4, atras: 2, izq: 2.6, der: 2.3, cajas: [[-2.6, 0.6, -1.7, 2.4], [0.9, 1.9, 1.7, 2.5]], puerta: [-0.5, 0.4] });
{
  let c, dos = 0, pu = 0, b = 0; const N = 60;
  for (let q = 0; q < N; q++) { const e = K.nuevo(); trazar(e, sala, -100, 80); K.analizar(e); b += aciertos(e, sala); if (e.muebles.length === 2) { dos++; c = e; } if (e.pasos.some((p) => Math.abs(p.centro / R + 8) < 9)) pu++; }
  ok(dos >= N * 0.85, `halla los dos muebles (${dos} de ${N}): ${c.muebles.map((m) => `${m.ancho.toFixed(1)} m de ancho a ${m.d.toFixed(1)} m`).join('; ')}`);
  ok(pu >= N * 0.9, `halla la puerta al frente (${pu} de ${N})`);
  ok(b / N > 0.85, `${(b / N * 100).toFixed(0)} % de lo repasado queda bien nombrado`);
  const m = c.muebles[0]; ok(K.pared(c, m.centro) > m.d + 0.3, 'detrás del mueble sigue habiendo cuarto');
  ok(K.pared(c, Math.PI) === null, 'lo que no se repasó no se inventa');
}
console.log('Sofá pegado a la pared del frente, que deja ver poca pared (la sala del simulador)');
{
  const f = cuarto({ frente: 3.7, atras: 2.6, izq: 2.5, der: 2.6, cajas: [[-1.55, 2, 0.2, 2.82], [2.12, 0.55, 2.6, 1.95], [-2.36, 3, -2.02, 3.34]], puerta: [0.95, 1.75] }); let b = 0, so = 0, pu = 0, pa = 0; const N = 60;
  for (let q = 0; q < N; q++) { const c = K.nuevo(); trazar(c, f, -78, 82, 0.9); K.analizar(c); b += aciertos(c, f); const m = K.muebleEn(c, -10 * R); if (m && m.ancho > 1.2) so++; if (c.pasos.some((p) => Math.abs(p.centro / R - 20) < 7)) pu++; if (Math.abs(K.paredEn(c, 8 * R) - 3.74) < 0.5) pa++; }
  ok(so >= N * 0.9 && pa >= N * 0.9, `el sofá es mueble (${so} de ${N}) y la pared queda detrás (${pa} de ${N})`);
  ok(pu >= N * 0.85 && b / N > 0.85, `halla la puerta (${pu} de ${N}); ${(b / N * 100).toFixed(0)} % bien nombrado`);
}
console.log('Corregir');
{
  let c; do { c = K.nuevo(); trazar(c, sala, -80, 80); K.analizar(c); } while (c.muebles.length !== 2); const m = c.muebles[0], r = m.centro;
  ok(K.cambiar(c, r) === K.PARED && !K.muebleEn(c, r), '«no es un mueble»: pasa a pared');
  ok(K.cambiar(c, r) === K.MUEBLE && !!K.muebleEn(c, r), 'y se puede devolver');
  const m2 = K.muebleEn(c, r); K.ponerAlto(c, m2, 1.1); K.analizar(c); ok(Math.abs(K.muebleEn(c, r).alto - 1.1) < 1e-6, 'la altura que puso el jugador se queda');
  K.empezarTrazo(c); for (let a = 20; a < 40; a++) K.anotar(c, a * R, 1.5); K.analizar(c); ok(Math.abs(c.d[K.sectorDe(30 * R)] - 1.5) < 0.01, 'repasar otra vez una parte la reemplaza');
  K.olvidar(c, [K.sectorDe(30 * R)]); K.analizar(c); ok(c.que[K.sectorDe(30 * R)] === 0, 'lo marcado por descuido se borra');
}
{
  const f = cuarto({ frente: 2.1, atras: 2, izq: 2.2, der: 2.2 }), c = K.nuevo(); trazar(c, f, -80, 80); K.analizar(c); // un sofá de lado a lado: no se ve la pared de atrás
  ok(!c.muebles.length && K.cambiar(c, 0) === K.MUEBLE && c.muebles.length === 1 && c.muebles[0].ancho > 1.4, `«es un mueble» sobre una pared: queda de ${c.muebles.length ? c.muebles[0].ancho.toFixed(1) : '?'} m`);
  ok(K.pared(c, 0) > 2.5, 'y detrás se deja sitio para que asomen');
}
console.log('Muchos cuartos al azar, con pulso malo (se desvía 1,2°)');
{
  let b = 0, n = 0, pm = 0, hm = 0, inv = 0, t = 0;
  for (let q = 0; q < 200; q++) {
    const fr = 2 + azar() * 2.5, iz = 1.5 + azar() * 1.8, de = 1.5 + azar() * 1.8, cajas = [];
    if (azar() < 0.8) { const w = 0.5 + azar() * 1.2, x = -iz + azar() * 0.2, z = 0.7 + azar() * (fr - 1.6); cajas.push([x, z, x + 0.5 + azar() * 0.4, z + w]); }
    if (azar() < 0.6) { const w = 0.5 + azar() * 1, x = de - 0.6 - azar() * 0.5, z = 0.8 + azar() * (fr - 1.7); cajas.push([x, z, x + 0.55, z + w]); }
    if (azar() < 0.5) { const w = 0.8 + azar() * 1.1, x = -0.8 + azar() * 0.6, h = 0.55 + azar() * 0.35; cajas.push([x, fr - h, x + w, fr]); } // contra la pared del frente
    const f = cuarto({ giro: azar() * 90 - 45, frente: fr, atras: 1.5 + azar() * 2, izq: iz, der: de, cajas }), c = K.nuevo(); trazar(c, f, -90, 90, 1.2);
    const t0 = performance.now(); K.analizar(c); t += performance.now() - t0; b += aciertos(c, f); n++;
    for (let i = 0; i < K.SECTORES; i++) { if (!c.que[i]) continue; const v = f(K.rumboDe(i)); if (v.que === K.MUEBLE && v.pared - v.d > 0.45) { hm++; if (c.que[i] === K.MUEBLE) pm++; } if (v.que === K.PARED && c.que[i] === K.MUEBLE) inv++; }
  }
  ok(b / n > 0.85, `${(b / n * 100).toFixed(0)} % de los rumbos bien nombrados en 200 cuartos`);
  ok(pm / hm > 0.75, `reconoce el ${(pm / hm * 100).toFixed(0)} % de los muebles que sobresalen 45 cm o más`);
  console.log(`    pared tomada por mueble: ${(inv / n * 3).toFixed(1)}° por cuarto · ${(t / n).toFixed(2)} ms por análisis`);
}
console.log(mal ? `\n${mal} fallas` : '\nTodo bien');
