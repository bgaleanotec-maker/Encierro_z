// Red para salas de hasta 8 jugadores (anfitrión + 7), topología en estrella: cada invitado se conecta
// solo al anfitrión y el anfitrión reenvía. Interfaz estable (el juego depende de ella):
//   roomFromUrl(), inviteLink(code), whatsappUrl(code, playerName, text?),
//   createRoom({name, max}) -> Promise<Session>, joinRoom(code, {name}) -> Promise<Session>
//   Session { code, isHost, myId, max, send(obj), sendTo(id, obj), players(), on(evento, fn), off(evento, fn),
//             setLocked(bool), guardarPuesto(ms) (solo anfitrión), llave, volvio (solo invitados), close() }
//   joinRoom(code, {name, vuelta: llave}): vuelve a su puesto después de recargar la página (ver guardarPuesto)
//   Eventos: 'peer-back' {id,name} (solo anfitrión: volvió después de recargar; hay que contarle cómo va la partida)
//   'peer-join' {id,name} | 'peer-leave' {id,name} | 'message' (obj, fromId) | 'error' Error{code}
//            'host-left' {id,name} (solo invitados: el anfitrión se fue, la partida termina)
//            'host-silent' {ms} (solo invitados: el anfitrión lleva AVISO_MS sin dar señales; p. ej. su celular
//                               se congeló con una llamada, o se cortó el canal y se está reconectando)
//            'host-back' {} (volvió o se reconectó antes de SILENCIO_MS)
// Si el canal se corta (p. ej. el celular pasa de wifi a datos) el invitado vuelve solo a la misma sala, con su
// mismo id, y se reenvía lo que se perdió: el juego no se entera. Ver "Reconexión" más abajo.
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
/**
 * Versión del protocolo de la sala (mensajes de red y de juego). La web se actualiza sola y la app no, así que en
 * una misma sala puede haber versiones distintas. SÚBELO SOLO cuando un cambio impida jugar con la versión
 * anterior: con números distintos no se entra y se dice quién debe actualizar. Sin número = 1.
 */
