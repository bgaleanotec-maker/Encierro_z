// Zombis: tipos, generación, movimiento, impacto y dibujo procedimental.
import { cam, proyectar, direccionPantalla, OJO, luzAmbiente } from './world.js';
import { wrap, aim } from './aim.js';
import { sangre, impactoSuelo, marcaImpacto, danoDesde, Des } from './fx.js';
import { haptico } from './fx-haptics.js';
import { sfxPisada } from './audio.js';
import { settings } from './settings.js';
import * as FJ from './fisica-juego.js';
import { sombras } from './rendimiento.js';

// temblor por las pisadas de los brutos (píxeles). Ya no mueve el mundo (marea si la imagen de la cámara
// se queda quieta): game.js lo pasa al arma al 30 % (comodo.js), y se apaga con el ajuste "Temblor de pantalla".
let temblor = 0;
export function temblar(k) { temblor = Math.max(temblor, k); }
export function temblorActual() { return settings.temblor !== false ? temblor : 0; }

export const TIPOS = {
  walker: { id: 'walker', hp: 60, vel: 1.35, alto: 1.78, ancho: 0.52, dano: 10, ataque: 1.2, puntos: 100, empujeRes: 1 },
  runner: { id: 'runner', hp: 40, vel: 3.3, alto: 1.62, ancho: 0.46, dano: 7, ataque: 0.85, puntos: 150, empujeRes: 0.8 },
  brute:  { id: 'brute',  hp: 220, vel: 0.85, alto: 2.3, ancho: 0.86, dano: 22, ataque: 1.6, puntos: 500, empujeRes: 0.3 },
};

// Ajustes del escenario y del cuarto (los pone escenarios.js en cada cuadro).
// sala: modo cámara a escala de cuarto. limite(yaw): distancia máxima (la pared);
// aparicion(yaw, rnd): distancia al aparecer; puerta(): dirección preferida o null.
export const mundo = {
  sala: false, limite: null, aparicion: null, puerta: null,
  // muebles reales del cuarto (cuarto/muebles.js): ponen al que sale en un lugar libre y lo hacen rodear. null = no hay
  salida: null, rodear: null,
  velMult: 1, calma: 1, rangoMin: 0, bata: 0, ocultar: false, desvanecerPies: false,
  // Arco de aparición contra el mareo (comodo.js): frente = yaw fijo de la partida (null = sin fijar),
  // arco = medio ángulo máximo (Math.PI = todo alrededor). Lo pone game.js al empezar la partida.
  frente: null, arco: Math.PI,
  // sin cámara, en un lugar 3D: acomodar(e, cabe) corre al que va a salir a un rumbo despejado (mundo3d/vista.js)
  acomodar: null,
  cabeza: 1, frena: null, // mejoras de la partida (mejoras.js): daño a la cabeza y frena(d), cuánto se frena el que está cerca
  apura: 1, // los últimos de la oleada, si quedaron lejos, vienen más rápido (game.js)
  restos: false, // los cuerpos se quedan en el piso: solo donde el jugador no camina (Zombis)
};

function limitado() { return mundo.frente !== null && mundo.frente !== undefined && mundo.arco < Math.PI - 1e-3; }
function dentroDelArco(a, margen) { return !limitado() || Math.abs(wrap(a - mundo.frente)) <= mundo.arco + (margen || 0); }

const MAX = 40;
const pool = [];
export const enemigos = []; // activos (vivos o cayendo), ordenados lejos -> cerca al dibujar
for (let i = 0; i < MAX; i++) pool.push({});

const tmp = { x: 0, y: 0, d: 0, s: 0 };
const tmp2 = { x: 0, y: 0, d: 0, s: 0 };
const dir = { r: 0, u: 0, d: 0 };

export function limpiar() {
  restos.length = 0;
  while (enemigos.length) { const e = enemigos.pop(); if (e.rag) FJ.soltarCaida(e.rag); e.rag = null; pool.push(e); }
}

// Los cuerpos ya quietos se quedan un rato en el piso: una sola foto de cómo quedaron, que se copia en cada cuadro.
const restos = [], RESTOS = 5, QUEDAN = 10, SE_VA = 0.9; // cuántos a la vez, cuántos segundos y en cuánto se desvanecen
/** Para pruebas: cuántos cuerpos quedan en el piso. */
export function cuantosRestos() { return restos.length; }
function dejarRestos() {
  for (let i = enemigos.length - 1; i >= 0; i--) {
    const e = enemigos[i]; if (!e.muerto || e.tm < (e.rem ? e.rem.dura - 0.75 : 1.65) || e.tm > 90 || !e.vis || (e.rem && (e.rem.quema || e.rem.roto > 0)) || e.T.id === 'garra') continue;
    const r = capaZombi.recorte(e); if (!r) continue; // si no se ve entero, se desvanece como siempre
    if (restos.length >= RESTOS) { let v = null, n = 0; for (const x of restos) if (x.t < QUEDAN - SE_VA) { n++; if (!v || x.t > v.t) v = x; } if (v && n >= RESTOS) v.t = QUEDAN - SE_VA; if (restos.length > RESTOS + 2) { e.tm = 99; continue; } }
    restos.push({ img: r.img, x: (r.x - e.sx) / (e.s / e.est), y: (r.y - e.sy) / (e.s / e.est), w: r.w / (e.s / e.est), h: r.h / (e.s / e.est), wx: e.wx, wz: e.wz, a: e.a, d: e.d, T: e.T, A: copiaApoyo(e), t: 0, prof: 0, seed: e.seed, como: e.como, rem: e.rem, t0: e.tm }); e.tm = 99; // ya no hace falta la figura
  }
}
const copiaApoyo = (e) => { const A = capaZombi.apoyo ? capaZombi.apoyo(e) : null; return A ? Float32Array.from(A) : null; };
const pr = { x: 0, y: 0, s: 0, z: 0 };
function dibujarResto(ctx, r) {
  if (!proyectar(r.wx, -OJO, r.wz, pr, 0.3)) return; const al = Math.min(1, (QUEDAN - r.t) / SE_VA), s = pr.s; if (al <= 0) return;
  if (pr.x + (r.x + r.w) * s < 0 || pr.x + r.x * s > cam.W) return;
  charco(ctx, r, r.t0 + r.t, al, r.A); if (sombras()) sombraPiso(ctx, r, al, 0.8, r.A);
  ctx.globalAlpha = al; ctx.drawImage(r.img, pr.x + r.x * s, pr.y + r.y * s, r.w * s, r.h * s); ctx.globalAlpha = 1;
}

/** ¿Hay un zombi en pie bajo este punto de la pantalla? */
export function bajo(px, py) { for (const e of enemigos) if (!e.muerto && e.on && px > e.bx0 && px < e.bx1 && py > e.hy - e.hr && py < e.by1) return true; return false; }

export function vivos() {
  let n = 0;
  for (let i = 0; i < enemigos.length; i++) if (!enemigos[i].muerto) n++;
  return n;
}

