// Gobernador de calidad (el único del juego): mide cuánto dura cada cuadro y, si el celular no da, baja la
// calidad por escalones: primero los efectos (partículas, humo, sombreado del arma, sombras) y solo al final
// la resolución del lienzo, para que la imagen no se vea pixelada antes de tiempo. Cuando vuelve a ir
// fluido, sube de a uno. armas/calidad.js lee de aquí (efectos()); no hay otro gobernador.
// Ajuste "Calidad": auto (por defecto) | alta (fija, escalón 0) | ahorro (fija, último escalón; batería).
// Metas en docs/v2/rendimiento.md: 50-60 fps en gama baja (Helio G85 / Snapdragon 680).

// efectos: 2 = todo, 1 = menos humo y casquillos, 0 = lo mínimo (lo leen las armas y el audio 3D).
export const ESCALONES = [
  { dpr: 2, particulas: 1, arma: -1, sombras: true, efectos: 2 },     // alta (arma -1 = el arma decide sola)
  { dpr: 2, particulas: 0.7, arma: -1, sombras: true, efectos: 1 },   // 1. menos efectos
  { dpr: 2, particulas: 0.45, arma: 0, sombras: false, efectos: 0 },  // 2. sin sombras ni sombreado suave
  { dpr: 1.5, particulas: 0.4, arma: 0, sombras: false, efectos: 0 }, // 3. recién aquí baja la resolución
  { dpr: 1, particulas: 0.4, arma: 0, sombras: false, efectos: 0 },   // mínimo / ahorro
];
export const MINIMO = ESCALONES.length - 1;
export const LENTO_MS = 20;    // un cuadro de más de 20 ms = menos de 50 fps
export const BAJAR_TRAS = 2;   // s seguidos lentos para bajar
export const FLUIDO_MS = 14.5; // por debajo, va sobrado
export const SUBIR_TRAS = 6;   // s seguidos fluidos para subir
const ESPERA_SUBIR = 10;       // tras bajar, no intentar subir antes (evita el sube y baja)

export const rend = {
  modo: 'auto', escalon: 0, media: 16.7, lentoT: 0, fluidoT: 0, esperaT: 0, cambios: 0,
};
const oyentes = new Set();
export function alCambiar(f) { oyentes.add(f); return () => oyentes.delete(f); }
function avisar() { for (const f of oyentes) { try { f(actual()); } catch (e) { /* nada */ } } }

export function actual() { return ESCALONES[rend.escalon]; }

/** 'auto' | 'alta' | 'ahorro' */
export function ponerModo(m) {
  rend.modo = m === 'alta' || m === 'ahorro' ? m : 'auto';
  const antes = rend.escalon;
  if (rend.modo === 'alta') rend.escalon = 0;
  else if (rend.modo === 'ahorro') rend.escalon = ESCALONES.length - 1;
  rend.lentoT = rend.fluidoT = 0;
  if (rend.escalon !== antes) avisar();
  return rend.modo;
}

/**
 * Llamar una vez por cuadro con la duración real del cuadro (ms, entre requestAnimationFrame).
 * Devuelve true si cambió el escalón.
 */
export function medirCuadro(ms) {
  if (!(ms > 0) || ms > 250) return false; // pestaña en segundo plano, pausa larga: no cuenta
  rend.media += (ms - rend.media) * 0.08;
  if (rend.modo !== 'auto') return false;
  const s = ms / 1000;
  if (rend.esperaT > 0) rend.esperaT -= s;
  if (rend.media > LENTO_MS) { rend.lentoT += s; rend.fluidoT = 0; } else rend.lentoT = 0;
  if (rend.media < FLUIDO_MS) rend.fluidoT += s; else rend.fluidoT = 0;
  if (rend.lentoT >= BAJAR_TRAS && rend.escalon < ESCALONES.length - 1) {
    rend.escalon++; rend.lentoT = 0; rend.esperaT = ESPERA_SUBIR; rend.cambios++;
    rend.media = 16.7; // empezar a medir de nuevo con la calidad nueva
    avisar();
    return true;
  }
  if (rend.fluidoT >= SUBIR_TRAS && rend.esperaT <= 0 && rend.escalon > 0) {
    rend.escalon--; rend.fluidoT = 0; rend.esperaT = ESPERA_SUBIR * 0.5; rend.cambios++;
    avisar();
    return true;
  }
  return false;
}

/** Densidad de píxeles a usar (la del equipo, con el tope del escalón). */
export function dpr(equipo) { return Math.max(1, Math.min(actual().dpr, equipo || 1)); }
export function factorParticulas() { return actual().particulas; }
export function sombras() { return actual().sombras; }
export function efectos() { return actual().efectos; }
/** true en el escalón más bajo (el flash del celular se apaga ahí para ahorrar). */
export function enMinimo() { return rend.escalon >= MINIMO; }
