// Guerra contra la máquina: un duelo de verdad (versus.js) sin que haya nadie al otro lado. Seis rivales en fila, cada uno con
// su arma y su manera de pelear; al ganarle a uno sale el siguiente, y al terminar los seis vuelven más duros (tres vueltas).
//
// Para versus.js y coop.js esto es una sala de dos como cualquiera: el rival es una sesión que no sale del celular, recibe los
// mismos mensajes que recibiría otro jugador y contesta con los suyos. No hace nada que un jugador no pueda: se demora en verte,
// apunta a donde estabas hace un instante, falla, recarga, se cubre con la misma barricada de tres segundos y su protección al
// reaparecer se pierde al disparar. Moverte de lado y cubrirte sirven igual que contra una persona.
//
// Siempre se dice que es la máquina; nunca se hace pasar por una persona. Se descarga al tocar el botón.
import { coop, crearLocal, empezar as empezarSala, cerrar, configurar } from '../coop.js';
import { WEAPONS } from '../weapons.js';
import { t } from '../i18n.js';

const CLAVE = 'sv.maquina.v1', ID = 'maquina';
export const VUELTAS = 3;
// reac: s que tarda en disparar cuando te ve; punt: error al apuntar (rad); alta: qué tanto busca la cabeza; raf: tiros seguidos;
// pausa: s entre ráfagas; anda: parte del tiempo que camina de lado; vel: m/s; esquiva y cubre: qué tan seguido lo hace si le
// pegan; cerca: m a los que quiere pelear; vidas: las de los dos.
export const RIVALES = [
  { id: 'tiza', arma: 'pistola', vidas: 3, reac: 1.5, punt: 0.050, alta: 0.03, raf: [1, 2], pausa: [1.3, 2.1], anda: 0.25, vel: 0.9, esquiva: 0, cubre: 0, cerca: 12 },
  { id: 'cobre', arma: 'escopeta', vidas: 3, reac: 1.1, punt: 0.045, alta: 0, raf: [1, 1], pausa: [1.1, 1.7], anda: 0.5, vel: 1.5, esquiva: 0.1, cubre: 0.1, cerca: 5.5 },
  { id: 'grillo', arma: 'pistola', vidas: 3, reac: 1.0, punt: 0.047, alta: 0.05, raf: [2, 3], pausa: [1.0, 1.6], anda: 1, vel: 2.1, esquiva: 0.75, cubre: 0, cerca: 11 },
  { id: 'muralla', arma: 'rifle', vidas: 3, reac: 0.75, punt: 0.033, alta: 0.03, raf: [4, 6], pausa: [0.8, 1.3], anda: 0.3, vel: 1.2, esquiva: 0.1, cubre: 0.85, cerca: 12 },
  { id: 'aguja', arma: 'magnum', vidas: 3, reac: 1.05, punt: 0.014, alta: 0.18, raf: [1, 1], pausa: [1.35, 1.9], anda: 0.45, vel: 1.2, esquiva: 0.25, cubre: 0.3, cerca: 14 },
  { id: 'norte', arma: 'rifle', vidas: 3, reac: 0.62, punt: 0.028, alta: 0.10, raf: [3, 6], pausa: [0.7, 1.2], anda: 0.8, vel: 1.9, esquiva: 0.55, cubre: 0.55, cerca: 10 },
];
const DURO = [{ punt: 1, reac: 1, pausa: 1 }, { punt: 0.72, reac: 0.76, pausa: 0.76 }, { punt: 0.52, reac: 0.56, pausa: 0.60 }];
const AFLOJA = 1.16, AFLOJA_MAX = 3; // cada derrota seguida con el mismo rival le baja la puntería un poco, hasta tres veces