const numero = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// Qué cabeza y qué ropa le toca a cada uno: [cabeza, pintura]. La malla es la misma; una segunda tirada cambia la cabeza o la ropa y da más parejas.
const CABEZAS = ['cabeza', 'cabezaB', 'cabezaC', 'cabezaD'], CAMINANTES = [['cabeza', ''], ['cabezaB', 'oficina'], ['cabezaD', 'militar'], ['cabezaC', 'obrero'], ['cabezaB', ''], ['cabeza', 'oficina'], ['cabezaC', 'militar'], ['cabezaB', 'corredor'], ['cabezaD', 'obrero'], ['cabezaC', 'corredor']];
const CORREDORES = ['cabeza', 'cabezaC', 'cabezaB', 'cabezaC'];
export function aspecto(id, seed, bata) {
  if (id === 'brute') return ['cabezaD', 'bruto']; if (bata) return ['cabeza', 'hospital'];
  if (id === 'runner') { const r = numero(seed + 5); return [CORREDORES[(numero(seed) * 4) | 0], r < 0.3 ? 'militar' : r > 0.82 ? 'obrero' : 'corredor']; }
  const a = CAMINANTES[(numero(seed + 3) * CAMINANTES.length) | 0]; return numero(seed + 31) < 0.6 ? a : [CABEZAS[(numero(seed + 32) * 4) | 0], a[1]];
}
/** Cuál de las cinco maneras de andar le toca (armas3d/poses.js: ANDAR). */
export const manera = (seed) => Math.floor(((seed * 17.31 + 0.13) % 1) * 5);
/** Una semilla que no repita la pinta ni la manera de andar de los que ya están en pie. */
function semillaLibre(id, bata) {
  let mejor = 0, pm = 99; for (let k = 0; k < 8 && pm > 0; k++) {
    const s = Math.random(), [c, r] = aspecto(id, s, bata), m = manera(s), t = numero(s + 21); let p = 0;
    for (const o of enemigos) if (!o.muerto && o.T.id === id) { const [c2, r2] = aspecto(id, o.seed, o.bata); p += (r2 === r ? (c2 === c ? 4 : 0.6) : 0) + (manera(o.seed) === m ? 1 : 0) + (r2 === r && Math.abs(numero(o.seed + 21) - t) < 0.2 ? 1 : 0); }
    if (p < pm) { pm = p; mejor = s; }
  }
  return mejor;
}
// Metros que avanza en un ciclo de dos pasos: con esto el pie que apoya no patina.
const CICLO = { walker: 1.24, runner: 2.0, brute: 1.55 };
/** grupo: el rumbo ya viene escogido (ritmo.js); aquí solo se deja dentro del frente. */
export function generar(tipo, yawCentro, rango, dMin, dMax, grupo) {
  const e = pool.pop();
  if (!e) return null;
  const T = TIPOS[tipo] || TIPOS.walker;
  e.T = T;
  const pu = mundo.puerta ? mundo.puerta() : null;
  let r = Math.max(rango, mundo.rangoMin), c = yawCentro;
  if (grupo) { if (limitado()) { const q = mundo.arco - r; c = mundo.frente + Math.max(-Math.max(0, q), Math.min(Math.max(0, q), wrap(c - mundo.frente))); r = Math.min(r, mundo.arco); } } else if (limitado()) { r = Math.min(r, mundo.arco); c = mundo.frente; } // al frente de la partida, no alrededor
  if (pu !== null && pu !== undefined && dentroDelArco(pu) && Math.random() < 0.65) e.a = wrap(pu + (Math.random() * 2 - 1) * 0.08); // entra por la puerta
  else e.a = wrap(c + (Math.random() * 2 - 1) * r);
  e.d = mundo.sala && mundo.aparicion ? mundo.aparicion(e.a, Math.random()) : dMin + Math.random() * (dMax - dMin);
  if (!mundo.sala && mundo.acomodar && e.d > 6) mundo.acomodar(e, dentroDelArco);
  if (mundo.sala && mundo.salida) mundo.salida(e);
  e.entra = mundo.sala ? 0.6 : 0; // aparece desde la pared (se desvanece hacia adentro)
  e.bata = Math.random() < mundo.bata;
  e.hp = T.hp;
  e.fase = Math.random() * 6.28;
  e.sw = Math.random() * 6.28;
  e.seed = semillaLibre(T.id, e.bata); e.est = 0.95 + 0.10 * numero(e.seed + 41); // estatura: cinco por ciento más o menos, y la zona de tiro con ella
  e.flash = 0;
  e.muerto = false;
  e.tm = 0;
  e.lado = Math.random() < 0.5 ? -1 : 1;
  e.atk = 0.4 + Math.random() * 0.5;
  e.lunge = 0;
  e.gem = 1 + Math.random() * 5;
  e.aturdido = 0;
  e.on = false;
  e.vis = false;
  e.ropa = (Math.random() * 3) | 0;
  e.tilt = (Math.random() - 0.5) * 0.35;
  e.pacifico = false; e.titere = false;
  e.golpe = 0; e.golpeLado = 1; e.golpeCab = false; e.muerteCab = false; e.her = null; e.como = null; e.rem = null; e.re = null;
  e.pierna = false; e.brazo = false; // heridas por zona (combate v2): cojea / pega más suave
  e.kvx = 0; e.kvz = 0;  // empuje (m/s en el piso) que se frena solo: retroceso al recibir un tiro o una explosión
  e.kx = 0; e.kz = 0;    // empuje al morir (para la caída con física)
  e.rag = null;          // muñeco de 3 puntos mientras cae (fisica-juego.js); false = sin cupo
  // solo para verse bien: anda (radianes) avanza con lo que de verdad camina, no con el reloj (armas3d/poses.js)
  e.anda = e.fase; e.ciclo = CICLO[T.id] * (0.92 + 0.16 * ((e.seed * 5.3) % 1)); e.zan = e.ciclo; e.quieto = 0; e.gira = 0; e.amaga = 0; e.va = 0; e.rodea = 0; e.traba = 0;
  e.mira = e.miraP = 0; e.sep = 0; e.vm = T.vel * 0.8; e.trop = 0; e.tropT = 3 + 9 * numero(e.seed + 43); e.cojea = 0; e.malo = numero(e.seed + 47) < 0.5 ? -1 : 1; e.rod = -1; e.hunde = 0; e.atras = 0; e.turno = false; e.cede = 0;
  enemigos.push(e);
  return e;
}

/** Zombi que lleva otro jugador (Infección): infeccion.js le pone a, d y fase; aquí solo se anima, se dibuja y cae. */
export function titere() {
  const e = generar('walker', 0, 0, 10, 10);
  if (e) { e.titere = true; e.entra = 0; }
  return e;
}

// Zombis: camina a tirones, parejo con el paso (arranca sobre la pierna buena), la cadencia sube y baja despacio y de vez en
// cuando tropieza. Todo promedia lo mismo que antes: no llegan ni antes ni después (tests/armas/zombis.mjs).
const TROPIEZO = 0.8, RODILLA = 1.35;
function ritmo(e, dt) {
  const w = e.T.id === 'walker', b = e.pierna ? (w ? 0.55 : 0.35) : w ? 0.38 : 0; let k = w ? 0.8365 : 1;
  if (b) k *= (1 - b * Math.cos(e.anda - 1.9 + (ladoMalo(e) < 0 ? Math.PI : 0))) / Math.sqrt(1 - b * b);
  if (w) { const s = e.seed * 50; k *= 1 + 0.13 * Math.sin(e.fase * 0.21 + s) + 0.07 * Math.sin(e.fase * 0.094 + s * 2.3); }
  if (e.trop > 0) { e.trop = Math.max(0, e.trop - dt); k *= 1 + 0.5 * Math.sin((1 - e.trop / TROPIEZO) * 6.2832); }
  else if (w && e.d > 2.6 && (e.tropT -= dt) <= 0) { e.tropT = 6 + 9 * numero(e.seed + e.fase); if (!e.pierna && !e.re) e.trop = TROPIEZO; }
  return k;
}
/** La pierna que arrastra: la herida o, si no, la que le tocó. 1 a su derecha, -1 a su izquierda. */
const ladoMalo = (e) => (e.pierna && e.cojea) || e.malo;
/** Un tiro en la pierna lo manda sobre esa rodilla: cae con su peso, se queda un momento y se para. */
function rodilla(e, dt) {
  if (e.rod < 0) { e.hunde = 0; return; } const s = (e.rod += dt); if (s > RODILLA) { e.rod = -1; e.hunde = 0; return; }
  const sube = Math.max(0, Math.min(1, (s - 0.62) / (RODILLA - 0.62))); e.hunde = Math.min(1, (s + 0.05) ** 2 * 11) * (1 - sube * sube * (3 - 2 * sube));
}
const sigue = (e, dt) => { // la cabeza te busca con retraso y hasta donde da el cuello; el pecho, menos y más tarde
  const g = Math.max(-0.95, Math.min(0.95, -e.gira)); e.mira += (g - e.mira) * (1 - Math.exp(-dt * 3.2)); e.miraP += (g - e.miraP) * (1 - Math.exp(-dt * 1.6));
};

/** Lo que se ve al caminar. v: m/s hacia el jugador; lat: m/s de lado. No cambia dónde está. */
function andar(e, v, lat, dt) {
  const k = Math.max(0.76, Math.min(1.1, 0.7 + 0.3 * v / e.T.vel)); // más despacio, pasos más cortos
  e.ciclo += (e.zan * k - e.ciclo) * Math.min(1, dt * 0.8); // a tirones: el largo del paso sigue a la velocidad media, que si no el pie patina
  e.vm += (v - e.vm) * Math.min(1, dt * (v < 0.05 ? 8 : 1)); const r = Math.hypot(v, lat); e.anda += r * dt * 6.2832 / e.ciclo;
  e.quieto += ((r < 0.12 ? 1 : 0) - e.quieto) * (1 - Math.exp(-dt * 8));
  e.gira += ((r < 0.12 ? 0 : Math.max(-1.1, Math.min(1.1, Math.atan2(lat, Math.max(0.5, e.vm))))) - e.gira) * (1 - Math.exp(-dt * 7)); // mira hacia donde va
}

// Lo que hay en pie delante (barriles, cajas, muros): le da la vuelta por el lado más corto en vez de atravesarlo.
const RO = { lat: 0, freno: 1 };
function rodear(e, v, dt) {
  RO.lat = 0; RO.freno = 1; const M = Des.m, L = M && M.cosas; if (!L || !L.length || !(v > 0)) { e.rodea = e.traba = 0; return RO; }
  if (e.traba > 1.2) { if ((e.traba += dt) < 3) return RO; e.traba = 0; } // no encontró por dónde: sigue derecho, que nadie se quede atascado
  let i1 = 0, i0 = 0, choca = false, cerca = 9; const ve = 1.5 + v * 0.6;
  for (let n = 0; n < 3; n++) for (const o of L) { // tramo tapado, sumando los vecinos que no dejan pasar entre los dos
    if (o.roto) continue; const q = M.aqui(o.x, o.z), d = Math.hypot(q.x, q.z), hueco = e.d - d; if (d < 1.5 || hueco < -0.35 || hueco > ve) continue;
    const da = wrap(Math.atan2(q.x, q.z) - e.a), m = (o.T.ancho / 2 + Math.max(0.35, e.T.ancho * 0.62)) / d, a = da - m, b = da + m;
    if (!choca ? a < 0 && b > 0 : a < i1 && b > i0) { if (choca) { i0 = Math.min(i0, a); i1 = Math.max(i1, b); } else { i0 = a; i1 = b; choca = true; } cerca = Math.min(cerca, hueco); }
  }
  if (!choca) { e.rodea = 0; e.traba = Math.max(0, e.traba - dt); return RO; }
  let s = e.rodea || (i1 < -i0 ? 1 : -1); // el lado que escogió no lo cambia a mitad de camino
  if (limitado()) { const x = wrap(e.a - mundo.frente), t = mundo.arco + 0.13; if (s > 0 ? x + i1 > t : x + i0 < -t) { if (s > 0 ? x + i0 >= -t : x + i1 <= t) s = -s; else { e.traba = 1.3; return RO; } } }
  e.rodea = s; const falta = (s > 0 ? i1 : -i0) * e.d; // metros de lado
  RO.lat = s * Math.max(0.35 * v, Math.min(1.1 * v, falta / Math.max(0.3, cerca - 0.3) * v * 1.25)); RO.freno = cerca < 0.45 && falta > 0.12 ? 0 : Math.sqrt(Math.max(0.15, 1 - (RO.lat / v) ** 2 * 0.8));
  if (!RO.freno) e.traba += dt; return RO;
}

