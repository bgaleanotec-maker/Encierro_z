// Dibujo del modo AR con three.js: retícula del piso, Puerta del encierro, puntos de misión, zombis,
// sombras, chispazos de impacto, luz estimada y oclusión por profundidad (GPU) cuando el celular la da.
import * as THREE from '../../vendor/three/three.module.min.js';
import { crearMateriales, crearZombi, animarZombi, texturaSombra } from './zombi3d.js';
import { UNIFORMES_GLSL, VERTEX_GLSL, FRAGMENT_GLSL } from './profundidad.js';

const COLOR_MISION = { botiquin: 0xf2f2f2, municion: 0x8fa34a, generador: 0xf2c230 };

export async function crearVista3D(session, funciones, opciones = {}) {
  const canvas = document.createElement('canvas');
  canvas.style.display = 'none';
  document.body.appendChild(canvas);
  const gl = canvas.getContext('webgl2', { xrCompatible: true, alpha: true, antialias: true })
    || canvas.getContext('webgl', { xrCompatible: true, alpha: true, antialias: true });
  if (!gl) throw new Error('sin-webgl');

  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.localClippingEnabled = true;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');
  // three.js trae su propia oclusión pensada para visores (textura en arreglo); en celulares ARCore la
  // profundidad llega en una textura 2D, así que se apaga la suya y se usa el shader propio de abajo.
  renderer.xr.hasDepthSensing = () => false;
  renderer.xr.getDepthSensingMesh = () => null;
  await renderer.xr.setSession(session);

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(70, 1, 0.02, 40);
  const hemi = new THREE.HemisphereLight(0xdfe6ff, 0x2a2420, 0.9);
  const sol = new THREE.DirectionalLight(0xffffff, 1.1);
  sol.position.set(0.5, 2, 1);
  escena.add(hemi, sol, sol.target);

  // ------------------------------------------------------------ oclusión (GPU)
  const uProf = {
    uProfTex: { value: new THREE.Texture() },
    uProfUv: { value: new THREE.Matrix4() },
    uProfAMetros: { value: 0.001 },
    uProfActiva: { value: 0 },
    uProfLA: { value: 1 },
    uProfVista: { value: new THREE.Vector2(1, 1) },
  };
  let enlace = null;
  if (funciones.profundidad === 'gpu' && typeof XRWebGLBinding !== 'undefined') {
    try { enlace = new XRWebGLBinding(session, gl); } catch (e) { enlace = null; }
  }
  uProf.uProfLA.value = funciones.formatoProfundidad === 'float32' ? 0 : 1;
  const conOclusion = (mat) => {
    if (!enlace) return mat;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uProf);
      sh.vertexShader = UNIFORMES_GLSL + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + VERTEX_GLSL);
      sh.fragmentShader = UNIFORMES_GLSL + sh.fragmentShader.replace('#include <clipping_planes_fragment>', FRAGMENT_GLSL + '\n#include <clipping_planes_fragment>');
    };
    mat.customProgramCacheKey = () => 'xr-oclusion';
    return mat;
  };

  // ------------------------------------------------------------ piso y objetos fijos
  const planoPiso = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const mats = crearMateriales(planoPiso, conOclusion);
  const texSombra = texturaSombra();
  const matSombra = conOclusion(new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false }));
  const geoSombra = new THREE.PlaneGeometry(0.8, 0.8).rotateX(-Math.PI / 2);

  const reticula = new THREE.Group();
  const anillo = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.15, 36).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
  const centro = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16).rotateX(-Math.PI / 2), anillo.material);
  reticula.add(anillo, centro);
  reticula.visible = false;
  escena.add(reticula);

  function crearPuerta() {
    const g = new THREE.Group();
    const hueco = new THREE.Mesh(new THREE.CircleGeometry(0.46, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x050202, polygonOffset: true, polygonOffsetFactor: -2 }));
    hueco.position.y = 0.004;
    const borde = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.53, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xc8102e, transparent: true, opacity: 0.85 }));
    borde.position.y = 0.006;
    const grietas = new THREE.Group();
    const matGrieta = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + (i % 2) * 0.3;
      const largo = 0.18 + (i % 3) * 0.08;
      const r = new THREE.Mesh(new THREE.PlaneGeometry(0.012, largo).rotateX(-Math.PI / 2), matGrieta);
      r.position.set(Math.sin(a) * (0.53 + largo / 2), 0.005, Math.cos(a) * (0.53 + largo / 2));
      r.rotation.y = a;
      grietas.add(r);
    }
    const haz = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.9, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xc8102e, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    haz.position.y = 0.95;
    const luz = new THREE.PointLight(0xff2020, 1.2, 3, 2);
    luz.position.y = 0.4;
    g.add(hueco, borde, grietas, haz, luz);
    g.userData = { borde, haz, luz };
    return g;
  }

  function crearMision(tipo) {
    const g = new THREE.Group();
    const color = COLOR_MISION[tipo] || 0xffffff;
    const aro = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.26, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
    aro.position.y = 0.006;
    const icono = new THREE.Group();
    const lam = (c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.25 });
    if (tipo === 'botiquin') {
      icono.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.12), lam(0xf2f2f2)));
      const rojo = lam(0xc8102e);
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.125), rojo);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.125), rojo);
      icono.add(a, b);
    } else if (tipo === 'municion') {
      icono.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.14), lam(0x5c6b2e)));
      icono.add(new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.02, 0.145), lam(0x2c2c2c)));
    } else {
      icono.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 16), lam(0xf2c230)));
      icono.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.21), lam(0x2c2c2c)));
    }
    icono.position.y = 0.35;
    g.add(aro, icono);
    g.userData = { aro, icono };
    return g;
  }

  // ------------------------------------------------------------ lo que reconoció el celular: cada cosa con su color y su trama
  const TRAMA = { piso: ['#4be38a', 'puntos'], pared: ['#58b7ff', 'lineas'], mueble: ['#ff9d3c', 'rayas'] }, matPlano = {};
  for (const [k, [color, trama]] of Object.entries(TRAMA)) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = color; x.globalAlpha = 0.16; x.fillRect(0, 0, 64, 64); x.globalAlpha = 0.9; x.strokeStyle = color; x.lineWidth = 3;
    if (trama === 'puntos') { x.beginPath(); x.arc(32, 32, 5, 0, 7); x.fill(); } else { x.beginPath(); if (trama === 'lineas') { x.moveTo(32, 0); x.lineTo(32, 64); } else for (const d of [-64, 0, 64]) { x.moveTo(d, 64); x.lineTo(d + 64, 0); } x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    matPlano[k] = { lleno: new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false }), borde: new THREE.LineBasicMaterial({ color, transparent: true }) };
  }
  const vistos3 = new Map(); // id del plano -> { g, firma }
  let verPlanos = 1;
  function dibujarPlanos(L, dt) {
    const quiere = L.fase === 'escanear' || L.fase === 'colocar' ? 1 : 0; verPlanos += (quiere - verPlanos) * Math.min(1, dt * 2); // al empezar se desvanecen
    const hay = new Set();
    if (verPlanos > 0.02) for (const p of L.planos) {
      const M = matPlano[p.tipo]; if (!M) continue; hay.add(p.id);
      const firma = p.tipo + p.puntos.length + '|' + p.area.toFixed(2); let e = vistos3.get(p.id);
      if (!e || e.firma !== firma) {
        if (e) soltarPlano(e);
        const n = p.normal, u = Math.abs(n[1]) > 0.7 ? [1, 0, 0] : normal2(n), v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], pos = [], uv = [], ind = [], k = 1 / 0.3; // la trama se repite cada 30 cm
        const pon = (q) => { const a = [q[0] - p.centro[0], q[1] - p.centro[1], q[2] - p.centro[2]]; pos.push(...a); uv.push((q[0] * u[0] + q[1] * u[1] + q[2] * u[2]) * k, (q[0] * v[0] + q[1] * v[1] + q[2] * v[2]) * k); };
        pon(p.centro); p.puntos.forEach(pon); for (let i = 1; i <= p.puntos.length; i++) ind.push(0, i, i === p.puntos.length ? 1 : i + 1); // los planos de ARCore son convexos
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ind);
        const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(pos.slice(3), 3));
        const g = new THREE.Group(); g.add(new THREE.Mesh(geo, M.lleno), new THREE.LineLoop(gb, M.borde)); escena.add(g); e = { g, firma }; vistos3.set(p.id, e);
      }
      e.g.position.set(p.centro[0] + p.normal[0] * 0.006, p.centro[1] + p.normal[1] * 0.006, p.centro[2] + p.normal[2] * 0.006);
    }
    for (const M of Object.values(matPlano)) { M.lleno.opacity = 0.8 * verPlanos; M.borde.opacity = verPlanos; }
    for (const [id, e] of vistos3) if (!hay.has(id)) { soltarPlano(e); vistos3.delete(id); }
  }
  const normal2 = (n) => { const l = Math.hypot(n[0], n[2]) || 1; return [-n[2] / l, 0, n[0] / l]; };
  function soltarPlano(e) { escena.remove(e.g); e.g.children.forEach((o) => o.geometry.dispose()); }

  const fijos = new Map();   // id -> Group (puerta y misiones)
  const zombis = new Map();  // id -> { m, sombra }
  let nVariante = 0;

  // ------------------------------------------------------------ partículas de impacto
  const particulas = [];
  const geoPart = new THREE.BoxGeometry(0.025, 0.025, 0.025);
  const matSangre = new THREE.MeshBasicMaterial({ color: 0x5a0000 });
  const matPolvo = new THREE.MeshBasicMaterial({ color: 0x9a948a });
  function chispazo(p, mat, n, fuerza) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geoPart, mat);
      m.position.set(p[0], p[1], p[2]);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize().multiplyScalar(fuerza * (0.5 + Math.random()));
      escena.add(m);
      particulas.push({ m, v, vida: 0.5 + Math.random() * 0.3 });
    }
  }
  const polvos = [];
  function polvoPuerta(p) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x6b5d50, transparent: true, opacity: 0.6, depthWrite: false }));
    m.position.set(p[0], p[1] + 0.01, p[2]);
    escena.add(m);
    polvos.push({ m, t: 0 });
  }

  // ------------------------------------------------------------ cuadro a cuadro
  let reloj = 0;
  let bucle = null;

  function actualizarProfundidad(pose) {
    uProf.uProfActiva.value = 0;
    if (!enlace || !pose.views || !pose.views[0]) return;
    let info = null;
    try { info = enlace.getDepthInformation(pose.views[0]); } catch (e) { info = null; }
    if (!info || !info.texture) return;
    renderer.properties.get(uProf.uProfTex.value).__webglTexture = info.texture;
    uProf.uProfUv.value.fromArray(info.normDepthBufferFromNormView.matrix);
    uProf.uProfAMetros.value = info.rawValueToMeters;
    const capa = session.renderState.baseLayer;
    if (capa) uProf.uProfVista.value.set(capa.framebufferWidth, capa.framebufferHeight);
    else renderer.getDrawingBufferSize(uProf.uProfVista.value); // con WebXR Layers three ajusta el tamaño
    uProf.uProfActiva.value = 1;
  }

  function actualizarLuz(luz) {
    if (!luz) return;
    const i = luz.primaryLightIntensity;
    const d = luz.primaryLightDirection;
    if (i) {
      const max = Math.max(i.x, i.y, i.z, 0.0001);
      sol.color.setRGB(i.x / max, i.y / max, i.z / max);
      sol.intensity = THREE.MathUtils.clamp(max, 0.2, 2.5);
    }
    if (d) sol.position.set(d.x, d.y, d.z).multiplyScalar(3);
    const sh = luz.sphericalHarmonicsCoefficients;
    if (sh && sh.length >= 3) hemi.intensity = THREE.MathUtils.clamp((sh[0] + sh[1] + sh[2]) / 3 * 2.5, 0.25, 1.6);
  }

  function actualizar({ logica: L, pose, luz, dt }) {
    reloj += dt;
    actualizarProfundidad(pose);
    actualizarLuz(luz);
    const pisoY = L.pisoY;
    planoPiso.constant = -pisoY + 0.002;

    dibujarPlanos(L, dt);
    // Retícula: solo mientras se escanea o se colocan cosas.
    const r = L.reticula;
    reticula.visible = !!r && (L.fase === 'escanear' || L.fase === 'colocar');
    if (r) {
      reticula.position.set(r.pos[0], r.pos[1] + 0.003, r.pos[2]);
      anillo.material.color.set(r.valida ? (L.fase === 'colocar' ? 0x46e07a : 0xffffff) : 0xff5050);
      anillo.scale.setScalar(1 + Math.sin(reloj * 4) * 0.06);
    }

    // Puerta y misiones.
    if (L.puerta) {
      let g = fijos.get(L.puerta.id);
      if (!g) { g = crearPuerta(); fijos.set(L.puerta.id, g); escena.add(g); }
      g.position.set(...L.puerta.pos);
      const pulso = 0.6 + Math.sin(reloj * 3) * 0.4;
      g.userData.borde.material.opacity = 0.5 + pulso * 0.4;
      g.userData.luz.intensity = 0.6 + pulso;
      g.userData.haz.material.opacity = L.fase === 'jugar' ? 0.06 + pulso * 0.06 : 0.12;
    }
    for (const m of L.misiones) {
      let g = fijos.get(m.id);
      if (!g) { g = crearMision(m.tipo); fijos.set(m.id, g); escena.add(g); }
      g.position.set(...m.pos);
      const { aro, icono } = g.userData;
      icono.visible = !m.hecha;
      icono.rotation.y = reloj * 1.2;
      icono.position.y = 0.35 + Math.sin(reloj * 2 + m.id) * 0.04;
      aro.material.opacity = m.hecha ? 0.25 : 0.85;
      if (m.tipo === 'generador' && !m.hecha) aro.scale.setScalar(1 + (m.progreso / L.o.tiempoGenerador) * 0.6);
    }

    // Zombis.
    const vistos = new Set();
    for (const z of L.zombis) {
      vistos.add(z.id);
      let e = zombis.get(z.id);
      if (!e) {
        const m = crearZombi(mats, nVariante++);
        const sombra = new THREE.Mesh(geoSombra, matSombra);
        escena.add(m.raiz, sombra);
        e = { m, sombra };
        zombis.set(z.id, e);
      }
      animarZombi(e.m, z, reloj, pisoY, L.o.duracionSurgir);
      // Oclusión gruesa (CPU): esconder tras varios cuadros seguidos tapado, para que no parpadee.
      e.m.ocultoCuenta = z.oculto ? Math.min(6, e.m.ocultoCuenta + 1) : Math.max(0, e.m.ocultoCuenta - 2);
      e.m.raiz.visible = e.m.ocultoCuenta < 4;
      e.sombra.position.set(z.pos[0], pisoY + 0.004, z.pos[2]);
      const k = z.estado === 'surgir' ? Math.min(1, z.tEstado / L.o.duracionSurgir) : (z.estado === 'morir' ? Math.max(0, 1 - z.tEstado / L.o.duracionMorir) : 1);
      e.sombra.scale.setScalar(z.escala * (0.4 + 0.6 * k));
      e.sombra.visible = e.m.raiz.visible;
    }
    for (const [id, e] of zombis) {
      if (vistos.has(id)) continue;
      escena.remove(e.m.raiz, e.sombra);
      zombis.delete(id);
    }

    // Efectos.
    for (let i = particulas.length - 1; i >= 0; i--) {
      const p = particulas[i];
      p.vida -= dt;
      p.v.y -= 9.8 * dt;
      p.m.position.addScaledVector(p.v, dt);
      if (p.m.position.y < pisoY) { p.m.position.y = pisoY; p.v.set(0, 0, 0); }
      if (p.vida <= 0) { escena.remove(p.m); particulas.splice(i, 1); }
    }
    for (let i = polvos.length - 1; i >= 0; i--) {
      const p = polvos[i];
      p.t += dt;
      p.m.scale.setScalar(1 + p.t * 1.5);
      p.m.material.opacity = Math.max(0, 0.6 - p.t * 0.6);
      if (p.t > 1) { escena.remove(p.m); p.m.geometry.dispose(); p.m.material.dispose(); polvos.splice(i, 1); }
    }
  }

  return {
    renderer, escena,
    iniciarBucle(paso) {
      bucle = (t, frame) => {
        if (!frame) return;
        paso(t, frame);
        renderer.render(escena, camara);
      };
      renderer.setAnimationLoop(bucle);
    },
    actualizar,
    impacto(res) {
      if (!res.punto) return;
      if (res.impacto) chispazo(res.punto, matSangre, res.cabeza ? 14 : 8, res.cabeza ? 2.2 : 1.4);
      else if (res.pared) chispazo(res.punto, matPolvo, 6, 1);
    },
    evento(tipo, d) {
      if (tipo === 'surge') polvoPuerta(d.pos);
    },
    destruir() {
      renderer.setAnimationLoop(null);
      // La textura de profundidad pertenece a WebXR: se suelta antes de liberar recursos.
      renderer.properties.get(uProf.uProfTex.value).__webglTexture = undefined;
      escena.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      mats.todos.forEach((m) => m.dispose());
      for (const M of Object.values(matPlano)) { M.lleno.map.dispose(); M.lleno.dispose(); M.borde.dispose(); }
      texSombra.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
