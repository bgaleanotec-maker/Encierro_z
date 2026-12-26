// ÚNICO archivo que se toca para cambiar el cobro de Encierro Z.
//
// Aquí se decide: el interruptor del proveedor (simulado o Google Play), la URL del servidor que
// verifica compras, cuántos días dura la prueba gratis, qué se vende (ids de Play Console), qué abre
// cada producto, la regla Zombis/Guerra y qué queda gratis al terminar la prueba.
// Lo leen www/js/cuenta.js, www/js/prueba.js, www/js/tienda.js y www/js/tienda-app.js. Nada más hay que tocar.
//
// PRECIOS: la app NUNCA fija un precio. En la app el precio y la moneda los da Google Play según el
// país del jugador. Las únicas cifras de precio del código están en el bloque
// marcado «PRECIOS» de abajo:
//   - PRECIOS_REFERENCIA: lo que muestra la demo web, siempre con el rótulo «Precio de referencia»;
//   - PRECIOS_PLAY_CONSOLE: la lista sugerida para escribir en Play Console (la app no la lee).
// Una prueba automática (tests/tienda/tienda.test.mjs) falla si aparece un precio fuera de ese bloque.
//
// IDS ESTABLES (regla de Google): un id de producto, de plan base o de oferta no se puede cambiar ni
// reutilizar después de creado. Por eso:
//   - los ids no llevan precio ni duración (así pueden cambiar sin crear otro producto);
//   - para retirar un producto se pone activo: false. NO se borra la entrada: quien ya lo compró
//     dejaría de tenerlo al restaurar.

function congelar(o) {
  for (const k of Object.keys(o)) if (o[k] && typeof o[k] === 'object') congelar(o[k]);
  return Object.freeze(o);
}

const HORA = 3600 * 1000;

