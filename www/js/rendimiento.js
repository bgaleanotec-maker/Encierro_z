// Gobernador de calidad (el único del juego): mide cuánto dura cada cuadro y, si el celular no da, baja la
// calidad por escalones: primero los efectos (partículas, humo, sombreado del arma, sombras) y solo al final
// la resolución del lienzo, para que la imagen no se vea pixelada antes de tiempo. Cuando vuelve a ir
// fluido, sube de a uno. Dos cuidados: si bajar la resolución no lo hizo más rápido (el celular limita a 30
// cuadros, o lo lento es otra cosa) la devuelve, y si subir falla, espera cada vez más antes de volver a
// intentarlo, para que la imagen no cambie a cada rato. armas/calidad.js lee de aquí (efectos()); no hay otro gobernador.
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
export const FLUIDO_MS = 17.6; // cumple los 60 (en una pantalla de 60 Hz un cuadro nunca dura menos de 16,7)
export const SUBIR_TRAS = 6;   // s seguidos fluidos para subir
const ESPERA_SUBIR = 10;       // tras bajar, no intentar subir antes (evita el sube y baja)
const ESPERA_MAX = 160;        // se duplica con cada subida fallida, hasta esto
const FALLIDA = 20;            // s: si baja antes de este tiempo, la subida falló
const GANANCIA = 0.92;         // bajar la resolución debe dejar el cuadro al menos 8 % más corto
const PRIMER_RECORTE = ESCALONES.findIndex((e) => e.dpr < ESCALONES[0].dpr); // primer escalón con menos resolución
const DPR_AUTO_MIN = 1.25;     // en automático nunca menos: en una pantalla densa, 1 se ve en cuadros

export const rend = {
  modo: 'auto', escalon: 0, media: 16.7, lentoT: 0, fluidoT: 0, esperaT: 0, cambios: 0,
  lentoN: 0, antes: 0,                       // cuadros lentos seguidos; ms por cuadro antes de recortar la resolución
  espera: ESPERA_SUBIR, aPrueba: false, desdeSubida: 0, // espera vigente tras bajar; ¿la última subida aguanta?
  escena: false,                             // una baja en cámara lenta en pantalla: pesa distinto, no cuenta para decidir
  sinGananciaT: 0,                           // s en los que no se vuelve a recortar la resolución (no sirvió)
};
const oyentes = new Set();
export function alCambiar(f) { oyentes.add(f); return () => oyentes.delete(f); }
function avisar() { for (const f of oyentes) { try { f(actual()); } catch (e) { /* nada */ } } }

export function actual() { return ESCALONES[rend.escalon]; }

/** 'auto' | 'alta' | 'ahorro' */
export function ponerModo(m) {
  const m0 = rend.modo;
  rend.modo = m === 'alta' || m === 'ahorro' ? m : 'auto';
  const antes = rend.escalon;
  if (rend.modo === 'alta') rend.escalon = 0;
  else if (rend.modo === 'ahorro') rend.escalon = ESCALONES.length - 1;
  rend.lentoT = rend.fluidoT = rend.lentoN = rend.antes = rend.sinGananciaT = rend.esperaT = 0;
  rend.espera = ESPERA_SUBIR; rend.aPrueba = false; rend.media = 16.7;
  if (rend.escalon !== antes || rend.modo !== m0) avisar();
  return rend.modo;
}

/**
 * Llamar una vez por cuadro con la duración real del cuadro (ms, entre requestAnimationFrame).
 * Devuelve true si cambió el escalón.
 */
