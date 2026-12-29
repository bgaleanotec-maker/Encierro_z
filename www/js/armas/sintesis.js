// Síntesis de los disparos: genera cada sonido con matemáticas (ruido filtrado, golpe grave y
// resonancias metálicas). No usa grabaciones ni muestras de nadie. Son funciones puras, sin
// WebAudio, para poder probarlas en Node. audio.js las convierte en AudioBuffer una sola vez y
// así cada disparo cuesta una sola fuente de sonido en vez de unos veinte nodos.
export const FREC = 32000;

// Cada tiro son dos sonidos: el golpe (aquí abajo, uno por disparo) y la cola, el retumbo del lugar, que dura
// casi dos segundos y se guarda aparte (generarCola). Así la ráfaga no encima colas y el eco queda sonando
// cuando se suelta el gatillo, que es lo que hace sentir grande el arma.
//
// chasquido: [volumen, caída s]  ·  cuerpo/pecho: [frecuencia inicial, final, caída s, volumen]
// ladrido: [Hz, Hz, caída s, volumen] dos resonancias medias que un parlante de celular sí reproduce
// golpe: [Hz inicial, Hz final, caída s, volumen]  ·  cola: [frecuencia, caída s, volumen]
// metal: [momento s, frecuencia Hz, volumen] del mecanismo que se mueve solo tras el tiro
// empuje: cuánto se satura todo junto (más alto, más denso y más fuerte sin subir el pico)
const RECETAS = {
  pistola: {
    dur: 0.5, chasquido: [1.5, 0.003], cuerpo: [7000, 700, 0.05, 1.05], pecho: [1300, 360, 0.075, 1.0], ladrido: [400, 860, 0.05, 1.0],
    golpe: [230, 62, 0.06, 0.62], cola: [1500, 0.12, 0.16], metal: [[0.036, 2650, 0.2], [0.074, 1850, 0.24]], empuje: 1.5, pico: 0.9,
  },
  escopeta: {
    dur: 0.95, chasquido: [1.3, 0.005], cuerpo: [3200, 200, 0.12, 1.25], pecho: [760, 150, 0.2, 1.4], ladrido: [250, 560, 0.11, 1.0],
    golpe: [170, 40, 0.15, 0.72], cola: [820, 0.28, 0.3], metal: [], empuje: 1.7, pico: 0.99,
  },
  rifle: {
    dur: 0.42, chasquido: [1.7, 0.0026], cuerpo: [8200, 1000, 0.036, 1.0], pecho: [1900, 480, 0.055, 1.1], ladrido: [350, 760, 0.05, 1.25],
    golpe: [210, 66, 0.045, 0.6], cola: [2100, 0.1, 0.17], metal: [[0.024, 3300, 0.17], [0.056, 2300, 0.2]], empuje: 1.6, pico: 0.86,
  },
  magnum: {
    dur: 1.1, chasquido: [2.0, 0.0042], cuerpo: [4300, 260, 0.095, 1.2], pecho: [900, 180, 0.18, 1.35], ladrido: [290, 640, 0.1, 1.05],
    golpe: [160, 34, 0.18, 0.78], cola: [1050, 0.34, 0.34], metal: [], empuje: 1.8, pico: 0.99,
  },
  // Con silenciador: soplo corto, sin chasquido, y se oye más el mecanismo que el tiro.
  'pistola:sil': {
    dur: 0.3, chasquido: [0.1, 0.002], cuerpo: [2300, 520, 0.036, 0.85], pecho: [900, 330, 0.05, 0.4],
    golpe: [150, 80, 0.045, 0.4], cola: [700, 0.06, 0.05], metal: [[0.03, 2650, 0.3], [0.068, 1850, 0.34]], pico: 0.4,
  },
  'rifle:sil': {
    dur: 0.28, chasquido: [0.18, 0.0016], cuerpo: [3000, 700, 0.03, 0.85], pecho: [1300, 420, 0.04, 0.45],
    golpe: [140, 82, 0.04, 0.36], cola: [900, 0.05, 0.05], metal: [[0.018, 3300, 0.28], [0.05, 2300, 0.3]], pico: 0.38,
  },
};
export const VARIANTES = 3;

/** ¿Qué receta usa un arma? Las armas nuevas sin receta propia suenan como la más parecida. */
export function recetaDe(id, silenciada, def) {
  if (silenciada && RECETAS[id + ':sil']) return id + ':sil';
  if (RECETAS[id]) return id;
  const r = def ? def.retroceso : 1;
  if (def && def.perdigones > 1) return 'escopeta';
  return def && def.automatica ? 'rifle' : r > 2 ? 'magnum' : 'pistola';
}

