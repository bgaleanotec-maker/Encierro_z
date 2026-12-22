// Síntesis de los disparos: genera cada sonido con matemáticas (ruido filtrado, golpe grave y
// resonancias metálicas). No usa grabaciones ni muestras de nadie. Son funciones puras, sin
// WebAudio, para poder probarlas en Node. audio.js las convierte en AudioBuffer una sola vez y
// así cada disparo cuesta una sola fuente de sonido en vez de unos veinte nodos.
export const FREC = 32000;

// chasquido: [volumen, caída s]  ·  cuerpo/pecho: [frecuencia inicial, final, caída s, volumen]
// golpe: [Hz inicial, Hz final, caída s, volumen]  ·  cola: [frecuencia, caída s, volumen]
// metal: [momento s, frecuencia Hz, volumen] del mecanismo que se mueve solo tras el tiro
const RECETAS = {
  pistola: {
    dur: 0.5, chasquido: [0.9, 0.0028], cuerpo: [7200, 900, 0.045, 1.0], pecho: [1500, 420, 0.07, 0.55],
    golpe: [175, 62, 0.075, 0.75], cola: [1500, 0.13, 0.16], metal: [[0.034, 2650, 0.13], [0.072, 1850, 0.16]], pico: 0.86,
  },
  escopeta: {
    dur: 0.95, chasquido: [0.7, 0.004], cuerpo: [4200, 260, 0.12, 1.0], pecho: [760, 150, 0.19, 1.0],
    golpe: [112, 34, 0.21, 1.15], cola: [820, 0.3, 0.3], metal: [], pico: 0.98,
  },
  rifle: {
    dur: 0.42, chasquido: [1.15, 0.0022], cuerpo: [9000, 1500, 0.032, 0.95], pecho: [2300, 700, 0.045, 0.7],
    golpe: [150, 70, 0.05, 0.55], cola: [2100, 0.11, 0.17], metal: [[0.02, 3300, 0.1], [0.052, 2300, 0.12]], pico: 0.76,
  },
  magnum: {
    dur: 1.1, chasquido: [1.25, 0.0034], cuerpo: [6200, 420, 0.085, 1.0], pecho: [1050, 190, 0.16, 0.95],
    golpe: [98, 29, 0.27, 1.25], cola: [1050, 0.36, 0.34], metal: [], pico: 0.99,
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
function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  };
}

// Ruido por un filtro de variable de estado con frecuencia que baja (pasa bajos o pasa banda).
function ruidoFiltrado(out, r, sr, f0, f1, caida, vol, banda, q) {
  let a = 0, b = 0;
  const n = Math.min(out.length, Math.ceil(caida * 7 * sr));
  const k = 1 / q, lim = sr * 0.45;
  let g = 0, a1 = 0, a2 = 0, a3 = 0;
  for (let i = 0; i < n; i++) {
    if ((i & 15) === 0) { // el filtro se mueve cada 16 muestras: suena igual y cuesta mucho menos
      const f = Math.min(lim, f1 + (f0 - f1) * Math.exp(-i / (sr * caida * 0.7)));
      g = Math.tan(Math.PI * f / sr); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
    }
    const x = r(), v3 = x - b, v1 = a1 * a + a2 * v3, v2 = b + a2 * a + a3 * v3;
    a = 2 * v1 - a; b = 2 * v2 - b;
    out[i] += (banda ? v1 * k : v2) * vol * Math.exp(-i / (sr * caida)) * Math.min(1, i / 12);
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
  // chasquido: onda de choque (sube y baja de golpe) más ruido muy corto y agudo
  const nc = Math.round(0.0011 * sr), [vc, cc] = R.chasquido;
  let ant = 0;
  for (let i = 0; i < Math.ceil(cc * 8 * sr) && i < n; i++) {
    const x = r(), agudo = x - ant; ant = x;
    out[i] += vc * agudo * 0.6 * Math.exp(-i / (sr * cc));
    if (i < nc) out[i] += vc * (1 - 2 * i / nc);
  }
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
