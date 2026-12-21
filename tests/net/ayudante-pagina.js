// Se ejecuta DENTRO de cada "página" (navegador o worker). Requiere globalThis.net = módulo net.js.
globalThis.T = {
  log: [],
  s: null,
  wire(s) {
    T.s = s;
    for (const e of ['peer-join', 'peer-leave', 'message', 'error', 'host-left']) {
      s.on(e, (d, from) => T.log.push({ e, d: d instanceof Error ? { code: d.code, msg: d.message } : d, from, at: Date.now() }));
    }
  },
  async create(name, max) {
    const s = await net.createRoom(max ? { name, max } : { name }); T.wire(s);
    return { code: s.code, isHost: s.isHost, myId: s.myId, max: s.max };
  },
  async join(code, name, timeoutMs) {
    try { const s = await net.joinRoom(code, { name, timeoutMs }); T.wire(s); return { ok: true, code: s.code, isHost: s.isHost, myId: s.myId, max: s.max }; }
    catch (e) { return { ok: false, code: e.code, msg: e.message }; }
  },
  send(obj) { T.s.send(obj); return true; },
  sendTo(id, obj) { T.s.sendTo(id, obj); return true; },
  // Ráfaga: n mensajes a 'hz' por segundo (como el juego enviando estado).
  async rafaga(n, hz) {
    for (let i = 0; i < n; i++) { T.s.send({ t: 'r', i, yo: T.s.myId }); await new Promise(r => setTimeout(r, 1000 / hz)); }
    return true;
  },
  players() { return T.s.players(); },
  myId() { return T.s.myId; },
  lock(v) { return T.s.setLocked(v); },
  getLog() { return JSON.parse(JSON.stringify(T.log)); },
  clearLog() { T.log = []; return true; },
  closeSess() { T.s.close(); return true; },
  pagehide() { window.dispatchEvent(new Event('pagehide')); return true; },
  // Simula un celular congelado (transporte local): deja de emitir sin avisar.
  mute() { BroadcastChannel.prototype.postMessage = function () {}; return true; },
  links(code) {
    return {
      invite: net.inviteLink(code), wa: net.whatsappUrl(code, 'Ana'), mode: net.netMode(),
      waEn: net.whatsappUrl(code, 'Ana', '{nombre} invites you to {juego}: {link}'),
      waSinLink: net.whatsappUrl(code, 'Ana', 'Join me!')
    };
  }
};
