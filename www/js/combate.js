// Supervivencia del jugador: vidas, reaparición, heridas (brazo, pierna, sangrado), vendas y botiquines.
// Estado puro: game.js y los modos deciden qué pasa con la partida; aquí solo se lleva la cuenta.
//
// Heridas:
//  - brazo: la mira se mece hacia arriba (cuesta sostener el arma)
//  - pierna: recargar tarda más
//  - sangrado: la vida baja poco a poco y la pantalla gotea rojo en los bordes
// Vendar (mantener 2 s): quita el sangrado y una herida más. Botiquín (mantener 3 s): +60 de vida y cura todo.

export const VIDAS = 3;              // por partida (solo y cooperativo)
export const REAPARECER = 3;         // s hasta volver
export const ESCUDO = 2.5;           // s sin recibir daño al volver
export const VENDAR_T = 2;           // s manteniendo el botón
export const BOTIQUIN_T = 3;
export const SANGRADO_HPS = 1.6;     // vida por segundo mientras sangra
export const BOTIQUIN_VIDA = 60;
const VENDAS_MAX = 3, VENDAS_INI = 2, BOTIQUINES_MAX = 2, BOTIQUINES_INI = 1;

export const C = {
  vidas: VIDAS, vidasMax: VIDAS, ilimitadas: false, // ilimitadas: versus por bajas (sin vidas)
  respawnT: 0, invulT: 0, eliminado: false,
  brazo: false, pierna: false, sangrado: false,
  vendas: VENDAS_INI, vendasMax: VENDAS_MAX, botiquines: BOTIQUINES_INI, botiquinesMax: BOTIQUINES_MAX,
  curando: '', curaT: 0, curaDur: 0,
  baja: 0,                 // 0..1 cuánto se baja el arma (curando o con la granada en la mano)
  swayX: 0, swayY: 0, ph: 0,
  ultimaHerida: '', ultimaHeridaT: 0,
};

/** vidas: 1..5, o 0 = sin límite de vidas. */
export function reiniciar(vidas) {
  const n = vidas === undefined ? VIDAS : vidas | 0;
  C.ilimitadas = n <= 0;
  C.vidasMax = C.ilimitadas ? 0 : Math.max(1, Math.min(5, n));
  C.vidas = C.vidasMax;
  C.respawnT = 0; C.invulT = 0; C.eliminado = false;
  curarTodo();
  C.vendas = VENDAS_INI; C.botiquines = BOTIQUINES_INI;
  C.curando = ''; C.curaT = 0; C.baja = 0;
  C.ultimaHerida = '';
}

export function curarTodo() {
  C.brazo = false; C.pierna = false; C.sangrado = false;
  C.swayX = 0; C.swayY = 0;
}

export function reapareciendo() { return C.respawnT > 0; }
export function invulnerable() { return C.invulT > 0; }
export function heridas() { return (C.brazo ? 1 : 0) + (C.pierna ? 1 : 0) + (C.sangrado ? 1 : 0); }
/** Multiplicador del tiempo de recarga (pierna herida: más lento, no se puede apoyar bien). */
export function factorRecarga() { return C.pierna ? 1.45 : 1; }
/** Dispersión extra por el brazo herido (rad). */
export function dispersionExtra() { return C.brazo ? 0.008 : 0; }

/**
 * Pierde una vida. Devuelve true si quedan vidas (reaparece en REAPARECER s); false si era la última.
 * Con vidas ilimitadas siempre devuelve true.
 */
export function perderVida() {
  C.curando = ''; C.curaT = 0;
  if (C.ilimitadas) { C.respawnT = REAPARECER; return true; }
  C.vidas = Math.max(0, C.vidas - 1);
  if (C.vidas > 0) { C.respawnT = REAPARECER; return true; }
  C.respawnT = 0;
  return false;
}

/** Al volver: vida llena, sin heridas y con escudo. */
export function alReaparecer() {
  C.respawnT = 0;
  C.invulT = ESCUDO;
  curarTodo();
}

/** Entre oleadas o zonas: vendas completas y, cada 2 oleadas, un botiquín. */
export function reponer(n) {
  C.vendas = Math.max(C.vendas, C.vendasMax);
  if (n % 2 === 0) darBotiquin(); // si el kit de la tienda dejó más del máximo, no se quitan
}
/** Vida extra (kit de supervivencia, solo Zombis). No hace nada con vidas ilimitadas. */
export function sumarVidas(n) {
  if (C.ilimitadas || !(n > 0)) return;
  C.vidasMax += n; C.vidas += n;
}
/** Un botiquín encontrado (bruto abatido, punto de misión…). Devuelve false si ya tienes el máximo. */
export function darBotiquin() {
  if (C.botiquines >= C.botiquinesMax) return false;
  C.botiquines++;
  return true;
}