// Turnos: dos no pegan en el mismo instante. El que iba a coincidir espera un poco con el brazo arriba y descuenta esa
// espera de su siguiente golpe: pegan igual de seguido que antes, pero cada zarpazo se ve venir.
export const AVISO = 0.42; const ENTRE = 0.24, CEDE = 0.45; let reloj = 0, libre = 0;
function turno(e) {
  e.turno = true; if (libre > reloj + 2) libre = 0; const pega = reloj + Math.max(0, e.atk), esp = Math.min(CEDE, Math.max(0, libre - pega)); // partida nueva: el reloj no importa
  e.atk += esp; e.cede = esp; libre = Math.max(libre, pega + esp) + ENTRE;
}

// Actualiza movimiento. cb.atacar(e) cuando golpean; cb.gemido(e, pan, vol)
export function actualizar(dt, t, cb, pacificos) {
  temblor *= Math.exp(-dt * 9); reloj += dt;
  for (let i = restos.length - 1; i >= 0; i--) if ((restos[i].t += dt) > QUEDAN) restos.splice(i, 1);
  for (let i = enemigos.length - 1; i >= 0; i--) {
    const e = enemigos[i];
    if (e.flash > 0) e.flash -= dt;
    if (e.re && (e.re.s += dt) > 1.1) e.re = null;
    if (e.muerto) {
      if (e.rag === null) caer(e);
      else if (e.rag) { // el cuerpo cae y se desliza con la física: los pies mandan dónde queda
        const P = e.rag.pies;
        e.a = Math.atan2(P.x, P.z); e.d = Math.max(0.6, Math.hypot(P.x, P.z));
      }
      e.tm += dt;
      if (e.tm > (capaZombi.cuadro ? (e.rem ? e.rem.dura : 2.4) : 1.7)) { enemigos.splice(i, 1); if (e.rag) FJ.soltarCaida(e.rag); e.rag = null; pool.push(e); }
      continue;
    }
    if (e.titere) {
      if (e.golpe > 0) e.golpe -= dt;
      if (e.lunge > 0) e.lunge -= dt;
      andar(e, e.va, 0, dt); sigue(e, dt); // va: su velocidad de verdad (infeccion.js)
      e.gem -= dt;
      if (e.gem <= 0) { e.gem = 3 + Math.random() * 4; if (e.d < 24) cb.gemido(e, Math.sin(wrap(e.a - cam.yaw)), 0.5 * (1 - e.d / 26)); }
      continue;
    }
    if (e.kvx || e.kvz) empujar(e, dt);
    const T = e.T;
    let v = T.vel * mundo.velMult * mundo.calma * (mundo.apura > 1 && e.d > 7 ? mundo.apura : 1);
    if (mundo.frena) v *= mundo.frena(e.d);
    if (e.entra > 0) { e.entra -= dt; v = 0; }
    if (e.golpe > 0) e.golpe -= dt;
    if (e.aturdido > 0) { e.aturdido -= dt; v *= 0.25; }
    if (e.pierna) v *= 0.55; // tiro en la pierna: cojea
    rodilla(e, dt); let cojera = ritmo(e, dt);
    if (e.hunde > 0.02) { e.atras += v * cojera * e.hunde * dt; cojera *= 1 - e.hunde; } // de rodillas no avanza, y luego recupera lo que dejó de andar
    else if (e.atras > 0) { e.atras -= 0.3 * v * cojera * dt; cojera *= 1.3; }
    const s0 = Math.sin(e.anda); let va = 0, vl = 0;
    e.fase += dt * (T.id === 'runner' ? 9 : T.id === 'brute' ? 3.2 : 4.2);
    if (e.d > 1.15) {
      va = v * cojera; const ro = rodear(e, va, dt), v0 = va; va *= ro.freno; e.d -= va * dt;
      if (e.d < 1.15) e.d = 1.15;
      let lat = (T.id === 'runner' ? 1.2 : 0.45) * (0.68 * Math.sin(t * (T.id === 'runner' ? 1.7 : 0.8) * (0.8 + 0.4 * numero(e.seed + 45)) + e.sw) + 0.32 * (e.sw > 3.14 ? 1 : -1)); if (ro.lat) lat = ro.lat; lat *= 1 - e.hunde; // viene en arco, cada uno a su compás
      e.a = wrap(e.a + (lat / Math.max(2, e.d)) * dt); if (v0) vl = lat * e.d / Math.max(2, e.d);
      if (mundo.rodear && va > 0) { const a0 = e.a; mundo.rodear(e, dt, va); vl += wrap(e.a - a0) * e.d / dt; } // un mueble de verdad: lo que camina de lado también mueve los pies
    } else if (!pacificos) {
      e.atk -= dt; if (!e.turno && e.atk <= AVISO) turno(e);
      if (e.atk <= 0) {
        e.atk = T.ataque - e.cede; e.cede = 0; e.turno = false;
        e.lunge = 0.35;
        danoDesde(e.a, T.id === 'brute' ? 1.25 : 1);
        haptico('golpe');
        cb.atacar(e);
      }
    }
    // avisa el zarpazo: alza el brazo antes de pegar (poses.js)
    const am = e.d <= 1.15 && !pacificos && e.lunge <= 0 ? Math.max(0, 1 - e.atk / AVISO) : 0;
    if (e.lunge <= 0) e.amaga = am > e.amaga ? Math.min(am, e.amaga + dt * 6) : Math.max(am, e.amaga - dt * 5);
    andar(e, va, vl + e.sep, dt); sigue(e, dt);
    if (T.id === 'brute' && !e.pacifico && !pacificos && (s0 < 0) !== (Math.sin(e.anda) < 0) && e.d > 1.2) {
      // pisada del bruto: retumba más cuanto más cerca
      const k = Math.max(0, 1 - e.d / 16);
      if (k > 0) {
        temblor = Math.max(temblor, 7 * k);
        sfxPisada(Math.sin(wrap(e.a - cam.yaw)), 0.15 + 0.6 * k, e);
        if (k > 0.55) haptico('pisada');
      }
    }
    if (e.lunge > 0 && (e.lunge -= dt) <= 0) e.amaga = 0;
    e.gem -= dt;
    if (e.gem <= 0) {
      e.gem = 2.5 + Math.random() * 5;
      if (e.d < 24) cb.gemido(e, Math.sin(wrap(e.a - cam.yaw)), 0.45 * (1 - e.d / 26));
    }
  }
  // separación para que no se encimen: se abren caminando de lado, no de un salto (e.sep: a cuántos m/s)
  for (let i = 0; i < enemigos.length; i++) enemigos[i].sep = 0;
  for (let i = 0; i < enemigos.length; i++) {
    const a = enemigos[i];
    if (a.muerto || a.titere) continue;
    for (let j = i + 1; j < enemigos.length; j++) {
      const b = enemigos[j];
      if (b.muerto || b.titere) continue;
      if (Math.abs(a.d - b.d) > 0.9) continue;
      const da = wrap(a.a - b.a);
      const sep = (a.T.ancho + b.T.ancho) * 0.6 / Math.max(1.5, (a.d + b.d) * 0.5);
      if (Math.abs(da) < sep) {
        const f = (sep - Math.abs(da)) * 0.5, s = da >= 0 ? 1 : -1, m = (e) => Math.min(f, Math.max((e.T.id === 'runner' ? 1.5 : 0.8) * dt / Math.max(1.15, e.d), f > sep * 0.3 ? f * 0.10 : 0)) * s, pa = m(a), pb = m(b);
        a.a = wrap(a.a + pa); b.a = wrap(b.a - pb); a.sep += pa * a.d / dt; b.sep -= pb * b.d / dt;
      }
    }
  }
  // zigzag y separación no los sacan del frente (contra el mareo, comodo.js)
  if (limitado()) {
    const lim = mundo.arco + 0.15;
    for (let i = 0; i < enemigos.length; i++) {
      const e = enemigos[i];
      if (e.muerto) continue;
      const da = wrap(e.a - mundo.frente);
      if (Math.abs(da) > lim) e.a = wrap(mundo.frente + (da > 0 ? lim : -lim));
    }
  }
  if (mundo.sala && mundo.limite) {
    for (let i = 0; i < enemigos.length; i++) limitar(enemigos[i]);
  }
}

// Retroceso: el empuje de un tiro o de una explosión mueve al zombi unos cuadros y se frena (no se teletransporta).
function empujar(e, dt) {
  let X = Math.sin(e.a) * e.d, Zz = Math.cos(e.a) * e.d;
  X += e.kvx * dt; Zz += e.kvz * dt;
  const f = Math.exp(-dt * 8);
  e.kvx *= f; e.kvz *= f;
  if (Math.abs(e.kvx) + Math.abs(e.kvz) < 0.02) { e.kvx = 0; e.kvz = 0; }
  e.a = Math.atan2(X, Zz); e.d = Math.max(1.15, Math.min(30, Math.hypot(X, Zz)));
  limitar(e);
}
/** Empuje en el piso: velocidad inicial (m/s); recorre v/8 m en total. */
export function empujon(e, vx, vz) { e.kvx += vx; e.kvz += vz; }

// Al morir: muñeco de 3 puntos con el empuje del golpe (si no hay cupo, la animación de siempre).
function caer(e) {
  const X = Math.sin(e.a) * e.d, Zz = Math.cos(e.a) * e.d;
  let kx = e.kx, kz = e.kz;
  if (kx * kx + kz * kz < 0.5) { // sin empuje (p. ej. llegó por la red): cae hacia atrás y un poco de lado
    const s = Math.sin(e.a), c = Math.cos(e.a);
    kx = s * 1.1 + c * 0.5 * e.lado; kz = c * 1.1 - s * 0.5 * e.lado;
  }
  if (e.T.id === 'runner') { kx -= Math.sin(e.a) * 0.8; kz -= Math.cos(e.a) * 0.8; } // venía corriendo: la inercia lo frena
  if (capaZombi.cuadro) { e.rag = false; return; } // en 3D la caída es del cuerpo entero (armas3d/coreografia.js)
  e.rag = FJ.caida(X, Zz, e.T.alto, kx, kz) || false;
}

// Nunca más lejos que la pared del cuarto (modo cámara).
function limitar(e) {
  if (!mundo.sala || !mundo.limite || e.titere) return;
  const lim = mundo.limite(e.a);
  if (e.d > lim) e.d = lim;
}

