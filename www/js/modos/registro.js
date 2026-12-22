// Registro de modos de juego. Cada modo se registra aquí y la pantalla de inicio
// los lista en el selector (Zombis / Guerra / Polígono / ...).
// Contrato:
//   registrarModo({
//     id: 'zombis' | 'guerra' | 'poligono' | ...,
//     nombreKey: 'modo.zombis.nombre',   // clave i18n
//     descKey: 'modo.zombis.desc',        // clave i18n (una línea)
//     orden: 10,                          // posición en el selector
//     multijugador: true|false,           // si ofrece "Jugar con alguien"
//     gratisSiempre: true|false,          // sigue disponible tras la prueba de 3 días
//     iniciar(ctx),                       // arranca el modo; ctx lo arma screens.js
//   })
const modos = new Map();
export function registrarModo(def) {
  if (!def?.id || typeof def.iniciar !== 'function') throw new Error('modo inválido');
  modos.set(def.id, { orden: 50, multijugador: false, gratisSiempre: false, ...def });
}
export function listarModos() { return [...modos.values()].sort((a, b) => a.orden - b.orden); }
export function modo(id) { return modos.get(id) || null; }
