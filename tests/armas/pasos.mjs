// Los pies: el que apoya no patina ni se hunde (zombis y rival), y los zombis les dan la vuelta a las cosas sin atascarse.
// El corredor cojo va más por el aire: salta sobre la pierna buena y pisa poco la herida.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), imp = (p) => import(pathToFileURL(path.join(R, p)).href);
(await imp('tests/juego/dom.mjs')).instalar({ W: 412, H: 916, url: 'http://localhost:8080/', nativo: true });
const T = await imp('www/vendor/three/three.module.min.js'), P = await imp('www/js/armas3d/poses.js'), Z = await imp('www/js/enemies.js'), { Des } = await imp('www/js/fx.js'); P.iniciar(T);
let mal = 0, sem = 7; const ok = (c, t) => { console.log((c ? '  ✓ ' : '  ✗ ') + t); if (!c) mal++; }; Math.random = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
function esqueleto(f) {
  const b = fs.readFileSync(path.join(R, 'www', f)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), H = j.skins[0].joints, hu = {}, hijo = new Set();
  for (const i of H) { const n = j.nodes[i], o = new T.Bone(); o.name = n.name; o.position.set(...(n.translation || [0, 0, 0])); if (n.rotation) o.quaternion.set(...n.rotation); hu[i] = o; }
  for (const i of H) for (const k of j.nodes[i].children || []) if (hu[k]) { hu[i].add(hu[k]); hijo.add(k); }
  return [P.esqueleto(H.map((i) => hu[i])), hu[H.find((i) => !hijo.has(i))]];
}
const SUELA = [[0, -0.03, 0.06, 0.05], [0, -0.05, -0.15, 0.03]], V = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Vector3(), Y = new T.Vector3(0, 1, 0), S = new T.Vector3();
const suelas = (z, raiz) => { raiz.updateMatrixWorld(true); const l = []; for (const p of ['pieD', 'pieI']) for (const [x, y, w, r] of SUELA) { V.set(x, y, w).applyMatrix4(z.h[p].matrixWorld).applyMatrix4(M); l.push([V.x, V.y - r * E.y, V.z]); } return l; };
const patina = (a, b) => { let m = 0; for (let j = 1; j < 4; j++) if (b[j][1] < b[m][1]) m = j; return [b[m][1], Math.hypot(b[m][0] - a[m][0], b[m][2] - a[m][2])]; };
const nada = { atacar() {}, gemido() {} };
{ const [z, raiz] = esqueleto('modelos/zombi/zombi.glb');
  for (const [id, alto, seed, cojea] of [['walker', 1.78, 0.055], ['walker', 1.78, 0.6], ['walker', 1.78, 0.6, 1], ['runner', 1.70, 0.3], ['runner', 1.70, 0.3, -1], ['brute', 1.83, 0.3]]) {
    Z.limpiar(); const e = Z.generar(id, 0, 0, 9, 9); Object.assign(e, { a: 0, seed, entra: 0, gem: 99, tilt: 0.05, pierna: !!cojea, cojea: cojea || 0 }); const k = e.T.alto / alto, fl = id === 'runner' ? 0.9 : 1; let a = null, sl = 0, av = 0, lo = 9, hi = -9, quieto = 0, t = 0, x0 = 0, z0 = 0;
    for (let i = 0; i < 900 && quieto < 2; i++) {
      t += 1 / 60; Z.actualizar(1 / 60, t, nada, false); const x = Math.sin(e.a) * e.d, w = Math.cos(e.a) * e.d; P.posarZombi(z, e); M.compose(S.set(x, 0, -w), Q.setFromAxisAngle(Y, Math.atan2(x, -w) + e.gira), E.set(k * fl, k, k * fl).multiplyScalar(e.est)); // cada uno con su estatura
      const b = suelas(z, raiz); if (a) { const [y, s] = patina(a, b); lo = Math.min(lo, y); hi = Math.max(hi, y); if (e.d > 1.16) { if (y < 0.012) { sl += s; av += Math.hypot(x - x0, w - z0); } } else { quieto += 1 / 60; if (quieto > 0.6) ok.q = Math.max(ok.q || 0, s * 60); } } a = b; x0 = x; z0 = w;
    }
    ok(sl / av < 0.2 && lo > -0.01 && hi < (id === 'runner' ? (cojea ? 0.11 : 0.09) : 0.02) && (ok.q || 0) < 0.05, `${id} ${seed}${cojea ? ' cojo' : ''}: el pie que apoya patina ${(sl / av * 100).toFixed(0)} %, piso de ${(lo * 100).toFixed(1)} a ${(hi * 100).toFixed(1)} cm, y pegado a ti no camina`);
  } }
{ const [z, raiz] = esqueleto('modelos/soldado/soldado.glb'); E.set(1, 1, 1);
  for (const [n, ux, uz] of [['de lado', 1, 0], ['de frente', 0, 1], ['hacia atrás', 0, -1]]) { let a = null, sl = 0, lo = 9, hi = -9, paso = 0; const v = 2.6, h = 1 / 60;
    for (let i = 0; i < 180; i++) { const x = v * h * i; paso = (paso + v * h / 1.24) % 1; P.posarSoldado(z, { t: i * h, paso, vx: v * ux, vz: v * uz, mov: 1, retro: 0, golpe: 0, golpeLado: 1, muerto: false, tm: 0, lado: 1, nace: 0, v: i % 1, bajo: 0, mira: 0 }); M.makeTranslation(x * ux, 0, -x * uz); const b = suelas(z, raiz); if (a) { const [y, s] = patina(a, b); sl += s; lo = Math.min(lo, y); hi = Math.max(hi, y); } a = b; }
    ok(sl / (v * 3) < 0.1 && lo > -0.01 && hi < 0.02, `rival ${n} a 2,6 m/s: patina ${(sl / (v * 3) * 100).toFixed(0)} %`); } }
{ const A = { barril: 0.61, caja: 0.89, muro: 1.32 }, TT = ['barril', 'caja', 'barril', 'muro', 'caja', 'barril', 'caja', 'muro'], q = { x: 0, z: 0 }, az = (a, b) => a + Math.random() * (b - a);
  for (const n of [4, 8]) { let pisan = 0, atascados = 0, total = 0; Z.mundo.frente = 0; Z.mundo.arco = 1.4;
    for (let ola = 0; ola < 15; ola++) { Z.limpiar(); const L = []; for (let k = 0; L.length < n && k < 300; k++) { const a = (L.length % 2 ? 1 : -1) * az(0.24, 1.2), d = az(3.3, 6), x = Math.sin(a) * d, z = Math.cos(a) * d; if (!L.some((o) => Math.hypot(o.x - x, o.z - z) < 1.25)) L.push({ x, z, T: { ancho: A[TT[L.length]] }, roto: false }); }
      Des.m = { cosas: L, aqui: (x, z) => { q.x = x; q.z = z; return q; } }; const g = []; for (let i = 0; i < 10; i++) g.push(Object.assign(Z.generar(i % 5 ? i % 3 ? 'walker' : 'runner' : 'brute', 0, 1.3, 10, 16), { pisa: false })); let t = 0;
      for (let i = 0; i < 60 * 40; i++) { t += 1 / 60; Z.actualizar(1 / 60, t, nada, false); for (const e of g) if (e.d > 1.16) { const x = Math.sin(e.a) * e.d, z = Math.cos(e.a) * e.d; for (const o of L) if (Math.hypot(o.x - x, o.z - z) < o.T.ancho * 0.45) e.pisa = true; } }
      for (const e of g) { total++; if (e.pisa) pisan++; if (e.d > 1.2) atascados++; } }
    Des.m = null; ok(!atascados && pisan / total < 0.12, `con ${n} cosas: ${pisan} de ${total} zombis pasan por dentro de alguna y ${atascados} se atascan`); } }
if (mal) { console.log(mal + ' fallos'); process.exit(1); } console.log('Todo bien'); process.exit(0);