function porProfundidad(a, b) { return b.prof - a.prof; }

const HUNDE = 0.265; // cuánto le baja la cabeza de rodillas, en partes de su alto: la cadera (armas3d/poses.js) y lo que se inclina
const HR = 0.064;
function encorvado(T) { return T.id === 'runner' ? 0.16 : T.id === 'brute' ? 0.04 : 0.02; }
function cabezaLocalY(T, alto) { return -(alto * 0.81 + alto * HR * 1.25) + encorvado(T) * 1.5; }

// Calcula posiciones en pantalla y formas de impacto. Llamar tras ponerCamara.
export function maquetar() {
  const W = cam.W, H = cam.H;
  for (let i = 0; i < enemigos.length; i++) {
    const e = enemigos[i];
    const T = e.T;
    const X = Math.sin(e.a) * e.d, Z = Math.cos(e.a) * e.d;
    e.wx = X; e.wz = Z;
    e.prof = X * cam.fx - OJO * cam.fy + Z * cam.fz;
    e.vis = false; e.on = false;
    if (!proyectar(X, -OJO, Z, tmp, 0.3)) continue;
    const em = e.lunge > 0 ? Math.sin(Math.min(1, e.lunge / 0.35) * Math.PI) : 0, alto = T.alto * (1 + 0.04 * em); // se echa encima y vuelve, sin salto de tamaño
    if (!proyectar(X, -OJO + alto * e.est * 0.93, Z, tmp2, 0.05)) continue;
    e.sx = tmp.x; e.sy = tmp.y; e.s = tmp.s * e.est; // todo lo suyo va en su escala: dibujo y zona de tiro
    e.sv = (tmp.y - tmp2.y) / (alto * 0.93);
    if (em) e.s *= 1 + 0.06 * em;
    e.vis = true;
    // formas de impacto
    const hr = alto * HR;
    e.hx = e.sx + (e.tilt * 0.05 + (capaZombi.cuadro ? 0.27 * Math.sin(e.gira) : 0)) * e.s; // la cabeza va adelante del cuerpo: si camina en diagonal, se ve de ese lado
    const ba = e.hunde && capaZombi.cuadro ? e.hunde * HUNDE * T.alto * e.sv : 0; // de rodillas, la zona de tiro baja con él
    e.hy = e.sy + cabezaLocalY(T, alto) * e.sv + ba;
    e.hr = hr * 1.45 * e.s;
    const w = T.ancho * 0.6 * e.s;
    e.bx0 = e.sx - w; e.bx1 = e.sx + w;
    e.by0 = e.sy - alto * 0.8 * e.sv + ba; e.by1 = e.sy;
    e.on = e.bx1 > 0 && e.bx0 < W && e.sy > 0 && e.hy - e.hr < H;
  }
  enemigos.sort(porProfundidad);
}

// Heridas que se quedan en el modelo 3D: dónde pegó, en metros sobre la figura de pie (x a su derecha, frente en -z). Las últimas cuatro.
function herir(e, zona, x, y, dano, px, py) {
  const r = 0.028 + Math.min(0.03, dano / 2500) + Math.random() * 0.012, l = x < 0 ? 1 : -1, c = (v, a, b) => Math.max(a, Math.min(b, v)); let h;
  if (zona === 'cabeza') h = [c(-x, -0.055, 0.055), 1.62 + Math.random() * 0.09, -0.10]; else if (zona === 'pierna') h = [l * 0.12, c(y * 1.78, 0.35, 0.85), -0.075];
  else if (zona === 'brazo') h = [l * 0.27, 1.27 + Math.random() * 0.05, -0.04]; else h = [c(-x, -0.15, 0.15), c(y * 1.78, 1.02, 1.42), -0.125];
  let q = null; try { q = capaZombi.toca && capaZombi.toca(e, px, py, zona); } catch (x) { /* queda en el sitio de siempre */ } if (q) h = q; // en 3D, justo donde pegó
  h.push(r, !!q); if (!e.her) e.her = []; if (e.her.length > 3) e.her.shift(); e.her.push(h);
}

const T_RODILLA = { walker: 1, runner: 1 }; // el bruto no se arrodilla por un tiro
// Un escopetazo de cerca llega con varios perdigones a la vez: ese sí los levanta.
function perdigon(e, dano) { return dano < 20 && e.d < 7; }
// Disparo en coordenadas de pantalla. Devuelve número de impactos.
// cb.impacto(e, cabeza, muerto, dano)
export function disparo(px, py, perfora, dano, empuje, cb) {
  let hits = 0;
  for (let i = enemigos.length - 1; i >= 0 && hits < perfora; i--) { // cerca -> lejos
    const e = enemigos[i];
    if (e.muerto || !e.vis || e.pacifico || e.titere) continue;
    const dx = px - e.hx, dy = py - e.hy;
    const cabeza = dx * dx + dy * dy <= e.hr * e.hr;
    const cuerpo = !cabeza && px >= e.bx0 && px <= e.bx1 && py >= e.by0 && py <= e.by1;
    if (!cabeza && !cuerpo) continue;
    hits++;
    // zona del cuerpo (combate v2): piernas debajo de la cadera, brazos a los lados del torso
    let zona = cabeza ? 'cabeza' : 'torso';
    if (!cabeza) {
      if (py > e.sy - (e.sy - e.by0) * 0.65) zona = 'pierna';
      else if (Math.abs(px - e.sx) > (e.bx1 - e.sx) * 0.66) zona = 'brazo';
    }
    if (zona === 'pierna') { if (!e.pierna || !e.cojea) e.cojea = px < e.sx ? 1 : -1; if (!e.pierna && e.rod < 0 && T_RODILLA[e.T.id] && e.d > 1.3) e.rod = 0; e.pierna = true; } else if (zona === 'brazo') e.brazo = true;
    const d = dano * (cabeza ? 2.2 * mundo.cabeza : zona === 'pierna' ? 0.75 : zona === 'brazo' ? 0.8 : 1);
    e.hp -= d;
    e.flash = Des.m ? 0.03 : 0.07; // con la destrucción, el golpe se ve en la sangre y el polvo, no en el blanco
    const ux = Math.sin(e.a), uz = Math.cos(e.a);
    empujon(e, ux * empuje * e.T.empujeRes * 8, uz * empuje * e.T.empujeRes * 8);
    e.aturdido = Math.max(e.aturdido, 0.12 * e.T.empujeRes + (cabeza ? 0.1 : 0));
    e.golpe = 0.22; e.golpeCab = cabeza;
    e.golpeLado = px < e.sx ? 1 : -1;
    { const f = Math.min(1, dano / 90 + empuje * 0.8); if (!e.re || e.re.s > 0.12 || f > e.re.f) e.re = { zona, lado: px < e.sx ? 1 : -1, f, s: 0, y: (e.sy - py) / Math.max(1, e.sy - e.by0) }; } // cómo lo acusa (armas3d/coreografia.js: acusar)
    herir(e, zona, (px - e.sx) / e.s, (e.sy - py) / e.sv / e.T.alto, dano, px, py);
    const hy = cabeza ? -OJO + e.T.alto * 0.88 : -OJO + e.T.alto * (0.45 + Math.random() * 0.3);
    const k = (e.d - 0.25) / e.d;
    sangre(e.wx * k, hy, e.wz * k, cabeza ? 16 : 8, e.wx / e.d, e.wz / e.d, cabeza);
    let murio = false;
    if (e.hp <= 0) {
      e.muerto = true; e.tm = 0; murio = true; e.muerteCab = cabeza; e.lado = e.golpeLado; e.como = { zona, fuerza: (empuje >= 0.3 ? 0.7 : perdigon(e, dano) ? 0.8 : empuje) }; // cómo cae (armas3d/coreografia.js)
      // cae hacia atrás (más con armas pesadas) y hacia el lado del golpe
      const v = (cabeza ? 1.5 : 1.0) + empuje * (Des.m ? 7 : 4); // con la destrucción, la escopeta y la magnum los mandan más lejos
      e.kx = ux * v - uz * 0.5 * e.golpeLado; e.kz = uz * v + ux * 0.5 * e.golpeLado;
    }
    marcaImpacto(cabeza, murio);
    if (cabeza) haptico('cabeza'); else if (murio) haptico('baja');
    cb.impacto(e, cabeza, murio, d, zona);
  }
  if (hits === 0) fallo(px, py, Math.max(0.6, Math.min(2.2, dano / 34)));
  return hits;
}

// Bala perdida: polvo y chispas donde el rayo toca el suelo.
function fallo(px, py, fuerza) {
  if (Des.m && Des.m.fallo(px, py, fuerza)) return;
  const a = (px - cam.cx) / cam.focal, b = -(py - cam.cy) / cam.focal;
  const dx = cam.fx + cam.rx * a + cam.ux * b;
  const dy = cam.fy + cam.uy * b;
  const dz = cam.fz + cam.rz * a + cam.uz * b;
  if (dy > -0.01) return;
  const t = OJO / -dy;
  if (t > 40) return;
  impactoSuelo(dx * t, -OJO, dz * t);
}