export function medirCuadro(ms) {
  if (!(ms > 0) || ms > 250 || rend.escena) return false; // pestaña en segundo plano, pausa larga: no cuenta
  rend.media += (ms - rend.media) * 0.08;
  if (rend.modo !== 'auto') return false;
  const s = ms / 1000;
  if (rend.esperaT > 0) rend.esperaT -= s;
  if (rend.sinGananciaT > 0) rend.sinGananciaT -= s;
  rend.desdeSubida += s;
  if (rend.aPrueba && rend.desdeSubida > FALLIDA * 2) { rend.aPrueba = false; rend.espera = ESPERA_SUBIR; } // aguantó
  if (rend.media > LENTO_MS) { rend.lentoT += s; rend.lentoN++; rend.fluidoT = 0; } else { rend.lentoT = 0; rend.lentoN = 0; }
  if (rend.media < FLUIDO_MS) rend.fluidoT += s; else rend.fluidoT = 0;
  if (rend.lentoT >= BAJAR_TRAS) {
    const ahora = rend.lentoT * 1000 / rend.lentoN; // ms por cuadro mientras fue lento
    const e = rend.escalon;
    if (e >= PRIMER_RECORTE && rend.antes && ahora > rend.antes * GANANCIA) {
      // con menos resolución va igual de lento: se devuelve la nitidez
      rend.antes = 0; rend.sinGananciaT = ESPERA_MAX;
      return cambiar(e - 1);
    }
    const puede = e < MINIMO && !(e + 1 >= PRIMER_RECORTE && rend.sinGananciaT > 0);
    if (puede) {
      if (rend.aPrueba && rend.desdeSubida < FALLIDA) rend.espera = Math.min(ESPERA_MAX, rend.espera * 2);
      rend.aPrueba = false;
      rend.antes = e + 1 >= PRIMER_RECORTE ? ahora : 0;
      return cambiar(e + 1);
    }
    rend.lentoT = 0; rend.lentoN = 0;
  }
  if (rend.fluidoT >= SUBIR_TRAS && rend.esperaT <= 0 && rend.escalon > 0) {
    rend.antes = 0; rend.aPrueba = true; rend.desdeSubida = 0;
    return cambiar(rend.escalon - 1, 0);
  }
  return false;
}
function cambiar(e, espera) {
  rend.escalon = e; rend.cambios++;
  rend.lentoT = 0; rend.lentoN = 0; rend.fluidoT = 0;
  rend.esperaT = espera === undefined ? rend.espera : espera;
  rend.media = 16.7; // empezar a medir de nuevo con la calidad nueva
  avisar();
  return true;
}

// ---------------------------------------------------------------- qué tan fluida fue la última partida
// El promedio engaña: 60 cuadros por segundo con un tirón cada tanto se siente mal. Google mira además el peor 1 % y llama
// «sesión lenta» a la que tiene más de 1 de cada 4 cuadros de 50 ms o más (Android vitals). Se ve en Ajustes; no se envía.
const duran = new Uint32Array(251); let cuadros = 0, sumaMs = 0;
export function reiniciarMedida() { duran.fill(0); cuadros = 0; sumaMs = 0; }
/** Un cuadro jugado, en ms. Los de más de 250 son de otra app encima: no cuentan. */
export function anotarCuadro(ms) { if (!(ms > 0) || ms > 250) return; duran[Math.round(ms)]++; cuadros++; sumaMs += ms; }
/** { fps, peor1 (cuadros por segundo en el peor 1 %), lentos (% de cuadros de 50 ms o más) }, o null si aún no hay 10 s. */
export function medida() {
  if (cuadros < 300 || sumaMs < 10000) return null;
  let n = 0, p = 250, lentos = 0;
  for (let i = 250; i >= 0; i--) { n += duran[i]; if (n >= cuadros * 0.01) { p = i; break; } }
  for (let i = 50; i <= 250; i++) lentos += duran[i];
  return { fps: Math.round(cuadros * 1000 / sumaMs), peor1: Math.round(1000 / p), lentos: Math.round(lentos / cuadros * 100) };
}

/** Densidad de píxeles a usar (la del equipo, con el tope del escalón). */
export function dpr(equipo) {
  const tope = rend.modo === 'ahorro' ? actual().dpr : Math.max(DPR_AUTO_MIN, actual().dpr);
  return Math.max(1, Math.min(tope, equipo || 1));
}
export function factorParticulas() { return actual().particulas; }
export function sombras() { return actual().sombras; }
export function efectos() { return actual().efectos; }
/** true en el escalón más bajo (el flash del celular se apaga ahí para ahorrar). */
export function enMinimo() { return rend.escalon >= MINIMO; }
