// Zombi de bajo polígono hecho con geometría simple (sin modelos externos): piernas, cadera, torso,
// brazos con codo, cabeza con mandíbula y ojos que brillan. Se anima girando articulaciones (sin huesos).
// Mide ~1,75 m con escala 1; el origen está en los pies, mirando hacia +Z.
import * as THREE from '../../vendor/three/three.module.min.js';

const VARIANTES = [
  { piel: 0x6d7a5c, ropa: 0x3a2f28, pantalon: 0x22283a },
  { piel: 0x8a8370, ropa: 0x5b1f1f, pantalon: 0x2d2a26 },
  { piel: 0x5f6e66, ropa: 0x6b6f72, pantalon: 0x1c1f22 }, // bata gris
];

/** Materiales compartidos. plano: THREE.Plane de recorte del piso (para "salir del suelo"). */
export function crearMateriales(plano, preparar = (m) => m) {
  const recorte = plano ? [plano] : null;
  const lambert = (color, extra = {}) => preparar(new THREE.MeshLambertMaterial(Object.assign({ color, clippingPlanes: recorte }, extra)));
  const sets = VARIANTES.map((v) => ({
    piel: lambert(v.piel),
    ropa: lambert(v.ropa),
    pantalon: lambert(v.pantalon),
    herida: lambert(0x4a0a0a, { emissive: 0x220000 }),
  }));
  const ojos = preparar(new THREE.MeshBasicMaterial({ color: 0xffc43d, clippingPlanes: recorte }));
  const boca = preparar(new THREE.MeshBasicMaterial({ color: 0x120404, clippingPlanes: recorte }));
  return { sets, ojos, boca, todos: [...sets.flatMap((s) => Object.values(s)), ojos, boca] };
}

const GEO = {};
function geo(clave, fn) { return GEO[clave] || (GEO[clave] = fn()); }

function caja(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), mat);
  m.position.set(x, y, z);
  return m;
}

function articulacion(padre, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  padre.add(g);
  return g;
}

export function crearZombi(mats, n = 0) {
  const s = mats.sets[n % mats.sets.length];
  const raiz = new THREE.Group();
  const cuerpo = articulacion(raiz, 0, 0, 0);       // se inclina al morir
  const cadera = articulacion(cuerpo, 0, 0.92, 0);
  cadera.add(caja(0.34, 0.16, 0.2, s.pantalon, 0, 0, 0));

  const piernas = [-1, 1].map((lado) => {
    const muslo = articulacion(cadera, lado * 0.1, -0.04, 0);
    muslo.add(caja(0.14, 0.44, 0.15, s.pantalon, 0, -0.22, 0));
    const rodilla = articulacion(muslo, 0, -0.44, 0);
    rodilla.add(caja(0.12, 0.42, 0.13, s.pantalon, 0, -0.21, 0));
    rodilla.add(caja(0.12, 0.06, 0.25, s.ropa, 0, -0.42, 0.05)); // zapato
    return { muslo, rodilla };
  });

  const torso = articulacion(cadera, 0, 0.06, 0);
  torso.add(caja(0.4, 0.56, 0.23, s.ropa, 0, 0.28, 0));
  torso.add(caja(0.18, 0.2, 0.02, s.herida, 0.06, 0.22, 0.12)); // camisa rota
  torso.add(caja(0.1, 0.08, 0.1, s.piel, 0, 0.6, 0));            // cuello

  const cabeza = articulacion(torso, 0, 0.62, 0.02);
  const craneo = new THREE.Mesh(geo('cabeza', () => new THREE.SphereGeometry(0.125, 10, 8)), s.piel);
  craneo.scale.set(1, 1.15, 1.05);
  craneo.position.set(0, 0.1, 0);
  cabeza.add(craneo);
  const mandibula = articulacion(cabeza, 0, 0.02, 0.04);
  mandibula.add(caja(0.15, 0.05, 0.1, s.piel, 0, -0.02, 0.03));
  cabeza.add(caja(0.09, 0.035, 0.02, mats.boca, 0, 0.03, 0.115));
  for (const lado of [-1, 1]) {
    const ojo = new THREE.Mesh(geo('ojo', () => new THREE.SphereGeometry(0.018, 6, 4)), mats.ojos);
    ojo.position.set(lado * 0.045, 0.12, 0.115);
    cabeza.add(ojo);
  }

  const brazos = [-1, 1].map((lado) => {
    const hombro = articulacion(torso, lado * 0.25, 0.5, 0);
    hombro.add(caja(0.1, 0.3, 0.1, s.ropa, 0, -0.15, 0));
    const codo = articulacion(hombro, 0, -0.3, 0);
    codo.add(caja(0.085, 0.28, 0.085, s.piel, 0, -0.14, 0));
    codo.add(caja(0.09, 0.1, 0.05, s.piel, 0, -0.32, 0)); // mano
    return { hombro, codo, lado };
  });

  const z = { raiz, cuerpo, cadera, torso, cabeza, mandibula, piernas, brazos, ocultoCuenta: 0 };
  return z;
}

