// Micro-benchmark de física: 50 esferas que caen y chocan entre sí, contra el piso y 4 paredes (un cuarto
// de 6 × 6 m), 600 pasos de 1/120 s (5 s de juego). Mide la física propia (www/js/fisica.js) y, si están
// instaladas, cannon-es (JS), Rapier (Rust → wasm) y Jolt (C++ → wasm) con el mismo escenario.
// Uso: node tests/fisica/benchmark.mjs [carpeta node_modules con las librerías]
//   p. ej.: (cd /tmp/fisbench && npm i cannon-es @dimforge/rapier3d-compat jolt-physics)
//           node tests/fisica/benchmark.mjs /tmp/fisbench/node_modules
import { Mundo } from '../../www/js/fisica.js';
import { createRequire } from 'node:module';
import { statSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

const N = 50, PASOS = 600, H = 1 / 120, REPS = 5;
const libs = process.argv[2] || process.env.FISICA_LIBS || '';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
function rnd(i, k) { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }
const inicio = (i) => [(rnd(i, 1) - 0.5) * 5, 0.5 + rnd(i, 2) * 2.5, (rnd(i, 3) - 0.5) * 5, (rnd(i, 4) - 0.5) * 4, 0, (rnd(i, 5) - 0.5) * 4];
function medir(nombre, crear, pasar) {
  const tiempos = [];
  let estado = null;
  for (let r = 0; r < REPS + 1; r++) {
    const w = crear();
    const t0 = performance.now();
    for (let s = 0; s < PASOS; s++) pasar(w);
    const t = performance.now() - t0;
    if (r > 0) tiempos.push(t); // la primera vuelta calienta el JIT
    estado = w;
  }
  tiempos.sort((a, b) => a - b);
  const med = tiempos[tiempos.length >> 1];
  console.log(`  ${nombre.padEnd(26)} ${med.toFixed(1).padStart(7)} ms por 600 pasos · ${(med / PASOS * 1000).toFixed(1).padStart(6)} µs por paso`);
  return { med, estado };
}
const kb = (b) => (b / 1024).toFixed(0) + ' KB';
const gz = (f) => gzipSync(readFileSync(f), { level: 9 }).length;

console.log(`\n${N} esferas · ${PASOS} pasos de 1/120 s · mediana de ${REPS}\n`);
const res = {};
// ---------------------------------------------------------------- propia
res.propia = medir('propia (fisica.js)', () => {
  const w = new Mundo({ piso: 0, max: N });
  w.plano(1, 0, 0, 3); w.plano(-1, 0, 0, 3); w.plano(0, 0, 1, 3); w.plano(0, 0, -1, 3);
  for (let i = 0; i < N; i++) { const p = inicio(i); w.cuerpo({ x: p[0], y: p[1], z: p[2], vx: p[3], vy: p[4], vz: p[5], r: 0.1, rest: 0.4, choca: true }); }
  return w;
}, (w) => w.sub(H));
const dentro = res.propia.estado.cuerpos.every((b) => b.y >= 0.1 - 1e-6 && Math.abs(b.x) <= 2.9 + 1e-3 && Math.abs(b.z) <= 2.9 + 1e-3);
ok(dentro, 'propia: ninguna esfera atraviesa piso ni paredes');
const tamPropia = gz(new URL('../../www/js/fisica.js', import.meta.url).pathname);

// ---------------------------------------------------------------- librerías (opcionales)
const req = libs ? createRequire(libs.replace(/\/?$/, '/') + 'x.js') : null;
const tam = {};
async function intentar(nombre, f) { if (!req) return; try { await f(); } catch (e) { console.log(`  ${nombre}: no disponible (${String(e.message).slice(0, 80)})`); } }

await intentar('cannon-es', async () => {
  const C = req('cannon-es');
  const f = req.resolve('cannon-es'); tam['cannon-es'] = gz(f);
  res.cannon = medir('cannon-es 0.20 (JS)', () => {
    const w = new C.World({ gravity: new C.Vec3(0, -9.8, 0) });
    w.broadphase = new C.SAPBroadphase(w); w.allowSleep = true;
    const mat = new C.Material(); w.addContactMaterial(new C.ContactMaterial(mat, mat, { restitution: 0.4, friction: 0.5 }));
    const pl = (n, p) => { const b = new C.Body({ mass: 0, material: mat, shape: new C.Plane() }); b.quaternion.setFromVectors(new C.Vec3(0, 0, 1), n); b.position.copy(p); w.addBody(b); };
    pl(new C.Vec3(0, 1, 0), new C.Vec3(0, 0, 0)); pl(new C.Vec3(1, 0, 0), new C.Vec3(-3, 0, 0)); pl(new C.Vec3(-1, 0, 0), new C.Vec3(3, 0, 0));
    pl(new C.Vec3(0, 0, 1), new C.Vec3(0, 0, -3)); pl(new C.Vec3(0, 0, -1), new C.Vec3(0, 0, 3));
    for (let i = 0; i < N; i++) { const p = inicio(i); const b = new C.Body({ mass: 1, material: mat, shape: new C.Sphere(0.1), position: new C.Vec3(p[0], p[1], p[2]), velocity: new C.Vec3(p[3], p[4], p[5]) }); w.addBody(b); }
    return w;
  }, (w) => w.step(H));
});
await intentar('rapier', async () => {
  const R = req('@dimforge/rapier3d-compat');
  const f = req.resolve('@dimforge/rapier3d-compat'); tam['@dimforge/rapier3d-compat (wasm en base64)'] = gz(f);
  const wasm = f.replace(/rapier\.(c|m)?js$/, 'rapier_wasm3d_bg.wasm');
  if (existsSync(wasm)) tam['rapier .wasm suelto'] = gz(wasm);
  const t0 = performance.now(); await R.init(); const tInit = performance.now() - t0;
  res.rapier = medir('Rapier 0.21 (Rust→wasm)', () => {
    const w = new R.World({ x: 0, y: -9.8, z: 0 }); w.timestep = H;
    const suelo = w.createRigidBody(R.RigidBodyDesc.fixed());
    w.createCollider(R.ColliderDesc.cuboid(3, 0.1, 3).setTranslation(0, -0.1, 0).setRestitution(0.4).setFriction(0.5), suelo);
    for (const [x, z, hx, hz] of [[-3.1, 0, 0.1, 3], [3.1, 0, 0.1, 3], [0, -3.1, 3, 0.1], [0, 3.1, 3, 0.1]]) w.createCollider(R.ColliderDesc.cuboid(hx, 2, hz).setTranslation(x, 2, z), suelo);
    for (let i = 0; i < N; i++) { const p = inicio(i); const b = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p[0], p[1], p[2]).setLinvel(p[3], p[4], p[5])); w.createCollider(R.ColliderDesc.ball(0.1).setRestitution(0.4).setFriction(0.5), b); }
    return w;
  }, (w) => w.step());
  console.log(`  (Rapier: iniciar el wasm tardó ${tInit.toFixed(0)} ms en este equipo)`);
});
await intentar('jolt', async () => {
  const f = req.resolve('jolt-physics/wasm-compat');
  tam['jolt-physics (wasm-compat)'] = gz(f);
  const wasm = f.replace(/wasm-compat\.js$/, 'wasm.wasm');
  if (existsSync(wasm)) tam['jolt .wasm suelto'] = gz(wasm);
  const t0 = performance.now(); const J = await (await import(f)).default(); const tInit = performance.now() - t0;
  res.jolt = medir('Jolt 1.1 (C++→wasm)', () => {
    const s = new J.JoltSettings();
    const L_NM = 0, L_M = 1;
    const ofl = new J.ObjectLayerPairFilterTable(2); ofl.EnableCollision(L_NM, L_M); ofl.EnableCollision(L_M, L_M);
    const bpi = new J.BroadPhaseLayerInterfaceTable(2, 2); bpi.MapObjectToBroadPhaseLayer(L_NM, new J.BroadPhaseLayer(0)); bpi.MapObjectToBroadPhaseLayer(L_M, new J.BroadPhaseLayer(1));
    s.mObjectLayerPairFilter = ofl; s.mBroadPhaseLayerInterface = bpi;
    s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(s.mBroadPhaseLayerInterface, 2, s.mObjectLayerPairFilter, 2);
    const jolt = new J.JoltInterface(s); J.destroy(s);
    const sys = jolt.GetPhysicsSystem(), bi = sys.GetBodyInterface();
    sys.SetGravity(new J.Vec3(0, -9.8, 0));
    const est = (shape, x, y, z) => { const c = new J.BodyCreationSettings(shape, new J.RVec3(x, y, z), new J.Quat(0, 0, 0, 1), J.EMotionType_Static, L_NM); c.mRestitution = 0.4; c.mFriction = 0.5; const b = bi.CreateBody(c); bi.AddBody(b.GetID(), J.EActivation_DontActivate); };
    est(new J.BoxShape(new J.Vec3(3, 0.1, 3)), 0, -0.1, 0);
    for (const [x, z, hx, hz] of [[-3.1, 0, 0.1, 3], [3.1, 0, 0.1, 3], [0, -3.1, 3, 0.1], [0, 3.1, 3, 0.1]]) est(new J.BoxShape(new J.Vec3(hx, 2, hz)), x, 2, z);
    const esf = new J.SphereShape(0.1);
    for (let i = 0; i < N; i++) { const p = inicio(i); const c = new J.BodyCreationSettings(esf, new J.RVec3(p[0], p[1], p[2]), new J.Quat(0, 0, 0, 1), J.EMotionType_Dynamic, L_M); c.mRestitution = 0.4; c.mFriction = 0.5; const b = bi.CreateBody(c); bi.AddBody(b.GetID(), J.EActivation_Activate); bi.SetLinearVelocity(b.GetID(), new J.Vec3(p[3], p[4], p[5])); }
    return jolt;
  }, (j) => j.Step(H, 1));
  console.log(`  (Jolt: iniciar el wasm tardó ${tInit.toFixed(0)} ms en este equipo)`);
});

console.log('\nPeso de descarga (gzip -9):');
console.log(`  ${'propia (fisica.js)'.padEnd(42)} ${kb(tamPropia).padStart(8)}`);
for (const k in tam) console.log(`  ${k.padEnd(42)} ${kb(tam[k]).padStart(8)}`);
if (res.cannon) console.log(`\npropia vs cannon-es: ${(res.cannon.med / res.propia.med).toFixed(1)}× más rápida`);
if (res.rapier) console.log(`propia vs Rapier:    ${(res.rapier.med / res.propia.med).toFixed(1)}×`);
if (res.jolt) console.log(`propia vs Jolt:      ${(res.jolt.med / res.propia.med).toFixed(1)}×`);
ok(res.propia.med / PASOS < 0.5, `propia: ${(res.propia.med / PASOS * 1000).toFixed(0)} µs por paso de 50 cuerpos (< 500 µs, presupuesto en Node)`);
ok(tamPropia < 8 * 1024, `propia pesa ${kb(tamPropia)} gzip (< 8 KB)`);
