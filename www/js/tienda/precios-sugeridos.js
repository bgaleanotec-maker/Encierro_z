// Lista para copiar en Play Console. La tienda real NO lee este archivo: allí el precio y la
// moneda los da Google Play. Solo lo usan el proveedor simulado (como "precio de ejemplo"),
// las pruebas y el script tests/tienda/lista-play.mjs, que imprime la tabla de docs/monetizacion.md.

export const PAISES = [
  { pais: 'CO', nombre: 'Colombia', moneda: 'COP', decimales: 0 },
  { pais: 'US', nombre: 'Estados Unidos', moneda: 'USD', decimales: 2 },
  { pais: 'EC', nombre: 'Ecuador', moneda: 'USD', decimales: 2 },
  { pais: 'PA', nombre: 'Panamá', moneda: 'USD', decimales: 2 },
  { pais: 'SV', nombre: 'El Salvador', moneda: 'USD', decimales: 2 },
  { pais: 'MX', nombre: 'México', moneda: 'MXN', decimales: 0 },
  { pais: 'PE', nombre: 'Perú', moneda: 'PEN', decimales: 2 },
  { pais: 'CL', nombre: 'Chile', moneda: 'CLP', decimales: 0 },
  { pais: 'BR', nombre: 'Brasil', moneda: 'BRL', decimales: 2 },
  { pais: 'ES', nombre: 'España y zona euro', moneda: 'EUR', decimales: 2 },
];

const pase = { CO: 9900, US: 4.99, EC: 4.99, PA: 4.99, SV: 4.99, MX: 69, PE: 12.9, CL: 3490, BR: 16.9, ES: 4.99 };
const paquete = { CO: 5000, US: 1.99, EC: 1.99, PA: 1.99, SV: 1.99, MX: 35, PE: 6.9, CL: 1790, BR: 8.9, ES: 1.99 };
const aspecto = { CO: 3900, US: 1.49, EC: 1.49, PA: 1.49, SV: 1.49, MX: 25, PE: 4.9, CL: 1290, BR: 6.9, ES: 1.49 };

// Límites de Play Console: nombre 55 caracteres (se recomiendan 25), descripción 200,
// beneficios de suscripción hasta 4 de 40 caracteres.
export const FICHAS = {
  pase_encierro: {
    precios: pase,
    es: { nombre: 'Pase de 3 meses', descripcion: 'Todas las armas, modos y escenarios durante 3 meses. Un solo pago, no se renueva solo.', beneficios: ['Todas las armas', 'Todos los modos y escenarios', 'Crea salas con tus amigos', 'Un solo pago, sin renovación'] },
    en: { nombre: '3-Month Pass', descripcion: 'All weapons, modes and scenarios for 3 months. One payment, it does not renew by itself.', beneficios: ['All weapons', 'All modes and scenarios', 'Create rooms with your friends', 'One payment, no renewal'] },
  },
  municion_ilimitada: {
    precios: paquete,
    es: { nombre: 'Munición ilimitada 24 h', descripcion: 'Dispara sin recargar y sin quedarte sin balas en Zombis durante 24 horas. El tiempo empieza cuando la activas.' },
    en: { nombre: 'Unlimited ammo 24 h', descripcion: 'Shoot without reloading or running out of ammo in Zombies for 24 hours. Time starts when you activate it.' },
  },
  kit_supervivencia: {
    precios: paquete,
    es: { nombre: 'Kit de supervivencia', descripcion: 'Para una partida de Zombis: 3 granadas, 2 botiquines y 1 vida extra.' },
    en: { nombre: 'Survival kit', descripcion: 'For one Zombies game: 3 grenades, 2 medkits and 1 extra life.' },
  },
  aspecto_pistola_oxido: {
    precios: aspecto,
    es: { nombre: 'Pistola Óxido', descripcion: 'Aspecto para la pistola. Solo cambia el color: no da ventaja.' },
    en: { nombre: 'Rust Pistol', descripcion: 'Pistol skin. It only changes the color: no gameplay advantage.' },
  },
  aspecto_escopeta_selva: {
    precios: aspecto,
    es: { nombre: 'Escopeta Selva', descripcion: 'Aspecto para la escopeta. Solo cambia el color: no da ventaja.' },
    en: { nombre: 'Jungle Shotgun', descripcion: 'Shotgun skin. It only changes the color: no gameplay advantage.' },
  },
  aspecto_rifle_cuarentena: {
    precios: aspecto,
    es: { nombre: 'Rifle Cuarentena', descripcion: 'Aspecto para el rifle. Solo cambia el color: no da ventaja.' },
    en: { nombre: 'Quarantine Rifle', descripcion: 'Rifle skin. It only changes the color: no gameplay advantage.' },
  },
};
