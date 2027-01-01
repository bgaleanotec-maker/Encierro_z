// La luz del arma sale de lo que se ve: brillo, color y lado de donde viene. No vuelve a leer el video: usa la
// muestra de 32 × 18 que camera.js ya toma para saber si la imagen está oscura.
//
// Reflejos: un entorno neutro pequeño, fijo, hecho por código (no se descarga). Lo que cambia con la cámara
// son números (intensidad, color y dirección), así que seguir la luz del cuarto casi no cuesta.

import { estallo } from '../fx.js';
import { cam } from '../world.js';
import { lugarActual } from '../mundo3d/vista.js';

export function crearLuz(T, r, escena) {
  // entorno: cielo gris, piso oscuro, una ventana grande a la izquierda y arriba y otra angosta a la derecha
  const W = 64, H = 32, px = new Float32Array(W * H * 4);
  const mancha = (u, v, u0, v0, a, b) => Math.exp(-(((u - u0) / a) ** 4) - (((v - v0) / b) ** 4));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + 0.5) / W, v = (j + 0.5) / H; // v = 0 abajo
    let l = v > 0.5 ? 0.34 + 0.5 * (v - 0.5) : 0.30 - 0.42 * (0.5 - v);
    l += 8.5 * mancha(u, v, 0.52, 0.80, 0.085, 0.085) + 4.2 * mancha(u, v, 0.30, 0.66, 0.028, 0.12) + 2.6 * mancha(u, v, 0.80, 0.60, 0.022, 0.14) + 1.5 * mancha(u, v, 0.735, 0.68, 0.05, 0.09); // la última, detrás del jugador: la ve el metal que mira hacia él
    const o = (j * W + i) * 4; px[o] = l; px[o + 1] = l; px[o + 2] = l * 1.02; px[o + 3] = 1;
  }
  const eq = new T.DataTexture(px, W, H, T.RGBAFormat, T.FloatType);
  eq.mapping = T.EquirectangularReflectionMapping; eq.magFilter = eq.minFilter = T.LinearFilter; eq.needsUpdate = true;
  const pm = new T.PMREMGenerator(r);
  escena.environment = pm.fromEquirectangular(eq).texture;
  eq.dispose(); pm.dispose();

  const sol = new T.DirectionalLight(0xffffff, 1), cielo = new T.HemisphereLight(0xffffff, 0x222222, 0.5);
  const fuego = new T.PointLight(0xffb060, 0, 1.2, 2);
  sol.position.set(-0.5, 0.9, 0.45); escena.add(sol, sol.target, cielo, fuego);

  const SIN_CAMARA = { luz: 0.10, c: [0.96, 1, 1.04], x: -0.3, alto: [0.1, 0.1, 0.1], bajo: [0.05, 0.05, 0.05] };
  const borde = { value: new T.Vector3() }, haciaSol = { value: new T.Vector3() }; // para materiales.js
  const est = JSON.parse(JSON.stringify(SIN_CAMARA)), obj = JSON.parse(JSON.stringify(SIN_CAMARA));
  let n = -1, ultimo = 0;

  function leer(d, W2, H2) {
    const s = [0, 0, 0], up = [0, 0, 0], dn = [0, 0, 0]; let iz = 0, de = 0;
    for (let i = 0; i < W2 * H2; i++) {
      const y = (i / W2) | 0, x = i % W2, arriba = y < H2 / 2 ? up : dn; let l = 0;
      for (let k = 0; k < 3; k++) { const v = (d[i * 4 + k] / 255) ** 2.2; s[k] += v; arriba[k] += v; l += v; }
      if (x < W2 / 2) iz += l; else de += l;
    }
    const t = W2 * H2, m = (s[0] + s[1] + s[2]) / 3 / t + 1e-4;
    obj.luz = m;
    for (let k = 0; k < 3; k++) { obj.c[k] = s[k] / t / m; obj.alto[k] = up[k] / (t / 2); obj.bajo[k] = dn[k] / (t / 2); }
    obj.x = Math.max(-1, Math.min(1, ((de - iz) / (de + iz + 1e-4)) * 1.6));
  }
  const color = (o, a, mz) => { const m = (a[0] + a[1] + a[2]) / 3 + 1e-4; o.setRGB(1 + (a[0] / m - 1) * mz, 1 + (a[1] / m - 1) * mz, 1 + (a[2] / m - 1) * mz); };
  function aplicar() {
    // en la oscuridad el arma no se pierde: hay un mínimo para que siempre se lea
    const b = 0.22 + 0.42 * Math.sqrt(Math.min(1, est.luz));
    escena.environmentIntensity = b * 0.95;
    sol.intensity = b * 2.9; color(sol.color, est.c, 0.85);
    sol.position.set(-0.45 + est.x * 0.9, 0.95, 0.5);
    cielo.intensity = b * 0.75; color(cielo.color, est.alto, 0.9); color(cielo.groundColor, est.bajo, 0.9); cielo.groundColor.multiplyScalar(0.45);
    haciaSol.value.copy(sol.position).normalize(); borde.value.set(cielo.color.r, cielo.color.g, cielo.color.b).multiplyScalar(b * 1.5 + 1.9 * Math.max(0, 0.5 - b)); // con poca luz, más borde: la silueta tiene que leerse
  }
  aplicar();

  return {
    borde, sol: haciaSol,
    /** 0 con buena luz; sube hasta 0,2 en la oscuridad. El rival se aclara con esto para que se lea de lejos. */
    falta: () => Math.max(0, 0.5 - (0.22 + 0.42 * Math.sqrt(Math.min(1, est.luz)))),
    version: 0, // cambia cuando la luz cambió lo suficiente para notarse: la foto del arma se rehace
    /** muestra: { d, w, h, n } de camera.js, o null sin cámara. Se acerca de a poco; llamar cada segundo o menos. */
    medir(q) {
      if (!q || !q.d) { if (n !== -2) { n = -2; Object.assign(obj, JSON.parse(JSON.stringify(SIN_CAMARA))); } } else if (q.n !== n) { const primera = n < 0; n = q.n; leer(q.d, q.w, q.h); if (primera) Object.assign(est, JSON.parse(JSON.stringify(obj))); }
      let dif = Math.max(Math.abs(obj.luz - est.luz) / (est.luz + 0.05), Math.abs(obj.x - est.x));
      for (let k = 0; k < 3; k++) dif = Math.max(dif, Math.abs(obj.c[k] - est.c[k]));
      if (dif < 0.04 && this.version) return;
      const p = this.version ? 0.5 : 1;
      est.luz += (obj.luz - est.luz) * p; est.x += (obj.x - est.x) * p;
      for (const c of ['c', 'alto', 'bajo']) for (let k = 0; k < 3; k++) est[c][k] += (obj[c][k] - est[c][k]) * p;
      aplicar(); this.version++;
    },
    /** Mientras se pintan las figuras: p = boca del rifle del rival, o null: les llega el fogonazo del jugador, si acaba de disparar. */
    disparo(p) {
      const k = Math.min(1, ultimo), q = p || lugarActual() ? 0 : estallo.k * Math.max(0, 1 - (performance.now() - estallo.en) / 480); // en un lugar 3D, la explosión ya viene en la luz del lugar
      if (q > 0.02) { // con la cámara: la bola de fuego alumbra desde donde está (la cámara mira hacia -z)
        const e = estallo; fuego.distance = 9; fuego.decay = 1.2; fuego.intensity = 7 * q * q;
        fuego.position.set(e.x * cam.rx + e.z * cam.rz, e.x * cam.ux + e.y * cam.uy + e.z * cam.uz, -(e.x * cam.fx + e.y * cam.fy + e.z * cam.fz)); return;
      }
      fuego.distance = p || k > 0 ? 9 : 1.2; fuego.decay = p ? 2 : 1.25;
      if (p) { fuego.intensity = 1.5; fuego.position.copy(p); } else { fuego.intensity = k * 2.6; fuego.position.set(0.05, -0.12, -0.7); }
    },
    /**
     * Luz de cine para los remates, solo mientras se pinta esa figura: { sol: [x, y, z] hacia dónde está, c: color, k: fuerza,
     * alto, bajo: colores del cielo y del piso, amb: relleno, borde, golpe: { p: sitio, k: fuerza } }. null = la de siempre.
     */
    escena(o) {
      if (!o) { aplicar(); return; }
      sol.position.set(o.sol[0], o.sol[1], o.sol[2]); sol.color.setRGB(o.c[0], o.c[1], o.c[2]); sol.intensity = o.k; escena.environmentIntensity = o.amb;
      cielo.intensity = o.amb * 1.5; cielo.color.setRGB(o.alto[0], o.alto[1], o.alto[2]); cielo.groundColor.setRGB(o.bajo[0], o.bajo[1], o.bajo[2]);
      haciaSol.value.copy(sol.position).normalize(); borde.value.set(o.alto[0], o.alto[1], o.alto[2]).multiplyScalar(o.borde);
      if (o.golpe && o.golpe.k > 0) { fuego.distance = 6; fuego.decay = 1.6; fuego.intensity = o.golpe.k; fuego.position.copy(o.golpe.p); }
    },
    fogonazo(k, x, y, z) { ultimo = k; fuego.distance = 1.2; fuego.decay = 2; fuego.intensity = Math.min(1, k) * 0.13; fuego.position.set(x, y + 0.03, z + 0.05); },
  };
}
