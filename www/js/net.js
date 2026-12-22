// Red para salas de hasta 8 jugadores (anfitrión + 7), topología en estrella: cada invitado se conecta
// solo al anfitrión y el anfitrión reenvía. Interfaz estable (el juego depende de ella):
//   roomFromUrl(), inviteLink(code), whatsappUrl(code, playerName, text?),
//   createRoom({name, max}) -> Promise<Session>, joinRoom(code, {name}) -> Promise<Session>
//   Session { code, isHost, myId, max, send(obj), sendTo(id, obj), players(), on(evento, fn), off(evento, fn),
//             setLocked(bool) (solo anfitrión), close() }
//   Eventos: 'peer-join' {id,name} | 'peer-leave' {id,name} | 'message' (obj, fromId) | 'error' Error{code}
//            'host-left' {id,name} (solo invitados: el anfitrión se fue, la partida termina)
//            'host-silent' {ms} (solo invitados: el anfitrión lleva AVISO_MS sin dar señales; p. ej. su celular
//                               se congeló con una llamada) · 'host-back' {} (volvió antes de SILENCIO_MS)
//
// Transporte real: PeerJS (WebRTC). Con ?net=local en la URL se usa BroadcastChannel (pestañas del mismo
// navegador) para pruebas sin internet. Detalles en docs/multijugador.md.
import { CONFIG } from './config.js';

const ESPERA_MS = 10000;   // máximo para abrir/encontrar una sala
const LATIDO_MS = 3000;    // cada cuánto se avisa "sigo aquí" (solo si no se envió nada más)
// Sin noticias en este tiempo = el otro se fue. 20 s: Android congela la app unos segundos con una llamada
// o mientras el anfitrión manda el enlace por WhatsApp; con 8 s se acababa la partida de todos.
export const SILENCIO_MS = 20000;
export const AVISO_MS = 4000;   // a los 4 s sin noticias del anfitrión: "Reconectando con el anfitrión…"
const REINTENTOS_CODIGO = 5;
const MAX_JUGADORES = 8;
const ID_ANFITRION = 'host';

export const MENSAJES = {
  'sala-no-existe': 'No encontramos esa sala. Pide un enlace nuevo.',
  'sala-llena': 'La sala está llena (máximo {n}).',
  'partida-empezada': 'La partida ya empezó.',
  'sin-servidor': 'No hay conexión con el servidor de salas. Revisa tu internet.',
  'conexion': 'La sala no responde. Revisa tu conexión o pide un enlace nuevo.',
  'navegador': 'Este navegador no permite jugar con amigos. Prueba con Chrome.',
  'ocupado': 'No pudimos crear la sala. Intenta de nuevo.',
  'carga': 'No se pudo cargar el módulo de red. Revisa tu internet.'
};
function fallo(code, vars) {
  let t = MENSAJES[code] || MENSAJES.conexion;
  if (vars) t = t.replace(/\{(\w+)\}/g, (x, k) => (k in vars ? vars[k] : x));
  const e = new Error(t); e.code = code; return e;
}

// ---------- Enlaces ----------
export function roomFromUrl() {
  const s = normCode(new URLSearchParams(location.search).get('sala'));
  return s.length >= 4 ? s : null;
}
export function inviteLink(code) { return `${CONFIG.webUrl.replace(/\/+$/, '')}/?sala=${code}`; }
/** text opcional (p. ej. traducido). Acepta {link}, {nombre} y {juego}; si no trae {link}, el enlace se agrega al final. */
export function whatsappUrl(code, playerName, text) {
  const link = inviteLink(code);
  let t;
  if (text) {
    t = String(text).replace(/\{(link|nombre|juego)\}/g, (x, k) => k === 'link' ? link : k === 'juego' ? CONFIG.nombre : (playerName || ''));
    if (!t.includes(link)) t = `${t.trim()} ${link}`;
  } else {
    t = `${playerName || 'Tu pareja'} te reta en ${CONFIG.nombre}. Entra desde el celular, sin instalar: ${link}`;
  }
  return `https://wa.me/?text=${encodeURIComponent(t)}`;
}
/** 'local' (BroadcastChannel, ?net=local) o 'peer' (PeerJS). */
export function netMode() { return new URLSearchParams(location.search).get('net') === 'local' ? 'local' : 'peer'; }

function normCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function makeCode() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
  for (let i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
}
const PREFIJO = String(CONFIG.appId || 'survivor').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'survivor';
const roomId = (code) => `${PREFIJO}-${code}`;
const limpiarNombre = (n) => String(n || '').trim().slice(0, 24) || 'Compañero';
function limiteJugadores(m) {
  const n = Math.floor(Number(m != null ? m : (CONFIG.maxJugadores || MAX_JUGADORES))) || MAX_JUGADORES;
  return Math.max(2, Math.min(MAX_JUGADORES, n));
}

// ---------- Eventos (guarda lo que llega antes de que el juego se suscriba) ----------
function emisor() {
  const h = {}, cola = {};
  return {
    on(e, f) {
      (h[e] = h[e] || []).push(f);
      const q = cola[e]; delete cola[e];
      if (q) q.forEach(d => f(d[0], d[1]));
    },
    off(e, f) { const l = h[e]; if (l) { const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); } },
    emit(e, a, b) {
      const l = h[e];
      if (l && l.length) { for (let i = 0; i < l.length; i++) { try { l[i](a, b); } catch (err) { console.error(err); } } }
      else { const q = (cola[e] = cola[e] || []); if (q.length < 200) q.push([a, b]); }
    }
  };
}

// ---------- Enlace con latido sobre una conexión {send(texto), onData, onClose, close} ----------
// Todo viaja como texto JSON (se serializa una vez por mensaje, incluso al difundir a varios).
// Protocolo:
//   invitado -> anfitrión: {t:'h',name} saludo · {t:'d',d,to?} dato (sin to = a todos)
//   anfitrión -> invitado: {t:'w',id,name,max,roster} bienvenida · {t:'j',id,name} entró · {t:'l',id,name} salió
//                          {t:'d',f,d} dato de f · {t:'full',max} · {t:'lock'}
//   ambos: {t:'p'} latido · {t:'bye'} despedida
const LATIDO = '{"t":"p"}';
// op (opcional): { silencio, aviso, paso (ms), alCallar(ms), alVolver() } — alCallar cuando el otro lleva
// 'aviso' ms sin mandar nada; alVolver cuando vuelve a llegar algo antes de 'silencio'.
function enlace(conn, onMsg, onFin, op) {
  const o = op || {};
  const silencio = o.silencio || SILENCIO_MS, aviso = o.aviso || AVISO_MS;
  let ultimo = Date.now(), enviado = 0, vivo = true, callado = false;
  const reloj = setInterval(() => {
    const sin = Date.now() - ultimo;
    if (sin > silencio) return fin();
    if (!callado && sin >= aviso) { callado = true; if (o.alCallar) { try { o.alCallar(sin); } catch (e) { console.error(e); } } }
    if (Date.now() - enviado >= LATIDO_MS) putRaw(LATIDO);
  }, o.paso || 1000);
  conn.onData(x => {
    ultimo = Date.now();
    if (callado) { callado = false; if (vivo && o.alVolver) { try { o.alVolver(); } catch (e) { console.error(e); } } }
    if (!vivo || x === LATIDO) return;
    let m = x;
    if (typeof x === 'string') { try { m = JSON.parse(x); } catch (e) { return; } }
    if (m && typeof m === 'object' && m.t !== 'p') onMsg(m);
  });
  conn.onClose(fin);
  function putRaw(s) { if (!vivo) return; enviado = Date.now(); try { conn.send(s); } catch (e) { /* se detecta por silencio */ } }
  function fin() { if (!vivo) return; vivo = false; clearInterval(reloj); conn.close(); onFin(); }
  return { putRaw, put: (m) => putRaw(JSON.stringify(m)), fin, despedir() { putRaw('{"t":"bye"}'); setTimeout(fin, 150); } };
}
/** Solo para pruebas (tests/juego/v2-invitado.mjs). */
export const _enlace = enlace;

