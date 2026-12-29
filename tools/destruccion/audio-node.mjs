// WebAudio mínimo para Node: el juego lo usa sin saberlo y aquí sale el sonido real de la partida, muestra por muestra.
// Solo lo que audio.js necesita. Sirve para oír y medir los sonidos, y para ponerle sonido a los videos.
const SR = 48000, B = 512;
class Param {
  constructor(v) { this.base = v; this.value0 = v; this.ev = []; this.in = []; }
  get value() { return this.base; } set value(v) { this.base = v; this.ev = []; }
  setValueAtTime(v, t) { this.ev.push([0, v, t]); return this; } linearRampToValueAtTime(v, t) { this.ev.push([1, v, t]); return this; }
  exponentialRampToValueAtTime(v, t) { this.ev.push([2, v, t]); return this; } setTargetAtTime(v, t, c) { this.ev.push([3, v, t, c]); return this; } cancelScheduledValues() { this.ev = []; return this; }
  en(t) { // valor en el instante t
    let v = this.base, tv = 0; const E = this.ev;
    for (let i = 0; i < E.length; i++) {
      const [k, x, te, c] = E[i];
      if (k === 0) { if (t < te) return v; v = x; tv = te; } else if (k === 3) { if (t < te) return v; const s = E[i + 1] && E[i + 1][2] < t ? E[i + 1][2] : t; v = x + (v - x) * Math.exp(-(s - te) / c); tv = s; this.base = v; if (s === t) return v; } else {
        if (t < te) { const u = Math.max(0, (t - tv) / (te - tv || 1e-9)); return k === 1 ? v + (x - v) * u : v * Math.pow(x / v, u); } v = x; tv = te; }
    } return v;
  }
}
class Nodo {
  constructor(c) { this.c = c; this.ent = []; this.n = -1; this.L = new Float32Array(B); this.R = new Float32Array(B); }
  connect(d) { (d instanceof Param ? d.in : d.ent).push(this); return d; }
  disconnect() { for (const x of this.c.nodos) x.ent = x.ent.filter((e) => e !== this); }
  suma() { this.L.fill(0); this.R.fill(0); let hay = false; for (const e of this.ent) if (e.saca(this.c.k)) { hay = true; for (let i = 0; i < B; i++) { this.L[i] += e.L[i]; this.R[i] += e.R[i]; } } return hay; }
  saca(k) { if (this.n === k) return this.v; this.n = k; this.v = true; this.v = this.haz(); return this.v; }
  haz() { return this.suma(); }
}
class Gana extends Nodo { constructor(c) { super(c); this.gain = new Param(1); } haz() { if (!this.suma()) return false; for (let i = 0; i < B; i += 16) { const g = this.gain.en(this.c.t0 + i / SR), h = this.gain.en(this.c.t0 + (i + 16) / SR); for (let j = 0; j < 16; j++) { const q = g + (h - g) * j / 16; this.L[i + j] *= q; this.R[i + j] *= q; } } return true; } }
class Fuente extends Nodo {
  constructor(c) { super(c); this.playbackRate = new Param(1); this.buffer = null; this.loop = false; this.ini = Infinity; this.fin = Infinity; this.p = 0; c.vivas.add(this); }
  start(t = 0, off = 0, dur) { this.ini = Math.max(t, this.c.currentTime); this.p = off * (this.buffer ? this.buffer.sampleRate : SR); if (dur !== undefined) this.fin = this.ini + dur; } stop(t = 0) { this.fin = t; }
  haz() {
    this.L.fill(0); this.R.fill(0); if (!this.buffer || this.fuera) return false; const b = this.buffer, a = b.ch[0], z = b.ch[1] || a, paso = this.playbackRate.en(this.c.t0) * b.sampleRate / SR; let hay = false;
    for (let i = 0; i < B; i++) { const t = this.c.t0 + i / SR; if (t < this.ini) { hay = true; continue; } if (t >= this.fin) { this.fuera = true; break; } let q = this.p; if (q >= b.length - 1) { if (!this.loop) { this.fuera = true; break; } q = this.p -= b.length - 1; } const j = q | 0, f = q - j; this.L[i] = a[j] + (a[j + 1] - a[j]) * f; this.R[i] = z[j] + (z[j + 1] - z[j]) * f; this.p += paso; hay = true; }
    if (this.fuera) this.c.vivas.delete(this); return hay;
  }
}
class Osc extends Nodo {
  constructor(c) { super(c); this.frequency = new Param(440); this.type = 'sine'; this.f = 0; this.ini = Infinity; this.fin = Infinity; c.vivas.add(this); } start(t = 0) { this.ini = Math.max(t, this.c.currentTime); } stop(t = 0) { this.fin = t; }
  haz() { this.L.fill(0); if (this.fuera) return false; for (let i = 0; i < B; i++) { const t = this.c.t0 + i / SR; if (t < this.ini) continue; if (t >= this.fin) { this.fuera = true; this.c.vivas.delete(this); break; } if ((i & 15) === 0) this.q = this.frequency.en(t) / SR; this.f += this.q; const x = this.f - Math.floor(this.f); this.L[i] = this.type === 'sine' ? Math.sin(6.283185 * x) : this.type === 'square' ? (x < 0.5 ? 1 : -1) : this.type === 'sawtooth' ? 2 * x - 1 : 1 - 4 * Math.abs(x - 0.5); } this.R.set(this.L); return true; }
}
class Filtro extends Nodo {
  constructor(c) { super(c); this.type = 'lowpass'; this.frequency = new Param(350); this.Q = new Param(1); this.gain = new Param(0); this.s = [0, 0, 0, 0]; }
  haz() {
    if (!this.suma() && !(Math.abs(this.s[0]) + Math.abs(this.s[2]) > 1e-6)) return false; const S = this.s; let b0, b1, b2, a1, a2;
    for (let i = 0; i < B; i++) {
      if ((i & 31) === 0) { const w = 6.283185 * Math.min(0.49, this.frequency.en(this.c.t0 + i / SR) / SR), cw = Math.cos(w), q = this.type === 'bandpass' ? this.Q.value : Math.pow(10, this.Q.value / 20), al = Math.sin(w) / (2 * Math.max(1e-4, q)), a0 = 1 + al; a1 = -2 * cw / a0; a2 = (1 - al) / a0; if (this.type === 'bandpass') { b0 = al / a0; b1 = 0; b2 = -b0; } else if (this.type === 'highpass') { b0 = (1 + cw) / 2 / a0; b1 = -2 * b0; b2 = b0; } else { b0 = (1 - cw) / 2 / a0; b1 = 2 * b0; b2 = b0; } }
      const x = this.L[i], y = b0 * x + S[0]; S[0] = b1 * x - a1 * y + S[1]; S[1] = b2 * x - a2 * y; this.L[i] = y; const u = this.R[i], z = b0 * u + S[2]; S[2] = b1 * u - a1 * z + S[3]; S[3] = b2 * u - a2 * z; this.R[i] = z;
    } return true;
  }
}
class Paneo extends Nodo { constructor(c) { super(c); this.pan = new Param(0); } haz() { if (!this.suma()) return false; const p = this.pan.value, x = (p <= 0 ? p + 1 : p) * Math.PI / 2, a = Math.cos(x), b = Math.sin(x); for (let i = 0; i < B; i++) { const l = this.L[i], r = this.R[i]; if (l === r) { const y = (p + 1) * Math.PI / 4; this.L[i] = l * Math.cos(y) * 1.0; this.R[i] = l * Math.sin(y) * 1.0; } else if (p <= 0) { this.L[i] = l + r * a; this.R[i] = r * b; } else { this.L[i] = l * a; this.R[i] = r + l * b; } } return true; } }
class Forma extends Nodo { haz() { if (!this.suma()) return false; const c = this.curve, n = c.length - 1; for (const X of [this.L, this.R]) for (let i = 0; i < B; i++) { const q = Math.max(0, Math.min(n, (X[i] + 1) * n / 2)), j = Math.min(n - 1, q | 0); X[i] = c[j] + (c[j + 1] - c[j]) * (q - j); } return true; } }
class Retardo extends Nodo { constructor(c) { super(c); this.delayTime = new Param(0); this.b = [new Float32Array(SR), new Float32Array(SR)]; this.w = 0; } saca(k) { if (this.n === k) return true; this.n = k; const d = Math.max(B, Math.round(this.delayTime.value * SR)); for (let i = 0; i < B; i++) { const j = (this.w + i - d + SR) % SR; this.L[i] = this.b[0][j]; this.R[i] = this.b[1][j]; } this.c.despues.push(() => { const l = new Float32Array(B), r = new Float32Array(B); for (const e of this.ent) if (e.saca(k)) for (let i = 0; i < B; i++) { l[i] += e.L[i]; r[i] += e.R[i]; } for (let i = 0; i < B; i++) { this.b[0][(this.w + i) % SR] = l[i]; this.b[1][(this.w + i) % SR] = r[i]; } this.w = (this.w + B) % SR; }); return true; } }
const N = B * 2, cos = new Float64Array(N / 2), sen = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sen[i] = Math.sin(2 * Math.PI * i / N); }
function fft(re, im, inv) { for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let l = 2; l <= N; l <<= 1) { const p = N / l, h = l >> 1; for (let i = 0; i < N; i += l) for (let j = 0; j < h; j++) { const wr = cos[j * p], wi = inv ? sen[j * p] : -sen[j * p], a = i + j, b = a + h, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; } } if (inv) for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; } }
class Convol extends Nodo {
  set buffer(b) { this.H = b.ch.map((d) => { let e = 0; for (const x of d) e += x * x; const g = 0.00125 / Math.sqrt(e / d.length) * (44100 / b.sampleRate) || 1, P = []; for (let o = 0; o < d.length; o += B) { const r = new Float64Array(N), i = new Float64Array(N); for (let j = 0; j < B && o + j < d.length; j++) r[j] = d[o + j] * g; fft(r, i); P.push([r, i]); } return P; }); this.X = [[], []]; this.cola = [new Float64Array(B), new Float64Array(B)]; this.calla = 0; }
  haz() { const hay = this.suma(); this.calla = hay ? 0 : this.calla + 1; if (this.calla > this.H[0].length) return false; [this.L, this.R].forEach((S, c) => { const r = new Float64Array(N), i = new Float64Array(N); r.set(S); fft(r, i); const X = this.X[c], P = this.H[c] || this.H[0]; X.unshift([r, i]); if (X.length > P.length) X.pop(); const a = new Float64Array(N), b = new Float64Array(N); for (let p = 0; p < X.length; p++) { const [xr, xi] = X[p], [hr, hi] = P[p]; for (let j = 0; j < N; j++) { a[j] += xr[j] * hr[j] - xi[j] * hi[j]; b[j] += xr[j] * hi[j] + xi[j] * hr[j]; } } fft(a, b, true); for (let j = 0; j < B; j++) { S[j] = a[j] + this.cola[c][j]; this.cola[c][j] = a[j + B]; } }); return true; }
}
class Compresor extends Nodo {
  constructor(c) { super(c); for (const [k, v] of [['threshold', -24], ['knee', 30], ['ratio', 12], ['attack', 0.003], ['release', 0.25]]) this[k] = new Param(v); this.e = 0; }
  haz() { this.suma(); const T = this.threshold.value, K = this.knee.value, R = this.ratio.value, at = Math.exp(-1 / (SR * this.attack.value)), re = Math.exp(-1 / (SR * this.release.value)), red = (x) => x < T ? 0 : x < T + K ? (1 - 1 / R) * (x - T) ** 2 / (2 * K) : (1 - 1 / R) * (x - T - K / 2), mk = Math.pow(10, red(0) * 0.6 / 20); for (let i = 0; i < B; i++) { const p = Math.max(Math.abs(this.L[i]), Math.abs(this.R[i]), 1e-6), g = red(20 * Math.log10(p)); this.e = g > this.e ? g + (this.e - g) * at : g + (this.e - g) * re; const q = Math.pow(10, -this.e / 20) * mk; this.L[i] *= q; this.R[i] *= q; } return true; }
}
export class AudioNode {
  constructor() { this.sampleRate = SR; this.state = 'running'; this.k = 0; this.t0 = 0; this.nodos = []; this.vivas = new Set(); this.despues = []; this.sal = [[], []]; this.destination = this.mas(new Nodo(this)); this.currentTime = 0; }
  mas(n) { n.fijo = this.k === 0; this.nodos.push(n); if (this.nodos.length > 4000) this.nodos = this.nodos.filter((x) => x.fijo || x.n >= this.k - 200 || x instanceof Param); return n; }
  createGain() { return this.mas(new Gana(this)); } createBufferSource() { return this.mas(new Fuente(this)); } createOscillator() { return this.mas(new Osc(this)); } createBiquadFilter() { return this.mas(new Filtro(this)); } createStereoPanner() { return this.mas(new Paneo(this)); } createWaveShaper() { return this.mas(new Forma(this)); } createDelay() { return this.mas(new Retardo(this)); } createConvolver() { return this.mas(new Convol(this)); } createDynamicsCompressor() { return this.mas(new Compresor(this)); }
  createBuffer(c, n, sr) { const ch = Array.from({ length: c }, () => new Float32Array(n)); return { ch, length: n, sampleRate: sr, duration: n / sr, numberOfChannels: c, getChannelData: (i) => ch[i] }; }
  resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); }
  /** Avanza hasta el segundo t del juego. */
  hasta(t) { while (this.t0 + B / SR <= t) { this.destination.saca(this.k); this.sal[0].push(Float32Array.from(this.destination.L)); this.sal[1].push(Float32Array.from(this.destination.R)); for (const f of this.despues.splice(0)) f(); this.k++; this.t0 = this.k * B / SR; this.currentTime = this.t0; if (this.k % 40 === 0) for (const x of this.nodos) if (x.ent.length > 3) x.ent = x.ent.filter((e) => !e.fuera && !muerto(e, 0)); } }
  wav(desde = 0) { const s = Math.floor(desde * SR / B), l = this.sal[0].slice(s), r = this.sal[1].slice(s), n = l.length * B, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); const c = (x) => Math.max(-32767, Math.min(32767, Math.round(x * 32767))); for (let i = 0, o = 44; i < n; i++, o += 4) { b.writeInt16LE(c(l[i / B | 0][i % B]), o); b.writeInt16LE(c(r[i / B | 0][i % B]), o + 2); } return b; }
}
// ¿todas las fuentes que alimentan este nodo ya terminaron?
function muerto(e, p) { if (e.fuera) return true; if (e.fijo || p > 6 || e instanceof Fuente || e instanceof Osc || e instanceof Retardo || e instanceof Convol || !e.ent.length) return false; return e.ent.every((x) => muerto(x, p + 1)); }