// ---------------------------------------------------------------- dibujo
const FOG = [12, 16, 18];
function mezcla(c, f) {
  return `rgb(${Math.round(c[0] + (FOG[0] - c[0]) * f)},${Math.round(c[1] + (FOG[1] - c[1]) * f)},${Math.round(c[2] + (FOG[2] - c[2]) * f)})`;
}
const BASE = {
  piel: [128, 140, 112], pielL: [168, 176, 146], pielD: [52, 62, 48],
  ropa: [[112, 108, 98], [96, 46, 40], [46, 56, 74]],
  ropaD: [[44, 42, 38], [40, 18, 16], [18, 22, 32]],
  pant: [46, 48, 54], pantD: [22, 22, 26],
  sangre: [92, 8, 10], boca: [16, 4, 4], cuenca: [6, 6, 5], diente: [176, 166, 132], pelo: [22, 20, 18],
  ojo: [236, 226, 150],
  bata: [150, 178, 172], bataD: [84, 106, 102], // bata de hospital
};
const NB = 6;
const PALS = [];
for (let b = 0; b <= NB; b++) {
  const f = b === NB ? 0 : (b / (NB - 1)) * 0.72;
  const flash = b === NB;
  const m = (c) => flash ? 'rgb(255,250,245)' : mezcla(c, f);
  PALS.push({
    flash,
    piel: m(BASE.piel), pielL: m(BASE.pielL), pielD: flash ? 'rgb(235,225,220)' : mezcla(BASE.pielD, f),
    ropa: BASE.ropa.map(m), ropaD: BASE.ropaD.map(c => flash ? 'rgb(230,225,220)' : mezcla(c, f)),
    pant: m(BASE.pant), pantD: flash ? 'rgb(225,220,215)' : mezcla(BASE.pantD, f),
    bata: m(BASE.bata), bataD: flash ? 'rgb(230,228,224)' : mezcla(BASE.bataD, f),
    sangre: flash ? 'rgb(255,200,200)' : mezcla(BASE.sangre, f * 0.6),
    boca: mezcla(BASE.boca, f * 0.3), cuenca: mezcla(BASE.cuenca, f * 0.25),
    diente: m(BASE.diente), pelo: mezcla(BASE.pelo, f * 0.5),
    ojo: BASE.ojo, ojoAlpha: 1 - f * 0.4,
    grad: null,
  });
}

function gradientes(ctx, pal, T) {
  if (!pal.grad) pal.grad = {};
  let g = pal.grad[T.id];
  if (g) return g;
  const hr = T.alto * HR;
  const head = ctx.createRadialGradient(-hr * 0.3, -hr * 0.5, hr * 0.1, 0, hr * 0.1, hr * 1.3);
  head.addColorStop(0, pal.pielL); head.addColorStop(0.55, pal.piel); head.addColorStop(1, pal.pielD);
  const w = T.ancho / 2;
  const torso = [];
  for (let k = 0; k < 3; k++) {
    const lg = ctx.createLinearGradient(-w, 0, w, 0);
    lg.addColorStop(0, pal.ropa[k]); lg.addColorStop(0.45, pal.ropa[k]); lg.addColorStop(1, pal.ropaD[k]);
    torso.push(lg);
  }
  const piel = ctx.createLinearGradient(-w * 1.2, 0, w * 1.2, 0);
  piel.addColorStop(0, pal.pielL); piel.addColorStop(0.5, pal.piel); piel.addColorStop(1, pal.pielD);
  const sockets = [];
  for (let k = -1; k <= 1; k += 2) {
    const rg = ctx.createRadialGradient(k * hr * 0.33, -hr * 0.04, hr * 0.02, k * hr * 0.33, -hr * 0.04, hr * 0.32);
    rg.addColorStop(0, 'rgba(3,2,2,1)'); rg.addColorStop(0.55, 'rgba(6,4,4,0.92)'); rg.addColorStop(1, 'rgba(10,8,6,0)');
    sockets.push(rg);
  }
  const H = T.alto;
  const sombraV = ctx.createLinearGradient(0, -H * 0.8, 0, -H * 0.45);
  sombraV.addColorStop(0, 'rgba(0,0,0,0)'); sombraV.addColorStop(1, 'rgba(0,0,0,0.4)');
  const bata = ctx.createLinearGradient(-w, 0, w, 0);
  bata.addColorStop(0, pal.bata); bata.addColorStop(0.5, pal.bata); bata.addColorStop(1, pal.bataD);
  g = { head, torso, piel, sockets, sombraV, bata };
  pal.grad[T.id] = g;
  return g;
}