export const COBRO = congelar({
  // ------------------------------------------------------------------ interruptor
  // 'simulado': sin cobros reales. En http://localhost, en el PC (o en www/ con tiendaSimulada en marca.json), la
  //             tienda hace compras de prueba con el aviso «Compra de prueba — no se cobra nada»; en la app
  //             dice «Disponible pronto»; en la web pública, «Disponible en la app». El juego construido
  //             (npm run construir) no trae la tienda de prueba.
  // 'play':     cobra con Google Play. El camino se escoge solo, según dónde corre el juego:
  //               - app de Android (Capacitor): desde el celular, SIN servidor (tienda-app.js).
  //                 Antes hay que correr una vez «npm run cobro:app» (agrega la pieza de Google).
  //               - app abierta con Chrome (TWA): exige verificarUrl. Sin servidor no abre el cobro,
  //                 porque Google devuelve a los 3 días lo que nadie confirma.
  proveedor: 'simulado',
  // Mientras el proveedor sea 'simulado' (todavía no se puede comprar el Pase): true = todo abierto, sin
  // candados del Pase (Zombis, Guerra, escenarios, armas y crear salas) y sin cuenta de prueba de 3 días
  // que termine. La tienda se ve, pero dice que las compras llegan pronto. Con 'play' no hace nada.
  // ÚNICO valor que hay que cambiar. La regla del invitado sin la app (solo juega en su sala) no cambia.
  abiertoSinCobro: true,
  // https://… del servidor que comprueba cada compra con Google. Vacío = no existe todavía.
  // Opcional en la app de Android, obligatorio en la TWA. Contrato en docs/monetizacion.md.
  verificarUrl: '',
  // Segundos de espera al verificador antes de dar la compra por no verificada (se reintenta al restaurar).
  verificarEsperaS: 12,
  // Sin servidor, la app sabe que el Pase sigue activo porque Google Play lo lista. Días que lo respeta
  // sin poder preguntar (celular sin internet):
  diasSinConexion: 7,
  // Horas que espera antes de quitar algo que Google dejó de listar (vencido o reembolsado). No es 0
  // porque la pieza de Android responde una lista vacía, sin error, cuando la consulta falla.
  horasGracia: 48,

  // ------------------------------------------------------------------ prueba gratis
  prueba: {
    dias: 3, // empieza con la primera partida de Zombis (no al instalar; el Polígono no la gasta)
  },

  // ------------------------------------------------------------------ reglas de acceso
  // Modos de cobro: 'zombis' (solo, cooperativo, zonas), 'guerra' (versus) y 'poligono' (práctica).
  reglas: {
    // Las ventajas pagadas (munición ilimitada, kit) solo cuentan aquí. En Guerra, solo cosméticos.
    ventajasEn: ['zombis'],
    cosmeticosEn: ['zombis', 'guerra', 'poligono'],
    // Tras la prueba y sin Pase, en Zombis solo estas armas.
    armasGratis: ['pistola'],
    // Aquí el Pase no bloquea armas: el Polígono es gratis siempre y en Guerra todos los de la sala
    // usan el mismo arsenal (el que paga no le gana al que no paga).
    armasLibresEn: ['poligono', 'guerra'],
    // Escenarios que siguen gratis tras la prueba.
    escenariosGratis: ['casa', 'apagon', 'niebla'],
    // Modos que se pueden jugar gratis tras la prueba. Unirse a una sala por invitación: siempre.
    modosGratis: ['zombis', 'poligono'],
    // ¿Se pueden crear salas de Zombis gratis tras la prueba? No: vienen con el Pase. Entrar a la de un amigo, siempre.
    // Falta que Brian confirme si las de Zombis quedan gratis; las de Guerra van en guerraGratisHasta.
    crearSalaGratis: false,
    // Guerra gratis para siempre hasta con este número de jugadores en la sala (Brian, 26 dic: el duelo de 2 es
    // gratis para que cada jugador traiga a otro). De ahí hasta 8, crear la sala viene con el Pase. 0 = Guerra solo
    // con el Pase; 8 = Guerra gratis del todo. Entrar a la sala de un amigo es gratis siempre, sean los que sean.
    guerraGratisHasta: 2,
    // Tras la prueba, armas en la sala de un amigo: las mismas que lleva el invitado de la web, para que
    // instalar la app nunca deje a nadie con menos.
    armasSalaAjena: ['pistola', 'escopeta'],
  },

  // ------------------------------------------------------------------ productos
  // tipo: 'suscripcion' (Play «Suscripciones») | 'consumible' (Play «Productos únicos», se consume y
  //       se puede volver a comprar) | 'permanente' (Play «Productos únicos», se compra una vez).
  // clave: prefijo de los textos de la tienda en www/i18n (tienda.item.<clave>.*).
  // da: qué abre. orden: posición en la tienda.
  productos: [
    {
      id: 'pase_encierro', tipo: 'suscripcion', activo: true, orden: 10, clave: 'pase',
      // Plan PREPAGO: un solo pago por un año, no se renueva solo (Brian, 26 dic; antes eran 3 meses). Comprarlo otra
      // vez suma otro año. Dejar UN solo plan base activo en Play Console.
      // Para cambiar la duración: periodo ('P1M', 'P3M', 'P6M' o 'P1Y', las que admite un plan prepago) y un id nuevo;
      // la tienda dice la duración sola y solo hay que cambiar el nombre en FICHAS_PLAY. Para renovación automática:
      // crear otro plan base, poner aquí su id y renovable: true.
      plan: { id: 'prepago-1a', renovable: false, periodo: 'P1Y' },
      ofertas: [], // los planes prepagos no admiten ofertas
      da: { nivel: 'completo' }, // todas las armas, modos y escenarios mientras esté vigente
    },
    {
      id: 'municion_ilimitada', tipo: 'consumible', activo: true, orden: 20, clave: 'municion',
      horas: 24, // desde la compra; comprar otra vez suma 24 h más. No se acaba ni hay que recargar
      da: { ventaja: 'municionInfinita' },
    },
    {
      id: 'kit_supervivencia', tipo: 'consumible', activo: true, orden: 30, clave: 'kit',
      cargas: 3, // una carga por partida de Zombis
      da: { ventaja: 'kit', contenido: { granadas: 2, botiquines: 1, vidas: 1 } },
    },
    { id: 'aspecto_oxido', tipo: 'permanente', activo: true, orden: 40, clave: 'skinOxido', da: { aspecto: { cuerpo: '#7a4a2a', detalle: '#c46a2e' } } },
    { id: 'aspecto_camuflaje', tipo: 'permanente', activo: true, orden: 41, clave: 'skinCamuflaje', da: { aspecto: { cuerpo: '#4b5a3a', detalle: '#8a8a5c' } } },
    { id: 'aspecto_oro', tipo: 'permanente', activo: true, orden: 42, clave: 'skinOro', da: { aspecto: { cuerpo: '#b8902c', detalle: '#f2d16b' } } },
    // Sellos de victoria (modos/sello.js): la animación que ve tu rival cuando le ganas. Solo se ven: no dan ventaja.
    { id: 'sello_sirena', tipo: 'permanente', activo: true, orden: 50, clave: 'selloSirena', da: { sello: 'sirena' } },
    { id: 'sello_cuarentena', tipo: 'permanente', activo: true, orden: 51, clave: 'selloCuarentena', da: { sello: 'cuarentena' } },
    { id: 'sello_garra', tipo: 'permanente', activo: true, orden: 52, clave: 'selloGarra', da: { sello: 'garra' } },
  ],
});