// Azar repetible: la misma arma y variante dan siempre el mismo sonido.
export function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  };
}

// Ruido por un filtro de variable de estado con frecuencia que baja (pasa bajos o pasa banda).
export function ruidoFiltrado(out, r, sr, f0, f1, caida, vol, banda, q) {
  let a = 0, b = 0;
  const n = Math.min(out.length, Math.ceil(caida * 7 * sr));
  const k = 1 / q, lim = sr * 0.45;
  let g = 0, a1 = 0, a2 = 0, a3 = 0, env = vol;
  const baja = Math.exp(-1 / (sr * caida));
  for (let i = 0; i < n; i++) {
    if ((i & 15) === 0) { // el filtro se mueve cada 16 muestras: suena igual y cuesta mucho menos
      const f = Math.min(lim, f1 + (f0 - f1) * Math.exp(-i / (sr * caida * 0.7)));
      g = Math.tan(Math.PI * f / sr); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
    }
    const x = r(), v3 = x - b, v1 = a1 * a + a2 * v3, v2 = b + a2 * a + a3 * v3;
    a = 2 * v1 - a; b = 2 * v2 - b;
    out[i] += (banda ? v1 * k : v2) * env * (i < 12 ? i / 12 : 1); env *= baja;
  }
}

/** Genera un disparo. Devuelve Float32Array mono a FREC (o sr). */
export function generarDisparo(clave, variante, sr = FREC) {
  const R = RECETAS[clave] || RECETAS.pistola;
  const r = azar(7919 * (variante + 1) + clave.length * 104729 + clave.charCodeAt(0) * 31);
  const v = 1 + r() * 0.05; // cada variante un poco distinta de tono
  const n = Math.round(R.dur * sr);
  const out = new Float32Array(n);
  ruidoFiltrado(out, r, sr, R.cuerpo[0] * v, R.cuerpo[1], R.cuerpo[2], R.cuerpo[3] * 1.5, false, 0.8);
  ruidoFiltrado(out, r, sr, R.pecho[0] * v, R.pecho[1], R.pecho[2], R.pecho[3] * 1.7, true, 1.1);
  ruidoFiltrado(out, r, sr, R.cola[0], R.cola[0] * 0.35, R.cola[1], R.cola[2], false, 0.6);
  if (R.ladrido) { // la voz del arma: dos resonancias medias movidas por ruido, con ataque inmediato
    const [f1, f2, cl, vl] = R.ladrido;
    ruidoFiltrado(out, r, sr, f1 * v * 1.5, f1 * v, cl, vl * 2.2, true, 2.6);
    ruidoFiltrado(out, r, sr, f2 * v * 1.4, f2 * v, cl * 0.7, vl * 1.5, true, 3.2);
  }
  // chasquido: onda de choque (sube y baja de golpe) más ruido muy corto y agudo
  const nc = Math.round(0.0011 * sr), [vc, cc] = R.chasquido;
  let ant = 0;
  for (let i = 0; i < Math.ceil(cc * 8 * sr) && i < n; i++) {
    const x = r(), agudo = x - ant; ant = x;
    out[i] += vc * agudo * 0.6 * Math.exp(-i / (sr * cc));
    if (i < nc) out[i] += vc * (1 - 2 * i / nc);
  }
  // la explosión se satura sola, antes de sumarle el grave: junta, el grave se la tragaba y sonaba a bombo
  if (R.empuje) for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * R.empuje) * 0.95;
  // golpe grave con saturación suave: es lo que "se siente" en el parlante del celular
  let fase = 0;
  const [g0, g1, gc, gv] = R.golpe;
  for (let i = 0; i < n; i++) {
    const e = Math.exp(-i / (sr * gc));
    if (e < 0.002) break;
    fase += 2 * Math.PI * (g1 + (g0 - g1) * Math.exp(-i / (sr * gc * 0.45))) * v / sr;
    out[i] += Math.tanh(Math.sin(fase) * 2.4) * gv * e * Math.min(1, i / 40);
  }
  // mecanismo: tres resonancias metálicas por golpe
  for (const [t, f, vol] of R.metal) {
    const i0 = Math.round((t + r() * 0.002) * sr);
    for (const [k, a, d] of [[1, 1, 0.011], [1.71, 0.7, 0.007], [2.63, 0.45, 0.004]]) {
      const w = 2 * Math.PI * Math.min(f * k * v, sr * 0.45) / sr;
      for (let i = 0; i < d * 7 * sr && i0 + i < n; i++) out[i0 + i] += Math.sin(w * i) * a * vol * Math.exp(-i / (sr * d));
    }
  }
  // saturación, volumen parejo y final sin clic
  let pico = 0;
  for (let i = 0; i < n; i++) { out[i] = Math.tanh(out[i] * 0.9); const a = Math.abs(out[i]); if (a > pico) pico = a; }
  const esc = R.pico / (pico || 1), nf = Math.round(0.03 * sr);
  for (let i = 0; i < n; i++) out[i] *= esc * Math.min(1, (n - 1 - i) / nf);
  return out;
}
export const CLAVES = Object.keys(RECETAS);

