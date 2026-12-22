// ÚNICO archivo que se toca para cambiar el cobro: qué se vende, qué abre cada cosa,
// cuánto dura la prueba y qué reglas tiene cada modo.
//
// Aquí NO hay precios. El precio y la moneda salen siempre de Google Play según el país.
// Los precios que se escriben en Play Console están sugeridos en precios-sugeridos.js,
// un archivo que la tienda real nunca lee.
//
// Reglas para no romper compras ya hechas:
//   - "id" es el identificador del producto en Play Console. Google no deja cambiarlo ni
//     reutilizarlo. Para retirar un producto: activo: false. No borres la entrada, porque
//     quien ya lo compró dejaría de tenerlo.
//   - Por eso los ids no llevan ni precio ni duración: así pueden cambiar sin crear otro.
//   - Subir o bajar "dias", "horas" o cantidades se aplica a todos en la siguiente versión.

function congelar(o) {
  for (const k of Object.keys(o)) if (o[k] && typeof o[k] === 'object') congelar(o[k]);
  return Object.freeze(o);
}

export const TIENDA = congelar({
  // ------------------------------------------------------------------ interruptor de cobro
  cobro: {
    // 'simulado'   compras de mentira, con aviso en pantalla. No se cobra nada.
    // 'play-app'   Google Play dentro de la app Android actual (Capacitor).
    // 'play-chrome' Google Play dentro de la app abierta con Chrome (TWA). Exige "verificador".
    // 'apagado'    sin tienda; la prueba de 3 días y el modo básico siguen funcionando.
    proveedor: 'simulado',
    // Dirección https del servidor que comprueba cada compra con Google, o null si no hay.
    verificador: null,
    // Días que un Pase ya comprobado sigue abierto sin internet.
    diasSinConexion: 7,
    // Si Google deja de listar una compra, horas de espera antes de quitarla. Protege de
    // consultas fallidas, que a veces responden una lista vacía en vez de un error.
    horasGracia: 48,
  },

  // ------------------------------------------------------------------ prueba gratis
  prueba: {
    dias: 3,
    // 'primera_partida': el reloj empieza al jugar, no al instalar. O 'primer_inicio'.
    empieza: 'primera_partida',
    // Con menos de estas horas, el aviso del menú se resalta. Nunca se avisa en plena partida.
    avisoHoras: 24,
  },

  // ------------------------------------------------------------------ qué abre cada nivel
  // '*' = todo, incluido lo que se agregue después.
  niveles: {
    // Durante la prueba y con Pase.
    completo: { armas: '*', modos: '*', escenarios: '*', crearSala: true },
    // Al terminar la prueba, para siempre y gratis.
    basico: { armas: ['pistola'], modos: ['zombis'], escenarios: ['apagon', 'niebla'], crearSala: false },
    // Quien entra a la sala de otra persona, con o sin app. Siempre gratis.
    invitado: { armas: ['pistola', 'escopeta'], modos: '*', escenarios: '*', crearSala: false },
  },

  // ------------------------------------------------------------------ reglas por modo
  modos: {
    // ventajas: aquí sirven la munición ilimitada y el kit.
    // armasIguales: todos usan las mismas armas, hayan pagado o no.
    // gratis: abierto también sin Pase.
    zombis: { ventajas: true, armasIguales: false, gratis: false },
    guerra: { ventajas: false, armasIguales: true, gratis: false },
    poligono: { ventajas: false, armasIguales: false, gratis: true },
  },
  // Nombres internos del juego → modo de cobro. Lo que no aparezca se trata como "guerra"
  // (sin ventajas), para que un modo nuevo nunca venda ventaja entre jugadores por descuido.
  modoDe: { solo: 'zombis', zombis: 'zombis', zonas: 'zombis', ar: 'zombis', poligono: 'poligono', guerra: 'guerra', todos: 'guerra', equipos: 'guerra' },

  // ------------------------------------------------------------------ productos
  // tipo:
  //   'pase'        suscripción PREPAGA de Google: un pago, no se renueva sola, Google lleva el vencimiento.
  //   'consumible'  se compra, se activa y se puede volver a comprar.
  //   'permanente'  se compra una vez.
  productos: [
    {
      id: 'pase_encierro', planBase: 'prepago-3m', tipo: 'pase', activo: true, orden: 10,
      meses: 3, // solo para mostrar la fecha; quien manda es Google
      da: { nivel: 'completo' },
    },
    {
      id: 'municion_ilimitada', tipo: 'consumible', activo: true, orden: 20,
      horas: 24, // empiezan cuando el jugador la activa, no al comprar
      // Ilimitada de verdad: ni se acaba la reserva ni hay que recargar. La pistola ya trae reserva
      // sin límite, así que sin esto el paquete no le serviría a quien juega gratis.
      da: { municionIlimitada: true },
    },
    {
      id: 'kit_supervivencia', tipo: 'consumible', activo: true, orden: 30,
      partidas: 1,
      da: { granadas: 3, botiquines: 2, vidas: 1 },
    },
    // Aspectos: solo cambian el color. Se muestran cuando gun.js registra el pintor (aspectos.js).
    { id: 'aspecto_pistola_oxido', tipo: 'permanente', activo: true, orden: 40, da: { aspecto: { arma: 'pistola', nombre: 'oxido' } } },
    { id: 'aspecto_escopeta_selva', tipo: 'permanente', activo: true, orden: 41, da: { aspecto: { arma: 'escopeta', nombre: 'selva' } } },
    { id: 'aspecto_rifle_cuarentena', tipo: 'permanente', activo: true, orden: 42, da: { aspecto: { arma: 'rifle', nombre: 'cuarentena' } } },
  ],
});

