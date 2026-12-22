// Paletas de los aspectos: solo cambian el color de los materiales del arma, nunca su forma,
// daño o tamaño. gun.js llama a registrarPintor() al cargar; mientras no lo haga, la tienda
// no muestra aspectos, así que nunca se vende algo que no se ve.
//
// Claves = materiales de gun.js (M.corredera, M.polimero…). Lo que no aparece queda igual.
export const PALETAS = {
  oxido: { corredera: [122, 66, 38], acero: [138, 82, 50], polimero: [52, 40, 33], polimeroC: [70, 52, 42] },
  selva: { pavon: [52, 66, 44], acero: [74, 88, 62], madera: [92, 84, 46], maderaO: [66, 62, 34], polimero: [44, 54, 38] },
  cuarentena: { polimero: [150, 122, 28], polimeroC: [176, 144, 34], pavon: [44, 44, 46], acero: [92, 94, 98], corredera: [56, 56, 60] },
};

let hay = false, leer = () => '';
/** Lo llama gun.js: avisa que sabe pintar aspectos. */
export function registrarPintor() { hay = true; }
export function hayPintor() { return hay; }
/** Lo llama la tienda: de dónde sale el aspecto puesto en cada arma. */
export function conectar(fn) { leer = fn; }

/** Color [r,g,b] de un material para un arma, o null si va el original. */
export function color(arma, material) {
  const P = PALETAS[leer(arma)];
  return (P && P[material]) || null;
}
/** Texto que cambia cuando cambia el aspecto (para invalidar cachés de dibujo). */
export function firma(arma) { return leer(arma); }