function hash(s, k) { const x = Math.sin(s * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }

// Zombis en 3D (armas3d/figuras.js), apagados si nadie los pone. cuadro(lista, escala) los pinta todos de una
// vez; pintar(ctx, e) copia uno y dice si pudo. Si no puede o falla, sale el dibujo de siempre.
export const capaZombi = { cuadro: null, pintar: null, foto: null, piel: null, prepara: null, recorte: null, toca: null, apoyo: null, n: 0 }; // n: cuántos hay (para saber si hace falta cargarla)

// Otras figuras del mundo que se intercalan con los zombis por profundidad (rivales en Guerra con zombis):
// lista = figuras con .prof (misma medida que los zombis), pintar(ctx, figura). Sin esto, un rival lejano
// se pintaba encima de un zombi cercano. hecho = true cuando dibujar() ya las pintó en este cuadro.
export const intercalar = { lista: null, pintar: null, hecho: false };

export function dibujar(ctx) {
  if (mundo.ocultar) return;
  capaZombi.n = enemigos.length;
  if (capaZombi.cuadro) try { capaZombi.cuadro(enemigos, ctx.canvas ? ctx.canvas.width / cam.W : 1); } catch (err) { capaZombi.cuadro = capaZombi.pintar = null; try { console.warn('[figuras 3D] zombis apagados por un error:', err && err.message); } catch (e) { /* nada */ } }
  const k = luzAmbiente.contraste;
  const otras = intercalar.lista && intercalar.pintar ? intercalar.lista : null; // ordenadas de lejos a cerca
  let j = 0, m = 0;
  for (const r of restos) r.prof = r.wx * cam.fx - OJO * cam.fy + r.wz * cam.fz;
  if (restos.length > 1) restos.sort(porProfundidad);
  for (let i = 0; i < enemigos.length; i++) {
    const e = enemigos[i];
    if (!e.vis) continue;
    while (m < restos.length && restos[m].prof >= e.prof) dibujarResto(ctx, restos[m++]);
    if (otras) while (j < otras.length && otras[j].prof >= e.prof) intercalar.pintar(ctx, otras[j++]);
    if (k > 0.02 && !e.muerto) halo(ctx, e, k);
    if (mundo.desvanecerPies && !e.muerto && e.d < 2.4 && piesDesvanecidos(ctx, e)) continue;
    dibujarUno(ctx, e);
  }
  while (m < restos.length) dibujarResto(ctx, restos[m++]);
  if (mundo.restos && capaZombi.recorte && capaZombi.cuadro) dejarRestos();
  if (otras) { while (j < otras.length) intercalar.pintar(ctx, otras[j++]); intercalar.hecho = true; }
}

// Sobre un fondo oscuro (cámara con poca luz) un zombi oscuro se pierde: un halo claro y suave detrás de la
// silueta lo separa del fondo, como una luz de contorno. Un solo drawImage por zombi (sprite hecho una vez).
let spriteHalo = null;
function halo(ctx, e, k) {
  if (spriteHalo === null) {
    try {
      spriteHalo = document.createElement('canvas'); spriteHalo.width = spriteHalo.height = 64;
      const g = spriteHalo.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      r.addColorStop(0, 'rgba(205,220,230,0.9)'); r.addColorStop(0.55, 'rgba(190,205,215,0.45)'); r.addColorStop(1, 'rgba(180,195,205,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    } catch (err) { spriteHalo = false; }
  }
  if (!spriteHalo) return;
  const alto = Math.max(4, e.sy - e.hy + e.hr * 1.2), ancho = Math.max(4, e.T.ancho * 2.6 * e.s);
  ctx.save();
  ctx.globalAlpha = 0.32 * k * (e.entra > 0 ? 0.4 : 1);
  ctx.drawImage(spriteHalo, e.sx - ancho / 2, e.hy - e.hr - alto * 0.08, ancho, alto * 1.12);
  ctx.restore();
}

// Con la cámara real y un zombi muy cerca, la parte de abajo (pies y espinillas, que es donde
// más se nota que no hay piso dibujado) se desvanece un poco. Solo esa franja pasa por un lienzo aparte: copiar
// la pantalla entera por cada zombi cercano era lo que más llenaba al celular, justo cuando atacan.
let lienzoPies = null;
/** La memoria gráfica pudo perderse (segundo plano): se rehacen los dibujos guardados. */
export function rehacerDibujos() { lienzoPies = null; spriteHalo = null; }
function piesDesvanecidos(ctx, e) {
  const c = ctx.canvas;
  if (!c || !(c.width > 0) || typeof document === 'undefined') return false;
  const alto = e.T.alto * 0.32 * e.sv, y0 = Math.floor(e.sy - alto);
  // con el celular inclinado, el mundo dibujado gira y entra parte de lo que queda fuera
  const sobra = 8 + Math.abs(Math.sin(aim.roll)) * Math.max(cam.W, cam.H) * 0.5;
  if (y0 > cam.H + sobra) return false; // los pies no se ven: se dibuja directo
  const medio = e.T.ancho * (capaZombi.cuadro ? 4 : 1.25) * e.s; // en 3D el brazo estirado pasa por delante y más afuera
  const x0 = Math.floor(Math.max(-sobra, e.sx - medio)), x1 = Math.ceil(Math.min(cam.W + sobra, e.sx + medio));
  // hasta donde llega la mancha del piso, que sale hacia el jugador
  const kp = Math.max(0, 1 - e.T.ancho * 1.75 / e.d);
  const hayMancha = proyectar(e.wx * kp, -OJO, e.wz * kp, tmp, 0.1);
  const y1 = Math.ceil(Math.min(cam.H + sobra, hayMancha && !capaZombi.cuadro ? Math.max(tmp.y, e.sy + 0.35 * e.s) : cam.H + sobra));
  if (x1 <= x0 || y1 <= y0) return false;
  if (!lienzoPies) {
    if (lienzoPies === null) try { lienzoPies = document.createElement('canvas'); lienzoPies.id = 'lienzoPies'; } catch (err) { lienzoPies = null; }
    if (!lienzoPies || !lienzoPies.getContext) { lienzoPies = false; return false; }
  }
  const o = lienzoPies.getContext('2d');
  if (!o) return false;
  const esc = c.width / cam.W, w = Math.ceil((x1 - x0) * esc), h = Math.ceil((y1 - y0) * esc);
  if (lienzoPies.width < w || lienzoPies.height < h) { lienzoPies.width = Math.max(lienzoPies.width, Math.ceil(w / 64) * 64); lienzoPies.height = Math.max(lienzoPies.height, Math.ceil(h / 64) * 64); }
  o.setTransform(1, 0, 0, 1, 0, 0);
  o.globalCompositeOperation = 'source-over';
  o.globalAlpha = 1;
  o.clearRect(0, 0, w, h);
  o.setTransform(esc, 0, 0, esc, -x0 * esc, -y0 * esc);
  dibujarUno(o, e);
  const k = Math.min(0.7, Math.max(0, (2.4 - e.d) / 1.1) * 0.7);
  const gr = o.createLinearGradient(0, e.sy - alto, 0, e.sy);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(1, `rgba(0,0,0,${k.toFixed(3)})`);
  o.globalCompositeOperation = 'destination-out';
  o.fillStyle = gr;
  o.fillRect(x0, y0, x1 - x0, y1 - y0);
  o.globalCompositeOperation = 'source-over';
  // de la franja para arriba, directo (se encima 1 px para que no quede una raya)
  ctx.save();
  ctx.beginPath(); ctx.rect(-4 * cam.W, -4 * cam.H, 9 * cam.W, 4 * cam.H + y0 + 1); ctx.clip();
  dibujarUno(ctx, e);
  ctx.restore();
  ctx.drawImage(lienzoPies, 0, 0, w, h, x0, y0, w / esc, h / esc);
  return true;
}

// Sombra de contacto apoyada en el piso: manchas suaves proyectadas con la misma cámara que el zombi (perspectiva y giro
// correctos). En 3D van bajo cada pie de verdad, más claras si el pie sube, y bajo la pelvis, el pecho y la cabeza cuando el
// cuerpo está en el suelo (A: los puntos de figuras.js, x, z y alto de cada uno). Sin 3D, una ancha y dos donde irían los pies.
const qc = { x: 0, y: 0, d: 0, s: 0 }, ql = { x: 0, y: 0, d: 0, s: 0 }, qr = { x: 0, y: 0, d: 0, s: 0 };
let gradSombra = null, gradMancha = null, gradCharco = null;
// de cada punto: [radio, hasta qué alto hace sombra, fuerza]
const CONTACTO = [[0.27, 0.42, 1], [0.27, 0.42, 1], [0.54, 0.80, 1.2], [0.52, 0.80, 1.2], [0.28, 0.60, 0.9], [0.28, 0.50, 0.7], [0.28, 0.50, 0.7]];
function mancha(ctx, x, z, r, sa, ca, al) {
  if (al < 0.02 || !proyectar(x, -OJO, z, qc, 0.1) || !proyectar(x + ca * r, -OJO, z - sa * r, ql, 0.1) || !proyectar(x + sa * r, -OJO, z + ca * r, qr, 0.1)) return false;
  ctx.save(); ctx.transform(ql.x - qc.x, ql.y - qc.y, qr.x - qc.x, qr.y - qc.y, qc.x, qc.y); ctx.globalAlpha = al; ctx.fillStyle = gradSombra; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.2832); ctx.fill(); ctx.restore(); return true;
}
/** La sangre del que cayó: oscura, de borde disparejo, crece despacio debajo de donde le pegaron. Solo zombis. */
function charco(ctx, e, tm, al, A) {
  const t = tm - (e.rem ? 1.7 : 1.15); if (!A || t <= 0 || (e.rem && (e.rem.quema || e.rem.tipo.piedra))) return; const c = e.como && e.como.zona, i = c === 'cabeza' ? 16 : c === 'pierna' ? 8 : 12, D = Math.hypot(A[i], A[i + 1]) || 1, x = A[i] * (1 + 0.26 / D), z = A[i + 1] * (1 + 0.26 / D), a = e.seed * 40, /* un poco detrás: que salga de debajo del cuerpo */ sa = Math.sin(a), ca = Math.cos(a);
  const r = (0.10 + (0.30 + 0.16 * numero(e.seed + 61)) * (1 - Math.exp(-t / 2.6))) * (e.T.id === 'brute' ? 1.45 : 1); if (A[i + 2] > 0.5 || !proyectar(x, -OJO, z, qc, 0.1) || !proyectar(x + ca * r, -OJO, z - sa * r, ql, 0.1) || !proyectar(x + sa * r, -OJO, z + ca * r, qr, 0.1)) return;
  if (!gradCharco) { gradCharco = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [k, c] of [[0, 'rgba(14,2,2,1)'], [0.62, 'rgba(17,3,3,0.97)'], [1, 'rgba(25,6,5,0.45)']]) gradCharco.addColorStop(k, c); }
  ctx.save(); ctx.transform(ql.x - qc.x, ql.y - qc.y, qr.x - qc.x, qr.y - qc.y, qc.x, qc.y);
  for (let k = 0; k < 2; k++) { // un cerco tenue, lo que ya chupó el piso, y encima lo mojado
    const N = 11, p = (j) => (k ? 1 : 1.10) * (0.76 + 0.24 * numero(e.seed * 9 + (j % N))), X = (j) => Math.cos(j / N * 6.2832) * p(j), Y = (j) => Math.sin(j / N * 6.2832) * p(j);
    ctx.globalAlpha = al * (k ? 0.92 : 0.30); ctx.fillStyle = k ? gradCharco : 'rgb(22,7,6)'; ctx.beginPath(); ctx.moveTo((X(0) + X(N - 1)) / 2, (Y(0) + Y(N - 1)) / 2); for (let j = 0; j < N; j++) ctx.quadraticCurveTo(X(j), Y(j), (X(j) + X(j + 1)) / 2, (Y(j) + Y(j + 1)) / 2); ctx.fill();
  }
  ctx.restore(); ctx.globalAlpha = 1;
}
export function sombraPiso(ctx, e, alpha, a3 = 1, A = null) { // a3: menos fuerte si la figura 3D además proyecta la suya
  const T = e.T, X = e.wx, Z = e.wz, sa = Math.sin(e.a), ca = Math.cos(e.a);
  const r = T.ancho * 0.8;
  if (!gradSombra) {
    gradSombra = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [k, a] of [[0, 0.62], [0.2, 0.55], [0.4, 0.38], [0.6, 0.19], [0.8, 0.06], [1, 0]]) gradSombra.addColorStop(k, `rgba(0,0,0,${a})`);
    gradMancha = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradMancha.addColorStop(0, 'rgba(40,6,6,0.5)');
    gradMancha.addColorStop(0.6, 'rgba(30,6,6,0.22)');
    gradMancha.addColorStop(1, 'rgba(30,6,6,0)');
  }
  if (A) {
    const g = T.ancho > 0.7 ? 1.3 : 1, pie = Math.max(0, Math.min(1, (A[10] - 0.35) / 0.4)); // de pie: la sombra ancha entre los dos pies, que se va al caer
    mancha(ctx, (A[0] + A[4]) / 2, (A[1] + A[5]) / 2, 0.62 * g, sa, ca, 0.62 * pie * alpha * a3);
    for (let i = 0; i < CONTACTO.length; i++) { const [R, h, f] = CONTACTO[i], k = 1 - A[i * 4 + 2] / (h * g); if (k > 0) mancha(ctx, A[i * 4], A[i * 4 + 1], R * g * (1.25 - 0.25 * k), sa, ca, f * k * alpha * a3); }
  } else {
    if (!mancha(ctx, X, Z, r, sa, ca, alpha * a3)) return false;
    for (let s = -1; s <= 1; s += 2) mancha(ctx, X + ca * r * 0.34 * s, Z - sa * r * 0.34 * s, r * 0.36, sa, ca, alpha * a3 * 0.8);
  }
  if (mundo.sala && e.seed !== undefined && proyectar(X, -OJO, Z, qc, 0.1) && proyectar(X + ca * r, -OJO, Z - sa * r, ql, 0.1) && proyectar(X + sa * r, -OJO, Z + ca * r, qr, 0.1)) { // mancha arrastrada hacia el jugador
    ctx.save();
    ctx.transform(ql.x - qc.x, ql.y - qc.y, qr.x - qc.x, qr.y - qc.y, qc.x, qc.y);
    ctx.globalAlpha = alpha * 0.8;
    ctx.fillStyle = gradMancha;
    ctx.translate((e.seed - 0.5) * 0.5, -0.9);
    ctx.scale(0.55, 1.1);
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.2832); ctx.fill();
    ctx.restore();
  }
  return true;
}

