// Niveles de las armas: cada arma sube con el uso (1 a 5) y cada nivel monta una mejora que se ve
// en el modelo. En Zombis las mejoras ayudan; en Guerra solo cambian el aspecto (mismas cifras
// que el nivel 1), para que nadie gane por haber jugado más.
//
// El progreso se guarda en el celular. Los textos salen de las claves mejora.<id> de www/i18n/*.js.
const CLAVE = 'sv.armas.v1';

/** Puntos de uso para llegar a cada nivel. Un impacto suma 1, a la cabeza 2, y cada baja 5 más. */
export const UMBRALES = [0, 60, 200, 500, 1100];
export const NIVEL_MAX = UMBRALES.length;
const PUNTOS = { impacto: 1, cabeza: 2, baja: 5 };

// x: multiplica la cifra del arma; mas: la suma. Se acumulan de un nivel al siguiente.
export const MEJORAS = {
  pistola: [
    { id: 'miraReflex', x: { dispersion: 0.75 } },
    { id: 'cargadorLargo', mas: { cargador: 5 } },
    { id: 'contrapeso', x: { retroceso: 0.7, sacudida: 0.75 } },
    { id: 'silenciador', x: { dano: 1.15 }, silenciador: true },
  ],
  escopeta: [
    { id: 'miraAro', x: { recarga: 0.92 } },
    { id: 'tuboLargo', mas: { cargador: 2 } },
    { id: 'culata', x: { retroceso: 0.7, sacudida: 0.7 } },
    { id: 'estrangulador', x: { dispersion: 0.75, dano: 1.1 } },
  ],
  rifle: [
    { id: 'miraGalon', x: { dispersion: 0.75 } },
    { id: 'cargadorLargo', mas: { cargador: 10 } },
    { id: 'empunadura', x: { retroceso: 0.7, sacudida: 0.75, crece: 0.7, dispersionMax: 0.8 } },
    { id: 'silenciador', x: { dano: 1.15 }, silenciador: true },
  ],
  magnum: [
    { id: 'miraReflex', x: { dispersion: 0.75 } },
    { id: 'cargaRapida', x: { recarga: 0.75 } },
    { id: 'canonPesado', x: { retroceso: 0.7, sacudida: 0.7 } },
    { id: 'frenoBoca', x: { dano: 1.1 }, mas: { perfora: 1 } },
  ],
};
// Con el silenciador puesto el arma patea menos y casi no hay fogonazo. Se puede quitar.
const CON_SILENCIADOR = { retroceso: 0.85, sacudida: 0.85 };

let datos = leer();
function leer() {
  const d = { uso: {}, sinSilenciador: {} };
  try {
    const o = JSON.parse(localStorage.getItem(CLAVE) || '{}') || {};
    for (const id in MEJORAS) {
      const v = o.uso && +o.uso[id];
      if (v > 0 && v < 1e9) d.uso[id] = Math.floor(v);
      if (o.sinSilenciador && o.sinSilenciador[id] === true) d.sinSilenciador[id] = true;
    }
  } catch (e) { /* almacenamiento no disponible o dañado: empieza en nivel 1 */ }
  return d;
}
function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch (e) { /* nada */ } }
/** Vuelve a leer lo guardado (pruebas, o si se sincroniza la cuenta). */
export function recargarProgreso() { datos = leer(); }

export function nivelPorUso(uso) {
  let n = 1;
  while (n < NIVEL_MAX && uso >= UMBRALES[n]) n++;
  return n;
}
export function nivel(id) { return MEJORAS[id] ? nivelPorUso(datos.uso[id] || 0) : 1; }
/** Avance hacia el nivel siguiente, 0..1 (1 en el nivel máximo). */
export function avance(id) {
  const n = nivel(id);
  if (n >= NIVEL_MAX) return 1;
  return ((datos.uso[id] || 0) - UMBRALES[n - 1]) / (UMBRALES[n] - UMBRALES[n - 1]);
}

/** Suma el uso de un impacto. Devuelve null, o { nivel, mejora } si el arma acaba de subir. */
export function sumarUso(id, cabeza, murio) {
  if (!MEJORAS[id]) return null;
  const antes = nivel(id);
  datos.uso[id] = (datos.uso[id] || 0) + (cabeza ? PUNTOS.cabeza : PUNTOS.impacto) + (murio ? PUNTOS.baja : 0);
  const n = nivel(id);
  if (murio || n > antes) guardar();
  return n > antes ? { nivel: n, mejora: MEJORAS[id][n - 2].id } : null;
}

// ------------------------------------------------------------------ silenciador
export function tieneSilenciador(id, n) {
  const L = MEJORAS[id];
  const k = n === undefined ? nivel(id) : n;
  if (L) for (let i = 0; i < k - 1; i++) if (L[i].silenciador) return true;
  return false;
}
export function silenciadorPuesto(id) { return tieneSilenciador(id) && !datos.sinSilenciador[id]; }
/** Pone o quita el silenciador. Devuelve null si esa arma no lo tiene, o el estado nuevo. */
export function alternarSilenciador(id) {
  if (!tieneSilenciador(id)) return null;
  if (datos.sinSilenciador[id]) delete datos.sinSilenciador[id]; else datos.sinSilenciador[id] = true;
  guardar();
  return silenciadorPuesto(id);
}

// ------------------------------------------------------------------ cifras del arma con su nivel
const ENTERAS = { cargador: 1, perfora: 1 };
/**
 * Arma lista para usar: la entrada de WEAPONS con las mejoras de su nivel encima.
 * modo 'guerra' = las cifras del nivel 1 con el aspecto del nivel que tenga.
 * El nivel 1 devuelve la misma entrada, sin copiar nada.
 */
export function armaConNivel(base, modo, n) {
  const k = n === undefined ? nivel(base.id) : n;
  const L = MEJORAS[base.id];
  if (!L || k <= 1) return base;
  const def = Object.create(base);
  const poner = (c, v) => Object.defineProperty(def, c, { value: v, enumerable: true, configurable: true, writable: true });
  const sil = tieneSilenciador(base.id, k) && !datos.sinSilenciador[base.id];
  poner('nivel', k);
  poner('modelo', `${base.modelo}@${k}${sil ? 's' : ''}`);
  poner('silenciador', sil);
  if (modo === 'guerra') return def;
  const cifra = {};
  const mult = (x) => { for (const c in x) if (base[c] !== undefined) cifra[c] = (cifra[c] === undefined ? base[c] : cifra[c]) * x[c]; };
  for (let i = 0; i < k - 1; i++) {
    if (L[i].x) mult(L[i].x);
    if (L[i].mas) for (const c in L[i].mas) cifra[c] = (cifra[c] === undefined ? base[c] : cifra[c]) + L[i].mas[c];
  }
  if (sil) mult(CON_SILENCIADOR);
  for (const c in cifra) poner(c, ENTERAS[c] ? Math.round(cifra[c]) : cifra[c]);
  return def;
}