// ---------- Transporte local (BroadcastChannel) ----------
function connLocal(ch, yo, otro, alCerrar) {
  const datos = [], cierres = []; let abierta = true;
  const c = {
    id: otro,
    send(m) { if (abierta) ch.postMessage({ from: yo, to: otro, d: m }); },
    onData(f) { datos.push(f); },
    onClose(f) { cierres.push(f); },
    entrada(fr) { if (fr.x === 'close') c.soltar(); else for (let i = 0; i < datos.length; i++) datos[i](fr.d); },
    soltar() { if (!abierta) return; abierta = false; if (alCerrar) alCerrar(); cierres.forEach(f => f()); },
    close() { if (!abierta) return; ch.postMessage({ from: yo, to: otro, x: 'close' }); c.soltar(); }
  };
  return c;
}
const local = {
  async listen(code, onConn) {
    const ch = new BroadcastChannel(roomId(code)), conns = new Map();
    ch.onmessage = ({ data: fr }) => {
      if (!fr || fr.to !== 'host') return;
      let c = conns.get(fr.from);
      if (!c) {
        if (fr.x === 'close') return;
        c = connLocal(ch, 'host', fr.from, () => conns.delete(fr.from));
        conns.set(fr.from, c); onConn(c);
      }
      c.entrada(fr);
    };
    return { close() { conns.forEach(c => c.close()); ch.close(); } };
  },
  async connect(code) {
    const ch = new BroadcastChannel(roomId(code)), yo = Math.random().toString(36).slice(2);
    const c = connLocal(ch, yo, 'host', () => setTimeout(() => ch.close(), 0));
    ch.onmessage = ({ data: fr }) => { if (fr && fr.to === yo && fr.from === 'host') c.entrada(fr); };
    return c;
  }
};

