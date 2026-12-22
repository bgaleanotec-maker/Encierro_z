// Prueba del zombi 3D sin WebGL: three.js corre en Node para calcular posiciones.
// Comprueba que lo que se dibuja coincide con las esferas de impacto (lo que ves es lo que le pegas),
// que los pies tocan el piso, que al surgir está bajo el piso y que el shader de oclusión encuentra
// los puntos de inserción en los materiales de three.js.
// Uso: node tests/xr/modelo-zombi.mjs
import { pathToFileURL } from 'node:url';

const base = process.env.WWW || new URL('../../www', import.meta.url).pathname;
const imp = (f) => import(pathToFileURL(`${base}/${f}`).href);
const THREE = await imp('vendor/three/three.module.min.js');
const { crearMateriales, crearZombi, animarZombi } = await imp('js/xr/zombi3d.js');
const { LogicaAR } = await imp('js/xr/logica.js');
await imp('js/xr/vista3d.js'); // que todas las importaciones resuelvan

let fallos = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) { fallos++; process.exitCode = 1; } };

console.log(`three.js r${THREE.REVISION}`);
const L = new LogicaAR();
const mats = crearMateriales(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
const pisoY = 0.02;

function cajaMundo(m) {
  m.raiz.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(m.raiz);
}
function zombiLogico(estado, tEstado = 0, yaw = 0.7, escala = 1.05) {
  return { id: 7, pos: [0.4, pisoY, -2], yaw, escala, estado, tEstado, fase: 1.3, corredor: false, oculto: false };
}

for (const variante of [0, 1, 2]) {
  const m = crearZombi(mats, variante);
  const z = zombiLogico('caminar');
  animarZombi(m, z, 2.0, pisoY);
  const b = cajaMundo(m);
  const alto = b.max.y - b.min.y;
  ok(Math.abs(b.min.y - pisoY) < 0.08, `variante ${variante}: los pies tocan el piso (min y ${b.min.y.toFixed(3)})`);
  ok(alto > 1.6 * z.escala && alto < 1.95 * z.escala, `variante ${variante}: mide ${alto.toFixed(2)} m (escala ${z.escala})`);
}

// La cabeza dibujada coincide con la esfera de impacto de la cabeza.
const m = crearZombi(mats, 0);
for (const [estado, corredor] of [['caminar', false], ['caminar', true], ['atacar', false]]) {
  const z = Object.assign(zombiLogico(estado, 0.3), { corredor });
  animarZombi(m, z, 3.1, pisoY);
  m.raiz.updateMatrixWorld(true);
  const craneo = m.cabeza.children[0];
  const c = new THREE.Vector3();
  craneo.getWorldPosition(c);
  const esf = L.esferas(z).find((e) => e.parte === 'cabeza');
  const d = c.distanceTo(new THREE.Vector3(...esf.centro));
  ok(d < esf.r * 0.75, `${estado}${corredor ? ' (corredor)' : ''}: cabeza dibujada a ${(d * 100).toFixed(1)} cm del centro de la esfera de impacto (radio ${(esf.r * 100).toFixed(0)} cm)`);
  const tor = new THREE.Vector3();
  m.torso.children[0].getWorldPosition(tor);
  const et = L.esferas(z).find((e) => e.parte === 'torso');
  ok(tor.distanceTo(new THREE.Vector3(...et.centro)) < et.r * 0.5, `${estado}${corredor ? ' (corredor)' : ''}: torso dentro de su esfera de impacto`);
}

// Al surgir empieza bajo el piso y termina de pie.
let z = zombiLogico('surgir', 0);
animarZombi(m, z, 0, pisoY);
ok(cajaMundo(m).max.y < pisoY + 0.6, 'surgir (inicio): casi todo el cuerpo está bajo el piso (lo esconde el plano de recorte)');
z = zombiLogico('surgir', 1.2);
animarZombi(m, z, 0, pisoY);
ok(Math.abs(cajaMundo(m).min.y - pisoY) < 0.08, 'surgir (final): de pie sobre el piso');

// Al morir queda tendido.
z = zombiLogico('morir', 0.75);
animarZombi(m, z, 0, pisoY);
ok(cajaMundo(m).max.y - pisoY < 0.6, `morir: tendido en el piso (alto ${(cajaMundo(m).max.y - pisoY).toFixed(2)} m)`);

// Mira hacia donde dice la lógica (+Z local girado por yaw).
z = zombiLogico('caminar', 0, Math.PI / 2);
animarZombi(m, z, 0, pisoY);
m.raiz.updateMatrixWorld(true);
const ojo = new THREE.Vector3();
m.cabeza.children.at(-1).getWorldPosition(ojo);
ok(ojo.x > z.pos[0] + 0.05, 'con yaw 90° los ojos miran hacia +X');

// Puntos de inserción del shader de oclusión.
const lam = THREE.ShaderLib.lambert, basic = THREE.ShaderLib.basic;
ok(lam.vertexShader.includes('#include <project_vertex>') && basic.vertexShader.includes('#include <project_vertex>'), 'shader: existe #include <project_vertex>');
ok(lam.fragmentShader.includes('#include <clipping_planes_fragment>') && basic.fragmentShader.includes('#include <clipping_planes_fragment>'), 'shader: existe #include <clipping_planes_fragment>');
ok(THREE.ShaderChunk.project_vertex.includes('mvPosition'), 'shader: project_vertex define mvPosition');

console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien');