// ------------------------------------------------------------ avance (se guarda en el celular)
/** { v: vuelta (0-2), n: rival que sigue (0-5), e: { '0tiza': estrellas }, p: derrotas seguidas, fin: terminó todo } */
export function avance() {
  const a = { v: 0, n: 0, e: {}, p: 0, fin: false };
  try {
    const o = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    if (o) { a.v = ent(o.v, VUELTAS - 1); a.n = ent(o.n, RIVALES.length - 1); a.p = ent(o.p, 9); a.fin = !!o.fin; if (o.e && typeof o.e === 'object') for (let v = 0; v < VUELTAS; v++) for (const r of RIVALES) { const x = ent(o.e[v + r.id], 3); if (x) a.e[v + r.id] = x; } }
  } catch (e) { /* dato dañado: desde el principio */ }
  return a;
}
const ent = (x, max) => Math.max(0, Math.min(max, x | 0));
function guardar(a) { try { localStorage.setItem(CLAVE, JSON.stringify(a)); } catch (e) { /* sin almacenamiento */ } }
export const nombre = (r) => t('maq.' + r.id);
/** «Rival 2 de 6: Cobre», para el botón del menú. */
export function linea() { const a = avance(); return t(a.v ? 'maq.lineaVuelta' : 'maq.linea', { n: a.n + 1, total: RIVALES.length, rival: nombre(RIVALES[a.n]), v: a.v + 1 }); }

/** Terminó un duelo. st: resumen de versus.js. Devuelve lo que se dice en el resultado. */
export function alTerminar(st) {
  const a = avance(), j = jugando; if (!j || !['ultimo', 'limite', 'tiempo'].includes(st.razon)) return null;
  const gano = st.titulo === 'vs.ganaste', yo = (st.tabla || []).find((x) => x.id === st.yo) || {}, caidas = yo.muertes | 0;
  const est = !gano ? 0 : caidas === 0 ? 3 : caidas === 1 ? 2 : 1, k = j.v + RIVALES[j.n].id, antes = a.e[k] || 0;
  if (est > antes) a.e[k] = est;
  const esElQueSigue = j.v === a.v && j.n === a.n; let nuevo = false, vuelta = false;
  if (gano) {
    a.p = 0;
    if (esElQueSigue && !(a.fin)) {
      if (a.n + 1 < RIVALES.length) { a.n++; nuevo = true; } else if (a.v + 1 < VUELTAS) { a.v++; a.n = 0; nuevo = vuelta = true; } else a.fin = true;
    } else if (a.fin && esElQueSigue) a.n = (a.n + 1) % RIVALES.length; // ya los venció a todos: sigue dando la vuelta con los más duros
  } else if (st.titulo !== 'vs.empate' && esElQueSigue) a.p = Math.min(9, a.p + 1);
  guardar(a);
  return { gano, est, rival: RIVALES[j.n], n: j.n, v: j.v, sigue: gano ? RIVALES[a.n] : null, nuevo, vuelta, todo: a.fin, estrellas: RIVALES.map((r) => a.e[j.v + r.id] || 0) };
}

// ------------------------------------------------------------ empezar
let jugando = null, turno = 0; // { v, n }
/** Empieza el duelo que sigue (o repite el de antes con otra: true). */
export function jugar(nombreMio, otra) {
  const a = avance(), de = otra && jugando ? jugando : { v: a.v, n: a.n };
  const r = RIVALES[de.n], seguida = otra && jugando && coop.s && coop.s.local;
  if (!seguida) { jugando = de; turno++; const s = sesion(r, de.v, a.v === de.v && a.n === de.n ? a.p : 0); crearLocal(s, nombreMio); s.entrar(nombre(r)); } else { coop.s.r.p = a.p; }
  configurar({ modo: 'todos', vidas: r.vidas, tiempo: 300, mixto: false, pen: 'ninguna' });
  return empezarSala();
}
export function salir() { jugando = null; if (coop.s && coop.s.local) cerrar(); }
/** Lo que se lee en la presentación: qué hace este rival. */
export function presentacion() { const r = jugando && RIVALES[jugando.n]; return r ? { titulo: t('maq.rivalDe', { n: jugando.n + 1, total: RIVALES.length }), sub: t('maq.' + r.id + '.x') } : null; }

// ------------------------------------------------------------ el rival: una sesión que vive en este celular
const az = (a, b) => a + Math.random() * (b - a), azn = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.5; // normal, desviación 1
const PVP = 0.8, CABEZA = 1.8, PIERNA = 0.75, ARENA = 13; // como en versus.js
const ATRASO = 0.22, REAPARECE = 3, PROTEGE = 1.6, BARRICADA = 3;