function dibujarUno(ctx, e) {
  const T = e.T;
  const bucket = e.flash > 0 ? NB : Math.max(0, Math.min(NB - 1, ((e.d - 4) / 4.5) | 0));
  const pal = PALS[bucket];
  const g = gradientes(ctx, pal, T);
  let alpha = e.d > 12 ? Math.max(0.55, 1 - (e.d - 12) / 30) : 1;
  let sv = e.sv;
  let rot = 0;
  let dy = 0;
  if (e.muerto && e.rag) {
    // caída con física: el muñeco dice cuánto y hacia dónde se inclina el cuerpo
    const r = FJ.leerCaida(e.rag);
    const lat = r.dx * cam.rx + r.dz * cam.rz;             // + = hacia la derecha de la pantalla
    const h = Math.hypot(cam.fx, cam.fz) || 1;
    const fw = (r.dx * cam.fx + r.dz * cam.fz) / h;         // + = se aleja de la cámara
    rot = r.ang * lat + (e.muerteCab ? e.lado * Math.min(1, e.tm * 3) * 0.08 : 0);
    sv *= Math.max(0.1, Math.cos(r.ang * Math.abs(fw))) * Math.max(0.55, Math.min(1, r.alto / (T.alto * 0.87) + 0.25 * Math.abs(lat)));
    if (e.tm > 1.0) alpha *= Math.max(0, 1 - (e.tm - 1.0) / 0.7);
  } else if (e.muerto) {
    // cae: se dobla, gira hacia un lado, rebota un poco y se desvanece
    const dur = e.muerteCab ? 0.55 : 0.75;
    const k = Math.min(1, e.tm / dur);
    const rebote = k >= 1 ? Math.max(0, Math.sin(Math.min(1, (e.tm - dur) / 0.22) * Math.PI)) * 0.06 : 0;
    sv *= Math.max(0.12, Math.cos(k * k * 1.45)) + rebote;
    rot = e.lado * (k * k) * 0.55;
    if (e.tm < 0.12) dy = -Math.sin(e.tm / 0.12 * Math.PI) * 0.04 * e.s;
    const va = capaZombi.cuadro ? (e.rem ? e.rem.dura - 0.65 : 1.75) : 1.0; if (e.tm > va) alpha *= Math.max(0, 1 - (e.tm - va) / 0.65);
  } else if (e.golpe > 0) {
    // tambaleo al recibir un disparo
    const k = e.golpe / 0.22;
    const q = Math.sin((1 - k) * Math.PI) * k;
    rot = e.golpeLado * q * (e.golpeCab ? 0.16 : 0.1);
    sv *= 1 - q * 0.04;
    dy = -q * 0.05 * e.s;
  }
  if (e.entra > 0) alpha *= 1 - e.entra / 0.6;
  if (alpha <= 0.01) return;
  if (e.muerto && capaZombi.apoyo) charco(ctx, e, e.tm, alpha, capaZombi.apoyo(e));
  // sombra en el piso, en perspectiva
  if (!(sombras() && sombraPiso(ctx, e, alpha, capaZombi.cuadro ? 0.8 : 1, capaZombi.apoyo ? capaZombi.apoyo(e) : null))) {
    const rx = T.ancho * 0.85 * e.s;
    const ry = rx * Math.max(0.08, Math.min(0.5, OJO / e.d * 0.4));
    ctx.globalAlpha = 0.38 * alpha;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(e.sx, e.sy, rx, ry, 0, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = alpha;
  if (capaZombi.pintar && capaZombi.pintar(ctx, e)) { ctx.globalAlpha = 1; return; }

  ctx.save();
  ctx.translate(e.sx, e.sy + dy);
  if (rot) ctx.rotate(rot);
  ctx.scale(e.s, sv);
  if (capaZombi.foto && capaZombi.foto(ctx, e)) { ctx.restore(); ctx.globalAlpha = 1; return; } // foto del modelo 3D (armas3d/fotos.js)

  const H = T.alto, w = T.ancho / 2, ph = e.fase;
  const bob = Math.abs(Math.sin(ph)) * 0.03 * (T.id === 'runner' ? 2 : 1);
  const hipY = -H * 0.52 - bob;
  const enc = encorvado(T);
  const shY = -H * 0.81 - bob + enc * 0.5;
  const sway = Math.sin(ph * 0.5) * 0.03;

  // piernas
  for (let s = -1; s <= 1; s += 2) {
    const p = ph + (s > 0 ? Math.PI : 0);
    let lift = Math.max(0, Math.sin(p)) * (T.id === 'runner' ? 0.2 : 0.11);
    if (T.id === 'walker' && s > 0) lift *= 0.25; // cojea
    const hx = s * w * 0.34 + sway, fx = s * w * 0.42;
    const ky = (hipY + (-lift)) * 0.5, kx = s * w * (0.44 + lift);
    const tw = T.id === 'brute' ? 0.1 : 0.07;
    if (e.bata) ctx.fillStyle = s < 0 ? pal.piel : pal.pielD; // piernas desnudas bajo la bata
    else ctx.fillStyle = s < 0 ? pal.pant : pal.pantD;
    ctx.beginPath();
    ctx.moveTo(hx - tw, hipY); ctx.lineTo(hx + tw, hipY);
    ctx.lineTo(kx + tw * 0.85, ky); ctx.lineTo(fx + tw * 0.7, -lift - 0.04);
    ctx.lineTo(fx - tw * 0.7, -lift - 0.04); ctx.lineTo(kx - tw * 0.85, ky);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.cuenca;
    ctx.beginPath(); ctx.ellipse(fx, -lift - 0.03, tw * 1.05, 0.045, 0, 0, 6.2832); ctx.fill();
  }

  // cadera / pantalón
  if (!e.bata) {
    ctx.fillStyle = pal.pant;
    ctx.fillRect(-w * 0.72 + sway, hipY - 0.06, w * 1.44, 0.14);
  }

  // torso con ropa rasgada (o bata de hospital, más larga)
  const k = T.id === 'brute' ? 0 : e.ropa;
  const largo = e.bata ? 0.24 : 0;
  ctx.fillStyle = e.bata ? g.bata : g.torso[k];
  ctx.beginPath();
  ctx.moveTo(-w, shY + 0.07);
  ctx.quadraticCurveTo(-w, shY - 0.03, -w * 0.55, shY - 0.04);
  ctx.lineTo(w * 0.55, shY - 0.04);
  ctx.quadraticCurveTo(w, shY - 0.03, w, shY + 0.07);
  ctx.lineTo(w * (0.8 + largo * 0.6) + sway, hipY + 0.02 + largo);
  const dientes = 7;
  for (let j = 0; j <= dientes; j++) {
    const x = w * (0.8 + largo * 0.6) - (j / dientes) * w * (1.6 + largo * 1.2) + sway;
    const y = hipY + 0.04 + largo + (j % 2 ? 0.07 + hash(e.seed, j) * 0.08 : 0);
    ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = g.sombraV; ctx.fill();
  if (e.bata) {
    // estampado de la bata y lazo de la espalda asomando
    ctx.fillStyle = pal.bataD;
    for (let j = 0; j < 9; j++) {
      const px = (hash(e.seed, j + 100) - 0.5) * w * 1.5;
      const py = shY + 0.1 + hash(e.seed, j + 110) * (hipY + largo - shY - 0.1);
      ctx.fillRect(px, py, 0.022, 0.022);
    }
    ctx.strokeStyle = pal.bataD; ctx.lineWidth = 0.018;
    ctx.beginPath(); ctx.moveTo(w * 0.7, hipY - 0.12); ctx.lineTo(w * 0.98, hipY - 0.02); ctx.moveTo(w * 0.7, hipY - 0.12); ctx.lineTo(w * 0.9, hipY + 0.06); ctx.stroke();
  }

  // rasgaduras con piel y heridas
  for (let j = 0; j < 2; j++) {
    const tx = (hash(e.seed, j + 10) - 0.5) * w * 1.1;
    const ty = shY + 0.12 + hash(e.seed, j + 20) * (hipY - shY - 0.2);
    const tw = 0.05 + hash(e.seed, j + 30) * 0.05;
    ctx.fillStyle = pal.pielD;
    ctx.beginPath(); ctx.ellipse(tx, ty, tw, tw * 0.6, 0.4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = pal.sangre;
    ctx.beginPath(); ctx.ellipse(tx + 0.01, ty + 0.01, tw * 0.5, tw * 0.3, 0.4, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = alpha * 0.85;
  ctx.fillStyle = pal.sangre;
  ctx.beginPath();
  ctx.ellipse(-w * 0.2 + hash(e.seed, 5) * w * 0.4, shY + 0.1, 0.09, 0.14, 0.2, 0, 6.2832);
  ctx.fill();
  ctx.globalAlpha = alpha;

  // cuello
  ctx.fillStyle = pal.pielD;
  const hr = H * HR;
  const headY = cabezaLocalY(T, H) - bob;
  ctx.fillRect(-hr * 0.42, headY + hr * 0.4, hr * 0.84, shY - headY - hr * 0.3);

  // brazos
  dibujarBrazos(ctx, e, T, pal, g, w, shY, hipY, ph);

  // cabeza
  ctx.save();
  ctx.translate(e.tilt * 0.05, headY);
  ctx.rotate(e.tilt + Math.sin(ph * 0.7) * 0.06 + (!e.muerto && e.golpe > 0 && e.golpeCab ? e.golpeLado * 0.5 * (e.golpe / 0.22) : 0) + (e.muerto && e.muerteCab ? e.lado * Math.min(1, e.tm * 3) * 0.6 : 0));
  dibujarCabeza(ctx, e, T, pal, g, hr, ph, alpha);
  ctx.restore();

  ctx.restore();
  ctx.globalAlpha = 1;
}

function dibujarBrazos(ctx, e, T, pal, g, w, shY, hipY, ph) {
  for (let s = -1; s <= 1; s += 2) {
    const sx = s * w * 0.86, sy = shY + 0.05;
    let ex, ey, hx, hy, gr, mano, dedo;
    if (T.id === 'brute') {
      ex = s * w * 1.12; ey = shY + 0.36;
      hx = s * w * 1.08; hy = hipY + 0.14 + Math.sin(ph + (s > 0 ? 3 : 0)) * 0.05;
      gr = 0.11; mano = 0.085; dedo = 0.06;
    } else if (T.id === 'runner') {
      const sw = Math.sin(ph + (s > 0 ? Math.PI : 0));
      ex = s * w * 1.08; ey = shY + 0.24;
      hx = s * w * (0.95 + sw * 0.12); hy = hipY - 0.04 + sw * 0.16;
      gr = 0.055; mano = 0.045; dedo = 0.08;
    } else {
      const rb = Math.sin(ph * 0.6 + (s > 0 ? 1.5 : 0)) * 0.04;
      ex = s * w * 1.04; ey = shY + 0.27;
      hx = s * w * 0.56; hy = shY + 0.19 + rb;
      if (e.lunge > 0) { hy -= 0.07; hx *= 0.85; }
      gr = 0.06; mano = 0.046; dedo = 0.1;
    }
    // brazo (manga rasgada)
    ctx.fillStyle = e.bata ? pal.bataD : T.id === 'brute' ? pal.pielD : pal.ropaD[e.ropa];
    ctx.beginPath();
    ctx.moveTo(sx - gr, sy - 0.03); ctx.lineTo(sx + gr, sy - 0.03);
    ctx.lineTo(ex + gr * 0.8, ey + 0.02); ctx.lineTo(ex - gr * 0.8, ey + 0.03);
    ctx.closePath(); ctx.fill();
    // antebrazo hacia adelante
    ctx.fillStyle = s < 0 ? pal.piel : pal.pielD;
    ctx.beginPath();
    ctx.moveTo(ex - gr * 0.75, ey); ctx.lineTo(ex + gr * 0.75, ey);
    ctx.lineTo(hx + gr * 0.55, hy); ctx.lineTo(hx - gr * 0.55, hy);
    ctx.closePath(); ctx.fill();
    // mano huesuda con dedos largos en garra
    ctx.fillStyle = pal.piel;
    ctx.beginPath(); ctx.ellipse(hx, hy + mano * 0.2, mano * 0.95, mano, 0, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = pal.piel;
    ctx.lineWidth = mano * 0.34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let f = 0; f < 4; f++) {
      const fx = hx + (f - 1.5) * mano * 0.55;
      const abre = (f - 1.5) * 0.25 * s;
      ctx.moveTo(fx, hy + mano * 0.6);
      ctx.quadraticCurveTo(fx + abre * dedo, hy + mano * 0.6 + dedo * 0.7, fx + abre * dedo * 1.6 - s * dedo * 0.15, hy + mano * 0.6 + dedo);
    }
    ctx.stroke();
    // uñas oscuras
    ctx.fillStyle = pal.cuenca;
    for (let f = 0; f < 4; f++) {
      const fx = hx + (f - 1.5) * mano * 0.55;
      const abre = (f - 1.5) * 0.25 * s;
      ctx.fillRect(fx + abre * dedo * 1.6 - s * dedo * 0.15 - mano * 0.12, hy + mano * 0.6 + dedo - mano * 0.05, mano * 0.24, mano * 0.22);
    }
  }
}

function dibujarCabeza(ctx, e, T, pal, g, r, ph, alpha) {
  const abre = 0.45 + 0.55 * Math.abs(Math.sin(ph * 0.45 + e.seed * 5)) + (e.lunge > 0 ? 0.6 : 0);
  if (T.id === 'runner' && !e.bata) { // capucha
    ctx.fillStyle = pal.ropaD[e.ropa];
    ctx.beginPath(); ctx.ellipse(0, r * 0.15, r * 1.2, r * 1.42, 0, 0, 6.2832); ctx.fill();
  }
  // mandíbula colgante
  ctx.fillStyle = pal.pielD;
  ctx.beginPath();
  ctx.moveTo(-r * 0.66, r * 0.2);
  ctx.quadraticCurveTo(-r * 0.55, r * (1.0 + abre * 0.4), 0, r * (1.1 + abre * 0.45));
  ctx.quadraticCurveTo(r * 0.55, r * (1.0 + abre * 0.4), r * 0.66, r * 0.2);
  ctx.closePath(); ctx.fill();
  // cráneo alargado
  ctx.fillStyle = g.head;
  ctx.beginPath(); ctx.ellipse(0, -r * 0.05, r * 0.8, r * 1.08, 0, 0, 6.2832); ctx.fill();
  // mejillas hundidas
  ctx.globalAlpha = alpha * 0.35;
  ctx.fillStyle = pal.cuenca;
  ctx.beginPath();
  ctx.ellipse(-r * 0.5, r * 0.35, r * 0.17, r * 0.32, 0.25, 0, 6.2832);
  ctx.ellipse(r * 0.5, r * 0.35, r * 0.17, r * 0.32, -0.25, 0, 6.2832);
  ctx.fill();
  // venas / manchas
  ctx.globalAlpha = alpha * 0.45;
  ctx.strokeStyle = pal.pielD; ctx.lineWidth = r * 0.04;
  ctx.beginPath();
  ctx.moveTo(-r * 0.65, -r * 0.55); ctx.lineTo(-r * 0.45, -r * 0.35); ctx.lineTo(-r * 0.5, -r * 0.15);
  ctx.moveTo(r * 0.3, -r * 0.85); ctx.lineTo(r * 0.42, -r * 0.6);
  ctx.stroke();
  ctx.globalAlpha = alpha;
  // pelo ralo / cicatriz
  if (T.id === 'walker' && e.seed > 0.3) {
    ctx.fillStyle = pal.pelo;
    ctx.beginPath();
    ctx.moveTo(-r * 0.82, -r * 0.25);
    ctx.quadraticCurveTo(-r * 0.75, -r * 1.2, r * 0.15, -r * 1.14);
    ctx.quadraticCurveTo(r * 0.7, -r * 1.05, r * 0.8, -r * 0.45);
    for (let j = 0; j < 6; j++) {
      const x = r * 0.8 - (j / 5) * r * 1.6;
      ctx.lineTo(x, -r * (0.55 + hash(e.seed, j + 40) * 0.35));
    }
    ctx.closePath(); ctx.fill();
  } else if (T.id === 'brute') {
    ctx.strokeStyle = pal.sangre; ctx.lineWidth = r * 0.06;
    ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.75); ctx.lineTo(r * 0.15, -r * 0.25); ctx.stroke();
  }
  // cuencas profundas
  ctx.fillStyle = g.sockets[0];
  ctx.beginPath(); ctx.ellipse(-r * 0.33, -r * 0.04, r * 0.3, r * 0.26, 0.15, 0, 6.2832); ctx.fill();
  ctx.fillStyle = g.sockets[1];
  ctx.beginPath(); ctx.ellipse(r * 0.33, -r * 0.04, r * 0.3, r * 0.26, -0.15, 0, 6.2832); ctx.fill();
  // ojos: brillo tenue, uno lechoso
  const ojo = pal.flash ? '#fff' : 'rgb(222,228,186)';
  ctx.fillStyle = ojo;
  ctx.globalAlpha = alpha * 0.16 * pal.ojoAlpha;
  ctx.beginPath(); ctx.arc(-r * 0.31, -r * 0.02, r * 0.12, 0, 6.2832); ctx.arc(r * 0.31, -r * 0.02, r * 0.12, 0, 6.2832); ctx.fill();
  ctx.globalAlpha = alpha * pal.ojoAlpha;
  ctx.beginPath(); ctx.arc(-r * 0.31, -r * 0.02, r * 0.045, 0, 6.2832); ctx.fill();
  if (e.seed < 0.6) { ctx.beginPath(); ctx.arc(r * 0.31, -r * 0.02, r * 0.045, 0, 6.2832); ctx.fill(); }
  else { ctx.globalAlpha = alpha * 0.55; ctx.beginPath(); ctx.arc(r * 0.31, -r * 0.02, r * 0.09, 0, 6.2832); ctx.fill(); }
  ctx.globalAlpha = alpha;
  // nariz hundida
  ctx.fillStyle = pal.cuenca;
  ctx.beginPath();
  ctx.moveTo(-r * 0.08, r * 0.3); ctx.lineTo(0, r * 0.18); ctx.lineTo(r * 0.08, r * 0.3); ctx.closePath(); ctx.fill();
  // boca irregular
  const my = r * (0.62 + abre * 0.15), mh = r * (0.13 + abre * 0.22), mw = r * 0.36;
  ctx.fillStyle = pal.boca;
  ctx.beginPath();
  for (let j = 0; j < 10; j++) {
    const a = (j / 10) * 6.2832;
    const k = 0.82 + hash(e.seed, j + 80) * 0.3;
    const x = Math.cos(a) * mw * k, y = my + Math.sin(a) * mh * k;
    if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.diente;
  for (let j = 0; j < 6; j++) {
    if (hash(e.seed, j + 60) < 0.3) continue;
    const x = -mw * 0.75 + j * mw * 0.29;
    ctx.fillRect(x, my - mh * 0.95, mw * 0.17, mh * (0.3 + hash(e.seed, j + 70) * 0.25));
    if (hash(e.seed, j + 90) > 0.5) ctx.fillRect(x + mw * 0.05, my + mh * 0.6, mw * 0.14, mh * 0.3);
  }
  // sangre en la barbilla
  ctx.fillStyle = pal.sangre;
  ctx.fillRect(r * 0.06, my + mh * 0.6, r * 0.07, r * (0.3 + abre * 0.25));
  ctx.fillRect(-r * 0.2, my + mh * 0.7, r * 0.05, r * 0.18);
  ctx.globalAlpha = alpha * 0.8;
  ctx.beginPath(); ctx.ellipse(r * 0.5, r * 0.22, r * 0.14, r * 0.1, 0.5, 0, 6.2832); ctx.fill();
  ctx.globalAlpha = alpha;
}

// Indicadores rojos en el borde para zombis fuera de cuadro.
export function indicadores(ctx) {
  const W = cam.W, H = cam.H, m = 46;
  ctx.lineJoin = 'round';
  for (let i = 0; i < enemigos.length; i++) {
    const e = enemigos[i];
    if (e.muerto || e.on || e.pacifico) continue;
    direccionPantalla(e.wx, -0.6, e.wz, dir);
    let vx = dir.r, vy = -dir.u;
    if (dir.d < 0.3) {
      vx = vx >= 0 ? Math.max(1, Math.abs(vx)) : -Math.max(1, Math.abs(vx));
      vy = 0.35;
    }
    const len = Math.hypot(vx, vy) || 1;
    vx /= len; vy /= len;
    const t = Math.min((W / 2 - m) / (Math.abs(vx) || 1e-6), (H / 2 - m) / (Math.abs(vy) || 1e-6));
    const px = W / 2 + vx * t, py = H / 2 + vy * t;
    const cerca = Math.max(0, Math.min(1, 1.25 - e.d / (mundo.sala ? 6 : 20)));
    const sz = 14 + cerca * 14;
    ctx.globalAlpha = 0.25 + cerca * 0.75;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(vy, vx));
    ctx.fillStyle = e.d < 3 ? '#ff2a2a' : '#d4202a';
    ctx.beginPath();
    ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.5, -sz * 0.8); ctx.lineTo(-sz * 0.15, 0); ctx.lineTo(-sz * 0.5, sz * 0.8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