// ---------- Transporte PeerJS ----------
let cargaPeer = null;
function cargarPeerJS() {
  if (globalThis.Peer) return Promise.resolve(globalThis.Peer);
  if (!cargaPeer) cargaPeer = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/peerjs.min.js', import.meta.url).href;
    s.async = true;
    s.onload = () => globalThis.Peer ? res(globalThis.Peer) : rej(fallo('carga'));
    s.onerror = () => { cargaPeer = null; s.remove(); rej(fallo('carga')); };
    document.head.appendChild(s);
  });
  return cargaPeer;
}
function opcionesPeer() {
  const c = CONFIG.peer || {};
  // STUN de Google siempre. TURN: el de CONFIG.peer.iceServers; si no hay, el TURN gratuito de PeerJS.
  const porDefecto = (globalThis.peerjs && globalThis.peerjs.util && globalThis.peerjs.util.defaultConfig || {}).iceServers || [];
  const extra = c.iceServers || porDefecto.filter(s => String(s.urls).includes('turn:'));
  const o = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, ...extra] } };
  if (c.host) {
    const secure = c.secure !== false;
    Object.assign(o, { host: c.host, port: c.port || (secure ? 443 : 80), path: c.path || '/', secure, key: c.key || 'peerjs' });
  }
  return o;
}
function tipoError(t) {
  if (t === 'peer-unavailable') return 'sala-no-existe';
  if (t === 'unavailable-id') return 'ocupado';
  if (t === 'browser-incompatible') return 'navegador';
  if (['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected', 'ssl-unavailable'].includes(t)) return 'sin-servidor';
  return 'conexion';
}
function connPeer(dc, alCerrar) {
  return {
    id: dc.peer,
    send(m) { if (dc.open) dc.send(m); },
    onData(f) { dc.on('data', f); },
    onClose(f) { dc.on('close', f); dc.on('error', f); },
    close() { try { dc.close(); } catch (e) { /* ya cerrada */ } if (alCerrar) alCerrar(); }
  };
}
function peerNet(Peer) {
  return {
    listen(code, onConn, onError) {
      return new Promise((resolve, reject) => {
        const peer = new Peer(roomId(code), opcionesPeer());
        let abierto = false;
        const t = setTimeout(() => { if (!abierto) { peer.destroy(); reject(fallo('sin-servidor')); } }, ESPERA_MS);
        peer.on('open', () => { abierto = true; clearTimeout(t); resolve({ close: () => peer.destroy() }); });
        peer.on('error', e => {
          if (!abierto) { clearTimeout(t); peer.destroy(); reject(fallo(tipoError(e.type))); }
          else if (e.type !== 'peer-unavailable') onError(fallo(tipoError(e.type)));
        });
        // Si se cae el servidor de salas, la partida sigue (es P2P); reintentamos para nuevos ingresos.
        peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000));
        peer.on('connection', dc => dc.on('open', () => onConn(connPeer(dc))));
      });
    },
    connect(code, espera) {
      return new Promise((resolve, reject) => {
        const peer = new Peer(opcionesPeer());
        let listo = false;
        const falla = (c) => { if (listo) return; listo = true; clearTimeout(t); peer.destroy(); reject(fallo(c)); };
        const t = setTimeout(() => falla(peer.open ? 'sala-no-existe' : 'sin-servidor'), espera);
        peer.on('error', e => falla(tipoError(e.type)));
        peer.on('open', () => {
          // 'raw': enviamos texto JSON ya armado (una sola serialización por mensaje, sin capa binaria de PeerJS).
          const dc = peer.connect(roomId(code), { reliable: true, serialization: 'raw' });
          dc.on('open', () => { if (listo) return; listo = true; clearTimeout(t); resolve(connPeer(dc, () => peer.destroy())); });
        });
        // Si se cae el servidor de salas, el canal con el anfitrión sigue (es P2P); se reconecta al servidor
        // para que, si el canal se recupera, la sesión siga igual.
        peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000));
      });
    }
  };
}
async function transporte() { return netMode() === 'local' ? local : peerNet(await cargarPeerJS()); }

// ---------- Sesiones ----------
const abiertas = new Set();
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => abiertas.forEach(s => s.close()));

function sesion(base, ev, cerrar) {
  let cerrada = false;
  const s = Object.assign(base, {
    on: ev.on, off: ev.off,
    close() { if (cerrada) return; cerrada = true; abiertas.delete(s); cerrar(); }
  });
  Object.defineProperty(s, 'closed', { get: () => cerrada });
  abiertas.add(s);
  return s;
}
const ficha = (p) => ({ id: p.id, name: p.name, isHost: p.isHost });

