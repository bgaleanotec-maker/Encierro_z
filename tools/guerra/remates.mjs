// Hojas de contacto de los remates de Guerra (guerra/remates.js), por el mismo camino del juego.
// GL=… xvfb-run -a node --expose-gc tools/guerra/escena.mjs remates salida · REM=trompo,cerco FINAL=1 PASO=0.12 DESDE=0 HASTA=5
export default async (E) => {
  const { V, Co, G, env } = E, co = Co.coop; co.myId = 'yo'; co.nombre = 'Brian'; co.codigo = 'ABCDE'; co.jugadores.clear(); co.host = true;
  const leo = E.ficha('b0', 'Leo', 0, 6); co.jugadores.set('b0', leo); co.enPartida = true; co.modoPartida = 'todos'; co.s = { send() {}, sendTo() {}, setLocked() {}, guardarPuesto() {} };
  await V.traerEscena(); const Te = V.escena(), Vi = await E.imp('guerra/vital.js'), Re = await E.imp('guerra/remates.js'), Fi = await E.imp('armas3d/figuras.js'), Arte = await E.imp('destruccion/arte.js');
  const { loadImage } = (await import('node:module')).createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas'); for (const h of ['efectos', 'cosas', 'fuego']) Arte.poner(h, await loadImage(E.R + '/www/modelos/destruccion/' + h + '.webp'));
  G.oleada = 5; V.empezar({ modo: 'todos', en: '', vidas: 3, salidas: { yo: [0, -4], b0: [0, 4] }, colores: { yo: 2, b0: 3 }, tiempo: 300, pt: 7 }); G.cur = 2; G.cambioK = 1; Fi.prepararRemates();
  E.pon(leo, 0, 4); await E.cuadro(false);
  const de = { trompo: ['rifle', 'cabeza'], cerco: ['rifle', 'torso'], estatua: ['magnum', 'cabeza'], campanazo: ['magnum', 'torso'], volantin: ['escopeta', 'cabeza'], portazo: ['escopeta', 'torso'], punto: ['pistola', 'cabeza'], tres: ['pistola', 'torso'], manos: ['pistola', 'brazo'], barrida: ['rifle', 'pierna'], cielo: ['granada', 'granada'] };
  const nom = { rifle: 'Rifle', magnum: 'Magnum', escopeta: 'Escopeta', pistola: 'Pistola', granada: 'Granada' };
  for (const id of (env.REM || Object.keys(de).join(',')).split(',')) {
    const [arma, parte] = de[id], final = !!env.FINAL; Te.vital({ victima: { id: 'b0', color: '#ef4444' }, parte, final, tipo: arma, arma: nom[arma], d: 9, yaw: E.aim.yaw, opaco: true }); Vi.estado.estudio = !!env.CUARTO;
    const R = Re.REMATES[id], fin = Math.min(+env.HASTA || 9, Vi.dura(final, false, R)), paso = +env.PASO || 0.12;
    for (let s = +env.DESDE || 0; s < fin - 0.01; s += paso) { Vi.estado.s = s; await E.cuadro(); }
    Te.terminar();
  }
};
