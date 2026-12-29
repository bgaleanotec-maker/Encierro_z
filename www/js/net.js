// Red para salas de hasta 8 jugadores (anfitrión + 7), topología en estrella: cada invitado se conecta
// solo al anfitrión y el anfitrión reenvía. Interfaz estable (el juego depende de ella):
//   roomFromUrl(), inviteLink(code), whatsappUrl(code, playerName, text?),
//   createRoom({name, max, code?}) -> Promise<Session>, joinRoom(code, {name}) -> Promise<Session>
//   Session { code, isHost, myId, max, send(obj), sendTo(id, obj), players(), on(evento, fn), off(evento, fn),
//             setLocked(bool), guardarPuesto(ms) (solo anfitrión), llave, volvio (solo invitados), close() }
//   joinRoom(code, {insistir: ms, alEstado(estado), sigue()}): sigue buscando la sala ese tiempo (el anfitrión puede estar
//   en WhatsApp mandando el enlace) y va contando en qué va: 'buscando' | 'ausente' | 'uniendo' | 'sin-servidor' | 'sin-ruta'
//   joinRoom(code, {name, vuelta: llave}): vuelve a su puesto después de recargar la página (ver guardarPuesto)
//   Eventos: 'peer-back' {id,name} (solo anfitrión: volvió después de recargar; hay que contarle cómo va la partida)
//   'peer-join' {id,name} | 'peer-leave' {id,name} | 'message' (obj, fromId) | 'error' Error{code}
//            'host-left' {id,name} (solo invitados: el anfitrión se fue, la partida termina)
//            'host-silent' {ms} (solo invitados: el anfitrión lleva AVISO_MS sin dar señales; p. ej. su celular
//                               se congeló con una llamada, o se cortó el canal y se está reconectando)
//            'red' {ok} (solo anfitrión: ¿pueden encontrar esta sala los que lleguen ahora?)
//            'host-back' {} (volvió o se reconectó antes de SILENCIO_MS)
// Si el canal se corta (p. ej. el celular pasa de wifi a datos) el invitado vuelve solo a la misma sala, con su
// mismo id, y se reenvía lo que se perdió: el juego no se entera. Ver "Reconexión" más abajo.
//
// Transporte real: PeerJS (WebRTC). Con ?net=local en la URL se usa BroadcastChannel (pestañas del mismo
// navegador) para pruebas sin internet. Detalles en docs/multijugador.md.
import { CONFIG } from './config.js';

const ESPERA_MS = 10000;   // máximo para abrir/encontrar una sala
const UNIR_MS = 15000;     // el anfitrión ya contestó: cuánto se le da a los dos celulares para encontrarse (Chrome se rinde a los ~15 s)
/** Cuánto sigue buscando un invitado que abrió un enlace: el anfitrión suele estar en WhatsApp y vuelve en un momento. */
export const INSISTIR_MS = 120000;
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
  buscar: 1500,    // entre intentos de quien busca la sala por primera vez
  volver: 200,     // anfitrión: primer intento de volver al servidor de salas; si falla, va subiendo hasta 'volverMax'
  volverMax: 5000,
  ausencia: 8000,  // anfitrión que estuvo este tiempo fuera del juego: su línea con el servidor pudo morir sin avisar
};
export const _tiempos = T;
const MAX_JUGADORES = 8;
const ID_ANFITRION = 'host';