export async function createRoom(opts = {}) {
  const nombre = limpiarNombre(opts.name || 'Jugador 1');
  const max = limiteJugadores(opts.max);
  const net = await transporte();
  const ev = emisor();
  const yo = { id: ID_ANFITRION, name: nombre, isHost: true };
  const conexiones = new Map();          // id -> invitado (incluye los que aún no saludan)
  const jugadores = new Map([[yo.id, yo]]); // los que ya están dentro, en orden de llegada
  let siguiente = 1, cerrando = false, bloqueada = false, cerrada = false;

  // Envía el mismo texto a todos los invitados dentro, menos 'excepto'.
  function difundir(txt, excepto) {
    for (const g of conexiones.values()) if (g.dentro && g !== excepto) g.enlace.putRaw(txt);
  }
  const hayOtros = (excepto) => jugadores.size > (excepto ? 2 : 1);

  function rechazar(conn, m) {
    try { conn.send(JSON.stringify(m)); } catch (e) { /* nada */ }
    setTimeout(() => conn.close(), 300);
  }

  function alConectar(conn) {
    if (cerrando) return conn.close();
    if (bloqueada) return rechazar(conn, { t: 'lock' });
    if (conexiones.size + 1 >= max) return rechazar(conn, { t: 'full', max });
    const g = { id: 'j' + (siguiente++), name: '', isHost: false, dentro: false, enlace: null, reloj: 0 };
    conexiones.set(g.id, g);
    g.enlace = enlace(conn, m => {
      if (m.t === 'd') {
        if (!g.dentro) return;
        const to = m.to;
        if (to == null) {
          ev.emit('message', m.d, g.id);
          if (hayOtros(g)) difundir(JSON.stringify({ t: 'd', f: g.id, d: m.d }), g);
        } else if (to === ID_ANFITRION) ev.emit('message', m.d, g.id);
        else {
          const x = conexiones.get(to);
          if (x && x.dentro && x !== g) x.enlace.putRaw(JSON.stringify({ t: 'd', f: g.id, d: m.d }));
        }
      } else if (m.t === 'h' && !g.dentro) {
        clearTimeout(g.reloj);
        if (bloqueada) { g.enlace.put({ t: 'lock' }); return setTimeout(() => g.enlace.fin(), 300); }
        g.dentro = true; g.name = limpiarNombre(m.name);
        g.enlace.put({ t: 'w', id: g.id, name: nombre, max, roster: Array.from(jugadores.values(), ficha) });
        difundir(JSON.stringify({ t: 'j', id: g.id, name: g.name }), g);
        jugadores.set(g.id, g);
        ev.emit('peer-join', { id: g.id, name: g.name });
      } else if (m.t === 'bye') g.enlace.fin();
    }, () => {
      clearTimeout(g.reloj);
      if (conexiones.get(g.id) === g) conexiones.delete(g.id);
      if (g.dentro) {
        jugadores.delete(g.id);
        if (!cerrando) {
          difundir(JSON.stringify({ t: 'l', id: g.id, name: g.name }));
          ev.emit('peer-leave', { id: g.id, name: g.name });
        }
      }
    });
    g.reloj = setTimeout(() => g.enlace.fin(), ESPERA_MS); // no saludó a tiempo
  }

  let sala = null, code = null;
  for (let i = 0; !sala; i++) {
    code = makeCode();
    try { sala = await net.listen(code, alConectar, e => ev.emit('error', e)); }
    catch (e) { if (e.code !== 'ocupado' || i >= REINTENTOS_CODIGO - 1) throw e; }
  }
  return sesion({
    code, isHost: true, myId: yo.id, max,
    get locked() { return bloqueada; },
    send(obj) { if (!cerrada && hayOtros()) difundir(JSON.stringify({ t: 'd', f: yo.id, d: obj })); },
    sendTo(id, obj) {
      const g = !cerrada && conexiones.get(id);
      if (g && g.dentro) g.enlace.putRaw(JSON.stringify({ t: 'd', f: yo.id, d: obj }));
    },
    players() { return Array.from(jugadores.values(), ficha); },
    /** true: rechaza nuevos ingresos ('La partida ya empezó.'); false: vuelve a aceptar. */
    setLocked(v) { bloqueada = !!v; return bloqueada; }
  }, ev, () => {
    cerrada = true; cerrando = true;
    for (const g of conexiones.values()) g.enlace.despedir();
    setTimeout(() => sala.close(), 200);
  });
}