// Probabilidad de herida por golpe: [sangrado, brazo, pierna].
const PROB = {
  walker: [0.2, 0.12, 0.12], runner: [0.26, 0.14, 0.08], brute: [0.4, 0.2, 0.28],
  cabeza: [0.35, 0, 0], cuerpo: [0.3, 0.1, 0], brazo: [0.12, 0.6, 0], pierna: [0.12, 0, 0.6], granada: [0.6, 0.2, 0.35],
};
/**
 * Un golpe puede dejar una herida nueva (como mucho una por golpe). fuente: tipo de zombi o zona del impacto
 * ('cabeza' | 'cuerpo' | 'pierna' | 'granada'). fuerza: daño del golpe (más daño, más probable).
 * Devuelve 'sangrado' | 'brazo' | 'pierna' | ''. rnd: para pruebas.
 */
export function tirarHerida(fuente, fuerza, rnd) {
  const p = PROB[fuente] || PROB.walker;
  const k = Math.max(0.6, Math.min(1.6, (fuerza || 10) / 14));
  const r = rnd || Math.random;
  const orden = [['sangrado', 0], ['pierna', 2], ['brazo', 1]];
  for (const [h, i] of orden) {
    if (C[h]) continue;
    if (r() < p[i] * k) { C[h] = true; C.ultimaHerida = h; C.ultimaHeridaT = 0; return h; }
  }
  return '';
}

/** Empieza a vendarse ('venda') o a usar un botiquín ('botiquin'). Devuelve '' o la razón por la que no. */
export function empezarCura(tipo) {
  if (C.curando) return 'ocupado';
  if (tipo === 'venda') {
    if (C.vendas <= 0) return 'sinVendas';
    if (!heridas()) return 'sinHeridas';
    C.curaDur = VENDAR_T;
  } else if (tipo === 'botiquin') {
    if (C.botiquines <= 0) return 'sinBotiquin';
    C.curaDur = BOTIQUIN_T;
  } else return 'no';
  C.curando = tipo; C.curaT = 0;
  return '';
}
export function cancelarCura() { C.curando = ''; C.curaT = 0; }
export function progresoCura() { return C.curando ? Math.min(1, C.curaT / C.curaDur) : 0; }

function aplicarCura(tipo, G) {
  if (tipo === 'venda') {
    C.vendas--;
    // quita el sangrado y una herida más (primero la pierna: deja recargar normal)
    C.sangrado = false;
    if (C.pierna) C.pierna = false; else if (C.brazo) C.brazo = false;
    G.hp = Math.min(G.max, G.hp + 5);
  } else {
    C.botiquines--;
    curarTodo();
    G.hp = Math.min(G.max, G.hp + BOTIQUIN_VIDA);
  }
}

/**
 * Cada cuadro de juego. G: estado del juego (hp, max, caido, ads, t).
 * Devuelve un evento: '' | 'muere' (el sangrado lo mató) | 'reaparece' | 'curado:venda' | 'curado:botiquin'.
 */
export function actualizar(dt, G) {
  if (C.invulT > 0) C.invulT = Math.max(0, C.invulT - dt);
  C.ultimaHeridaT += dt;
  if (C.respawnT > 0) {
    C.respawnT -= dt;
    if (C.respawnT <= 0) { C.respawnT = 0; return 'reaparece'; }
    return '';
  }
  // brazo herido: la mira se mece y tira hacia arriba (más con la mira puesta no, se sostiene mejor)
  C.ph += dt;
  if (C.brazo && !G.caido) {
    const a = 9 * (1 - 0.45 * (G.ads || 0));
    const tx = Math.sin(C.ph * 1.3) * a * 0.7 + Math.sin(C.ph * 3.1) * a * 0.15;
    const ty = -Math.abs(Math.sin(C.ph * 0.9)) * a * 1.4 + Math.sin(C.ph * 2.3) * a * 0.3;
    C.swayX += (tx - C.swayX) * Math.min(1, dt * 6);
    C.swayY += (ty - C.swayY) * Math.min(1, dt * 6);
  } else {
    C.swayX *= Math.exp(-dt * 6); C.swayY *= Math.exp(-dt * 6);
  }
  let ev = '';
  if (C.curando) {
    if (G.caido) cancelarCura();
    else {
      C.curaT += dt;
      if (C.curaT >= C.curaDur) { const tipo = C.curando; C.curando = ''; C.curaT = 0; aplicarCura(tipo, G); ev = 'curado:' + tipo; }
    }
  }
  if (C.sangrado && !G.caido && G.hp > 0) {
    G.hp -= SANGRADO_HPS * dt;
    if (G.hp <= 0) { G.hp = 0; return 'muere'; }
  }
  return ev;
}

/** El arma baja mientras te curas (0..1), llamado con la granada en la mano también. */
export function bajarArma(dt, otra) {
  const obj = C.curando || otra ? 1 : 0;
  C.baja += (obj - C.baja) * Math.min(1, dt * 8);
  return C.baja;
}
