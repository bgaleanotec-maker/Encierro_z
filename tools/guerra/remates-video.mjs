// Los remates de Guerra tal como salen jugando: un poco de combate, la baja y su remate, uno tras otro. Con SONIDO=1 también se oyen.
// GL=… SONIDO=1 ARMAS=rifle,magnum,escopeta,pistola xvfb-run -a node --expose-gc tools/guerra/escena.mjs remates-video salida · CASOS=magnum:cabeza,escopeta:torso,rifle:torso:final · R=/otra/copia para el antes
export default async (E) => {
  const { V, Co, G, env } = E, co = Co.coop; co.myId = 'yo'; co.nombre = 'Brian'; co.codigo = 'ABCDE'; co.jugadores.clear(); co.host = true;
  const leo = E.ficha('b0', 'Leo', 0, 6); co.jugadores.set('b0', leo); co.enPartida = true; co.modoPartida = 'todos'; co.s = { send() {}, sendTo() {}, setLocked() {}, guardarPuesto() {} };
  await V.traerEscena(); const Arte = await E.imp('destruccion/arte.js'), Fi = await E.imp('armas3d/figuras.js'); if (Fi.prepararRemates) Fi.prepararRemates();
  const { loadImage } = (await import('node:module')).createRequire(import.meta.url)('/opt/node-tools/node_modules/@napi-rs/canvas'); for (const h of ['efectos', 'cosas', 'fuego']) Arte.poner(h, await loadImage(E.R + '/www/modelos/destruccion/' + h + '.webp'));
  G.oleada = 5; V.empezar({ modo: 'todos', en: '', vidas: 3, salidas: { yo: [0, -4], b0: [0, 4] }, colores: { yo: 2, b0: 3 }, tiempo: 300, pt: 7 }); G.cambioK = 1;
  let x = 0, vx = 0, k = 0; const cuadro = async (g = true) => { if (leo.vivo) { x += vx / 30; E.pon(leo, x, 3, vx, 0); leo.inv = 0; } await E.cuadro(g); };
  const dura = async (s, f, g = true) => { const n = Math.round(s * 30); for (let i = 0; i < n; i++) { f(i / 30); await cuadro(g); } };
  const alto = { cabeza: 1.62, torso: 1.25, brazo: 1.3, pierna: 0.6, granada: 1.0 }, zona = { torso: 'cuerpo', granada: 'cuerpo' };
  for (const caso of (env.CASOS || 'magnum:cabeza,escopeta:torso,rifle:cabeza,magnum:torso,rifle:torso:final').split(',')) {
    const [arma, parte, fin] = caso.split(':'), mano = arma === 'granada' ? 'rifle' : arma; G.cur = Math.max(0, G.inv.findIndex((w) => w && w.def.id === mano)); G.cambioK = 1; G.inv[G.cur].cargador = 6; G.recargaT = -1; x = -0.5; leo.vivo = true; leo.hp = 100; leo.cuotas = null; leo.vidas = leo.vidasFrag = fin ? 1 : 9; leo.frags = 0;
    await dura(0.5, () => E.mira(leo, alto[parte], 0.4), false);
    await dura(1.1, (s) => { vx = 0.7; E.mira(leo, alto[parte], 0.22); G.latch = false; G.gatillo = s > 0.62 && (mano === 'rifle' || s < 0.70); if (leo.hp < 12) leo.hp = 12; });
    G.gatillo = false; V.recibir({ t: 'frag', by: 'yo', v: 'b0', k: 'f' + (++k), w: arma, l: fin ? 0 : 2, z: zona[parte] || parte, pt: 7 }, 'b0', leo);
    await dura(fin ? 5.6 : 2.75, () => E.mira(leo, 1.2, 0.05));
  }
};