// ------------------------------------------------------------------ la cola: el lugar que responde al tiro
// rebotes: [segundos, volumen] de los golpes contra las paredes y fachadas; brillo: Hz al empezar y al apagarse.
export const FREC_COLA = 16000; // no tiene nada por encima de 4 kHz
const COLAS = {
  corta: { dur: 1.3, caida: 0.3, brillo: [2600, 420], rebotes: [[0.045, 0.6], [0.083, 0.42], [0.14, 0.3], [0.22, 0.18]], grave: 0.35, pico: 0.42 },
  media: { dur: 1.9, caida: 0.44, brillo: [3000, 380], rebotes: [[0.05, 0.6], [0.1, 0.5], [0.17, 0.4], [0.29, 0.28], [0.43, 0.16]], grave: 0.45, pico: 0.46 },
  larga: { dur: 2.6, caida: 0.62, brillo: [2200, 240], rebotes: [[0.06, 0.7], [0.12, 0.6], [0.21, 0.5], [0.36, 0.36], [0.55, 0.24], [0.8, 0.14]], grave: 0.8, pico: 0.6 },
};
export const COLA_DE = { pistola: 'corta', rifle: 'media', escopeta: 'larga', magnum: 'larga' };
export const CLASES_COLA = Object.keys(COLAS);
/** La cola en estéreo: dos canales Float32Array que no son iguales (por eso se oye ancha). */
export function generarCola(clase, sr = FREC_COLA) {
  const C = COLAS[clase] || COLAS.media, n = Math.round(C.dur * sr), canales = [];
  let pico = 0;
  for (let c = 0; c < 2; c++) {
    const r = azar(5501 + c * 977 + clase.charCodeAt(0) * 13), o = new Float32Array(n);
    let a = 0, b = 0, g = 0, h = 0;
    const reb = C.rebotes.map(([t, v]) => [Math.round(t * (1 + r() * 0.12) * sr), v * (0.85 + r() * 0.15)]);
    const [f0, f1] = C.brillo, na = 0.03 * sr, ng = 0.05 * sr, kd = Math.exp(-1 / (sr * C.caida)), kg = Math.exp(-1 / (sr * C.caida * 0.8)), kr = Math.exp(-1 / (sr * 0.05));
    let ed = 0.5, eg = C.grave * 3, er = 0;
    for (let i = 0; i < n; i++) {
      if ((i & 31) === 0) h = 1 - Math.exp(-2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-i / (sr * C.caida * 0.55))) / sr);
      a += (r() - a) * h; b += (a - b) * h;       // ruido cada vez más oscuro
      g += (r() - g) * 0.018;                     // trueno de fondo
      for (const x of reb) if (x[0] === i) er += x[1];
      const x = b * (ed * (i < na ? i / na : 1) + er) * 2.2 + g * eg * (i < ng ? i / ng : 1);
      ed *= kd; eg *= kg; er *= kr;
      o[i] = x; const m = x < 0 ? -x : x; if (m > pico) pico = m;
    }
    canales.push(o);
  }
  const esc = C.pico / (pico || 1), nf = Math.round(0.12 * sr);
  for (const o of canales) for (let i = 0; i < n; i++) o[i] *= esc * Math.min(1, (n - 1 - i) / nf);
  return canales;
}

