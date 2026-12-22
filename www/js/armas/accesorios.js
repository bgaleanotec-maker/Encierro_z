// Piezas que cada nivel monta sobre el modelo base (ver niveles.js). gun.js pasa sus primitivas y
// materiales en K; aquí solo se arma la lista. Diseños propios, sin marcas ni modelos comerciales.
//
// El orden importa: el arma se pinta de lejos a cerca, así que lo que va en la boca o por debajo se
// agrega al principio (atras) y lo que va encima, al final (encima).

function miraReflex(K, y, z, g, alto, color) {
  const { caja, M } = K;
  const h = alto || 0.021, a = 0.0118, e = 0.0021;
  return [
    caja(-0.0105, 0.0105, y - 0.0015, y + 0.0035, z - 0.012, z + 0.02, M.negro, { r: 0.0014, rb: 0, g }),
    caja(-a, -a + e, y + 0.002, y + h, z + 0.008, z + 0.014, M.negro, { r: 0.0007, rb: 0, g }),
    caja(a - e, a, y + 0.002, y + h, z + 0.008, z + 0.014, M.negro, { r: 0.0007, rb: 0, g }),
    caja(-a, a, y + h - 0.0005, y + h + e, z + 0.007, z + 0.015, M.negro, { r: 0.001, rb: 0, g }),
    caja(0.0106, 0.0118, y + 0.0005, y + 0.0028, z - 0.006, z + 0.002, color || M.laton, { r: 0.0004, rb: 0, g }),
  ];
}
function silenciador(K, y, r, z0, z1) {
  const { tubo, lineas, M } = K;
  const an = [];
  for (let z = z0 + 0.022; z < z1 - 0.01; z += 0.021) an.push(-r * 0.72, y + r * 0.72, z, -r, y, z, -r, y, z, -r * 0.72, y - r * 0.72, z);
  return [
    tubo(0, y, r, z0 + 0.008, z1, M.negro, { n: 16, tramos: 2, bisel: 0.002, decals: [lineas(an, [-1, 0, 0], 'rgba(255,255,255,0.13)', 0.0012)] }),
    tubo(0, y, r * 0.8, z0 - 0.002, z0 + 0.01, M.acero, { n: 14 }),
  ];
}

