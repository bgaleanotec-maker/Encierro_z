// La luz del arma sale de lo que se ve: brillo, color y lado de donde viene, medidos en la cámara.
//
// Reflejos: un entorno neutro pequeño, fijo, hecho por código (no se descarga). Lo que cambia con la cámara
// son números (intensidad, color y dirección), así que seguir la luz del cuarto casi no cuesta.
const CADA = 400; // ms entre medidas
const LADO = 12;  // la imagen se reduce a 12x12 antes de leerla

export function crearLuz(T, r, escena) {
  // entorno: cielo gris, piso oscuro, una ventana grande a la izquierda y arriba y otra angosta a la derecha
  const W = 64, H = 32, px = new Float32Array(W * H * 4);
  const mancha = (u, v, u0, v0, a, b) => Math.exp(-(((u - u0) / a) ** 4) - (((v - v0) / b) ** 4));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + 0.5) / W, v = (j + 0.5) / H; // v = 0 abajo
    let l = v > 0.5 ? 0.34 + 0.5 * (v - 0.5) : 0.30 - 0.42 * (0.5 - v);
    l += 8.5 * mancha(u, v, 0.52, 0.80, 0.085, 0.085) + 4.2 * mancha(u, v, 0.30, 0.66, 0.028, 0.12) + 2.6 * mancha(u, v, 0.80, 0.60, 0.022, 0.14);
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

  const obj = { luz: 0.45, c: [1, 1, 1], x: -0.4, alto: [0.5, 0.5, 0.5], bajo: [0.25, 0.25, 0.25] }, est = JSON.parse(JSON.stringify(obj));
  let lz = null, lc = null, t = -1e9, fuente = null, hecho = false;

  function leer(f, w, h) {
    if (!lz) { lz = document.createElement('canvas'); lz.width = lz.height = LADO; lc = lz.getContext('2d', { willReadFrequently: true }); }
    lc.drawImage(f, 0, 0, w, h, 0, 0, LADO, LADO);
    const d = lc.getImageData(0, 0, LADO, LADO).data;
    const s = [0, 0, 0], up = [0, 0, 0], dn = [0, 0, 0]; let iz = 0, de = 0;
    for (let i = 0; i < LADO * LADO; i++) {
      const y = (i / LADO) | 0, x = i % LADO; let l = 0;
      for (let k = 0; k < 3; k++) { const v = (d[i * 4 + k] / 255) ** 2.2; s[k] += v; (y < LADO / 2 ? up : dn)[k] += v; l += v; }
      if (x < LADO / 2) iz += l; else de += l;
    }
    const n = LADO * LADO, m = (s[0] + s[1] + s[2]) / 3 / n + 1e-4;
    obj.luz = m;
    for (let k = 0; k < 3; k++) { obj.c[k] = s[k] / n / m; obj.alto[k] = up[k] / (n / 2); obj.bajo[k] = dn[k] / (n / 2); }
    obj.x = Math.max(-1, Math.min(1, ((de - iz) / (de + iz + 1e-4)) * 1.6));
  }

  return {
    /** De dónde sale la luz: el video de la cámara. Sin fuente se usa el propio lienzo del juego. */
    medir(f, w, h) { fuente = f ? { f, w, h } : null; },
    fogonazo(k, x, y, z) { fuego.intensity = Math.min(1, k) * 0.13; fuego.position.set(x, y + 0.03, z + 0.05); },
    paso(ctx) {
      const ya = performance.now();
      if (ya - t > CADA) {
        t = ya;
        try { if (fuente) leer(fuente.f, fuente.w, fuente.h); else leer(ctx.canvas, ctx.canvas.width, ctx.canvas.height); } catch (e) { /* cámara aún sin imagen */ }
      }
      const q = hecho ? 0.06 : 1; hecho = true;
      est.luz += (obj.luz - est.luz) * q; est.x += (obj.x - est.x) * q;
      for (const n of ['c', 'alto', 'bajo']) for (let k = 0; k < 3; k++) est[n][k] += (obj[n][k] - est[n][k]) * q;
      // en la oscuridad el arma no se pierde: hay un mínimo para que siempre se lea
      const b = 0.46 + 1.25 * Math.pow(Math.min(1, est.luz), 0.62);
      const col = (o, a, mz) => { const m = (a[0] + a[1] + a[2]) / 3 + 1e-4; o.setRGB(1 + (a[0] / m - 1) * mz, 1 + (a[1] / m - 1) * mz, 1 + (a[2] / m - 1) * mz); };
      escena.environmentIntensity = b * 0.95;
      sol.intensity = b * 2.5; col(sol.color, est.c, 0.55);
      sol.position.set(-0.45 + est.x * 0.9, 0.95, 0.5);
      cielo.intensity = b * 0.75; col(cielo.color, est.alto, 0.7); col(cielo.groundColor, est.bajo, 0.7); cielo.groundColor.multiplyScalar(0.45);
    },
  };
}