/** r: uno de RIVALES; vuelta 0-2; perdidas: derrotas seguidas. */
export function sesion(r, vuelta = 0, perdidas = 0) {
  const oyen = new Map(), di = (ev, ...a) => { for (const f of oyen.get(ev) || []) f(...a); };
  const B = crearCerebro(Object.assign({ p: perdidas, v: vuelta }, r), (m) => di('message', m, ID));
  return {
    local: true, r: B.r, cerebro: B, code: 'M' + turno, myId: 'host', max: 2, llave: '', closed: false, volvio: false,
    on(ev, f) { if (!oyen.has(ev)) oyen.set(ev, []); oyen.get(ev).push(f); },
    players() { return [{ id: 'host', isHost: true }, { id: ID, name: B.nombre }]; },
    entrar(n) { B.nombre = n; di('peer-join', { id: ID, name: n }); },
    send(m) { B.oir(m); }, sendTo(id, m) { if (id === ID) B.oir(m); },
    setLocked() {}, guardarPuesto() {}, via: () => 'local', close() { this.closed = true; B.quieto = true; },
    presentacion, paso(dt) { B.paso(dt); },
  };
}

/** Lo que decide. habla(m): manda un mensaje a la partida, como lo mandaría otro celular. */
export function crearCerebro(r, habla) {
  const B = { r, nombre: '', quieto: true, x: 0, z: 0, a: 0, p: 0, hp: 100, vidas: 0, vivo: true, inv: 0, vuelve: 0, pt: 0, t: 0, enviaT: 0, frags: 0, muertes: 0, k: 0,
    espera: 0, rafaga: 0, cad: 0, bala: 0, recarga: 0, dir: 1, cambia: 0, para: 0, esq: 0, esqCd: 0, cub: 0, cubCd: 0, queda: BARRICADA, visto: 0, yo: { x: 0, z: 0, hp: 100, vivo: true, inv: true, cub: false, t: -1 }, atras: [], limite: 0 };
  const arma = WEAPONS.find((w) => w.id === r.arma) || WEAPONS[0];
  const duro = () => { const d = DURO[r.v] || DURO[0], f = Math.pow(AFLOJA, Math.min(AFLOJA_MAX, r.p | 0)); return { punt: r.punt * d.punt * f, reac: r.reac * d.reac * Math.sqrt(f), pausa: d.pausa * Math.sqrt(f) }; };
  const r2 = (x) => Math.round(x * 100) / 100;
  const manda = (m) => habla(Object.assign(B.pt ? { pt: B.pt } : {}, m));
  function pose(s) {
    B.enviaT = 0.125;
    const m = { t: 'ps', x: r2(B.x), z: r2(B.z), a: r2(B.a), p: r2(B.p), hp: Math.max(0, Math.round(B.hp)), v: B.vivo ? 1 : 0, i: B.inv > 0 ? 1 : 0, s: s || 0, f: B.frags, m: B.muertes, l: B.vidas };
    if (s) m.w = arma.id;
    if (B.cub > 0) m.b = 1;
    manda(m);
  }
  function nuevaVida() { B.hp = 100; B.vivo = true; B.inv = PROTEGE; B.bala = arma.cargador; B.recarga = 0; B.rafaga = 0; B.cub = 0; B.queda = BARRICADA; B.espera = duro().reac + az(0.3, 0.9); B.visto = 0; }
  function caer(m) {
    if (!B.vivo) return;
    B.vivo = false; B.hp = 0; B.cub = 0; B.muertes++; if (B.limite > 0) B.vidas = Math.max(0, B.vidas - 1);
    B.vuelve = REAPARECE;
    manda({ t: 'frag', by: 'host', k: ID + ':' + (++B.k) + ':' + B.pt, w: String(m.w || ''), l: B.limite > 0 ? B.vidas : -1, z: m.z });
  }
  B.oir = (m) => {
    switch (m.t) {
      case 'start': {
        B.pt = m.pt | 0; B.limite = m.vidas | 0; B.vidas = B.limite > 0 ? B.limite : -1; B.frags = B.muertes = 0; B.t = 0; B.atras.length = 0;
        const s = (m.salidas && m.salidas[ID]) || [0, 6], o = (m.salidas && m.salidas.host) || [0, -6];
        B.x = s[0]; B.z = s[1]; B.yo.x = o[0]; B.yo.z = o[1]; B.yo.vivo = true; B.yo.hp = 100; B.yo.cub = false; B.yo.inv = true;
        B.a = Math.atan2(B.yo.x - B.x, B.yo.z - B.z); nuevaVida(); B.inv = 0; B.quieto = false; B.nace = true;
        break;
      }
      case 'ps': {
        const y = B.yo, salio = (!y.vivo && m.v) || (y.cub && !m.b) || (y.inv && !m.i);
        y.x = m.x; y.z = m.z; y.hp = m.hp; y.vivo = !!m.v; y.cub = !!m.b; y.inv = !!m.i;
        B.atras.push({ t: B.t, x: m.x, z: m.z }); if (B.atras.length > 24) B.atras.shift();
        if (salio) B.espera = Math.max(B.espera, duro().reac * 0.8); // volvió a asomar: otra vez se demora en reaccionar
        if (m.s > 0 && B.vivo && Math.random() < r.esquiva * 0.5) esquivar();
        break;
      }
      case 'hit': {
        if (!B.vivo || B.inv > 0 || B.quieto) { if (B.vivo) manda({ t: 'hr', hp: Math.round(B.hp) }); break; }
        if (B.cub > 0 && m.z !== 'granada') { manda({ t: 'hr', hp: Math.round(B.hp) }); break; }
        B.hp -= Math.max(0, +m.d || 0); manda({ t: 'hr', hp: Math.max(0, Math.round(B.hp)) });
        if (B.hp <= 0) { caer(m); break; }
        B.espera += 0.12; // el golpe le sacude la mira
        if (Math.random() < r.esquiva) esquivar();
        if (Math.random() < r.cubre * (B.hp < 50 ? 1 : 0.45)) cubrirse(az(0.9, 2));
        break;
      }
      case 'frag': B.frags++; break;
      case 'vcierre': case 'vfin': B.quieto = true; break;
    }
  };
  function esquivar() { if (B.esqCd > 0) return; B.esq = 0.18; B.esqCd = 1.1; B.dir = -B.dir; }
  function cubrirse(s) { if (B.cubCd > 0 || B.queda < 0.8) return; B.cub = Math.min(s, B.queda); B.cubCd = B.cub + az(2.2, 3.6); B.rafaga = 0; if (B.bala < arma.cargador && B.recarga <= 0) B.recarga = arma.recarga; pose(); }
  function dondeEstaba() { let p = B.yo; for (let i = B.atras.length - 1; i >= 0; i--) if (B.atras[i].t <= B.t - ATRASO) { p = B.atras[i]; break; } return p; }

  function disparar() {
    const D = duro(), o = dondeEstaba(), d = Math.max(0.8, Math.hypot(o.x - B.x, o.z - B.z)), alta = Math.random() < r.alta;
    // de cerca a una persona también le tiembla más la mira: el error no baja de un mínimo en metros
    const e = Math.max(D.punt, 0.12 / d), ea = azn() * e, ep = azn() * e, quiere = alta ? 1.63 : 1.12;
    B.a = Math.atan2(o.x - B.x, o.z - B.z) + ea; B.p = Math.atan2(quiere - 1.35, d) + ep;
    const P = alTiro(B, B.yo, arma, () => azn() * arma.dispersion * 0.4);
    B.bala--; B.cad = arma.cadencia * (arma.automatica ? 1.15 : 1.5); B.inv = 0;
    pose(1);
    if (P.dano > 0 && B.yo.vivo && !B.yo.inv) manda({ t: 'hit', d: Math.round(P.dano), h: P.zona === 'cabeza' ? 1 : 0, z: P.zona, w: arma.id });
  }

  B.paso = (dt) => {
    B.t += dt; B.enviaT -= dt;
    if (B.quieto) { if (B.enviaT <= 0) pose(); return; }
    if (B.inv > 0) B.inv -= dt; if (B.cad > 0) B.cad -= dt; if (B.esqCd > 0) B.esqCd -= dt; if (B.cubCd > 0) B.cubCd -= dt;
    if (!B.vivo) {
      if (B.limite > 0 && B.vidas <= 0) { if (B.enviaT <= 0) pose(); return; }
      B.vuelve -= dt; if (B.vuelve <= 0) { const a = Math.atan2(-B.yo.x, -B.yo.z) + az(-0.5, 0.5); B.x = Math.sin(a) * 6; B.z = Math.cos(a) * 6; nuevaVida(); pose(); } else if (B.enviaT <= 0) pose();
      return;
    }
    const y = B.yo, dx = y.x - B.x, dz = y.z - B.z, d = Math.hypot(dx, dz) || 1, rumbo = Math.atan2(dx, dz);
    // barricada: la misma de todos, tres segundos que se reponen al descubierto
    if (B.cub > 0) { B.cub -= dt; B.queda -= dt; if (B.queda <= 0) B.cub = 0; if (B.cub <= 0) { B.cub = 0; B.espera = Math.max(B.espera, duro().reac * 0.55); pose(); } } else B.queda = Math.min(BARRICADA, B.queda + 0.6 * dt);
    if (B.recarga > 0) { B.recarga -= dt; if (B.recarga <= 0) B.bala = arma.cargador; }
    // caminar de lado, acercarse o alejarse
    if ((B.cambia -= dt) <= 0) { B.cambia = az(0.7, 1.9); if (Math.random() < 0.55) B.dir = -B.dir; B.para = Math.random() < r.anda ? 0 : 1; }
    let lado = 0, frente = 0;
    if (B.cub <= 0) {
      if (B.esq > 0) { B.esq -= dt; lado = B.dir * 6; } else if (!B.para && B.rafaga <= 0) lado = B.dir * r.vel;
      if (Math.abs(d - r.cerca) > 1) frente = Math.sign(d - r.cerca) * Math.min(1.1, r.vel);
    }
    const sx = Math.sin(rumbo), cz = Math.cos(rumbo); B.x += (sx * frente + cz * lado) * dt; B.z += (cz * frente - sx * lado) * dt;
    const R = Math.hypot(B.x, B.z), tope = Math.min(ARENA - 0.5, 9); if (R > tope) { B.x *= tope / R; B.z *= tope / R; B.dir = -B.dir; }
    if (B.cad <= 0.02) { const g = Math.atan2(Math.sin(rumbo - B.a), Math.cos(rumbo - B.a)); B.a += g * Math.min(1, dt * 7); B.p += (Math.atan2(1.12 - 1.35, d) - B.p) * Math.min(1, dt * 7); }
    // disparar
    const puede = B.cub <= 0 && B.recarga <= 0 && y.vivo && !y.inv;
    if (!puede) { if (!y.vivo || y.inv) B.espera = Math.max(B.espera, duro().reac * 0.7); } else if (B.rafaga > 0) { if (B.cad <= 0) { disparar(); if (--B.rafaga <= 0 || B.bala <= 0) { B.rafaga = 0; B.espera = az(r.pausa[0], r.pausa[1]) * duro().pausa; } } } else if ((B.espera -= dt) <= 0) {
      if (y.cub) B.espera = az(0.25, 0.6); // estás cubierto: espera a que asomes
      else B.rafaga = Math.min(B.bala, Math.round(az(r.raf[0], r.raf[1])));
    }
    if (B.bala <= 0 && B.recarga <= 0) { B.recarga = arma.recarga; if (Math.random() < r.cubre) cubrirse(arma.recarga); }
    if (B.enviaT <= 0) pose();
  };
  return B;
}