export async function joinRoom(rawCode, opts = {}) {
  const code = normCode(rawCode);
  if (code.length < 4) throw fallo('sala-no-existe');
  const nombre = limpiarNombre(opts.name || 'Jugador 2');
  const espera = opts.timeoutMs || ESPERA_MS;
  const net = await transporte();
  const conn = await net.connect(code, espera);
  const ev = emisor();

  return new Promise((resolve, reject) => {
    const jugadores = new Map(); // todos, incluido yo, en orden de llegada
    let yo = null, anfitrion = null, listo = false, cerrando = false, reloj = null;
    const falla = (c, vars) => { if (listo) return; listo = true; clearTimeout(reloj); l.fin(); reject(fallo(c, vars)); };
    const l = enlace(conn, m => {
      switch (m.t) {
        case 'd':
          if (yo) ev.emit('message', m.d, m.f || ID_ANFITRION);
          break;
        case 'j':
          if (yo && m.id !== yo.id && !jugadores.has(m.id)) {
            const p = { id: String(m.id), name: limpiarNombre(m.name), isHost: false };
            jugadores.set(p.id, p);
            ev.emit('peer-join', { id: p.id, name: p.name });
          }
          break;
        case 'l': {
          const p = yo && m.id !== yo.id && jugadores.get(m.id);
          if (p && !p.isHost) { jugadores.delete(p.id); ev.emit('peer-leave', { id: p.id, name: p.name }); }
          break;
        }
        case 'w': {
          if (yo || listo) break;
          listo = true; clearTimeout(reloj);
          yo = { id: String(m.id || 'yo'), name: nombre, isHost: false };
          const lista = Array.isArray(m.roster) && m.roster.length ? m.roster : [{ id: ID_ANFITRION, name: m.name, isHost: true }];
          for (const r of lista) {
            const p = { id: String(r.id), name: limpiarNombre(r.name), isHost: !!r.isHost || r.id === ID_ANFITRION };
            if (p.isHost) anfitrion = p;
            jugadores.set(p.id, p);
          }
          if (!anfitrion) { anfitrion = { id: ID_ANFITRION, name: limpiarNombre(m.name), isHost: true }; jugadores.set(anfitrion.id, anfitrion); }
          const otros = Array.from(jugadores.values());
          jugadores.set(yo.id, yo);
          resolve(sesion({
            code, isHost: false, myId: yo.id, max: Number(m.max) || MAX_JUGADORES, locked: false,
            send(obj) { if (yo) l.put({ t: 'd', d: obj }); },
            sendTo(id, obj) {
              if (!yo || id === yo.id) return;
              l.put(id === ID_ANFITRION ? { t: 'd', to: ID_ANFITRION, d: obj } : { t: 'd', to: id, d: obj });
            },
            players() { return Array.from(jugadores.values(), ficha); },
            setLocked() { return false; } // solo el anfitrión decide
          }, ev, () => { cerrando = true; l.despedir(); }));
          for (const p of otros) ev.emit('peer-join', { id: p.id, name: p.name });
          break;
        }
        case 'full': falla('sala-llena', { n: Number(m.max) || MAX_JUGADORES }); break;
        case 'lock': falla('partida-empezada'); break;
        case 'bye': l.fin(); break;
      }
    }, () => {
      if (!listo) return falla('sala-no-existe');
      if (!anfitrion) return;
      const h = anfitrion; anfitrion = null;
      const quedaban = Array.from(jugadores.values()).filter(p => p !== yo && p !== h);
      jugadores.clear(); if (yo) jugadores.set(yo.id, yo);
      if (cerrando) return;
      // Sin anfitrión no hay sala: salen todos. 'host-left' va al final para que el juego cierre la partida.
      for (const p of quedaban) ev.emit('peer-leave', { id: p.id, name: p.name });
      ev.emit('peer-leave', { id: h.id, name: h.name });
      ev.emit('host-left', { id: h.id, name: h.name });
    }, {
      alCallar: (ms) => { if (yo && !cerrando) ev.emit('host-silent', { ms }); },
      alVolver: () => { if (yo && !cerrando) ev.emit('host-back', {}); },
    });
    reloj = setTimeout(() => falla('sala-no-existe'), espera);
    l.put({ t: 'h', name: nombre });
  });
}
