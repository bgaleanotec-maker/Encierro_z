// Zombis: pegan y llegan igual que antes de los turnos, el tropiezo y la cojera (misma dificultad, ±5 %), no pegan dos a la
// vez, no se amontonan, no repiten pinta, y la zona de tiro de la cabeza sigue a la cabeza que se ve, también de rodillas.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), imp = (p) => import(pathToFileURL(path.join(R, p)).href);
(await imp('tests/juego/dom.mjs')).instalar({ W: 412, H: 916, url: 'http://localhost:8080/', nativo: true });
const Z = await imp('www/js/enemies.js'), W = await imp('www/js/world.js'), T = await imp('www/vendor/three/three.module.min.js'), P = await imp('www/js/armas3d/poses.js'), C = await imp('www/js/armas3d/coreografia.js'); P.iniciar(T);
let mal = 0, sem = 1; const ok = (c, t) => { console.log((c ? '  ✓ ' : '  ✗ ') + t); if (!c) mal++; }; Math.random = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
// Daño por minuto y segundos por metro medidos con la versión anterior (v2-expertos-visuales, 00863be) y estas mismas partidas
const ANTES = [{ n: 4, mata: 0, dano: 1672.6, llega: 1.1473 }, { n: 8, mata: 0, dano: 3555.6, llega: 1.1227 }, { n: 6, mata: 4, dano: 1548.7, llega: 1.1085 }, { n: 10, mata: 3, dano: 2993.2, llega: 1.1032 }], medido = [];
for (const q of ANTES) {
  let dano = 0, lle = 0, nl = 0, junto = 0, golpes = 0, enc = 0, par = 0; const S = 60, D = 60;
  for (let s = 0; s < S; s++) {
    sem = 1000 + s * 7919; Z.limpiar(); Z.mundo.frente = 0; Z.mundo.arco = 1.4; let i = 0, t = 0, k = 0, ult = -9;
    const nace = () => { const e = Z.generar(i % 5 === 4 ? 'brute' : i % 3 === 2 ? 'runner' : 'walker', 0, 1.4, 10, 18); i++; if (e) { e.t0 = t; e.d0 = e.d; e.ll = 0; } }; for (let j = 0; j < q.n; j++) nace();
    const cb = { atacar(e) { dano += e.T.dano; golpes++; if (t - ult < 0.1) junto++; ult = t; }, gemido() {} };
    for (let f = 0; f < D * 60; f++) { t += 1 / 60;
      if (q.mata) { k += 1 / 60; if (k > q.mata) { k = 0; let m = null; for (const e of Z.enemigos) if (!e.muerto && (!m || e.d < m.d)) m = e; if (m) { m.muerto = true; m.tm = 99; m.rag = false; } } while (Z.vivos() < q.n) { const v = Z.enemigos.length; nace(); if (Z.enemigos.length === v) break; } }
      Z.actualizar(1 / 60, t, cb, false);
      for (const e of Z.enemigos) if (!e.ll && e.d <= 1.16) { e.ll = 1; lle += (t - e.t0) / (e.d0 - 1.15) * e.T.vel; nl++; }
      if (f % 30 === 0) for (const a of Z.enemigos) for (const b of Z.enemigos) if (a !== b && !a.muerto && !b.muerto && t - a.t0 > 3 && t - b.t0 > 3) { par++; if (Math.hypot(Math.sin(a.a) * a.d - Math.sin(b.a) * b.d, Math.cos(a.a) * a.d - Math.cos(b.a) * b.d) < 0.30) enc++; } } }
  const d = dano / S, l = lle / nl; medido.push([d.toFixed(1), l.toFixed(4)]);
  ok(Math.abs(d / q.dano - 1) < 0.05 && Math.abs(l / q.llega - 1) < 0.05, `${q.n} zombis${q.mata ? ', uno cae cada ' + q.mata + ' s' : ''}: daño por minuto ${d.toFixed(0)} (antes ${q.dano}), llegada ${((l / q.llega - 1) * 100).toFixed(1)} %`);
  if (q.n <= 6) ok(junto / golpes < 0.02, `de ${golpes} golpes, ${(junto / golpes * 100).toFixed(1)} % caen junto con otro`);
  ok(enc / par < 0.05, `encimados: ${(enc / par * 100).toFixed(1)} % de las parejas`);
}
if (process.env.MEDIR) console.log(JSON.stringify(medido)); // para rehacer la referencia
{ let rep = 0, n = 0; for (let s = 0; s < 200; s++) { sem = 77 + s * 31; Z.limpiar(); const v = new Set(); for (let i = 0; i < 6; i++) { const e = Z.generar('walker', 0, 1, 9, 9), k = Z.aspecto('walker', e.seed, false).join(); n++; if (v.has(k)) rep++; v.add(k); } } ok(rep / n < 0.02, `de ${n} caminantes, ${rep} repiten cabeza y ropa con otro que está en pie`); }
{ // la cabeza que se ve y la que cuenta
  const b = fs.readFileSync(path.join(R, 'www/modelos/zombi/zombi.glb')), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), H = j.skins[0].joints, hu = {}, hijo = new Set();
  for (const i of H) { const n = j.nodes[i], o = new T.Bone(); o.name = n.name; o.position.set(...(n.translation || [0, 0, 0])); if (n.rotation) o.quaternion.set(...n.rotation); hu[i] = o; } for (const i of H) for (const k of j.nodes[i].children || []) if (hu[k]) { hu[i].add(hu[k]); hijo.add(k); }
  const z = P.esqueleto(H.map((i) => hu[i])), raiz = hu[H.find((i) => !hijo.has(i))], M = new T.Matrix4(), V = new T.Vector3(), q = {}, ALTO = { walker: 1.78, runner: 1.70, brute: 1.83 }; W.ponerCamara(0, -0.08, 412, 916, 1.2, 0, 0); Z.capaZombi.cuadro = () => {};
  const donde = (e, h, x, y, w) => { const k = e.T.alto * e.est / ALTO[e.T.id]; M.compose(V.set(e.wx, -W.OJO, -e.wz), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.atan2(e.wx, -e.wz) + e.gira), new T.Vector3(k, k, k)); V.set(x, y, w).applyMatrix4(z.h[h].matrixWorld).applyMatrix4(M); return W.proyectar(V.x, V.y, -V.z, q, 0.1) ? q : null; };
  for (const [tipo, rod] of [['walker', 0], ['runner', 0], ['brute', 0], ['walker', 1], ['runner', 1]]) { let suma = 0, n = 0, fuera = 0, hondo = 9;
    for (let s = 0; s < 24; s++) { sem = 5 + s * 401; Z.limpiar(); const e = Z.generar(tipo, 0, 0.05, 7, 7); e.entra = 0; if (rod) { e.pierna = true; e.cojea = s % 2 ? 1 : -1; e.rod = 0; }
      for (let f = 0; f < (rod ? 75 : 90); f++) { Z.actualizar(1 / 60, 3 + f / 60, { atacar() {}, gemido() {} }, false); Z.maquetar(); P.posarZombi(z, e); raiz.updateMatrixWorld(true); const c = donde(e, 'cabeza', 0, 0.075, -0.03); if (!c || !e.vis) continue; const r = Math.hypot(c.x - e.hx, c.y - e.hy) / e.hr; suma += r; n++; if (r > 1) fuera++;
        if (rod) for (const l of ['D', 'I']) for (const [h, y] of [['pierna', -0.05], ['pie', -0.07]]) { V.set(0, 0, 0).applyMatrix4(z.h[h + l].matrixWorld); hondo = Math.min(hondo, V.y + y); } } }
    ok(fuera / n < (rod ? 0.16 : 0.10) && suma / n < 0.75, `${tipo}${rod ? ' que cae sobre la rodilla' : ''}: el centro de la cabeza queda a ${(suma / n).toFixed(2)} radios de la zona de tiro; fuera, ${(fuera / n * 100).toFixed(0)} %`); if (rod) ok(hondo > -0.05, `${tipo}: la rodilla y el pie llegan al piso sin hundirse (${(hondo * 100).toFixed(1)} cm)`); } }
{ // el golpe entra entero en el cuadro del tiro, sale de a poco y se acaba
  const g = {}, z = { h: {} }; for (const n of ['vientre', 'pecho', 'cuello', 'cabeza', 'brazoD', 'brazoI', 'antebrazoD', 'antebrazoI', 'pelvis']) z.h[n] = { quaternion: new T.Quaternion() };
  const cuanto = (s) => { for (const n in z.h) z.h[n].quaternion.identity(); C.acusarZombi(T, z, { zona: 'cabeza', lado: 1, f: 0.5, s, y: 1 }, { T: { id: 'walker' }, hunde: 0 }); return 2 * Math.acos(Math.min(1, Math.abs(z.h.cuello.quaternion.w))); };
  const a = cuanto(0), m = cuanto(0.2), fin = cuanto(1.1); ok(a > 0.25 && a < 0.7 && m > 0.1 * a && m < a && fin < 0.06, `latigazo de cuello: ${(a * 57.3).toFixed(0)}° en el cuadro del tiro, ${(m * 57.3).toFixed(0)}° a los 0,2 s, ${(fin * 57.3).toFixed(1)}° al final`); }
if (mal) { console.log(mal + ' fallos'); process.exit(1); } console.log('Todo bien'); process.exit(0);