export const PROTOCOLO = 1;
// Tiempos (ms). Las pruebas los acortan con _tiempos.
const T = {
  silencio: SILENCIO_MS, aviso: AVISO_MS, latido: LATIDO_MS, paso: 1000,
  reintento: 6000, // sin noticias del anfitrión: además de esperar, se abre un canal nuevo
  gracia: 9000,    // canal cortado sin despedida: cuánto se espera a que vuelva (y nunca más de 'silencio' en total)
  intento: 7000,   // máximo por intento de reconexión
  pausa: 700,      // entre intentos
};
export const _tiempos = T;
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
  'carga': 'No se pudo cargar el módulo de red. Revisa tu internet.',
  'version-vieja': 'Tu versión y la de la sala son distintas. Actualiza la app o recarga la página.',
  'version-sala': 'Tu versión y la de la sala son distintas. Pídele a quien te invitó que actualice la app.',
  'version-anfitrion': 'Un amigo no pudo entrar porque tu versión es anterior a la suya. Actualiza la app.',
  'version-invitado': 'Un amigo no pudo entrar porque su versión es anterior. Pídele que actualice o recargue la página.',
  'cancelado': 'Saliste antes de entrar a la sala.'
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
/** El duelo que espera (modos/reto-codigo.js): lo que trae #reto=… (o ?reto=…) en la dirección, o ''. */
export function retoDeLaUrl(loc = globalThis.location) {
  try {
    const m = /[#&]reto=([A-Za-z0-9_-]+)/.exec(loc.hash || '') || /[?&]reto=([A-Za-z0-9_-]+)/.exec(loc.search || '');
    return m ? m[1] : '';
  } catch (e) { return ''; }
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
// El código es la llave de la sala. 8 caracteres al azar (32^8, un billón): no se da con uno probando. Se entra por enlace
// o QR, nadie lo escribe a mano. No pasar de 8: la app ya instalada no abre códigos más largos (SistemaPlugin.salaDe).
export const LARGO_CODIGO = 8;
function makeCode() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32: cada byte cae parejo en las 32
  return Array.from(alAzar(LARGO_CODIGO), (x) => a[x & 31]).join('');
}
/** n bytes al azar. Todo navegador donde corre el juego trae crypto; el respaldo es por no romper nada. */
function alAzar(n) {
  const b = new Uint8Array(n);
  if (globalThis.crypto && crypto.getRandomValues) crypto.getRandomValues(b);
  else for (let i = 0; i < n; i++) b[i] = Math.floor(Math.random() * 256);
  return b;
}
const PREFIJO = String(CONFIG.appId || 'survivor').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'survivor';
const roomId = (code) => `${PREFIJO}-${code}`;
// El nombre lo escribe otra persona y puede venir de una app modificada: sin caracteres invisibles, de control ni de los
// que voltean el texto (servirían para hacerse pasar por otro), y corto.
const limpiarNombre = (n) => (typeof n === 'string' ? Array.from(n.slice(0, 200).normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\p{M}{3,}/gu, '').replace(/\s+/g, ' ').trim()).slice(0, 24).join('').trim() : '') || 'Compañero';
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
//   invitado -> anfitrión: {t:'h',name,v,tk} saludo (v = PROTOCOLO, tk = llave secreta para volver)
//                          {t:'h',v,tk,re:1,n} volver a la sala tras un corte (n = último mensaje recibido)
//                          {t:'h',v,tk,re:2,name} volver tras recargar la página (no recuerda nada: empieza a contar de cero)
//                          {t:'d',d,to?} dato (sin to = a todos)
//   anfitrión -> invitado: {t:'w',id,name,max,roster,v,r:1} bienvenida (r = se puede volver tras un corte)
//                          {t:'w',re:1,n,s} de vuelta (n = último recibido, s = número del primero que se reenvía)
//                          {t:'j',id,name} entró · {t:'l',id,name} salió
//                          {t:'pu',ms} mientras dure la partida, tu puesto se guarda 'ms' (también en la bienvenida: pu)
//                          {t:'d',f,d} dato de f · {t:'full',max} · {t:'lock'} · {t:'ver',v} otra versión
//                          {t:'bye',v:1} se cerró la página: puede ser una recarga
//   ambos: {t:'p'} latido · {t:'a',n} recibí hasta el n · {t:'x',k} k mensajes sin interés · {t:'bye'} despedida
const LATIDO = '{"t":"p"}';
const MAX_ATASCO = 1500; // bytes: poco más de un segundo de posiciones
// Posiciones y estados: cada uno reemplaza al anterior. Con el canal atascado se saltan (sin numerarlos): si se encolan,
// al volver la señal el rival me ve donde estaba hace varios segundos y todo lo demás llega detrás.
const REEMPLAZABLE = /"d":\{"t":"(ps|state)"/;
const MAX_TEXTO = 16384; // ningún mensaje del juego pasa de ~2 KB
// op (opcional): { silencio, aviso, paso (ms), alCallar(ms), alVolver(), alPaso(ms) } — alCallar cuando el otro
// lleva 'aviso' ms sin mandar nada; alVolver cuando vuelve a llegar algo antes de 'silencio'; alPaso cada 'paso'.
// onFin(causa): 'silencio' | 'corte' (se cerró el canal) | 'orden' (fin() o despedida).
function enlace(conn, onMsg, onFin, op) {
  const o = op || {};
  const silencio = o.silencio || T.silencio, aviso = o.aviso || T.aviso;
  let ultimo = Date.now(), enviado = 0, vivo = true, callado = false;
  const reloj = setInterval(() => {
    const sin = Date.now() - ultimo;
    if (sin > silencio) return cerrar('silencio');
    if (!callado && sin >= aviso) { callado = true; if (o.alCallar) { try { o.alCallar(sin); } catch (e) { console.error(e); } } }
    if (Date.now() - enviado >= T.latido) putRaw(LATIDO);
    if (o.alPaso && vivo) o.alPaso(sin);
  }, o.paso || T.paso);
  conn.onData(x => {
    if (!vivo) return;
    ultimo = Date.now();
    if (callado) { callado = false; if (o.alVolver) { try { o.alVolver(); } catch (e) { console.error(e); } } }
    // Solo texto y de tamaño razonable: lo demás no lo manda el juego.
    if (typeof x !== 'string' || x === LATIDO || x.length > MAX_TEXTO) return;
    let m;
    try { m = JSON.parse(x); } catch (e) { return; }
    if (m && typeof m === 'object' && m.t !== 'p') onMsg(m);
  });
  conn.onClose(() => cerrar('corte'));
  function putRaw(s) { if (!vivo) return; enviado = Date.now(); try { conn.send(s); } catch (e) { /* se detecta por silencio */ } }
  function soltar() { if (!vivo) return false; vivo = false; clearInterval(reloj); conn.close(); return true; }
  function cerrar(causa) { if (soltar()) onFin(causa); }
  return {
    putRaw, put: (m) => putRaw(JSON.stringify(m)), fin: () => cerrar('orden'),
    soltar, // cierra sin avisar (lo reemplaza otro canal)
    ultimo: () => ultimo,
    /** ¿Quedan datos sin salir del celular? (señal floja): lo que caduca es mejor no encolarlo. */
    atascado: () => !!(conn.pendiente && conn.pendiente() > MAX_ATASCO),
    despedir(recarga) { putRaw(recarga ? '{"t":"bye","v":1}' : '{"t":"bye"}'); setTimeout(() => cerrar('orden'), 150); }
  };
}
/** Solo para pruebas (tests/juego/v2-invitado.mjs). */
export const _enlace = enlace;

// ---------- Reconexión: lo que se perdió en un corte se reenvía ----------
// Cada lado numera (sin mandar el número: el canal es ordenado) los mensajes 'd', 'j', 'l' y 'x', guarda los que el
// otro aún no confirma ({t:'a',n} cada ~2 s) y, al volver por un canal nuevo, reenvía desde donde quedó.
const MAX_SIN_CONFIRMAR = 4000; // ~20 s de una sala de 8 llena; si se pasa, ya no se puede volver
// Posiciones, estados, impactos y avisos: viejos no sirven (y volver no debe costar la vida por tiros de hace 10 s).
const EFIMERO = /"d":\{"t":"(ps|state|hit|hr|gr|ping|zona)"/;
function registro() {
  let buf = [], base = 1;            // buf[0] es el mensaje número 'base'
  let recibido = 0, proximo = 1, confirmado = 0, pasos = 0;
  return {
    activo: false,
    get recibido() { return recibido; },
    guardar(txt) {
      if (!this.activo) return;
      buf.push(txt);
      if (buf.length > MAX_SIN_CONFIRMAR) { const k = MAX_SIN_CONFIRMAR >> 2; buf.splice(0, k); base += k; }
    },
    /** El otro confirma que tiene hasta el n. */
    acusar(n) {
      if (!Number.isInteger(n)) return;
      const k = Math.min(buf.length, n - base + 1);
      if (k > 0) { buf.splice(0, k); base += k; }
    },
    /** Llegó un mensaje numerado: ¿es nuevo? (tras volver, los primeros pueden repetirse) */
    llego(k) {
      const n = proximo + (k || 1) - 1;
      proximo = n + 1;
      if (n <= recibido) return false;
      recibido = n;
      return true;
    },
    /** El otro empezará a reenviar desde el número s. */
    desde(s) { if (Number.isInteger(s) && s >= 1) proximo = s; },
    /** Textos que faltan después del n, o null si ya no se tienen todos. Lo efímero se resume en {t:'x',k}. */
    faltantes(n) {
      if (!Number.isInteger(n) || n < base - 1 || n > base + buf.length - 1) return null;
      const r = []; let x = 0;
      const cerrarX = () => { if (x) { r.push(JSON.stringify({ t: 'x', k: x })); x = 0; } };
      for (let i = n - base + 1; i < buf.length; i++) {
        if (EFIMERO.test(buf[i])) x++; else { cerrarX(); r.push(buf[i]); }
      }
      cerrarX();
      return r;
    },
    /** Cada paso del reloj del enlace: confirma lo recibido cada dos pasos, si hay algo nuevo. */
    confirmar(e) {
      if (!this.activo || ++pasos % 2 || confirmado === recibido) return;
      confirmado = recibido; e.put({ t: 'a', n: recibido });
    },
  };
}
export const _registro = registro;
/** Llave secreta para volver a la sala: solo la conocen este celular y el anfitrión. */
function llave() {
  return Array.from(alAzar(16), x => x.toString(16).padStart(2, '0')).join('');
}
const llaveValida = (k) => typeof k === 'string' && /^[0-9a-f]{32}$/.test(k);
const versionDe = (m) => (m.v === undefined ? 1 : m.v | 0);

// ---------- Límite de mensajes por invitado (anfitrión) ----------
// Un jugador normal manda menos de 40 por segundo. Uno modificado podría inundar la sala: el anfitrión reenvía todo
// a los demás. Lo que pasa del límite no se reparte y, si insiste, sale de la sala.
const MSG_POR_S = 120, MSG_RAFAGA = 400, MSG_EXPULSA = 2000;
function limitador() {
  let fichas = MSG_RAFAGA, t = Date.now(), malos = 0;
  return () => { // '' pasa · 'sobra' se descarta · 'fuera' se expulsa
    const a = Date.now();
    if (a > t) { fichas = Math.min(MSG_RAFAGA, fichas + (a - t) * MSG_POR_S / 1000); t = a; }
    if (fichas >= 1) { fichas--; if (malos > 0) malos -= 0.05; return ''; }
    return ++malos > MSG_EXPULSA ? 'fuera' : 'sobra';
  };
}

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
    pendiente() { const c = dc.dataChannel; return ((c && c.bufferedAmount) || 0) + (dc.bufferSize ? dc.bufferSize * 120 : 0); }, // bufferSize: mensajes que PeerJS retiene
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
        let abierto = false, avisar = true; // un aviso por caída del servidor, no uno por reintento
        const t = setTimeout(() => { if (!abierto) { peer.destroy(); reject(fallo('sin-servidor')); } }, ESPERA_MS);
        peer.on('open', () => { abierto = true; avisar = true; clearTimeout(t); resolve({ close: () => peer.destroy() }); });
        peer.on('error', e => {
          if (!abierto) { clearTimeout(t); peer.destroy(); reject(fallo(tipoError(e.type))); }
          else if (e.type !== 'peer-unavailable' && avisar) { avisar = false; onError(fallo(tipoError(e.type))); }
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
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => abiertas.forEach(s => s.close(true)));

function sesion(base, ev, cerrar) {
  let cerrada = false;
  const s = Object.assign(base, {
    on: ev.on, off: ev.off,
    /** recarga: se cierra la página, no es que haya querido salir (el anfitrión puede guardarle el puesto). */
    close(recarga) { if (cerrada) return; cerrada = true; abiertas.delete(s); cerrar(recarga === true); }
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
  const conexiones = new Map();             // id -> invitado que ya saludó (también si está reconectándose)
  const jugadores = new Map([[yo.id, yo]]); // los que están dentro, en orden de llegada
  const enPuerta = new Set();               // enlaces abiertos que aún no saludan
  const MAX_REGRESOS = 4; // recargas por partida con el puesto guardado
  let puesto = 0; // ms que se guarda el puesto de quien cierra o recarga la página (0 = no se guarda)
  let siguiente = 1, cerrando = false, bloqueada = false, cerrada = false, avisoVersion = 0;

  function mandar(g, txt) {
    if (g.enlace && REEMPLAZABLE.test(txt) && g.enlace.atascado()) return;
    g.reg.guardar(txt); if (g.enlace) g.enlace.putRaw(txt);
  }
  // Envía el mismo texto a todos los invitados dentro, menos 'excepto'.
  function difundir(txt, excepto) {
    for (const g of conexiones.values()) if (g !== excepto) mandar(g, txt);
  }
  const hayOtros = (excepto) => jugadores.size > (excepto ? 2 : 1);

  function sacar(g) {
    clearTimeout(g.reloj);
    if (conexiones.get(g.id) !== g) return;
    conexiones.delete(g.id); jugadores.delete(g.id);
    if (g.enlace) { const e = g.enlace; g.enlace = null; e.soltar(); }
    if (cerrando) return;
    difundir(JSON.stringify({ t: 'l', id: g.id, name: g.name }));
    ev.emit('peer-leave', { id: g.id, name: g.name });
  }
  // Se cortó el canal sin despedida: si el invitado sabe volver, se le guarda el puesto unos segundos.
  function perder(g, causa, ultimo) {
    g.enlace = null;
    const guarda = g.pu ? puesto : 0; // una versión anterior no sabe volver después de recargar: la gracia de siempre
    if (!(causa === 'corte' || (causa === 'silencio' && guarda)) || !g.reg.activo || cerrando) return sacar(g);
    const lleva = Date.now() - ultimo; // el plazo se cuenta desde la última señal: el invitado cuenta el mismo
    const queda = guarda ? guarda - lleva : Math.min(T.gracia, T.silencio - lleva);
    if (queda <= 0) return sacar(g);
    clearTimeout(g.reloj);
    g.reloj = setTimeout(() => sacar(g), queda);
  }

  function repartir(g, m) {
    const to = m.to;
    if (to == null) {
      ev.emit('message', m.d, g.id);
      if (hayOtros(g)) difundir(JSON.stringify({ t: 'd', f: g.id, d: m.d }), g);
    } else if (to === ID_ANFITRION) ev.emit('message', m.d, g.id);
    else {
      const x = conexiones.get(to);
      if (x && x !== g) mandar(x, JSON.stringify({ t: 'd', f: g.id, d: m.d }));
    }
  }

  function alConectar(conn) {
    // El puesto se decide al saludar (puede ser alguien que vuelve): aquí solo se limita a quien no dice nada.
    if (cerrando || enPuerta.size >= 16) return conn.close();
    let g = null, reloj = 0;
    const pasa = limitador();
    const e = enlace(conn, m => {
      if (m.t === 'bye') {
        if (m.v === 1 && puesto && g && g.pu && g.regresos < MAX_REGRESOS && g.enlace === e && g.reg.activo) { perder(g, 'corte', Date.now()); e.soltar(); return; }
        return e.fin();
      }
      if (!g) { if (m.t === 'h') saludo(m); return; }
      const v = pasa();
      if (v === 'fuera') return e.fin();
      if (m.t === 'a') return g.reg.acusar(m.n);
      if (m.t !== 'd' && m.t !== 'x') return;
      if (!g.reg.llego(m.t === 'x' ? Math.max(1, Math.min(MAX_SIN_CONFIRMAR, m.k | 0)) : 1)) return;
      if (m.t === 'd' && !v) repartir(g, m);
    }, causa => {
      clearTimeout(reloj); enPuerta.delete(e);
      if (g && g.enlace === e) perder(g, causa, e.ultimo());
    }, { alPaso() { if (g) g.reg.confirmar(e); } });
    enPuerta.add(e);
    reloj = setTimeout(() => e.fin(), ESPERA_MS); // no saludó a tiempo

    function rechazar(m) { g = null; clearTimeout(reloj); e.put(m); setTimeout(() => e.fin(), 300); }
    function saludo(m) {
      clearTimeout(reloj);
      const v = versionDe(m);
      if (v !== PROTOCOLO) {
        rechazar({ t: 'ver', v: PROTOCOLO });
        if (Date.now() - avisoVersion < 10000) return;
        avisoVersion = Date.now();
        return ev.emit('error', fallo(v > PROTOCOLO ? 'version-anfitrion' : 'version-invitado'));
      }
      const tk = llaveValida(m.tk) ? m.tk : '';
      if (m.re === 2) { // recargó la página: mismo puesto, pero no recuerda nada
        let x = null;
        if (tk) for (const c of conexiones.values()) if (c.tk === tk) x = c;
        if (x && !(+m.i > x.saludo)) return rechazar({ t: 'lock' }); // saludo atrasado de un intento que ya se abandonó
        if (x) {
          x.saludo = +m.i;
          const viejo = x.enlace;
          clearTimeout(x.reloj);
          g = x; x.enlace = e; enPuerta.delete(e);
          if (viejo) viejo.soltar();
          x.reg = registro(); x.reg.activo = true;
          x.epoca++; x.regresos++; // si la página vieja sigue viva en otra pestaña, ya no puede quitarle el puesto
          e.put({ t: 'w', id: x.id, name: nombre, max, roster: Array.from(jugadores.values(), ficha).filter((p) => p.id !== x.id), v: PROTOCOLO, r: 1, vu: 1, ep: x.epoca, pu: puesto });
          ev.emit('peer-back', { id: x.id, name: x.name });
          return;
        } // ya se le había dado por ido: entra como cualquiera, si la sala está abierta
      } else if (m.re) { // vuelve después de un corte: mismo id, aunque la partida ya haya empezado
        let x = null;
        if (tk) for (const c of conexiones.values()) if (c.tk === tk && c.epoca === (m.ep | 0)) x = c;
        const faltan = x && x.reg.faltantes(m.n);
        if (!faltan) return rechazar({ t: 'lock' });
        const viejo = x.enlace;
        clearTimeout(x.reloj);
        g = x; x.enlace = e; enPuerta.delete(e);
        if (viejo) viejo.soltar();
        x.reg.desde(x.reg.recibido + 1);
        e.put({ t: 'w', re: 1, n: x.reg.recibido, s: m.n + 1 });
        for (const txt of faltan) e.putRaw(txt);
        return;
      }
      if (bloqueada) return rechazar({ t: 'lock' });
      if (jugadores.size >= max) { // si alguien se cortó en la sala de espera, su puesto es para quien llega
        for (const c of conexiones.values()) if (!c.enlace) { sacar(c); break; }
        if (jugadores.size >= max) return rechazar({ t: 'full', max });
      }
      g = { id: 'j' + (siguiente++), name: limpiarNombre(m.name), isHost: false, enlace: e, reloj: 0, tk, reg: registro(), pu: !!m.pu, epoca: 0, regresos: 0, saludo: 0 };
      enPuerta.delete(e);
      g.reg.activo = !!tk;
      e.put({ t: 'w', id: g.id, name: nombre, max, roster: Array.from(jugadores.values(), ficha), v: PROTOCOLO, r: tk ? 1 : 0, pu: puesto });
      difundir(JSON.stringify({ t: 'j', id: g.id, name: g.name }), g);
      conexiones.set(g.id, g); jugadores.set(g.id, g);
      ev.emit('peer-join', { id: g.id, name: g.name });
    }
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
      if (g) mandar(g, JSON.stringify({ t: 'd', f: yo.id, d: obj }));
    },
    players() { return Array.from(jugadores.values(), ficha); },
    /** true: rechaza nuevos ingresos ('La partida ya empezó.'); false: vuelve a aceptar. */
    setLocked(v) { bloqueada = !!v; return bloqueada; },
    /** Cuánto se espera a quien cierra o recarga la página, o se le corta el canal. 0: sale de una vez (recarga) o a los 9 s (corte). */
    guardarPuesto(ms) {
      puesto = Math.max(0, ms | 0);
      const txt = JSON.stringify({ t: 'pu', ms: puesto });
      for (const g of conexiones.values()) { g.regresos = 0; if (g.enlace) g.enlace.putRaw(txt); }
    }
  }, ev, () => {
    cerrada = true; cerrando = true;
    for (const g of conexiones.values()) { clearTimeout(g.reloj); if (g.enlace) g.enlace.despedir(); }
    for (const e of [...enPuerta]) e.fin();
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
  const vuelta = llaveValida(opts.vuelta), tk = vuelta ? opts.vuelta : llave(), reg = registro();

  return new Promise((resolve, reject) => {
    const jugadores = new Map(); // todos, incluido yo, en orden de llegada
    let yo = null, anfitrion = null, listo = false, cerrando = false, reloj = null;
    let l = null;                 // canal en uso (null = cortado, buscando otro)
    let silencio = false;         // ya se avisó 'host-silent'
    let volviendo = false, limite = 0, relojLimite = 0;
    let puesto = 0, epoca = 0;    // cuánto me guarda el puesto el anfitrión; cuántas veces he recargado
    const falla = (c, vars) => { if (listo) return; listo = true; clearTimeout(reloj); l.soltar(); reject(fallo(c, vars)); };

    const callar = (ms) => { if (yo && !cerrando && !silencio && anfitrion) { silencio = true; ev.emit('host-silent', { ms }); } };
    const volver = () => { if (yo && !cerrando && silencio) { silencio = false; ev.emit('host-back', {}); } };
    const mandar = (txt) => { if (l && REEMPLAZABLE.test(txt) && l.atascado()) return; reg.guardar(txt); if (l) l.putRaw(txt); };

    // Sin anfitrión no hay sala: salen todos. 'host-left' va al final para que el juego cierre la partida.
    function terminar() {
      clearTimeout(relojLimite); volviendo = false;
      if (!anfitrion) return;
      const h = anfitrion; anfitrion = null;
      if (l) { const x = l; l = null; x.soltar(); }
      const quedaban = Array.from(jugadores.values()).filter(p => p !== yo && p !== h);
      jugadores.clear(); if (yo) jugadores.set(yo.id, yo);
      if (cerrando) return;
      for (const p of quedaban) ev.emit('peer-leave', { id: p.id, name: p.name });
      ev.emit('peer-leave', { id: h.id, name: h.name });
      ev.emit('host-left', { id: h.id, name: h.name });
    }

    function abrirCanal(c) {
      const e = enlace(c, m => alMensaje(m, e), causa => {
        if (!listo) return falla('sala-no-existe');
        if (e !== l) return;
        l = null;
        if (!(causa === 'corte' || (causa === 'silencio' && puesto)) || !reg.activo || cerrando) return terminar();
        // Canal cortado sin despedida: se busca otro, con un límite.
        limite = puesto ? e.ultimo() + puesto : Math.min(Date.now() + T.gracia, e.ultimo() + T.silencio);
        if (limite <= Date.now()) return terminar();
        callar(Date.now() - e.ultimo());
        clearTimeout(relojLimite);
        relojLimite = setTimeout(terminar, limite - Date.now());
        recuperar();
      }, {
        alCallar: (ms) => { if (e === l) callar(ms); },
        alVolver: () => { if (e === l) volver(); },
        alPaso: (sin) => {
          if (e !== l) return;
          reg.confirmar(e);
          if (sin >= T.reintento) recuperar(); // el canal viejo puede volver: se intentan los dos caminos
        },
      });
      return e;
    }

    async function recuperar() {
      if (volviendo || !reg.activo || cerrando || !anfitrion) return;
      volviendo = true;
      const hace = () => volviendo && !cerrando && anfitrion && (!l || Date.now() - l.ultimo() >= T.aviso);
      while (hace()) {
        let c = null;
        try { c = await net.connect(code, T.intento); } catch (e) { c = null; }
        if (!c) { await new Promise(r => setTimeout(r, T.pausa)); continue; }
        if (!hace()) { c.close(); break; }
        const res = await probar(c);
        if (res === 'si') break;
        if (res === 'no') { terminar(); break; } // el anfitrión ya nos sacó
        await new Promise(r => setTimeout(r, T.pausa));
      }
      volviendo = false;
    }
    // Saluda por el canal nuevo. 'si' = ya es el canal en uso; 'no' = la sala no nos recibe; '' = no contestó.
    function probar(c) {
      return new Promise(res => {
        let hecho = false;
        const fin = (r) => { if (hecho) return; hecho = true; clearTimeout(t); if (r !== 'si') nuevo.soltar(); res(r); };
        const t = setTimeout(() => fin(''), T.intento);
        const nuevo = abrirCanal(c);
        candidato = { e: nuevo, fin };
        c.onClose(() => fin(''));
        nuevo.put({ t: 'h', re: 1, v: PROTOCOLO, tk, n: reg.recibido, ep: epoca });
      });
    }
    let candidato = null;
    function deVuelta(m, e) {
      const faltan = reg.faltantes(m.n);
      const x = candidato; candidato = null;
      if (!faltan || cerrando || !anfitrion) { x.fin('no'); return; }
      const viejo = l;
      l = e;
      if (viejo) viejo.soltar();
      clearTimeout(relojLimite);
      reg.desde(m.s);
      for (const txt of faltan) e.putRaw(txt);
      x.fin('si');
      volver();
    }

    function alMensaje(m, e) {
      if (candidato && candidato.e === e) {
        if (m.t === 'w' && m.re) deVuelta(m, e);
        else if (m.t === 'lock' || m.t === 'full' || m.t === 'ver' || m.t === 'bye') { const x = candidato; candidato = null; x.fin('no'); }
        return;
      }
      if (e !== l) return;
      switch (m.t) {
        case 'a': reg.acusar(m.n); return;
        case 'pu': puesto = Math.max(0, Math.min(60000, m.ms | 0)); return;
        case 'x': if (yo) reg.llego(Math.max(1, Math.min(MAX_SIN_CONFIRMAR, m.k | 0))); return;
        case 'd':
          if (yo && reg.llego()) ev.emit('message', m.d, m.f || ID_ANFITRION);
          break;
        case 'j':
          if (yo && reg.llego() && m.id !== yo.id && !jugadores.has(m.id)) {
            const p = { id: String(m.id), name: limpiarNombre(m.name), isHost: false };
            jugadores.set(p.id, p);
            ev.emit('peer-join', { id: p.id, name: p.name });
          }
          break;
        case 'l': {
          if (!yo || !reg.llego()) break;
          const p = m.id !== yo.id && jugadores.get(m.id);
          if (p && !p.isHost) { jugadores.delete(p.id); ev.emit('peer-leave', { id: p.id, name: p.name }); }
          break;
        }
        case 'w': {
          if (yo || listo) break;
          const v = versionDe(m);
          if (v !== PROTOCOLO) { falla(v > PROTOCOLO ? 'version-vieja' : 'version-sala'); break; }
          listo = true; clearTimeout(reloj);
          puesto = Math.max(0, Math.min(60000, m.pu | 0)); epoca = m.ep | 0;
          reg.activo = !!m.r; // un anfitrión de una versión anterior no sabe recibir a quien vuelve
          yo = { id: String(m.id || 'yo'), name: nombre, isHost: false };
          const lista = Array.isArray(m.roster) && m.roster.length ? m.roster : [{ id: ID_ANFITRION, name: m.name, isHost: true }];
          for (const r of lista) {
            if (!r || typeof r !== 'object') continue;
            const p = { id: String(r.id), name: limpiarNombre(r.name), isHost: !!r.isHost || r.id === ID_ANFITRION };
            if (p.isHost) anfitrion = p;
            jugadores.set(p.id, p);
          }
          if (!anfitrion) { anfitrion = { id: ID_ANFITRION, name: limpiarNombre(m.name), isHost: true }; jugadores.set(anfitrion.id, anfitrion); }
          const otros = Array.from(jugadores.values());
          jugadores.set(yo.id, yo);
          resolve(sesion({
            code, isHost: false, myId: yo.id, max: limiteJugadores(m.max), locked: false,
            send(obj) { if (anfitrion) mandar(JSON.stringify({ t: 'd', d: obj })); },
            sendTo(id, obj) { if (anfitrion && id !== yo.id) mandar(JSON.stringify({ t: 'd', to: id, d: obj })); },
            players() { return Array.from(jugadores.values(), ficha); },
            setLocked() { return false; }, // solo el anfitrión decide
            llave: m.r ? tk : '', volvio: !!m.vu
          }, ev, (recarga) => {
            cerrando = true; clearTimeout(relojLimite);
            if (candidato) { const x = candidato; candidato = null; x.fin(''); }
            if (l) l.despedir(recarga);
          }));
          for (const p of otros) ev.emit('peer-join', { id: p.id, name: p.name });
          break;
        }
        case 'full': falla('sala-llena', { n: Number(m.max) || MAX_JUGADORES }); break;
        case 'lock': falla('partida-empezada'); break;
        case 'ver': falla(versionDe(m) > PROTOCOLO ? 'version-vieja' : 'version-sala'); break;
        case 'bye': if (listo) terminar(); else falla('sala-no-existe'); break;
      }
    }

    l = abrirCanal(conn);
    reloj = setTimeout(() => falla('sala-no-existe'), espera);
    l.put(vuelta ? { t: 'h', name: nombre, v: PROTOCOLO, tk, pu: 1, re: 2, i: Date.now() } : { t: 'h', name: nombre, v: PROTOCOLO, tk, pu: 1 });
  });
}