// ------------------------------------------------------------------ textos para Play Console
// Lo que se copia en Play Console (la tienda del juego usa www/i18n). Límites de Google: nombre hasta
// 55 caracteres (se recomiendan 25), descripción de producto único hasta 200, suscripción hasta 4
// beneficios de 40 caracteres que no mencionan precio ni prueba gratis.
export const FICHAS_PLAY = /* @__PURE__ */ congelar({
  pase_encierro: {
    es: { nombre: 'Pase Encierro 1 año', beneficios: ['Guerra de 3 a 8 jugadores', 'Crea salas para tus amigos', 'Todas las armas', 'Todos los lugares'] },
    en: { nombre: 'Encierro Pass 1 year', beneficios: ['War with 3 to 8 players', 'Create rooms for your friends', 'Every weapon', 'Every place'] },
  },
  municion_ilimitada: {
    es: { nombre: 'Munición ilimitada 24 h', descripcion: 'Dispara sin recargar y sin quedarte sin balas durante 24 horas desde la compra. Solo en Zombis. Si ya está activa, suma 24 h. No se renueva.' },
    en: { nombre: 'Unlimited ammo 24 h', descripcion: 'Shoot without reloading or running out of ammo for 24 hours from purchase. Zombies only. If already active, adds 24 h. Does not renew.' },
  },
  kit_supervivencia: {
    es: { nombre: 'Kit de supervivencia', descripcion: 'Para 3 partidas de Zombis: cada una empieza con +2 granadas, +1 botiquín y +1 vida. No se renueva.' },
    en: { nombre: 'Survival kit', descripcion: 'For 3 Zombies matches: each starts with +2 grenades, +1 medkit and +1 life. Does not renew.' },
  },
  aspecto_oxido: {
    es: { nombre: 'Aspecto Óxido', descripcion: 'Acabado oxidado para todas tus armas, para siempre. Solo se ve: no da ventaja.' },
    en: { nombre: 'Rust skin', descripcion: 'Rusty finish for all your weapons, forever. Looks only: no advantage.' },
  },
  aspecto_camuflaje: {
    es: { nombre: 'Aspecto Camuflaje', descripcion: 'Camuflaje verde para todas tus armas, para siempre. Solo se ve: no da ventaja.' },
    en: { nombre: 'Camo skin', descripcion: 'Green camo for all your weapons, forever. Looks only: no advantage.' },
  },
  aspecto_oro: {
    es: { nombre: 'Aspecto Oro', descripcion: 'Acabado dorado para todas tus armas, para siempre. Solo se ve: no da ventaja.' },
    en: { nombre: 'Gold skin', descripcion: 'Gold finish for all your weapons, forever. Looks only: no advantage.' },
  },
  sello_sirena: {
    es: { nombre: 'Sello Sirena', descripcion: 'Cuando ganas en Guerra, tu rival ve la alarma del encierro con tu nombre. Para siempre. Solo se ve: no da ventaja.' },
    en: { nombre: 'Siren seal', descripcion: 'When you win in War, your rival sees the lockdown alarm with your name. Forever. Looks only: no advantage.' },
  },
  sello_cuarentena: {
    es: { nombre: 'Sello Cuarentena', descripcion: 'Cuando ganas en Guerra, la pantalla de tu rival queda clausurada con cintas y tu nombre. Para siempre. Solo se ve: no da ventaja.' },
    en: { nombre: 'Quarantine seal', descripcion: 'When you win in War, your rival’s screen gets sealed with tape and your name. Forever. Looks only: no advantage.' },
  },
  sello_garra: {
    es: { nombre: 'Sello Garra', descripcion: 'Cuando ganas en Guerra, tres zarpazos rasgan la pantalla de tu rival. Para siempre. Solo se ve: no da ventaja.' },
    en: { nombre: 'Claw seal', descripcion: 'When you win in War, three claw marks tear your rival’s screen. Forever. Looks only: no advantage.' },
  },
});