export const MENSAJES = {
  'sala-no-existe': 'No encontramos esa sala. Pide un enlace nuevo.',
  'anfitrion-ausente': 'Quien te invitó no está en el juego. Pídele que lo abra y vuelve a intentar.',
  'sin-ruta': 'La sala existe, pero sus dos redes no se dejan unir. Prueben los dos en el mismo wifi.',
  'amigo-sin-ruta': 'Un amigo intentó entrar, pero sus dos redes no se dejan unir. Prueben los dos en el mismo wifi.',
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

// ---------- Bitácora de la conexión ----------
// Los últimos pasos, para que el jugador los copie o les tome una foto si algo falla (red-prueba.js). Queda en el celular y no
// lleva códigos de sala, direcciones IP ni nombres.
const MAX_BITACORA = 60;
const pasos = [];
function anotar(que, dato) {
  pasos.push({ t: Date.now(), que, dato: dato == null ? '' : String(dato).slice(0, 80) });
  if (pasos.length > MAX_BITACORA) pasos.shift();
}
export function bitacora() { return pasos.slice(); }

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
    puente: !!conn.puente, // la partida pasa por el servidor propio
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
// STUN: le dice a cada celular su dirección pública. Dos proveedores, los dos gratis: si uno no responde queda el otro.
const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
// Relevo (TURN), opcional: el que traía PeerJS ya no existe (sus nombres eu-0/us-0.turn.peerjs.com no están en internet). Si el
// servidor propio (CONFIG.servidor) tiene uno, entrega claves temporales: la de verdad nunca va en el juego, que es público.
// Lo que sí une a todos es el puente, más abajo.
const RELEVO_MS = 4000;
let relevo = { lista: null, vence: 0 }, pidiendoRelevo = null, relevoDesde = 0; // relevoDesde: si falló, no se vuelve a pedir antes
const servidorPropio = () => { const u = String(CONFIG.servidor || '').trim().replace(/\/+$/, ''); return /^https?:\/\//.test(u) ? u : ''; };
const urlRelevo = () => (servidorPropio() ? servidorPropio() + '/relevo' : '');
export const hayRelevo = () => !!(relevo.lista && relevo.vence > Date.now()) || tieneTurn((CONFIG.peer || {}).iceServers);
const tieneTurn = (l) => !!(l && l.some((s) => [].concat(s.urls).some((u) => /^turns?:/.test(u))));
/** Servidores para unir los celulares. Nunca falla: sin relevo quedan los STUN. */
export async function servidoresHielo() {
  const fijos = (CONFIG.peer || {}).iceServers || [];
  if (!urlRelevo() || typeof fetch !== 'function') return [...STUN, ...fijos];
  if ((!relevo.lista || relevo.vence <= Date.now()) && Date.now() >= relevoDesde) {
    if (!pidiendoRelevo) pidiendoRelevo = pedirRelevo().finally(() => { pidiendoRelevo = null; });
    await pidiendoRelevo;
  }
  return [...STUN, ...(relevo.lista && relevo.vence > Date.now() ? relevo.lista : []), ...fijos];
}
async function pedirRelevo() {
  const c = typeof AbortController === 'function' ? new AbortController() : null;
  const x = setTimeout(() => { if (c) c.abort(); }, RELEVO_MS);
  try {
    const r = await fetch(urlRelevo(), { cache: 'no-store', credentials: 'omit', signal: c ? c.signal : undefined });
    const m = r.ok ? await r.json() : null;
    // Los puertos 53 los bloquea el navegador y solo demoran.
    const lista = ((m && Array.isArray(m.iceServers) && m.iceServers) || []).filter((s) => s && s.urls)
      .map((s) => Object.assign({}, s, { urls: [].concat(s.urls).filter((u) => /^(stun|turns?):/.test(u) && !/:53(\?|$)/.test(u)) }))
      .filter((s) => s.urls.length);
    if (m && !lista.length) { relevoDesde = Date.now() + 3600000; return; } // el servidor no tiene relevo: no se pregunta en cada intento
    if (!tieneTurn(lista)) { relevoDesde = Date.now() + 15000; anotar('relevo', 'sin claves (' + r.status + ')'); return; }
    // Se renueva a la mitad de su vida: la clave no puede vencerse con la partida andando.
    relevo = { lista, vence: Date.now() + Math.max(60, Math.min(86400, Number(m.ttl) || 3600)) * 500 };
    anotar('relevo', 'listo');
  } catch (e) { relevoDesde = Date.now() + 15000; anotar('relevo', 'no respondió'); } finally { clearTimeout(x); }
}
async function opcionesPeer() {
  const c = CONFIG.peer || {};
  const o = { debug: 0, config: { iceServers: await servidoresHielo() } };
  if (c.host) {
    const secure = c.secure !== false;
    Object.assign(o, { host: c.host, port: c.port || (secure ? 443 : 80), path: c.path || '/', secure, key: c.key || 'peerjs' });
  }
  return o;
}
/** ¿Responde el servidor de salas? { ok, ms } (para red-prueba.js) */
export async function probarServidor(ms = ESPERA_MS) {
  const t0 = Date.now();
  try {
    const Peer = await cargarPeerJS(), op = await opcionesPeer();
    return await new Promise((res) => {
      const p = new Peer(op), fin = (ok) => { clearTimeout(x); try { p.destroy(); } catch (e) { /* nada */ } res({ ok, ms: Date.now() - t0 }); };
      const x = setTimeout(() => fin(false), ms);
      p.on('open', () => fin(true)); p.on('error', () => fin(false));
    });
  } catch (e) { return { ok: false, ms: Date.now() - t0 }; }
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
/** Qué clase de caminos encontró cada celular y cuál quedó, sin direcciones: «míos host,srflx · suyos host · quedó host/host». */
export async function resumenHielo(pc) {
  if (!pc || !pc.getStats) return '';
  try {
    const mios = new Set(), suyos = new Set(), porId = new Map(); let par = null, via = null;
    (await pc.getStats()).forEach((x) => {
      porId.set(x.id, x);
      if (x.type === 'local-candidate') mios.add(x.candidateType + (x.relayProtocol ? ':' + x.relayProtocol : ''));
      else if (x.type === 'remote-candidate') suyos.add(x.candidateType);
      else if (x.type === 'transport' && x.selectedCandidatePairId) via = x.selectedCandidatePairId;
      else if (x.type === 'candidate-pair' && x.nominated && x.state === 'succeeded') par = x;
    });
    if (via && porId.get(via)) par = porId.get(via);
    const clase = (id) => (porId.get(id) || {}).candidateType || '?';
    return `míos ${[...mios].join(',') || 'ninguno'} · suyos ${[...suyos].join(',') || 'ninguno'}` + (par ? ` · quedó ${clase(par.localCandidateId)}/${clase(par.remoteCandidateId)}` : '');
  } catch (e) { return ''; }
}
const oculto = () => typeof document !== 'undefined' && document.hidden === true;
function peerNet(Peer) {
  return {
    /** onEstado(ok): ¿está la sala a la vista de quien llegue? */
    async listen(code, onConn, onError, onEstado) {
      const op = await opcionesPeer();
      return new Promise((resolve, reject) => {
        const peer = new Peer(roomId(code), op);
        let abierto = false, avisar = true; // un aviso por caída del servidor, no uno por reintento
        let reloj = 0, fallas = 0, desde = 0, visto = true, llegadas = 0, avisoRuta = 0, cerrada = false;
        const estado = (ok) => { if (ok !== visto) { visto = ok; if (onEstado) onEstado(ok); } };
        const t = setTimeout(() => { if (!abierto) { anotar('crear sala', 'el servidor no respondió'); peer.destroy(); reject(fallo('sin-servidor')); } }, ESPERA_MS);
        peer.on('open', () => {
          abierto = true; avisar = true; fallas = 0; clearTimeout(t); anotar('sala a la vista'); estado(true);
          resolve({ close: () => { cerrada = true; soltar(); clearTimeout(reloj); peer.destroy(); } });
        });
        peer.on('error', e => {
          if (!abierto) { clearTimeout(t); anotar('crear sala', e.type); peer.destroy(); reject(fallo(tipoError(e.type))); return; }
          if (e.type === 'peer-unavailable') return;
          anotar('servidor de salas', e.type);
          // Con el juego atrás, Android corta la línea: es lo normal y al volver se recupera. No se alarma a nadie.
          if (avisar && !oculto()) { avisar = false; onError(fallo(tipoError(e.type))); }
        });
        // Si se cae el servidor de salas, la partida sigue (es P2P); se vuelve a él para que puedan entrar más.
        function volver(ms) {
          clearTimeout(reloj);
          reloj = setTimeout(() => { if (!cerrada && !peer.destroyed && peer.disconnected) { try { peer.reconnect(); } catch (e) { /* ya está en eso */ } } }, ms);
        }
        peer.on('disconnected', () => {
          if (cerrada || peer.destroyed) return;
          estado(false);
          volver(Math.min(T.volverMax, T.volver * Math.pow(2, Math.min(6, fallas++))));
        });
        // De vuelta de WhatsApp, o al cambiar de red: el sistema pudo matar la línea sin que la página se entere y los amigos no
        // encontrarían la sala. Si alguien llega en ese momento es que está viva; si no, se abre otra (los que ya están dentro
        // no lo notan: su canal es directo).
        function revisar(forzar) {
          if (cerrada || peer.destroyed || oculto()) return;
          if (peer.disconnected) { fallas = 0; volver(0); return; }
          if (!forzar || !peer.open) return;
          const n = llegadas;
          clearTimeout(reloj);
          reloj = setTimeout(() => { if (!cerrada && !peer.destroyed && !peer.disconnected && llegadas === n) { anotar('sala', 'se renueva la línea'); fallas = 0; peer.disconnect(); } }, T.volver * 4);
        }
        const alVer = () => { if (oculto()) { desde = Date.now(); return; } const fuera = desde ? Date.now() - desde : 0; desde = 0; revisar(fuera >= T.ausencia); };
        const alRed = () => revisar(true);
        const con = typeof navigator !== 'undefined' ? navigator.connection : null;
        const oir = (o, e, f, si) => { const m = si ? 'addEventListener' : 'removeEventListener'; if (o && typeof o[m] === 'function') o[m](e, f); };
        const todo = (si) => { oir(typeof document !== 'undefined' ? document : null, 'visibilitychange', alVer, si); oir(typeof window !== 'undefined' ? window : null, 'online', alRed, si); oir(con, 'change', alRed, si); };
        const soltar = () => todo(false);
        todo(true);
        peer.on('connection', dc => {
          llegadas++;
          let unido = false;
          const sinRuta = () => {
            if (unido || cerrada) return;
            unido = true; clearTimeout(x);
            resumenHielo(dc.peerConnection).then((h) => anotar('un amigo no pudo unirse', h));
            if (Date.now() - avisoRuta > 15000) { avisoRuta = Date.now(); onError(fallo('amigo-sin-ruta')); }
          };
          // Si el amigo cerró o se cansó, no es culpa de la red: solo cuenta cuando el camino falló de verdad.
          const x = setTimeout(() => { const pc = dc.peerConnection; if (pc && /^(checking|failed|disconnected)$/.test(pc.iceConnectionState)) sinRuta(); }, UNIR_MS + 5000);
          dc.on('error', (e) => { if (e && e.type === 'negotiation-failed') sinRuta(); });
          dc.on('open', () => {
            unido = true; clearTimeout(x);
            resumenHielo(dc.peerConnection).then((h) => anotar('un amigo se unió', h));
            onConn(connPeer(dc));
          });
        });
      });
    },
    /** alEstado('buscando' | 'uniendo'): en qué va. Los errores dicen la causa: ver MENSAJES. */
    async connect(code, espera, alEstado) {
      const op = await opcionesPeer();
      return new Promise((resolve, reject) => {
        const peer = new Peer(op);
        let listo = false, dc = null, uniendo = false, mira = 0;
        const limpiar = () => { listo = true; clearTimeout(t); clearInterval(mira); };
        const falla = (c) => {
          if (listo) return;
          limpiar();
          const fin = () => { peer.destroy(); reject(fallo(c)); };
          if (uniendo) resumenHielo(dc && dc.peerConnection).then((h) => { anotar('no se unió: ' + c, h); fin(); }); else { anotar('no se unió', c); fin(); }
        };
        const vence = () => falla(!peer.open ? 'sin-servidor' : uniendo ? 'sin-ruta' : 'anfitrion-ausente');
        let t = setTimeout(vence, espera);
        peer.on('error', e => falla(tipoError(e.type)));
        peer.on('open', () => {
          if (listo || dc) return;
          // 'raw': enviamos texto JSON ya armado (una sola serialización por mensaje, sin capa binaria de PeerJS).
          dc = peer.connect(roomId(code), { reliable: true, serialization: 'raw' });
          dc.on('open', () => {
            if (listo) return;
            limpiar();
            resumenHielo(dc.peerConnection).then((h) => anotar('unido', h));
            resolve(connPeer(dc, () => peer.destroy()));
          });
          dc.on('error', (e) => { if (e && e.type === 'negotiation-failed') falla('sin-ruta'); });
          // ¿Ya contestó el celular del anfitrión? Desde ahí el servidor hizo lo suyo y lo que falte es el camino entre los dos.
          mira = setInterval(() => {
            const pc = dc.peerConnection;
            if (uniendo || !pc || !pc.remoteDescription) return;
            uniendo = true; clearInterval(mira);
            if (alEstado) alEstado('uniendo');
            if (espera >= ESPERA_MS) { clearTimeout(t); t = setTimeout(vence, UNIR_MS); }
          }, 100);
        });
        // Si se cae el servidor de salas, el canal con el anfitrión sigue (es P2P); se reconecta al servidor
        // para que, si el canal se recupera, la sesión siga igual.
        peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000));
      });
    }
  };
}

// ---------- El puente (servidor propio) ----------
// Cuando las redes no dejan unir los celulares, la partida pasa por el servidor propio con un WebSocket al puerto 443: el mismo
// camino por el que abre cualquier página, así que si hay internet, hay partida. Es más lento que ir directo (cada mensaje da la
// vuelta por el servidor), por eso primero se intenta directo.
const urlPuente = (code, resto) => servidorPropio().replace(/^http/, 'ws') + '/puente?sala=' + encodeURIComponent(roomId(code)) + resto;
// Los mensajes se juntan: sale uno de una vez y lo que venga en los siguientes JUNTAR_MS va en el mismo envío, uno por línea (el
// JSON no trae saltos de línea). Cloudflare cobra por envío recibido; en una sala de 8 esto lo baja unas seis veces.
const JUNTAR_MS = 45;
function buzon(ws) {
  let l = [], x = 0, ultimo = 0;
  const salir = () => { x = 0; if (!l.length) return; const s = l.join('\n'); l = []; ultimo = Date.now(); if (ws.readyState === 1) ws.send(s); };
  return { poner(m) { l.push(m); if (x) return; const falta = JUNTAR_MS - (Date.now() - ultimo); if (falta <= 0) salir(); else x = setTimeout(salir, falta); }, salir() { clearTimeout(x); salir(); } };
}
const PULSO_MS = 20000; // «sigo aquí»: el servidor da por ida a una línea callada
function connPuente(id, enviar, cortar, pendiente) {
  const datos = [], cierres = []; let abierta = true;
  const c = {
    id, puente: true,
    send(m) { if (abierta) enviar(m); },
    pendiente,
    onData(f) { datos.push(f); }, onClose(f) { cierres.push(f); },
    llega(m) { if (abierta) for (let i = 0; i < datos.length; i++) datos[i](m); },
    soltar() { if (!abierta) return; abierta = false; cierres.forEach((f) => f()); },
    close() { if (!abierta) return; cortar(); c.soltar(); },
  };
  return c;
}
/** Línea del anfitrión con el puente. Se mantiene sola; { lista: Promise<bool>, viva(), revisar(forzar), close() } */
function puenteAnfitrion(code, onConn, onEstado) {
  const llaveSala = llave(); const conns = new Map();
  let w = null, pulso = 0, reloj = 0, fallas = 0, cerrado = false, lista = null, ok = false;
  const primera = new Promise((r) => { lista = r; });
  const soltarTodos = () => { for (const c of [...conns.values()]) c.soltar(); conns.clear(); };
  function abrir() {
    clearTimeout(reloj); if (cerrado) return;
    let s; try { s = w = new WebSocket(urlPuente(code, '&rol=a&llave=' + llaveSala)); } catch (e) { lista(false); return; }
    const tope = setTimeout(() => { try { s.close(); } catch (e) { /* nada */ } caida(); }, ESPERA_MS);
    let ida = false; const sale = buzon(s);
    const caida = (e) => {
      if (ida || w !== s) return; ida = true;
      clearTimeout(tope); clearInterval(pulso); if (ok) anotar('puente', 'se cortó'); ok = false; soltarTodos(); lista(false);
      if (cerrado) return;
      onEstado();
      reloj = setTimeout(abrir, Math.min(T.volverMax * 2, T.volver * Math.pow(2, Math.min(7, fallas++))));
    };
    s.onclose = caida; s.onerror = () => caida();
    s.onmessage = ({ data }) => { if (w === s && typeof data === 'string' && data !== 'p') for (const x of data.split('\n')) linea(x); };
    const linea = (x) => {
      if (x === 'ok') { clearTimeout(tope); ok = true; fallas = 0; anotar('puente', 'listo'); clearInterval(pulso); pulso = setInterval(() => { if (s.readyState === 1) s.send('p'); }, PULSO_MS); lista(true); onEstado(); return; }
      const n = x.indexOf('|'), id = x[0] === 'm' ? x.slice(1, n) : x.slice(1);
      if (x[0] === 'o') {
        const c = connPuente(id, (m) => sale.poner('m' + id + '|' + m), () => { conns.delete(id); sale.poner('c' + id); sale.salir(); }, () => s.bufferedAmount || 0);
        conns.set(id, c); anotar('un amigo se unió', 'por el puente'); onConn(c);
      } else if (x[0] === 'm') { const c = conns.get(id); if (c) c.llega(x.slice(n + 1)); } else if (x[0] === 'c') { const c = conns.get(id); if (c) { conns.delete(id); c.soltar(); } }
    };
  }
  abrir();
  return {
    lista: primera, viva: () => ok,
    /** Al volver al juego: si estuvo fuera un rato, la línea pudo morir sin avisar. Solo si nadie juega por ella. */
    revisar(forzar) {
      if (cerrado) return;
      if (!ok) { fallas = 0; if (!w || w.readyState > 1) abrir(); return; }
      if (forzar && !conns.size) { const v = w; w = null; ok = false; clearInterval(pulso); try { v.close(); } catch (e) { /* nada */ } abrir(); }
    },
    close() { cerrado = true; clearTimeout(reloj); clearInterval(pulso); soltarTodos(); if (w) try { w.close(1000); } catch (e) { /* nada */ } },
  };
}
/** Un invitado por el puente. Falla con la causa. */
function puenteInvitado(code, espera) {
  return new Promise((res, rej) => {
    const id = Array.from(alAzar(12), (x) => (x % 36).toString(36)).join('');
    let c = null, pulso = 0, listo = false;
    const no = (cod) => { if (listo) return; listo = true; clearTimeout(t); try { s.close(); } catch (e) { /* nada */ } rej(fallo(cod)); };
    let s; const t = setTimeout(() => no('sin-servidor'), espera);
    try { s = new WebSocket(urlPuente(code, '&rol=i&id=' + id)); } catch (e) { no('sin-servidor'); return; }
    const sale = buzon(s);
    s.onmessage = ({ data: x }) => {
      if (typeof x !== 'string' || x === 'p') return;
      if (x === 'ok' && !listo) {
        listo = true; clearTimeout(t); pulso = setInterval(() => { if (s.readyState === 1) s.send('p'); }, PULSO_MS);
        c = connPuente('host', (m) => sale.poner('m' + m), () => { clearInterval(pulso); sale.salir(); try { s.close(1000); } catch (e) { /* nada */ } }, () => s.bufferedAmount || 0);
        res(c);
      } else if (c) for (const y of x.split('\n')) if (y[0] === 'm') c.llega(y.slice(1));
    };
    s.onclose = (e) => { clearInterval(pulso); if (c) c.soltar(); else no(e.code === 4404 || e.code === 4410 ? 'sala-no-existe' : e.code === 4429 ? 'sala-llena' : 'sin-servidor'); };
    s.onerror = () => { if (!c) no('sin-servidor'); };
  });
}
const DIRECTO_MS = 3500; // ventaja del camino directo; después se prueban los dos a la vez y gana el primero
const porPuente = new Set(); // salas a las que ya se entró por el puente: al reconectar no se espera al directo
/** Directo si se puede; si no, por el puente. Con los dos, basta que uno de los servidores de salas responda. */
function conPuente(directo) {
  return {
    async listen(code, onConn, onError, onEstado) {
      let d = null, dOk = true, antes = true, cerrada = false;
      const estado = () => { const x = dOk || p.viva(); if (x !== antes) { antes = x; if (onEstado) onEstado(x); } };
      // Si el puente está vivo, que PeerJS no responda o no haya ruta directa no es un problema del jugador.
      const p = puenteAnfitrion(code, onConn, estado);
      const alError = (e) => { if (!p.viva()) onError(e); };
      let desde = 0;
      const alVer = () => { if (oculto()) { desde = Date.now(); return; } const f = desde ? Date.now() - desde : 0; desde = 0; p.revisar(f >= T.ausencia); };
      const alRed = () => { if (!oculto()) p.revisar(true); };
      if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', alVer);
      if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('online', alRed);
      const cerrar = () => {
        cerrada = true; p.close(); if (d) d.close();
        if (typeof document !== 'undefined' && document.removeEventListener) document.removeEventListener('visibilitychange', alVer);
        if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('online', alRed);
      };
      const abrirDirecto = () => directo.listen(code, onConn, alError, (x) => { dOk = x; estado(); }).then((x) => { if (cerrada) x.close(); else { d = x; dOk = true; estado(); } });
      try { await abrirDirecto(); } catch (e) {
        if (e.code === 'ocupado' || !(await p.lista)) { cerrar(); throw e; }
        dOk = false; anotar('sala', 'solo por el puente');
      }
      return { close: cerrar };
    },
    connect(code, espera, alEstado) {
      return new Promise((resolve, reject) => {
        let gano = false, faltan = 2; const errores = {};
        const bien = (via) => (c) => { if (gano) { c.close(); return; } gano = true; clearTimeout(t); if (via === 'puente') { porPuente.add(code); anotar('unido', 'por el puente'); } resolve(c); };
        const mal = (via) => (e) => {
          errores[via] = e;
          if (gano) return;
          if (via === 'directo') { clearTimeout(t); empezar(); }
          if (--faltan) return;
          gano = true;
          const p = errores.puente.code, d = errores.directo.code; // el puente dice con certeza si hay anfitrión
          reject(p === 'sala-llena' || (p === 'sala-no-existe' && d !== 'sin-ruta') ? errores.puente : errores.directo);
        };
        let ya = false;
        const empezar = () => { if (ya || gano) return; ya = true; puenteInvitado(code, Math.min(espera, ESPERA_MS)).then(bien('puente'), mal('puente')); };
        const t = setTimeout(empezar, porPuente.has(code) ? 0 : DIRECTO_MS);
        directo.connect(code, espera, alEstado).then(bien('directo'), mal('directo'));
      });
    }
  };
}
async function transporte() {
  if (netMode() === 'local') return local;
  const directo = peerNet(await cargarPeerJS());
  return servidorPropio() && typeof WebSocket === 'function' ? conPuente(directo) : directo;
}
/** ¿Da paso el puente? { hay, ok } (red-prueba.js): abre una sala de prueba y entra a ella. */
export async function probarPuente(ms = ESPERA_MS) {
  if (!servidorPropio()) return { hay: false, ok: false };
  const code = 'P' + makeCode().slice(1) + 'PRUEBA'; let a = null;
  try {
    const oido = new Promise((r) => { a = puenteAnfitrion(code, (c) => c.onData((m) => r(m === 'hola')), () => {}); });
    if (!(await Promise.race([a.lista, new Promise((r) => setTimeout(r, ms, false))]))) return { hay: true, ok: false };
    const c = await puenteInvitado(code, ms); c.send('hola');
    const ok = await Promise.race([oido, new Promise((r) => setTimeout(r, ms, false))]); c.close();
    return { hay: true, ok };
  } catch (e) { return { hay: true, ok: false }; } finally { if (a) a.close(); }
}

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
  let enEspera = false; // sala de espera: se espera a quien se quedó sin señal, no a quien cerró la página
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
        if (m.v === 1 && puesto && !enEspera && g && g.pu && g.regresos < MAX_REGRESOS && g.enlace === e && g.reg.activo) { perder(g, 'corte', Date.now()); e.soltar(); return; }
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
      if (tk) for (const c of conexiones.values()) if (c.tk === tk) { sacar(c); break; } // el mismo celular con el enlace abierto otra vez: ocupa su puesto, no otro
      if (jugadores.size >= max) { // si alguien se cortó en la sala de espera, su puesto es para quien llega
        for (const c of conexiones.values()) if (!c.enlace) { sacar(c); break; }
        if (jugadores.size >= max) return (ev.emit('peer-full', { name: limpiarNombre(m.name), max }), rechazar({ t: 'full', max }));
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

  // opts.code: la misma sala de hace un momento (Android cerró el juego mientras se mandaba el enlace): el que ya se envió sirve.
  // El servidor puede tardar unos segundos en soltar el código viejo; si no lo suelta, sala nueva.
  const mismo = normCode(opts.code).length === LARGO_CODIGO ? normCode(opts.code) : '';
  let sala = null, code = null;
  for (let i = 0; !sala; i++) {
    if (mismo && i && i < REINTENTOS_CODIGO - 1) await new Promise((r) => setTimeout(r, T.buscar));
    code = mismo && i < REINTENTOS_CODIGO - 1 ? mismo : makeCode();
    try { sala = await net.listen(code, alConectar, e => ev.emit('error', e), ok => ev.emit('red', { ok })); }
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
    /** ¿Cómo está unido ese jugador conmigo? 'directo' | 'puente' | '' (yo, o se está reconectando) */
    via(id) { const g = conexiones.get(id); return g && g.enlace ? (g.enlace.puente ? 'puente' : 'directo') : ''; },
    /** true: rechaza nuevos ingresos ('La partida ya empezó.'); false: vuelve a aceptar. */
    setLocked(v) { bloqueada = !!v; return bloqueada; },
    /** Cuánto se espera a quien cierra o recarga la página, o se le corta el canal. 0: sale de una vez (recarga) o a los 9 s (corte). */
    guardarPuesto(ms, espera) {
      puesto = Math.max(0, ms | 0); enEspera = !!espera;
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

// Busca la sala. Con opts.insistir no se rinde a la primera: quien invitó suele estar todavía en WhatsApp, y ahí Android le
// congela el juego a los pocos segundos. Apenas vuelve, el amigo entra solo.
const INSISTE = ['sala-no-existe', 'anfitrion-ausente', 'sin-servidor', 'conexion', 'sin-ruta'];
const MAX_SIN_RUTA = 2; // las redes no cambian por insistir
async function buscarSala(net, code, espera, opts) {
  const hasta = Date.now() + (opts.insistir || 0);
  const estado = (x) => { if (opts.alEstado) { try { opts.alEstado(x); } catch (e) { console.error(e); } } };
  let rutas = 0;
  estado('buscando');
  for (;;) {
    try { return await net.connect(code, espera, estado); } catch (e) {
      if (opts.sigue && !opts.sigue()) throw fallo('cancelado');
      if (!INSISTE.includes(e.code) || Date.now() >= hasta || (e.code === 'sin-ruta' && ++rutas >= MAX_SIN_RUTA)) throw e;
      estado(e.code === 'sala-no-existe' || e.code === 'anfitrion-ausente' ? 'ausente' : e.code === 'conexion' ? 'buscando' : e.code);
      await new Promise((r) => setTimeout(r, T.buscar));
      if (opts.sigue && !opts.sigue()) throw fallo('cancelado');
    }
  }
}

export async function joinRoom(rawCode, opts = {}) {
  const code = normCode(rawCode);
  if (code.length < 4) throw fallo('sala-no-existe');
  const nombre = limpiarNombre(opts.name || 'Jugador 2');
  const espera = opts.timeoutMs || ESPERA_MS;
  const net = await transporte();
  const conn = await buscarSala(net, code, espera, opts);
  const ev = emisor();
  const vuelta = llaveValida(opts.vuelta), tk = vuelta ? opts.vuelta : llaveValida(opts.llave) ? opts.llave : llave(), reg = registro();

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
            via(id) { return id === ID_ANFITRION && l ? (l.puente ? 'puente' : 'directo') : ''; },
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