/**
 * ¿Pegó? La bala sale del cañón (B) con rumbo B.a e inclinación B.p hacia donde estás de verdad (yo), con las mismas formas y el
 * mismo daño de versus.js. riega(): desviación de cada perdigón. Devuelve { dano, zona }.
 */
export function alTiro(B, yo, arma, riega) {
  const dx = yo.x - B.x, dz = yo.z - B.z, d = Math.hypot(dx, dz) || 0.1, rumbo = Math.atan2(dx, dz); let dano = 0, cab = 0, cue = 0, pie = 0;
  const caida = arma.perdigones > 1 ? Math.max(0.35, 1 - Math.max(0, d - 6) / 14) : 1;
  for (let i = 0; i < arma.perdigones; i++) {
    const k = arma.perdigones > 1 ? azn() * arma.dispersion * 0.45 : 0, q = arma.perdigones > 1 ? azn() * arma.dispersion * 0.45 : 0;
    const a = B.a + riega() + k - rumbo, g = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(g) > 1.2) continue;
    const lat = Math.tan(g) * d, alto = 1.35 + Math.tan(B.p + riega() + q) * d;
    if (Math.hypot(lat, alto - 1.63) <= 0.16) { dano += arma.dano * PVP * CABEZA * caida; cab++; } else if (Math.abs(lat) <= 0.27 && alto >= 0 && alto <= 1.48) { const p = alto < 0.85; dano += arma.dano * PVP * (p ? PIERNA : 1) * caida; if (p) pie++; else cue++; }
  }
  return { dano, zona: cab ? 'cabeza' : pie > cue ? 'pierna' : 'cuerpo' };
}