// ---------------------------------------------------------------------------------------- PRECIOS
// inicio-precios-referencia
// Demo web (proveedor simulado o web pública). Siempre se muestra con «Precio de referencia».
export const PRECIOS_REFERENCIA = congelar({
  COP: { pase_encierro: 9000, municion_ilimitada: 5000, kit_supervivencia: 5000, aspecto_oxido: 3900, aspecto_camuflaje: 3900, aspecto_oro: 3900, sello_sirena: 3900, sello_cuarentena: 3900, sello_garra: 3900 },
  USD: { pase_encierro: 4.99, municion_ilimitada: 1.99, kit_supervivencia: 1.99, aspecto_oxido: 1.49, aspecto_camuflaje: 1.49, aspecto_oro: 1.49, sello_sirena: 1.49, sello_cuarentena: 1.49, sello_garra: 1.49 },
});
// Sugeridos para escribir en Play Console por país (la app no lee esta tabla). pase / paquete
// (munición y kit) / aspecto (de arma o sello). Los sellos: precio por decidir por Brian; aquí van como los aspectos. El Pase es decisión de
// Brian (26 dic): 9.000 pesos en Colombia y el equivalente a 5 dólares en los demás países, redondeado con el cambio
// del 24 de diciembre de 2026 (19,85 MXN, 5,68 BRL, 3,49 PEN y 1.013 CLP por dólar). El resto, sugerencia.
// porConfirmar: no abrir ese país hasta revisarlo (impuesto o moneda).
export const PRECIOS_PLAY_CONSOLE = /* @__PURE__ */ congelar([
  { pais: 'CO', nombre: 'Colombia', moneda: 'COP', pase: 9000, paquete: 5000, aspecto: 3900 },
  { pais: 'US', nombre: 'Estados Unidos', moneda: 'USD', pase: 4.99, paquete: 1.99, aspecto: 1.49 },
  { pais: 'EC', nombre: 'Ecuador', moneda: 'USD', pase: 4.99, paquete: 1.99, aspecto: 1.49 },
  { pais: 'PA', nombre: 'Panamá', moneda: 'USD', pase: 4.99, paquete: 1.99, aspecto: 1.49 },
  { pais: 'SV', nombre: 'El Salvador', moneda: 'USD', pase: 4.99, paquete: 1.99, aspecto: 1.49 },
  { pais: 'MX', nombre: 'México', moneda: 'MXN', pase: 99, paquete: 35, aspecto: 25 },
  { pais: 'CL', nombre: 'Chile', moneda: 'CLP', pase: 4990, paquete: 1790, aspecto: 1290 },
  { pais: 'BR', nombre: 'Brasil', moneda: 'BRL', pase: 28.9, paquete: 8.9, aspecto: 6.9 },
  { pais: 'ES', nombre: 'España y zona euro', moneda: 'EUR', pase: 4.99, paquete: 1.99, aspecto: 1.49 },
  { pais: 'PE', nombre: 'Perú', moneda: 'PEN', pase: 17.9, paquete: 6.9, aspecto: 4.9, porConfirmar: true },
]);
// fin-precios-referencia

// ------------------------------------------------------------------ ayudas
export function producto(id, cfg = COBRO) {
  return cfg.productos.find((p) => p.id === id) || null;
}

/** Ids en el orden de la tienda (solo los activos). */
export function idsTienda(cfg = COBRO) {
  return cfg.productos.filter((p) => p.activo).sort((a, b) => a.orden - b.orden).map((p) => p.id);
}

/** El Pase: la suscripción a la venta (o la primera, si está retirada). */
export function pase(cfg = COBRO) {
  const l = cfg.productos.filter((p) => p.tipo === 'suscripcion');
  return l.find((p) => p.activo) || l[0] || null;
}

