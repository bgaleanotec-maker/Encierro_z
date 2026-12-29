// Un duelo completo, de la presentación al ganador (unos 22 s a 30 cuadros por segundo). Los golpes son los del juego.
export default async (E) => {
  const { V, Co, G } = E, co = Co.coop, C = await E.imp('cuenta.js'), Cb = await E.imp('combate.js'); co.myId = 'yo'; co.nombre = 'Brian'; co.codigo = 'ABCDE'; co.jugadores.clear(); co.host = true;
  if (E.env.ASPECTO) { C.otorgar(E.env.ASPECTO, { fuente: 'simulado' }); C.ponerAspecto(E.env.ASPECTO); }
  const leo = E.ficha('b0', 'Leo', 0, 6); co.jugadores.set('b0', leo); co.enPartida = true; co.modoPartida = 'todos'; co.s = { send() {}, sendTo() {}, setLocked() {}, guardarPuesto() {} };
  await V.traerEscena(); (await E.imp('fx.js')).Des.m; G.oleada = 5;
  V.empezar({ modo: 'todos', en: 'p', vidas: 3, salidas: { yo: [0, -6], b0: [0, 6] }, colores: { yo: 2, b0: 3 }, tiempo: 300, pt: 7 }); leo.rango = 3; leo.sello = 'sirena'; G.cur = 2; G.cambioK = 1;
  let t = 0, x = 0, z = 5, vx = 0, k = 0;
  const cuadro = async (guarda = true) => { if (leo.vivo) { x += vx / 30; E.pon(leo, x, z, vx, 0); leo.inv = 0; } await E.cuadro(guarda); t += 1 / 30; };
  const mirar = (alto = 1.3, fuerza = 0.2, dy = 0) => E.mira(leo, alto, fuerza, dy);
  const cae = (l) => { G.gatillo = false; V.recibir({ t: 'frag', by: 'yo', v: 'b0', k: 'f' + (++k), w: 'rifle', l, pt: 7 }, 'b0', leo); };
  const vuelve = (nx) => { leo.vivo = true; leo.hp = 100; leo.cuotas = null; x = nx; };
  const dura = async (s, f) => { const n = Math.round(s * 30); for (let i = 0; i < n; i++) { f(i / 30, i); await cuadro(); } };
  await dura(5.2, () => { if (V.v.entrada.hasta - performance.now() < 2400) mirar(1.3, 0.12, 0.05); else mirar(1.3, 1, 0); });
  // primera: corre de lado, le doy al cuerpo
  await dura(1.7, (s) => { vx = Math.sin(s * 2.2) * 1.6; mirar(1.25, 0.16); G.gatillo = s > 0.45; leo.flash = s > 0.5 && s < 0.9 && (s * 30 | 0) % 4 < 2 ? 1 : 0; if (leo.hp < 12) leo.hp = 12; });
  cae(2); await dura(1.6, () => mirar(0.9, 0.05)); vuelve(-2.2);
  await dura(1.7, (s) => { vx = 1.4 - s; leo.flash = (s * 30 | 0) % 5 < 2 && s > 0.3 && s < 1 ? 1 : 0; if (s > 0.55 && s < 0.6) { V.recibir({ t: 'hit', d: 34, h: 0, z: 'cuerpo', w: 'rifle', pt: 7 }, 'b0', leo); } mirar(1.66, 0.14); G.gatillo = s > 1.05; G.apuntando = s > 0.35; if (leo.hp < 12) leo.hp = 12; });
  cae(1); await dura(1.5, () => { G.apuntando = false; mirar(0.9, 0.05); }); vuelve(1.8); Cb.C.vidas = 1;
  await dura(2.0, (s) => { vx = -1.2; mirar(1.66, s < 0.7 ? 0.05 : 0.17); G.gatillo = s > 1.3; G.apuntando = s > 0.8; if (leo.hp < 12) leo.hp = 12; });
  cae(0); G.apuntando = false; await dura(1.3, () => mirar(0.9, 0.06));
  const Se = await E.imp('modos/sello.js'); let s0 = 0; // el sello con el que firmas, encima, como en el juego
  E.encima = (c) => { if (s0 >= Se.DURA) return; c.save(); c.setTransform(E.Q, 0, 0, E.Q, 0, 0); Se.dibujar(c, E.W, E.H, s0, { id: E.env.SELLO || 'cerco', nombre: 'Brian', mio: true }); c.restore(); };
  await dura(+E.env.FIN || 6.6, (s) => { s0 = s; });
};
