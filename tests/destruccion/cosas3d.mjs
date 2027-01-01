// El barril, la caja y el muro en 3D (destruccion/hechuras.js y trozos.js): mallas sanas y livianas, y pedazos que caen,
// se acuestan y se quedan quietos sobre el piso. No necesita WebGL.
// Uso: node tests/destruccion/cosas3d.mjs
import { instalar } from '../juego/dom.mjs';
instalar({ W: 412, H: 915, url: 'http://localhost:8080/' });
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; }, traer = (f) => import('../../www/' + f);
const T = await traer('vendor/three/three.module.min.js'), He = await traer('js/destruccion/hechuras.js'), Tr = await traer('js/destruccion/trozos.js'), W = await traer('js/world.js');

const sana = (m) => { // sin números rotos, normales de largo 1 y caras que miran hacia donde dice su normal
  const p = m.g.attributes.position.array, n = m.g.attributes.normal.array; let mal = 0, mide = 0;
  for (let i = 0; i < p.length; i += 9) {
    const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c), N = Math.hypot(n[i], n[i + 1], n[i + 2]);
    if (!Number.isFinite(l + N)) return false; if (l < 1e-7) continue; mide++; if (Math.abs(N - 1) > 0.01 || (c[0] * n[i] + c[1] * n[i + 1] + c[2] * n[i + 2]) / l < 0.2) mal++;
  }
  return mal / mide < 0.045; // en la lámina arrugada del barril y en el borde mordido del concreto unas pocas quedan de canto
};
for (const t of ['caja', 'barril', 'muro']) {
  // los trozos llevan más triángulos que la cosa entera (borde mordido, rasgón, varilla): solo se pintan al tomar su foto, no en cada cuadro
  const m = He.mallas[t](T, false); m.trozos = m.trozos.map((f) => f()); const todas = [m.entera, ...m.trozos];
  ok(m.entera.tri <= 720 && m.trozos.every((x) => x.tri <= 1800), `${t}: ${m.entera.tri} triángulos entera; los trozos, ${m.trozos.map((x) => x.tri).join(', ')}`);
  ok(todas.every(sana), `${t}: mallas sin caras al revés`);
  ok(m.trozos.length >= 5 && m.trozos.length <= 6, `${t}: se parte en ${m.trozos.length}`);
  ok(m.trozos.every((x, i) => (t !== 'barril' && !i) || (x.pisa.length >= 24 && x.pisa.every(Number.isFinite))), `${t}: cada trozo sabe con qué puntas pisa`);
  { const li = He.mallas[t](T, true); ok(li.trozos.every((f, i) => f().tri <= m.trozos[i].tri), `${t}: en gama baja, menos triángulos`); }
  Tr.lista.length = 0;
  for (let i = t === 'barril' ? 0 : 1; i < m.trozos.length; i++) Tr.lista.push({ tipo: t, n: i, casco: t === 'barril' && i === 0, x: i, z: 0, y: m.trozos[i].c[1] + 0.3, q: [0, 0, 0, 1], e: m.trozos[i].e, pisa: m.trozos[i].pisa, vx: 1.4, vy: 2, vz: -0.8, w: [3, 1, -4], t: 0, sale: 0, mueve: true, toca: 0, ver: 0, a: 1 });
  const L = [...Tr.lista]; let bajo = 0, lento = 0; for (let k = 0; k < 60 * 12; k++) { Tr.actualizar(1 / 60); for (const p of L) { if (!Number.isFinite(p.x + p.y + p.z + p.q[0])) bajo = 9; bajo = Math.max(bajo, -p.y); } if (k === 60 * 6) lento = L.filter((p) => p.mueve).length; }
  ok(bajo === 0, `${t}: ningún pedazo se hunde en el piso`); ok(lento === 0 && L.every((p) => p.y < 0.4), `${t}: a los 6 s todos están quietos y en el piso`);
  for (let k = 0; k < 60 * 6; k++) Tr.actualizar(1 / 60); ok(Tr.lista.length === 0, `${t}: a los 18 s ya se fueron`);
}
process.exit(process.exitCode || 0);