/** Duración de la prueba en milisegundos. */
export function duracionPruebaMs(cfg = COBRO) {
  return Math.max(0, Number(cfg.prueba.dias) || 0) * 24 * HORA;
}

const ID_PRODUCTO = /^[a-z0-9][a-z0-9_.]{0,39}$/; // Play: minúsculas, números, _ y . (suscripción: máx. 40)
const ID_PLAN = /^[a-z0-9][a-z0-9-]{0,62}$/; // Play: minúsculas, números y guiones

/** Revisa la configuración. Devuelve la lista de errores ([] = bien). La usan las pruebas. */
export function revisar(cfg = COBRO, fichas = FICHAS_PLAY) {
  const e = [];
  if (!['simulado', 'play'].includes(cfg.proveedor)) e.push(`proveedor desconocido: ${cfg.proveedor}`);
  if (cfg.verificarUrl && !/^https:\/\/[^\s/]+/.test(cfg.verificarUrl)) e.push('verificarUrl debe empezar por https://');
  if (!(Number(cfg.prueba.dias) >= 0)) e.push('prueba.dias debe ser 0 o más');
  if (!(cfg.diasSinConexion > 0)) e.push('diasSinConexion debe ser mayor que 0');
  if (!(cfg.horasGracia >= 0)) e.push('horasGracia debe ser 0 o más');
  if (cfg.productos.filter((p) => p.tipo === 'suscripcion' && p.activo).length !== 1) e.push('debe haber un solo Pase a la venta');
  const r = cfg.reglas;
  if (r.ventajasEn.includes('guerra')) e.push('en Guerra no se venden ventajas');
  if (!r.armasLibresEn.includes('guerra')) e.push('en Guerra todos usan el mismo arsenal');
  if (!r.armasLibresEn.includes('poligono') || !r.modosGratis.includes('poligono')) e.push('el Polígono es gratis siempre');
  if (!r.armasGratis.length) e.push('tras la prueba debe quedar al menos un arma gratis');
  const ids = new Set();
  for (const p of cfg.productos) {
    if (!ID_PRODUCTO.test(p.id) || p.id.startsWith('android.test')) e.push(`id inválido para Play: ${p.id}`);
    if (ids.has(p.id)) e.push(`id repetido: ${p.id}`);
    ids.add(p.id);
    if (!['suscripcion', 'consumible', 'permanente'].includes(p.tipo)) e.push(`${p.id}: tipo desconocido`);
    if (typeof p.clave !== 'string' || !p.clave) e.push(`${p.id}: falta clave`);
    if (!p.da || typeof p.da !== 'object') e.push(`${p.id}: falta da`);
    if (p.tipo === 'suscripcion') {
      if (!p.plan || !ID_PLAN.test(p.plan.id || '')) e.push(`${p.id}: plan base inválido`);
      if (p.plan && p.plan.renovable === false && (p.ofertas || []).length) e.push(`${p.id}: un plan prepago no admite ofertas`);
      for (const o of p.ofertas || []) if (!ID_PLAN.test(o.id || '')) e.push(`${p.id}: oferta inválida ${o.id}`);
    }
    if (p.tipo === 'consumible' && !(p.horas > 0) && !(p.cargas > 0)) e.push(`${p.id}: consumible sin horas ni cargas`);
    if (p.tipo === 'permanente' && !(p.da && (p.da.aspecto || p.da.sello))) e.push(`${p.id}: permanente sin aspecto ni sello`);
    const f = fichas[p.id];
    if (!f) { e.push(`${p.id}: falta su ficha de Play Console`); continue; }
    for (const l of ['es', 'en']) {
      const x = f[l];
      if (!x || !x.nombre || x.nombre.length > 55) e.push(`${p.id}.${l}: nombre vacío o de más de 55 caracteres`);
      if (p.tipo === 'suscripcion') {
        if (!Array.isArray(x.beneficios) || x.beneficios.length > 4 || x.beneficios.some((b) => !b || b.length > 40)) e.push(`${p.id}.${l}: hasta 4 beneficios de 40 caracteres`);
      } else if (!x.descripcion || x.descripcion.length > 200) e.push(`${p.id}.${l}: descripción vacía o de más de 200 caracteres`);
    }
  }
  return e;
}