const lerp = (a, b, k) => a + (b - a) * k;

/** Pose del zombi para su estado lógico (z: zombi de LogicaAR), t: reloj global en s. */
export function animarZombi(m, z, t, pisoY, duracionSurgir = 1.2) {
  const { raiz, cuerpo, cadera, torso, cabeza, mandibula, piernas, brazos } = m;
  raiz.position.set(z.pos[0], pisoY, z.pos[2]);
  raiz.rotation.y = z.yaw;
  raiz.scale.setScalar(z.escala);
  cuerpo.rotation.set(0, 0, 0);
  cuerpo.position.y = 0;
  const f = z.fase;
  const tic = Math.sin(t * 7.3 + z.id) > 0.97 ? 0.25 : 0; // espasmo de cabeza

  // Caminar (base de todos los estados).
  const zancada = z.corredor ? 0.75 : 0.45;
  piernas.forEach((p, i) => {
    const s = Math.sin(f + i * Math.PI);
    p.muslo.rotation.x = -s * zancada;
    p.rodilla.rotation.x = Math.max(0, Math.sin(f + i * Math.PI + 1.2)) * (z.corredor ? 1.1 : 0.7);
  });
  cadera.position.y = 0.92 + Math.abs(Math.sin(f)) * 0.03;
  torso.rotation.set(z.corredor ? 0.45 : 0.22, Math.sin(f) * 0.12, Math.sin(f) * 0.07);
  cabeza.rotation.set(0.1 + tic, Math.sin(t * 0.9 + z.id) * 0.25, 0.3 + Math.sin(t * 1.3 + z.id) * 0.1);
  mandibula.rotation.x = 0.15 + Math.max(0, Math.sin(t * 3 + z.id)) * 0.25;
  brazos.forEach((b, i) => {
    b.hombro.rotation.set(-1.35 + Math.sin(f + i) * 0.15, 0, b.lado * 0.12);
    b.codo.rotation.x = -0.25 - Math.sin(t * 2 + i) * 0.1;
  });

  if (z.estado === 'surgir') {
    const k = Math.min(1, z.tEstado / duracionSurgir);
    cuerpo.position.y = -1.75 * (1 - k);                  // sale del piso (el plano de recorte esconde lo de abajo)
    brazos.forEach((b, i) => { b.hombro.rotation.x = lerp(-2.9, -1.35, k) + Math.sin(t * 9 + i) * 0.2; });
    torso.rotation.x = lerp(-0.2, 0.22, k);
    piernas.forEach((p) => { p.muslo.rotation.x = 0; p.rodilla.rotation.x = 0; });
  } else if (z.estado === 'atacar') {
    piernas.forEach((p) => { p.muslo.rotation.x *= 0.2; p.rodilla.rotation.x = 0.2; });
    const g = z.tEstado * 7;
    brazos.forEach((b, i) => {
      b.hombro.rotation.x = -1.6 + Math.sin(g + i * Math.PI) * 0.6;
      b.hombro.rotation.z = b.lado * (0.3 + Math.cos(g + i * Math.PI) * 0.25);
      b.codo.rotation.x = -0.6 + Math.sin(g + i * Math.PI) * 0.4;
    });
    torso.rotation.x = 0.35 + Math.sin(g) * 0.08;
    mandibula.rotation.x = 0.45;
  } else if (z.estado === 'morir') {
    const k = Math.min(1, z.tEstado / 0.7);
    const e = 1 - (1 - k) * (1 - k);
    cuerpo.rotation.x = -e * Math.PI / 2 * 0.98;           // cae de espaldas
    torso.rotation.set(0, 0, 0);
    cuerpo.position.y = -Math.max(0, z.tEstado - 0.8) * 0.8; // y se hunde en el piso
    brazos.forEach((b) => { b.hombro.rotation.x = lerp(-1.35, -3.0, e); b.codo.rotation.x = 0; });
    piernas.forEach((p) => { p.muslo.rotation.x = -e * 0.4; p.rodilla.rotation.x = e * 0.3; });
    mandibula.rotation.x = 0.5;
  }
}

/** Sombra suave bajo los pies: lo que más ayuda a que el zombi "pise" el piso real. */
export function texturaSombra() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(0,0,0,0.75)');
  r.addColorStop(0.6, 'rgba(0,0,0,0.35)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