export function producto(id, cfg = TIENDA) { return cfg.productos.find((p) => p.id === id) || null; }

/** Revisa la configuración. Devuelve la lista de errores ([] = bien). La usan las pruebas. */
export function revisar(cfg = TIENDA) {
  const e = [];
  const ids = new Set();
  const { proveedor, verificador } = cfg.cobro;
  if (!['simulado', 'play-app', 'play-chrome', 'apagado'].includes(proveedor)) e.push(`cobro.proveedor desconocido: ${proveedor}`);
  if (verificador !== null && !/^https:\/\//.test(verificador)) e.push('cobro.verificador debe ser https o null');
  if (proveedor === 'play-chrome' && !verificador) e.push('play-chrome necesita cobro.verificador: sin servidor Google reembolsa a los 3 días');
  if (!(cfg.prueba.dias >= 0)) e.push('prueba.dias debe ser 0 o más');
  if (!['primera_partida', 'primer_inicio'].includes(cfg.prueba.empieza)) e.push('prueba.empieza desconocido');
  for (const n of ['completo', 'basico', 'invitado']) if (!cfg.niveles[n]) e.push(`falta niveles.${n}`);
  for (const [k, m] of Object.entries(cfg.modoDe)) if (!cfg.modos[m]) e.push(`modoDe.${k} apunta a un modo sin reglas: ${m}`);
  if (cfg.modos.guerra.ventajas || !cfg.modos.guerra.armasIguales) e.push('en guerra no se venden ventajas');
  for (const p of cfg.productos) {
    if (!/^[a-z0-9][a-z0-9_.]{0,39}$/.test(p.id) || p.id.startsWith('android.test')) e.push(`id inválido para Play: ${p.id}`);
    if (ids.has(p.id)) e.push(`id repetido: ${p.id}`);
    ids.add(p.id);
    if (!['pase', 'consumible', 'permanente'].includes(p.tipo)) e.push(`${p.id}: tipo desconocido`);
    if (p.tipo === 'pase' && !/^[a-z0-9][a-z0-9-]*$/.test(p.planBase || '')) e.push(`${p.id}: planBase inválido`);
    if (p.tipo === 'consumible' && !(p.horas > 0) && !(p.partidas > 0)) e.push(`${p.id}: falta horas o partidas`);
  }
  return e;
}