const POR_ARMA = {
  pistola(K, n, sil, m) {
    const { caja, ext, rrect, tubo, lerp3, M, G } = K;
    const atras = [], encima = [];
    if (n >= 2) {
      encima.push(...miraReflex(K, -0.004, 0.036, G.CORR));
      m.ventana = { x: 0.0096, y0: 0.0005, y1: 0.0168, z: 0.047, g: G.CORR };
      m.mira = 'reflex'; m.reticula = 'punto'; m.ads = [0, -0.0088, 0.34];
    }
    if (n >= 3) {
      const A = [0, -0.04, 0.032], B = [0, -0.124, -0.004];
      atras.push(ext(rrect(0.0125, 0.0215, 0.006, 0.006, 2), lerp3(A, B, 1.05), lerp3(A, B, 1.3), [1, 0, 0], M.pavon, { g: G.CARG }));
      atras.push(ext(rrect(0.0155, 0.0245, 0.007, 0.007, 2), lerp3(A, B, 1.3), lerp3(A, B, 1.36), [1, 0, 0], M.polimeroC, { g: G.CARG }));
    }
    if (n >= 4) atras.push(caja(-0.0112, 0.0112, -0.062, -0.0425, 0.112, 0.186, M.acero, { r: 0.004, rb: 0.005, seg: 2 }));
    if (sil) { atras.push(...silenciador(K, -0.019, 0.0142, 0.19, 0.315)); m.boca = [0, -0.019, 0.317]; }
    else if (n >= 5) { atras.push(tubo(0, -0.019, 0.0078, 0.188, 0.206, M.veterano, { n: 12 })); m.boca = [0, -0.019, 0.207]; }
    return { atras, encima, veterano: [M.corredera] };
  },
  escopeta(K, n, sil, m) {
    const { caja, tubo, lineas, M, G } = K;
    const atras = [], encima = [];
    if (n >= 5) {
      const ran = [];
      for (let z = 0.73; z < 0.765; z += 0.009) ran.push(-0.0136, -0.0135, z, -0.0136, -0.0075, z);
      atras.push(tubo(0, -0.0105, 0.0138, 0.718, 0.77, M.veterano, { n: 16, decals: [lineas(ran, [-1, 0, 0], '#0a0a0b', 0.004)] }));
      m.boca = [0, -0.0105, 0.772];
    }
    if (n >= 3) {
      atras.push(tubo(0, -0.031, 0.0104, 0.655, 0.712, M.acero, { n: 14 }));
      // cuatro cartuchos de repuesto en el costado
      encima.push(caja(-0.0185, -0.0145, -0.043, -0.012, 0.03, 0.15, M.negro, { r: 0.001, rb: 0 }));
      for (let i = 0; i < 4; i++) {
        const z = 0.05 + i * 0.027;
        encima.push(caja(-0.0285, -0.0185, -0.036, -0.004, z - 0.0098, z + 0.0098, M.rojo, { r: 0.0045, rb: 0.003, seg: 2 }));
        encima.push(caja(-0.029, -0.018, -0.046, -0.035, z - 0.0102, z + 0.0102, M.laton, { r: 0.004, rb: 0.003, seg: 2 }));
      }
    }
    if (n >= 4) {
      const ran = [];
      for (let z = 0.45; z < 0.66; z += 0.026) ran.push(-0.0135, -0.006, z, -0.0135, -0.006, z + 0.014);
      encima.push(caja(-0.0135, 0.0135, -0.0125, 0.0008, 0.435, 0.67, M.polimeroC, { r: 0.006, rb: 0.001, seg: 2, tramos: 2, decals: [lineas(ran, [-1, 0, 0], 'rgba(0,0,0,0.7)', 0.0034)] }));
    }
    if (n >= 2) {
      encima.push(...miraReflex(K, -0.004, 0.1, G.BASE, 0.024));
      m.ventana = { x: 0.0096, y0: 0.0005, y1: 0.0198, z: 0.111, g: G.BASE };
      m.mira = 'reflex'; m.reticula = 'aro'; m.ads = [0, -0.0102, 0.36];
    }
    return { atras, encima, veterano: [] };
  },
  rifle(K, n, sil, m) {
    const { caja, ext, rrect, tubo, punto, lineas, M, G } = K;
    const atras = [], encima = [];
    if (sil) { atras.push(...silenciador(K, -0.036, 0.0162, 0.585, 0.745)); m.boca = [0, -0.036, 0.747]; }
    else if (n >= 4) {
      const ran = [];
      for (let z = 0.63; z < 0.66; z += 0.011) ran.push(-0.0131, -0.041, z, -0.0131, -0.031, z);
      atras.push(tubo(0, -0.036, 0.0132, 0.615, 0.668, n >= 5 ? M.veterano : M.acero, { n: 14, decals: [lineas(ran, [-1, 0, 0], '#050505', 0.0045)] }));
      m.boca = [0, -0.036, 0.67];
    }
    if (n >= 3) atras.push(ext(rrect(0.0108, 0.031, 0.004, 0.004, 2), [0, -0.176, 0.15], [0, -0.232, 0.168], [1, 0, 0], M.pavon, { g: G.CARG }));
    if (n >= 4) atras.push(ext(rrect(0.0105, 0.0125, 0.005, 0.005, 2), [0, -0.06, 0.405], [0, -0.128, 0.392], [1, 0, 0], M.polimeroC));
    if (n >= 2) {
      encima.push(caja(-0.0315, -0.0195, -0.036, -0.0225, 0.3, 0.375, M.negro, { r: 0.003, rb: 0.003, decals: [punto([-0.0255, -0.029, 0.2999], [0, 0, -1], 0.0022, '#57ff9a', true)] }));
      m.reticula = 'galon'; m.colorReticula = [80, 255, 150];
    }
    return { atras, encima, veterano: [M.pavon] };
  },
  magnum(K, n, sil, m) {
    const { caja, tubo, lineas, M, G } = K;
    const atras = [], encima = [], medio = [];
    if (n >= 5) {
      const ran = [];
      for (let z = 0.32; z < 0.35; z += 0.011) ran.push(-0.0136, -0.018, z, -0.0136, -0.007, z);
      atras.push(caja(-0.0136, 0.0136, -0.0265, 0.0012, 0.31, 0.356, M.veterano, { r: 0.005, rb: 0.005, seg: 2, decals: [lineas(ran, [-1, 0, 0], '#0a0a0b', 0.005)] }));
      m.boca = [0, -0.0125, 0.358];
    }
    if (n >= 4) atras.push(caja(-0.0118, 0.0118, -0.05, -0.03, 0.17, 0.312, M.acero, { r: 0.004, rb: 0.006, seg: 2, tramos: 2 }));
    if (n >= 3) medio.push(tubo(0, -0.026, 0.0204, 0.099, 0.106, M.laton, { n: 24, g: G.TAMBOR }));
    if (n >= 2) {
      encima.push(...miraReflex(K, -0.0025, 0.07, G.BASE));
      m.ventana = { x: 0.0096, y0: 0.002, y1: 0.0183, z: 0.081, g: G.BASE };
      m.mira = 'reflex'; m.reticula = 'cruz'; m.ads = [0, -0.0102, 0.33];
    }
    return { atras, encima: medio.concat(encima), veterano: [M.inox] };
  },
};

/** Monta las piezas del nivel n sobre un modelo recién creado. Lo cambia y lo devuelve. */
export function montar(id, m, n, sil, K) {
  if (!POR_ARMA[id] || n <= 1) return m;
  m.ventana = null;
  const p = POR_ARMA[id](K, n, sil, m);
  if (n >= 4) m.retro = { p: m.retro.p * 0.75, z: m.retro.z * 0.85, y: m.retro.y, r: m.retro.r * 0.7 };
  if (sil) m.flash *= 0.18;
  if (n >= 5) for (const q of m.partes) if (p.veterano.includes(q.m)) q.m = K.M.veterano; // acabado del nivel máximo
  m.partes = p.atras.concat(m.partes, p.encima);
  return m;
}
