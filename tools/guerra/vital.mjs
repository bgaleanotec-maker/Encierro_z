// El tiro vital en cámara lenta (guerra/vital.js): una baja a la cabeza y la que decide, al torso, con su remate.
// GL=… xvfb-run -a node --expose-gc tools/guerra/escena.mjs vital salida · DE=1 solo la primera, DE=2 solo la final
export default async (E) => {
  const { V, Co, G } = E, co = Co.coop; co.myId = 'yo'; co.nombre = 'Brian'; co.codigo = 'ABCDE'; co.jugadores.clear(); co.host = true;
  const leo = E.ficha('b0', 'Leo', 0, 6); co.jugadores.set('b0', leo); co.enPartida = true; co.modoPartida = 'todos'; co.s = { send() {}, sendTo() {}, setLocked() {}, guardarPuesto() {} };
  await V.traerEscena(); (await E.imp('fx.js')).Des.m; G.oleada = 5;
  V.empezar({ modo: 'todos', en: '', vidas: 3, salidas: { yo: [0, -4], b0: [0, 4] }, colores: { yo: 2, b0: 3 }, tiempo: 300, pt: 7 }); G.cur = 2; G.cambioK = 1;
  let x = 0, vx = 0, k = 0; const DE = +E.env.DE || 0;
  const cuadro = async (g = true) => { if (leo.vivo) { x += vx / 30; E.pon(leo, x, 4, vx, 0); leo.inv = 0; } await E.cuadro(g); };
  const dura = async (s, f, g = true) => { const n = Math.round(s * 30); for (let i = 0; i < n; i++) { f(i / 30, i); await cuadro(g); } };
  const cae = (l, z) => { G.gatillo = false; V.recibir({ t: 'frag', by: 'yo', v: 'b0', k: 'f' + (++k), w: 'rifle', l, z, pt: 7 }, 'b0', leo); };
  await dura(0.6, () => E.mira(leo, 1.5, 0.3), false);
  if (DE !== 2) {
    await dura(1.3, (s) => { vx = Math.sin(s * 2.2) * 1.2; E.mira(leo, 1.62, 0.2); G.apuntando = s > 0.3; G.gatillo = s > 0.9; if (leo.hp < 12) leo.hp = 12; });
    cae(2, 'cabeza'); await dura(2.3, () => E.mira(leo, 1.2, 0.05));
    leo.vivo = true; leo.hp = 100; x = -1.2; if (DE === 1) return;
  }
  leo.vidas = leo.vidasFrag = 1;
  await dura(1.4, (s) => { vx = 1.0; E.mira(leo, 1.25, 0.2); G.apuntando = false; G.gatillo = s > 0.6; if (leo.hp < 12) leo.hp = 12; });
  cae(0, 'cuerpo'); await dura(5.2, () => E.mira(leo, 1.2, 0.05));
};
