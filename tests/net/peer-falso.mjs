// PeerJS de mentira para probar la capa de red de www/js/net.js sin internet ni WebRTC: mismo contrato que usa
// net.js (Peer, DataConnection, eventos y errores) y una "red" que se puede cortar, congelar o dejar sin servidor.
export const red = { salas: new Map(), canales: new Set(), latencia: 5, servidor: true, creados: 0 };

class Emisor {
  constructor() { this.h = {}; }
  on(e, f) { (this.h[e] = this.h[e] || []).push(f); return this; }
  emit(e, ...a) { for (const f of (this.h[e] || []).slice()) f(...a); }
}
const luego = (f, ms) => setTimeout(f, ms === undefined ? red.latencia : ms);
const falla = (type) => Object.assign(new Error(type), { type });

class Canal extends Emisor {
  constructor(peer, otroId) { super(); this.provider = peer; this.peer = otroId; this.open = false; this.otro = null; this.linea = null; this.enviados = []; }
  send(d) {
    this.enviados.push(d);
    const o = this.otro;
    luego(() => { if (this.linea.viva && o.open) o.emit('data', d); });
  }
  close() {
    if (!this.open) return;
    this.open = false; red.canales.delete(this);
    this.emit('close');
    const o = this.otro;
    luego(() => { if (this.linea.viva) o.close(); });
  }
}
export class PeerFalso extends Emisor {
  constructor(id, op) {
    super();
    if (typeof id !== 'string') { op = id; id = 'inv-' + (++red.creados); }
    this.id = id; this.open = false; this.destroyed = false; this.disconnected = false; this.dcs = [];
    luego(() => this.abrir());
  }
  abrir() {
    if (this.destroyed) return;
    if (!red.servidor) { this.emit('error', falla('network')); this.soltar(); return; }
    const x = red.salas.get(this.id);
    if (x && x !== this) { this.emit('error', falla('unavailable-id')); return; }
    red.salas.set(this.id, this); this.open = true; this.disconnected = false; this.emit('open', this.id);
  }
  soltar() { this.open = false; this.disconnected = true; if (red.salas.get(this.id) === this) red.salas.delete(this.id); this.emit('disconnected', this.id); }
  reconnect() { this.disconnected = false; luego(() => this.abrir()); }
  connect(id) {
    const a = new Canal(this, id);
    this.dcs.push(a);
    luego(() => {
      const p = red.salas.get(id);
      if (!p) { this.emit('error', falla('peer-unavailable')); return; }
      const b = new Canal(p, this.id), linea = { viva: true };
      a.otro = b; b.otro = a; a.linea = b.linea = linea; p.dcs.push(b);
      p.emit('connection', b);
      luego(() => { for (const c of [a, b]) { c.open = true; red.canales.add(c); } b.emit('open'); a.emit('open'); });
    });
    return a;
  }
  destroy() { if (this.destroyed) return; this.destroyed = true; this.open = false; if (red.salas.get(this.id) === this) red.salas.delete(this.id); for (const c of this.dcs) if (c.linea) c.close(); }
}
/** Se cae la red de todos los canales abiertos: nada llega. Con 'avisa' ms, WebRTC lo nota y cierra los dos lados. */
export function cortar(avisa) {
  const l = [...red.canales];
  for (const c of l) c.linea.viva = false;
  if (avisa !== undefined) setTimeout(() => { for (const c of l) c.close(); }, avisa);
  return l;
}
/** El otro lado se cerró de golpe (pestaña cerrada sin despedida): el canal se cierra y ese invitado ya no vuelve. */
export function ultimoCanal(pred) { return [...red.canales].reverse().find(pred || (() => true)); }

/** Prepara las globales mínimas que pide net.js. */
export function instalarRed(url = 'https://prueba.local/') {
  globalThis.window = globalThis; globalThis.addEventListener = globalThis.addEventListener || (() => {});
  globalThis.location = new URL(url);
  globalThis.Peer = PeerFalso;
}