// ------------------------------------------------------------------ mecánica: metal pesado, de una sola pieza
// Cada pieza es una lista de golpes [momento s, peso 0..1, tono Hz, brillo] y roces [momento, duración, Hz, volumen].
const PIEZAS = {
  cargadorFuera: { dur: 0.55, golpes: [[0, 0.55, 1500, 0.8], [0.09, 0.35, 900, 0.5]], roces: [[0.012, 0.09, 1300, 0.45]] },
  cargadorCae: { dur: 0.5, golpes: [[0, 0.6, 620, 0.6], [0.09, 0.35, 780, 0.6], [0.16, 0.2, 700, 0.6]], roces: [] },
  cargadorDentro: { dur: 0.42, golpes: [[0.05, 1, 1150, 0.9], [0.066, 0.7, 2300, 1]], roces: [[0, 0.055, 1000, 0.5]] },
  corredera: { dur: 0.45, golpes: [[0.004, 0.45, 2100, 1], [0.11, 1, 1350, 1], [0.122, 0.6, 2700, 1]], roces: [[0.008, 0.085, 2900, 0.6]] },
  cerrojo: { dur: 0.5, golpes: [[0.004, 0.5, 1700, 0.9], [0.115, 1, 980, 1], [0.13, 0.7, 2150, 1]], roces: [[0.01, 0.09, 2300, 0.65]] },
  bombaAtras: { dur: 0.36, golpes: [[0.085, 0.95, 820, 0.9], [0.1, 0.5, 1700, 0.9]], roces: [[0, 0.085, 1500, 0.75]] },
  bombaAdelante: { dur: 0.4, golpes: [[0.075, 1, 1000, 1], [0.088, 0.65, 2100, 1]], roces: [[0, 0.075, 1800, 0.7]] },
  cartucho: { dur: 0.3, golpes: [[0.06, 0.6, 1300, 0.7], [0.074, 0.35, 2300, 0.8]], roces: [[0, 0.06, 900, 0.5]] },
  tamborAbre: { dur: 0.4, golpes: [[0, 0.6, 1900, 1], [0.13, 0.35, 1100, 0.8]], roces: [[0.02, 0.12, 2400, 0.4]] },
  cargadorRapido: { dur: 0.35, golpes: [[0.06, 0.65, 1200, 0.8], [0.1, 0.4, 2000, 0.9]], roces: [[0, 0.06, 1000, 0.45]] },
  tamborCierra: { dur: 0.42, golpes: [[0, 1, 1050, 1], [0.013, 0.7, 2200, 1]], roces: [] },
  martillo: { dur: 0.25, golpes: [[0, 0.5, 2900, 1], [0.032, 0.42, 2200, 1]], roces: [] },
};
export const CLAVES_PIEZA = Object.keys(PIEZAS);
const MODOS = [[1, 1, 1], [1.53, 0.7, 0.8], [2.37, 0.55, 0.6], [3.41, 0.4, 0.42], [4.9, 0.25, 0.3]]; // proporción, volumen, duración
/** Una pieza que se mueve: el golpe con cuerpo (se siente) y el timbre del metal encima. */
export function generarPieza(nombre, sr = FREC) {
  const P = PIEZAS[nombre]; if (!P) return null;
  const n = Math.round(P.dur * sr), out = new Float32Array(n), r = azar(nombre.length * 6151 + nombre.charCodeAt(2) * 97);
  for (const [t, d, f, vol] of P.roces) { // el metal que corre: ruido con grano
    const i0 = Math.round(t * sr), m = Math.round(d * sr), o = new Float32Array(m);
    ruidoFiltrado(o, r, sr, f, f * 1.25, d * 3, vol, true, 1.8);
    let gr = 1;
    for (let i = 0; i < m && i0 + i < n; i++) { if (i % 90 === 0) gr = 0.55 + 0.45 * Math.abs(r()); out[i0 + i] += o[i] * 1.6 * gr * Math.sin(Math.PI * i / m); }
  }
  for (const [t, peso, f, br] of P.golpes) {
    const i0 = Math.round(t * sr), o = new Float32Array(Math.min(n - i0, Math.round(0.3 * sr)));
    ruidoFiltrado(o, r, sr, 6500, 900, 0.006, 1.4 * peso, false, 0.8);          // el choque
    for (const [k, a, dur] of MODOS) {
      const w = 2 * Math.PI * Math.min(f * k * (1 + r() * 0.03), sr * 0.45) / sr, cae = 0.03 * dur * (0.5 + peso);
      for (let i = 0; i < o.length && i < cae * 7 * sr; i++) o[i] += Math.sin(w * i) * a * br * 0.32 * peso * Math.exp(-i / (sr * cae));
    }
    let fase = 0;                                                                 // el cuerpo del arma que recibe el golpe
    for (let i = 0; i < o.length && i < 0.09 * sr; i++) { fase += 2 * Math.PI * (170 + 160 * Math.exp(-i / (sr * 0.012))) / sr; o[i] += Math.tanh(Math.sin(fase) * 2) * 0.75 * peso * Math.exp(-i / (sr * 0.02)); }
    for (let i = 0; i < o.length; i++) out[i0 + i] += o[i];
  }
  let pico = 0;
  for (let i = 0; i < n; i++) { out[i] = Math.tanh(out[i] * 1.3); pico = Math.max(pico, Math.abs(out[i])); }
  const nf = Math.round(0.03 * sr);
  for (let i = 0; i < n; i++) out[i] *= 0.8 / (pico || 1) * Math.min(1, (n - 1 - i) / nf);
  return out;
}
